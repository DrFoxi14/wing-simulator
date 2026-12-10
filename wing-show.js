"use strict";
/* SHOW CONTROL, ca in WING Edit: SCENES + SAFES.
   STORE pune mixul de acum (exact ce ar iesi la EXPORT .snap) ca scena in
   browser (IndexedDB); RECALL o aduce inapoi, dar ce e SAFE (ce_data/safes:
   canale, AUX, busuri, mainuri, matrice, DCA, mute groups, FX, surse si
   iesiri) ramane cum e acum, ca pe consola. SAFES sunt globale: nu vin din
   scena chemata. LOAD (fisier .snap) incarca scena asa cum e, fara SAFES. */
const SAFE_GROUPS = [["ch", "CH", 40], ["aux", "AUX", 8], ["bus", "BUS", 16], ["main", "MAIN", 4], ["mtx", "MTX", 8],
  ["dca", "DCA", 16], ["mute", "MUTE GRP", 8], ["fx", "FX", 16]];
const SAFE_AE = {ch:"ch", aux:"aux", bus:"bus", main:"main", mtx:"mtx", dca:"dca", mute:"mgrp", fx:"fx"};
/* AREA: straturile fiecarei sectiuni de fadere (ce_data/layer/L, C, R ...), cate un semn pe strat */
const SAFE_AREA = [["LEFT", "L", 7], ["CENTER", "C", 6], ["RIGHT", "R", 7], ["COMPACT", "CMPCT", 9], ["RACK", "RCK", 5], ["EXTERN", "EXT", 8], ["VIRTUAL", "VRT", 8]];
/* CUSTOM: paginile CUSTOM CONTROLS (ce_data/user), in ordinea de pe consola */
const SAFE_CUSTOM = ["gpio", "user", "daw1", "daw2", "daw3", "daw4", ...Array.from({length:16}, (_, i)=>String(i + 1)), "U1", "U2", "U3", "U4", "MM", "D1", "D2", "D3", "D4"];
const SAFE_CUSTOM_LAB = (k)=> /^\d+$/.test(k) ? "P" + k : k.toUpperCase();
/* SETUP: CONFIG (ce_data/cfg), REMOTE (MIDI / DAW / OSC), GPIO */
const SAFE_SETUP = [["CONFIG", ["cfg"]], ["REMOTE", ["midi", "daw", "osc"]], ["GPIO", ["gpio"]]];
function parseSafes(raw){
  const s = ((raw && raw.ce_data) || {}).safes || {}, flags = (str, n)=>Array.from({length:n}, (_, i)=>String(str || "")[i] === "+");
  const R = {on:true};
  for (const [k, , n] of SAFE_GROUPS) R[k] = flags(s[k], n);
  for (const io of ["source", "output"]){
    R[io] = {};
    for (const [g, str] of Object.entries(s[io] || {})) R[io][g] = flags(str, String(str || "").length);
  }
  R.area = {}; for (const [a, , n] of SAFE_AREA) R.area[a] = flags((s.area || {})[a], Math.max(n, String((s.area || {})[a] || "").length));
  R.custom = flags(s.custom, SAFE_CUSTOM.length); R.setup = flags(s.setup, SAFE_SETUP.length);
  return R;
}
let safesCfg = parseSafes(null);
const safeStr = (a)=> a.map(x=>x ? "+" : " ").join("");
/* scena chemata, cu SAFES: ce e safe se ia din mixul de acum */
function applySafes(scene, now, S){
  const out = JSON.parse(JSON.stringify(scene)), ae = out.ae_data || (out.ae_data = {}), na = (now && now.ae_data) || {};
  const put = (dst, src, k)=>{ if (src && src[k] !== undefined) dst[k] = JSON.parse(JSON.stringify(src[k])); };
  const kept = [];
  for (const [k, lab] of SAFE_GROUPS){
    const sec = SAFE_AE[k]; if (!na[sec]) continue;
    ae[sec] = ae[sec] || {};
    (S[k] || []).forEach((on, i)=>{ if (on && na[sec][String(i + 1)] !== undefined){ put(ae[sec], na[sec], String(i + 1)); kept.push(lab + (i + 1)); } });
  }
  const io = ae.io || (ae.io = {}), nio = na.io || {};
  for (const [kind, key] of [["source", "in"], ["output", "out"]]){
    for (const [g, fl] of Object.entries(S[kind] || {})){
      const from = (nio[key] || {})[g]; if (!from) continue;
      io[key] = io[key] || {}; io[key][g] = io[key][g] || {};
      fl.forEach((on, i)=>{ if (on && from[String(i + 1)] !== undefined){ put(io[key][g], from, String(i + 1)); kept.push((kind === "source" ? "IN " : "OUT ") + g + (i + 1)); } });
    }
  }
  // AREA / CUSTOM / SETUP (ce_data): straturile, paginile CC si setarile safe raman cele de acum
  const ce = out.ce_data || (out.ce_data = {}), nce = (now && now.ce_data) || {};
  for (const [a, k] of SAFE_AREA){
    const from = (nce.layer || {})[k]; if (!from) continue;
    ce.layer = ce.layer || {}; ce.layer[k] = ce.layer[k] || {};
    ((S.area || {})[a] || []).forEach((on, i)=>{ if (on && from[String(i + 1)] !== undefined){ put(ce.layer[k], from, String(i + 1)); kept.push(a + " L" + (i + 1)); } });
  }
  (S.custom || []).forEach((on, i)=>{ const k = SAFE_CUSTOM[i];
    if (on && k && nce.user && nce.user[k] !== undefined){ ce.user = ce.user || {}; put(ce.user, nce.user, k); kept.push("CC " + SAFE_CUSTOM_LAB(k)); } });
  (S.setup || []).forEach((on, i)=>{ if (!on || !SAFE_SETUP[i]) return; let any = 0;
    for (const k of SAFE_SETUP[i][1]) if (nce[k] !== undefined){ put(ce, nce, k); any = 1; }
    if (any) kept.push("SETUP " + SAFE_SETUP[i][0]); });
  // SAFES sunt globale: raman cele de acum
  if (now && now.ce_data && now.ce_data.safes){ out.ce_data = out.ce_data || {}; out.ce_data.safes = JSON.parse(JSON.stringify(now.ce_data.safes)); }
  return {scene:out, kept};
}
/* ---- SCOPE pe fiecare scena, ca pe WING (LIBRARY -> SCOPE): ce aduce scena la RECALL.
   Ce e scos din scope ramane cum e acum (ca un SAFE doar pentru scena asta).
   CONTENTS (iconitele portocalii) aleg ce parti ale fasiilor din scope se incarca. */
const SCOPE_CONTENTS = ["CUST", "TAGS", "CONN", "IN", "FILTER", "DELAY", "GATE", "DYN", "PRE", "POST", "EQ", "PAN", "MAIN", "SEND", "FDR", "MUTE", "CONFIG"];
const SCOPE_TIP = {CUST:"iconiță, nume, culoare, LED", TAGS:"tag-uri, DCA, mute groups", CONN:"sursa (MAIN / ALT), INPUT SELECT", IN:"TRIM, BALANCE, Ø",
  FILTER:"LC / HC / TILT", DELAY:"DELAY on/off și timpul", GATE:"tot gate-ul (model, setări, sidechain)", DYN:"toată dinamica (model, setări, sidechain)",
  PRE:"FX-ul pe INSERT 1 / PRE (fără setările FX)", POST:"FX-ul pe INSERT 2 / POST, AUTOMIX", EQ:"tot EQ-ul (și TAP EQ)", PAN:"PAN și WIDTH",
  MAIN:"trimiterile spre MAIN 1–4 (aleg care mai jos)", SEND:"trimiterile spre busuri / matrice (aleg care mai jos)", FDR:"fader-ul", MUTE:"mute-ul canalului",
  CONFIG:"ordinea procesării, tap point, busul de solo"};
