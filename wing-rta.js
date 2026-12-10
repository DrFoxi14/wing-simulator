"use strict";
/* RTA, ca pe WING (cfg/rta):
   - RTA-ul de pe pagina EQ (in spatele curbei): eqdecay, eqdet, eqrange,
     eqgain, eqauto;
   - ecranul RTA (METERS): o sursa (rtasrc 1-76: CH1-40, AUX1-8, BUS1-16,
     MAIN1-4, MTX1-8; 0 = canalul selectat) si un punct (rtatap: IN, FILT,
     PREEQ, POSTEQ, PREFDR, POST, GATEK, DYNK, DYNXO, PRETAP, SOLO, MON.PH,
     MON.SPK, FXIN, FXOUT), in benzi de 1/3 de octava, cu rtadecay, rtadet,
     rtarange, rtagain, rtaauto. */
const RTA_DEF = {rtasrc:1, rtatap:"IN", rtadecay:"MED", rtadet:"PEAK", rtarange:30, rtagain:0, rtaauto:true,
  eqdecay:"MED", eqdet:"PEAK", eqrange:30, eqgain:0, eqauto:true};
const RTA_TAPS = ["IN", "FILT", "PREEQ", "POSTEQ", "PREFDR", "POST", "GATEK", "DYNK", "DYNXO", "PRETAP", "SOLO", "MON.PH", "MON.SPK", "FXIN", "FXOUT"];
const RTA_SMOOTH = {SLOW:0.93, MED:0.8, FAST:0.5};   // cat de repede urmareste semnalul
const RTA_FALL = {SLOW:0.25, MED:0.8, FAST:2.5};     // PEAK: cati dB coboara pe cadru
const RTA_TOP = -12; // la GAIN 0 dB, sus pe ecran = -12 dB in analizor
function parseRta(ae){
  const r = (ae && ae.cfg && ae.cfg.rta) || {}, o = Object.assign({}, RTA_DEF);
  for (const k of Object.keys(RTA_DEF)) if (r[k] != null) o[k] = typeof RTA_DEF[k] === "number" ? +r[k] : typeof RTA_DEF[k] === "boolean" ? !!r[k] : String(r[k]);
  if (![30, 60].includes(o.rtarange)) o.rtarange = 30;
  if (![30, 60].includes(o.eqrange)) o.eqrange = 30;
  return o;
}
let rtaCfg = parseRta(null);
/* sursa: 1-76 -> id; 0 = ce e selectat acum */
function rtaSrcId(n){
  n = +n || 0;
  if (n <= 0) return cur ? cur.id : "CH1";
  if (n <= 40) return "CH" + n;
  if (n <= 48) return "AUX" + (n - 40);
  if (n <= 64) return "BUS" + (n - 48);
  if (n <= 68) return "MAIN" + (n - 64);
  return "MTX" + (n - 68);
}
function rtaSrcList(){
  const L = [[0, "SEL · canalul selectat"]];
  for (let n = 1; n <= 76; n++){
    const id = rtaSrcId(n), m = /^(BUS|MAIN|MTX)(\d+)$/.exec(id);
    const o = m ? routeEntry(m[1].toLowerCase(), id) : strips.find(c=>c.id === id);
    L.push([n, id + (o && o.name ? " · " + o.name : "")]);
  }
  return L;
}
/* nodul audio din care asculta RTA-ul */
function rtaTapNode(id, tap){
  if (!nodes) return null;
  if (tap === "SOLO") return nodes.soloBus;
  if (tap === "MON.PH" || tap === "MON.SPK"){ const m = nodes.mon && nodes.mon[tap === "MON.PH" ? "1" : "2"]; return m ? m.lvl : null; }
  const rm = /^(BUS|MAIN|MTX)(\d+)$/.exec(id || "");
  if (rm){
    const n = routeNode(rm[1].toLowerCase(), id); if (!n) return null;
    return {IN:n.inG, FILT:n.inG, GATEK:n.inG, PREEQ:n.insPre.outN, POSTEQ:n.eqNodes[0], DYNK:n.eqNodes[0], PREFDR:n.procOut,
      DYNXO:n.procOut, PRETAP:n.procOut, POST:n.out, FXIN:n.insPre.inN, FXOUT:n.insPre.outN}[tap] || n.inG;
  }
  const run = chRun[id], s = run && run.chain; if (!s || !s.flt) return null;
  const c = strips.find(x=>x.id === id), order = (typeof procOrder === "function" && c ? procOrder(workFor(c)) : []).filter(k=>"GEDI".includes(k));
  const ie = order.indexOf("E"), preEq = ie > 0 ? (s.procTaps || [])[ie - 1] || s.flt : s.flt;
  const key = (proc)=>{ const l = (typeof keyLinks !== "undefined" ? keyLinks : []).find(k=>k.to === proc); return l ? l.from : null; };
  const ig = order.indexOf("G"), preGate = ig > 0 ? (s.procTaps || [])[ig - 1] || s.flt : s.flt;
  const id2 = order.indexOf("D"), preDyn = id2 > 0 ? (s.procTaps || [])[id2 - 1] || s.flt : s.flt;
  switch (tap){
    case "IN": return s.wetIn;
    case "FILT": return s.flt;
    case "PREEQ": return preEq;
    case "POSTEQ": return s.eqNode;
    case "PREFDR": return s.pre;
    case "POST": return s.panner;
    case "GATEK": return key(s.gate) || preGate;  // cheia gate-ului: KEY SOURCE sau semnalul propriu
    case "DYNK": return key(s.dyn) || preDyn;
    case "DYNXO": return s.dyn;
    case "PRETAP": return s.ptHead || s.pre;
    case "FXIN": return s.ins1 ? s.ins1.inN : s.pre;
    case "FXOUT": return s.ins1 ? s.ins1.outN : s.pre;
  }
  return s.wetIn;
}
/* detectorul: RMS = ce da analizorul; AVG = medie mai lunga; PEAK = tine varful si coboara cu DECAY */
function rtaDetect(st, db, det, decay){
  const n = db.length;
  if (!st.v || st.v.length !== n){ st.v = Float32Array.from(db); return st.v; }
  const v = st.v;
  if (det === "PEAK"){ const f = RTA_FALL[decay] || 0.8; for (let i = 0; i < n; i++) v[i] = Math.max(db[i], v[i] - f); }
  else if (det === "AVG"){ const a = decay === "FAST" ? 0.3 : decay === "SLOW" ? 0.05 : 0.12; for (let i = 0; i < n; i++) v[i] += (db[i] - v[i]) * a; }
  else v.set(db);
  return v;
}
/* AUTO: varful ecranului urmareste maximul semnalului (urca repede, coboara lent) */
function rtaAutoTop(st, mx){
  if (!Number.isFinite(mx)) return st.top ?? RTA_TOP;
  const want = Math.ceil((mx + 3) / 6) * 6;
  st.top = st.top == null ? want : (want > st.top ? want : st.top + (want - st.top) * 0.05);
  return st.top;
}
/* ---- RTA-ul de pe pagina EQ: FFT-ul analizorului, adus la RANGE / GAIN / AUTO.
   drawEqW deseneaza (db + 100) / 80 din inaltime, asa ca valorile se scaleaza aici. */
