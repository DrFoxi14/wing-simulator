/* worklet.js — procesoarele audio ale Wing Simulator (AudioWorklet).
   Incarcat cu audioWorklet.addModule("worklet.js").
   Pagina il incarca si ca <script> obisnuit (cu sampleRate = 48000), ca sa
   deseneze curbele de transfer cu exact aceleasi formule ca sunetul; acolo
   clasele de mai jos nu se inregistreaza. */
const AWP_BASE = (typeof AudioWorkletProcessor !== "undefined") ? AudioWorkletProcessor : class {};
const REGISTER = (typeof registerProcessor === "function") ? registerProcessor : ()=>{};
/*

   1. wing-dynamics: gate / LA-2A / COMP / 1176. Port din wing_lab.py.
      Modele comportamentale, NU DSP-ul exact Behringer.
   2. wing-player: canta pistele inregistrarii de pe card (WING-LIVE). Pagina
      ii trimite bucati de audio (cate o pista pe fiecare iesire) citite de pe
      disc pe masura ce canta, asa ca o repetitie de o ora nu trebuie tinuta
      toata in memorie. */

class WingDynamics extends AWP_BASE {
  constructor(){
    super();
    this.mode = "off";
    this.p = {thr:-45, ratio:2, range:12, att:2, rel:250, peak:50};
    this.env = []; this.ms = []; this.gain_db = []; // cate o stare pe canal (mono sau stereo)
    this.port.onmessage = (e)=>{ const d = e.data || {};
      if (d.mode) this.mode = d.mode;
      Object.assign(this.p, d.params || {}); };
  }
  coef(ms){ return Math.exp(-1000.0 / (Math.max(ms, 0.01) * sampleRate)); }
  db(v){ return v > 1e-9 ? 20*Math.log10(v) : -120; }
  softKneeGR(lvl, thr, ratio, knee){
    const over = lvl - thr;
    if (over <= -knee/2) return 0;
    if (over >= knee/2) return over * (1 - 1/ratio);
    return (1 - 1/ratio) * Math.pow(over + knee/2, 2) / (2*knee);
  }
  process(inputs, outputs){
    const inp = inputs[0], out = outputs[0];
    if (!inp || !inp.length) return true;
    const p = this.p, mode = this.mode;
    if (mode === "off"){
      let hadGr = false;
      for (let ch = 0; ch < inp.length; ch++){
        const x = inp[ch], y = out[ch]; if (!y) continue;
        for (let i=0;i<x.length;i++) y[i]=x[i];
        if (this.gain_db[ch]) hadGr = true;
        this.gain_db[ch] = 0;
      }
      if (hadGr) this.port.postMessage({gr:0});
      return true;
    }
    // detector: gate si LA au anvelopa lor; COMP = RMS (ca "det: RMS" din scena),
    // 1176 = peak instantaneu. La COMP/1176 attack/release-ul se aplica pe gain.
    const ca = this.coef(mode==="la" ? 10 : 1);
    const cr = this.coef(mode==="la" ? 60 : 10);
    const cms = this.coef(5);
    for (let ch = 0; ch < inp.length; ch++){
      const x = inp[ch], y = out[ch]; if (!y) continue;
      if (this.env[ch] === undefined){ this.env[ch] = 0; this.ms[ch] = 0; this.gain_db[ch] = 0; }
      for (let i=0;i<x.length;i++){
        const s = x[i], a = Math.abs(s);
        let lvl;
        if (mode === "gate" || mode === "la"){
          const c = a > this.env[ch] ? ca : cr;
          this.env[ch] += (1-c)*(a-this.env[ch]);
          lvl = this.db(this.env[ch]);
        } else if (mode === "comp"){
          this.ms[ch] += (1-cms)*(s*s - this.ms[ch]);
          lvl = this.ms[ch] > 1e-18 ? 10*Math.log10(2*this.ms[ch]) : -120; // 2*ms: sinus cu varf 0 dBFS = 0 dB
        } else {
          lvl = this.db(a);
        }
        let target = 0;
        if (mode === "gate"){
          if (lvl < p.thr) target = Math.max((lvl-p.thr)*(p.ratio-1), -p.range);
        } else if (mode === "la"){
          const thr = -40*(p.peak/100);
          target = -this.softKneeGR(lvl, thr, 3, 10);
        } else { /* comp / fet */
          const knee = mode==="comp" ? (p.knee ?? 3) : 0.5;
          target = -this.softKneeGR(lvl, p.thr, p.ratio, knee);
        }
        if (mode === "la"){
          if (target < this.gain_db[ch]){
            const cc = this.coef(10);
            this.gain_db[ch] += (1-cc)*(target-this.gain_db[ch]);
          } else {
            const relMs = 60 + 400*Math.min(Math.abs(this.gain_db[ch])/12, 1);
            const cc = this.coef(relMs);
            this.gain_db[ch] += (1-cc)*(target-this.gain_db[ch]);
          }
        } else {
          // gate: deschiderea = attack, inchiderea = release.
          // COMP/1176: mai multa reducere = attack, revenirea = release.
          const attacking = (mode === "gate") ? (target > this.gain_db[ch]) : (target < this.gain_db[ch]);
          const cc = this.coef(attacking ? p.att : p.rel);
          this.gain_db[ch] += (1-cc)*(target-this.gain_db[ch]);
        }
        y[i] = s * Math.pow(10, this.gain_db[ch]/20);
      }
    }
    this._n = (this._n||0)+1;
    if (this._n % 12 === 0) this.port.postMessage({gr:this.gain_db[0] || 0});
    return true;
  }
}
REGISTER("wing-dynamics", WingDynamics);

/* ---------------- wing-player: pistele de pe card ------------------------
   Mesaje primite:
     {type:"chunk", gen, start, frames, data:[Float32Array|null per iesire]}
     {type:"play"} / {type:"pause"}
     {type:"seek", gen, frame}  — goleste coada, pozitia sare la frame
   Trimite inapoi, de ~60 de ori pe secunda:
     {type:"pos", frame, buffered, playing, underruns, gen}
   Daca nu are inca audio pentru pozitia curenta (disc lent), tace si NU
   avanseaza — pistele raman sincron intre ele. */