const SCOPE_PATHS = {CUST:[["name"], ["col"], ["icon"], ["led"], ["clink"]], TAGS:[["tags"]],
  CONN:[["in", "conn"], ["in", "set", "srcauto"], ["in", "set", "altsrc"]], IN:[["in", "set", "trim"], ["in", "set", "bal"], ["in", "set", "inv"]],
  FILTER:[["flt"]], DELAY:[["in", "set", "dlyon"], ["in", "set", "dly"], ["in", "set", "dlymode"], ["dly"]],
  GATE:[["gate"], ["gatesc"]], DYN:[["dyn"], ["dynsc"], ["dynxo"]], PRE:[["preins"]], POST:[["postins"]], EQ:[["eq"], ["peq"]], PAN:[["pan"], ["wid"]],
  FDR:[["fdr"]], MUTE:[["mute"]], CONFIG:[["proc"], ["ptap"], ["tapwid"], ["mon"], ["solosafe"], ["busmode"], ["busmono"]]};
const SEND_KEYS = [...Array.from({length:16}, (_, i)=>String(i + 1)), ...Array.from({length:8}, (_, i)=>"MX" + (i + 1))];
const SEND_LAB = (i)=> i < 16 ? "B" + (i + 1) : "X" + (i - 15);
function scopeFull(){
  const io = ((sceneRaw && sceneRaw.ae_data) || {}).io || {}, ce = (sceneRaw && sceneRaw.ce_data) || {}, all = (n)=>Array(n).fill(true);
  const R = {};
  for (const [k, , n] of SAFE_GROUPS) R[k] = all(n);
  R.source = {}; for (const [g, v] of Object.entries(io.in || {})) R.source[g] = all(Object.keys(v).length);
  R.output = {}; for (const [g, v] of Object.entries(io.out || {})) R.output[g] = all(Object.keys(v).length);
  R.area = {}; for (const [a, k, n] of SAFE_AREA) R.area[a] = all(Math.max(n, Object.keys((ce.layer || {})[k] || {}).length));
  R.custom = all(SAFE_CUSTOM.length); R.setup = all(SAFE_SETUP.length);
  R.contents = all(SCOPE_CONTENTS.length); R.mainsend = all(4); R.bussend = all(24);
  return R;
}
function scopeIsFull(sc){
  if (!sc) return true;
  const chk = (v)=> Array.isArray(v) ? v.every(Boolean) : (v && typeof v === "object") ? Object.values(v).every(chk) : true;
  return chk(sc);
}
const sxGet = (o, p)=> p.reduce((x, k)=> (x && typeof x === "object") ? x[k] : undefined, o);
function sxPut(o, p, v){ let x = o; for (const k of p.slice(0, -1)){ if (!x[k] || typeof x[k] !== "object") x[k] = {}; x = x[k]; } x[p[p.length - 1]] = JSON.parse(JSON.stringify(v)); }
function applyScope(scene, now, sc){
  if (!sc || !now || scopeIsFull(sc)) return {scene, out:[]};
  const inv = (a)=> (a || []).map(v=>!v), invMap = (m)=> Object.fromEntries(Object.entries(m || {}).map(([k, v])=>[k, inv(v)]));
  const S = {on:true, source:invMap(sc.source), output:invMap(sc.output), area:invMap(sc.area), custom:inv(sc.custom), setup:inv(sc.setup)};
  for (const [k] of SAFE_GROUPS) S[k] = inv(sc[k]);
  const r = applySafes(scene, now, S), out = r.scene, ae = out.ae_data || {}, na = now.ae_data || {};
  if (scene.ce_data && scene.ce_data.safes){ out.ce_data.safes = JSON.parse(JSON.stringify(scene.ce_data.safes)); } // SAFES le pun SAFES, nu SCOPE
  const offC = SCOPE_CONTENTS.filter((c, i)=>!(sc.contents || [])[i]);
  const mainOff = [1, 2, 3, 4].filter((n, i)=>sc.mainsend && !sc.mainsend[i]).map(String);
  const sendOff = SEND_KEYS.filter((k, i)=>sc.bussend && !sc.bussend[i]);
  if (offC.length || mainOff.length || sendOff.length) for (const [k] of SAFE_GROUPS){
    if (k === "fx") continue;
    const sec = SAFE_AE[k];
    (sc[k] || []).forEach((on, i)=>{
      const sn = (ae[sec] || {})[String(i + 1)], nn = (na[sec] || {})[String(i + 1)]; if (!on || !sn || !nn) return;
      for (const c of offC){
        if (c === "MAIN"){ if (nn.main) sn.main = JSON.parse(JSON.stringify(nn.main)); continue; }
        if (c === "SEND"){ if (nn.send) sn.send = JSON.parse(JSON.stringify(nn.send)); continue; }
        for (const p of SCOPE_PATHS[c] || []){ const v = sxGet(nn, p); if (v !== undefined) sxPut(sn, p, v); }
      }
      if (!offC.includes("MAIN")) for (const m of mainOff){ const v = sxGet(nn, ["main", m]); if (v !== undefined) sxPut(sn, ["main", m], v); }
      if (!offC.includes("SEND")) for (const s of sendOff){ const v = sxGet(nn, ["send", s]); if (v !== undefined) sxPut(sn, ["send", s], v); }
    });
  }
  return {scene:out, out:r.kept.concat(offC.map(c=>"(" + c + ")"))};
}
async function showSetScope(id, sc){
  const rec = SHOW.list.find(x=>x.id === id); if (!rec) return;
  const v = scopeIsFull(sc) ? undefined : sc;
  await showTx("readwrite", (st)=>showReq(st.put(Object.assign({}, rec, {scope:v}))));
  rec.scope = v;
}
/* editorul SCOPE al unei scene (sub randul ei) */
function buildScopeEditor(box, rec){
  box.innerHTML = "";
  const sc = rec.scope ? JSON.parse(JSON.stringify(rec.scope)) : scopeFull();
  const full = scopeFull(); // grupuri noi (ex. alt .snap incarcat): completate cu "in scope"
  for (const k of Object.keys(full)) if (sc[k] === undefined) sc[k] = full[k];
  for (const m of ["source", "output", "area"]) for (const g of Object.keys(full[m])) if (!sc[m][g]) sc[m][g] = full[m][g];
  const save = ()=>{ showSetScope(rec.id, sc).then(()=>{ buildScopeEditor(box, rec); renderShowBadges(); }); };
  const top = document.createElement("div"); top.className = "safetop";
  const mk = (t, fn, title)=>{ const b = document.createElement("button"); b.className = "libhb"; b.textContent = t; if (title) b.title = title; b.addEventListener("click", fn); return b; };
  const setAll = (v)=>{ const walk = (o)=>{ for (const k of Object.keys(o)){ if (Array.isArray(o[k])) o[k] = o[k].map(()=>v); else if (o[k] && typeof o[k] === "object") walk(o[k]); } }; walk(sc); };
  const n = scopeIsFull(sc) ? "tot" : "parțial";
  const lab = document.createElement("span"); lab.className = "note"; lab.textContent = "SCOPE „" + rec.name + "”: " + n + " — galben = se încarcă la RECALL, gri = rămâne cum e acum.";
  top.append(mk("ALL", ()=>{ setAll(true); save(); }, "scena aduce tot"), mk("NONE", ()=>{ setAll(false); save(); }, "scena nu aduce nimic (apoi alegi ce vrei)"), lab);
  box.appendChild(top);
  let host = box;
  const grid = (lab, arr, labs, cls)=>{
    const row = document.createElement("div"); row.className = "saferow";
    const h = document.createElement("small"); h.textContent = lab; row.appendChild(h);
    const g = document.createElement("div"); g.className = "safegrid";
    arr.forEach((v, i)=>{ const e = document.createElement("button"); e.className = "safeb scb" + (cls ? " " + cls : "") + (v ? " on" : ""); e.textContent = labs ? labs[i] : String(i + 1);
      e.title = (labs ? labs[i] : lab + " " + (i + 1)) + (cls === "cont" ? " — " + (SCOPE_TIP[labs[i]] || "") : "") + (v ? " · în scope" : " · rămâne cum e");
      e.addEventListener("click", ()=>{ arr[i] = !arr[i]; save(); }); g.appendChild(e); });
    row.appendChild(g); host.appendChild(row);
  };
  grid("CONTENTS", sc.contents, SCOPE_CONTENTS, "cont wide");
  grid("MAIN", sc.mainsend, ["M1", "M2", "M3", "M4"], "cont");
  grid("SEND", sc.bussend, SEND_KEYS.map((k, i)=>SEND_LAB(i)), "cont");
  for (const [k, lab] of SAFE_GROUPS) grid(lab, sc[k]);
  for (const [io, lab] of [["source", "SOURCE"], ["output", "OUTPUT"], ["area", "AREA"]]){
    const gs = Object.entries(sc[io]); if (!gs.length) continue;
    const det = document.createElement("details"); det.className = "safedet"; det.open = gs.some(([, fl])=>!fl.every(Boolean));
    det.innerHTML = "<summary>" + lab + "</summary>"; box.appendChild(det);
    host = det; for (const [g, fl] of gs) grid(g, fl); host = box;
  }
  grid("CUSTOM", sc.custom, SAFE_CUSTOM.map(SAFE_CUSTOM_LAB), "wide");
  grid("SETUP", sc.setup, SAFE_SETUP.map(x=>x[0]), "wide");
}
function renderShowBadges(){
  document.querySelectorAll("#showList .showrow").forEach(r=>{
    const x = SHOW.list.find(y=>String(y.id) === r.dataset.id); const b = r.querySelector(".scopebtn");
    if (x && b) b.classList.toggle("part", !scopeIsFull(x.scope));
  });
}
/* ---- scenele, in IndexedDB (un .snap are ~370 KB) */
const SHOW_DB = "wingsim", SHOW_ST = "scenes";
function showDb(){
  return new Promise((res, rej)=>{
    const r = indexedDB.open(SHOW_DB, 1);
    r.onupgradeneeded = ()=>{ if (!r.result.objectStoreNames.contains(SHOW_ST)) r.result.createObjectStore(SHOW_ST, {keyPath:"id", autoIncrement:true}); };
    r.onsuccess = ()=>res(r.result); r.onerror = ()=>rej(r.error);
  });
}
async function showTx(mode, fn){
  const db = await showDb();
  return new Promise((res, rej)=>{
    const t = db.transaction(SHOW_ST, mode), st = t.objectStore(SHOW_ST); let out;
    Promise.resolve(fn(st)).then((v)=>{ out = v; });
    t.oncomplete = ()=>{ db.close(); res(out); }; t.onerror = ()=>{ db.close(); rej(t.error); };
  });
}
const showReq = (r)=> new Promise((res, rej)=>{ r.onsuccess = ()=>res(r.result); r.onerror = ()=>rej(r.error); });
async function showList(){ return (await showTx("readonly", (st)=>showReq(st.getAll()))) || []; }
let SHOW = {list:[], armed:null, armT:0, undo:null, sel:-1};
/* SHOW CONTROL de pe consola (CUSTOM CONTROLS -> SHOW): ◀ / ▶ aleg scena, GO o cheama */
function showSelMove(d){
  const n = SHOW.list.length; if (!n){ SHOW.sel = -1; return; }
  SHOW.sel = SHOW.sel < 0 ? (d > 0 ? 0 : n - 1) : Math.max(0, Math.min(n - 1, SHOW.sel + d)); renderShow();
}
/* GO cheama scena aleasa si muta cursorul pe urmatoarea (GO, GO, GO ... ca la Show Control) */
async function showGoSel(){
  const i = SHOW.sel, x = SHOW.list[i];
  if (!x){ $("status").textContent = "SHOW: alege întâi o scenă cu ◀ / ▶."; return false; }
  const ok = await showRecall(x.id);
  if (ok){ SHOW.cur = x.id; const j = SHOW.list.findIndex(y=>y.id === x.id); SHOW.sel = j >= 0 && j < SHOW.list.length - 1 ? j + 1 : j; renderShow(); }
  if (typeof buildCC === "function") buildCC(); return ok;
}
/* GONEXT / GOPREV: scena de dupa / dinainte de cea CURENTA (cea chemata ultima), chemata direct */
async function showGoStep(d){
  const n = SHOW.list.length, j = SHOW.list.findIndex(x=>x.id === SHOW.cur);
  if (j < 0 || !n){ showSelMove(d); return showGoSel(); }
  const k = j + d; if (k < 0 || k >= n){ $("status").textContent = "SHOW: " + (d > 0 ? "e ultima scenă" : "e prima scenă") + "."; return false; }
  SHOW.sel = k; return showGoSel();
}
/* numele "Scena~explicatie": partea de dupa ~ e randul mic, ca pe consola */
const showSplit = (nm)=>{ const s = String(nm || ""), i = s.indexOf("~"); return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i + 1)]; };
async function showRefresh(){ const was = SHOW.list[SHOW.sel]; try{ SHOW.list = await showList(); }catch(_){ SHOW.list = []; }
  SHOW.sel = was ? SHOW.list.findIndex(x=>x.id === was.id) : -1; renderShow(); if (typeof buildCC === "function") buildCC(); }