const rtaEqSt = {id:null};
let rtaEqOut = null;
function rtaEqTransform(an, db, tag){
  const c = rtaCfg, id = (cur ? cur.id : null) + "|" + (tag || "eq"); // starea (DECAY / AUTO) e pe fasie si pe pagina (EQ / FILTER / HOME)
  if (rtaEqSt.id !== id){ rtaEqSt.id = id; rtaEqSt.v = null; rtaEqSt.top = null; }
  an.smoothingTimeConstant = RTA_SMOOTH[c.eqdecay] ?? 0.8;
  const v = rtaDetect(rtaEqSt, db, c.eqdet, c.eqdecay);
  let mx = -Infinity; for (let i = 0; i < v.length; i++) if (v[i] > mx) mx = v[i];
  const top = c.eqauto ? rtaAutoTop(rtaEqSt, mx) : RTA_TOP - (+c.eqgain || 0), R = +c.eqrange || 30;
  if (!rtaEqOut || rtaEqOut.length !== v.length) rtaEqOut = new Float32Array(v.length);
  for (let i = 0; i < v.length; i++) rtaEqOut[i] = (v[i] - (top - R)) / R * 80 - 100;
  return rtaEqOut;
}
/* ---- ecranul RTA (METERS) */
const RTA_BANDS = Array.from({length:31}, (_, k)=>1000 * Math.pow(2, (k - 17) / 3)); // 1/3 oct, 19,7 Hz - 20,2 kHz
const RTA_NOM = ["20", "25", "31.5", "40", "50", "63", "80", "100", "125", "160", "200", "250", "315", "400", "500", "630", "800",
  "1k", "1.25k", "1.6k", "2k", "2.5k", "3.15k", "4k", "5k", "6.3k", "8k", "10k", "12.5k", "16k", "20k"]; // ISO 266
