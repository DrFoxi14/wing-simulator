"use strict";
/* SCOPE (cfg/mtr/scopesrc, scopetap), ca pe WING: osciloscopul de pe METERS.
   Sursa: 0 = canalul selectat, 1-76 = CH1-40, AUX1-8, BUS1-16, MAIN1-4,
   MTX1-8 (aceeasi numerotare ca RTA-ul); punctul: IN, POST, FILT, PREEQ,
   POSTEQ, PREFDR, GATEK, DYNK, DYNXO, PRETAP, SOLO, MON.PH, MON.SPK.
   Stanga verde, dreapta albastra (pe sursele stereo); TRIG = declansare pe
   trecerea prin zero, ca imaginea sa stea pe loc; HOLD ingheata ecranul. */
const SCOPE_TAPS = ["IN", "POST", "FILT", "PREEQ", "POSTEQ", "PREFDR", "GATEK", "DYNK", "DYNXO", "PRETAP", "SOLO", "MON.PH", "MON.SPK"];
const SCOPE_TIMES = ["5", "10", "20", "50", "100"];
function parseScope(ae){
  const m = (ae && ae.cfg && ae.cfg.mtr) || {}, n = Math.round(+m.scopesrc);
  return {scopesrc:Number.isFinite(n) ? Math.min(Math.max(n, 0), 76) : 0, scopetap:SCOPE_TAPS.includes(String(m.scopetap)) ? String(m.scopetap) : "IN"};
}
let scopeCfg = parseScope(null);
const scopeView = {ms:20, trig:true, hold:false};
let scopeSp = null, scopeAn = null, scopeFrom = null, scopeBuf = [null, null], scopeS0 = 0;
function scopeWire(){
  if (!actx || !nodes) return null;
  if (!scopeSp){
    scopeSp = actx.createChannelSplitter(2);
    scopeAn = [0, 1].map((i)=>{ const a = actx.createAnalyser(); a.fftSize = 8192; scopeSp.connect(a, i); return a; });
  }
  const want = rtaTapNode(rtaSrcId(scopeCfg.scopesrc), scopeCfg.scopetap);
  if (want !== scopeFrom){
    if (scopeFrom){ try{ scopeFrom.disconnect(scopeSp); }catch(_){} }
    scopeFrom = want; if (want) want.connect(scopeSp);
  }
  return scopeFrom ? scopeAn : null;
}
function scopeGrab(){
  const an = scopeWire(); if (!an) return false;
  for (let i = 0; i < 2; i++){
    if (!scopeBuf[i] || scopeBuf[i].length !== an[i].fftSize) scopeBuf[i] = new Float32Array(an[i].fftSize);
    an[i].getFloatTimeDomainData(scopeBuf[i]);
  }
  return true;
}
/* de unde incepe fereastra: ultima trecere prin zero (in sus) care lasa loc pentru toata fereastra */
function scopeStart(b, n){
  const N = b.length; let s0 = N - n;
  if (scopeView.trig) for (let i = N - n - 1; i > 1; i--) if (b[i - 1] < 0 && b[i] >= 0){ s0 = i; break; }
  return Math.max(0, s0);
}
function scopeDraw(){
  const cv = document.getElementById("scopeCanvas"); if (!cv || cv.offsetParent === null) return;
  if (playing && !scopeView.hold) scopeGrab();
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = "#0b0b0b"; g.fillRect(0, 0, W, H);
  const L = 34, T = 8, B = 18, gw = W - L - 6, gh = H - T - B, mid = T + gh / 2;
  g.font = "10px " + getComputedStyle(document.body).fontFamily; g.textAlign = "right";
  for (const [v, t] of [[1, "0"], [0.5, "−6"], [0, ""], [-0.5, "−6"], [-1, "0"]]){
    const y = Math.round(mid - v * gh / 2) + 0.5; g.strokeStyle = v === 0 ? "#3a3a3a" : "#1f1f1f";
    g.beginPath(); g.moveTo(L, y); g.lineTo(W - 6, y); g.stroke(); if (t){ g.fillStyle = "#777"; g.fillText(t, L - 5, y + 3); }
  }
  g.textAlign = "center";
  for (let k = 0; k <= 10; k++){
    const x = Math.round(L + k / 10 * gw) + 0.5; g.strokeStyle = k === 5 ? "#2a2a2a" : "#181818";
    g.beginPath(); g.moveTo(x, T); g.lineTo(x, T + gh); g.stroke();
    if (k % 5 === 0){ g.fillStyle = "#888"; g.fillText((scopeView.ms * k / 10) + " ms", Math.min(Math.max(x, L + 14), W - 24), H - 5); }
  }
  let pk = 0;
  const b = scopeBuf, rate = actx ? actx.sampleRate : 48000, n = Math.max(8, Math.round(scopeView.ms * rate / 1000));
  if (b[0] && b[0].length > n){
    const s0 = scopeStart(b[0], n); scopeS0 = s0;
    const hasR = b[1] && b[1].some((v)=>Math.abs(v) > 1e-6);
    [[1, "#4a86e8"], [0, "#3fb96b"]].forEach(([c, col])=>{
      if (c === 1 && !hasR) return;
      const a = b[c]; g.strokeStyle = col; g.lineWidth = 1.4; g.beginPath();
      for (let i = 0; i < n; i++){
        const v = a[s0 + i] || 0, x = L + i / (n - 1) * gw, y = mid - Math.max(-1.05, Math.min(1.05, v)) * gh / 2;
        if (Math.abs(v) > pk) pk = Math.abs(v); if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
    });
    g.lineWidth = 1;
  }
  const lab = document.getElementById("scopeInfo");
  if (lab) lab.textContent = rtaSrcId(scopeCfg.scopesrc) + " · " + scopeCfg.scopetap + " · " + scopeView.ms + " ms" + (scopeView.trig ? " · TRIG" : "")
    + (scopeView.hold ? " · HOLD" : "") + (pk > 0 ? " · vârf " + (20 * Math.log10(pk)).toFixed(1) + " dBFS" : "") + (playing ? "" : " · pornește audio-ul (▶)");
}
function scopeTick(){ scopeDraw(); }
function scopeBuild(){
  const box = document.getElementById("scopeCtl"); if (!box) return;
  box.innerHTML = "";
  const sel = (label, opts, val, fn)=>{
    const l = WP.el("label", "rtalab", label), s = document.createElement("select");
    for (const [v, t] of opts){ const o = document.createElement("option"); o.value = v; o.textContent = t; s.appendChild(o); }
    s.value = String(val); s.addEventListener("change", ()=>fn(s.value)); l.appendChild(s); return l;
  };
  box.appendChild(sel("SOURCE", rtaSrcList(), scopeCfg.scopesrc, (v)=>{ scopeCfg.scopesrc = +v; scopeDraw(); }));
  box.appendChild(sel("TAP", SCOPE_TAPS.map(t=>[t, t]), scopeCfg.scopetap, (v)=>{ scopeCfg.scopetap = v; scopeDraw(); }));
  box.appendChild(WP.wseg("TIME", SCOPE_TIMES, String(scopeView.ms), (v)=>{ scopeView.ms = +v; scopeDraw(); }, SCOPE_TIMES.map(t=>t + " ms")));
  box.appendChild(WP.obtn("TRIG", scopeView.trig, (v)=>{ scopeView.trig = !!v; }));
  box.appendChild(WP.obtn("HOLD", scopeView.hold, (v)=>{ scopeView.hold = !!v; scopeDraw(); }));
  scopeDraw();
}
/* MAIN LINK (cfg/mainlink: OFF, 2, 2-3, 2-4): MAIN 2 (3, 4) merg cu MAIN 1 —
   faderul (relativ: diferenta dintre ele ramane) si MUTE-ul, in ambele sensuri */
const MAINLINK_OPTS = ["OFF", "2", "2-3", "2-4"];
function parseMainLink(ae){ const v = String((ae && ae.cfg && ae.cfg.mainlink) || "OFF"); return MAINLINK_OPTS.includes(v) ? v : "OFF"; }
let mainLink = parseMainLink(null), mlBusy = false;
const mainLinkGroup = ()=> ({"2":["MAIN1", "MAIN2"], "2-3":["MAIN1", "MAIN2", "MAIN3"], "2-4":["MAIN1", "MAIN2", "MAIN3", "MAIN4"]})[mainLink] || null;
function mainLinkFollow(r, what, old){
  if (mlBusy || !r || r.kind !== "main") return;
  const grp = mainLinkGroup(); if (!grp || !grp.includes(r.id)) return;
  mlBusy = true;
  try {
    for (const id of grp){
      if (id === r.id) continue;
      const o = routeEntry("main", id); if (!o) continue;
      if (what === "mute"){ if (!!o.muted !== !!r.muted) setRouteMute("main", o, !!r.muted); continue; }
      let t;
      if (r.fader_db === "-inf") t = "-inf";
      else { const base = o.fader_db === "-inf" ? -60 : +o.fader_db; t = Math.min(10, base + (fdrNum(r.fader_db) - (old ?? fdrNum(r.fader_db)))); if (t <= -60) t = "-inf"; else t = +t.toFixed(2); }
      o.fader_db = t; applyRoute("main", o); syncRouteFaderUI("main", o);
    }
  } finally { mlBusy = false; }
}
function mainLinkUI(){
  const row = WP.el("div", "mlrow");
  row.appendChild(WP.wseg("MAIN LINK", MAINLINK_OPTS, mainLink, (v)=>{ mainLink = v; }, ["OFF", "MAIN 1+2", "MAIN 1–3", "MAIN 1–4"]));
  row.appendChild(WP.el("small", "", "Mainurile legate merg cu MAIN 1: faderul (relativ) și MUTE-ul."));
  return row;
}
