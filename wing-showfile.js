/* SHOW-uri ca in WING Edit: NEW SHOW (CREATE SHOW), OPEN SHOW, SAVE SHOW, CLOSE SHOW.
   Scenele si snippet-urile din SHOW stau in browser (IndexedDB). Un SHOW salvat e un
   fisier .show.json cu toate scenele lui; OPEN SHOW il aduce inapoi (si pe alt calculator).
   Cand lista s-a schimbat de la ultimul SAVE / OPEN, ca in WING Edit:
   THERE ARE UNSAVED CHANGES / THESE WILL BE LOST WHEN YOU OPEN A SHOW NOW. */
const SHOWF_KEY = "wingsim.show";
const SHOWF = (()=>{ try{ return Object.assign({name:"", sig:null}, JSON.parse(localStorage.getItem(SHOWF_KEY) || "{}")); }catch(_){ return {name:"", sig:null}; } })();
function showfKeep(){ try{ localStorage.setItem(SHOWF_KEY, JSON.stringify({name:SHOWF.name, sig:SHOWF.sig})); }catch(_){} }
/* ce intra in fisier: tot din fiecare rand, fara id-ul din browser */
const showfItems = ()=> SHOW.list.map((x)=>{ const o = Object.assign({}, x); delete o.id; return o; });
function showfSig(items){ // amprenta scurta a listei (djb2 pe JSON)
  const s = JSON.stringify(items); let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return s.length + ":" + (h >>> 0).toString(36);
}
function showfDirty(){
  const items = showfItems();
  if (SHOWF.sig == null) return items.length > 0; // nimic salvat inca: orice scena e nesalvata
  return showfSig(items) !== SHOWF.sig;
}
function showfMark(){ SHOWF.sig = showfSig(showfItems()); showfKeep(); showfSync(); }
const showfFileName = (n)=> (String(n || "SHOW").replace(/[\\/:*?"<>|]+/g, "_").trim() || "SHOW") + ".show.json";
/* fereastra cu un nume de scris (CREATE SHOW), in stilul weAsk */
function weAskName(title, label, def, max){
  return new Promise((res)=>{
    const mk = (t, c, x)=>{ const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    const ov = mk("div", "wedlg"), box = mk("div", "wedlg-box"), body = mk("div", "wedlg-b"), row = mk("div", "wedlg-r");
    box.appendChild(mk("div", "wedlg-t", title));
    const inp = mk("input", "wedlg-in"); inp.value = def || ""; inp.maxLength = max || 32; inp.spellcheck = false; inp.autocomplete = "off";
    body.append(mk("p", "", label), inp);
    const done = (v)=>{ document.removeEventListener("keydown", key, true); ov.remove(); res(v); };
    const key = (e)=>{ if (e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); done(null); } else if (e.key === "Enter"){ e.preventDefault(); e.stopPropagation(); done(inp.value.trim()); } };
    for (const [v, t] of [[null, "CANCEL"], ["ok", "OK"]]){
      const b = mk("button", "libbtn" + (v ? " go" : ""), t); b.dataset.v = v || "";
      b.addEventListener("click", ()=>done(v ? inp.value.trim() : null)); row.appendChild(b);
    }
    box.append(body, row); ov.appendChild(box);
    ov.addEventListener("mousedown", (e)=>{ if (e.target === ov) done(null); });
    document.addEventListener("keydown", key, true);
    document.body.appendChild(ov); inp.focus(); inp.select();
  });
}
/* inainte de NEW / OPEN / CLOSE: lista nesalvata? CANCEL / SAVE SHOW / mai departe */
async function showfGuard(go){
  if (!showfDirty()) return true;
  const r = await weAsk("THERE ARE UNSAVED CHANGES", ["THESE WILL BE LOST WHEN YOU OPEN A SHOW NOW",
    {t:(SHOWF.name ? "SHOW „" + SHOWF.name + "”: " : "SHOW: ") + SHOW.list.length + " scene / snippet-uri", cls:"dim"}],
    [[null, "CANCEL"], ["save", "SAVE SHOW"], ["go", go]]);
  if (!r) return false;
  if (r === "save") return showfSave();
  return true;
}
async function showfClear(){
  await showTx("readwrite", (st)=>showReq(st.clear()));
  SHOW.cur = null; SHOW.undo = null; SHOW.sel = -1; SHOW.scopeOpen = null; SHOW.snipOpen = null;
  await showRefresh();
}
function showfSave(){
  if (!SHOW.list.length){ $("status").textContent = "SAVE SHOW: SHOW-ul e gol. STORE întâi o scenă."; return false; }
  const name = SHOWF.name || "SHOW";
  const doc = {type:"wingsim-show", version:1, name, created:new Date().toISOString(), items:showfItems()};
  if (typeof lfdCur === "function" && lfdCur() && !LFD.need){ // LIBRARY -> WORKING FOLDER
    lfdWrite(showfFileName(name), JSON.stringify(doc), {quiet:true, title:"SHOW EXISTS", q:"OVERWRITE EXISTING SHOW?"}).then((r)=>{
      if (r !== "ok") return; SHOWF.name = name; showfMark();
      $("status").textContent = "SAVE SHOW: „" + LFD.last + "” e în " + lfdPathTxt() + " (" + doc.items.length + " scene / snippet-uri).";
    });
    return true;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(doc)], {type:"application/json"}));
  a.download = showfFileName(name); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 5000);
  SHOWF.name = name; showfMark();
  $("status").textContent = "SAVE SHOW: „" + a.download + "” (" + doc.items.length + " scene / snippet-uri). OPEN SHOW îl aduce înapoi.";
  return true;
}
async function showfNew(){
  if (!await showfGuard("NEW SHOW")) return false;
  const nm = await weAskName("CREATE SHOW", "NEW SHOW: numele show-ului", "");
  if (nm == null) return false;
  if (!nm){ await weAsk("CREATE SHOW", ["INVALID NAME", {t:"show-ul are nevoie de un nume", cls:"dim"}], [["ok", "OK"]]); return false; }
  if (SHOWF.name && nm.slice(0, 32).toLowerCase() === SHOWF.name.toLowerCase() && showfItems().length
    && await weAsk("SHOW EXISTS", ["„" + SHOWF.name + "”", {t:"OVERWRITE EXISTING SHOW?", cls:"warn"}], [[null, "CANCEL"], ["ow", "OVERWRITE"]]) !== "ow") return false;
  await showfClear(); SHOWF.name = nm.slice(0, 32); showfMark();
  $("status").textContent = "NEW SHOW „" + SHOWF.name + "”: gol. STORE pune scene în el, SAVE SHOW îl scrie într-un fișier.";
  return true;
}
async function showfOpenText(text, fname){
  let d; try{ d = JSON.parse(text); }catch(_){ d = null; }
  if (!d || d.type !== "wingsim-show" || !Array.isArray(d.items)){
    await weAsk("SHOW LOAD ERROR", ["INVALID FILE", {t:"„" + (fname || "") + "” nu e un show salvat cu SAVE SHOW (.show.json).", cls:"dim"}], [["ok", "OK"]]);
    return false;
  }
  await showTx("readwrite", (st)=>{ st.clear(); for (const x of d.items){ const o = Object.assign({}, x); delete o.id; st.put(o); } return true; });
  SHOW.cur = null; SHOW.undo = null; SHOW.sel = -1; SHOW.scopeOpen = null; SHOW.snipOpen = null;
  await showRefresh();
  SHOWF.name = String(d.name || (fname || "SHOW").replace(/\.show\.json$|\.json$/i, "")).slice(0, 32); showfMark();
  $("status").textContent = "OPEN SHOW „" + SHOWF.name + "”: " + SHOW.list.length + " scene / snippet-uri. LOAD sau GO le cheamă.";
  return true;
}
async function showfOpen(){
  if (!await showfGuard("OPEN SHOW")) return false;
  $("showFile").value = ""; $("showFile").click(); return true;
}
async function showfClose(){
  if (!SHOWF.name && !SHOW.list.length) return false;
  if (!await showfGuard("CLOSE SHOW")) return false;
  await showfClear(); SHOWF.name = ""; SHOWF.sig = null; showfKeep(); showfSync();
  $("status").textContent = "CLOSE SHOW: lista de scene e goală.";
  return true;
}
/* bara: ACTIVE SHOW + butoanele */
function showfSync(){
  const n = $("showfName"); if (!n) return;
  const dirty = showfDirty();
  n.textContent = (SHOWF.name || "(fără show)") + (dirty ? " *" : "");
  n.classList.toggle("dirty", dirty); n.title = dirty ? "scene schimbate de la ultimul SAVE SHOW / OPEN SHOW" : "salvat";
}
function showfInit(){
  const bar = $("showfBar"); if (!bar || bar._w) return; bar._w = 1;
  $("showfNew").addEventListener("click", showfNew);
  $("showfOpen").addEventListener("click", showfOpen);
  $("showfSave").addEventListener("click", showfSave);
  $("showfClose").addEventListener("click", showfClose);
  $("showFile").addEventListener("change", async ()=>{ const f = $("showFile").files[0]; if (f) await showfOpenText(await f.text(), f.name); });
  showfSync();
}
