/* wing-libfolder.js — LIBRARY → WORKING FOLDER, ca in WING Edit: biblioteca lucreaza pe un dosar de pe
   calculator (SELECT WORKING FOLDER). Lista arata dosarele si fisierele WING (.snap, .show, .snip, .rout,
   .chn / .aux / .bus / .main / .mtx, .fx, .layer, .wav); LOAD le duce unde trebuie, SAVE FILE din LIBRARY
   scrie in dosarul deschis (PRESET EXISTS -> OVERWRITE), CREATE FOLDER / RENAME / DELETE / RESCAN ca in
   WING Edit, iar un .wav are „audio file preview” (cu gain) si LOAD TO USB PLAYER.
   Merge in Chrome si Edge (File System Access). In alte browsere SAVE FILE descarca fisierul, ca pana acum.
   Dosarul ales se tine minte (IndexedDB); dupa o reincarcare a paginii browserul cere din nou voie
   (butonul RECONNECT). Nimic nu se scrie in dosar fara SAVE FILE, CREATE FOLDER, RENAME sau DELETE. */
const LFD = {root:null, path:[], items:[], sel:null, need:null, audio:null, gain:0};
const LFD_TYPES = {snap:"SNAP", show:"SHOW", snip:"SNIP", rout:"ROUT", chn:"CH", aux:"AUX", bus:"BUS", main:"MAIN", mtx:"MTX", fx:"FX", layer:"LAYER", wav:"AUDIO"};
const LFD_BAD = /[\\/:*?"<>|]/;
function lfdExt(nm){ if (/\.show\.json$/i.test(nm)) return "show"; const m = /\.([a-z0-9]+)$/i.exec(nm); return m ? m[1].toLowerCase() : ""; }
const lfdCur = ()=> LFD.path[LFD.path.length - 1] || null;
const lfdPathTxt = ()=> LFD.path.map((h)=>h.name).join(" / ") || "—";
function lfdSay(t){ const s = document.getElementById("status"); if (s) s.textContent = t; }
function lfdEl(tag, cls, txt){ const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function lfdBtn(txt, fn, off, title){ const b = lfdEl("button", "libbtn", txt); b.disabled = !!off; if (title) b.title = title; b.addEventListener("click", fn); return b; }
const lfdSize = (n)=> n == null ? "" : n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : n >= 1024 ? Math.round(n / 1024) + " KB" : n + " B";
function lfdDate(t){ const d = new Date(t), p = (x)=>String(x).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()); }
async function lfdAsk(title, lines, btns){ return typeof weAsk === "function" ? weAsk(title, lines, btns) : null; }

/* ---------- dosarul ales, tinut minte intre sesiuni ---------- */
function lfdDb(){
  return new Promise((res, rej)=>{ const r = indexedDB.open("wingsim-folder", 1);
    r.onupgradeneeded = ()=>r.result.createObjectStore("h"); r.onsuccess = ()=>res(r.result); r.onerror = ()=>rej(r.error); });
}
async function lfdStore(h){
  try{ const db = await lfdDb();
    await new Promise((res)=>{ const t = db.transaction("h", "readwrite"); if (h) t.objectStore("h").put(h, "root"); else t.objectStore("h").delete("root"); t.oncomplete = res; t.onerror = res; t.onabort = res; });
    db.close(); }catch(_){}
}
async function lfdRestore(){
  try{ const db = await lfdDb();
    const h = await new Promise((res)=>{ const r = db.transaction("h").objectStore("h").get("root"); r.onsuccess = ()=>res(r.result || null); r.onerror = ()=>res(null); });
    db.close(); return h; }catch(_){ return null; }
}
async function lfdPerm(h, ask){
  if (!h || !h.queryPermission) return true; // dosarul privat al browserului (OPFS) nu cere voie
  const o = {mode:"readwrite"};
  try{ if (await h.queryPermission(o) === "granted") return true; return ask ? (await h.requestPermission(o)) === "granted" : false; }catch(_){ return false; }
}
async function lfdSetRoot(h, persist){
  LFD.root = h; LFD.path = [h]; LFD.sel = null; LFD.need = null;
  if (persist !== false) await lfdStore(h);
  await lfdScan();
}
async function lfdPick(){
  if (!window.showDirectoryPicker){ lfdSay("WORKING FOLDER: browserul ăsta nu poate deschide un dosar de pe calculator (merge în Chrome și Edge)."); return; }
  try{
    const h = await window.showDirectoryPicker({id:"wingsim-wf", mode:"readwrite"});
    await lfdSetRoot(h);
    lfdSay("WORKING FOLDER: „" + h.name + "”. SAVE FILE din LIBRARY scrie aici; LOAD aduce fișierele din listă.");
  }catch(e){ if (e && e.name !== "AbortError") lfdSay("WORKING FOLDER: " + (e.message || e) + "."); }
}
async function lfdReconnect(){
  const h = LFD.need; if (!h) return;
  if (await lfdPerm(h, true)) await lfdSetRoot(h, false); else lfdSay("WORKING FOLDER: browserul n-a primit voie la „" + h.name + "”.");
}

/* ---------- lista ---------- */
const lfdSame = async (a, b)=>{ try{ return a === b || (!!a && !!b && await a.isSameEntry(b)); }catch(_){ return false; } };
async function lfdScan(){
  const d = lfdCur(), out = [], gen = LFD.gen = (LFD.gen || 0) + 1; // doar ultima citire scrie lista
  if (d){
    try{
      for await (const [name, h] of d.entries()){
        if (name.startsWith(".")) continue;
        if (h.kind === "directory") out.push({name, h, dir:true, p:d});
        else { const t = LFD_TYPES[lfdExt(name)]; if (t) out.push({name, h, t, p:d}); }
      }
    }catch(e){ lfdSay("FILE I/O ERROR: " + (e.message || e) + "."); }
    for (const x of out) if (!x.dir){ try{ const f = await x.h.getFile(); x.size = f.size; x.date = f.lastModified; }catch(_){} }
  }
  if (gen !== LFD.gen) return; // intre timp s-a cerut alt dosar
  out.sort((a, b)=> (!!b.dir - !!a.dir) || a.name.localeCompare(b.name, undefined, {numeric:true}));
  LFD.items = out;
  if (LFD.sel && !out.some((x)=>x.name === LFD.sel)) LFD.sel = null;
  lfdRender();
}
function lfdEnter(x){ if (!x || !x.dir) return; LFD.path.push(x.h); LFD.sel = null; lfdScan(); }
function lfdUp(){ if (LFD.path.length > 1){ const h = LFD.path.pop(); LFD.sel = h.name; lfdScan(); } }
function lfdCard(){
  let c = document.getElementById("wfCard"); if (c) return c;
  const view = document.querySelector('.view[data-view="library"]'); if (!view) return null;
  c = lfdEl("div", "card wfcard"); c.id = "wfCard"; view.insertBefore(c, view.firstChild); return c;
}
function lfdRender(){
  const c = lfdCard(); if (!c) return;
  c.innerHTML = "";
  c.appendChild(lfdEl("h2", "", "LIBRARY — WORKING FOLDER"));
  const bar = lfdEl("div", "row wfbar");
  if (LFD.need) bar.appendChild(lfdBtn("RECONNECT „" + LFD.need.name + "”", lfdReconnect, false, "browserul cere din nou voie la dosarul ales data trecută"));
  bar.append(lfdBtn("SELECT WORKING FOLDER", lfdPick, false, "alege dosarul cu scene, show-uri și preset-uri (ca în WING Edit)"),
    lfdBtn("RESCAN", lfdScan, !LFD.root, "citește din nou dosarul"), lfdBtn("CREATE FOLDER", lfdMkdir, !LFD.root));
  c.appendChild(bar);
  if (!LFD.root){
    c.appendChild(lfdEl("p", "note", window.showDirectoryPicker
      ? "Alege dosarul în care ții scenele (.snap), show-urile, preset-urile (.chn, .fx …) și fișierele audio. SAVE FILE din LIBRARY scrie apoi acolo, iar LOAD le aduce direct din listă."
      : "Browserul ăsta nu poate deschide un dosar de pe calculator (merge în Chrome și Edge). SAVE FILE descarcă fișierul, LOAD FILE îl alege."));
    return;
  }
  const pth = lfdEl("div", "wfpath");
  LFD.path.forEach((h, i)=>{
    if (i) pth.appendChild(lfdEl("span", "wfsep", "/"));
    const b = lfdEl("button", "wfcrumb", h.name || "—");
    b.addEventListener("click", ()=>{ if (i < LFD.path.length - 1){ LFD.path = LFD.path.slice(0, i + 1); LFD.sel = null; lfdScan(); } });
    pth.appendChild(b);
  });
  c.appendChild(pth);
  const list = lfdEl("div", "wflist");
  if (LFD.path.length > 1){
    const up = lfdEl("div", "wfitem dir up"); up.append(lfdEl("span", "wft t-dir", "DIR"), lfdEl("span", "wfn", ".."), lfdEl("span", "wfs", ""), lfdEl("span", "wfd", ""));
    up.addEventListener("click", (e)=>{ if (e.detail <= 1) lfdUp(); }); list.appendChild(up); // un singur nivel, si la dublu-clic
  }
  for (const x of LFD.items){
    const r = lfdEl("div", "wfitem" + (x.dir ? " dir" : "") + (x.name === LFD.sel ? " sel" : ""));
    r.append(lfdEl("span", "wft t-" + (x.dir ? "dir" : x.t.toLowerCase()), x.dir ? "DIR" : x.t), lfdEl("span", "wfn", x.name),
      lfdEl("span", "wfs", x.dir ? "" : lfdSize(x.size)), lfdEl("span", "wfd", x.date ? lfdDate(x.date) : ""));
    r.title = x.dir ? "dublu-clic: deschide dosarul" : "dublu-clic: LOAD";
    r.addEventListener("click", ()=>{ LFD.sel = x.name; if (x.t === "AUDIO") lfdPreview(x); else lfdRender(); });
    r.addEventListener("dblclick", ()=> x.dir ? lfdEnter(x) : lfdLoad(x));
    list.appendChild(r);
  }
  if (!LFD.items.length) list.appendChild(lfdEl("p", "note", "Dosarul e gol (sau n-are fișiere WING: .snap, .show, .snip, .rout, .chn, .fx, .layer, .wav)."));
  c.appendChild(list);
  const s = LFD.items.find((x)=>x.name === LFD.sel);
  const act = lfdEl("div", "row wfact");
  act.append(lfdBtn(s && s.dir ? "OPEN" : "LOAD", ()=> s && (s.dir ? lfdEnter(s) : lfdLoad(s)), !s, s ? lfdWhat(s) : ""),
    lfdBtn("RENAME", ()=>lfdRename(s), !s), lfdBtn("DELETE", ()=>lfdDelete(s), !s));
  if (s && !s.dir) act.appendChild(lfdEl("span", "note", lfdWhat(s)));
  c.appendChild(act);
  c.appendChild(lfdAudioBox());
}
function lfdWhat(x){
  return x.dir ? "deschide dosarul" : {SNAP:"LOAD: scena devine scena simulatorului (fișierul rămâne neatins)", SHOW:"LOAD: deschide show-ul (OPEN SHOW)",
    SNIP:"LOAD: intră în lista SCENES (snippet)", ROUT:"LOAD: intră în lista SCENES (doar rutarea)", CH:"LOAD: intră în preset-urile de canal",
    AUX:"LOAD: intră în preset-urile de canal", BUS:"LOAD: intră în preset-urile de bus", MAIN:"LOAD: intră în preset-urile de main",
    MTX:"LOAD: intră în preset-urile de matrice", FX:"LOAD: intră în preset-urile de FX", LAYER:"LOAD: fader layer-ul ales", AUDIO:"LOAD: în USB PLAYER"}[x.t] || "";
}

/* ---------- LOAD ---------- */
async function lfdLoad(x){
  if (!x || x.dir) return;
  let f; try{ f = await x.h.getFile(); }catch(e){ await lfdAsk("FILE I/O ERROR", [x.name, {t:e.message || String(e), cls:"dim"}], [["ok", "OK"]]); return; }
  if (x.t === "SNAP"){ if (typeof loadSnapFile === "function") await loadSnapFile(f); }
  else if (x.t === "SHOW"){ if (typeof showfOpenText === "function") await showfOpenText(await f.text(), f.name); }
  else if (x.t === "SNIP" || x.t === "ROUT"){ if (typeof showImportFile === "function") await showImportFile(f); }
  else if (x.t === "FX"){ if (typeof libFxFromFile === "function") await libFxFromFile(f); }
  else if (["CH", "AUX", "BUS", "MAIN", "MTX"].includes(x.t)){ if (typeof libChFromFile === "function") await libChFromFile(f); }
  else if (x.t === "LAYER"){ if (typeof lyLoadFile === "function") await lyLoadFile(f); }
  else if (x.t === "AUDIO"){ if (typeof playerLoad === "function") await playerLoad(f); }
}

/* ---------- SAVE FILE: in dosarul deschis (altfel se descarca) ----------
   intoarce false (niciun dosar: descarca), "ok", "cancel" (exista si n-ai vrut OVERWRITE) sau "err".
   opt: true = fara mesaj; {quiet, keep:true} = nu suprascrie niciodata (scenele .snap: „nume-2.snap”);
   {title, q} = intrebarea de suprascriere (SHOW EXISTS / OVERWRITE EXISTING SHOW?) */
const lfdHas = async (d, n)=>{ try{ await d.getFileHandle(n); return true; }catch(_){ return false; } };
async function lfdWrite(name, text, opt){
  const d = lfdCur(); if (!d || LFD.need) return false;
  const o = opt === true ? {quiet:true} : (opt || {});
  name = String(name || "preset").replace(/[\\/:*?"<>|]+/g, "_");
  let exists = await lfdHas(d, name);
  if (exists && o.keep){ // fisier NOU: niciun .snap din dosar nu se suprascrie
    const m = /^(.*?)(\.[^.]+)?$/.exec(name);
    for (let k = 2; k < 1000 && exists; k++){ const n2 = m[1] + "-" + k + (m[2] || ""); if (!(await lfdHas(d, n2))){ name = n2; exists = false; } }
  }
  if (exists && await lfdAsk(o.title || "PRESET EXISTS", ["„" + name + "”", {t:o.q || "OVERWRITE EXISTING PRESET?", cls:"warn"}], [[null, "CANCEL"], ["ow", "OVERWRITE"]]) !== "ow"){
    lfdSay("SAVE FILE: „" + name + "” n-a fost scris (există deja în " + lfdPathTxt() + ")."); return "cancel";
  }
  try{ const fh = await d.getFileHandle(name, {create:true}), w = await fh.createWritable(); await w.write(text); await w.close(); }
  catch(e){ await lfdAsk("FILE WRITE ERROR", [name, {t:e.message || String(e), cls:"dim"}], [["ok", "OK"]]); return "err"; }
  LFD.sel = name; await lfdScan();
  LFD.last = name;
  if (!o.quiet) lfdSay("SAVE FILE: „" + name + "” e în " + lfdPathTxt() + ".");
  return "ok";
}

/* ---------- CREATE FOLDER / RENAME / DELETE ---------- */
async function lfdMkdir(){
  const d = lfdCur(); if (!d || typeof weAskName !== "function") return;
  const v = await weAskName("CREATE FOLDER", lfdPathTxt(), "NEW FOLDER", 64); if (!v) return;
  if (LFD_BAD.test(v)){ await lfdAsk("FILE I/O ERROR", ["„" + v + "”", {t:"numele nu poate avea \\ / : * ? \" < > |", cls:"dim"}], [["ok", "OK"]]); return; }
  try{ await d.getDirectoryHandle(v, {create:true}); }catch(e){ await lfdAsk("FILE I/O ERROR", [v, {t:e.message || String(e), cls:"dim"}], [["ok", "OK"]]); return; }
  LFD.sel = v; await lfdScan();
}
async function lfdRename(x){
  if (!x || typeof weAskName !== "function") return;
  const v = await weAskName("RENAME", lfdPathTxt() + " / " + x.name, x.name, 64); if (!v || v === x.name) return;
  const err = async (why)=>{ await lfdAsk("RENAMING ERROR", [x.name + " → " + v, {t:why, cls:"dim"}], [["ok", "OK"]]); };
  if (LFD_BAD.test(v)) return err("numele nu poate avea \\ / : * ? \" < > |");
  const d = x.p || lfdCur(), caseOnly = v.toLowerCase() === x.name.toLowerCase(); // a.snap -> A.snap: acelasi fisier pe Mac / Windows
  const taken = async (n)=>{ if (await lfdHas(d, n)) return true; try{ await d.getDirectoryHandle(n); return true; }catch(_){ return false; } };
  if (!caseOnly && (LFD.items.some((y)=>y.name.toLowerCase() === v.toLowerCase()) || await taken(v))) return err("în dosar există deja „" + v + "”");
  const wasAudio = LFD.audio && await lfdSame(LFD.audio.x && LFD.audio.x.h, x.h);
  try{
    let moved = false;
    if (typeof x.h.move === "function"){ try{ await x.h.move(v); moved = true; }catch(e){ if (x.dir || caseOnly) throw e; } }
    if (!moved){
      if (x.dir) throw new Error("browserul ăsta nu poate redenumi dosare");
      if (caseOnly) throw new Error("browserul ăsta nu poate schimba doar literele mari / mici");
      const f = await x.h.getFile(), nh = await d.getFileHandle(v, {create:true}), w = await nh.createWritable(); await w.write(f); await w.close(); await d.removeEntry(x.name);
    }
  }catch(e){ return err(e.message || String(e)); }
  if (wasAudio) lfdAudioStop(true);
  LFD.sel = v; await lfdScan();
}
async function lfdDelete(x){
  if (!x) return;
  const lines = x.dir ? ["„" + x.name + "”", {t:"ALL FILES AND FOLDERS INSIDE WILL BE DELETED!", cls:"warn"}, {t:"se șterg de pe disc, nu ajung în coș", cls:"dim"}]
    : ["„" + x.name + "”", {t:"fișierul se șterge de pe disc (nu ajunge în coș)", cls:"dim"}];
  if (await lfdAsk(x.dir ? "DELETE FOLDER" : "DELETE FILES/FOLDER", lines, [[null, "CANCEL"], ["del", "DELETE"]]) !== "del") return;
  const wasAudio = LFD.audio && await lfdSame(LFD.audio.x && LFD.audio.x.h, x.h);
  try{ await (x.p || lfdCur()).removeEntry(x.name, {recursive:!!x.dir}); } // din dosarul in care era fisierul
  catch(e){ await lfdAsk("CAN'T DELETE FILE", [x.name, {t:e.message || String(e), cls:"dim"}], [["ok", "OK"]]); return; }
  if (wasAudio) lfdAudioStop(true);
  LFD.sel = null; await lfdScan();
  lfdSay("DELETE: „" + x.name + "” s-a șters din " + lfdPathTxt() + ".");
}

/* ---------- audio file preview (pe difuzoarele calculatorului, ca in WING Edit; nu trece prin mixer) ---------- */
function lfdAudioStop(drop){
  const a = LFD.audio; if (!a) return;
  if (a.el){ try{ a.el.pause(); }catch(_){} }
  if (drop){ if (a.url) URL.revokeObjectURL(a.url); LFD.audio = null; }
}
async function lfdPreview(x){
  if (LFD.audio && await lfdSame(LFD.audio.x && LFD.audio.x.h, x.h)){ lfdRender(); return; } // acelasi fisier (nu doar acelasi nume)
  lfdAudioStop(true);
  try{
    const f = await x.h.getFile(), url = URL.createObjectURL(f), el = new Audio(url);
    el.volume = Math.pow(10, LFD.gain / 20);
    LFD.audio = {name:x.name, x, url, el, size:f.size};
    el.addEventListener("loadedmetadata", ()=>lfdRender());
    el.addEventListener("ended", ()=>lfdRender());
  }catch(e){ lfdSay("audio file preview: nu pot citi „" + x.name + "” (" + (e.message || e) + ")."); }
  lfdRender();
}
function lfdAudioBox(){
  const b = lfdEl("div", "wfaudio"), a = LFD.audio;
  b.appendChild(lfdEl("div", "wfat", "audio file preview"));
  if (!a){ b.appendChild(lfdEl("div", "wfan", "(NO AUDIO FILE SELECTED)")); return b; }
  const dur = a.el && isFinite(a.el.duration) ? a.el.duration : null;
  b.appendChild(lfdEl("div", "wfan", a.name + (dur != null ? " · " + Math.floor(dur / 60) + ":" + String(Math.floor(dur % 60)).padStart(2, "0") : "")));
  const r = lfdEl("div", "row");
  const playing = a.el && !a.el.paused;
  r.appendChild(lfdBtn(playing ? "■ STOP" : "▶ PLAY", ()=>{ if (!a.el) return; if (a.el.paused){ a.el.play().catch(()=>{}); } else { a.el.pause(); a.el.currentTime = 0; } setTimeout(lfdRender, 30); }));
  const g = lfdEl("label", "wfgain"); g.appendChild(lfdEl("span", "", "gain"));
  const sl = document.createElement("input"); sl.type = "range"; sl.min = "-40"; sl.max = "0"; sl.step = "0.5"; sl.value = String(LFD.gain);
  const gv = lfdEl("b", "", LFD.gain.toFixed(1));
  sl.addEventListener("input", ()=>{ LFD.gain = +sl.value; gv.textContent = LFD.gain.toFixed(1); if (a.el) a.el.volume = Math.pow(10, LFD.gain / 20); });
  g.append(sl, gv); r.appendChild(g);
  r.appendChild(lfdBtn("LOAD TO USB PLAYER", ()=>{ lfdAudioStop(false); lfdLoad(a.x); setTimeout(lfdRender, 30); }));
  b.appendChild(r);
  return b;
}

(async function lfdInit(){
  lfdRender();
  const h = await lfdRestore(); if (!h) return;
  if (await lfdPerm(h, false)) await lfdSetRoot(h, false); else { LFD.need = h; lfdRender(); }
})();