class WingPlayer extends AWP_BASE {
  constructor(){
    super();
    this.q = []; this.playing = false; this.frame = 0; this.gen = 0;
    this.underruns = 0; this.n = 0;
    this.port.onmessage = (e)=>{
      const d = e.data || {};
      if (d.type === "chunk"){
        if (d.gen === this.gen) this.q.push(d);
      } else if (d.type === "play"){ this.playing = true; }
      else if (d.type === "pause"){ this.playing = false; }
      else if (d.type === "seek"){ this.gen = d.gen; this.q = []; this.frame = d.frame; }
      this.report();
    };
  }
  buffered(){
    let b = 0;
    for (const c of this.q) b += c.start + c.frames - Math.max(c.start, this.frame);
    return b;
  }
  report(){
    this.port.postMessage({type:"pos", frame:this.frame, buffered:this.buffered(),
      playing:this.playing, underruns:this.underruns, gen:this.gen});
  }
  process(inputs, outputs){
    const len = outputs.length ? outputs[0][0].length : 128;
    for (const o of outputs) o[0].fill(0);
    if (this.playing){
      // arunca bucatile deja cantate
      while (this.q.length && this.q[0].start + this.q[0].frames <= this.frame) this.q.shift();
      let written = 0;
      while (written < len && this.q.length){
        const c = this.q[0];
        if (c.start > this.frame) break; // gaura in coada: asteapta
        const off = this.frame - c.start;
        const n = Math.min(len - written, c.frames - off);
        for (let k=0;k<outputs.length;k++){
          const src = c.data[k];
          if (src) outputs[k][0].set(src.subarray(off, off+n), written);
        }
        written += n; this.frame += n;
        if (off + n >= c.frames) this.q.shift();
      }
      if (written < len) this.underruns++;
    }
    if (++this.n % 6 === 0) this.report();
    return true;
  }
}
REGISTER("wing-player", WingPlayer);

/* ======================= wing-proc: sloturile GATE si DYNAMICS =============
   Un procesor pentru un slot al canalului. Modelele si parametrii (nume,
   domenii, unitati) sunt cei din "WING Remote Protocols" 3.0.6
   (P.-G. Maillot), adica exact ce scrie in .snap. Felul in care lucreaza
   fiecare model (attack, release, knee, detector, culoare) e o aproximare
   dupa aparatul original — NU DSP-ul Behringer.
   Mesaj primit: {on, mdl, p:{parametrii din .snap}, sc:{type,f,q}, xo:{type,f,depth}}
   Trimite ~45x/s: {gr, inp, out} in dB, pentru metre. */
const DB_K = 20 / Math.LN10, LN_K = Math.LN10 / 20;
const dbOf = (x)=> x > 1e-10 ? DB_K * Math.log(x) : -200;
const linOf = (d)=> Math.exp(d * LN_K);
const DBU_REF = 18; // 0 dBFS = +18 dBu (presupunere: pragurile in dBu ale dbx/PSE)
const numv = (v, d)=>{ const n = parseFloat(v); return isFinite(n) ? n : d; };

