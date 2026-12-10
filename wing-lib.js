"use strict";
/* LIBRARY si COPY / PASTE, ca pe WING:
   - COPY / PASTE pe canal (sau pe un bus / o matrice / un main), cu SCOPE:
     INPUT, FILTER, GATE, EQ, DYNAMICS, INSERTS, SENDS, NAME / COLOR;
   - preset-uri de canal si de FX, tinute in browser (localStorage) si
     exportate / importate ca fisier .json (wing-library.json).
   Scena .snap nu se atinge: ce lipesti ajunge in ea doar la EXPORT. */
const LIB_KEY = "wingsim.library.v1";
/* SCOPE ca in WING Edit (LIBRARY -> SCOPE si CHANNEL COPY/INIT folosesc aceleasi casete, ca SCOPE-ul scenelor):
   CUST TAGS CONN IN FILTER DELAY GATE DYN PRE POST EQ PAN MAIN SEND FDR MUTE CONFIG, plus FEED la busuri / matrice / mainuri
   (ce trimit canalele in ele, "Bus Presets contain Channel feeds into the bus"). */
const LIB_SCOPES = [["cust", "CUST"], ["tags", "TAGS"], ["conn", "CONN"], ["in", "IN"], ["flt", "FILTER"], ["dly", "DELAY"], ["gate", "GATE"],
  ["dyn", "DYN"], ["pre", "PRE"], ["post", "POST"], ["eq", "EQ"], ["pan", "PAN"], ["main", "MAIN"], ["send", "SEND"], ["fdr", "FDR"],
  ["mute", "MUTE"], ["cfg", "CONFIG"], ["feed", "FEED"]];
const LIB_SCOPE_TIP = {cust:"nume, culoare, iconiță, LED", tags:"tag-uri, DCA-uri, mute groups", conn:"GAIN și 48V ale sursei, AUTO SOURCE",
  in:"TRIM, BALANCE, Ø", flt:"LC / HC / TILT", dly:"DELAY (on, timp, mod)", gate:"gate-ul (model, setări, sidechain)", dyn:"dinamica (model, setări, sidechain, XOVER)",
  pre:"INSERT 1 (PRE) și FX-ul din el", post:"INSERT 2 (POST) și FX-ul din el, AUTOMIX", eq:"EQ-ul (și TAP EQ)", pan:"PAN și WIDTH",
  main:"trimiterile spre MAIN 1–4", send:"trimiterile spre busuri / matrice", fdr:"fader-ul", mute:"mute-ul",
  cfg:"ordinea procesării, tap point-ul senduri", feed:"busuri / matrice / mainuri: ce trimit canalele în ele"};
const libScope = {cust:false, tags:false, conn:false, in:true, flt:true, dly:true, gate:true, dyn:true, pre:true, post:true, eq:true,
  pan:false, main:false, send:false, fdr:false, mute:false, cfg:true, feed:false};