let rtaAn = null, rtaFrom = null, rtaBuf = null;
const rtaSt = {};
function rtaWire(){
  if (!actx || !nodes) return null;
  if (!rtaAn){ rtaAn = actx.createAnalyser(); rtaAn.fftSize = 8192; }
  const want = rtaTapNode(rtaSrcId(rtaCfg.rtasrc), rtaCfg.rtatap);
  if (want !== rtaFrom){
    if (rtaFrom){ try{ rtaFrom.disconnect(rtaAn); }catch(_){} }
    rtaFrom = want; if (want) want.connect(rtaAn);
    rtaSt.v = null;
  }
  rtaAn.smoothingTimeConstant = RTA_SMOOTH[rtaCfg.rtadecay] ?? 0.8;
  return rtaFrom ? rtaAn : null;
}
function rtaBandsDb(){
  const an = rtaWire(); if (!an) return null;
  if (!rtaBuf || rtaBuf.length !== an.frequencyBinCount) rtaBuf = new Float32Array(an.frequencyBinCount);
  an.getFloatFrequencyData(rtaBuf);
  const bin = actx.sampleRate / an.fftSize, k6 = Math.pow(2, 1 / 6), out = new Float32Array(RTA_BANDS.length);
  RTA_BANDS.forEach((fc, b)=>{
    let lo = Math.max(1, Math.floor(fc / k6 / bin)), hi = Math.min(rtaBuf.length - 1, Math.ceil(fc * k6 / bin));
    if (hi < lo) hi = lo;
    let p = 0; for (let i = lo; i <= hi; i++) p += Math.pow(10, rtaBuf[i] / 10);
    out[b] = p > 0 ? 10 * Math.log10(p) : -200;
  });
  return rtaDetect(rtaSt, out, rtaCfg.rtadet, rtaCfg.rtadecay);
}
function rtaDraw(){
  const cv = document.getElementById("rtaCanvas"); if (!cv || cv.offsetParent === null) return;
  const db = playing ? rtaBandsDb() : null;
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = "#0b0b0b"; g.fillRect(0, 0, W, H);
  const R = +rtaCfg.rtarange || 30, L = 34, B = 18, T = 8, gw = W - L - 6, gh = H - B - T;
  let mx = -Infinity; if (db) for (const v of db) mx = Math.max(mx, v);
  const top = rtaCfg.rtaauto ? rtaAutoTop(rtaSt, db ? mx : NaN) : RTA_TOP - (+rtaCfg.rtagain || 0);
  const y = (v)=> T + clamp((top - v) / R, 0, 1) * gh;
  g.font = "10px " + getComputedStyle(document.body).fontFamily; g.textAlign = "right";
  for (let d = 0; d <= R; d += 6){
    const yy = Math.round(T + d / R * gh) + 0.5;
    g.strokeStyle = d === 0 ? "#3a3a3a" : "#1f1f1f"; g.beginPath(); g.moveTo(L, yy); g.lineTo(W - 6, yy); g.stroke();
    g.fillStyle = "#777"; g.fillText(d === 0 ? "0" : "−" + d, L - 5, yy + 3);
  }
  const bw = gw / RTA_BANDS.length;
  g.textAlign = "center";
  RTA_BANDS.forEach((fc, b)=>{
    const x = L + b * bw;
    if (db){
      const v = db[b], yy = y(v);
      const grd = g.createLinearGradient(0, T, 0, T + gh);
      grd.addColorStop(0, "#e5484d"); grd.addColorStop(0.25, "#f5b83d"); grd.addColorStop(0.5, "#3fb96b"); grd.addColorStop(1, "#1f6f43");
      g.fillStyle = grd; g.fillRect(x + 1, yy, bw - 2, T + gh - yy);
    }
    if (b % 3 === 2){ g.fillStyle = "#888"; g.fillText(RTA_NOM[b], x + bw / 2, H - 5); } // octavele: 31,5 63 125 ... 16k
  });
  const lab = document.getElementById("rtaInfo");
  if (lab) lab.textContent = rtaSrcId(rtaCfg.rtasrc) + " · " + rtaCfg.rtatap + " · " + rtaCfg.rtadet + " · " + rtaCfg.rtadecay + " · RANGE " + R + " dB"
    + (rtaCfg.rtaauto ? " · AUTO" : " · GAIN " + (+rtaCfg.rtagain > 0 ? "+" : "") + rtaCfg.rtagain + " dB") + (playing ? "" : " · pornește audio-ul (▶)");
}
function rtaTick(){ rtaDraw(); }
/* setarile (pe METERS -> RTA si sub pagina EQ) */
function rtaControls(box, pre){
  box.innerHTML = "";
  const c = rtaCfg, k = (x)=>pre + x;
  const sel = (label, opts, val, fn)=>{
    const l = WP.el("label", "rtalab", label), s = document.createElement("select");
    for (const [v, t] of opts){ const o = document.createElement("option"); o.value = v; o.textContent = t; s.appendChild(o); }
    s.value = String(val); s.addEventListener("change", ()=>fn(s.value)); l.appendChild(s); return l;
  };
  if (pre === "rta"){
    box.appendChild(sel("SOURCE", rtaSrcList(), c.rtasrc, (v)=>{ c.rtasrc = +v; rtaSt.top = null; rtaDraw(); }));
    box.appendChild(sel("TAP", RTA_TAPS.map(t=>[t, t]), c.rtatap, (v)=>{ c.rtatap = v; rtaSt.top = null; rtaDraw(); }));
  }
  box.appendChild(WP.wseg("DECAY", ["SLOW", "MED", "FAST"], c[k("decay")], (v)=>{ c[k("decay")] = v; }));
  box.appendChild(WP.wseg("DETECTOR", ["PEAK", "RMS", "AVG"], c[k("det")], (v)=>{ c[k("det")] = v; }));
  box.appendChild(WP.wseg("RANGE", ["30", "60"], String(c[k("range")]), (v)=>{ c[k("range")] = +v; }, ["30 dB", "60 dB"]));
  const gl = WP.el("label", "rtalab rtagain"), gi = document.createElement("input"), gb = WP.el("b", "", "");
  gi.type = "range"; gi.min = -5; gi.max = 50; gi.step = 1; gi.value = c[k("gain")];
  const sg = ()=>{ gb.textContent = (+gi.value > 0 ? "+" : "") + gi.value + " dB"; gi.disabled = !!c[k("auto")]; };
  gi.addEventListener("input", ()=>{ c[k("gain")] = +gi.value; sg(); });
  gl.append("GAIN", gi, gb); sg(); box.appendChild(gl);
  box.appendChild(WP.obtn("AUTO", !!c[k("auto")], (v)=>{ c[k("auto")] = !!v; (pre === "rta" ? rtaSt : rtaEqSt).top = null; sg(); }));
  if (pre === "eq"){ // RTA VIEW pe pagina EQ (ce_data/cfg/rta), ca pe WING
    box.appendChild(WP.wseg("RTA TAP", ["PRE", "POST"], rtav.cheqtap, (v)=>{ rtav.cheqtap = v; rtaEqSt.v = null; rtaEqSt.top = null; }));
    box.appendChild(sel("SIZE/MODE", RTAV_MODES.map(m=>[m, m === "Off" ? "OFF" : m]), rtav.eqdisp, (v)=>{ rtav.eqdisp = v; })); // ca in EQ/RTA SETTINGS din WING Edit
    box.appendChild(sel("COLOR", RTAV_COLS.map(m=>[m, rtavColName(m)]), rtav.eqcol, (v)=>{ rtav.eqcol = v; }));
  }
}
/* RTA VIEW (ce_data/cfg/rta): pe pagina EQ TAP (cheqtap PRE = inainte de EQ,
   POST = dupa), MODE (eqdisp: OFF; 1/4, 1/3, 1/2 = benzi de 1/3 oct in partea
   de jos, cat atata din inaltime; OVL/3 = benzi peste tot graficul; OVL =
   curba continua) si COLOR (eqcol: rosu / chihlimbar / albastru 25-75 %). */