class BQ {
  constructor(){ this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.z1 = 0; this.z2 = 0; }
  set(type, f, q, g){
    const fs = sampleRate;
    f = Math.min(Math.max(f || 1000, 10), fs * 0.45); q = Math.max(q || Math.SQRT1_2, 0.05); g = g || 0;
    if (type === "gain"){ this.b0 = Math.pow(10, g / 20); this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; return this; }
    if (type === "lp1" || type === "hp1" || type === "ap1"){
      const K = Math.tan(Math.PI * f / fs), n = 1 / (1 + K);
      if (type === "lp1"){ this.b0 = K * n; this.b1 = K * n; }
      else if (type === "hp1"){ this.b0 = n; this.b1 = -n; }
      else { this.b0 = (K - 1) * n; this.b1 = 1; }
      this.b2 = 0; this.a1 = (K - 1) * n; this.a2 = 0; return this;
    }
    const w = 2 * Math.PI * f / fs, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q), A = Math.pow(10, g / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === "lp"){ b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (type === "hp"){ b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (type === "bp"){ b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (type === "ap"){ b0 = 1 - a; b1 = -2 * c; b2 = 1 + a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (type === "ls" || type === "hs"){
      const rt = 2 * Math.sqrt(A) * a, sg = type === "ls" ? 1 : -1;
      b0 = A * ((A + 1) - sg * (A - 1) * c + rt); b1 = sg * 2 * A * ((A - 1) - sg * (A + 1) * c);
      b2 = A * ((A + 1) - sg * (A - 1) * c - rt); a0 = (A + 1) + sg * (A - 1) * c + rt;
      a1 = -sg * 2 * ((A - 1) + sg * (A + 1) * c); a2 = (A + 1) + sg * (A - 1) * c - rt;
    } else { b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * c; a2 = 1 - a / A; } // peak
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; return this;
  }
  run(x){ const y = this.b0 * x + this.z1; this.z1 = this.b1 * x - this.a1 * y + this.z2; this.z2 = this.b2 * x - this.a2 * y; return y; }
}
const coefMs = (ms)=> Math.exp(-1000 / (Math.max(ms, 0.005) * sampleRate));
const GPK = Math.exp(-1 / (0.005 * sampleRate));

/* raportul: "1:3" (gate/expander), "4:1" (No-Stressor), "ALL", "NUKE", 999 = inf */
function ratioOf(v, d){
  if (v === "gate") return Infinity;
  if (v === "ALL") return 20;
  if (v === "NUKE") return 1000;
  if (typeof v === "string" && v.includes(":")){
    const [a, b] = v.split(":").map(parseFloat);
    return a === 1 ? b : a;
  }
  const r = numv(v, d);
  return r >= 999 ? Infinity : r;
}
const pick = (v, list, d)=> list.includes(v) ? v : d;

/* fiecare model -> una sau doua trepte ("stages") cu detector + calculator de
   castig + timpi; plus intrari comune: pre (dB, inainte), post (dB, dupa),
   mix (0..1) si makeup (dB). */
function prepModel(mdl, p){
  const S = (o)=> Object.assign({kind:"comp", det:"rms", rms:10, thr:-20, ratio:2, knee:0,
    att:10, rel:100, hold:0, relMode:"log", range:80, grMax:80, scGain:0}, o);
  const mix = numv(p.mix, 100) / 100, makeup = numv(p.gain, 0);
  const out = {stages:[], pre:0, post:0, mix, makeup, color:"none", kind:"dyn"};
  const fetAtt = (a)=> 0.8 * Math.pow(0.02 / 0.8, (numv(a, 4) - 1) / 6);  // 1 = 800 us (lent) ... 7 = 20 us
  const fetRel = (r)=> 1100 * Math.pow(50 / 1100, (numv(r, 4) - 1) / 6); // 1 = 1100 ms (lent) ... 7 = 50 ms
  const la = (q)=> S({det:"opto", thr:-40 * numv(q.peak, 50) / 100,
    ratio:String(q.mode).toUpperCase() === "LIM" ? 20 : 3, knee:10, att:10, relMode:"opto"});
  const pse = (q)=> S({kind:"exp", det:q.peak ? "peak" : "rms", thr:numv(q.thr, -10) - DBU_REF, ratio:2,
    range:numv(q.depth, 10), att:q.fast ? 1 : 10, rel:q.fast ? 80 : 400});
  switch (mdl){
    /* ----- slotul GATE ----- */
    case "GATE": out.kind = "gate"; out.stages.push(S({kind:"gate", det:"gpk", thr:numv(p.thr, -40),
      range:numv(p.range, 40), att:numv(p.att, 10), hold:numv(p.hld ?? p.hold, 10), rel:numv(p.rel, 200),
      acc:numv(p.acc, 0) * 0.12, ratio:ratioOf(p.ratio ?? "gate", Infinity), hyst:3})); break;
    case "DUCK": out.kind = "gate"; out.stages.push(S({kind:"duck", det:"gpk", thr:numv(p.thr, -30),
      range:numv(p.range, 20), att:numv(p.att, 10), hold:numv(p.hld ?? p.hold, 10), rel:numv(p.rel, 300)})); break;
    case "9000G": out.kind = "gate"; out.stages.push(S({kind:"gate", det:"gpk", thr:numv(p.thr, -30),
      range:numv(p.range, 20), att:p.fast ? 0.1 : 1.5, hold:numv(p.hld, 10), rel:numv(p.rel, 500),
      ratio:p.mode === "EXP" ? 2 : Infinity, hyst:2 - numv(p.thr, -30) / 8})); break;
    case "E88": out.kind = "gate"; out.stages.push(S({kind:"gate", det:"gpk", thr:numv(p.thr, -30) - (p.m40 ? 40 : 0),
      range:numv(p.range, 40), att:p.fast ? 0.05 : 1, hold:0, rel:numv(p.rel, 500), ratio:Infinity,
      hyst:Math.max(numv(p.hyst, 3), 0.5)})); break;
    case "D241": if (p.lim === undefined && p.ratio === undefined){ // gate-ul Draw More 241
      out.kind = "gate"; out.stages.push(S({kind:"gate", det:"gpk", thr:numv(p.thr, -40), range:80,
        att:0.05, hold:10, rel:p.slow ? 1000 : 150, ratio:Infinity, hyst:2})); break; }
      out.stages.push(S({thr:numv(p.thr, -20), ratio:ratioOf(p.ratio, 3), att:numv(p.att, 10), rel:numv(p.rel, 300),
        relMode:p.auto ? "prog" : "log"}));
      out.stages.push(S({det:"peak", thr:numv(p.lim, 0), ratio:Infinity, att:0.05, rel:numv(p.lrel, 200)})); break;
    case "DS902": out.kind = "deess"; out.f = numv(p.f, 5000); out.range = numv(p.range, 6);
      out.hfOnly = p.mode === "HF"; break;
    case "DEQ": out.kind = "deq"; Object.assign(out, {thr:numv(p.thr, -20), ratio:ratioOf(p.ratio, 2),
      att:numv(p.att, 20), rel:numv(p.rel, 200), filt:p.filt || "BP", g:numv(p.g, 0), f:numv(p.f, 1000),
      q:numv(p.q, 2), low:p.mode === "low"}); break;
    case "WARM": out.kind = "warm"; Object.assign(out, {drv:numv(p.drv, 30), hrm:numv(p.hrm, 0), col:numv(p.col, 0)});
      out.post = numv(p.trim, 0); break;
    case "WAVE": out.kind = "wave"; Object.assign(out, {watt:numv(p.att, 0), wsus:numv(p.sust, 0)});
      out.post = numv(p.g, 0); break;
    case "RIDE": out.kind = "ride"; Object.assign(out, {thr:numv(p.thr, -40), tgt:numv(p.tgt, -18),
      spd:numv(p.spd, 10), hold:numv(p.hld, 1) * 1000, range:numv(p.range, 6)}); break;
    case "PSE": out.stages.push(pse(p)); break;
    case "CMB": // PSE, apoi LA; partea LA are cpeak / cmode in .snap
      out.stages.push(pse(Object.assign({}, p, {peak:p.peak === true || p.peak === 1})));
      out.stages.push(la({peak:p.cpeak ?? 50, mode:p.cmode ?? "COMP"})); out.post = (numv(p.ingain, 50) - 50) * 0.4;
      out.color = "tube"; break;
    /* ----- slotul DYNAMICS ----- */
    case "COMP": case "EXP": out.stages.push(S({kind:mdl === "EXP" ? "exp" : "comp", det:p.det === "PEAK" ? "peak" : "rms",
      thr:numv(p.thr, -10), ratio:ratioOf(p.ratio, 3), knee:numv(p.knee, 0) * 4, att:numv(p.att, 10),
      hold:numv(p.hld, 0), rel:numv(p.rel, 100), relMode:p.auto ? "prog" : (p.env === "LIN" ? "lin" : "log"), range:80})); break;
    case "B160": out.stages.push(S({rms:5, thr:20 * Math.log10(numv(p.thr, 0.5) / 0.775) - DBU_REF,
      ratio:ratioOf(p.ratio, 3), att:15, rel:83, relMode:"lin"})); break;
    case "B560": out.stages.push(S({rms:5, thr:numv(p.thr, 0) - DBU_REF, ratio:ratioOf(p.ratio, 3),
      knee:(p.easy ?? p.auto ?? true) ? 10 : 0, att:15, rel:83, relMode:"lin"})); break;
    case "ECL33":
      out.stages.push(S({thr:numv(p.cthr, -20), ratio:p.con === false || p.con === 0 ? 1 : ratioOf(p.ratio, 2),
        att:p.cfast ? 1.5 : 5, rel:/^A/.test(p.crec) ? 400 : numv(p.crec, 400), relMode:/^A/.test(p.crec) ? "prog" : "log"}));
      if (p.lon) out.stages.push(S({det:"peak", thr:numv(p.lthr, -6), ratio:Infinity, att:p.lfast ? 0.2 : 2,
        rel:/^A/.test(p.lrec) ? 200 : numv(p.lrec, 100), relMode:/^A/.test(p.lrec) ? "prog" : "log"}));
      break;
    case "9000C": { const r = ratioOf(p.ratio, 3);
      out.stages.push(S({det:p.peak ? "peak" : "rms", rms:5, thr:numv(p.thr, -20), ratio:r, knee:r <= 3 ? 6 : 2,
        att:p.fast ? 1 : 3, rel:numv(p.rel, 300)})); break; }
    case "SBUS": out.stages.push(S({rms:5, thr:numv(p.thr, -20), ratio:ratioOf(p.ratio, 4), knee:3,
      att:numv(p.att, 10), rel:p.rel === "AUTO" ? 300 : numv(p.rel, 0.4) * 1000, relMode:p.rel === "AUTO" ? "prog" : "log"})); break;
    case "RED3": out.stages.push(S({thr:numv(p.thr, -20), ratio:ratioOf(p.ratio, 3), knee:4, att:numv(p.att, 10),
      rel:numv(p.rel, 400), relMode:p.auto ? "prog" : "log"})); break;
    case "76LA": { const all = p.ratio === "ALL";
      out.pre = numv(p.in, -24) + 30; out.post = numv(p.out, -24) + 24; out.color = all ? "all" : "fet";
      out.stages.push(S({det:"peak", thr:-18, ratio:ratioOf(p.ratio, 4), knee:all ? 0 : 1, att:fetAtt(p.att),
        rel:fetRel(p.rel), allBtn:all})); break; }
    case "LA": out.stages.push(la(p)); out.post = (numv(p.ingain, 50) - 50) * 0.4; out.color = "tube"; break;
    case "F670": { const t = Math.round(numv(p.time, 1));
      const TT = [[0.2, 300], [0.2, 800], [0.4, 2000], [0.4, 5000], [0.4, 2000], [0.2, 300]][Math.min(Math.max(t, 1), 6) - 1];
      out.pre = numv(p.in, 0); out.color = "tube";
      out.stages.push(S({thr:-numv(p.thr, 5) * 4, ratio:2 + 18 * numv(p.bias, 0.5), knee:18, att:TT[0], rel:TT[1],
        relMode:t >= 5 ? "prog" : "log"})); break; }
    case "BLISS": out.stages.push(S({rms:3, thr:numv(p.thr, -20), ratio:ratioOf(p.ratio, 2), knee:2,
      att:numv(p.att, 10) * (p.afast ? 0.3 : 1), rel:numv(p.rel, 200) * (p.afast ? 0.3 : 1), relMode:p.alog ? "lin" : "log",
      grMax:p.glon ? -numv(p.glim, -21) : 80})); break;
    case "NSTR": { const nuke = p.ratio === "NUKE";
      out.pre = (numv(p.in, 5) - 5) * 5; out.post = (numv(p.ou, 5) - 5) * 5; out.color = "fet";
      out.stages.push(S({det:"peak", thr:-18, ratio:ratioOf(p.ratio, 4), knee:nuke ? 0 : 3,
        att:0.05 * Math.pow(600, numv(p.att, 5) / 10), rel:50 * Math.pow(70, numv(p.rel, 5) / 10)})); break; }
    case "2250": { const r = Math.min(numv(p.ratio, 5), 9.9);
      out.stages.push(S({det:p.Type === "OLD" ? "rms" : "peak", thr:-40 + numv(p.thr, 5) * 4, ratio:1 / (1 - r / 10),
        knee:p.knee === "SOFT" ? 8 : 0, att:{FAST:1, MED:10, SLOW:30}[p.att] || 10, rel:numv(p.rel, 300)})); break; }
    case "L100": out.stages.push(S({scGain:(numv(p.ingain, 5) - 5) * 4, thr:-numv(p.gr, 5) * 5, ratio:4, knee:6,
      att:{FAST:0.5, MED:5, SLOW:25}[p.att] || 5, rel:{FAST:80, MED:400, SLOW:1500}[p.rel] || 400})); out.color = "tube"; break;
    default: out.kind = "none";
  }
  for (const st of out.stages){
    st.ca = coefMs(st.att); st.cr = coefMs(st.rel); st.crms = coefMs(st.rms);
    st.holdN = Math.round(st.hold * sampleRate / 1000);
    st.linStep = 10 / Math.max(st.rel, 1) * 1000 / sampleRate; // "LIN": 10 dB in rel ms
    st.env = 0; st.ms = 0; st.g = 0; st.gF = 0; st.gS = 0; st.mem = 0; st.sus = 0; st.hc = 0; st.open = false; st.accN = 0; st.cnt = 0;
  }
  return out;
}

/* castigul static (dB, <= 0 = reducere) pentru o treapta compresor/expander */
function staticGain(st, L){
  const over = L - st.thr, R = st.ratio, W = st.knee;
  if (st.kind === "exp"){
    if (over >= 0) return 0;
    return Math.max(over * (R - 1), -st.range);
  }
  const slope = (R === Infinity) ? -1 : (1 / R - 1);
  let g;
  if (W > 0 && Math.abs(over) < W / 2) g = slope * (over + W / 2) * (over + W / 2) / (2 * W);
  else g = over > 0 ? slope * over : 0;
  return Math.max(g, -st.grMax);
}

class WingProc extends AWP_BASE {
  constructor(){
    super();
    this.on = false; this.mdl = ""; this.m = prepModel("", {});
    this.sc = null; this.xo = null; this.n = 0; this.pkIn = 0; this.pkOut = 0; this.grMin = 0; this.grMax = 0;
    this.solo = ""; // KEY SOLO ("key": asculti semnalul care comanda) / XOVER SOLO ("xo": banda procesata)
    this.port.onmessage = (e)=>{
      const d = e.data || {};
      if ("solo" in d) this.solo = d.solo || "";
      if ("on" in d) this.on = !!d.on;
      if (d.mdl !== undefined || d.p){
        const keep = d.mdl === this.mdl ? this.m : null;
        this.mdl = d.mdl ?? this.mdl;
        this.m = prepModel(this.mdl, d.p || {});
        if (keep) this.m.stages.forEach((st, i)=>{ const o = keep.stages[i]; if (o){ st.env = o.env; st.ms = o.ms; st.g = o.g; st.gF = o.gF; st.gS = o.gS; st.mem = o.mem; st.open = o.open; } });
        this.setupModel();
      }
      if (d.sc !== undefined) this.sc = (d.sc && d.sc.type && d.sc.type.toUpperCase() !== "OFF")
        ? new BQ().set({LP12:"lp", HP12:"hp", BP:"bp"}[d.sc.type.toUpperCase()] || "bp", numv(d.sc.f, 1000), numv(d.sc.q, 2)) : null;
      if (d.xo !== undefined){
        const t = d.xo && d.xo.type;
        const map = {LO6:"lp1", LO12:"lp", HI6:"hp1", HI12:"hp"};
        this.xo = map[t] ? {f:new BQ().set(map[t], numv(d.xo.f, 1000), Math.SQRT1_2), depth:numv(d.xo.depth, 6)} : null;
      }
    };
  }
  setupModel(){
    const m = this.m;
    if (m.kind === "deess"){ m.hp = new BQ().set("hp", m.f, 0.7071); m.lp = new BQ().set("lp", m.f, 0.7071); m.msH = 0; m.msF = 0; m.g = 0;
      m.ca = coefMs(0.5); m.cr = coefMs(60); m.crms = coefMs(3); }
    if (m.kind === "deq"){
      const fm = {BP:"bp", LP6:"lp1", LP12:"lp", HP6:"hp1", HP12:"hp"};
      m.det = fm[m.filt] ? new BQ().set(fm[m.filt], m.f, m.q) : null;
      m.eq = new BQ().set("peak", m.f, m.q, 0); m.ms = 0; m.g2 = 0; m.lastG = 0; // m.g = castigul maxim (din .snap)
      m.ca = coefMs(m.att); m.cr = coefMs(m.rel); m.crms = coefMs(5);
    }
    if (m.kind === "wave"){ m.eF = 0; m.eS = 0; m.eR = 0; m.g = 0;
      m.cFa = coefMs(0.1); m.cFr = coefMs(20); m.cSa = coefMs(15); m.cRr = coefMs(300); m.cg = coefMs(2); }
    if (m.kind === "ride"){ m.ms = 0; m.g = 0; m.hc = 0; m.crms = coefMs(300);
      m.cg = coefMs(2000 / Math.max(m.spd, 1)); m.holdN = Math.round(m.hold * sampleRate / 1000); }
    if (m.kind === "warm"){ m.dc = 0; m.drive = 1 + m.drv / 100 * 9; m.norm = Math.tanh(m.drive);
      m.tl = new BQ().set("ls", 400, 0.5, -3 * m.col); m.th = new BQ().set("hs", 3000, 0.5, 3 * m.col); }
    m.preL = linOf(m.pre); m.postL = linOf(m.post); m.mkL = linOf(m.makeup);
  }
  level(st, d){
    const a = Math.abs(d);
    if (st.det === "rms"){ st.ms = st.crms * st.ms + (1 - st.crms) * d * d; return st.ms > 1e-20 ? 10 * Math.log10(2 * st.ms) : -200; }
    if (st.det === "gpk"){ st.env = a > st.env ? a : st.env * GPK; return dbOf(st.env); } // gate: varf, cadere ~5 ms
    if (st.det === "opto"){ st.env = a > st.env ? st.env + (a - st.env) * 0.2 : st.env * 0.9996; return dbOf(st.env); }
    return dbOf(a);
  }
  /* o treapta: intoarce castigul in dB pentru proba curenta */
  stage(st, d){
    const L = this.level(st, d) + st.scGain;
    if (st.kind === "gate" || st.kind === "duck"){
      let target;
      if (st.kind === "gate"){
        if (!st.open && L > st.thr){ st.open = true; st.accN = st.acc > 0 ? Math.round(0.05 * sampleRate) : 0; }
        if (st.open && L < st.thr - st.hyst){ st.open = false; st.hc = st.holdN; }
        if (st.open || st.hc > 0){ target = 0; if (!st.open) st.hc--; }
        else target = st.ratio === Infinity ? -st.range : Math.max((L - st.thr) * (st.ratio - 1), -st.range);
        if (st.accN > 0){ target += st.acc; st.accN--; }
        const c = target > st.g ? st.ca : st.cr; // gate: deschiderea = attack
        st.g = c * st.g + (1 - c) * target;
      } else {
        if (L > st.thr){ target = -st.range; st.hc = st.holdN; }
        else if (st.hc > 0){ target = -st.range; st.hc--; } else target = 0;
        const c = target < st.g ? st.ca : st.cr;
        st.g = c * st.g + (1 - c) * target;
      }
      return st.g;
    }
    const target = staticGain(st, L);
    if (st.relMode === "opto"){ // LA-2A: attack ~10 ms, release in doua trepte (rapid ~60 ms, apoi lent, dupa istoric)
      if (target < st.gF) st.gF = st.ca * st.gF + (1 - st.ca) * target;
      else st.gF = 0.99974 * st.gF + 0.00026 * target;
      if ((st.cnt = (st.cnt + 1) & 31) === 0 || !st.cS) st.cS = coefMs(500 + 4500 * st.mem);
      const cS = st.cS;
      if (target < st.gS) st.gS = st.ca * st.gS + (1 - st.ca) * target;
      else st.gS = cS * st.gS + (1 - cS) * target;
      st.mem = 0.99999 * st.mem + 0.00001 * Math.min(1, -st.gS / 10);
      st.g = 0.5 * (st.gF + st.gS);
      return st.g;
    }
    if (target < st.g){ st.g = st.ca * st.g + (1 - st.ca) * target; st.hc = st.holdN; }
    else if (st.hc > 0) st.hc--;
    else if (st.relMode === "lin") st.g = Math.min(target, st.g + st.linStep);
    else if (st.relMode === "prog"){
      st.sus = 0.99998 * st.sus + 0.00002 * (st.g < -2 ? 1 : 0);
      if ((st.cnt = (st.cnt + 1) & 31) === 0 || !st.cP) st.cP = coefMs(st.rel * (1 + 8 * st.sus) + 30 * st.sus);
      const c = st.cP;
      st.g = c * st.g + (1 - c) * target;
    } else st.g = st.cr * st.g + (1 - st.cr) * target;
    if (st.allBtn && st.g < -1) return st.g * 1.15 - 1; // 1176 "all buttons": mai multa reducere, mai agresiv
    return st.g;
  }
  color(y){
    switch (this.m.color){
      case "fet": return Math.tanh(1.2 * y) / 1.2;
      case "all": return Math.tanh(2 * y) / 2;
      case "tube": { const v = y + 0.04 * y * y; this.m.dc = (this.m.dc || 0) * 0.9995 + v * 0.0005; return v - this.m.dc; }
      default: return y;
    }
  }
  process(inputs, outputs){
    const inp = inputs[0], out = outputs[0];
    if (!inp || !inp.length){ return true; }
    const x = inp[0], y = out[0], m = this.m;
    /* a doua intrare (optionala) = cheia din afara: la mainuri (stereo) ambele
       jumatati primesc aceeasi cheie (L+R)/2, ca dinamica sa fie legata */
    const kx = inputs[1] && inputs[1][0];
    if (!this.on || m.kind === "none"){
      if (this.solo === "key" && this.sc) for (let i = 0; i < x.length; i++) y[i] = this.sc.run(x[i]);
      else if (this.solo === "xo" && this.xo) for (let i = 0; i < x.length; i++) y[i] = this.xo.f.run(x[i]);
      else y.set(x);
      if (++this.n % 16 === 0) this.port.postMessage({gr:0, inp:dbOf(this.peak(x)), out:dbOf(this.peak(x)), on:false});
      return true;
    }
    let pkI = this.pkIn, pkO = this.pkOut, grMin = this.grMin, grMax = this.grMax;
    for (let i = 0; i < x.length; i++){
      const dry = x[i];
      let s = dry * m.preL, g = 0, wet;
      const ks = kx ? kx[i] * m.preL : s;
      let d = this.sc ? this.sc.run(ks) : ks;
      let band = 0;
      if (this.xo){ band = this.xo.f.run(s); d = this.sc ? d : band; }
      switch (m.kind){
        case "deess": {
          const h = m.hp.run(s);
          m.msH = m.crms * m.msH + (1 - m.crms) * h * h; m.msF = m.crms * m.msF + (1 - m.crms) * s * s;
          const over = m.msF > 1e-14 ? 10 * Math.log10((m.msH + 1e-20) / m.msF) + 12 : 0;
          const target = -Math.min(Math.max(over, 0), m.range);
          const c = target < m.g ? m.ca : m.cr; m.g = c * m.g + (1 - c) * target;
          g = m.g; const gl = linOf(g);
          // HF: doar banda de sus e redusa; lp + (s - lp) = s exact, fara anulari de faza
          if (m.hfOnly){ const lo = m.lp.run(s); wet = lo + (s - lo) * gl; } else { m.lp.run(s); wet = s * gl; } break;
        }
        case "deq": {
          const dd = m.det ? m.det.run(d) : d;
          m.ms = m.crms * m.ms + (1 - m.crms) * dd * dd;
          const L = m.ms > 1e-20 ? 10 * Math.log10(2 * m.ms) : -200, over = m.low ? m.thr - L : L - m.thr;
          const amt = Math.min(Math.max(over, 0) * (1 - 1 / m.ratio), Math.abs(m.g));
          const target = Math.sign(m.g) * amt;
          const c = Math.abs(target) > Math.abs(m.g2 || 0) ? m.ca : m.cr; m.g2 = c * (m.g2 || 0) + (1 - c) * target;
          if ((i & 15) === 0 && Math.abs(m.g2 - m.lastG) > 0.05){ const z1 = m.eq.z1, z2 = m.eq.z2; m.eq.set("peak", m.f, m.q, m.g2); m.eq.z1 = z1; m.eq.z2 = z2; m.lastG = m.g2; }
          g = m.g2; wet = m.eq.run(s); break;
        }
        case "wave": {
          const a = Math.abs(s);
          m.eF = a > m.eF ? m.cFa * m.eF + (1 - m.cFa) * a : m.cFr * m.eF + (1 - m.cFr) * a;
          m.eS = a > m.eS ? m.cSa * m.eS + (1 - m.cSa) * a : m.cFr * m.eS + (1 - m.cFr) * a;
          m.eR = a > m.eR ? m.cFa * m.eR + (1 - m.cFa) * a : m.cRr * m.eR + (1 - m.cRr) * a;
          const tr = Math.max(0, dbOf(m.eF) - dbOf(m.eS)), su = Math.max(0, dbOf(m.eR) - dbOf(m.eF));
          const target = m.watt * Math.min(tr / 10, 1) + m.wsus * Math.min(su / 12, 1);
          m.g = m.cg * m.g + (1 - m.cg) * target; g = m.g; wet = s * linOf(g); break;
        }
        case "ride": {
          m.ms = m.crms * m.ms + (1 - m.crms) * d * d;
          const L = m.ms > 1e-20 ? 10 * Math.log10(2 * m.ms) : -200;
          let target = m.g;
          if (L > m.thr){ target = Math.min(Math.max(m.tgt - L, -m.range), m.range); m.hc = m.holdN; }
          else if (m.hc > 0) m.hc--; else target = 0;
          m.g = m.cg * m.g + (1 - m.cg) * target; g = m.g; wet = s * linOf(g); break;
        }
        case "warm": {
          const v = Math.tanh(m.drive * s) / m.norm + m.hrm / 100 * 0.15 * s * s;
          m.dc = m.dc * 0.9995 + v * 0.0005;
          wet = m.th.run(m.tl.run(v - m.dc)); break;
        }
        default: {
          // trepte compresor / expander / gate in serie
          let sig = s, gt = 0;
          for (const st of m.stages){
            const gs = this.stage(st, this.xo ? band : ((this.sc || kx) ? d : sig) * linOf(gt));
            gt += gs;
          }
          g = gt;
          if (this.xo){ const gx = Math.max(g, -this.xo.depth); g = gx; wet = (sig - band) + band * linOf(gx); }
          else wet = sig * linOf(g);
          wet = this.color(wet);
        }
      }
      wet *= m.postL * m.mkL;
      const o = m.mix >= 0.999 ? wet : dry * (1 - m.mix) + wet * m.mix;
      y[i] = !this.solo ? o : this.solo === "key" ? d : this.xo ? band : o;
      const ad = Math.abs(dry), ao = Math.abs(o);
      if (ad > pkI) pkI = ad; if (ao > pkO) pkO = ao;
      if (g < grMin) grMin = g; if (g > grMax) grMax = g;
    }
    if (++this.n % 8 === 0){
      this.port.postMessage({gr:grMin < 0 ? grMin : grMax, inp:dbOf(pkI), out:dbOf(pkO), on:true});
      pkI = 0; pkO = 0; grMin = 0; grMax = 0;
    }
    this.pkIn = pkI; this.pkOut = pkO; this.grMin = grMin; this.grMax = grMax;
    return true;
  }
  peak(x){ let p = 0; for (let i = 0; i < x.length; i++){ const a = Math.abs(x[i]); if (a > p) p = a; } return p; }
}
REGISTER("wing-proc", WingProc);

/* treptele (biquad-uri) ale sectiunii FILTER: [tip, f, q, g]; folosite si de
   pagina, pentru grafic */
function fltStages(p){
  const want = [];
  if (p.lc){ const f = numv(p.lcf, 100), s = String(p.lcs || "24");
    if (s === "6") want.push(["hp1", f]);
    else if (s === "12") want.push(["hp", f, 0.7071]);
    else if (s === "18") want.push(["hp1", f], ["hp", f, 1.0]);
    else want.push(["hp", f, 0.5412], ["hp", f, 1.3066]); }
  if (p.hc){ const f = numv(p.hcf, 10000);
    if (String(p.hcs || "12") === "6") want.push(["lp1", f]); else want.push(["lp", f, 0.7071]); }
  if (p.tf){
    const m = p.mdl || "TILT";
    if (m === "TILT"){ const t = numv(p.tilt, 0); want.push(["ls", 1000, 0.4, -t], ["hs", 1000, 0.4, t]); }
    else if (m === "MAX"){ want.push(["ls", 90, 0.6, numv(p.low, 0) * 0.06], ["hs", 6000, 0.6, numv(p.proc, 0) * 0.06]); }
    else if (m === "AP1") want.push(["ap1", numv(p.freq ?? p.f, 1000)]);
    else if (m === "AP2") want.push(["ap", numv(p.f, 1000), numv(p.q, 1)]);
  }
  return want;
}
/* benzile EQ-ului din nodul "eq" al .snap, ca trepte [tip, f, q, g].
   STD pe canal: LOW, 1-4, HIGH. Pe bus / main / matrice: LOW, 1-6, HIGH si
   TILT, iar LOW / HIGH pot fi si filtre de taiere (CUT = 12 dB/oct, LR12 /
   LR24 / LR48 Linkwitz-Riley, BW = Butterworth). PIA = PIA 560, EQ grafic cu
   10 benzi (31 Hz - 16 kHz) si OUTPUT. */
const CUT_Q = {2:[Math.SQRT1_2], 4:[0.5412, 1.3066], 8:[0.5098, 0.6013, 0.9000, 2.5629]};
function cutQs(type){
  if (type === "CUT") return CUT_Q[2];
  const m = /^(LR|BW)(12|24|48)$/.exec(type || ""); if (!m) return null;
  const order = (+m[2]) / 6;
  if (m[1] === "BW") return CUT_Q[order];
  if (order === 2) return [0.5];
  return [...CUT_Q[order / 2], ...CUT_Q[order / 2]];
}
const PIA_BANDS = [["31", 31], ["63", 63], ["125", 125], ["250", 250], ["500", 500], ["1k", 1000], ["2k", 2000], ["4k", 4000], ["8k", 8000], ["16k", 16000]];
function eqBandKeys(eq){
  eq = eq || {};
  if (eq.mdl === "PIA") return PIA_BANDS.map(x=>x[0]);
  const n = (eq["5f"] != null || eq["5g"] != null || eq["6f"] != null) ? 6 : 4;
  return ["l", ...Array.from({length:n}, (_, i)=>String(i + 1)), "h"];
}
/* treptele unei singure benzi (k = "l", "1".."6", "h", "tilt" sau banda PIA) */
function eqBandStages(eq, k){
  eq = eq || {};
  if (eq.mdl === "PIA"){
    const b = PIA_BANDS.find(x=>x[0] === k); if (!b) return [];
    const g = numv(eq[k], 0);
    return [["peak", b[1], 0.6 + Math.min(Math.abs(g), 12) * 0.07, g]]; // Q proportional, ca la 560
  }
  if (k === "tilt"){ const t = numv(eq.tilt, 0); return t ? [["ls", 1000, 0.4, -t], ["hs", 1000, 0.4, t]] : []; }
  const f = numv(eq[k + "f"], 1000), q = numv(eq[k + "q"], 1), g = numv(eq[k + "g"], 0);
  if (k === "l" || k === "h"){
    const typ = eq[k === "l" ? "leq" : "heq"] || "PEQ";
    if (typ === "SHV") return [[k === "l" ? "ls" : "hs", f, q, g]];
    const cq = cutQs(typ);
    if (cq) return cq.map(x=>[k === "l" ? "hp" : "lp", f, x, 0]);
  }
  return [["peak", f, q, g]];
}
function eqStages(eq){
  eq = eq || {};
  const out = [];
  for (const k of eqBandKeys(eq)) out.push(...eqBandStages(eq, k));
  if (eq.mdl === "PIA"){ const g = numv(eq.g, 0); if (g) out.push(["gain", 1000, 1, g]); }
  else out.push(...eqBandStages(eq, "tilt"));
  return out;
}

/* ======================= wing-filter: sectiunea FILTER a canalului =========
   LOW CUT 6/12/18/24 dB/oct (Butterworth), HIGH CUT 6/12 dB/oct si filtrul
   TOOL: TILT (+/-6 dB la capete, pivot ~1 kHz — presupunere), MAX (Maxer, aproximat),
   AP1 (all-pass 90°) si AP2 (all-pass 180°).
   Mesaj: {lc, lcf, lcs, hc, hcf, hcs, tf, mdl, tilt, low, proc, freq, f, q} */
class WingFilter extends AWP_BASE {
  constructor(){
    super(); this.chain = []; this.sig = "";
    this.port.onmessage = (e)=>{ this.setup(e.data || {}); };
  }
  setup(p){
    const want = fltStages(p);
    const sig = want.map(w=>w[0]).join(",");
    if (sig !== this.sig){ this.chain = want.map(()=>new BQ()); this.sig = sig; }
    want.forEach((w, i)=>{ const b = this.chain[i], z1 = b.z1, z2 = b.z2; b.set(w[0], w[1], w[2], w[3]); b.z1 = z1; b.z2 = z2; });
  }
  process(inputs, outputs){
    const inp = inputs[0], out = outputs[0];
    if (!inp || !inp.length) return true;
    const x = inp[0], y = out[0], ch = this.chain, n = ch.length;
    if (!n){ y.set(x); return true; }
    for (let i = 0; i < x.length; i++){ let v = x[i]; for (let k = 0; k < n; k++) v = ch[k].run(v); y[i] = v; }
    return true;
  }
}
REGISTER("wing-filter", WingFilter);

/* ======================= wing-eq: EQ-ul STD al canalului ==================
   6 benzi ca pe WING: LOW (PEQ sau SHV), 1–4 (PEQ), HIGH (PEQ sau SHV), cu Q
   si pe shelf-uri (Web Audio ignora Q-ul la shelf, de aceea e aici).
   MIX 0..125 %: peste 100 % accentueaza EQ-ul (iesire = sec + (EQ - sec) * mix).
   Mesaj: {on, mix, bands:[[tip, f, q, g] x 6]} cu tip "peak" / "ls" / "hs". */
class WingEq extends AWP_BASE {
  constructor(){
    super(); this.on = false; this.mix = 1; this.b = []; this.sig = ""; this.solo = null;
    this.port.onmessage = (e)=>{
      const d = e.data || {};
      // BAND SOLO: asculti doar zona benzii alese (trece-banda la f / Q ei)
      if ("solo" in d) this.solo = d.solo ? new BQ().set("bp", numv(d.solo.f, 1000), Math.max(numv(d.solo.q, 1), 0.7)) : null;
      if ("on" in d) this.on = !!d.on;
      if ("mix" in d) this.mix = numv(d.mix, 100) / 100;
      if (d.bands){
        const sig = d.bands.map(x=>x[0]).join(",");
        if (sig !== this.sig){ this.b = d.bands.map(()=>new BQ()); this.sig = sig; }
        d.bands.forEach((x, i)=>{ const q = this.b[i], z1 = q.z1, z2 = q.z2; q.set(x[0], x[1], x[2], x[3]); q.z1 = z1; q.z2 = z2; });
        // o banda la 0 dB e exact neutra: nu o mai calculam
        this.act = this.b.filter((q, i)=>!["peak", "ls", "hs", "gain"].includes(d.bands[i][0]) || Math.abs(numv(d.bands[i][3], 0)) > 1e-4);
      }
    };
  }
  process(inputs, outputs){
    const inp = inputs[0], out = outputs[0];
    if (!inp || !inp.length) return true;
    const x = inp[0], y = out[0], b = this.act || this.b, n = b.length, mix = this.mix;
    if (this.solo){ const q = this.solo; for (let i = 0; i < x.length; i++) y[i] = q.run(x[i]); return true; }
    if (!this.on || !n){ y.set(x); return true; }
    for (let i = 0; i < x.length; i++){
      const s = x[i]; let v = s;
      for (let k = 0; k < n; k++) v = b[k].run(v);
      y[i] = mix === 1 ? v : s + (v - s) * mix;
    }
    return true;
  }
}
REGISTER("wing-eq", WingEq);