/* cheile vechi (INPUT, INSERTS, SENDS, NAME / COLOR) inca merg */
const LIB_OLD = {inp:["in", "dly"], ins:["pre", "post"], sends:["main", "send"], name:["cust"]};
function libScopeOf(sc){
  sc = sc || {}; const S = {};
  for (const [k] of LIB_SCOPES) S[k] = !!sc[k];
  for (const [o, ks] of Object.entries(LIB_OLD)) if (sc[o] !== undefined) for (const k of ks) S[k] = !!sc[o];
  return S;
}
function libScopeFix(){ const S = libScopeOf(libScope); for (const k of Object.keys(libScope)) delete libScope[k]; Object.assign(libScope, S); }
const libScopeTxt = (sc)=>{ const S = libScopeOf(sc); return LIB_SCOPES.filter(([k])=>S[k]).map(x=>x[1]).join(", "); };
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
  P.name = o.name || ""; P.col = o.col; P.icon = +o.icon || 0; P.led = o.led !== false;
  { const w = route ? o : workFor(o); // TAGS, PAN, FDR, MUTE
    P.tags = {utags:String(w.utags || ""), dcaIds:libClone(w.dcaIds || []), mgIds:libClone(w.mgIds || [])};
    P.pan = +w.pan || 0; if (W.wid != null) P.wid = W.wid; P.fdr = w.fader_db; P.muted = !!w.muted; }
  if (route){ // FEED: ce trimit canalele (si, la matrice, busurile / mainurile) in fasia asta
    P.feed = {};
    for (const c of strips) P.feed[c.id] = libClone(chSend(workFor(c), o.kind, o.id));
    if (o.kind === "mtx") for (const r of [...busState, ...mainState]) P.feed[r.id] = {lvl:(r.mtxSends || {})[o.id], pre:(r.mtxPre || []).includes(o.id)};
  }
  if (route) P.rin = {trim_db:o.trim_db ?? null, pol:!!o.pol, bal_db:+o.bal_db || 0, dly:libClone(o.dly || null)}; // INPUT pe bus / main / matrice: TRIM, BAL, Ø, OUT DELAY
  if (!route && typeof ioIn === "function"){ const se = ioIn(srcOf(o)) || {}; P.conn = {g:se.g ?? null, vph:!!se.vph}; } // gain-ul si 48V ale sursei
  return P;
}
/* PASTE / LOAD: pune pe fasia o ce e in P, doar pe partile din scope.
   Intoarce lista partilor puse sau un text cu motivul pentru care nu merge. */