const RTAV_MODES = ["Off", "1/4", "1/3", "1/2", "OVL/3", "OVL"];
const RTAV_COLS = ["RD25", "RD50", "RD75", "AM25", "AM50", "AM75", "BL25", "BL50", "BL75"];
function parseRtav(raw){
  const r = ((((raw && raw.ce_data) || {}).cfg) || {}).rta || {}, one = (v, ok, d)=> ok.includes(String(v)) ? String(v) : d;
  return {eqdisp:one(r.eqdisp, RTAV_MODES, "OVL"), eqcol:one(r.eqcol, RTAV_COLS, "BL75"), cheqtap:one(r.cheqtap, ["PRE", "POST"], "PRE"),
    homedisp:one(r.homedisp, ["OFF", "1/3", "FULL"], "1/3"), homecol:one(r.homecol, RTAV_COLS, "BL50"), hometap:one(r.hometap, ["IN", "EQ", "POST"], "IN"),
    chflttap:one(r.chflttap, ["PRE", "POST"], "PRE")};
}
let rtav = parseRtav(null);
function rtavColor(code){
  const rgb = {RD:"229,72,77", AM:"245,166,35", BL:"63,150,255"}[String(code).slice(0, 2)] || "120,120,120";
  return "rgba(" + rgb + "," + ((+String(code).slice(2) || 50) / 100) + ")";
}
function rtavView(){
  const m = rtav.eqdisp; if (m === "Off") return null;
  return {col:rtavColor(rtav.eqcol), h:m === "1/4" ? 0.25 : m === "1/3" ? 1 / 3 : m === "1/2" ? 0.5 : 1, bands:m !== "OVL", mode:m};
}
const rtavColName = (m)=> m.replace("RD", "RED ").replace("AM", "AMBER ").replace("BL", "BLUE ") + "%";
/* RTA pe pagina FILTER (chflttap: PRE = inainte de filtru, POST = dupa) si pe HOME
   (homedisp OFF / 1/3 / FULL pe mini-graficul EQ din OVERVIEW, homecol, hometap
   IN / EQ / POST), ca pe WING. Analizoarele se fac doar cand pagina chiar le cere. */