function showNowJson(){
  if (!sceneRaw){ $("status").textContent = "SCENES: încarcă întâi un .snap (scena ta de pe WING)."; return null; }
  if (preset === "bypass"){ $("status").textContent = "SCENES: ești pe Bypass. Treci pe Actual sau Rețeta, apoi STORE."; return null; }
  return buildSnapExport();
}
async function showStore(name, id){
  const now = showNowJson(); if (!now) return false;
  const nm = String(name || "").trim() || (sceneName + " " + (SHOW.list.length + 1));
  const rec = {name:nm.slice(0, 32), date:new Date().toLocaleString("ro-RO"), from:sceneName, text:JSON.stringify(now)};
  if (id != null){ rec.id = id; // UPDATE: scena isi pastreaza tag-ul, SCOPE-ul si sirul MIDI
    const old = SHOW.list.find(x=>x.id === id); if (old) for (const k of ["tag", "scope", "midi_tx"]) if (old[k] != null) rec[k] = old[k]; }
  await showTx("readwrite", (st)=>showReq(st.put(rec)));
  $("status").textContent = "SCENES: " + (id != null ? "UPDATE " : "STORE ") + "„" + rec.name + "”.";
  await showRefresh(); return true;
}
/* ---- SNIPPETS, ca pe WING: REC tine minte doar parametrii pe care ii schimbi;
   LOAD (sau GO in SHOW) ii pune peste mixul de acum, restul ramane cum e. */
/* REC FOCUS, ca in WING Edit: ce urmareste REC-ul unui snippet (fasii, DCA, mute groups, FX, CONFIG, I/O).
   Fara REC FOCUS, REC nu porneste (NO ACTIVE RECORD FOCUS / PLEASE EDIT RECORD FOCUS TO ENABLE RECORDING).
   LOAD FOCUS ia ca REC FOCUS parametrii unui snippet salvat. */
function snipFocusRead(){ try{ const v = JSON.parse(localStorage.getItem("wingSnipFocus") || "[]"); return Array.isArray(v) ? v.filter(x=>typeof x === "string") : []; }catch(_){ return []; } }
const SNIP = {on:false, base:null, focus:snipFocusRead()};
function snipFocusSet(list){ SNIP.focus = [...new Set(list)]; try{ localStorage.setItem("wingSnipFocus", JSON.stringify(SNIP.focus)); }catch(_){} renderSnipBtn(); }
const snipInFocus = (p)=>{ const s = p.join("/"); return SNIP.focus.some(f=>s === f || s.startsWith(f + "/")); };
const SNIP_FOCUS_GRP = [["CHANNELS", "ch", 40, "CH"], ["AUX", "aux", 8, "AUX"], ["BUSES", "bus", 16, "BUS"], ["MAINS", "main", 4, "MAIN"],
  ["MATRICES", "mtx", 8, "MTX"], ["DCA", "dca", 16, "DCA"], ["MUTE GROUPS", "mgrp", 8, "MGRP"], ["FX", "fx", 16, "FX"]];