function chApply(o, P, scope){
  if (!o || !P) return "nimic de pus";
  const route = isRoute(o), S = libScopeOf(scope);
  if (libGroup(P.kind) !== (route ? "route" : "ch")) return P.kind === "ch" ? "e un preset de canal; alege un canal sau un AUX" : "e un preset de bus / matrice / main; alege o rută";
  const W = libWingOf(o), done = [];
  const put = (node, v)=>{ if (v !== undefined && v !== null) setWing(o, node, null, libClone(v)); };
  // CUST: nume, culoare, iconita, LED (canalul ia numele copiat, LINK oprit)
  if (S.cust){
    if (route){ o.name = P.name; if (P.col) o.col = P.col; if (P.icon != null) o.icon = P.icon; if (P.led != null) o.led = P.led; }
    else { setChField(o, "clink", P.clink === true); setChField(o, "oname", P.name); if (P.col) setChField(o, "ocol", P.col); // LINK doar din fisierele WING
      if (P.icon != null) setChField(o, "oicon", P.icon); if (P.led != null) setChField(o, "led", P.led); syncLink(o); }
    done.push("CUST");
  }
  // TAGS: tag-urile, DCA-urile, mute group-urile
  if (S.tags && P.tags){
    setChField(o, "utags", String(P.tags.utags || "")); setChField(o, "dcaIds", libClone(P.tags.dcaIds || [])); setChField(o, "mgIds", libClone(P.tags.mgIds || []));
    if (typeof applyDcas === "function") applyDcas();
    done.push("TAGS");
  }
  // IN (TRIM, BAL, O), DELAY, CONN (AUTO SOURCE) pe canal: fiecare doar partea lui; sursa ALT ramane a canalului
  if (!route && P.inp && (S.in || S.dly || S.conn)){
    const v = libClone(W.inp || {}), parts = {dly:["dlyon", "dly", "dlymode"], conn:["srcauto"]};
    for (const [k, x] of Object.entries(P.inp)){
      if (k === "alt" || k === "altsrc") continue;
      const grp = parts.dly.includes(k) ? "dly" : parts.conn.includes(k) ? "conn" : "in";
      if (S[grp]) v[k] = libClone(x);
    }
    put("inp", v);
    if (S.in) done.push("IN"); if (S.dly) done.push("DELAY");
  }
  if (route && P.rin && (S.in || S.dly)){
    if (S.in){ o.trim_db = P.rin.trim_db; o.pol = !!P.rin.pol; o.bal_db = +P.rin.bal_db || 0; done.push("IN"); }
    if (S.dly && P.rin.dly && typeof setRouteDly === "function"){ o.dly = libClone(P.rin.dly); setRouteDly(o, "on", !!o.dly.on); done.push("DELAY"); } // OUT DELAY
    applyRoute(o.kind, o);
  }
  if (S.flt && !route && P.flt){ put("flt", P.flt); done.push("FILTER"); }
  if (S.gate && !route && P.gate){ put("gate", P.gate); put("gatesc", P.gatesc || {}); done.push("GATE"); }
  if (S.eq && P.eq){ put("eq", P.eq); if (!route) put("peq", P.peq); done.push("EQ"); }
  if (S.dyn && P.dyn){ put("dyn", P.dyn); put("dynsc", P.dynsc); put("dynxo", P.dynxo); done.push("DYN"); }
  // CONFIG: ordinea procesarii, tap point-ul sendurilor
  if (S.cfg && !route){
    if (P.proc) setWing(o, "proc", null, P.proc);
    if (P.ptap != null) setWing(o, "ptap", null, P.ptap);
    if (P.tapwid != null) setWing(o, "tapwid", null, P.tapwid);
    done.push("CONFIG");
  }
  // PAN: PAN si WIDTH
  if (S.pan && P.pan != null){
    setChField(o, "pan", +P.pan || 0); if (P.wid != null) setWing(o, "wid", null, P.wid);
    done.push("PAN");
  }
  if (S.fdr && P.fdr !== undefined){ setChField(o, "fader_db", P.fdr); done.push("FDR"); }
  if (S.mute && P.muted !== undefined){ setChField(o, "muted", !!P.muted); if (route && typeof syncRouteUI === "function") syncRouteUI(); done.push("MUTE"); }
  if ((S.pre || S.post) && P.ins){
    // inserturile ca la LOAD CHANNEL pe WING: FX-ul din preset intra pe slotul insertului ("INSERT FXk WILL BE UPDATED");
    // fara slot, pe slotul din preset daca nu e la alt insert ("FX ENGINE IN USE"); un FX de pe fasie care
    // lipseste din preset se scoate ("PRE FX ... WILL BE REMOVED")
    for (const x of libInsPlan(o, P, S)){
      if (x.act === "busy" || x.act === "prem") continue; // nu se poate: insertul ramane cum era
      const src = P.ins[x.n] || {}, v = Object.assign({fx:"NONE"}, (W.ins || {})[x.n] || {}, {on:!!src.on});
      if (src.mode && !route){ v.mode = src.mode; v.fx = "NONE"; } else delete v.mode;
      if (src.w != null && !route) v.w = src.w; else delete v.w;
      if (x.act === "upd"){ v.fx = "FX" + x.k; fxRack[x.k] = libClone(P.insFx[x.n]); pushFx(x.k); }
      else if (x.act === "rem") v.fx = "NONE";
      setWing(o, "ins", x.n, v);
    }
    if (S.pre) done.push("PRE"); if (S.post) done.push("POST");
  }
  if ((S.main || S.send) && P.sends){
    if (!route){
      if (S.send) for (const kind of ["bus", "mtx"]) if (P.sends[kind]) setChField(o, kind + "Sends", libClone(P.sends[kind]));
      if (S.main && P.sends.main) setChField(o, "mainSends", libClone(P.sends.main));
    } else {
      if (S.send && P.sends.mtx && o.mtxSends !== undefined){ o.mtxSends = libClone(P.sends.mtx); o.mtxPre = libClone(P.sends.mtxPre || []); }
      if (S.main && P.sends.main && o.mainSends !== undefined){ o.mainSends = libClone(P.sends.main); o.mainPre = libClone(P.sends.mainPre || []); }
      if (S.send && o.kind === "bus" && P.sends.bus !== undefined){ // bus -> bus, fara sendul spre el insusi
        o.busSends = libClone(P.sends.bus || {}); delete o.busSends[o.id]; o.busPre = (P.sends.busPre || []).filter(x=>x !== o.id); }
      if (P.sends.off){ // ON / OFF pe senduri: MAIN cu MAIN, restul cu SEND
        const off = Object.assign({}, o.sndOff || {}), src = libClone(P.sends.off), isM = (k)=>/^MAIN/.test(k);
        for (const k of new Set([...Object.keys(off), ...Object.keys(src)])){
          if (k === o.id || !(isM(k) ? S.main : S.send)) continue;
          if (k in src) off[k] = src[k]; else delete off[k];
        }
        o.sndOff = off;
      }
    }
    if (S.main) done.push("MAIN"); if (S.send) done.push("SEND");
  }
  if (S.conn && !route && P.conn && typeof setSrcField === "function"){
    // CONN pe WING: gain-ul si 48V din preset se pun pe SURSA canalului (o schimba pentru toti cei care o folosesc)
    const s = srcOf(o);
    if (s){ if (P.conn.g != null) setSrcField(s, "g", P.conn.g); setSrcField(s, "vph", !!P.conn.vph); done.push("CONN " + s); }
  }
  // FEED (busuri / matrice / mainuri): ce trimit canalele in fasia asta, ca in WING ("Bus Presets contain Channel feeds")
  if (S.feed && route && P.feed){
    let n = 0;
    for (const c of strips){
      const f = P.feed[c.id]; if (f === undefined) continue;
      const w = workFor(c), m = libClone(w[o.kind + "Sends"] || {}); m[o.id] = libClone(f);
      setChField(w, o.kind + "Sends", m); applyChannel(c); n++;
    }
    if (o.kind === "mtx") for (const r of [...busState, ...mainState]){
      const f = P.feed[r.id]; if (f === undefined || r.id === o.id) continue;
      r.mtxSends = Object.assign({}, r.mtxSends || {}); if (f.lvl === undefined) delete r.mtxSends[o.id]; else r.mtxSends[o.id] = f.lvl;
      r.mtxPre = (r.mtxPre || []).filter(x=>x !== o.id); if (f.pre) r.mtxPre.push(o.id);
      applyRoute(r.kind, r); n++;
    }
    if (n) done.push("FEED");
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
  if (S.tags || S.mute){ if (typeof buildDcaBank === "function") buildDcaBank(); if (typeof syncMuteSoloUI === "function") syncMuteSoloUI(); }
  if (typeof wireKeys === "function") wireKeys();
  if (typeof afterInsChange === "function") afterInsChange();
  return done;
}
const libPremium = (m)=> typeof WFXSPEC !== "undefined" && (WFXSPEC.groups || []).some(([g, ms])=>g === "PREMIUM" && ms.includes(m));
const libInsLab = (n)=> n === "1" ? "PRE FX" : "POST FX";
/* ce se intampla cu fiecare insert la LOAD / PASTE (scope INSERTS):
   upd = FX-ul din preset intra in FXk; rem = FX-ul de pe fasie se scoate; mode = AUTOMIX in locul FX-ului;
   busy = slotul e la alt insert (FX ENGINE IN USE); prem = FX PREMIUM pe FX9-16; flag = doar ON */
/* cine tine fiecare slot FX dupa scena (si pentru fasiile fara lant audio), fara sa schimbe fxOwner */
function libOwners(){ const keep = fxOwner; calcFxOwner(); const m = fxOwner; fxOwner = keep; return m; }
function libInsPlan(o, P, S){
  const route = isRoute(o), cur = libWingOf(o).ins || {}, out = [], fxOwner = libOwners();
  for (const n of Object.keys(P.ins || {}).sort()){
    if (S && !(n === "1" ? S.pre : S.post)) continue; // PRE = INSERT 1, POST = INSERT 2
    if (route && n === "2" && !cur[n]) continue;
    const src = P.ins[n] || {}, tk = slotNum((cur[n] || {}).fx), pk = slotNum(src.fx);
    const fx = P.insFx && P.insFx[n] && P.insFx[n].model && P.insFx[n].model !== "NONE" ? P.insFx[n] : null;
    const has = tk && fxRack[tk] && fxRack[tk].model !== "NONE" && fxOwner[tk] === o.id + ":" + n;
    if (src.mode && !route){ out.push({n, act:"mode", k:has ? tk : 0, model:has ? fxRack[tk].model : ""}); continue; }
    if (!fx){ out.push(has ? {n, act:"rem", k:tk, model:fxRack[tk].model} : {n, act:"flag"}); continue; }
    const k = tk || pk, own = fxOwner[k];
    if (!k || !fxRack[k]) out.push({n, act:"flag"});
    else if (own && own !== o.id + ":" + n) out.push({n, act:"busy", k, model:fx.model, own});
    else if (k > 8 && libPremium(fx.model)) out.push({n, act:"prem", k, model:fx.model});
    else out.push({n, act:"upd", k, model:fx.model, was:(fxRack[k] || {}).model || "NONE", assign:!tk});
  }
  return out;
}
/* liniile ferestrei LOAD CHANNEL despre inserturi (textele din WING Edit) */
function libInsLines(o, P, S){
  const L = [], rem = [];
  for (const x of libInsPlan(o, P, S)){
    if (x.act === "upd") L.push({t:"INSERT FX" + x.k + " WILL BE UPDATED", cls:"warn"},
      {t:libInsLab(x.n) + " " + x.k + "  " + x.model + (x.was !== x.model ? "  (acum " + x.was + ")" : ""), cls:"dim"});
    else if ((x.act === "rem" || x.act === "mode") && x.k) rem.push(libInsLab(x.n) + " " + x.k + "  " + x.model);
    else if (x.act === "busy"){ const [id, n] = x.own.split(":"), w = anyById(id); L.push({t:"FX ENGINE IN USE", cls:"bad"},
      {t:"FX" + x.k + " e la " + id + (w && w.name ? " " + w.name : "") + " · " + insShort(w || {}, n) + ": " + libInsLab(x.n) + " " + x.model + " nu se încarcă", cls:"dim"}); }
    else if (x.act === "prem") L.push({t:x.model + " e PREMIUM: merge doar în FX1–FX8, nu în FX" + x.k, cls:"bad"});
  }
  if (rem.length) L.push({t:rem.join(" AND ") + " WILL BE REMOVED", cls:"warn"});
  return L;
}
/* fereastra de confirmare, ca in WING Edit (LOAD CHANNEL, PRESET EXISTS ...). Intoarce valoarea butonului sau null. */
function weAsk(title, lines, btns){
  return new Promise((res)=>{
    const ov = libEl("div", "wedlg"), box = libEl("div", "wedlg-box"), body = libEl("div", "wedlg-b"), row = libEl("div", "wedlg-r");
    box.appendChild(libEl("div", "wedlg-t", title));
    for (const l of lines) body.appendChild(libEl("p", typeof l === "string" ? "" : (l.cls || ""), typeof l === "string" ? l : l.t));
    const done = (v)=>{ document.removeEventListener("keydown", key, true); ov.remove(); res(v); };
    const key = (e)=>{ if (e.key === "Escape" || e.key === "Enter"){ e.preventDefault(); e.stopPropagation(); done(e.key === "Enter" ? btns[btns.length - 1][0] : null); } };
    for (const [v, t] of btns){ const b = libEl("button", "libbtn" + (v != null ? " go" : ""), t); b.dataset.v = v == null ? "" : v; b.addEventListener("click", ()=>done(v)); row.appendChild(b); }
    box.append(body, row); ov.appendChild(box);
    ov.addEventListener("mousedown", (e)=>{ if (e.target === ov) done(null); });
    document.addEventListener("keydown", key, true);
    document.body.appendChild(ov); row.lastChild.focus();
  });
}
function libStatus(t){ const s = document.getElementById("status"); if (s) s.textContent = t; }
function libDoCopy(){ if (!cur) return; chClip = chSnapshot(cur); libStatus("COPY: " + libLabel(cur) + ". Alege alt canal și apasă PASTE."); libSync(); }
function libDoPaste(){
  if (!cur || !chClip) return;
  const r = chApply(cur, chClip, libScope);
  libStatus(Array.isArray(r) ? "PASTE pe " + libLabel(cur) + " (de pe " + chClip.from + "): " + (r.join(", ") || "nimic — alege SCOPE") + "." : "PASTE: " + r + ".");
  libSync();
}
async function libSaveCh(name){
  if (!cur) return;
  const L = libRead(), nm = (name || "").trim() || libLabel(cur), grp = isRoute(cur) ? "route" : "ch";
  const i = L.ch.findIndex(x=>x && x.data && x.name === nm && libGroup(x.data.kind) === grp);
  if (i >= 0 && await weAsk("PRESET EXISTS", ["„" + nm + "”", {t:"OVERWRITE EXISTING PRESET?", cls:"warn"}], [[null, "CANCEL"], ["ow", "OVERWRITE"]]) !== "ow")
    return libStatus("LIBRARY: SAVE anulat — „" + nm + "” a rămas cum era.");
  const e = {name:nm, date:libNow(), data:chSnapshot(cur)};
  const raw = typeof libRawOf === "function" ? libRawOf(cur) : null; if (raw) e.raw = raw; // pentru SAVE FILE (.chn ...), ca in WING Edit
  if (i >= 0) L.ch[i] = e; else L.ch.push(e);
  libWrite(L); libStatus("LIBRARY: preset-ul „" + nm + "” e salvat în browser" + (i >= 0 ? " (suprascris)" : "") + "."); libSync();
}
/* SAFE (SHOW -> SAFES) pe fasie / FX: LOAD din LIBRARY e refuzat, ca in WING Edit */
function libSafe(o){
  if (typeof safesCfg === "undefined" || !safesCfg || !safesCfg.on || !o) return false;
  const k = isRoute(o) ? o.kind : (o.kind === "aux" ? "aux" : "ch"), n = +String(o.id).replace(/\D/g, "");
  return !!(safesCfg[k] || [])[n - 1];
}
const libFxSafe = (k)=> typeof safesCfg !== "undefined" && !!safesCfg && !!safesCfg.on && !!(safesCfg.fx || [])[k - 1];
async function libLoadCh(i){
  const L = libRead(), x = L.ch[i]; if (!x || !cur) return;
  const o = cur;
  if (libGroup(x.data.kind) !== (isRoute(o) ? "route" : "ch")){ // PRESET LOAD FAILED / CHANNEL TYPE DOES NOT MATCH
    libStatus("LIBRARY: " + (x.data.kind === "ch" ? "e un preset de canal; alege un canal sau un AUX" : "e un preset de bus / matrice / main; alege o rută") + ".");
    await weAsk("PRESET LOAD FAILED", ["CHANNEL TYPE DOES NOT MATCH", {t:"„" + x.name + "” (" + (x.data.from || x.data.kind) + ") → " + libLabel(o), cls:"dim"}], [["ok", "OK"]]);
    return;
  }
  if (libSafe(o)){ // PRESET LOAD FAILED / CHANNEL IS SAFE
    libStatus("LIBRARY: " + o.id + " e SAFE (SHOW → SAFES), deci LOAD nu se face, ca pe WING.");
    await weAsk("PRESET LOAD FAILED", ["CHANNEL IS SAFE", {t:libLabel(o) + " e SAFE în SHOW → SAFES", cls:"dim"}], [["ok", "OK"]]);
    return;
  }
  const S = libScopeOf(libScope);
  if (libGroup(x.data.kind) === (isRoute(o) ? "route" : "ch") && (S.pre || S.post)){
    const lines = libInsLines(o, x.data, S);
    if (lines.length && await weAsk("LOAD CHANNEL", [{t:"„" + x.name + "” → " + libLabel(o), cls:"dim"}].concat(lines), [[null, "CANCEL"], ["load", "LOAD"]]) !== "load")
      return libStatus("LIBRARY: LOAD anulat.");
  }
  const r = chApply(o, x.data, libScope);
  libStatus(Array.isArray(r) ? "LIBRARY: „" + x.name + "” pe " + libLabel(o) + ": " + (r.join(", ") || "nimic — alege SCOPE") + "." : "LIBRARY: " + r + ".");
  libSync();
}
function libDel(kind, i){ const L = libRead(); if (!L[kind][i]) return; L[kind].splice(i, 1); libWrite(L); libSync(); }
async function libSaveFx(k, name){
  const s = fxRack[k]; if (!s || s.model === "NONE") return libStatus("FX" + k + " e gol (NONE).");
  const L = libRead(), nm = (name || "").trim() || (s.model + " · FX" + k), i = L.fx.findIndex(x=>x && x.name === nm);
  if (i >= 0 && await weAsk("PRESET EXISTS", ["„" + nm + "”", {t:"OVERWRITE EXISTING PRESET?", cls:"warn"}], [[null, "CANCEL"], ["ow", "OVERWRITE"]]) !== "ow")
    return libStatus("LIBRARY: SAVE anulat — „" + nm + "” a rămas cum era.");
  const e = {name:nm, date:libNow(), model:s.model, p:libClone(s.p), slot:k};
  if (i >= 0) L.fx[i] = e; else L.fx.push(e);
  libWrite(L); libStatus("LIBRARY: FX-ul „" + nm + "” e salvat" + (i >= 0 ? " (suprascris)" : "") + "."); libSync();
}
async function libLoadFx(i, k){
  const x = libRead().fx[i]; if (!x || !fxRack[k]) return;
  // pe WING: FX-urile PREMIUM merg doar in FX1-8
  if (libPremium(x.model) && k > 8){ // FX PRESET LOAD ERROR / EFFECT CANNOT BE LOADED INTO SELECTED SLOT
    libStatus("„" + x.model + "” e PREMIUM: merge doar în FX1–FX8, ca pe WING.");
    await weAsk("FX PRESET LOAD ERROR", ["EFFECT CANNOT BE LOADED INTO SELECTED SLOT", {t:x.model + " e PREMIUM: doar FX1–FX8", cls:"dim"}], [["ok", "OK"]]);
    return;
  }
  if (libFxSafe(k)){ // FX PRESET LOAD ERROR / FX ENGINE IS SAFE
    libStatus("LIBRARY: FX" + k + " e SAFE (SHOW → SAFES), deci LOAD nu se face, ca pe WING.");
    await weAsk("FX PRESET LOAD ERROR", ["FX ENGINE IS SAFE", {t:"FX" + k + " e SAFE în SHOW → SAFES", cls:"dim"}], [["ok", "OK"]]);
    return;
  }
  const own = libOwners()[k];
  if (own && await weAsk("LOAD FX PRESET", [{t:"„" + x.name + "” (" + x.model + ") → FX" + k, cls:"dim"}, {t:"INSERT FX" + k + " WILL BE UPDATED", cls:"warn"},
    {t:"FX" + k + " · " + fxRack[k].model + " e insert pe " + own.split(":")[0] + " · " + insShort(anyById(own.split(":")[0]) || {}, own.split(":")[1]), cls:"dim"}], [[null, "CANCEL"], ["load", "LOAD"]]) !== "load")
    return libStatus("LIBRARY: LOAD anulat.");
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
/* SAVE CHANNEL / SAVE FX PRESET, ca in WING Edit: numele se confirma in dialog (propus din campul de langa) */
async function libAskSave(title, def, save){
  if (typeof weAskName !== "function") return save(def);
  const v = await weAskName(title, "Numele preset-ului", String(def || "").trim().slice(0, 32));
  if (v == null) return libStatus("LIBRARY: SAVE anulat.");
  if (!v){ await weAsk(title, ["INVALID NAME", {t:"preset-ul are nevoie de un nume", cls:"dim"}], [["ok", "OK"]]); return; }
  return save(v);
}
function libSync(){
  const pb = document.getElementById("chPaste");
  if (pb){ pb.disabled = !chClip; pb.title = chClip ? "PASTE de pe " + chClip.from + " (" + libScopeTxt(libScope) + ")" : "întâi COPY pe alt canal"; }
  renderChLib(); renderFxLib();
}
function renderChLib(){
  const box = document.getElementById("chLib"); if (!box) return;
  box.innerHTML = "";
  const sc = libEl("div", "libscope"); sc.appendChild(libEl("b", "", "SCOPE"));
  const S = libScopeOf(libScope), feedOk = !!(cur && isRoute(cur));
  for (const [k, nm] of LIB_SCOPES){
    if (k === "feed" && !feedOk) continue; // FEED doar la busuri / matrice / mainuri
    const b = libEl("button", "libsc" + (S[k] ? " on" : ""), nm); b.dataset.k = k;
    b.title = nm + ": " + (LIB_SCOPE_TIP[k] || "") + (S[k] ? " · în scope" : " · rămâne cum e");
    b.addEventListener("click", ()=>{ libScopeFix(); libScope[k] = !libScope[k]; libSync(); });
    sc.appendChild(b);
  }
  box.appendChild(sc);
  const cp = libEl("div", "librow");
  const bc = libEl("button", "libbtn", "COPY " + (cur ? cur.id : "")); bc.addEventListener("click", libDoCopy);
  const bp = libEl("button", "libbtn", chClip ? "PASTE de pe " + chClip.from : "PASTE"); bp.disabled = !chClip; bp.addEventListener("click", libDoPaste);
  cp.append(bc, bp, libEl("span", "note", chClip ? "În clipboard: " + chClip.from + (chClip.name ? " · " + chClip.name : "") : "COPY ia tot de pe fâșie; PASTE pune doar ce e aprins în SCOPE."));
  box.appendChild(cp);
  const sv = libEl("div", "librow"), nm = libEl("input", "libname"); nm.placeholder = "numele preset-ului"; nm.value = cur ? (cur.name || cur.id) : "";
  const bs = libEl("button", "libbtn libsavech", "SAVE PRESET"); bs.addEventListener("click", ()=>libAskSave("SAVE CHANNEL", nm.value, (v)=>libSaveCh(v)));
  sv.append(nm, bs); box.appendChild(sv);
  if (typeof libFileRowCh === "function") box.appendChild(libFileRowCh(nm)); // SAVE FILE / LOAD FILE (.chn, .aux, .bus, .main, .mtx)
  const L = libRead(), grp = cur ? (isRoute(cur) ? "route" : "ch") : "ch", list = libEl("div", "liblist");
  L.ch.forEach((x, i)=>{
    if (!x || !x.data || libGroup(x.data.kind) !== grp) return;
    const r = libEl("div", "libitem");
    r.append(libEl("b", "", x.name), libEl("small", "", (x.data.from || "") + " · " + (x.file ? x.file + " · " : "") + (x.date || "")));
    const lo = libEl("button", "libbtn", "LOAD"); lo.addEventListener("click", ()=>libLoadCh(i));
    const de = libEl("button", "libdel", "✕"); de.title = "șterge preset-ul din browser"; de.addEventListener("click", ()=>libDel("ch", i));
    if (x.raw && typeof libDownCh === "function"){ const dn = libEl("button", "libbtn ghost libdown", "⇩ ." + ({ch:"chn"}[x.raw.sec] || x.raw.sec));
      dn.title = "descarcă preset-ul ca fișier WING"; dn.addEventListener("click", ()=>libDownCh(i)); r.append(lo, dn, de); }
    else r.append(lo, de);
    list.appendChild(r);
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
  const bs = libEl("button", "libbtn libsavefx", "SAVE din FX" + libFxSlot); bs.addEventListener("click", ()=>libAskSave("SAVE FX PRESET", nm.value, (v)=>libSaveFx(libFxSlot, v)));
  top.append(libEl("b", "", "SLOT"), sl, nm, bs); box.appendChild(top);
  if (typeof libFileRowFx === "function") box.appendChild(libFileRowFx()); // SAVE FILE / LOAD FILE (.fx)
  const L = libRead(), list = libEl("div", "liblist");
  L.fx.forEach((x, i)=>{
    if (!x) return;
    const r = libEl("div", "libitem");
    r.append(libEl("b", "", x.name), libEl("small", "", x.model + " · " + (x.file ? x.file + " · " : "") + (x.date || "")));
    const lo = libEl("button", "libbtn", "LOAD pe FX" + libFxSlot); lo.addEventListener("click", ()=>libLoadFx(i, libFxSlot));
    const de = libEl("button", "libdel", "✕"); de.title = "șterge preset-ul din browser"; de.addEventListener("click", ()=>libDel("fx", i));
    const dn = libEl("button", "libbtn ghost libdown", "⇩ .fx"); dn.title = "descarcă preset-ul ca fișier WING (.fx)";
    dn.addEventListener("click", ()=>{ if (typeof libDownFx === "function") libDownFx(i); });
    r.append(lo, dn, de); list.appendChild(r);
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
