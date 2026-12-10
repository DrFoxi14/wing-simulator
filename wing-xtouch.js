"use strict";
/* X-TOUCH MACKIE CONTROL (Edit), ca in preferintele WING Edit: un Behringer X-Touch (MASTER) si un
   X-Touch Extender in modul MC (Mackie Control), legate prin USB-MIDI (Chrome / Edge: Web MIDI).
   Fiecare controleaza 8 fasii dintr-un fader layer (CONTROLLED FADER LAYER + OFFSET); faderul MASTER
   e MAIN 1. Faderele motorizate, MUTE / SOLO / SELECT, V-POT = PAN (apasat: centru), ecranele
   (numele, culoarea; cu SHOW X-TOUCH FADER VALUE si valoarea faderului), metrele, BANK / CHANNEL
   (muta fereastra cu 8 / 1), transportul pe recorderul cardului si ceasul pe afisaj. */
const XT_KEY = "wingsim.xtouch";
const XT = Object.assign({m:"", e:"", lm:0, le:0, om:0, oe:8, val:true}, (()=>{ try{ return JSON.parse(localStorage.getItem(XT_KEY) || "{}"); }catch(_){ return {}; } })());
const XTR = {acc:null, dev:{m:null, e:null}, timer:0, n:0, err:"", ui:null};
const XT_ROLE = {m:{id:0x14, lab:"X-TOUCH (MASTER)", lay:"FADER LAYER (MASTER)"}, e:{id:0x15, lab:"X-TOUCH EXTENDER", lay:"FADER LAYER (EXTENDER)"}};
function xtSave(){ try{ localStorage.setItem(XT_KEY, JSON.stringify(XT)); }catch(_){} }

/* ---------- fasiile: CH / AUX / BUS / MAIN / MTX / DCA dupa id ---------- */
const xtDca = (id)=> (typeof dcas !== "undefined" ? dcas.find((d)=>d.id === id) : null) || null;
const xtObj = (id)=> !id ? null : /^DCA\d/.test(id) ? xtDca(id) : (typeof anyById === "function" ? anyById(id) : null);
function xtLayer(role){ const L = (typeof layers !== "undefined" && layers[role === "m" ? XT.lm : XT.le]) || {name:"", items:[]}; return L; }
function xtItems(role){
  const it = xtLayer(role).items || [], o = Math.max(0, +(role === "m" ? XT.om : XT.oe) || 0);
  return Array.from({length:8}, (_, i)=>it[o + i] || null);
}
function xtGetDb(id){ const o = xtObj(id); if (!o) return -60; return /^DCA/.test(id) ? fdrNum(o.gain_db) : ccFdrOf(o); }
function xtSetDb(id, db){
  const o = xtObj(id); if (!o) return;
  if (/^DCA/.test(id)){ o.gain_db = db <= -60 ? -60 : Math.round(db * 10) / 10; applyDcas(); syncDcaFaders(o); return; }
  ccSetFdr(o, db);
}
const xtMuted = (id)=>{ const o = xtObj(id); return !!o && (/^DCA/.test(id) ? !!o.muted : ccMutedOf(o)); };
const xtSoloed = (id)=>{ const o = xtObj(id); return !!o && !/^DCA/.test(id) && ccSoloOf(o); };
function xtMute(id){ const o = xtObj(id); if (!o) return; if (/^DCA/.test(id)) ccDcaMute(o); else muteToggle(o); }
function xtSolo(id){ const o = xtObj(id); if (o && !/^DCA/.test(id)) setSolo(o, !ccSoloOf(o)); }
const xtSelected = (id)=> !!id && typeof cur !== "undefined" && !!cur && cur.id === id;
function xtSelect(id){
  const o = xtObj(id); if (!o || /^DCA/.test(id)) return;
  if (isRoute(o)) loadRoute(o.kind, o.id); else { loadChannel(o.id); const s = document.getElementById("chSel"); if (s) s.value = o.id; }
}
const xtPanOf = (id)=>{ const o = xtObj(id); return o && !/^DCA/.test(id) ? ccPanOf(o) : null; };
function xtSetPan(id, v){ const o = xtObj(id); if (o && !/^DCA/.test(id)) ccSetPan(o, v); }

