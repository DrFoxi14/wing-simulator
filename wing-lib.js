"use strict";
/* LIBRARY si COPY / PASTE, ca pe WING:
   - COPY / PASTE pe canal (sau pe un bus / o matrice / un main), cu SCOPE:
     INPUT, FILTER, GATE, EQ, DYNAMICS, INSERTS, SENDS, NAME / COLOR;
   - preset-uri de canal si de FX, tinute in browser (localStorage) si
     exportate / importate ca fisier .json (wing-library.json).
   Scena .snap nu se atinge: ce lipesti ajunge in ea doar la EXPORT. */
const LIB_KEY = "wingsim.library.v1";
const LIB_SCOPES = [["inp", "INPUT"], ["flt", "FILTER"], ["gate", "GATE"], ["eq", "EQ"], ["dyn", "DYNAMICS"],
  ["ins", "INSERTS"], ["sends", "SENDS"], ["name", "NAME / COLOR"], ["conn", "SOURCE (GAIN / 48V)"]];
const libScope = {inp:true, flt:true, gate:true, eq:true, dyn:true, ins:true, sends:false, name:false, conn:false};
let chClip = null; // ce a luat COPY
const libNow = ()=>{ const d = new Date(), z = (n)=>String(n).padStart(2, "0"); // ora locala, nu UTC
  return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + " " + z(d.getHours()) + ":" + z(d.getMinutes()); };
const libClone = (v)=> v == null ? v : JSON.parse(JSON.stringify(v));
function libRead(){
  try{ const L = JSON.parse(localStorage.getItem(LIB_KEY) || "null"); if (L && Array.isArray(L.ch) && Array.isArray(L.fx)) return L; }catch(_){}
  return {ch:[], fx:[]};
}
function libWrite(L){ try{ localStorage.setItem(LIB_KEY, JSON.stringify(L)); return true; }catch(_){ return false; } }
function libWingOf(o){ return isRoute(o) ? (o.wing || (o.wing = {})) : wingOf(workFor(o)); }
const libGroup = (kind)=> kind === "ch" ? "ch" : "route"; // un preset de canal merge pe canale / AUX, unul de bus pe busuri / matrice / mainuri
const libLabel = (o)=> o ? o.id + (o.name ? " · " + o.name : "") : "—";

/* tot ce poate duce un preset (sau COPY) de pe o fasie */
function chSnapshot(o){
  const W = libWingOf(o), route = isRoute(o), P = {v:1, from:o.id, kind:route ? o.kind : "ch"};
  for (const k of ["inp", "flt", "gate", "gatesc", "eq", "dyn", "dynsc", "dynxo", "ins", "peq"]) if (W[k] != null) P[k] = libClone(W[k]);
  for (const k of ["proc", "ptap", "tapwid"]) if (W[k] != null) P[k] = W[k];
  P.insFx = {}; // FX-ul din fiecare insert (model + parametri)
  for (const [n, x] of Object.entries(W.ins || {})){ const k = slotNum(x && x.fx); if (k && fxRack[k]) P.insFx[n] = libClone(fxRack[k]); }
  if (!route){
    const w = workFor(o); P.sends = {};
    for (const [kind, defs] of [["bus", BUS_DEFS], ["mtx", MTX_DEFS], ["main", MAIN_DEFS]]){
      P.sends[kind] = {}; for (const d of defs) P.sends[kind][d.id] = libClone(chSend(w, kind, d.id));
    }
  } else P.sends = {mtx:libClone(o.mtxSends || null), mtxPre:libClone(o.mtxPre || []), main:libClone(o.mainSends || null),
    mainPre:libClone(o.mainPre || []), bus:libClone(o.busSends || null), busPre:libClone(o.busPre || []), off:libClone(o.sndOff || {})};
  P.name = o.name || ""; P.col = o.col;
  if (route) P.rin = {trim_db:o.trim_db ?? null, pol:!!o.pol, bal_db:+o.bal_db || 0}; // INPUT pe bus / main / matrice: TRIM, BAL, Ø
  if (!route && typeof ioIn === "function"){ const se = ioIn(srcOf(o)) || {}; P.conn = {g:se.g ?? null, vph:!!se.vph}; } // gain-ul si 48V ale sursei
  return P;
}
/* PASTE / LOAD: pune pe fasia o ce e in P, doar pe partile din scope.
   Intoarce lista partilor puse sau un text cu motivul pentru care nu merge. */