function rtaLazyAn(holder, key, from){
  if (!holder || !from || !actx) return null;
  if (!holder[key]){
    const a = actx.createAnalyser(); a.fftSize = 4096; a.smoothingTimeConstant = 0.75;
    from.connect(a); holder[key] = a; if (Array.isArray(holder.all)) holder.all.push(a);
  }
  return holder[key];
}
let rtavBuf = null;
function rtavRead(an, tag, view){
  if (!rtavBuf || rtavBuf.length !== an.frequencyBinCount) rtavBuf = new Float32Array(an.frequencyBinCount);
  an.getFloatFrequencyData(rtavBuf);
  return {db:rtaEqTransform(an, rtavBuf, tag), binHz:actx.sampleRate / an.fftSize, view};
}
function fltFft(){
  if (!playing || !cur || isRoute(cur)) return null;
  const ch = chRun[cur.id] && chRun[cur.id].chain; if (!ch) return null;
  const view = rtavView(); if (!view) return {db:null, binHz:1};
  const an = rtav.chflttap === "POST" ? rtaLazyAn(ch, "rtaFlt", ch.flt) : rtaLazyAn(ch, "rtaIn", ch.wetIn);
  return an ? rtavRead(an, "flt" + rtav.chflttap, view) : null;
}
function homeRtaFft(){
  if (!playing || !cur || rtav.homedisp === "OFF") return null;
  const view = {col:rtavColor(rtav.homecol), h:rtav.homedisp === "1/3" ? 1 / 3 : 1, bands:true, mode:rtav.homedisp}, t = rtav.hometap;
  let an = null;
  if (isRoute(cur)){
    const rn = routeNode(cur.kind, cur.id); if (!rn) return null;
    an = t === "EQ" ? rn.eqAn : t === "POST" ? rtaLazyAn(rn, "rtaPost", rn.fader) : (rn.eqAnPre || rn.eqAn);
  } else {
    const ch = chRun[cur.id] && chRun[cur.id].chain; if (!ch) return null;
    an = t === "EQ" ? ch.eqAn : t === "POST" ? rtaLazyAn(ch, "rtaPost", ch.fader) : rtaLazyAn(ch, "rtaIn", ch.wetIn);
  }
  return an ? rtavRead(an, "home" + t, view) : null;
}
function homeRtaTick(){
  const cv = document.querySelector('#chFlow .blk[data-k="E"] canvas'); if (!cv || !cur) return;
  const f = homeRtaFft(); if (!f) return;
  const W = wingOf(cur); WP.drawEqW(cv, {flt:{}, eq:W.eq}, {mini:true, on:WM.eqActive(W.eq), fft:f});
}
function homeRtaControls(box){
  box.innerHTML = "";
  const l = WP.el("label", "rtalab", "RTA COLOR"), s = document.createElement("select");
  for (const m of RTAV_COLS){ const o = document.createElement("option"); o.value = m; o.textContent = rtavColName(m); s.appendChild(o); }
  s.value = rtav.homecol; s.addEventListener("change", ()=>{ rtav.homecol = s.value; }); l.appendChild(s);
  box.append(WP.wseg("RTA DISPLAY", ["OFF", "1/3", "FULL"], rtav.homedisp, (v)=>{ rtav.homedisp = v; if (v === "OFF" && typeof refreshFlow === "function") refreshFlow(); }),
    l, WP.wseg("RTA TAP", ["IN", "EQ", "POST"], rtav.hometap, (v)=>{ rtav.hometap = v; }));
}
function rtaBuild(){
  const a = document.getElementById("rtaCtl"); if (a) rtaControls(a, "rta");
  const b = document.getElementById("eqRtaCtl"); if (b) rtaControls(b, "eq");
  const h = document.getElementById("homeRtaCtl"); if (h) homeRtaControls(h);
  rtaDraw();
}
function rtaSceneLoad(ae){ rtaCfg = parseRta(ae); rtaSt.v = null; rtaSt.top = null; rtaEqSt.v = null; rtaEqSt.top = null; rtaBuild(); }