/* ---------- MIDI ---------- */
function xtSend(dev, bytes){ try{ if (dev && dev.out) dev.out.send(bytes); }catch(_){} }
const xtAscii = (s)=> String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\x20-\x7e]/g, "?");
const xtCell = (s)=> (xtAscii(s).slice(0, 6) + "       ").slice(0, 7);
function xtFdrTxt(db){ return db <= -60 ? "-oo" : (db > 0 ? "+" : "") + db.toFixed(1); }
/* culoarea fasiei -> cele 8 culori ale ecranelor X-Touch: 0 stins, 1 rosu, 2 verde, 3 galben, 4 albastru, 5 magenta, 6 cyan, 7 alb */
function xtColor(css){
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(String(css || "")); if (!m) return 7;
  const c = [1, 2, 3].map((i)=>parseInt(m[i], 16)), mx = Math.max(...c); if (mx < 40) return 7;
  const [r, g, b] = c.map((v)=>v > mx * 0.55);
  return (r ? 1 : 0) | (g ? 2 : 0) | (b ? 4 : 0) || 7; // r=1 g=2 b=4: galben 3, magenta 5, cyan 6, alb 7
}
function xtWindow(role, d){
  const n = (xtLayer(role).items || []).length, k = role === "m" ? "om" : "oe";
  // Extenderul imediat dupa MASTER, pe acelasi strat (16 fasii la rand): BANK / CHANNEL le muta pe amandoua
  const linked = XT.lm === XT.le && (+XT.oe || 0) === (+XT.om || 0) + 8;
  if (linked){
    const om = Math.max(0, Math.min(Math.max(0, n - 16), (+XT.om || 0) + d));
    XT.om = om; XT.oe = om + 8;
  } else XT[k] = Math.max(0, Math.min(Math.max(0, n - 8), (+XT[k] || 0) + d));
  xtSave(); xtResend(); xtUiSync();
}
function xtOnMsg(dev, e){
  const d = e.data; if (!d || d.length < 2) return;
  const st = d[0] & 0xF0, chn = d[0] & 0x0F;
  if (st === 0xE0){ // fader (pitch bend): 0..7, 8 = MASTER
    const id = chn === 8 ? (dev.role === "m" ? "MAIN1" : null) : xtItems(dev.role)[chn]; if (!id) return;
    const v = d[1] | (d[2] << 7); dev.sent.fdr[chn] = v; dev.moved[chn] = performance.now();
    xtSetDb(id, Math.round(WP.fpos2db(v / 16383) * 10) / 10);
    return;
  }
  if (st === 0x90 || st === 0x80){
    const note = d[1], on = st === 0x90 && d[2] > 0, it = xtItems(dev.role);
    if (note >= 0x68 && note <= 0x70){ dev.touch[note - 0x68] = on; return; } // atingerea faderului (0x70 = MASTER)
    if (!on) return;
    if (note >= 0x08 && note <= 0x0F) return xtSolo(it[note - 0x08]);
    if (note >= 0x10 && note <= 0x17) return xtMute(it[note - 0x10]);
    if (note >= 0x18 && note <= 0x1F) return xtSelect(it[note - 0x18]);
    if (note >= 0x20 && note <= 0x27) return xtSetPan(it[note - 0x20], 0); // V-POT apasat: PAN la centru
    if (note === 0x2E) return xtWindow(dev.role, -8); // BANK
    if (note === 0x2F) return xtWindow(dev.role, 8);
    if (note === 0x30) return xtWindow(dev.role, -1); // CHANNEL
    if (note === 0x31) return xtWindow(dev.role, 1);
    if (typeof REC === "undefined" || !REC.len) return;
    if (note === 0x5B) return recSeek(REC.pos - 10 * REC.rate); // ◀◀
    if (note === 0x5C) return recSeek(REC.pos + 10 * REC.rate); // ▶▶
    if (note === 0x5D){ if (REC.playing) recPause(); else recSeek(0); return; } // ■ (a doua oara: la inceput)
    if (note === 0x5E){ if (!REC.playing) recPlay(); return; } // ▶
    return;
  }
  if (st === 0xB0){
    const cc = d[1], v = d[2], dl = (v & 0x40) ? -(v & 0x3F) : (v & 0x3F);
    if (cc >= 0x10 && cc <= 0x17){ const id = xtItems(dev.role)[cc - 0x10], p = xtPanOf(id); if (p !== null) xtSetPan(id, p + dl * 2); return; } // V-POT: PAN
    if (cc === 0x3C && typeof REC !== "undefined" && REC.len) recSeek(REC.pos + dl * 0.5 * REC.rate); // roata JOG
  }
}
/* ---------- ce afiseaza X-Touch-ul: trimite doar ce s-a schimbat ---------- */
function xtFresh(role){ return {fdr:[], led:{}, ring:[], lcd:"", col:"", tc:[], asg:"", mtr:[]}; }
function xtResend(){ for (const r of ["m", "e"]) if (XTR.dev[r]) XTR.dev[r].sent = xtFresh(r); }
function xtMeterDb(id){
  if (typeof chRun === "undefined" || !/^(CH|AUX)\d/.test(id || "")) return -120;
  const run = chRun[id]; if (!run || !run.chain || typeof chMeterAn !== "function") return -120;
  const an = chMeterAn(run, "mtrsfc"); if (!an) return -120;
  const a = XTR.buf && XTR.buf.length === an.fftSize ? XTR.buf : (XTR.buf = new Float32Array(an.fftSize));
  an.getFloatTimeDomainData(a); let p = 0; for (let i = 0; i < a.length; i++){ const v = a[i] < 0 ? -a[i] : a[i]; if (v > p) p = v; }
  return p > 1e-6 ? 20 * Math.log10(p) : -120;
}
function xtTick(){
  const now = performance.now(), meters = (++XTR.n % 2) === 0;
  for (const role of ["m", "e"]){
    const dev = XTR.dev[role]; if (!dev) continue;
    const S = dev.sent, it = xtItems(role), devId = XT_ROLE[role].id;
    const fdr = (k, id)=>{
      if (dev.touch[k === 8 ? 8 : k] || now - (dev.moved[k] || 0) < 300) return;
      const v = id ? Math.round(WP.fdb2pos(xtGetDb(id)) * 16383) : 0;
      if (S.fdr[k] !== v){ S.fdr[k] = v; xtSend(dev, [0xE0 | k, v & 0x7F, v >> 7]); }
    };
    const led = (note, on)=>{ if (S.led[note] !== on){ S.led[note] = on; xtSend(dev, [0x90, note, on ? 0x7F : 0]); } };
    let top = "", bot = "", col = [];
    it.forEach((id, i)=>{
      fdr(i, id);
      led(0x08 + i, xtSoloed(id)); led(0x10 + i, xtMuted(id)); led(0x18 + i, xtSelected(id));
      const p = xtPanOf(id), ring = p === null ? 0 : Math.round((p + 100) / 200 * 10) + 1; // un punct, 1..11 (6 = centru)
      if (S.ring[i] !== ring){ S.ring[i] = ring; xtSend(dev, [0xB0, 0x30 + i, ring]); }
      const inf = id && typeof itemInfo === "function" ? itemInfo(id) : null;
      top += xtCell(id ? ((inf && inf.name) || id) : "");
      bot += xtCell(!id ? "" : XT.val ? xtFdrTxt(xtGetDb(id)) : id);
      col.push(id ? xtColor(inf && inf.color) : 0);
      if (meters && (S.mtr[i] || REC_PLAYING())){
        const db = REC_PLAYING() ? xtMeterDb(id) : -120, lv = Math.max(0, Math.min(12, Math.round((db + 60) / 60 * 12)));
        S.mtr[i] = lv; xtSend(dev, [0xD0, (i << 4) | lv]);
      }
    });
    if (role === "m") fdr(8, "MAIN1");
    const lcd = top + bot;
    if (S.lcd !== lcd){ S.lcd = lcd; xtSend(dev, [0xF0, 0, 0, 0x66, devId, 0x12, 0, ...[...lcd].map((c)=>c.charCodeAt(0)), 0xF7]); }
    const cs = col.join(",");
    if (S.col !== cs){ S.col = cs; xtSend(dev, [0xF0, 0, 0, 0x66, devId, 0x72, ...col, 0xF7]); }
    // afisajul ASSIGNMENT: prima fasie din fereastra (OFFSET + 1)
    const asg = String(Math.min(99, (+(role === "m" ? XT.om : XT.oe) || 0) + 1)).padStart(2, " ");
    if (S.asg !== asg){ S.asg = asg; xtSend(dev, [0xB0, 0x4B, asg.charCodeAt(0) & 0x3F]); xtSend(dev, [0xB0, 0x4A, asg.charCodeAt(1) & 0x3F]); }
    if (role === "m"){ // ceasul: pozitia recorderului cardului, HHH MM SS FFF (FFF = sutimi)
      const R = typeof REC !== "undefined" && REC.len ? REC : null, t = R ? Math.max(0, R.pos / (R.rate || 48000)) : 0;
      const h = Math.floor(t / 3600), mi = Math.floor(t / 60) % 60, s = Math.floor(t) % 60, cs2 = Math.floor(t * 100) % 100;
      const str = String(h).padStart(3, " ") + String(mi).padStart(2, "0") + String(s).padStart(2, "0") + String(cs2).padStart(3, "0");
      for (let k = 0; k < 10; k++){
        const ch = str[9 - k], dot = (k === 3 || k === 5 || k === 7) ? 0x40 : 0, v = (ch === " " ? 0x20 : ch.charCodeAt(0)) & 0x3F | dot;
        if (S.tc[k] !== v){ S.tc[k] = v; xtSend(dev, [0xB0, 0x40 + k, v]); }
      }
      led(0x5E, !!(R && R.playing)); led(0x5D, !!(R && !R.playing && R.pos > 0));
    }
  }
}
const REC_PLAYING = ()=> typeof REC !== "undefined" && !!REC.playing || (typeof playing !== "undefined" && !!playing);