function chApply(o, P, scope){
  if (!o || !P) return "nimic de pus";
  const route = isRoute(o);
  if (libGroup(P.kind) !== (route ? "route" : "ch")) return P.kind === "ch" ? "e un preset de canal; alege un canal sau un AUX" : "e un preset de bus / matrice / main; alege o rută";
  const W = libWingOf(o), done = [];
  const put = (node, v)=>{ if (v !== undefined && v !== null) setWing(o, node, null, libClone(v)); };
  if (scope.inp && !route && P.inp){
    const keep = W.inp || {}, v = libClone(P.inp); // sursa ALT ramane a canalului
    if ("alt" in keep) v.alt = keep.alt; else delete v.alt;
    if ("altsrc" in keep) v.altsrc = keep.altsrc; else delete v.altsrc;
    put("inp", v); done.push("INPUT");
  }
  if (scope.inp && route && P.rin){ o.trim_db = P.rin.trim_db; o.pol = !!P.rin.pol; o.bal_db = +P.rin.bal_db || 0; applyRoute(o.kind, o); done.push("INPUT"); }
  if (scope.flt && !route && P.flt){ put("flt", P.flt); done.push("FILTER"); }
  if (scope.gate && !route && P.gate){ put("gate", P.gate); put("gatesc", P.gatesc || {}); done.push("GATE"); }
  if (scope.eq && P.eq){ put("eq", P.eq); done.push("EQ"); }
  if (scope.dyn && P.dyn){ put("dyn", P.dyn); put("dynsc", P.dynsc); put("dynxo", P.dynxo); done.push("DYNAMICS"); }
  if (!route && P.proc && (scope.gate || scope.eq || scope.dyn)) setWing(o, "proc", null, P.proc); // ordinea blocurilor vine cu procesarea
  if (scope.ins && P.ins){
    // inserturile: ON / modul (AUTOMIX) si FX-ul (model + parametri) pe slotul pe care il are deja fasia.
    // Slotul nu se muta: un FX sta pe un singur insert, ca pe WING.
    const cur = W.ins || {};
    for (const n of Object.keys(P.ins)){
      if (route && n === "2" && !cur[n]) continue;
      const src = P.ins[n] || {}, tgt = cur[n] || {fx:"NONE"}, k = slotNum(tgt.fx);
      const v = Object.assign({}, tgt, {on:!!src.on});
      if (src.mode && !route) v.mode = src.mode; else delete v.mode;
      if (src.w != null && !route) v.w = src.w; else delete v.w;
      setWing(o, "ins", n, v);
      if (k && P.insFx && P.insFx[n]){ fxRack[k] = libClone(P.insFx[n]); pushFx(k); }
    }
    done.push("INSERTS");
  }
  if (scope.sends && P.sends){
    if (!route){
      for (const kind of ["bus", "mtx", "main"]) if (P.sends[kind]) setChField(o, kind + "Sends", libClone(P.sends[kind]));
      if (P.ptap != null) setWing(o, "ptap", null, P.ptap);
      put("peq", P.peq);
      if (P.tapwid != null) setWing(o, "tapwid", null, P.tapwid);
    } else {
      if (P.sends.mtx && o.mtxSends !== undefined){ o.mtxSends = libClone(P.sends.mtx); o.mtxPre = libClone(P.sends.mtxPre || []); }
      if (P.sends.main && o.mainSends !== undefined){ o.mainSends = libClone(P.sends.main); o.mainPre = libClone(P.sends.mainPre || []); }
      if (o.kind === "bus" && P.sends.bus !== undefined){ // bus -> bus, fara sendul spre el insusi
        o.busSends = libClone(P.sends.bus || {}); delete o.busSends[o.id]; o.busPre = (P.sends.busPre || []).filter(x=>x !== o.id); }
      if (P.sends.off) o.sndOff = Object.fromEntries(Object.entries(libClone(P.sends.off)).filter(([k])=>k !== o.id));
    }
    done.push("SENDS");
  }
  if (scope.conn && !route && P.conn && typeof setSrcField === "function"){
    // "conn" pe WING: gain-ul si 48V din preset se pun pe SURSA canalului (o schimba pentru toti cei care o folosesc)
    const s = srcOf(o);
    if (s){ if (P.conn.g != null) setSrcField(s, "g", P.conn.g); setSrcField(s, "vph", !!P.conn.vph); done.push("SOURCE " + s); }
  }
  if (scope.name){
    if (route){ o.name = P.name; if (P.col) o.col = P.col; }
    else { setChField(o, "clink", false); setChField(o, "oname", P.name); if (P.col) setChField(o, "ocol", P.col); syncLink(o); } // NAME / COLOR: canalul ia numele copiat (LINK oprit)
    done.push("NAME / COLOR");
  }
  // sunetul si paginile
  if (route){
    pushRouteWing(o.kind, o); applyRoute(o.kind, o); resolveInserts(); applyRoutingAll();
    if (typeof buildRouteBank === "function") buildRouteBank(o.kind);
    if (cur === o) loadRoute(o.kind, o.id);
  } else {
    const base = strips.find(x=>x.id === o.id) || o;
    if (actx && nodes) buildChannelChain(base); else resolveInserts();
    applyChannel(base); buildSurface();
    if (cur && cur.id === o.id) loadChannel(o.id);
  }
  if (typeof wireKeys === "function") wireKeys();
  if (typeof afterInsChange === "function") afterInsChange();
  return done;
}
function libStatus(t){ const s = document.getElementById("status"); if (s) s.textContent = t; }
function libDoCopy(){ if (!cur) return; chClip = chSnapshot(cur); libStatus("COPY: " + libLabel(cur) + ". Alege alt canal și apasă PASTE."); libSync(); }
function libDoPaste(){
  if (!cur || !chClip) return;
  const r = chApply(cur, chClip, libScope);
  libStatus(Array.isArray(r) ? "PASTE pe " + libLabel(cur) + " (de pe " + chClip.from + "): " + (r.join(", ") || "nimic — alege SCOPE") + "." : "PASTE: " + r + ".");
  libSync();
}
function libSaveCh(name){
  if (!cur) return;
  const L = libRead();
  L.ch.push({name:(name || "").trim() || libLabel(cur), date:libNow(), data:chSnapshot(cur)});
  libWrite(L); libStatus("LIBRARY: preset-ul „" + L.ch[L.ch.length - 1].name + "” e salvat în browser."); libSync();
}
function libLoadCh(i){
  const L = libRead(), x = L.ch[i]; if (!x || !cur) return;
  const r = chApply(cur, x.data, libScope);
  libStatus(Array.isArray(r) ? "LIBRARY: „" + x.name + "” pe " + libLabel(cur) + ": " + (r.join(", ") || "nimic — alege SCOPE") + "." : "LIBRARY: " + r + ".");
  libSync();
}
function libDel(kind, i){ const L = libRead(); if (!L[kind][i]) return; L[kind].splice(i, 1); libWrite(L); libSync(); }
function libSaveFx(k, name){
  const s = fxRack[k]; if (!s || s.model === "NONE") return libStatus("FX" + k + " e gol (NONE).");
  const L = libRead();
  L.fx.push({name:(name || "").trim() || (s.model + " · FX" + k), date:libNow(), model:s.model, p:libClone(s.p)});
  libWrite(L); libStatus("LIBRARY: FX-ul „" + L.fx[L.fx.length - 1].name + "” e salvat."); libSync();
}
function libLoadFx(i, k){
  const x = libRead().fx[i]; if (!x || !fxRack[k]) return;
  // pe WING: FX-urile PREMIUM merg doar in FX1-8
  const prem = typeof WFXSPEC !== "undefined" && (WFXSPEC.groups || []).some(([g, ms])=>g === "PREMIUM" && ms.includes(x.model));
  if (prem && k > 8) return libStatus("„" + x.model + "” e PREMIUM: merge doar în FX1–FX8, ca pe WING.");
  fxRack[k] = {model:x.model, p:libClone(x.p)}; pushFx(k); resolveInserts();
  if (typeof afterInsChange === "function") afterInsChange();
  if (typeof buildFxView === "function") try{ buildFxView(); }catch(_){}
  libStatus("LIBRARY: „" + x.name + "” pe FX" + k + "."); libSync();
}
function libExport(){
  const b = new Blob([JSON.stringify(libRead(), null, 1)], {type:"application/json"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "wing-library.json";
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href), 3000);
}
async function libImport(file){
  try{
    const x = JSON.parse(await file.text()), L = libRead(); let n = 0;
    for (const p of (x.ch || [])) if (p && p.data && p.data.kind){ L.ch.push(p); n++; }
    for (const p of (x.fx || [])) if (p && p.model){ L.fx.push(p); n++; }
    libWrite(L); libStatus("LIBRARY: am adăugat " + n + " preset-uri din " + file.name + "."); libSync();
  }catch(err){ libStatus("LIBRARY: nu pot citi " + file.name + " (" + err.message + ")."); }
}
/* UI: SCOPE + COPY / PASTE + preset-urile de canal (HOME -> LIBRARY) si de FX (LIBRARY) */
function libEl(tag, cls, txt){ const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function libSync(){
  const pb = document.getElementById("chPaste");
  if (pb){ pb.disabled = !chClip; pb.title = chClip ? "PASTE de pe " + chClip.from + " (" + LIB_SCOPES.filter(([k])=>libScope[k]).map(x=>x[1]).join(", ") + ")" : "întâi COPY pe alt canal"; }
  renderChLib(); renderFxLib();
}
function renderChLib(){
  const box = document.getElementById("chLib"); if (!box) return;
  box.innerHTML = "";
  const sc = libEl("div", "libscope"); sc.appendChild(libEl("b", "", "SCOPE"));
  for (const [k, nm] of LIB_SCOPES){
    const b = libEl("button", "libsc" + (libScope[k] ? " on" : ""), nm);
    b.addEventListener("click", ()=>{ libScope[k] = !libScope[k]; libSync(); });
    sc.appendChild(b);
  }
  box.appendChild(sc);
  const cp = libEl("div", "librow");
  const bc = libEl("button", "libbtn", "COPY " + (cur ? cur.id : "")); bc.addEventListener("click", libDoCopy);
  const bp = libEl("button", "libbtn", chClip ? "PASTE de pe " + chClip.from : "PASTE"); bp.disabled = !chClip; bp.addEventListener("click", libDoPaste);
  cp.append(bc, bp, libEl("span", "note", chClip ? "În clipboard: " + chClip.from + (chClip.name ? " · " + chClip.name : "") : "COPY ia tot de pe fâșie; PASTE pune doar ce e aprins în SCOPE."));
  box.appendChild(cp);
  const sv = libEl("div", "librow"), nm = libEl("input", "libname"); nm.placeholder = "numele preset-ului"; nm.value = cur ? (cur.name || cur.id) : "";
  const bs = libEl("button", "libbtn", "SAVE PRESET"); bs.addEventListener("click", ()=>libSaveCh(nm.value));
  sv.append(nm, bs); box.appendChild(sv);
  const L = libRead(), grp = cur ? (isRoute(cur) ? "route" : "ch") : "ch", list = libEl("div", "liblist");
  L.ch.forEach((x, i)=>{
    if (!x || !x.data || libGroup(x.data.kind) !== grp) return;
    const r = libEl("div", "libitem");
    r.append(libEl("b", "", x.name), libEl("small", "", (x.data.from || "") + " · " + (x.date || "")));
    const lo = libEl("button", "libbtn", "LOAD"); lo.addEventListener("click", ()=>libLoadCh(i));
    const de = libEl("button", "libdel", "✕"); de.title = "șterge preset-ul din browser"; de.addEventListener("click", ()=>libDel("ch", i));
    r.append(lo, de); list.appendChild(r);
  });
  if (!list.children.length) list.appendChild(libEl("p", "note", grp === "ch" ? "Niciun preset de canal salvat încă." : "Niciun preset de bus / matrice / main salvat încă."));
  box.appendChild(list);
  box.appendChild(libIoRow());
}
function libIoRow(){
  const io = libEl("div", "librow");
  const ex = libEl("button", "libbtn ghost", "EXPORT LIBRARY (.json)"); ex.addEventListener("click", libExport);
  const im = libEl("button", "libbtn ghost", "IMPORT (.json)"), f = libEl("input"); f.type = "file"; f.accept = ".json,application/json"; f.style.display = "none";
  im.addEventListener("click", ()=>f.click()); f.addEventListener("change", ()=>{ if (f.files[0]) libImport(f.files[0]); f.value = ""; });
  io.append(ex, im, f, libEl("span", "note", "Preset-urile stau în browserul ăsta; EXPORT le duce pe alt calculator."));
  return io;
}
let libFxSlot = 1;
function renderFxLib(){
  const box = document.getElementById("fxLib"); if (!box) return;
  box.innerHTML = "";
  const top = libEl("div", "librow"), sl = libEl("select", "libslot");
  for (let k = 1; k <= 16; k++){ const o = document.createElement("option"); o.value = k; o.textContent = "FX" + k + " · " + ((fxRack[k] || {}).model || "NONE"); sl.appendChild(o); }
  sl.value = libFxSlot; sl.addEventListener("change", ()=>{ libFxSlot = +sl.value; renderFxLib(); });
  const nm = libEl("input", "libname"); nm.placeholder = "numele preset-ului"; nm.value = ((fxRack[libFxSlot] || {}).model || "") + " · FX" + libFxSlot;
  const bs = libEl("button", "libbtn", "SAVE din FX" + libFxSlot); bs.addEventListener("click", ()=>libSaveFx(libFxSlot, nm.value));
  top.append(libEl("b", "", "SLOT"), sl, nm, bs); box.appendChild(top);
  const L = libRead(), list = libEl("div", "liblist");
  L.fx.forEach((x, i)=>{
    if (!x) return;
    const r = libEl("div", "libitem");
    r.append(libEl("b", "", x.name), libEl("small", "", x.model + " · " + (x.date || "")));
    const lo = libEl("button", "libbtn", "LOAD pe FX" + libFxSlot); lo.addEventListener("click", ()=>libLoadFx(i, libFxSlot));
    const de = libEl("button", "libdel", "✕"); de.title = "șterge preset-ul din browser"; de.addEventListener("click", ()=>libDel("fx", i));
    r.append(lo, de); list.appendChild(r);
  });
  if (!list.children.length) list.appendChild(libEl("p", "note", "Niciun preset de FX salvat încă."));
  box.appendChild(list);
  box.appendChild(libIoRow());
}
function libInit(){
  const c = document.getElementById("chCopy"), p = document.getElementById("chPaste");
  if (c) c.addEventListener("click", libDoCopy);
  if (p) p.addEventListener("click", libDoPaste);
  const t = document.querySelector('#homeTabs button[data-h="lib"]'); if (t) t.addEventListener("click", ()=>renderChLib());
  const v = document.querySelector('[data-view="library"]'); if (v) renderFxLib();
  libSync();
}
