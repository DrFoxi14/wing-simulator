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
        ? [0, 1].map(()=>new BQ().set({LP12:"lp", HP12:"hp", BP:"bp"}[d.sc.type.toUpperCase()] || "bp", numv(d.sc.f, 1000), numv(d.sc.q, 2))) : null;
      if (d.xo !== undefined){
        const t = d.xo && d.xo.type;
        const map = {LO6:"lp1", LO12:"lp", HI6:"hp1", HI12:"hp"};
        this.xo = map[t] ? {f:[0, 1].map(()=>new BQ().set(map[t], numv(d.xo.f, 1000), Math.SQRT1_2)), depth:numv(d.xo.depth, 6)} : null;
      }
    };
  }
  setupModel(){
    const m = this.m;
    if (m.kind === "deess"){ m.hp = [0, 1].map(()=>new BQ().set("hp", m.f, 0.7071)); m.lp = [0, 1].map(()=>new BQ().set("lp", m.f, 0.7071)); m.msH = 0; m.msF = 0; m.g = 0;
      m.ca = coefMs(0.5); m.cr = coefMs(60); m.crms = coefMs(3); }
    if (m.kind === "deq"){
      const fm = {BP:"bp", LP6:"lp1", LP12:"lp", HP6:"hp1", HP12:"hp"};
      m.det = fm[m.filt] ? new BQ().set(fm[m.filt], m.f, m.q) : null;
      m.eq = [0, 1].map(()=>new BQ().set("peak", m.f, m.q, 0)); m.ms = 0; m.g2 = 0; m.lastG = 0; // m.g = castigul maxim (din .snap)
      m.ca = coefMs(m.att); m.cr = coefMs(m.rel); m.crms = coefMs(5);
    }
    if (m.kind === "wave"){ m.eF = 0; m.eS = 0; m.eR = 0; m.g = 0;
      m.cFa = coefMs(0.1); m.cFr = coefMs(20); m.cSa = coefMs(15); m.cRr = coefMs(300); m.cg = coefMs(2); }
    if (m.kind === "ride"){ m.ms = 0; m.g = 0; m.hc = 0; m.crms = coefMs(300);
      m.cg = coefMs(2000 / Math.max(m.spd, 1)); m.holdN = Math.round(m.hold * sampleRate / 1000); }
    if (m.kind === "warm"){ m.dcw = [0, 0]; m.drive = 1 + m.drv / 100 * 9; m.norm = Math.tanh(m.drive);
      m.tl = [0, 1].map(()=>new BQ().set("ls", 400, 0.5, -3 * m.col)); m.th = [0, 1].map(()=>new BQ().set("hs", 3000, 0.5, 3 * m.col)); }
    m.dcc = [0, 0];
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
  color(y, c){
    switch (this.m.color){
      case "fet": return Math.tanh(1.2 * y) / 1.2;
      case "all": return Math.tanh(2 * y) / 2;
      case "tube": { const v = y + 0.04 * y * y, dc = this.m.dcc; dc[c] = dc[c] * 0.9995 + v * 0.0005; return v - dc[c]; }
      default: return y;
    }
  }
  warm(s, c){
    const m = this.m, v = Math.tanh(m.drive * s) / m.norm + m.hrm / 100 * 0.15 * s * s;
    m.dcw[c] = m.dcw[c] * 0.9995 + v * 0.0005;
    return m.th[c].run(m.tl[c].run(v - m.dcw[c]));
  }
  /* mono sau stereo. Pe stereo detectia e LEGATA (proba mai mare dintre L si
     R), iar acelasi castig se aplica pe ambele parti, ca pe WING. A doua
     intrare (optionala) = cheia din afara. */
  process(inputs, outputs){
    const inp = inputs[0], out = outputs[0];
    if (!inp || !inp.length){ return true; }
    const st = inp.length > 1 && out.length > 1, x0 = inp[0], x1 = st ? inp[1] : null, y0 = out[0], y1 = st ? out[1] : null, m = this.m;
    const kin = inputs[1] && inputs[1].length ? inputs[1] : null, kx0 = kin && kin[0], kx1 = kin ? (kin[1] || kin[0]) : null;
    const sc = this.sc, xo = this.xo, solo = this.solo, N = x0.length;
    if (!this.on || m.kind === "none"){
      for (let c = 0; c < (st ? 2 : 1); c++){
        const x = c ? x1 : x0, y = c ? y1 : y0;
        if (solo === "key" && sc) for (let i = 0; i < N; i++) y[i] = sc[c].run(x[i]);
        else if (solo === "xo" && xo) for (let i = 0; i < N; i++) y[i] = xo.f[c].run(x[i]);
        else y.set(x);
      }
      for (let c = st ? 2 : 1; c < out.length; c++) out[c].set(y0);
      if (++this.n % 16 === 0){ const p = Math.max(this.peak(x0), x1 ? this.peak(x1) : 0); this.port.postMessage({gr:0, inp:dbOf(p), out:dbOf(p), on:false}); }
      return true;
    }
    let pkI = this.pkIn, pkO = this.pkOut, grMin = this.grMin, grMax = this.grMax;
    const preL = m.preL, outL = m.postL * m.mkL, mix = m.mix;
    for (let i = 0; i < N; i++){
      const dA = x0[i], dB = st ? x1[i] : dA;
      const sA = dA * preL, sB = dB * preL;
      let kA = kx0 ? kx0[i] * preL : sA, kB = kx0 ? kx1[i] * preL : sB;
      if (sc){ kA = sc[0].run(kA); kB = st || kx0 ? sc[1].run(kB) : kA; }
      let bA = 0, bB = 0;
      if (xo){ bA = xo.f[0].run(sA); bB = st ? xo.f[1].run(sB) : bA; if (!sc){ kA = bA; kB = bB; } }
      const d = Math.abs(kA) >= Math.abs(kB) ? kA : kB;     // cheia legata
      const sig = Math.abs(sA) >= Math.abs(sB) ? sA : sB;
      const band = Math.abs(bA) >= Math.abs(bB) ? bA : bB;
      let g = 0, wA, wB;
      switch (m.kind){
        case "deess": {
          const hA = m.hp[0].run(sA), hB = st ? m.hp[1].run(sB) : hA, h = Math.abs(hA) >= Math.abs(hB) ? hA : hB;
          m.msH = m.crms * m.msH + (1 - m.crms) * h * h; m.msF = m.crms * m.msF + (1 - m.crms) * sig * sig;
          const over = m.msF > 1e-14 ? 10 * Math.log10((m.msH + 1e-20) / m.msF) + 12 : 0;
          const target = -Math.min(Math.max(over, 0), m.range);
          const c = target < m.g ? m.ca : m.cr; m.g = c * m.g + (1 - c) * target;
          g = m.g; const gl = linOf(g);
          // HF: doar banda de sus e redusa; lp + (s - lp) = s exact, fara anulari de faza
          const lA = m.lp[0].run(sA), lB = st ? m.lp[1].run(sB) : lA;
          if (m.hfOnly){ wA = lA + (sA - lA) * gl; wB = lB + (sB - lB) * gl; } else { wA = sA * gl; wB = sB * gl; } break;
        }
        case "deq": {
          const dd = m.det ? m.det.run(d) : d;
          m.ms = m.crms * m.ms + (1 - m.crms) * dd * dd;
          const L = m.ms > 1e-20 ? 10 * Math.log10(2 * m.ms) : -200, over = m.low ? m.thr - L : L - m.thr;
          const amt = Math.min(Math.max(over, 0) * (1 - 1 / m.ratio), Math.abs(m.g));
          const target = Math.sign(m.g) * amt;
          const c = Math.abs(target) > Math.abs(m.g2 || 0) ? m.ca : m.cr; m.g2 = c * (m.g2 || 0) + (1 - c) * target;
          if ((i & 15) === 0 && Math.abs(m.g2 - m.lastG) > 0.05){ for (const q of m.eq){ const z1 = q.z1, z2 = q.z2; q.set("peak", m.f, m.q, m.g2); q.z1 = z1; q.z2 = z2; } m.lastG = m.g2; }
          g = m.g2; wA = m.eq[0].run(sA); wB = st ? m.eq[1].run(sB) : wA; break;
        }
        case "wave": {
          const a = Math.max(Math.abs(sA), Math.abs(sB));
          m.eF = a > m.eF ? m.cFa * m.eF + (1 - m.cFa) * a : m.cFr * m.eF + (1 - m.cFr) * a;
          m.eS = a > m.eS ? m.cSa * m.eS + (1 - m.cSa) * a : m.cFr * m.eS + (1 - m.cFr) * a;
          m.eR = a > m.eR ? m.cFa * m.eR + (1 - m.cFa) * a : m.cRr * m.eR + (1 - m.cRr) * a;
          const tr = Math.max(0, dbOf(m.eF) - dbOf(m.eS)), su = Math.max(0, dbOf(m.eR) - dbOf(m.eF));
          const target = m.watt * Math.min(tr / 10, 1) + m.wsus * Math.min(su / 12, 1);
          m.g = m.cg * m.g + (1 - m.cg) * target; g = m.g; const gl = linOf(g); wA = sA * gl; wB = sB * gl; break;
        }
        case "ride": {
          m.ms = m.crms * m.ms + (1 - m.crms) * d * d;
          const L = m.ms > 1e-20 ? 10 * Math.log10(2 * m.ms) : -200;
          let target = m.g;
          if (L > m.thr){ target = Math.min(Math.max(m.tgt - L, -m.range), m.range); m.hc = m.holdN; }
          else if (m.hc > 0) m.hc--; else target = 0;
          m.g = m.cg * m.g + (1 - m.cg) * target; g = m.g; const gl = linOf(g); wA = sA * gl; wB = sB * gl; break;
        }
        case "warm": { wA = this.warm(sA, 0); wB = st ? this.warm(sB, 1) : wA; break; }
        default: {
          // trepte compresor / expander / gate in serie
          let gt = 0;
          for (const stg of m.stages){
            const gs = this.stage(stg, xo ? band : ((sc || kx0) ? d : sig) * linOf(gt));
            gt += gs;
          }
          g = gt;
          if (xo){ const gx = Math.max(g, -xo.depth); g = gx; const gl = linOf(gx); wA = (sA - bA) + bA * gl; wB = (sB - bB) + bB * gl; }
          else { const gl = linOf(g); wA = sA * gl; wB = sB * gl; }
          wA = this.color(wA, 0); if (st) wB = this.color(wB, 1);
        }
      }
      wA *= outL; wB *= outL;
      const oA = mix >= 0.999 ? wA : dA * (1 - mix) + wA * mix;
      y0[i] = !solo ? oA : solo === "key" ? kA : xo ? bA : oA;
      if (st){ const oB = mix >= 0.999 ? wB : dB * (1 - mix) + wB * mix; y1[i] = !solo ? oB : solo === "key" ? kB : xo ? bB : oB;
        const ao = Math.max(Math.abs(oA), Math.abs(oB)); if (ao > pkO) pkO = ao; }
      else { const ao = Math.abs(oA); if (ao > pkO) pkO = ao; }
      const ad = Math.max(Math.abs(dA), Math.abs(dB));
      if (ad > pkI) pkI = ad;
      if (g < grMin) grMin = g; if (g > grMax) grMax = g;
    }
    for (let c = st ? 2 : 1; c < out.length; c++) out[c].set(y0);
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
  if (VEQ_MODELS.includes(eq.mdl)) return []; // modelele vintage n-au benzi de tras pe grafic
  const n = (eq["5f"] != null || eq["5g"] != null || eq["6f"] != null) ? 6 : 4;
  return ["l", ...Array.from({length:n}, (_, i)=>String(i + 1)), "h"];
}
/* treptele unei singure benzi (k = "l", "1".."6", "h", "tilt" sau banda PIA) */
function eqBandStages(eq, k){
  eq = eq || {};
  if (VEQ_MODELS.includes(eq.mdl)) return [];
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
/* ---------- modelele "vintage" de EQ ale WING: SOUL ANALOGUE, EVEN 88
   FORMANT, EVEN 84, FORTISSIMO 110, PULSAR, MACH EQ4. Cheile si scarile (0..10,
   -5..+5, listele de frecvente) sunt cele din WING Remote Protocols 3.0.6
   (Appendix "EQ plugins"). Scarile se transforma in Hz / dB dupa aparatele
   originale (SSL 4000 E, Neve 88RS, Neve 1084, Focusrite ISA 110, Pultec
   EQP-1A + MEQ-5, Maag EQ4): curbele, fara saturatia lor. Fiecare model da
   mereu acelasi numar de trepte (o banda oprita are 0 dB), ca filtrele sa nu
   se reseteze cand misti un buton. */
const VEQ_MODELS = ["SOUL", "E88", "E84", "F110", "PULSAR", "MACH4"];
const VEQ_RANGE = {
  SOUL:{lf:[30, 450], lmf:[200, 2500], lmq:[0.5, 2.5], hmf:[600, 7000], hmq:[0.5, 2.5], hf:[1500, 16000]},
  E88:{lf:[33, 440], lmf:[120, 2000], lmq:[0.4, 5], hmf:[800, 10000], hmq:[0.4, 5], hf:[1500, 18000]},
  F110:{lmf:[120, 1200], lmq:[0.5, 5], hmf:[600, 6000], hmq:[0.5, 5]}};
const VEQ_GAIN = {SOUL:3, E88:3, E84:3, F110:3, MACH4:2}; // -5..+5 pe buton -> dB
const k10 = (v, a, b)=> a * Math.pow(b / a, Math.min(Math.max(numv(v, 5), 0), 10) / 10);
/* "1k5" -> 1500, "3k3" -> 3300, "16k" -> 16000, "OFF" -> 0 */
function eqHz(v){
  const t = String(v == null ? "" : v).trim().toUpperCase();
  if (!t || t === "OFF") return 0;
  const m = /^(\d+)(K(\d*))?$/.exec(t); if (!m) return numv(t, 0);
  return m[2] ? (+m[1] + (m[3] ? +("0." + m[3]) : 0)) * 1000 : +m[1];
}
const veqOn = (v)=> v === true || v === 1 || v === "1" || v === "ON";
function veqStages(eq){
  const m = eq.mdl, R = VEQ_RANGE[m] || {}, gk = VEQ_GAIN[m] || 3, out = [];
  const G = (k)=> numv(eq[k], 0) * gk, F = (k)=> k10(eq[k], R[k][0], R[k][1]);
  const hiQ = (v)=> /^HI/i.test(String(v || ""));
  const peak = (f, q, g)=> out.push(["peak", f || 1000, q, f ? g : 0]);
  const shelf = (t, f, q, g)=> out.push([t, f || 1000, q, f ? g : 0]);
  if (m === "SOUL"){
    shelf("ls", F("lf"), 0.7, G("lg"));
    peak(F("lmf") / (veqOn(eq.lmf3) ? 3 : 1), F("lmq"), G("lmg"));
    peak(F("hmf") * (veqOn(eq.hmf3) ? 3 : 1), F("hmq"), G("hmg"));
    shelf("hs", F("hf"), 0.7, G("hg"));
  } else if (m === "E88"){
    const edge = (fk, gk2, qk, tk, lo)=>{
      const bell = String(eq[tk] || "SHELV").toUpperCase() === "BELL", hq = hiQ(eq[qk]);
      if (bell) peak(F(fk), hq ? 1.4 : 0.7, G(gk2)); else shelf(lo ? "ls" : "hs", F(fk), hq ? 1.2 : 0.6, G(gk2));
    };
    edge("lf", "lg", "lq", "lt", true);
    peak(F("lmf"), F("lmq"), G("lmg"));
    peak(F("hmf"), F("hmq"), G("hmg"));
    edge("hf", "hg", "hq", "ht", false);
  } else if (m === "E84"){
    shelf("ls", eqHz(eq.lf), 0.7, G("lg"));
    peak(eqHz(eq.mf), hiQ(eq.mq) ? 2 : 0.8, G("mg"));
    shelf("hs", eqHz(eq.hf), 0.7, G("hg"));
    out.push(["gain", 1000, 1, numv(eq.g, 0)]);
  } else if (m === "F110"){
    const pq = veqOn(eq.peq), sh = veqOn(eq.shv);
    peak(F("lmf") / (veqOn(eq.lmf3) ? 3 : 1), F("lmq"), pq ? G("lmg") : 0);
    peak(F("hmf") * (veqOn(eq.hmf3) ? 3 : 1), F("hmq"), pq ? G("hmg") : 0);
    shelf("ls", eqHz(eq.lf), 0.7, sh ? G("lg") : 0);
    shelf("hs", eqHz(eq.hf), 0.7, sh ? G("hg") : 0);
    out.push(["gain", 1000, 1, numv(eq.g, 0)]);
  } else if (m === "PULSAR"){
    /* EQP-1A: BOOST si ATTEN pe joase lucreaza pe aceeasi frecventa, dar
       cresterea e un raft rezonant, iar atenuarea un raft lin — de aici
       "trucul Pultec": cu amandoua, bas mai plin si o groapa deasupra. Sus: BOOST cu latime (BANDWIDTH) + ATTEN pe raft.
       MEQ-5: doua cresteri si o adancire in mijloc. */
    const e1 = veqOn(eq.eq1), e5 = veqOn(eq.eq5), lf = eqHz(eq["1lf"]) || 60;
    shelf("ls", lf * 1.25, 1.4, e1 ? numv(eq["1lb"], 0) * 1.35 : 0);  // BOOST: raft rezonant (pana la +13,5 dB)
    shelf("ls", lf, 0.4, e1 ? -numv(eq["1latt"], 0) * 1.75 : 0);       // ATTEN: raft lin (pana la -17,5 dB)
    peak(eqHz(eq["1hf"]) || 8000, 3 * Math.pow(0.4 / 3, numv(eq["1hw"], 5) / 10), e1 ? numv(eq["1hb"], 0) * 1.6 : 0);
    shelf("hs", Math.min(eqHz(eq["1hattf"]) || 10000, 20000), 0.6, e1 ? -numv(eq["1hatt"], 0) * 1.6 : 0);
    peak(eqHz(eq["5lf"]) || 200, 1, e5 ? numv(eq["5lb"], 0) : 0);
    peak(eqHz(eq["5mf"]) || 1000, 1, e5 ? -numv(eq["5md"], 0) : 0);
    peak(eqHz(eq["5hf"]) || 3000, 1.2, e5 ? numv(eq["5hb"], 0) : 0);
  } else if (m === "MACH4"){
    /* Maag EQ4: benzi late fixe (SUB ~10 Hz, 40, 160, 650, 2k5) si AIR, un
       raft foarte larg care urca de la frecventa aleasa (2k5 .. 40k) */
    const g2 = (k)=> numv(eq[k], 0) * 2, bands = [["sub", 15, 0.45], ["40", 40, 0.6], ["160", 160, 0.6], ["650", 650, 0.6], ["2k5", 2500, 0.6]];
    for (const [k, f, q] of bands) peak(f, q, g2(k));
    const af = eqHz(eq.airm), air = af ? numv(eq.air, 0) * 1.5 * (af >= 40000 ? 0.45 : af >= 20000 ? 0.75 : 1) : 0;
    shelf("hs", Math.min(af || 10000, 15000), 0.5, air);
    const sum = bands.reduce((s, b)=>s + g2(b[0]), 0);
    out.push(["gain", 1000, 1, veqOn(eq.again) ? -(sum / bands.length) * 0.6 - air * 0.2 : 0]);
  }
  return out;
}
function eqStages(eq){
  eq = eq || {};
  if (VEQ_MODELS.includes(eq.mdl)) return veqStages(eq);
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
    super(); this.chains = [[], []]; this.sig = "";
    this.port.onmessage = (e)=>{ this.setup(e.data || {}); };
  }
  setup(p){
    const want = fltStages(p);
    const sig = want.map(w=>w[0]).join(",");
    if (sig !== this.sig){ this.chains = [0, 1].map(()=>want.map(()=>new BQ())); this.sig = sig; }
    for (const chain of this.chains) want.forEach((w, i)=>{ const b = chain[i], z1 = b.z1, z2 = b.z2; b.set(w[0], w[1], w[2], w[3]); b.z1 = z1; b.z2 = z2; });
  }
  /* mono sau stereo: cate canale intra (cel mult 2), atatea se calculeaza;
     daca iesirea are mai multe canale decat intrarea, primul se copiaza */
  process(inputs, outputs){
    const inp = inputs[0], out = outputs[0];
    if (!inp || !inp.length) return true;
    const nc = Math.min(inp.length, 2, out.length);
    for (let c = 0; c < nc; c++){
      const x = inp[c], y = out[c], ch = this.chains[c], n = ch.length;
      if (!n){ y.set(x); continue; }
      for (let i = 0; i < x.length; i++){ let v = x[i]; for (let k = 0; k < n; k++) v = ch[k].run(v); y[i] = v; }
    }
    for (let c = nc; c < out.length; c++) out[c].set(out[0]);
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
    super(); this.on = false; this.mix = 1; this.bs = [[], []]; this.acts = null; this.sig = ""; this.solo = null;
    this.port.onmessage = (e)=>{
      const d = e.data || {};
      // BAND SOLO: asculti doar zona benzii alese (trece-banda la f / Q ei)
      if ("solo" in d) this.solo = d.solo ? [0, 1].map(()=>new BQ().set("bp", numv(d.solo.f, 1000), Math.max(numv(d.solo.q, 1), 0.7))) : null;
      if ("on" in d) this.on = !!d.on;
      if ("mix" in d) this.mix = numv(d.mix, 100) / 100;
      if (d.bands){
        const sig = d.bands.map(x=>x[0]).join(",");
        if (sig !== this.sig){ this.bs = [0, 1].map(()=>d.bands.map(()=>new BQ())); this.sig = sig; }
        for (const b of this.bs) d.bands.forEach((x, i)=>{ const q = b[i], z1 = q.z1, z2 = q.z2; q.set(x[0], x[1], x[2], x[3]); q.z1 = z1; q.z2 = z2; });
        // o banda la 0 dB e exact neutra: nu o mai calculam
        const act = (q, i)=>!["peak", "ls", "hs", "gain"].includes(d.bands[i][0]) || Math.abs(numv(d.bands[i][3], 0)) > 1e-4;
        this.acts = this.bs.map(b=>b.filter(act));
      }
    };
  }
  get b(){ return this.bs[0]; }
  process(inputs, outputs){
    const inp = inputs[0], out = outputs[0];
    if (!inp || !inp.length) return true;
    const nc = Math.min(inp.length, 2, out.length), mix = this.mix;
    for (let c = 0; c < nc; c++){
      const x = inp[c], y = out[c], b = this.acts ? this.acts[c] : this.bs[c], n = b.length;
      if (this.solo){ const q = this.solo[c]; for (let i = 0; i < x.length; i++) y[i] = q.run(x[i]); continue; }
      if (!this.on || !n){ y.set(x); continue; }
      for (let i = 0; i < x.length; i++){
        const s = x[i]; let v = s;
        for (let k = 0; k < n; k++) v = b[k].run(v);
        y[i] = mix === 1 ? v : s + (v - s) * mix;
      }
    }
    for (let c = nc; c < out.length; c++) out[c].set(out[0]);
    return true;
  }
}
REGISTER("wing-eq", WingEq);

/* =====================================================================
   RACK-UL FX (FX1-FX16), ca pe WING: fiecare slot are un model si
   parametrii lui din .snap (ae_data.fx). Un slot se aude doar acolo unde e
   pus ca insert (INS1 / INS2 pe canal, PRE / POST pe bus, matrice, main).
   Nodul "wing-fx" e stereo (2 intrari / 2 iesiri); pe un canal mono L = R.
   Mesaje: {mdl, p} = modelul si parametrii, {bypass} = insertul pe OFF.
   ===================================================================== */
const FXP = (p, k, d)=> numv(p && p[k], d);
const FXB = (p, k)=> !!(p && (p[k] === true || p[k] === "ON" || p[k] === 1));
class DLine {
  constructor(n){ this.n = Math.max(4, Math.ceil(n)); this.b = new Float32Array(this.n); this.i = 0; }
  read(d){ let p = this.i - d; while (p < 0) p += this.n; const i0 = p | 0, fr = p - i0; return this.b[i0] * (1 - fr) + this.b[(i0 + 1) % this.n] * fr; }
  readI(d){ let p = this.i - d; if (p < 0) p += this.n; return this.b[p]; }
  write(x){ this.b[this.i] = x; this.i = (this.i + 1) % this.n; }
}
class OnePole { constructor(f){ this.z = 0; this.setF(f || 1000); } setF(f){ this.a = Math.exp(-2 * Math.PI * Math.min(f, sampleRate * 0.45) / sampleRate); return this; } lp(x){ this.z = (1 - this.a) * x + this.a * this.z; return this.z; } }
const fxDb = (x)=> 20 * Math.log10(Math.max(Math.abs(x), 1e-9));
function bqChain(st){ return st.map(s=>new BQ().set(s[0], s[1], s[2], s[3] || 0)); }
function runChain(ch, x){ for (let k = 0; k < ch.length; k++) x = ch[k].run(x); return x; }
function cutChain(kind, type, f){ const q = cutQs(type) || [Math.SQRT1_2]; return q.map(x=>new BQ().set(kind, f, x, 0)); }
/* plicul unui compresor: atac / release in ms, pe dB */
class GrEnv { constructor(){ this.g = 0; this.set(5, 100); } set(a, r){ this.ca = coefMs(a); this.cr = coefMs(r); return this; }
  run(t){ const c = t < this.g ? this.ca : this.cr; this.g = c * this.g + (1 - c) * t; return this.g; } }

/* ---------- V-REV: reverb (FDN cu 8 linii, decay separat pe joase / inalte) */
class FxVRev {
  constructor(){
    this.base = [1031, 1327, 1523, 1801, 2053, 2311, 2633, 2903];
    this.lines = this.base.map(n=>new DLine(n + 80));
    this.dA = this.base.map(()=>new OnePole(250)); this.dB = this.base.map(()=>new OnePole(4000));
    this.gL = []; this.gM = []; this.gH = [];
    this.pre = new DLine(sampleRate * 0.6);
    this.ap = [[142, 0.62], [107, 0.62], [379, 0.6], [277, 0.6]].map(([n, g])=>({d:new DLine(n + 2), n, g}));
    this.ph = 0; this.o = new Float32Array(8); this.h = new Float32Array(8);
    this.set({});
  }
  set(p){
    const dcy = Math.max(FXP(p, "dcy", 2.5), 0.1), lm = Math.max(FXP(p, "lmult", 1), 0.1), hm = Math.max(FXP(p, "hmult", 0.6), 0.05);
    const fs = sampleRate, g = (len, t)=> Math.pow(10, -3 * len / (fs * t));
    this.base.forEach((n, k)=>{ this.gL[k] = g(n, dcy * lm); this.gM[k] = g(n, dcy); this.gH[k] = g(n, dcy * hm); });
    this.pd = Math.max(1, FXP(p, "pdel", 20) * fs / 1000);
    this.lc = [new BQ().set("hp", FXP(p, "lc", 20), 0.707), new BQ().set("hp", FXP(p, "lc", 20), 0.707)];
    this.hc = [new BQ().set("lp", FXP(p, "hc", 18000), 0.707), new BQ().set("lp", FXP(p, "hc", 18000), 0.707)];
    this.mod = FXP(p, "mod", 50) / 100 * 10; // adancimea modulatiei, in probe
    this.rear = p && p.out === "REAR";
    this.mix = FXP(p, "fxmix", 100) / 100;
  }
  proc(iL, iR, oL, oR, n){
    const L = this.lines, o = this.o, h = this.h, base = this.base, s8 = 1 / Math.sqrt(8);
    for (let i = 0; i < n; i++){
      let s = 0.5 * (iL[i] + iR[i]);
      s = this.hc[0].run(this.lc[0].run(s));
      const pd = this.pre.read(this.pd); this.pre.write(s); s = pd;
      for (const a of this.ap){ const z = a.d.readI(a.n); const v = s + a.g * z; a.d.write(v); s = z - a.g * v; }
      this.ph += 2 * Math.PI * 0.7 / sampleRate; if (this.ph > 6.283185) this.ph -= 6.283185;
      const m0 = this.mod * Math.sin(this.ph), m1 = this.mod * Math.cos(this.ph * 1.37);
      for (let k = 0; k < 8; k++){
        const d = base[k] + (k === 0 ? m0 : k === 3 ? m1 : 0) + this.mod + 1;
        const x = L[k].read(d);
        const lo = this.dA[k].lp(x), r = x - lo, hi = r - this.dB[k].lp(r);
        o[k] = x; h[k] = this.gL[k] * lo + this.gM[k] * (r - hi) + this.gH[k] * hi;
      }
      // Hadamard 8x8 (pastreaza energia), apoi scris inapoi in linii
      for (let st = 1; st < 8; st <<= 1) for (let a = 0; a < 8; a += st << 1) for (let b = a; b < a + st; b++){ const u = h[b], v = h[b + st]; h[b] = u + v; h[b + st] = u - v; }
      for (let k = 0; k < 8; k++) L[k].write(h[k] * s8 + (k & 1 ? -s : s) * 0.6);
      let wl = (o[0] - o[2] + o[4] - o[6]) * 0.5, wr = (o[1] - o[3] + o[5] - o[7]) * 0.5;
      if (this.rear){ const t = wl; wl = 0.7 * wl - 0.3 * wr; wr = 0.7 * wr - 0.3 * t; }
      oL[i] = iL[i] * (1 - this.mix) + wl * this.mix;
      oR[i] = iR[i] * (1 - this.mix) + wr * this.mix;
    }
  }
}
/* ---------- ST-DL: delay stereo (timp x factor, model L:R, feedback filtrat) */
function fxFact(v){ const m = /^\s*(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?\s*([DT])?\s*$/i.exec(String(v ?? "1")); if (!m) return 1;
  let f = (+m[1]) / (+(m[2] || 1)); if (m[3] && m[3].toUpperCase() === "D") f *= 1.5; if (m[3] && m[3].toUpperCase() === "T") f *= 2 / 3; return f; }
function fxPat(v){ const m = /^\s*(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)\s*$/.exec(String(v || "1:1")); return m ? [+m[1], +m[2]] : [1, 1]; }
class FxStDl {
  constructor(){ this.L = new DLine(sampleRate * 3.1); this.R = new DLine(sampleRate * 3.1); this.set({}); }
  set(p){
    const fs = sampleRate, t = FXP(p, "time", 500) * fxFact(p && p.fact), [a, b] = fxPat(p && p.pat), mx = Math.max(a, b);
    this.tL = Math.min(Math.max(t * a / mx + Math.min(FXP(p, "offs", 0), 0) * -1, 1), 3000) * fs / 1000;
    this.tR = Math.min(Math.max(t * b / mx + Math.max(FXP(p, "offs", 0), 0), 1), 3000) * fs / 1000;
    this.fb = Math.min(FXP(p, "feed", 30), 100) / 100 * 0.98;
    this.mode = (p && p.mode) || "ST";
    this.flc = [new BQ().set("hp", FXP(p, "flc", 20), 0.707), new BQ().set("hp", FXP(p, "flc", 20), 0.707)];
    this.fhc = [new BQ().set("lp", FXP(p, "fhc", 18000), 0.707), new BQ().set("lp", FXP(p, "fhc", 18000), 0.707)];
    this.lc = [new BQ().set("hp", FXP(p, "lc", 20), 0.707), new BQ().set("hp", FXP(p, "lc", 20), 0.707)];
    this.hc = [new BQ().set("lp", FXP(p, "hc", 18000), 0.707), new BQ().set("lp", FXP(p, "hc", 18000), 0.707)];
    this.mix = FXP(p, "fxmix", 100) / 100;
  }
  proc(iL, iR, oL, oR, n){
    for (let i = 0; i < n; i++){
      let xl = iL[i], xr = iR[i];
      if (this.mode === "M" || this.mode === "MONO"){ xl = xr = 0.5 * (xl + xr); }
      xl = this.hc[0].run(this.lc[0].run(xl)); xr = this.hc[1].run(this.lc[1].run(xr));
      const yl = this.L.read(this.tL), yr = this.R.read(this.tR);
      const fl = this.fhc[0].run(this.flc[0].run(yl)) * this.fb, fr = this.fhc[1].run(this.flc[1].run(yr)) * this.fb;
      if (this.mode === "X" || this.mode === "PP"){ this.L.write(xl + fr); this.R.write(xr + fl); }
      else { this.L.write(xl + fl); this.R.write(xr + fr); }
      oL[i] = iL[i] * (1 - this.mix) + yl * this.mix; oR[i] = iR[i] * (1 - this.mix) + yr * this.mix;
    }
  }
}
/* ---------- *MASTER*: EQ de mastering + banda (tape) + limiter, legat stereo */
class FxMaster {
  constructor(){ this.env = new GrEnv(); this.set({}); }
  set(p){
    const af = {"5k":5000, "10k":10000, "15k":15000, "20k":20000}[p && p.airm] || 10000;
    const eqSt = [["ls", 25, 0.7, FXP(p, "sub", 0)], ["peak", 40, 0.9, FXP(p, "40", 0)], ["peak", 160, 0.9, FXP(p, "160", 0)],
      ["peak", 650, 0.9, FXP(p, "650", 0)], ["peak", 2500, 0.9, FXP(p, "2k5", 0)], ["hs", af, 0.7, FXP(p, "air", 0)]].filter(s=>Math.abs(s[3]) > 0.01);
    this.eqOn = FXB(p, "eq_on") && eqSt.length > 0; this.eq = [bqChain(eqSt), bqChain(eqSt)];
    this.tOn = FXB(p, "t_on"); this.drv = Math.pow(10, FXP(p, "t_drv", 0) / 20);
    const spd = FXP(p, "t_spd", 15), bump = 25 + spd * 1.6;
    const tSt = [];
    if (FXB(p, "t_low")) tSt.push(["peak", bump, 1.2, 1.5]);
    if (FXB(p, "t_hi")) tSt.push(["hs", 9000 + spd * 150, 0.7, -1.5]);
    this.tEq = [bqChain(tSt), bqChain(tSt)];
    this.lOn = FXB(p, "l_on"); this.gin = Math.pow(10, FXP(p, "l_gin", 0) / 20);
    this.gout = Math.pow(10, FXP(p, "l_gout", 0) / 20);
    this.knee = FXP(p, "l_knee", 3); this.sqz = FXP(p, "l_sqz", 0) / 100;
    this.env.set(Math.max(FXP(p, "l_att", 1), 0.05), Math.max(FXP(p, "l_rel", 200), 5));
    this.mix = FXP(p, "fxmix", 100) / 100;
  }
  proc(iL, iR, oL, oR, n){
    let gr = 0;
    for (let i = 0; i < n; i++){
      let l = iL[i], r = iR[i];
      if (this.eqOn){ l = runChain(this.eq[0], l); r = runChain(this.eq[1], r); }
      if (this.tOn){ const d = this.drv; l = Math.tanh(l * d) / d; r = Math.tanh(r * d) / d; l = runChain(this.tEq[0], l); r = runChain(this.tEq[1], r); }
      if (this.lOn){
        l *= this.gin; r *= this.gin;
        const pk = fxDb(Math.max(Math.abs(l), Math.abs(r))), k = this.knee;
        let t = 0; // ceiling la 0 dBFS, cu genunchi; squeeze = compresie si sub prag
        if (pk > k / 2) t = -(pk); else if (pk > -k / 2) t = -((pk + k / 2) * (pk + k / 2)) / (2 * Math.max(k, 0.01));
        t += this.sqz * Math.min(0, -Math.max(pk + 12, 0) * 0.25);
        const g = this.env.run(t); gr = Math.min(gr, g); const gl = linOf(g) * this.gout;
        l *= gl; r *= gl;
      }
      oL[i] = iL[i] * (1 - this.mix) + l * this.mix; oR[i] = iR[i] * (1 - this.mix) + r * this.mix;
    }
    this.gr = gr;
  }
}
/* ---------- RACKAMP: preamp de chitara (ton, distorsiune, egalizare, cabinet) */
class FxRackAmp {
  constructor(){ this.dc = [0, 0]; this.set({}); }
  set(p){
    const t = (k)=> (FXP(p, k, 5) - 5) * 2.4;
    this.pre = Math.pow(10, (FXP(p, "pre", 5) - 5) * 3 / 20) * 2;
    const preSt = [["ls", 120, 0.7, t("buzz")], ["peak", 800, 0.8, t("punch")], ["hs", 3000, 0.7, t("crunch")]];
    const postSt = [["ls", 200, 0.7, t("leq")], ["hs", 2500, 0.7, t("heq")]];
    if (FXB(p, "cab")) postSt.push(["hp", 90, 0.7], ["lp", 4500, 0.9], ["peak", 2000, 1, 3]);
    this.pS = [bqChain(preSt), bqChain(preSt)]; this.qS = [bqChain(postSt), bqChain(postSt)];
    this.k = 1 + Math.pow(FXP(p, "drive", 5), 2) * 0.8; this.nk = Math.tanh(this.k);
    this.out = Math.pow(10, (FXP(p, "out", 5) - 5) * 2.4 / 20) * 0.2;
    this.mix = FXP(p, "fxmix", 100) / 100;
  }
  one(x, c){
    x = runChain(this.pS[c], x * this.pre);
    let y = Math.tanh(this.k * x + 0.15) - Math.tanh(0.15);
    this.dc[c] = this.dc[c] * 0.999 + y * 0.001; y -= this.dc[c];
    return runChain(this.qS[c], y / this.nk) * this.out;
  }
  proc(iL, iR, oL, oR, n){
    for (let i = 0; i < n; i++){
      oL[i] = iL[i] * (1 - this.mix) + this.one(iL[i], 0) * this.mix;
      oR[i] = iR[i] * (1 - this.mix) + this.one(iR[i], 1) * this.mix;
    }
  }
}
/* ---------- C5-CMB: compresor pe 5 benzi (Combinator), detectie legata stereo */
const CMB_XO = [120, 500, 2000, 7000];
class FxCmb {
  constructor(){ this.env = [0, 1, 2, 3, 4].map(()=>new GrEnv()); this.ms = new Float32Array(5); this.grs = new Float32Array(5); this.slope = ""; this.set({}); }
  build(slope){
    const t = slope === "12" ? "LR12" : slope === "24" ? "LR24" : "LR48";
    this.xo = [0, 1].map(()=>CMB_XO.map(f=>({lp:cutChain("lp", t, f), hp:cutChain("hp", t, f)})));
    const apq = t === "LR48" ? CUT_Q[4] : t === "LR24" ? CUT_Q[2] : [];
    // benzile de jos trec prin allpass-urile taieturilor de deasupra: suma lor e plata
    this.ap = [0, 1].map(()=>[0, 1, 2].map(b=>{ const l = []; for (let j = b + 1; j < 4; j++) for (const q of apq) l.push(new BQ().set("ap", CMB_XO[j], q, 0)); return l; }));
    this.slope = slope;
  }
  set(p){
    const sl = String((p && p.slope) || "48"); if (sl !== this.slope) this.build(sl);
    this.thr = FXP(p, "thr", -20); this.ratio = Math.max(FXP(p, "ratio", 2), 1); this.gain = FXP(p, "gain", 0);
    const att = FXP(p, "att", 10), rel = FXP(p, "rel", 200) * (FXB(p, "arel") ? 0.6 : 1);
    this.b = [1, 2, 3, 4, 5].map((k, i)=>{ this.env[i].set(att, rel);
      return {thr:this.thr + FXP(p, "thr_" + k, 0), mk:linOf(this.gain + FXP(p, "gain_" + k, 0)), byp:FXB(p, "byp_" + k), w:1 + FXP(p, "width_" + k, 0) / 100}; });
    this.crms = coefMs(5);
    this.mix = FXP(p, "fxmix", 100) / 100 * FXP(p, "mix", 100) / 100;
  }
  split(x, c, out){
    const xo = this.xo[c], ap = this.ap[c];
    let rest = x;
    for (let j = 0; j < 4; j++){ out[j] = runChain(xo[j].lp, rest); rest = runChain(xo[j].hp, rest); }
    out[4] = rest;
    for (let b = 0; b < 3; b++) out[b] = runChain(ap[b], out[b]);
  }
  proc(iL, iR, oL, oR, n){
    const bl = this.bl || (this.bl = new Float32Array(5)), br = this.br || (this.br = new Float32Array(5));
    const grs = this.grs; grs.fill(0);
    for (let i = 0; i < n; i++){
      this.split(iL[i], 0, bl); this.split(iR[i], 1, br);
      let yl = 0, yr = 0;
      for (let b = 0; b < 5; b++){
        const B = this.b[b];
        if (B.byp){ yl += bl[b]; yr += br[b]; continue; }
        const v = Math.max(Math.abs(bl[b]), Math.abs(br[b]));
        this.ms[b] = this.crms * this.ms[b] + (1 - this.crms) * v * v;
        const L = this.ms[b] > 1e-20 ? 10 * Math.log10(2 * this.ms[b]) : -200, over = L - B.thr;
        const t = over > 3 ? -over * (1 - 1 / this.ratio) : over > -3 ? -((over + 3) * (over + 3)) / 12 * (1 - 1 / this.ratio) : 0;
        const g = this.env[b].run(t); if (g < grs[b]) grs[b] = g;
        const gl = linOf(g) * B.mk;
        let l = bl[b] * gl, r = br[b] * gl;
        if (B.w !== 1){ const m = 0.5 * (l + r), s = 0.5 * (l - r) * B.w; l = m + s; r = m - s; }
        yl += l; yr += r;
      }
      oL[i] = iL[i] * (1 - this.mix) + yl * this.mix; oR[i] = iR[i] * (1 - this.mix) + yr * this.mix;
    }
    this.grB = Array.from(grs);
  }
}
/* ---------- SPKMAN: management de difuzor (crossover HPF/LPF, tilt, EQ dinamic, limiter) */
class FxSpkman {
  constructor(){ this.env = new GrEnv(); this.lim = new GrEnv(); this.ms = 0; this.lms = 0; this.g2 = 0; this.lastG = 0; this.set({}); }
  set(p){
    const st = (c)=>[...cutChain("hp", (p && p.hptype) || "BW24", FXP(p, "hpf", 20)), ...cutChain("lp", (p && p.lptype) || "BW24", FXP(p, "lpf", 20000)),
      ...(Math.abs(FXP(p, "tiltg", 0)) > 0.01 ? [new BQ().set("ls", FXP(p, "tiltf", 1000), 0.5, -FXP(p, "tiltg", 0) / 2), new BQ().set("hs", FXP(p, "tiltf", 1000), 0.5, FXP(p, "tiltg", 0) / 2)] : [])];
    this.f = [st(0), st(1)];
    this.ph = FXP(p, "phase", 0) ? [new BQ().set("ap1", 200 + FXP(p, "phase", 0) * 10, 0.7), new BQ().set("ap1", 200 + FXP(p, "phase", 0) * 10, 0.7)] : null;
    this.inv = FXB(p, "invert") ? -1 : 1;
    this.deq = FXB(p, "dyneq"); this.dthr = FXP(p, "deqthr", 0); this.dratio = Math.max(FXP(p, "deqratio", 4), 1);
    this.dlow = (p && p.deqmode) === "low";
    this.dg = FXP(p, "deqg", -6); this.df = FXP(p, "deqf", 100); this.dq = FXP(p, "deqq", 2);
    const fm = {BP:"bp", LP:"lp", HP:"hp", LP12:"lp", HP12:"hp"};
    this.det = new BQ().set(fm[(p && p.deqfilt) || "BP"] || "bp", this.df, this.dq, 0);
    this.peq = [new BQ().set("peak", this.df, this.dq, 0), new BQ().set("peak", this.df, this.dq, 0)];
    this.env.set(FXP(p, "deqatt", 20), FXP(p, "deqrel", 200));
    this.limOn = FXB(p, "lim"); this.lthr = FXP(p, "limthr", 0); this.lrms = FXB(p, "limrms");
    this.lim.set(1, FXP(p, "limrel", 150));
    this.dly = Math.round(Math.max(FXP(p, "dist", 0), 0) / 343 * sampleRate);
    if (this.dly && (!this.dl || this.dl[0].n < this.dly + 2)) this.dl = [new DLine(this.dly + 4), new DLine(this.dly + 4)];
    this.crms = coefMs(5); this.lcrms = coefMs(30);
    this.mix = FXP(p, "fxmix", 100) / 100;
  }
  proc(iL, iR, oL, oR, n){
    let gmin = 0;
    for (let i = 0; i < n; i++){
      let l = runChain(this.f[0], iL[i]), r = runChain(this.f[1], iR[i]);
      if (this.ph){ l = this.ph[0].run(l); r = this.ph[1].run(r); }
      if (this.deq){
        const d = this.det.run(0.5 * (l + r)); this.ms = this.crms * this.ms + (1 - this.crms) * d * d;
        const L = this.ms > 1e-20 ? 10 * Math.log10(2 * this.ms) : -200;
        const amt = Math.min(Math.max(this.dlow ? this.dthr - L : L - this.dthr, 0) * (1 - 1 / this.dratio), Math.abs(this.dg));
        this.g2 = this.env.run(Math.sign(this.dg) * amt);
        if ((i & 15) === 0 && Math.abs(this.g2 - this.lastG) > 0.05){ for (const q of this.peq){ const z1 = q.z1, z2 = q.z2; q.set("peak", this.df, this.dq, this.g2); q.z1 = z1; q.z2 = z2; } this.lastG = this.g2; }
        l = this.peq[0].run(l); r = this.peq[1].run(r);
        if (this.g2 < gmin) gmin = this.g2;
      }
      if (this.limOn){
        const a = Math.max(Math.abs(l), Math.abs(r));
        let L; if (this.lrms){ this.lms = this.lcrms * this.lms + (1 - this.lcrms) * a * a; L = this.lms > 1e-20 ? 10 * Math.log10(2 * this.lms) : -200; } else L = fxDb(a);
        const g = this.lim.run(Math.min(0, this.lthr - L)); const gl = linOf(g); l *= gl; r *= gl; if (g < gmin) gmin = g;
      }
      l *= this.inv; r *= this.inv;
      if (this.dly){ this.dl[0].write(l); this.dl[1].write(r); l = this.dl[0].readI(this.dly + 1); r = this.dl[1].readI(this.dly + 1); }
      oL[i] = iL[i] * (1 - this.mix) + l * this.mix; oR[i] = iR[i] * (1 - this.mix) + r * this.mix;
    }
    this.gr = gmin;
  }
}
/* ---------- SUB: generator de sub-octava (-1 si -2 octave), urmareste basul */
class FxSub {
  constructor(){ this.e = 0; this.f1 = 1; this.f2 = 1; this.prev = 0; this.arm = true; this.set({}); }
  set(p){
    const fr = {LO:70, MID:130, HI:250}[(p && p.rng) || "MID"] || 130;
    this.det = [new BQ().set("lp", fr, 0.707), new BQ().set("lp", fr, 0.707)];
    this.s1 = [new BQ().set("lp", fr * 0.6, 0.707), new BQ().set("lp", fr * 0.6, 0.707)];
    this.s2 = [new BQ().set("lp", fr * 0.35, 0.707), new BQ().set("lp", fr * 0.35, 0.707)];
    this.o1 = FXP(p, "oct1", 0) / 100; this.o2 = FXP(p, "oct2", 0) / 100;
    this.ca = coefMs(3); this.cr = coefMs(60);
    this.mix = FXP(p, "fxmix", 100) / 100;
  }
  proc(iL, iR, oL, oR, n){
    for (let i = 0; i < n; i++){
      const b = runChain(this.det, 0.5 * (iL[i] + iR[i])), a = Math.abs(b);
      this.e = a > this.e ? this.ca * this.e + (1 - this.ca) * a : this.cr * this.e + (1 - this.cr) * a;
      const h = this.e * 0.1;
      if (this.arm && b > h){ this.arm = false; this.f1 = -this.f1; if (this.f1 > 0) this.f2 = -this.f2; }
      else if (!this.arm && b < -h) this.arm = true;
      const sub = runChain(this.s1, this.f1 * this.e) * this.o1 * 1.6 + runChain(this.s2, this.f2 * this.e) * this.o2 * 1.6;
      oL[i] = iL[i] + sub * this.mix; oR[i] = iR[i] + sub * this.mix;
    }
  }
}
/* ---------- EXCITER: armonici pe inalte, peste semnal */
class FxExciter {
  constructor(){ this.set({}); }
  set(p){
    const f = FXP(p, "tune", 3000), q = 0.6 + FXP(p, "peak", 20) / 100 * 2;
    this.hp = [new BQ().set("hp", f, q), new BQ().set("hp", f, q)]; this.hp2 = [new BQ().set("hp", f, 0.707), new BQ().set("hp", f, 0.707)];
    this.drive = 1 + FXP(p, "hrm", 40) / 100 * 8; this.odd = 0.5 - FXP(p, "tmb", 0) / 100; this.even = 1 - this.odd;
    this.amt = FXP(p, "mix", 30) / 100; this.solo = FXB(p, "solo");
    this.mix = FXP(p, "fxmix", 100) / 100;
  }
  one(x, c){ const h = this.hp[c].run(x), d = this.drive; const e = this.odd * Math.tanh(d * h) / d + this.even * Math.abs(h) * 0.5; return this.hp2[c].run(e) * 2; }
  proc(iL, iR, oL, oR, n){
    for (let i = 0; i < n; i++){
      const el = this.one(iL[i], 0), er = this.one(iR[i], 1);
      const wl = this.solo ? el : iL[i] + el * this.amt, wr = this.solo ? er : iR[i] + er * this.amt;
      oL[i] = iL[i] * (1 - this.mix) + wl * this.mix; oR[i] = iR[i] * (1 - this.mix) + wr * this.mix;
    }
  }
}
/* ---------- GEQ: EQ grafic cu 31 de benzi (1/3 octava, constant-Q) + TRIM */
const GEQ_BANDS = [["20", 20], ["25", 25], ["31", 31.5], ["40", 40], ["50", 50], ["63", 63], ["80", 80], ["100", 100], ["125", 125], ["160", 160],
  ["200", 200], ["250", 250], ["315", 315], ["400", 400], ["500", 500], ["630", 630], ["800", 800], ["1k", 1000], ["1k25", 1250], ["1k6", 1600],
  ["2k", 2000], ["2k5", 2500], ["3k15", 3150], ["4k", 4000], ["5k", 5000], ["6k3", 6300], ["8k", 8000], ["10k", 10000], ["12k5", 12500], ["16k", 16000], ["20k", 20000]];
function geqStages(p){
  const st = GEQ_BANDS.map(([k, f])=>["peak", f, 4.32, FXP(p, k, 0)]).filter(s=>Math.abs(s[3]) > 0.01);
  if (Math.abs(FXP(p, "TRIM", 0)) > 0.01) st.push(["gain", 1000, 1, FXP(p, "TRIM", 0)]);
  return st;
}
class FxGeq {
  constructor(){ this.set({}); }
  set(p){ const st = geqStages(p); this.c = [bqChain(st), bqChain(st)]; this.mix = FXP(p, "fxmix", 100) / 100; }
  proc(iL, iR, oL, oR, n){
    for (let i = 0; i < n; i++){
      oL[i] = iL[i] * (1 - this.mix) + runChain(this.c[0], iL[i]) * this.mix;
      oR[i] = iR[i] * (1 - this.mix) + runChain(this.c[1], iR[i]) * this.mix;
    }
  }
}
/* ---------- PCORR: corectie de ton (detectie YIN + deplasare de ton granulara) */
const PC_NOTES = ["c", "db", "d", "eb", "e", "f", "gb", "g", "ab", "a", "bb", "b"];
class FxPcorr {
  constructor(){
    this.dec = new Float32Array(1024); this.di = 0; this.acc = 0; this.cnt = 0; this.lp = new BQ().set("lp", 1000, 0.707); this.lp2 = new BQ().set("lp", 1000, 0.707);
    this.buf = [new DLine(sampleRate * 0.2), new DLine(sampleRate * 0.2)]; this.win = Math.round(sampleRate * 0.04);
    this.ph = 0; this.ratio = 1; this.target = 1; this.hop = 0; this.f0 = 0;
    this.set({});
  }
  set(p){
    this.amt = FXP(p, "amnt", 50) / 100; this.a4 = FXP(p, "a4", 440);
    this.cs = coefMs(2 + (100 - FXP(p, "spd", 50)) * 3);
    const on = PC_NOTES.map(k=>FXB(p, "sw_" + k)); this.notes = on.some(Boolean) ? on : on.map(()=>true);
    this.mix = FXP(p, "fxmix", 100) / 100;
  }
  detect(){
    const N = 512, x = this.dec, fs = sampleRate / 4, tmin = Math.floor(fs / 1000), tmax = Math.floor(fs / 70), M = N - tmax;
    const st = (this.di - N + 1024) & 1023, d = this.yd || (this.yd = new Float32Array(tmax + 2));
    let run = 0;
    for (let t = 1; t <= tmax; t++){
      let s = 0; for (let i = 0; i < M; i++){ const a = x[(st + i) & 1023] - x[(st + i + t) & 1023]; s += a * a; }
      run += s; d[t] = run > 0 ? s * t / run : 1;
    }
    let best = -1;
    for (let t = tmin; t <= tmax; t++) if (d[t] < 0.15){ while (t < tmax && d[t + 1] < d[t]) t++; best = t; break; }
    if (best < 0){ this.f0 = 0; this.target = 1; return; }
    const a0 = d[best - 1], a1 = d[best], a2 = d[best + 1] ?? a1, den = a0 - 2 * a1 + a2;
    const tb = best + (Math.abs(den) > 1e-9 ? 0.5 * (a0 - a2) / den : 0);
    const f = fs / tb, nn = 69 + 12 * Math.log2(f / this.a4);
    let bestN = Math.round(nn), bd = 99;
    for (let k = Math.floor(nn) - 6; k <= Math.floor(nn) + 6; k++){ const pc = ((k % 12) + 12) % 12; if (this.notes[pc] && Math.abs(k - nn) < bd){ bd = Math.abs(k - nn); bestN = k; } }
    this.f0 = f; this.target = Math.pow(2, (bestN - nn) * this.amt / 12);
  }
  proc(iL, iR, oL, oR, n){
    const W = this.win;
    for (let i = 0; i < n; i++){
      const m = 0.5 * (iL[i] + iR[i]);
      this.acc += this.lp2.run(this.lp.run(m)); if (++this.cnt === 4){ this.dec[this.di] = this.acc / 4; this.di = (this.di + 1) & 1023; this.acc = 0; this.cnt = 0; }
      if (++this.hop >= 512){ this.hop = 0; this.detect(); }
      this.ratio = this.cs * this.ratio + (1 - this.cs) * this.target;
      this.buf[0].write(iL[i]); this.buf[1].write(iR[i]);
      this.ph += (1 - this.ratio); if (this.ph >= W) this.ph -= W; if (this.ph < 0) this.ph += W;
      const p1 = this.ph + 2, p2 = (this.ph + W / 2) % W + 2, w1 = Math.sin(Math.PI * this.ph / W) ** 2, w2 = 1 - w1;
      const yl = this.buf[0].read(p1) * w1 + this.buf[0].read(p2) * w2, yr = this.buf[1].read(p1) * w1 + this.buf[1].read(p2) * w2;
      oL[i] = iL[i] * (1 - this.mix) + yl * this.mix; oR[i] = iR[i] * (1 - this.mix) + yr * this.mix;
    }
  }
}
const FX_DSP = {"V-REV":FxVRev, "ST-DL":FxStDl, "*MASTER*":FxMaster, "RACKAMP":FxRackAmp, "C5-CMB":FxCmb,
  "SPKMAN":FxSpkman, "SUB":FxSub, "EXCITER":FxExciter, "GEQ":FxGeq, "PCORR":FxPcorr};
class WingFx extends AWP_BASE {
  constructor(){
    super(); this.mdl = "NONE"; this.fx = null; this.byp = false; this.n = 0; this.pkI = 0; this.pkO = 0;
    this.port.onmessage = (e)=>{
      const d = e.data || {};
      // la repornire (insert OFF -> ON) efectul porneste curat, fara coada inghetata din urma
      if ("bypass" in d){ const was = this.byp; this.byp = !!d.bypass; if (was && !this.byp && this.fx){ const C = FX_DSP[this.mdl]; this.fx = new C(); if (this.p) this.fx.set(this.p); } }
      if (d.mdl !== undefined && d.mdl !== this.mdl){ this.mdl = d.mdl; const C = FX_DSP[d.mdl]; this.fx = C ? new C() : null; }
      if (d.p){ this.p = d.p; if (this.fx) this.fx.set(d.p); }
    };
  }
  process(inputs, outputs){
    const inp = inputs[0], out = outputs[0];
    if (!out || !out.length) return true;
    if (!inp || !inp.length){ for (const o of out) o.fill(0); return true; }
    const iL = inp[0], iR = inp[1] || inp[0], oL = out[0], oR = out[1] || out[0], n = oL.length;
    if (this.byp || !this.fx){ oL.set(iL); if (out[1]) oR.set(iR); }
    else this.fx.proc(iL, iR, oL, oR, n);
    let a = this.pkI, b = this.pkO;
    for (let i = 0; i < n; i++){ const x = Math.max(Math.abs(iL[i]), Math.abs(iR[i])), y = Math.max(Math.abs(oL[i]), Math.abs(oR[i])); if (x > a) a = x; if (y > b) b = y; }
    this.pkI = a; this.pkO = b;
    if (++this.n % 16 === 0){
      this.port.postMessage({inp:dbOf(a), out:dbOf(b), gr:this.fx && !this.byp ? (this.fx.gr || 0) : 0, grB:this.fx && this.fx.grB ? this.fx.grB : null, f0:this.fx && this.fx.f0 ? this.fx.f0 : 0});
      this.pkI = 0; this.pkO = 0;
    }
    return true;
  }
}
REGISTER("wing-fx", WingFx);