/* ---------- porturile ---------- */
async function xtScan(){
  if (!navigator.requestMIDIAccess){ XTR.err = "browserul n-are Web MIDI (merge în Chrome / Edge)"; xtUiSync(); return false; }
  try{
    if (!XTR.acc){ XTR.acc = await navigator.requestMIDIAccess({sysex:true}); XTR.acc.onstatechange = ()=>{ xtBind(); xtUiSync(); }; }
    XTR.err = "";
  }catch(err){ XTR.err = "MIDI: " + ((err && err.message) || "fără acces") + " (browserul trebuie să dea voie la MIDI cu SysEx)"; xtUiSync(); return false; }
  xtBind(); xtUiSync(); return true;
}
const xtPorts = (kind)=> XTR.acc ? [...XTR.acc[kind].values()] : [];
function xtBind(){
  const want = {}, outs = xtPorts("outputs").filter((p)=>p.state !== "disconnected");
  for (const role of ["m", "e"]){
    const name = XT[role];
    const inp = name ? xtPorts("inputs").find((p)=>p.name === name && p.state !== "disconnected") : null;
    const out = inp ? (outs.find((p)=>p.name === name) || outs.find((p)=>p.name.includes(name) || name.includes(p.name)) || null) : null;
    want[role] = {name, inp, out};
  }
  // intai se elibereaza porturile vechi, apoi se leaga cele noi: MASTER si EXTENDER pot face schimb de porturi
  for (const role of ["m", "e"]){ const old = XTR.dev[role], w = want[role]; if (old && old.inp && !(old.inp === w.inp && old.out === w.out)) old.inp.onmidimessage = null; }
  for (const role of ["m", "e"]){
    const old = XTR.dev[role], {name, inp, out} = want[role];
    if (old && inp && old.inp === inp && old.out === out){ inp.onmidimessage = (e)=>xtOnMsg(old, e); continue; }
    if (!inp){ XTR.dev[role] = null; continue; }
    const dev = {role, name, inp, out, touch:[], moved:[], sent:xtFresh(role)};
    inp.onmidimessage = (e)=>xtOnMsg(dev, e);
    XTR.dev[role] = dev;
  }
  const any = XTR.dev.m || XTR.dev.e;
  if (any && !XTR.timer) XTR.timer = setInterval(xtTick, 60);
  if (!any && XTR.timer){ clearInterval(XTR.timer); XTR.timer = 0; }
  if (any) xtTick();
}
function xtState(role){
  if (!XT[role]) return "";
  if (!XTR.acc) return "nu e conectat (SCAN)";
  return XTR.dev[role] ? (XTR.dev[role].out ? "conectat" : "conectat, fără ieșire MIDI (ecranele și faderele nu se mișcă)") : "deactivated!";
}