function snipFocusLab(f){
  const m = /^ae_data\/(ch|aux|bus|main|mtx|dca|mgrp|fx)\/(\d+)$/.exec(f);
  if (m) return SNIP_FOCUS_GRP.find(g=>g[1] === m[1])[3] + m[2];
  return f === "ae_data/cfg" ? "CONFIG" : f === "ae_data/io" ? "I/O" : f.replace(/^ae_data\//, "");
}
function snipFocusOpen(){
  const E = (t, c, x)=>{ const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const sel = new Set(SNIP.focus), btn = {}, extra = SNIP.focus.filter(f=>!/^ae_data\/(ch|aux|bus|main|mtx|dca|mgrp|fx)\/\d+$|^ae_data\/(cfg|io)$/.test(f));
  const ov = E("div", "wedlg"), box = E("div", "wedlg-box feedbox snipfocus"), body = E("div", "wedlg-b"), row = E("div", "wedlg-r");
  box.appendChild(E("div", "wedlg-t", "REC FOCUS"));
  const cnt = E("small", "", "");
  const paint = ()=>{ for (const [f, b] of Object.entries(btn)) b.classList.toggle("sel", sel.has(f)); cnt.textContent = sel.size + " în focus"; };
  const top = E("div", "feedtop"), all = E("button", "libsc", "ALL"), cu = E("button", "libsc", "SELECTED"), none = E("button", "libsc", "CLEAR");
  all.addEventListener("click", ()=>{ for (const f of Object.keys(btn)) sel.add(f); paint(); });
  cu.title = "pune în focus fâșia selectată acum"; cu.addEventListener("click", ()=>{ const p = snipNodeOf(cur); if (p){ sel.add(p.join("/")); paint(); } });
  none.addEventListener("click", ()=>{ sel.clear(); paint(); });
  top.append(all, cu, none, cnt); body.appendChild(top);
  const tog = (f, lab, col, title)=>{ const b = E("button", "feedch"); b.innerHTML = "<span></span><i></i>"; b.firstChild.textContent = lab; b.dataset.f = f;
    if (col) b.style.setProperty("--fc", col); if (title) b.title = title;
    b.addEventListener("click", ()=>{ if (sel.has(f)) sel.delete(f); else sel.add(f); paint(); }); btn[f] = b; return b; };
  for (const [lab, k, n, pre] of SNIP_FOCUS_GRP){
    body.appendChild(E("b", "snipfh", lab)); const grid = E("div", "feedgrid");
    for (let i = 1; i <= n; i++){
      const o = typeof anyById === "function" ? anyById(pre + i) : null;
      grid.appendChild(tog("ae_data/" + k + "/" + i, pre + i, o && typeof CH_COLOR === "function" ? CH_COLOR(o) : "", o && o.name ? pre + i + " · " + o.name : pre + i));
    }
    body.appendChild(grid);
  }
  body.appendChild(E("b", "snipfh", "OTHER")); const og = E("div", "feedgrid");
  og.append(tog("ae_data/cfg", "CONFIG", "", "MONITOR, SOLO, METERS ..."), tog("ae_data/io", "I/O", "", "ROUTING: INPUTS / OUTPUTS"));
  for (const f of extra) og.appendChild(tog(f, snipFocusLab(f).slice(0, 12), "", f.replace(/^ae_data\//, ""))); // din LOAD FOCUS
  body.append(og, E("p", "dim", "REC urmărește doar ce e aici: schimbările din afara focusului nu intră în snippet."));
  const done = (apply)=>{
    document.removeEventListener("keydown", key, true); ov.remove();
    if (!apply) return;
    snipFocusSet([...sel]); $("status").textContent = "REC FOCUS: " + (sel.size ? [...sel].slice(0, 10).map(snipFocusLab).join(", ") + (sel.size > 10 ? " …" : "") : "gol (REC nu pornește)") + ".";
  };
  const key = (e)=>{ if (e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); done(false); } };
  const ca = E("button", "libbtn", "CANCEL"), ap = E("button", "libbtn go", "APPLY"); ca.dataset.v = ""; ap.dataset.v = "apply";
  ca.addEventListener("click", ()=>done(false)); ap.addEventListener("click", ()=>done(true));
  row.append(ca, ap); box.append(body, row); ov.appendChild(box);
  ov.addEventListener("mousedown", (e)=>{ if (e.target === ov) done(false); });
  document.addEventListener("keydown", key, true);
  document.body.appendChild(ov); paint(); ap.focus();
}
/* LOAD FOCUS: REC FOCUS devine parametrii snippet-ului ales */
function snipFocusLoad(x){
  if (!x || x.type !== "snip") return;
  snipFocusSet(x.items.map(([p])=>p.join("/")));
  $("status").textContent = "LOAD FOCUS „" + x.name + "”: REC FOCUS = " + SNIP.focus.length + " parametri.";
}
const SNIP_SKIP = new Set(["ce_data/safes"]); // SAFES sunt globale, nu intra in snippet
function snipDiff(a, b, p, out){
  if (SNIP_SKIP.has(p.join("/"))) return out;
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)){
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) snipDiff(a[k], b[k], [...p, k], out);
  } else if (JSON.stringify(a) !== JSON.stringify(b) && b !== undefined) out.push([p, JSON.parse(JSON.stringify(b))]);
  return out;
}
const snipGet = (o, p)=> p.reduce((x, k)=> (x && typeof x === "object") ? x[k] : undefined, o);
function snipApply(scene, items){
  const out = JSON.parse(JSON.stringify(scene));
  for (const [p, v] of items){ let o = out; for (const k of p.slice(0, -1)){ if (!o[k] || typeof o[k] !== "object") o[k] = {}; o = o[k]; } o[p[p.length - 1]] = JSON.parse(JSON.stringify(v)); }
  return out;
}
const snipTxt = ([p, v])=> p.filter(k=>k !== "ae_data").join("/") + " = " + (typeof v === "object" ? JSON.stringify(v).slice(0, 40) : String(v));
async function snipRec(){
  if (!SNIP.on){
    const now = showNowJson(); if (!now) return;
    if (!SNIP.focus.length){ // ca in WING Edit
      $("status").textContent = "SNIPPET: NO ACTIVE RECORD FOCUS — alege în REC FOCUS ce urmărește REC-ul.";
      if (typeof weAsk === "function" && await weAsk("NO ACTIVE RECORD FOCUS", ["PLEASE EDIT RECORD FOCUS TO ENABLE RECORDING"], [[null, "CANCEL"], ["edit", "REC FOCUS"]]) === "edit") snipFocusOpen();
      return;
    }
    SNIP.on = true; SNIP.base = now; renderSnipBtn();
    $("status").textContent = "SNIPPET: REC — schimbă ce vrei să țină minte (fadere, EQ, mute ...), apoi STOP.";
    return;
  }
  const now = showNowJson(); SNIP.on = false; renderSnipBtn(); if (!now) return;
  const items = snipDiff(SNIP.base, now, [], []).filter(([p])=>snipInFocus(p)); SNIP.base = null; // doar ce e in REC FOCUS
  if (!items.length){ $("status").textContent = "SNIPPET: nimic schimbat în REC FOCUS de la REC, nu s-a salvat."; return; }
  let nm = String($("showName").value || "").trim(); $("showName").value = "";
  if (!nm && typeof weAskName === "function"){ // SAVE SNIPPET, ca in WING Edit
    const v = await weAskName("SAVE SNIPPET", "Numele snippet-ului (" + items.length + " parametri)", "SNIP " + (SHOW.list.filter(x=>x.type === "snip").length + 1));
    if (v == null || !v){ $("status").textContent = "SNIPPET: nesalvat (" + (v == null ? "CANCEL" : "INVALID NAME") + ")."; return; }
    nm = v;
  }
  nm = nm || ("SNIP " + (SHOW.list.filter(x=>x.type === "snip").length + 1));
  const rec = {type:"snip", name:nm.slice(0, 32), date:new Date().toLocaleString("ro-RO"), from:sceneName, items};
  const ex = SHOW.list.find(x=>x.type === "snip" && x.name === rec.name);
  if (ex && typeof weAsk === "function"){ // ca in WING Edit
    const r = await weAsk("SNIPPET EXISTS", ["„" + ex.name + "”", {t:"OVERWRITE EXISTING SNIPPET?", cls:"warn"}], [[null, "CANCEL"], ["new", "SAVE AS NEW"], ["ow", "OVERWRITE"]]);
    if (!r){ $("status").textContent = "SNIPPET: nesalvat (CANCEL)."; return; }
    if (r === "ow") rec.id = ex.id;
  }
  await showTx("readwrite", (st)=>showReq(st.put(rec)));
  $("status").textContent = "SNIPPET „" + nm + "”: " + items.length + " parametri (" + items.slice(0, 3).map(snipTxt).join(", ") + (items.length > 3 ? " …" : "") + ").";
  await showRefresh();
}
function renderSnipBtn(){ const b = $("snipRec"); if (b){ b.textContent = SNIP.on ? "■ STOP SNIP" : "● REC SNIP"; b.classList.toggle("on", SNIP.on); }
  const f = $("snipFocus"); if (f){ f.textContent = "REC FOCUS" + (SNIP.focus.length ? " (" + SNIP.focus.length + ")" : ""); f.classList.toggle("on", !!SNIP.focus.length);
    f.title = "REC FOCUS: ce urmărește REC-ul" + (SNIP.focus.length ? " — " + SNIP.focus.slice(0, 12).map(snipFocusLab).join(", ") + (SNIP.focus.length > 12 ? " …" : "") : " (gol: REC nu pornește)"); } }
/* ADD ITEMS / REMOVE ITEMS, ca in LIBRARY pe WING: snippet-ul se editeaza de mana */
function snipNodeOf(o){
  if (!o) return null;
  const m = /^(CH|AUX|BUS|MAIN|MTX)(\d+)$/.exec(o.id); if (!m) return null;
  return ["ae_data", m[1].toLowerCase(), m[2]];
}
async function snipSetItems(rec, items){
  await showTx("readwrite", (st)=>showReq(st.put(Object.assign({}, rec, {items, date:new Date().toLocaleString("ro-RO")}))));
  await showRefresh();
}
async function snipAdd(rec, key){
  const now = showNowJson(); if (!now || !cur) return;
  const base = snipNodeOf(cur); if (!base){ $("status").textContent = "SNIPPET: alege un canal, AUX, bus, main sau matrice."; return; }
  const p = key ? [...base, key] : base, v = snipGet(now, p); if (v === undefined) return;
  const items = rec.items.filter(([q])=>!(q.join("/").startsWith(p.join("/") + "/") || q.join("/") === p.join("/") || p.join("/").startsWith(q.join("/") + "/")));
  items.push([p, JSON.parse(JSON.stringify(v))]);
  await snipSetItems(rec, items);
  $("status").textContent = "SNIPPET „" + rec.name + "”: ADD " + p.slice(1).join("/") + " (valoarea de acum).";
}
function buildSnipEditor(box, rec){
  box.innerHTML = "";
  const head = document.createElement("div"); head.className = "safetop";
  const sel = document.createElement("select"); sel.className = "ccf";
  let selFor = null;
  const fill = ()=>{ // lista parametrilor fasiei selectate acum (se reface daca alegi alta fasie)
    const base = snipNodeOf(cur); if (selFor === (cur && cur.id)) return; selFor = cur && cur.id;
    const now = base && sceneRaw ? buildSnapExport() : null, node = now && snipGet(now, base), KEYS = node ? Object.keys(node) : [];
    sel.innerHTML = '<option value="">' + (base ? "tot " + cur.id : "alege o fâșie") + "</option>" + KEYS.map(k=>'<option value="' + esc(k) + '">' + esc(cur.id + " · " + k) + "</option>").join("");
    add.disabled = !base;
  };
  sel.addEventListener("focus", fill); sel.addEventListener("pointerdown", fill);
  const add = document.createElement("button"); add.className = "libhb"; add.textContent = "+ ADD ITEM";
  add.title = "adaugă parametrul fâșiei selectate, cu valoarea de acum"; add.addEventListener("click", ()=>snipAdd(rec, sel.value));
  const note = document.createElement("span"); note.className = "note"; note.textContent = rec.items.length + " parametri. ✕ scoate unul (REMOVE ITEM).";
  const clr = document.createElement("button"); clr.className = "libhb snipclr"; clr.textContent = "CLEAR"; clr.title = "CLEAR SNIPPET DATA";
  clr.disabled = !rec.items.length;
  clr.addEventListener("click", async ()=>{ // ca in WING Edit: CLEAR SNIPPET DATA / ALL RECORDED PARAMETERS WILL BE REMOVED
    if (typeof weAsk === "function" && await weAsk("CLEAR SNIPPET DATA", ["ALL RECORDED PARAMETERS WILL BE REMOVED", {t:"„" + rec.name + "”: " + rec.items.length + " parametri", cls:"dim"}, "ARE YOU SURE?"], [[null, "CANCEL"], ["yes", "YES"]]) !== "yes") return;
    snipSetItems(rec, []);
  });
  head.append(sel, add, clr, note); box.appendChild(head); fill();
  const list = document.createElement("div"); list.className = "snipitems"; box.appendChild(list);
  rec.items.forEach((it, i)=>{
    const r = document.createElement("div"); r.className = "snipitem";
    const t = document.createElement("span"); t.textContent = snipTxt(it);
    const x = document.createElement("button"); x.className = "libhb"; x.textContent = "✕"; x.title = "REMOVE ITEM";
    x.addEventListener("click", ()=>{ const items = rec.items.slice(); items.splice(i, 1); snipSetItems(rec, items); });
    r.append(t, x); list.appendChild(r);
  });
}
/* UPDATE pe un snippet: aceiasi parametri, cu valorile de acum (FOCUS) */
async function snipUpdate(rec){
  const now = showNowJson(); if (!now) return;
  const items = rec.items.map(([p])=>[p, snipGet(now, p)]).filter(([, v])=>v !== undefined);
  await showTx("readwrite", (st)=>showReq(st.put(Object.assign({}, rec, {items, date:new Date().toLocaleString("ro-RO")}))));
  $("status").textContent = "SNIPPET „" + rec.name + "”: UPDATE, " + items.length + " parametri cu valorile de acum."; await showRefresh();
}
async function showRecall(id, full){
  const rec = SHOW.list.find(x=>x.id === id); if (!rec) return false;
  const now = sceneRaw ? buildSnapExport() : null, snip = rec.type === "snip";
  if (snip && !now){ $("status").textContent = "SNIPPET: încarcă întâi un .snap."; return false; }
  let scene = snip ? snipApply(now, rec.items) : JSON.parse(rec.text), kept = [], outScope = [];
  if (!snip && !full && rec.scope && now){ const r = applyScope(scene, now, rec.scope); scene = r.scene; outScope = r.out; } // SCOPE-ul scenei
  if (safesCfg.on && now && !full){ const r = applySafes(scene, now, safesCfg); scene = r.scene; kept = r.kept; } // RESTORE CONSOLE: si SAFES
  const before = now ? {text:JSON.stringify(now), name:sceneName} : null; // UNDO: mixul dinainte de RECALL
  const ok = await loadSceneText(JSON.stringify(scene), snip ? sceneName : rec.name);
  if (ok){ SHOW.undo = before; renderShow(); }
  if (ok && snip){ // cati parametri din snippet au fost tinuti pe loc de SAFES
    const blk = rec.items.filter(([p, v])=>JSON.stringify(snipGet(scene, p)) !== JSON.stringify(v)).length;
    $("status").textContent = "SNIPPET „" + rec.name + "”: " + (rec.items.length - blk) + " parametri puși peste mix" + (blk ? " · " + blk + " opriți de SAFES" : "") + "."; return ok; }
  if (ok && full){ $("status").textContent = "SCENES: RECALL „" + rec.name + "” · RESTORE CONSOLE: toată scena, inclusiv SAFES."; return ok; }
  if (ok) $("status").textContent = "SCENES: RECALL „" + rec.name + "”" + (kept.length ? " · " + kept.length + " SAFE au rămas cum erau (" + kept.slice(0, 8).join(", ") + (kept.length > 8 ? "…" : "") + ")" : safesCfg.on ? " · nimic SAFE" : " · SAFES oprite")
    + (outScope.length ? " · în afara SCOPE (rămân cum erau): " + outScope.slice(0, 8).join(", ") + (outScope.length > 8 ? "…" : "") : "") + ".";
  if (ok && rec.midi_tx && typeof CONS !== "undefined" && (CONS["midi.enscenetx"] || "OFF") !== "OFF"){ // SCENE MIDI TX
    const st = $("status").textContent; showMidiSend(rec).then((r)=>{ $("status").textContent = st + " · " + r.msg; });
  }
  return ok;
}
/* EDIT MIDI TX STRING, ca in WING Edit: o scena poate trimite la RECALL un sir MIDI (octeti hex,
   ex. "C0 05" = PROGRAM CHANGE 6 pe canalul 1), de pilda spre lumini sau spre proiectie. Pleaca la
   RECALL doar cand CONSOLE → MIDI CONTROL → SCENE MIDI TX nu e OFF; SEND il trimite acum. Pe
   simulator iese prin Web MIDI, pe porturile MIDI OUT ale calculatorului. */
const showMidiParse = (s)=>{ const t = String(s || "").trim(); if (!t) return [];
  return /^[0-9a-f]{1,2}(\s+[0-9a-f]{1,2})*$/i.test(t) ? t.split(/\s+/).map(x=>parseInt(x, 16)) : null; };
const showMidiFmt = (b)=> b.map(n=>n.toString(16).toUpperCase().padStart(2, "0")).join(" ");
let showMidiAcc = null;
async function showMidiSend(rec){
  const b = showMidiParse(rec && rec.midi_tx); if (!b || !b.length) return {ok:false, msg:"MIDI TX: scena n-are șir MIDI."};
  if (!navigator.requestMIDIAccess) return {ok:false, msg:"MIDI TX: browserul n-are Web MIDI; „" + rec.midi_tx + "” n-a plecat."};
  try{
    if (!showMidiAcc) showMidiAcc = await navigator.requestMIDIAccess({sysex:b[0] === 0xF0});
    const outs = [...showMidiAcc.outputs.values()];
    if (!outs.length) return {ok:false, msg:"MIDI TX: niciun MIDI OUT conectat; „" + rec.midi_tx + "” n-a plecat."};
    for (const o of outs) o.send(b);
    return {ok:true, msg:"MIDI TX „" + rec.midi_tx + "” → " + outs.map(o=>o.name || "MIDI OUT").join(", ")};
  }catch(e){ return {ok:false, msg:"MIDI TX: " + ((e && e.message) || e)}; }
}
async function showAskMidi(x){
  const v = await weAskName("EDIT MIDI TX STRING", "octeți hex despărțiți prin spațiu, ex. „C0 05” (PROGRAM CHANGE)", x.midi_tx || "", 96);
  if (v == null) return false;
  const b = showMidiParse(v);
  if (b == null){ await weAsk("EDIT MIDI TX STRING", ["VALUE ERROR", {t:"doar octeți hex 00 … FF, despărțiți prin spațiu", cls:"dim"}], [["ok", "OK"]]); return false; }
  if (b.length > 32){ await weAsk("EDIT MIDI TX STRING", ["STRING TOO LONG", {t:"cel mult 32 de octeți", cls:"dim"}], [["ok", "OK"]]); return false; }
  const t = showMidiFmt(b);
  await showTx("readwrite", (st)=>showReq(st.put(Object.assign({}, x, {midi_tx:t}))));
  $("status").textContent = "SHOW: „" + x.name + "” " + (t ? "trimite la RECALL MIDI „" + t + "”" : "nu mai trimite MIDI") + "."; await showRefresh(); return true;
}
/* UNDO RECALL: inapoi la mixul de dinainte de ultimul RECALL (fara SAFES) */
/* RECALL dintr-un rand sau dupa tag: scena devine cea curenta, iar GO merge la urmatoarea
   (ca pe WING: "sari" la scena 3 inseamna ca GO duce la 4) */
async function showJump(id, full){
  const ok = await showRecall(id, full);
  if (ok){ const j = SHOW.list.findIndex(y=>y.id === id); SHOW.cur = id; SHOW.sel = j >= 0 && j < SHOW.list.length - 1 ? j + 1 : j; renderShow(); if (typeof buildCC === "function") buildCC(); }
  return ok;
}
/* tag-urile scenelor (#1 .. #16384): EDIT TAG in SHOW; CC SCENE RECALL / MIDI cheama dupa tag.
   Acelasi tag pe mai multe scene: castiga prima din lista, ca pe WING. */
const showTagNum = (t)=>{ const m = /^#?(\d{1,5})$/.exec(String(t || "").trim()); return m && +m[1] >= 1 && +m[1] <= 16384 ? +m[1] : 0; };
async function showSetTag(id, t){
  const rec = SHOW.list.find(x=>x.id === id); if (!rec) return;
  const n = showTagNum(t), v = n ? "#" + n : "";
  await showTx("readwrite", (st)=>showReq(st.put(Object.assign({}, rec, {tag:v}))));
  $("status").textContent = "SHOW: „" + rec.name + "” " + (v ? "are tag-ul " + v : "nu mai are tag") + "."; await showRefresh();
}
async function showRecallTag(t){
  const n = showTagNum(t), x = n && SHOW.list.find(y=>showTagNum(y.tag) === n);
  if (!x){ $("status").textContent = "SHOW: nicio scenă cu tag-ul #" + (n || t) + "."; return false; }
  return showJump(x.id);
}
async function showUndo(){
  const u = SHOW.undo; if (!u) return false;
  const ok = await loadSceneText(u.text, u.name);
  if (ok){ SHOW.undo = null; renderShow(); $("status").textContent = "SCENES: UNDO — înapoi la mixul de dinainte de RECALL („" + u.name + "”)."; }
  return ok;
}
async function showDelete(id){ await showTx("readwrite", (st)=>showReq(st.delete(id))); await showRefresh(); }
function showDownload(id){
  const rec = SHOW.list.find(x=>x.id === id); if (!rec) return;
  const snip = rec.type === "snip", txt = snip ? JSON.stringify({type:"snip", name:rec.name, items:rec.items}, null, 1) : rec.text;
  const fn = rec.name.replace(/[^\w\- ]+/g, "_") + (snip ? ".snip" : ".snap");
  if (typeof lfdCur === "function" && lfdCur() && !LFD.need){ // LIBRARY -> WORKING FOLDER; o scena nu suprascrie niciun .snap din dosar
    lfdWrite(fn, txt, snip ? {} : {keep:true, quiet:true}).then((r)=>{ if (r === "ok" && !snip) $("status").textContent = "SCENES: „" + LFD.last + "” e în " + lfdPathTxt() + " (fișier nou)."; });
    return;
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], {type:"application/json"}));
  a.download = fn; document.body.appendChild(a); a.click(); a.remove();
}
function renderShow(){
  if (typeof showfSync === "function") showfSync(); // SHOW: numele si steluta de nesalvat
  const box = $("showList"); if (!box) return;
  box.innerHTML = "";
  if (SHOW.undo){
    const u = document.createElement("button"); u.className = "libhb showundo"; u.textContent = "↶ UNDO RECALL (înapoi la „" + SHOW.undo.name + "”)";
    u.addEventListener("click", showUndo); box.appendChild(u);
  }
  if (!SHOW.list.length){ box.insertAdjacentHTML("beforeend", '<p class="note">Nicio scenă salvată. STORE pune mixul de acum aici.</p>'); return; }
  { // SHOW CONTROL, ca pe ecranul SHOW: PREV / GO / NEXT si GOPREV / GONEXT
    const bar = document.createElement("div"); bar.className = "showbar";
    const x = SHOW.list[SHOW.sel], cu = SHOW.list.find(y=>y.id === SHOW.cur);
    const info = document.createElement("span"); info.className = "showinfo";
    info.textContent = (cu ? "ACUM: " + showSplit(cu.name)[0] + "   " : "NO SNAPSHOT LOADED   ") + (x ? "GO → " + (SHOW.sel + 1) + " · " + showSplit(x.name)[0] : "alege o scenă cu ◀ / ▶");
    const mk = (t, fn, title)=>{ const e = document.createElement("button"); e.className = "libhb"; e.textContent = t; e.title = title; e.addEventListener("click", fn); return e; };
    bar.append(mk("◀ PREV", ()=>{ showSelMove(-1); if (typeof buildCC === "function") buildCC(); }, "mută cursorul pe scena dinainte"),
      mk("GO", ()=>showGoSel(), "cheamă scena aleasă (cursorul trece pe următoarea)"),
      mk("NEXT ▶", ()=>{ showSelMove(1); if (typeof buildCC === "function") buildCC(); }, "mută cursorul pe scena următoare"),
      mk("GO PREV", ()=>showGoStep(-1), "scena dinainte, direct"), mk("GO NEXT", ()=>showGoStep(1), "scena următoare, direct"), info);
    box.appendChild(bar);
  }
  for (const x of SHOW.list){
    const r = document.createElement("div"); r.className = "showrow" + (SHOW.list[SHOW.sel] === x ? " sel" : "") + (SHOW.cur === x.id ? " cur" : "");
    const t = document.createElement("div"); t.className = "showt";
    const [n1, n2] = showSplit(x.name);
    t.innerHTML = "<b></b><i></i><small></small>"; t.querySelector("b").textContent = (x.tag ? x.tag + " " : "") + n1; t.querySelector("i").textContent = n2; t.title = "clic: o alege pentru GO (CUSTOM CONTROLS → SHOW) · dublu-clic: RENAME";
    t.addEventListener("click", ()=>{ SHOW.sel = SHOW.list.indexOf(x); renderShow(); if (typeof buildCC === "function") buildCC(); });
    t.addEventListener("dblclick", (e)=>{ e.preventDefault(); showAskRename(x); }); // RENAME ENTRY, ca in WING Edit t.querySelector("small").textContent = (x.type === "snip" ? "SNIP · " + x.items.length + " parametri · " : "") + (x.from || "") + " · " + (x.date || "");
    if (x.type === "snip"){ r.classList.add("snip"); t.title = x.items.slice(0, 24).map(snipTxt).join("\n") + (x.items.length > 24 ? "\n…" : ""); }
    const b = (txt, cls, fn, title)=>{ const e = document.createElement("button"); e.textContent = txt; e.className = cls; if (title) e.title = title; e.addEventListener("click", fn); return e; };
    const go = b("LOAD", "libhb showgo", ()=>showAskLoad(x), x.type === "snip" ? "LOAD SNIPPET: parametrii din snippet peste mix (SAFES rămân)" : "LOAD SNAPSHOT: cheamă scena; ce e SAFE și ce e în afara SCOPE rămân");
    r.dataset.id = x.id;
    const tg = document.createElement("input"); tg.className = "showtag"; tg.value = x.tag || ""; tg.placeholder = "#"; tg.maxLength = 6;
    tg.title = "EDIT SCENE TAG: #1 … #16384 (CC SCENE RECALL și MIDI cheamă scena după tag)";
    tg.addEventListener("change", ()=>showSetTag(x.id, tg.value));
    const md = x.type === "snip" ? null : b("MIDI", "libhb showmidi" + (x.midi_tx ? " on" : ""), ()=>showAskMidi(x), "EDIT MIDI TX STRING: " + (x.midi_tx || "—") + " (pleacă la RECALL când SCENE MIDI TX nu e OFF)");
    const sd = x.type === "snip" || !x.midi_tx ? null : b("SEND", "libhb showsend", async ()=>{ $("status").textContent = (await showMidiSend(x)).msg; }, "SEND: trimite acum „" + x.midi_tx + "”");
    r.append(...[t, tg, md, sd, go,
      b("UPDATE", "libhb showupd", ()=>showAskUpdate(x), "suprascrie scena cu mixul de acum"),
      x.type === "snip" ? null : b("RESTORE", "libhb showrst", ()=>showAskRestore(x), "RESTORE CONSOLE: toată scena, și ce e SAFE, și ce e în afara SCOPE"),
      x.type === "snip" ? b("LOAD FOCUS", "libhb snipfoc", ()=>snipFocusLoad(x), "LOAD FOCUS: REC FOCUS devine parametrii acestui snippet") : null,
      x.type === "snip" ? b("EDIT", "libhb" + (SHOW.snipOpen === x.id ? " on" : ""), ()=>{ SHOW.snipOpen = SHOW.snipOpen === x.id ? null : x.id; renderShow(); }, "ADD / REMOVE ITEMS") : b("SCOPE", "libhb scopebtn" + (scopeIsFull(x.scope) ? "" : " part") + (SHOW.scopeOpen === x.id ? " on" : ""),
        ()=>{ SHOW.scopeOpen = SHOW.scopeOpen === x.id ? null : x.id; renderShow(); }, "SCOPE: ce aduce scena la RECALL (restul rămâne cum e acum)"),
      b(x.type === "snip" ? "⇩ .snip" : "⇩ .snap", "libhb", ()=>showDownload(x.id), x.type === "snip" ? "descarcă snippet-ul" : "descarcă scena ca fișier .snap"),
      b("✕", "libhb showdel", ()=>showAskDelete(x), "șterge scena din browser")].filter(Boolean));
    box.appendChild(r);
    if (SHOW.snipOpen === x.id && x.type === "snip"){ const ed = document.createElement("div"); ed.className = "scopeed snipdet"; box.appendChild(ed); buildSnipEditor(ed, x); }
    if (SHOW.scopeOpen === x.id && x.type !== "snip"){ const ed = document.createElement("div"); ed.className = "scopeed"; box.appendChild(ed); buildScopeEditor(ed, x); }
  }
}
function buildSafes(){
  let box = $("safesBox"); if (!box) return;
  box.innerHTML = "";
  const top = document.createElement("div"); top.className = "safetop";
  const on = document.createElement("button"); on.className = "libhb" + (safesCfg.on ? " on" : ""); on.textContent = "SAFES " + (safesCfg.on ? "ON" : "OFF");
  on.title = "la RECALL, ce e SAFE rămâne cum e acum";
  on.addEventListener("click", ()=>{ safesCfg.on = !safesCfg.on; buildSafes(); });
  const n = safesCount();
  const cnt = document.createElement("span"); cnt.className = "note"; cnt.textContent = n + " SAFE";
  top.append(on, cnt); box.appendChild(top);
  const grid = (lab, arr, pfx)=>{
    const row = document.createElement("div"); row.className = "saferow";
    const h = document.createElement("small"); h.textContent = lab; row.appendChild(h);
    const g = document.createElement("div"); g.className = "safegrid";
    arr.forEach((v, i)=>{ const e = document.createElement("button"); e.className = "safeb" + (v ? " on" : ""); e.textContent = String(i + 1);
      e.title = pfx + (i + 1) + (v ? " SAFE" : ""); e.addEventListener("click", ()=>{ arr[i] = !arr[i]; buildSafes(); }); g.appendChild(e); });
    row.appendChild(g); box.appendChild(row);
  };
  for (const [k, lab] of SAFE_GROUPS) grid(lab, safesCfg[k], lab + " ");
  for (const [io, lab] of [["source", "SOURCE"], ["output", "OUTPUT"]]){
    const gs = Object.entries(safesCfg[io]); if (!gs.length) continue;
    const det = document.createElement("details"); det.className = "safedet"; det.open = gs.some(([, fl])=>fl.some(Boolean));
    det.innerHTML = "<summary>" + lab + "</summary>"; box.appendChild(det);
    const keep = box; box = det; // grupurile de porturi in sectiunea lor
    for (const [g, fl] of gs) grid(g, fl, (io === "source" ? "IN " : "OUT ") + g);
    box = keep;
  }
  const area = document.createElement("details"); area.className = "safedet"; area.open = true;
  area.innerHTML = "<summary>AREA · CUSTOM · SETUP</summary>"; box.appendChild(area);
  { const keep = box; box = area;
    for (const [a, , n] of SAFE_AREA) grid(a, safesCfg.area[a].slice(0, n), a + " LAYER ");
    gridLab("CUSTOM", safesCfg.custom, SAFE_CUSTOM.map(SAFE_CUSTOM_LAB), "CC ");
    gridLab("SETUP", safesCfg.setup, SAFE_SETUP.map(x=>x[0]), "SETUP ");
    box = keep; }
  function gridLab(lab, arr, labs, pfx){
    const row = document.createElement("div"); row.className = "saferow";
    const h = document.createElement("small"); h.textContent = lab; row.appendChild(h);
    const g = document.createElement("div"); g.className = "safegrid";
    arr.forEach((v, i)=>{ const e = document.createElement("button"); e.className = "safeb wide" + (v ? " on" : ""); e.textContent = labs[i] || String(i + 1);
      e.title = pfx + (labs[i] || i + 1) + (v ? " SAFE" : ""); e.addEventListener("click", ()=>{ arr[i] = !arr[i]; buildSafes(); }); g.appendChild(e); });
    row.appendChild(g); box.appendChild(row);
  }
  const badge = $("safesBadge"); if (badge){ badge.classList.toggle("on", n > 0 && safesCfg.on); badge.textContent = "GLOBAL SAFES" + (n ? " · " + n : ""); }
}
/* LOAD / UPDATE / RESTORE / DELETE cu intrebarile din WING Edit (CONFIRM LIBRARY LOAD / UPDATE le pot opri) */
const showConfirmOn = (k)=> !(typeof CONS !== "undefined" && CONS[k] === false);
const showNm = (x)=> "„" + showSplit(x.name)[0] + "”";
async function showAskLoad(x){
  const snip = x.type === "snip";
  if (showConfirmOn("ceg.cf_load") && typeof weAsk === "function"){
    const L = [showNm(x), snip ? "SELECTED SETTINGS WILL BE RESTORED" : "SELECTED (SCOPE) DATA WILL BE OVERWRITTEN"], n = safesCfg.on ? safesCount() : 0;
    if (!snip && x.scope && !scopeIsFull(x.scope)) L.push({t:"SCOPE PARTIAL: ce e în afara SCOPE rămâne cum e acum", cls:"dim"});
    if (n) L.push({t:"SAFES: " + n + " rămân cum sunt" + (snip ? "" : " (RESTORE le aduce și pe ele)"), cls:"dim"});
    if (await weAsk(snip ? "LOAD SNIPPET" : "LOAD SNAPSHOT", L, [[null, "CANCEL"], ["load", "LOAD"]]) !== "load") return false;
  }
  return showJump(x.id);
}
async function showAskUpdate(x){
  const snip = x.type === "snip";
  if (showConfirmOn("ceg.cf_upd") && typeof weAsk === "function"){
    const L = [showNm(x), snip ? "DATA WILL BE OVERWRITTEN" : "SELECTED (SCOPE) DATA WILL BE OVERWRITTEN"];
    if (SHOW.cur !== x.id) L.push({t:snip ? "THE SELECTED SNIPPET IS DIFFERENT FROM THE ACTIVE SNIPPET" : "THE SELECTED FILE IS DIFFERENT FROM THE ACTIVE FILE", cls:"warn"});
    if (await weAsk(snip ? "UPDATE SNIPPET" : "UPDATE SNAPSHOT", L, [[null, "CANCEL"], ["upd", "UPDATE"]]) !== "upd") return false;
  }
  if (snip) await snipUpdate(x); else await showStore(x.name, x.id);
  return true;
}
async function showAskRestore(x){
  if (typeof weAsk === "function" && await weAsk("RESTORE CONSOLE", [showNm(x), {t:"ALL SETTINGS INCLUDING SAFES WILL BE RESTORED", cls:"warn"}], [[null, "CANCEL"], ["rst", "RESTORE"]]) !== "rst") return false;
  return showJump(x.id, true);
}
async function showAskRename(x){ // dublu-clic pe nume: RENAME ENTRY (dupa ~ vine randul mic)
  if (typeof weAskName !== "function") return false;
  const nm = await weAskName("RENAME ENTRY", "Numele nou (după ~ vine rândul mic, ex. Laudă~cu orga)", x.name);
  if (nm == null || nm === x.name) return false;
  if (!nm.trim()){ await weAsk("RENAME ERROR", ["INVALID NAME", {t:"numele nu poate fi gol", cls:"dim"}], [["ok", "OK"]]); return false; }
  const v = nm.trim().slice(0, 32);
  if (SHOW.list.some((y)=>y !== x && (y.type === "snip") === (x.type === "snip") && y.name === v)){
    await weAsk("RENAME ERROR", ["FILE NAME EXISTS", {t:"„" + v + "” există deja", cls:"dim"}], [["ok", "OK"]]); return false; }
  await showTx("readwrite", (st)=>showReq(st.put(Object.assign({}, x, {name:v}))));
  $("status").textContent = "SHOW: RENAME „" + x.name + "” → „" + v + "”."; await showRefresh(); return true;
}
async function showAskDelete(x){
  if (typeof weAsk === "function" && await weAsk("DELETE FILE", [showNm(x), {t:"THIS ACTION CANNOT BE UNDONE", cls:"warn"}, "ARE YOU SURE?"], [[null, "CANCEL"], ["del", "DELETE"]]) !== "del") return false;
  await showDelete(x.id); if (SHOW.cur === x.id) SHOW.cur = null; return true;
}
function safesCount(){
  const c = (a)=> (a || []).filter(Boolean).length;
  return SAFE_GROUPS.reduce((a, [k])=>a + c(safesCfg[k]), 0)
    + ["source", "output"].reduce((a, io)=>a + Object.values(safesCfg[io] || {}).reduce((b, f)=>b + c(f), 0), 0)
    + SAFE_AREA.reduce((a, [k, , n])=>a + c(((safesCfg.area || {})[k] || []).slice(0, n)), 0) + c(safesCfg.custom) + c(safesCfg.setup);
}
function showInit(){
  buildSafes(); showRefresh(); if (typeof showfInit === "function") showfInit();
  const st = $("showStore"); if (st && !st._w){ st._w = 1; st.addEventListener("click", async ()=>{
    let nm = $("showName").value.trim();
    if (!nm && typeof weAskName === "function"){ // SAVE SNAPSHOT, ca in WING Edit: numele se scrie in dialog
      const v = await weAskName("SAVE SNAPSHOT", "Numele scenei (după ~ vine rândul mic)", (sceneName + " " + (SHOW.list.length + 1)).slice(0, 32));
      if (v == null) return;
      if (!v){ await weAsk("SAVE SNAPSHOT", ["INVALID NAME", {t:"scena are nevoie de un nume", cls:"dim"}], [["ok", "OK"]]); return; }
      nm = v;
    }
    const ex = nm && SHOW.list.find(x=>x.type !== "snip" && x.name === nm.slice(0, 32));
    if (ex && typeof weAsk === "function"){ // ca in WING Edit
      const r = await weAsk("SNAPSHOT EXISTS", ["„" + ex.name + "”", {t:"OVERWRITE EXISTING SNAPSHOT?", cls:"warn"}], [[null, "CANCEL"], ["new", "SAVE AS NEW"], ["ow", "OVERWRITE"]]);
      if (!r) return;
      if (r === "ow"){ await showStore(ex.name, ex.id); $("showName").value = ""; return; }
    }
    showStore(nm); $("showName").value = ""; }); }
  const sr = $("snipRec"); if (sr && !sr._w){ sr._w = 1; sr.addEventListener("click", snipRec); }
  const sf = $("snipFocus"); if (sf && !sf._w){ sf._w = 1; sf.addEventListener("click", snipFocusOpen); renderSnipBtn(); }
}