/* ---------- SETUP -> CONSOLE: X-TOUCH MACKIE CONTROL (Edit) ---------- */
function xtSection(){
  const sec = WP.el("div", "consgrp consxt"); sec.appendChild(WP.el("h3", "consh", "X-TOUCH MACKIE CONTROL (Edit)"));
  const mk = (role)=>{
    const R = XT_ROLE[role], row = WP.el("div", "consrow xtrow");
    const l1 = WP.el("label", "rtalab", R.lab), s1 = document.createElement("select"); s1.dataset.xt = role; l1.appendChild(s1);
    s1.addEventListener("focus", ()=>{ if (!XTR.acc) xtScan(); });
    s1.addEventListener("change", ()=>{ XT[role] = s1.value; xtSave(); if (XTR.acc) xtBind(); else xtScan(); xtUiSync(); });
    const l2 = WP.el("label", "rtalab", R.lay), s2 = document.createElement("select"); s2.dataset.xtl = role; l2.appendChild(s2);
    s2.addEventListener("change", ()=>{ XT[role === "m" ? "lm" : "le"] = +s2.value; XT[role === "m" ? "om" : "oe"] = 0; xtSave(); xtResend(); xtUiSync(); });
    const l3 = WP.el("label", "rtalab", "OFFSET"), n3 = document.createElement("input"); n3.type = "number"; n3.min = 0; n3.step = 1; n3.dataset.xto = role; l3.appendChild(n3);
    n3.addEventListener("change", ()=>{ // OFFSET scris de mana: doar fasia aleasa (fara legatura)
      const n = (xtLayer(role).items || []).length; XT[role === "m" ? "om" : "oe"] = Math.max(0, Math.min(Math.max(0, n - 1), Math.floor(+n3.value || 0)));
      xtSave(); xtResend(); xtUiSync(); });
    const st = WP.el("span", "xtst", ""); st.dataset.xts = role;
    row.append(l1, l2, l3, st); return row;
  };
  sec.appendChild(WP.el("p", "consub", "MIDI REMOTE INTERFACE(S) · CONTROLLED FADER LAYER"));
  sec.append(mk("m"), mk("e"));
  const r2 = WP.el("div", "consrow");
  const vb = WP.obtn("SHOW X-TOUCH FADER VALUE", !!XT.val, (nv)=>{ XT.val = !!nv; xtSave(); });
  const sb = WP.el("button", "wob", "SCAN"); sb.title = "caută din nou porturile MIDI"; sb.addEventListener("click", ()=>xtScan());
  r2.append(vb, sb); sec.appendChild(r2);
  const err = WP.el("p", "note xterr", ""); sec.appendChild(err);
  sec.appendChild(WP.el("p", "note", "X-Touch în modul MC (Mackie Control), pe USB. Fiecare controlează 8 fâșii din stratul ales, de la OFFSET; BANK ◂ ▸ mută cu 8, CHANNEL ◂ ▸ cu 1 (Extenderul pus imediat după MASTER, pe același strat, se mută odată cu el). Faderul MASTER e MAIN 1. V-POT = PAN (apăsat: centru), MUTE / SOLO / SELECT, ◀◀ ▶▶ ■ ▶ și roata JOG mișcă recorderul cardului, ceasul arată poziția. Merge în Chrome / Edge; browserul cere voie la MIDI."));
  XTR.ui = sec; xtUiSync(); return sec;
}
function xtUiSync(){
  const sec = XTR.ui; if (!sec) return;
  const ins = xtPorts("inputs").map((p)=>p.name);
  sec.querySelectorAll("select[data-xt]").forEach((s)=>{
    const role = s.dataset.xt, names = [...new Set([...ins, ...(XT[role] ? [XT[role]] : [])])];
    s.innerHTML = ""; s.appendChild(new Option("select...", ""));
    for (const n of names) s.appendChild(new Option(n, n));
    s.value = XT[role] || "";
  });
  sec.querySelectorAll("select[data-xtl]").forEach((s)=>{
    const role = s.dataset.xtl; s.innerHTML = "";
    (typeof layers !== "undefined" ? layers : []).forEach((L, i)=>s.appendChild(new Option((i + 1) + " · " + (L.name || "LAYER"), String(i))));
    s.value = String(role === "m" ? XT.lm : XT.le);
  });
  sec.querySelectorAll("input[data-xto]").forEach((n)=>{ n.value = role0(n.dataset.xto); });
  sec.querySelectorAll("[data-xts]").forEach((s)=>{ const t = xtState(s.dataset.xts); s.textContent = t; s.classList.toggle("bad", t === "deactivated!"); });
  const e = sec.querySelector(".xterr"); if (e) e.textContent = XTR.err;
}
const role0 = (role)=> String(+(role === "m" ? XT.om : XT.oe) || 0);
/* configurat inainte: reconecteaza la pornire (browserul tine minte voia la MIDI) */
if (XT.m || XT.e) setTimeout(()=>{ xtScan(); }, 0);
