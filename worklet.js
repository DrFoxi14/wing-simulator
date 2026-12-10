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
    this.ratio = 1; this.frac = 0; // rata cardului / rata simulatorului (44,1 kHz pe 48 kHz = 0,91875)
    this.port.onmessage = (e)=>{
      const d = e.data || {};
      if (d.type === "chunk"){
        if (d.gen === this.gen) this.q.push(d);
      } else if (d.type === "play"){ this.playing = true; }
      else if (d.type === "pause"){ this.playing = false; }
      else if (d.type === "seek"){ this.gen = d.gen; this.q = []; this.frame = d.frame; this.frac = 0; }
      else if (d.type === "rate"){ this.ratio = d.ratio > 0 ? d.ratio : 1; this.frac = 0; }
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
    if (this.playing && this.ratio !== 1){ // alta rata decat simulatorul: interpolare liniara, pozitia ramane in cadrele cardului
      while (this.q.length && this.q[0].start + this.q[0].frames <= this.frame) this.q.shift();
      let i = 0;
      while (i < len){
        const c = this.q[0]; if (!c || c.start > this.frame) break;
        const off = this.frame - c.start;
        let nx = c, o1 = off + 1;
        if (o1 >= c.frames){ nx = this.q[1]; o1 = 0; if (!nx || nx.start !== c.start + c.frames) break; } // asteapta urmatoarea bucata
        const t = this.frac;
        for (let k=0;k<outputs.length;k++){
          const a = c.data[k]; if (!a) continue;
          const b = nx.data[k], x = a[off];
          outputs[k][0][i] = x + ((b ? b[o1] : x) - x) * t;
        }
        i++;
        this.frac += this.ratio; const adv = Math.floor(this.frac); this.frac -= adv; this.frame += adv;
        while (this.q.length && this.q[0].start + this.q[0].frames <= this.frame) this.q.shift();
      }
      if (i < len) this.underruns++;
    } else if (this.playing){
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
      out.stages.push(S({det:"peak", thr:numv(p.lim, 20) - DBU_REF, ratio:Infinity, att:0.05, rel:numv(p.lrel, 200)})); break; // LIMITER 0..+20 dBu
    case "DS902": out.kind = "deess"; out.f = numv(p.f, 5000); out.range = numv(p.range, 6);
      out.hfOnly = p.mode === "HF"; break;
    case "DEQ": out.kind = "deq"; Object.assign(out, {thr:numv(p.thr, -20), ratio:ratioOf(p.ratio, 2),
      att:numv(p.att, 20), rel:numv(p.rel, 200), filt:p.filt || "BP", g:numv(p.g, 0), f:numv(p.f, 1000),
      q:numv(p.q, 2), low:p.mode === "low"}); break;
    case "WARM": out.kind = "warm"; Object.assign(out, {drv:numv(p.drv, 30), hrm:numv(p.hrm, 0), col:numv(p.col, 0), wmix:numv(p.wmix, 100) / 100});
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
      ratio:ratioOf(p.comp ?? p.ratio, 3), att:15, rel:83, relMode:"lin"})); break; // cheia WING e comp
    case "B560": out.stages.push(S({rms:5, thr:numv(p.thr, 0) - DBU_REF, ratio:ratioOf(p.ratio, 3),
      knee:(p.easy ?? p.auto ?? true) ? 10 : 0, att:15, rel:83, relMode:"lin"})); break;
    case "ECL33":
      out.stages.push(S({thr:numv(p.cthr, -20), ratio:p.con === false || p.con === 0 ? 1 : ratioOf(p.ratio, 2),
        att:p.cfast ? 1.5 : 5, rel:/^A/.test(p.crec) ? 400 : numv(p.crec, 400), relMode:/^A/.test(p.crec) ? "prog" : "log"}));
      if (p.lon) out.stages.push(S({det:"peak", thr:numv(p.lthr, -6), ratio:Infinity, att:p.lfast ? 0.2 : 2,
        rel:/^A/.test(p.lrec) ? 200 : numv(p.lrec, 100), relMode:/^A/.test(p.lrec) ? "prog" : "log"}));
      if (p.con !== false && p.con !== 0) out.post = numv(p.cgain, 0); // COMP GAIN (cgain)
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
      out.pre = (numv(p.in, 5) - 5) * 5; out.post = (numv(p.out ?? p.ou, 5) - 5) * 5; out.color = "fet";
      out.stages.push(S({det:"peak", thr:-18, ratio:ratioOf(p.ratio, 4), knee:nuke ? 0 : 3,
        att:0.05 * Math.pow(600, numv(p.att, 5) / 10), rel:50 * Math.pow(70, numv(p.rel, 5) / 10)})); break; }
    case "2250": { const r = Math.min(numv(p.ratio, 5), 9.9);
      out.stages.push(S({det:String(p.type ?? p.Type).toUpperCase() === "OLD" ? "rms" : "peak", thr:-40 + numv(p.thr, 5) * 4, ratio:1 / (1 - r / 10),
        knee:p.knee === "SOFT" ? 8 : 0, att:{FAST:1, MED:10, SLOW:30}[p.att] || 10, rel:numv(p.rel, 300)})); break; }
    case "L100": out.stages.push(S({scGain:(numv(p.ingain, 5) - 5) * 4, thr:-numv(p.gr, 5) * 5, ratio:4, knee:6,
      att:{FAST:0.5, MED:5, SLOW:25}[p.att] || 5, rel:{FAST:80, MED:400, SLOW:1500}[p.rel] || 400})); out.color = "tube"; break;
    /* ----- noi in firmware 3.1 / 3.3 ----- */
    case "DEQ2": out.kind = "deq2"; out.bands = ["1", "2"].map(n=>({thr:numv(p[n + "-thr"], -20), ratio:ratioOf(p[n + "-ratio"], 2),
      att:numv(p[n + "-att"], 50), rel:numv(p[n + "-rel"], 300), filt:String(p[n + "-filt"] || "BP").toUpperCase(), g:numv(p[n + "-g"], 0),
      f:numv(p[n + "-f"], n === "1" ? 200 : 3000), q:numv(p[n + "-q"], 1), low:String(p[n + "-mode"]).toLowerCase() === "low"})); break;
    case "E88C": { const auto = String(p.rel).toUpperCase() === "AUTO";
      out.stages.push(S({rms:5, thr:numv(p.thr, 0) - DBU_REF - (p.thrpull === true || p.thrpull === 1 ? 20 : 0), ratio:Math.max(numv(p.ratio, 3), 1.01),
        knee:String(p.knee || "SOFT").toUpperCase() === "HARD" ? 0 : 8, att:String(p.att || "SLOW").toUpperCase() === "FAST" ? 2 : 20,
        rel:auto ? 400 : numv(p.rel, 350), relMode:auto ? "prog" : "log"})); break; }
    case "LMT": { const amt = Math.min(Math.max(numv(p.comp, 10), 0), 20);
      if (p.con !== false && p.con !== 0 && amt > 0){
        out.stages.push(S({det:"peak", thr:-amt * 2, ratio:20, knee:2, att:0.3, rel:120, relMode:"prog"})); out.post = numv(p.cgain, 0); }
      if (p.ton === true || p.ton === 1) out.tr = {amt:numv(p.trans, 0) / 100 * 12, spd:Math.min(Math.max(numv(p.tspd, 0.5), 0), 1), gain:numv(p.tgain, 0)};
      out.color = "fet"; break; }
    case "ONEC": { const a = Math.min(Math.max(numv(p.gr, 3), 0), 10);
      out.stages.push(S({rms:5, thr:-6 - a * 3, ratio:1.5 + a * 0.45, knee:8, att:Math.max(15 - a, 3), rel:250, relMode:"prog"}));
      if (p.dag !== false && p.dag !== 0) out.post = a * 1.2; break; }
    case "3CMP": out.kind = "mb3"; out.lmf = numv(p.lmf, 200); out.mhf = Math.max(numv(p.mhf, 2000), out.lmf * 1.5);
      out.bmk = ["1", "2", "3"].map(n=>numv(p[n + "-g"], 0));
      for (const n of ["1", "2", "3"]) out.stages.push(S({thr:numv(p[n + "-thr"], 0), ratio:ratioOf(p[n + "-ratio"], 3), knee:numv(p.knee, 5),
        att:numv(p[n + "-att"], 10), rel:numv(p[n + "-rel"], 350)})); break;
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
        const map = {LO6:"lp1", LO12:"lp", HI6:"hp1", HI12:"hp", PC:"bp"}; // PC: doar banda din jurul frecventei (Q 1, aproximare)
        this.xo = map[t] ? {f:[0, 1].map(()=>new BQ().set(map[t], numv(d.xo.f, 1000), t === "PC" ? 1 : Math.SQRT1_2)), depth:numv(d.xo.depth, 6)} : null;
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
    if (m.kind === "deq2" || m.kind === "mb3") m.grB = [0, 0, 0];
    if (m.kind === "deq2"){
      const fm = {BP:"bp", LP6:"lp1", LP12:"lp", HP6:"hp1", HP12:"hp"};
      for (const b of m.bands){ b.det = fm[b.filt] ? new BQ().set(fm[b.filt], b.f, b.q) : null;
        b.eq = [0, 1].map(()=>new BQ().set("peak", b.f, b.q, 0)); b.ms = 0; b.g2 = 0; b.lastG = 0; b.ca = coefMs(b.att); b.cr = coefMs(b.rel); }
      m.crms = coefMs(5);
    }
    if (m.kind === "mb3"){
      const lr = (t, f)=> [0, 1].map(()=>[new BQ().set(t, f, 0.7071), new BQ().set(t, f, 0.7071)]);
      m.xl = lr("lp", m.lmf); m.xh = lr("hp", m.lmf); m.ml = lr("lp", m.mhf); m.mh = lr("hp", m.mhf);
      m.ap = [0, 1].map(()=>new BQ().set("ap", m.mhf, 0.7071)); // banda de jos: all-pass-ul crossover-ului de sus (LR4 = AP2), ca suma sa ramana plata
      m.bmkL = m.bmk.map(linOf);
    }
    if (m.tr){ m.tr.eF = 0; m.tr.eS = 0; m.tr.g = 0; m.tr.cFa = coefMs(0.2); m.tr.cFr = coefMs(10 + 40 * (1 - m.tr.spd));
      m.tr.cSa = coefMs(8 + 30 * (1 - m.tr.spd)); m.tr.cSr = coefMs(60 + 200 * (1 - m.tr.spd)); m.tr.cg = coefMs(1); m.tr.gL = linOf(m.tr.gain); }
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
        case "deq2": {
          let gmax = 0; wA = sA; wB = sB;
          for (const b of m.bands){
            const dd = b.det ? b.det.run(d) : d;
            b.ms = m.crms * b.ms + (1 - m.crms) * dd * dd;
            const L = b.ms > 1e-20 ? 10 * Math.log10(2 * b.ms) : -200, over = b.low ? b.thr - L : L - b.thr;
            const target = Math.sign(b.g) * Math.min(Math.max(over, 0) * (1 - 1 / b.ratio), Math.abs(b.g));
            const c = Math.abs(target) > Math.abs(b.g2) ? b.ca : b.cr; b.g2 = c * b.g2 + (1 - c) * target;
            if ((i & 15) === 0 && Math.abs(b.g2 - b.lastG) > 0.05){ for (const q of b.eq){ const z1 = q.z1, z2 = q.z2; q.set("peak", b.f, b.q, b.g2); q.z1 = z1; q.z2 = z2; } b.lastG = b.g2; }
            wA = b.eq[0].run(wA); wB = st ? b.eq[1].run(wB) : wA;
            if (Math.abs(b.g2) > Math.abs(gmax)) gmax = b.g2;
            m.grB[m.bands.indexOf(b)] = b.g2;
          }
          g = gmax; break;
        }
        case "mb3": {
          // trei benzi: jos < lmf < mijloc < mhf < sus; fiecare cu compresorul ei, detectie legata L / R
          const split = (x, c)=>{ const lo0 = m.xl[c][1].run(m.xl[c][0].run(x)), rest = m.xh[c][1].run(m.xh[c][0].run(x));
            return [m.ap[c].run(lo0), m.ml[c][1].run(m.ml[c][0].run(rest)), m.mh[c][1].run(m.mh[c][0].run(rest))]; };
          const bA = split(sA, 0), bB = st ? split(sB, 1) : bA;
          wA = 0; wB = 0; let gmin = 0;
          for (let k = 0; k < 3; k++){
            const gk = this.stage(m.stages[k], Math.abs(bA[k]) >= Math.abs(bB[k]) ? bA[k] : bB[k]); if (gk < gmin) gmin = gk;
            const gl = linOf(gk) * m.bmkL[k]; wA += bA[k] * gl; wB += bB[k] * gl; if (gk < m.grB[k]) m.grB[k] = gk;
          }
          g = gmin; break;
        }
        case "warm": { wA = this.warm(sA, 0); wB = st ? this.warm(sB, 1) : wA; if (m.wmix < 0.999){ wA = sA + (wA - sA) * m.wmix; wB = sB + (wB - sB) * m.wmix; } break; } // WARMTH MIX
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
          if (m.tr){ // LMT: transient shaper (TRANS ON, TRANSIENTS, T SPEED, T GAIN)
            const T = m.tr, a = Math.max(Math.abs(wA), Math.abs(wB));
            T.eF = a > T.eF ? T.cFa * T.eF + (1 - T.cFa) * a : T.cFr * T.eF + (1 - T.cFr) * a;
            T.eS = a > T.eS ? T.cSa * T.eS + (1 - T.cSa) * a : T.cSr * T.eS + (1 - T.cSr) * a;
            const tr = Math.min(Math.max(dbOf(T.eF) - dbOf(T.eS), 0) / 10, 1);
            T.g = T.cg * T.g + (1 - T.cg) * T.amt * tr; const tl = linOf(T.g) * T.gL; wA *= tl; wB *= tl;
          }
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
      this.port.postMessage({gr:grMin < 0 ? grMin : grMax, inp:dbOf(pkI), out:dbOf(pkO), on:true, grB:m.grB ? m.grB.slice(0, m.kind === "deq2" ? 2 : 3) : null});
      if (m.kind === "mb3") m.grB.fill(0);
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
/* tipurile de filtru din SPEAKER MANAGER (WING): FLAT = fara filtru, BW6 / BW18 = ordin 1 / 3,
   BS12 / BS24 = Bessel (Q-urile si frecventele polilor, normate la -3 dB) */
const BESSEL_Q = {BS12:[[0.5773, 1.2720]], BS24:[[0.5219, 1.4192], [0.8055, 1.5912]]};
function cutChain(kind, type, f){
  if (type === "FLAT" || type === "OFF") return [];
  const k1 = kind === "lp" ? "lp1" : "hp1";
  if (type === "BW6") return [new BQ().set(k1, f)];
  if (type === "BW18") return [new BQ().set(k1, f), new BQ().set(kind, f, 1.0, 0)];
  if (BESSEL_Q[type]) return BESSEL_Q[type].map(([q, m])=>new BQ().set(kind, kind === "lp" ? f * m : f / m, q, 0));
  const q = cutQs(type) || [Math.SQRT1_2]; return q.map(x=>new BQ().set(kind, f, x, 0));
}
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
    /* TRANS: transformatoarele de intrare ale aparatului original, simulate:
       saturatie blanda (mai mult pe joase) si banda putin ingustata */
    this.trans = FXB(p, "trans");
    if (this.trans && !this.trF) this.trF = {hp:new BQ().set("hp1", 30), lp:new BQ().set("lp", 14000, 0.6), lo:new BQ().set("lp", 180, 0.707)};
    this.mix = FXP(p, "fxmix", 100) / 100;
  }
  proc(iL, iR, oL, oR, n){
    const L = this.lines, o = this.o, h = this.h, base = this.base, s8 = 1 / Math.sqrt(8);
    for (let i = 0; i < n; i++){
      let s = 0.5 * (iL[i] + iR[i]);
      if (this.trans){ const T = this.trF, x = T.hp.run(s), lo = T.lo.run(x); s = T.lp.run(x + 0.5 * (Math.tanh(2.5 * lo) / 2.5 - lo) + 0.04 * x * x); } // miezul satureaza pe joase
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
/* PATTERN L:R, ca in WING: "1/2:1", "1:9/8", ... (si vechile "4:3") */
function fxPat(v){
  const fr = (s)=>{ const m = /^\s*(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?\s*$/.exec(s); return m ? (+m[1]) / (+(m[2] || 1)) : NaN; };
  const p = String(v || "1:1").split(":"); if (p.length !== 2) return [1, 1];
  const a = fr(p[0]), b = fr(p[1]); return a > 0 && b > 0 ? [a, b] : [1, 1];
}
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
    // EQ-ul din *MASTER* e MACH EQ4 (aceleasi chei: sub, 40, 160, 650, 2k5, air, airm)
    const eqSt = eqFxStages("MACH4", p);
    this.eqOn = FXB(p, "eq_on") && eqSt.length > 0; this.eq = [bqChain(eqSt), bqChain(eqSt)];
    this.tOn = FXB(p, "t_on"); this.drv = Math.pow(10, FXP(p, "t_drv", 0) / 20);
    const spd = FXP(p, "t_spd", 15), bump = 25 + spd * 1.6;
    const tSt = [];
    if (FXB(p, "t_low")) tSt.push(["peak", bump, 1.2, 1.5]);
    if (FXB(p, "t_hi")) tSt.push(["hs", 9000 + spd * 150, 0.7, -1.5]);
    this.tEq = [bqChain(tSt), bqChain(tSt)];
    this.eOn = FXB(p, "e_on"); if (this.eOn){ this.enh = this.enh || new Enhancer(); this.enh.set(p, "e_"); }
    this.lOn = FXB(p, "l_on"); this.gin = Math.pow(10, FXP(p, "l_gin", 0) / 20);
    this.gout = Math.pow(10, FXP(p, "l_gout", 0) / 20) / (FXB(p, "l_again") ? this.gin : 1);
    this.knee = FXP(p, "l_knee", 3); this.sqz = FXP(p, "l_sqz", 0) / 100;
    this.env.set(Math.max(FXP(p, "l_att", 1), 0.05), Math.max(FXP(p, "l_rel", 200), 5));
    this.mix = FXP(p, "fxmix", 100) / 100;
  }
  proc(iL, iR, oL, oR, n){
    let gr = 0;
    for (let i = 0; i < n; i++){
      let l = iL[i], r = iR[i];
      if (this.tOn){ const d = this.drv; l = Math.tanh(l * d) / d; r = Math.tanh(r * d) / d; l = runChain(this.tEq[0], l); r = runChain(this.tEq[1], r); }
      if (this.eqOn){ l = runChain(this.eq[0], l); r = runChain(this.eq[1], r); }
      if (this.eOn){ this.enh.run(l, r); l = this.enh.l; r = this.enh.r; }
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
    this.sbcOn = FXB(p, "sbcon"); this.csbc = coefMs(2000 * Math.pow(0.02, Math.min(Math.max(FXP(p, "sbc", 5), 0), 10) / 10)); // 0 = 2 s ... 10 = 40 ms
    if (!this.sbcC) this.sbcC = new Float32Array(5); if (!this.sbcOn) this.sbcC.fill(0);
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
    const gb = this.gb || (this.gb = new Float32Array(5)), C = this.sbcC;
    for (let i = 0; i < n; i++){
      this.split(iL[i], 0, bl); this.split(iR[i], 1, br);
      let yl = 0, yr = 0, gs = 0, gn = 0;
      for (let b = 0; b < 5; b++){
        const B = this.b[b]; if (B.byp) continue;
        const v = Math.max(Math.abs(bl[b]), Math.abs(br[b]));
        this.ms[b] = this.crms * this.ms[b] + (1 - this.crms) * v * v;
        const L = this.ms[b] > 1e-20 ? 10 * Math.log10(2 * this.ms[b]) : -200, over = L - B.thr;
        const t = over > 3 ? -over * (1 - 1 / this.ratio) : over > -3 ? -((over + 3) * (over + 3)) / 12 * (1 - 1 / this.ratio) : 0;
        gb[b] = this.env[b].run(t); gs += gb[b]; gn++;
      }
      // SBC: benzile comprimate mai mult decat media sunt eliberate, celelalte coborate (echilibrul spectral ramane)
      if (this.sbcOn && gn){ const m = gs / gn; for (let b = 0; b < 5; b++) if (!this.b[b].byp) C[b] = this.csbc * C[b] + (1 - this.csbc) * (m - gb[b]) * 0.7; }
      for (let b = 0; b < 5; b++){
        const B = this.b[b];
        if (B.byp){ yl += bl[b]; yr += br[b]; continue; }
        const g = gb[b] + (this.sbcOn ? C[b] : 0); if (g < grs[b]) grs[b] = g;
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
    const fm = {BP:"bp", LP:"lp", HP:"hp", LP6:"lp1", LP12:"lp", HP6:"hp1", HP12:"hp"}, dfl = String((p && p.deqfilt) || "BP");
    this.det = dfl === "OFF" ? {run:(x)=>x} : new BQ().set(fm[dfl] || "bp", this.df, this.dq, 0); // OFF = detectie pe tot semnalul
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
    const fr = {LO:70, LOW:70, MID:130, HI:250, HIGH:250}[(p && p.rng) || "MID"] || 130;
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
    this.hz = [new BQ().set("hp1", f), new BQ().set("hp1", f)]; this.zf = FXP(p, "zero", 0) / 100; // ZERO FILL: panta mai blanda, umple zona de sub TUNE
    this.drive = 1 + FXP(p, "hrm", 40) / 100 * 8; this.odd = 0.5 - FXP(p, "tmb", 0) / 100; this.even = 1 - this.odd;
    this.amt = FXP(p, "mix", 30) / 100; this.solo = FXB(p, "solo");
    this.mix = FXP(p, "fxmix", 100) / 100;
  }
  one(x, c){ const h0 = this.hp[c].run(x), hz = this.hz[c].run(x), h = h0 + this.zf * (hz - h0), d = this.drive; const e = this.odd * Math.tanh(d * h) / d + this.even * Math.abs(h) * 0.5; return this.hp2[c].run(e) * 2; }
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
function bqDb(q, f){ // raspunsul unui BQ la frecventa f, in dB
  const w = 2 * Math.PI * f / sampleRate, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
  const nr = q.b0 + q.b1 * c1 + q.b2 * c2, ni = -(q.b1 * s1 + q.b2 * s2), dr = 1 + q.a1 * c1 + q.a2 * c2, di = -(q.a1 * s1 + q.a2 * s2);
  return 10 * Math.log10((nr * nr + ni * ni) / Math.max(dr * dr + di * di, 1e-30));
}
/* TRUE: benzile vecine se suprapun; castigurile se corecteaza iterativ pana
   cand raspunsul in centrul fiecarei benzi e chiar pozitia faderului */
let geqTrueMemo = {k:"", g:null};
function geqTrue(tgt){
  const key = tgt.map(v=>v.toFixed(2)).join(","); if (geqTrueMemo.k === key) return geqTrueMemo.g;
  const F = GEQ_BANDS.map(b=>b[1]), g = tgt.slice(), q = F.map(()=>new BQ());
  for (let it = 0; it < 12; it++){
    F.forEach((f, j)=>q[j].set("peak", f, 4.32, g[j]));
    for (let i = 0; i < F.length; i++){ let r = 0; for (let j = 0; j < F.length; j++) if (Math.abs(g[j]) > 0.001) r += bqDb(q[j], F[i]); g[i] = Math.min(Math.max(g[i] + 0.8 * (tgt[i] - r), -24), 24); }
  }
  geqTrueMemo = {k:key, g}; return g;
}
function geqStages(p){
  const tgt = GEQ_BANDS.map(([k])=>FXP(p, k, 0));
  const g = /^TRU/.test(String((p && p.type) || "STD").toUpperCase()) && tgt.some(v=>Math.abs(v) > 0.01) ? geqTrue(tgt) : tgt;
  const st = GEQ_BANDS.map(([k, f], i)=>["peak", f, 4.32, g[i]]).filter(s=>Math.abs(s[3]) > 0.01);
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
/* =====================================================================
   v6.0 — restul modelelor din rack-ul FX al WING (anexa FX din WING
   Remote Protocols 3.0.6). Cheile parametrilor sunt exact cele din .snap.
   Sunetul e o aproximare a aparatelor (FDN pentru reverburi, linii de
   intarziere modulate, filtre, saturatie), nu DSP-ul Behringer.
   ===================================================================== */
const FXS = (p, k, d)=> (p && p[k] !== undefined && p[k] !== null) ? String(p[k]) : d;
const clamp01 = (x)=> x < 0 ? 0 : x > 1 ? 1 : x;
const nrm01 = (x, a, b)=> clamp01((x - a) / (b - a));
/* LFO: ph in [0, 1) -> -1..1 */
function lfoV(ph, w){
  switch (w){
    case "TRI": return 1 - 4 * Math.abs(ph - 0.5);
    case "SAW+": return 2 * ph - 1;
    case "SAW-": case "RMP": return 1 - 2 * ph;
    case "SQU": return ph < 0.5 ? 1 : -1;
    default: return Math.sin(2 * Math.PI * ph);
  }
}
/* triunghi cu varful mutat (WAVE -50..50 la PHASER / PANNER) */
function skewTri(ph, s){ ph -= Math.floor(ph); return ph < s ? -1 + 2 * ph / s : 1 - 2 * (ph - s) / (1 - s); }
/* urmaritor de plic cu attack / hold / release (ms) */
class EnvF {
  constructor(){ this.e = 0; this.h = 0; this.set(10, 0, 100); }
  set(a, h, r){ this.ca = coefMs(Math.max(a, 0.05)); this.cr = coefMs(Math.max(r, 1)); this.hn = Math.round(Math.max(h, 0) * sampleRate / 1000); return this; }
  run(x){
    const a = Math.abs(x);
    if (a > this.e){ this.e = this.ca * this.e + (1 - this.ca) * a; this.h = this.hn; }
    else if (this.h > 0) this.h--;
    else this.e = this.cr * this.e + (1 - this.cr) * a;
    return this.e;
  }
}
/* schimbator de ton cu doua ferestre care se suprapun (ca la PCORR) */
class PShift {
  constructor(winMs){ this.W = Math.round(sampleRate * (winMs || 40) / 1000); this.d = new DLine(this.W + 8); this.ph = 0; this.r = 1; }
  run(x){
    this.d.write(x);
    const W = this.W; this.ph += 1 - this.r; if (this.ph >= W) this.ph -= W; if (this.ph < 0) this.ph += W;
    const p1 = this.ph + 2, p2 = (this.ph + W / 2) % W + 2, w1 = Math.sin(Math.PI * this.ph / W) ** 2;
    return this.d.read(p1) * w1 + this.d.read(p2) * (1 - w1);
  }
}
/* all-pass de ordinul 1 */
class AP1 {
  constructor(){ this.x1 = 0; this.y1 = 0; this.a = 0; }
  run(x){ const y = this.a * x + this.x1 - this.a * this.y1; this.x1 = x; this.y1 = y; return y; }
}
/* filtru state-variable (TPT): lp / bp / hp / notch din aceeasi trecere */
class Svf {
  constructor(){ this.ic1 = 0; this.ic2 = 0; this.lp = 0; this.bp = 0; this.hp = 0; this.set(1000, 0.707); }
  set(f, q){ const g = Math.tan(Math.PI * Math.min(Math.max(f, 10), sampleRate * 0.45) / sampleRate); this.k = 1 / Math.max(q, 0.1);
    this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2; }
  run(v0){
    const v3 = v0 - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2;
    this.lp = v2; this.bp = v1; this.hp = v0 - this.k * v1 - v2; return v2;
  }
}
const fxMix = (p)=> FXP(p, "fxmix", 100) / 100;

/* ---------- reverburile (FDN cu 8 linii, ca V-REV, plus reflexii timpurii,
   ecouri si particularitatile fiecarui model) */
const REV_N = [1031, 1327, 1523, 1801, 2053, 2311, 2633, 2903];
const REV_ER = [[4.3, 0.84], [7.9, -0.75], [11.7, 0.66], [17.3, -0.55], [23.1, 0.46], [31.7, -0.36], [41.9, 0.28], [53.3, -0.2]];
/* VSS3 ER TYPE: 24 de modele de reflexii timpurii; fiecare = cat de mare e
   spatiul (x timpii din REV_ER), cat de neregulat (rnd) si cat de dens (g) */
const VSS_ER = {ROYAL:[1, 0, 1], THEATRE:[1.3, 0.25, 0.95], CHURCH:[2.2, 0.35, 0.8], GAS:[1.6, 0.4, 0.9], CONCERT:[1.8, 0.25, 0.9], ROYAL2:[1.1, 0.15, 1],
  "V1-NEAR":[0.6, 0.2, 1.05], "V2-HARD":[0.8, 0.3, 1.15], "V3-SPREAD":[1.2, 0.5, 0.9], "V4-BUILD":[1, 0.35, 0.85], "V5-RANDOM":[1, 0.8, 0.95], SLAP:[1.5, 0.1, 0.7],
  CAR:[0.25, 0.3, 1.1], PHONEBTH:[0.2, 0.25, 1.2], BATHROOM:[0.35, 0.3, 1.2], CONFRM9:[0.5, 0.25, 1], CONFRM30:[0.9, 0.25, 0.95], GARAGE:[1.7, 0.3, 1.05],
  SWIMSTDM:[1.9, 0.3, 1.05], AIRPORT:[2.5, 0.45, 0.75], STREET:[1.4, 0.55, 0.7], ALLEY:[1.1, 0.4, 0.95], PIAZA:[1.8, 0.5, 0.75], FOREST:[1.6, 0.7, 0.55]};
function vssEr(type){
  const t = VSS_ER[type] || VSS_ER.ROYAL, keys = Object.keys(VSS_ER); let seed = keys.indexOf(type) * 7919 + 17;
  const rnd = ()=>{ seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return REV_ER.map(([ms, g], k)=>[ms * t[0] * (1 + t[1] * (rnd() - 0.5)), g * t[2] * (1 + t[1] * (rnd() - 0.5)) * (type === "SLAP" && k ? 0.45 : 1)]);
}
const VSS_MOD = {A:[1, 1, 1.37], B:[0.6, 1.4, 1.61], C:[1.5, 0.7, 1.13], D:[0.8, 1, 2.03], E:[2.2, 0.5, 1.29], F:[0.4, 1.8, 1.71]}; // MOD TYPE: viteza, adancime, a doua faza
class FxRev {
  constructor(mdl){
    this.mdl = mdl || "HALL"; const k = sampleRate / 48000, fs = sampleRate;
    this.base = REV_N.map(n=>n * k);
    this.lines = this.base.map(n=>new DLine(n * 2.2 + 64 * k + 8));
    this.lo = this.base.map(()=>new OnePole(250)); this.hi = this.base.map(()=>new OnePole(5000)); this.mx = this.base.map(()=>new OnePole(800));
    this.gL = new Float32Array(8); this.gM = new Float32Array(8); this.gH = new Float32Array(8); this.gLM = new Float32Array(8); this.gHM = new Float32Array(8);
    this.o = new Float32Array(8); this.h = new Float32Array(8);
    this.pre = new DLine(fs * 0.26); this.erD = new DLine(fs * 0.6);
    this.ap = [142, 107, 379, 277].map(n=>({d:new DLine(Math.round(n * k) + 4), n:Math.round(n * k)}));
    this.ph = 0; this.ph2 = 0.3; this.gate = 0; this.gcnt = 0; this.genv = new EnvF().set(0.5, 0, 30);
    if (/^(ROOM|CHAMBER|PLATE|CONCERT)$/.test(this.mdl)) this.ech = [new DLine(fs * 1.25), new DLine(fs * 1.25)];
    if (this.mdl === "DEL/REV") this.dl = new DLine(fs * 3.05);
    if (this.mdl === "SHIMMER"){ this.ps = new PShift(80); this.ps.r = 2; this.shF = 0; this.shHp = new BQ().set("hp", 250, 0.7); }
    this.set({});
  }
  set(p){
    const m = this.mdl, fs = sampleRate, v = (k, d)=> FXP(p, k, d);
    let sc = 1, dcy = v("dcy", 2), lm = 1, hm = 0.5, xl = 250, xh = 5000, diff = 0.62, md = 0.3, mr = 0.7, wid = 0.8, er = 0.25, tail = 1, erS = 1;
    let four = null, xm = 800, erTab = REV_ER, erPdL = null, erPdR = null, erPost = null, balE = 0, balR = 0, ph2r = 1.37, erAdd = false;
    let lc = v("lc", 20), hc = v("hc", 18000);
    const oq = [];
    switch (m){
      case "HALL": sc = 0.7 + nrm01(v("size", 60), 0, 100); lm = v("mult", 1.2); xh = v("damp", 6000); hm = 0.35;
        diff = 0.45 + 0.3 * nrm01(v("diff", 20), 1, 30); mr = 0.2 + 1.5 * nrm01(v("mspd", 40), 0, 100);
        wid = 0.5 + 0.5 * nrm01(v("sprd", 25), 0, 50); er = 0.3 * (1 - 0.7 * nrm01(v("shp", 25), 0, 50)); break;
      case "ROOM": case "CHAMBER": case "PLATE":
        sc = 0.35 + 1.25 * nrm01(v("size", 25), 4, 76); lm = v("mult", 1); xh = v("damp", 8000); hm = m === "PLATE" ? 0.55 : 0.35;
        diff = 0.45 + 0.3 * nrm01(v("diff", 60), 0, 100); mr = 0.3 + 1.5 * nrm01(v("spin", 30), 0, 100); wid = 0.5 + 0.5 * nrm01(v("sprd", 25), 0, 50);
        er = m === "PLATE" ? 0.15 * (1 - nrm01(v("att", 50), 0, 100)) : 0.05 + 0.45 * nrm01(v("shp", 100), 0, 250); break;
      case "CONCERT": sc = 0.9 + 1.1 * nrm01(v("size", 50), 20, 76); lm = v("mult", 1.2); xh = v("damp", 6000); hm = 0.35;
        diff = 0.45 + 0.3 * nrm01(v("diff", 10), 1, 16); md = 0.3 + 1.2 * nrm01(v("depth", 30), 0, 100) + 2 * nrm01(v("crs", 20), 1, 100);
        mr = 0.3 + 1.2 * nrm01(v("spin", 30), 0, 100); wid = 0.5 + 0.5 * nrm01(v("sprd", 30), 0, 50); er = 0.25 * (1 - 0.7 * nrm01(v("shp", 25), 0, 50)); break;
      case "AMBI": sc = 0.25 + 1.15 * nrm01(v("size", 20), 2, 100); xh = v("damp", 9000); hm = 0.4; diff = 0.45 + 0.3 * nrm01(v("diff", 20), 1, 30);
        mr = 0.2 + 1.5 * nrm01(v("mod", 30), 1, 100); er = 0.6; tail = 1.2 * nrm01(v("tail", 40), 0, 100); break;
      case "V-ROOM": sc = 0.35 + 0.95 * nrm01(v("size", 20), 0, 50); lm = v("lmult", 1); hm = v("hmult", 0.6); xh = 4000;
        diff = 0.45 + 0.3 * nrm01(v("dens", 20), 1, 30); er = 0.7 * nrm01(v("erlvl", 50), 0, 100); oq.push(["gain", 1000, 1, v("lvl", 0)]);
        erPdL = v("erl", 20); erPdR = v("err", 25); erAdd = FXB(p, "add"); break; // ER DLY L / R; ADD = reflexiile intra si in coada
      case "V-PLATE": { sc = 0.6; const c = v("col", 0) / 20; hm = 0.5 + 0.35 * c; lm = 1 - 0.35 * c; xh = 4000; diff = 0.7; er = 0; hc = 16000; break; }
      case "BPLATE": sc = 0.5 + 0.9 * nrm01(v("size", 50), 0, 100); lm = v("mult", 1); xl = v("xover", 250); xh = v("damp", 8000); hm = 0.45;
        diff = 0.45 + 0.3 * nrm01(v("diff", 20), 1, 30); md = 0.2 + 2.5 * nrm01(v("mdep", 20), 1, 50); mr = 0.2 + 1.8 * nrm01(v("mspd", v("msdp", 30)), 0, 100); er = 0.05; break;
      case "GATED": sc = 0.5; dcy = 1.6; xh = 7000; hm = 0.6; diff = 0.45 + 0.3 * nrm01(v("diff", 60), 0, 100); wid = 0.5 + 0.5 * nrm01(v("sprd", 30), 0, 50);
        er = 0.15 + 0.3 * nrm01(v("dens", 80), 0, 100); oq.push(["hs", v("hsf", v("hfs", 6000)), 0.7, v("hsg", -6)]); break;
      case "DEL/REV": sc = 0.4 + 1.1 * nrm01(v("size", 50), 2, 100); xh = v("damp", 7000); hm = 0.35; lc = v("rlc", 80); hc = 18000; er = 0.1; break;
      case "SHIMMER": sc = 0.6 + 1.4 * nrm01(v("size", 30), 2, 50); xh = 3500; hm = 1 - 0.8 * nrm01(v("damp", 40), 0, 100); er = 0; diff = 0.7; break;
      case "VSS3": { const mid = Math.max((v("lmdcy", 1) + v("hmdcy", 0.9)) / 2, 0.1);
        dcy = v("dcy", 2) * mid; lm = v("ldcy", 1.2) / mid; hm = v("hdcy", 0.6) / mid; xl = v("lxo", 200); xh = v("hxo", 5000);
        four = [v("lmdcy", 1) / mid, v("hmdcy", 0.9) / mid]; xm = Math.min(Math.max(v("mxo", 800), xl * 1.2), xh / 1.2); // 4 benzi: LO / LM / HM / HI
        sc = 0.6 + 0.9 * nrm01(dcy, 0.1, 8); hc = v("hcut", 15000); lc = 20;
        diff = 0.5 + 0.25 * nrm01(v("diff", 0), -50, 50); md = 0.2 + 2 * nrm01(v("mwid", 100), 0, 200); mr = 0.7 * Math.pow(2, v("mrate", 0) / 50);
        wid = {NARROW:0.3, NORMAL:0.7, WIDE:0.9, "X-WIDE":1}[FXS(p, "rvwid", FXS(p, "rvwide", "NORMAL"))] || 0.7;
        er = 0.5 * linOf(v("erlvl", -6)); erS = {SML:0.5, MED:1, LRG:1.8}[FXS(p, "ersize", "MED")] || 1; tail = linOf(v("rvlvl", 0));
        if (v("lsdmp", 0) < 0) oq.push(["ls", v("lshv", 80), 0.7, v("lsdmp", 0)]);
        if (Math.abs(v("hsoft", 0)) > 0.5) oq.push(["hs", xh, 0.5, -v("hsoft", 0) / 50 * 6]); // HI SOFT: inaltele cozii mai moi / mai taioase
        // REV TYPE: caracterul cozii
        const rt = FXS(p, "rvtype", "SMOOTH");
        if (rt === "SMOOTH"){ diff += 0.08; md *= 0.8; } else if (rt === "ALIVE"){ md *= 1.6; mr *= 1.3; } else if (rt === "FAST"){ diff -= 0.12; sc *= 0.85; }
        else if (rt === "X-WIDE") wid = 1; else if (rt === "ALIVE2"){ md *= 2.2; mr *= 1.6; }
        const mt = VSS_MOD[FXS(p, "mtype", "A")] || VSS_MOD.A; mr *= mt[0]; md *= mt[1]; ph2r = mt[2];
        // ER: TYPE / POS / BAL / LO CUT / COLOR
        erTab = vssEr(FXS(p, "ertype", "ROYAL"));
        const dist = FXS(p, "erpos", "NEAR") === "DIST", col = v("ercol", 0);
        if (dist){ er *= 0.6; erS *= 1.15; }
        erPost = [["hp", v("erlc", 60), 0.707, 0], ...(dist ? [["lp", 6000, 0.707, 0]] : []), ...(Math.abs(col) > 0.5 ? [["hs", 2500, 0.6, col / 40 * 6], ["ls", 300, 0.6, -col / 40 * 3]] : [])];
        balE = v("erbal", 0) / 100; balR = v("rvbal", 0) / 100; break; }
    }
    this.frz = m === "V-ROOM" && FXB(p, "frz");
    const g = (len, t)=> this.frz ? 1 : Math.pow(10, -3 * len / (fs * Math.max(t, 0.05)));
    this.sc = sc;
    this.four = !!four;
    this.base.forEach((n, k)=>{ const len = n * sc; this.gL[k] = Math.min(g(len, dcy * lm), 0.9995); this.gM[k] = Math.min(g(len, dcy), 0.9995); this.gH[k] = Math.min(g(len, dcy * hm), 0.9995);
      this.gLM[k] = four ? Math.min(g(len, dcy * four[0]), 0.9995) : this.gM[k]; this.gHM[k] = four ? Math.min(g(len, dcy * four[1]), 0.9995) : this.gM[k];
      if (this.frz){ this.gL[k] = this.gM[k] = this.gH[k] = this.gLM[k] = this.gHM[k] = 1; } this.lo[k].setF(xl); this.hi[k].setF(Math.max(xh, xl * 1.5)); this.mx[k].setF(xm); });
    this.ph2r = ph2r; this.erAdd = erAdd;
    const bl = (b)=>[Math.min(1, 1 - b), Math.min(1, 1 + b)]; this.balE = bl(balE); this.balR = bl(balR);
    this.erF = erPost ? [bqChain(erPost), bqChain(erPost)] : null;
    this.dg = diff; this.md = md * 8 * fs / 48000; this.mr = mr; this.wid = wid; this.erL = er; this.tail = tail;
    this.pd = Math.max(1, (m === "VSS3" ? v("rvpdly", 20) : v("pdel", 10)) * fs / 1000);
    const erPd = m === "VSS3" ? v("erpdly", 10) * fs / 1000 : this.pd, mxE = fs * 0.58;
    const pdL = erPdL != null ? erPdL * fs / 1000 : erPd, pdR = erPdR != null ? erPdR * fs / 1000 : erPd;
    this.tL = erTab.map(([ms, gg])=>[Math.min(pdL + ms * sc * erS * fs / 1000, mxE), gg]);
    this.tR = erTab.map(([ms, gg])=>[Math.min(pdR + ms * 1.13 * sc * erS * fs / 1000, mxE), -gg]);
    this.lcI = new BQ().set("hp", lc, 0.707); this.hcI = new BQ().set("lp", Math.min(hc, 20000), 0.707);
    this.oq = oq.length ? [bqChain(oq), bqChain(oq)] : null;
    this.ec = null;
    if (this.ech){
      const t = (k)=> v(k, 0) * fs / 1000;
      const e = m === "ROOM" || m === "PLATE" ? [t("ecl"), t("ecr"), v("efl", 0) / 100, v("efr", 0) / 100, 0.5, 0.5]
        : m === "CHAMBER" ? [t("ecl"), t("ecr"), 0, 0, linOf(v("ell", -144)), linOf(v("elr", -144))]
        : [t("rfl"), t("rfr"), 0, 0, linOf(v("rfll", -144)), linOf(v("rflr", -144))];
      if (e[0] < fs / 1000) e[4] = 0; if (e[1] < fs / 1000) e[5] = 0;
      if (e[4] > 1e-4 || e[5] > 1e-4) this.ec = e;
    }
    if (this.dl){ this.dT = Math.max(v("time", 375) * fs / 1000, 1); this.dFb = v("feed", 30) / 100 * 0.98; this.dLp = new OnePole(v("fhc", 1500));
      this.dLvl = v("dly", 50) / 100; this.d2r = v("d2r", 40) / 100; this.i2r = v("i2r", 50) / 100; }
    if (this.ps){ this.shG = 0.3 * nrm01(v("shim", 40), 0, 100); this.shSh = new BQ().set("hs", 3000, 0.7, 6 * nrm01(v("shine", 40), 0, 100)); }
    this.gated = m === "GATED";
    if (this.gated){ this.gHold = Math.max(v("dcy", 0.35), 0.05) * fs; this.gA = 1 - Math.exp(-1 / (Math.max(v("att", 10), 1) * fs / 1000)); this.gR = 1 - Math.exp(-1 / (0.008 * fs)); }
    this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    const L = this.lines, o = this.o, h = this.h, base = this.base, s8 = 1 / Math.sqrt(8), sc = this.sc, md = this.md, mix = this.mix;
    const dph = this.mr / sampleRate, gL = this.gL, gM = this.gM, gH = this.gH, lo = this.lo, hi = this.hi, dg = this.dg;
    const wa = (1 + this.wid) / 2, wb = (1 - this.wid) / 2, tL = this.tL, tR = this.tR, erL = this.erL, tail = this.tail;
    for (let i = 0; i < n; i++){
      let s = this.frz ? 0 : 0.5 * (iL[i] + iR[i]);
      s = this.hcI.run(this.lcI.run(s));
      let dOut = 0;
      if (this.dl){ dOut = this.dl.read(this.dT); this.dl.write(s + this.dLp.lp(dOut) * this.dFb); }
      let el = 0, eR = 0;
      if (erL > 0){ this.erD.write(s); for (let k = 0; k < 8; k++){ el += this.erD.read(tL[k][0]) * tL[k][1]; eR += this.erD.read(tR[k][0]) * tR[k][1]; }
        if (this.erF){ el = runChain(this.erF[0], el); eR = runChain(this.erF[1], eR); } el *= this.balE[0]; eR *= this.balE[1]; }
      let x = this.dl ? s * this.i2r + dOut * this.d2r : s;
      if (this.erAdd) x += 0.5 * (el + eR) * erL; // V-ROOM ADD: reflexiile hranesc si coada
      const pd = this.pre.read(this.pd); this.pre.write(x); x = pd;
      if (this.ps) x += this.shF;
      for (const q of this.ap){ const z = q.d.readI(q.n); const w = x + dg * z; q.d.write(w); x = z - dg * w; }
      this.ph += dph; if (this.ph >= 1) this.ph -= 1;
      this.ph2 += dph * this.ph2r; if (this.ph2 >= 1) this.ph2 -= 1;
      const m0 = md * Math.sin(6.283185307 * this.ph), m1 = md * Math.sin(6.283185307 * this.ph2);
      for (let k = 0; k < 8; k++){
        const d = base[k] * sc + (k === 0 ? m0 : k === 3 ? m1 : k === 5 ? -m0 : k === 6 ? -m1 : 0) + md + 2;
        const y = L[k].read(d);
        const l = lo[k].lp(y), r = y - l, hh = r - hi[k].lp(r);
        if (this.four){ const mid = r - hh, lm = this.mx[k].lp(mid); o[k] = y; h[k] = gL[k] * l + this.gLM[k] * lm + this.gHM[k] * (mid - lm) + gH[k] * hh; continue; }
        o[k] = y; h[k] = gL[k] * l + gM[k] * (r - hh) + gH[k] * hh;
      }
      for (let st = 1; st < 8; st <<= 1) for (let a = 0; a < 8; a += st << 1) for (let b = a; b < a + st; b++){ const u = h[b], w = h[b + st]; h[b] = u + w; h[b + st] = u - w; }
      for (let k = 0; k < 8; k++) L[k].write(h[k] * s8 + (k & 1 ? -x : x) * 0.6);
      let wl = (o[0] - o[2] + o[4] - o[6]) * 0.5 * tail * this.balR[0], wr = (o[1] - o[3] + o[5] - o[7]) * 0.5 * tail * this.balR[1];
      if (this.gated){
        if (Math.abs(s) > 0.01) this.gcnt = this.gHold;
        const tg = this.gcnt > 0 ? 1 : 0; if (this.gcnt > 0) this.gcnt--;
        this.gate += (tg - this.gate) * (tg > this.gate ? this.gA : this.gR);
        wl *= this.gate; wr *= this.gate;
      }
      if (this.ps){ const t = this.ps.run(0.5 * (wl + wr)); this.shF = Math.tanh(this.shSh.run(this.shHp.run(t)) * this.shG); wl += this.shF * 0.5; wr += this.shF * 0.5; }
      let ol = wa * wl + wb * wr + el * erL, or = wa * wr + wb * wl + eR * erL;
      if (this.ec){ const e = this.ec, xl = this.ech[0].read(Math.max(e[0], 1)), xr = this.ech[1].read(Math.max(e[1], 1));
        this.ech[0].write(ol + xl * e[2]); this.ech[1].write(or + xr * e[3]); ol += xl * e[4]; or += xr * e[5]; }
      if (this.dl){ ol += dOut * this.dLvl; or += dOut * this.dLvl; }
      if (this.oq){ ol = runChain(this.oq[0], ol); or = runChain(this.oq[1], or); }
      oL[i] = iL[i] * (1 - mix) + ol * mix; oR[i] = iR[i] * (1 - mix) + or * mix;
    }
  }
}
/* ---------- REVERSE: coada care creste si se taie (linie cu prize care cresc) */
class FxRevRev {
  constructor(){ const k = sampleRate / 48000; this.d = new DLine(sampleRate * 1.3); this.ap = [142, 107, 379].map(n=>({d:new DLine(Math.round(n * k) + 4), n:Math.round(n * k)})); this.set({}); }
  set(p){
    const fs = sampleRate, len = Math.max(FXP(p, "dcy", 0.6), 0.1) * fs, N = 24, pd = FXP(p, "pdel", 0) * fs / 1000;
    const ex = 0.5 + 3 * nrm01(FXP(p, "rise", 30), 4, 50), sp = nrm01(FXP(p, "sprd", 50), 0, 100);
    this.n = N; this.tt = new Float32Array(N); this.gl = new Float32Array(N); this.gr = 0; this.gR = new Float32Array(N);
    let sum = 0; const g = [];
    for (let k = 0; k < N; k++){ const t = (k + 0.5 + 0.35 * Math.sin(k * 12.9898)) / N; g.push(Math.pow(t, ex)); this.tt[k] = Math.min(pd + 4 + t * len, this.d.n - 4); sum += g[k] * g[k]; }
    const nm = 1.2 / Math.sqrt(sum);
    for (let k = 0; k < N; k++){ const side = k & 1 ? 1 : -1; this.gl[k] = g[k] * nm * (1 - side * sp) / 2 * 1.4; this.gR[k] = g[k] * nm * (1 + side * sp) / 2 * 1.4; }
    this.dg = 0.3 + 0.4 * nrm01(FXP(p, "diff", 20), 0, 30);
    this.lc = new BQ().set("hp", FXP(p, "lc", 80), 0.707);
    const sh = [["hs", FXP(p, "hsf", FXP(p, "hfs", 6000)), 0.7, FXP(p, "hsg", -6)]]; this.sh = [bqChain(sh), bqChain(sh)];
    this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    const N = this.n, tt = this.tt, gl = this.gl, gR = this.gR, dg = this.dg, mix = this.mix;
    for (let i = 0; i < n; i++){
      let x = this.lc.run(0.5 * (iL[i] + iR[i]));
      for (const q of this.ap){ const z = q.d.readI(q.n); const w = x + dg * z; q.d.write(w); x = z - dg * w; }
      this.d.write(x);
      let l = 0, r = 0;
      for (let k = 0; k < N; k++){ const y = this.d.read(tt[k]); l += y * gl[k]; r += y * gR[k]; }
      l = runChain(this.sh[0], l); r = runChain(this.sh[1], r);
      oL[i] = iL[i] * (1 - mix) + l * mix; oR[i] = iR[i] * (1 - mix) + r * mix;
    }
  }
}
/* ---------- SPRING: trei arcuri (linie + lant de all-pass dispersiv) */
class FxSpring {
  constructor(){
    const fs = sampleRate; this.len = [0.0371, 0.0433, 0.0517].map(t=>t * fs);
    this.dl = this.len.map(l=>new DLine(l + 8)); this.disp = this.len.map(()=>Array.from({length:8}, ()=>new AP1()));
    this.lp = this.len.map(()=>new OnePole(4200)); this.hp = this.len.map(()=>new BQ().set("hp", 120, 0.707)); this.y = [0, 0, 0];
    this.set({});
  }
  set(p){
    const fs = sampleRate, dcy = Math.max(FXP(p, "dcy", 2.5), 0.2), dens = nrm01(FXP(p, "dens", 15), 1, 30);
    this.g = this.len.map(l=>Math.pow(10, -3 * l / (fs * dcy)) * 0.98);
    const a = -0.5 - 0.3 * dens; for (const c of this.disp) for (const q of c) q.a = a;
    const t = [["ls", 300, 0.7, (FXP(p, "low", 25) - 25) / 25 * 9], ["hs", 3000, 0.7, (FXP(p, "high", 25) - 25) / 25 * 9]];
    this.tone = [bqChain(t), bqChain(t)];
    this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    const mix = this.mix;
    for (let i = 0; i < n; i++){
      const s = 0.5 * (iL[i] + iR[i]);
      for (let k = 0; k < 3; k++){
        let z = this.dl[k].read(this.len[k]);
        for (const q of this.disp[k]) z = q.run(z);
        z = this.lp[k].lp(z); this.y[k] = z;
        this.dl[k].write(s * 0.5 + this.hp[k].run(z) * this.g[k]);
      }
      const l = runChain(this.tone[0], this.y[0] + 0.6 * this.y[2]), r = runChain(this.tone[1], this.y[1] - 0.6 * this.y[2]);
      oL[i] = iL[i] * (1 - mix) + l * mix; oR[i] = iR[i] * (1 - mix) + r * mix;
    }
  }
}

/* ---------- TAP-DL (UltraTap): REPEATS prize egale pe TIME, panoramate dupa MODE */
class FxTapDl {
  constructor(){ this.d = new DLine(sampleRate * 4.7); this.ap = [0, 1].map(c=>[113, 337].map(nn=>({d:new DLine(nn + c * 17 + 4), n:nn + c * 17}))); this.set({}); }
  set(p){
    const fs = sampleRate, rep = Math.round(Math.min(Math.max(FXP(p, "rep", 4), 1), 16));
    const T = FXP(p, "time", 500) * fxFact(FXS(p, "fact", "1")) * fs / 1000, pd = FXP(p, "pdel", 0) * fs / 1000;
    const slp = FXP(p, "slp", -3), mode = FXS(p, "mode", "SPREAD"), w = FXP(p, "wid", 60) / 100;
    this.n = rep; this.tt = new Float32Array(rep); this.gl = new Float32Array(rep); this.gR = new Float32Array(rep);
    const gs = []; for (let k = 0; k < rep; k++) gs.push(linOf(slp * 4 * (rep > 1 ? k / (rep - 1) : 0)));
    const mx = Math.max(...gs);
    for (let k = 0; k < rep; k++){
      const u = rep > 1 ? k / (rep - 1) : 0, sg = k & 1 ? 1 : -1;
      const pan = w * (mode === "MOVE" ? -1 + 2 * u : mode === "JUMP" ? sg : mode === "FOCUS" ? sg * (1 - u) : sg * u);
      const g = gs[k] / mx * 0.8, a = (pan + 1) * Math.PI / 4;
      this.tt[k] = Math.min(pd + T * (k + 1) / rep, this.d.n - 4); this.gl[k] = g * Math.cos(a) * Math.SQRT2; this.gR[k] = g * Math.sin(a) * Math.SQRT2;
    }
    this.dg = 0.7 * nrm01(FXP(p, "diff", 0), 0, 100);
    this.f = [new BQ().set("hp", FXP(p, "lc", 20), 0.707), new BQ().set("lp", FXP(p, "hc", 20000), 0.707)];
    this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    const N = this.n, tt = this.tt, gl = this.gl, gR = this.gR, dg = this.dg, mix = this.mix;
    for (let i = 0; i < n; i++){
      this.d.write(runChain(this.f, 0.5 * (iL[i] + iR[i])));
      let l = 0, r = 0;
      for (let k = 0; k < N; k++){ const y = this.d.read(tt[k]); l += y * gl[k]; r += y * gR[k]; }
      if (dg > 0.01){
        for (const q of this.ap[0]){ const z = q.d.readI(q.n); const w = l + dg * z; q.d.write(w); l = z - dg * w; }
        for (const q of this.ap[1]){ const z = q.d.readI(q.n); const w = r + dg * z; q.d.write(w); r = z - dg * w; }
      }
      oL[i] = iL[i] * (1 - mix) + l * mix; oR[i] = iR[i] * (1 - mix) + r * mix;
    }
  }
}
/* ---------- TAPE-DL / OILCAN / BBD-DL: ecou cu saturatie, ton in bucla si wow & flutter */
class FxEchoDl {
  constructor(mdl){ this.mdl = mdl; this.d = new DLine(sampleRate * 0.76); this.ph1 = 0; this.ph2 = 0; this.set({}); }
  set(p){
    const fs = sampleRate, m = this.mdl; let T, lp, hp;
    if (m === "TAPE-DL"){ T = FXP(p, "time", 300); this.fb = FXP(p, "sust", 35) / 100 * 1.05; this.drv = 1 + FXP(p, "drv", 30) / 100 * 4; this.wow = FXP(p, "wf", 20) / 100; lp = 5000; hp = 90; }
    else if (m === "OILCAN"){ T = 40 + FXP(p, "time", 4) / 10 * 260; this.fb = FXP(p, "sust", 4) / 10; this.drv = 1.5; this.wow = FXP(p, "wb", 3) / 10 * 2.5; lp = 1500 * Math.pow(4, FXP(p, "tone", 5) / 10); hp = 150; }
    else { T = 20 * Math.pow(30, FXP(p, "dly", 30) / 100); this.fb = FXP(p, "fb", FXP(p, "feed", 35)) / 100 * 1.02; /* BBD: cheia WING e fb */ this.drv = 1.2; this.wow = 0.05; lp = 3200; hp = 60; }
    this.T = T; this.Ts = Math.min(T * fs / 1000, this.d.n - 260); this.nd = Math.tanh(this.drv);
    this.f = [new BQ().set("lp", lp, 0.6), new BQ().set("hp", hp, 0.707)]; this.wl = new BQ().set("lp", lp * 1.3, 0.707);
    this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    const fs = sampleRate, mix = this.mix, wd = this.wow * fs;
    for (let i = 0; i < n; i++){
      this.ph1 += 0.6 / fs; if (this.ph1 >= 1) this.ph1 -= 1; this.ph2 += 7 / fs; if (this.ph2 >= 1) this.ph2 -= 1;
      const mod = wd * (0.004 * (1 + Math.sin(6.283185307 * this.ph1)) + 0.0006 * (1 + Math.sin(6.283185307 * this.ph2)));
      const y = this.d.read(this.Ts + mod + 2), s = 0.5 * (iL[i] + iR[i]);
      this.d.write(Math.tanh(this.drv * (s + runChain(this.f, y) * this.fb)) / this.drv); // castig 1 la semnal mic: feedback-ul sub 100 % nu creste singur
      const w = this.wl.run(y);
      oL[i] = iL[i] * (1 - mix) + w * mix; oR[i] = iR[i] * (1 - mix) + w * mix;
    }
  }
}

/* ---------- CHORUS / FLANGER stereo: linii modulate, cu feedback la flanger */
class FxChorus {
  constructor(mdl){ this.fl = mdl === "FLANGER"; this.d = [new DLine(sampleRate * 0.12), new DLine(sampleRate * 0.12)]; this.ph = 0; this.set({}); }
  set(p){
    const fs = sampleRate, fl = this.fl;
    this.dl = [FXP(p, "dlyl", fl ? 2 : 15), FXP(p, "dlyr", fl ? 3 : 20)].map(x=>Math.max(x, 0.1) * fs / 1000);
    this.dp = [FXP(p, "depl", 50), FXP(p, "depr", 50)].map((x, c)=>clamp01(x / 100) * this.dl[c] * (fl ? 0.9 : 0.5));
    this.spd = FXP(p, "spd", 0.5); this.po = fl ? FXP(p, "phase", 90) / 360 : FXP(p, "phase", 50) / 200;
    this.wv = fl ? 0 : clamp01(FXP(p, "wave", 50) / 100); this.sp = fl ? 1 : clamp01(FXP(p, "sprd", 60) / 100);
    this.wet = clamp01(FXP(p, "mix", 50) / 100); this.fb = fl ? FXP(p, "feed", 40) / 100 : 0;
    this.f = [0, 1].map(()=>[new BQ().set("hp", FXP(p, "lc", 20), 0.707), new BQ().set("lp", FXP(p, "hc", 20000), 0.707)]);
    this.ff = fl ? [0, 1].map(()=>[new BQ().set("hp", FXP(p, "flc", 20), 0.707), new BQ().set("lp", FXP(p, "fhc", 20000), 0.707)]) : null;
    this.w = [0, 0]; this.mix = fxMix(p);
  }
  lv(ph){ ph -= Math.floor(ph); return Math.sin(6.283185307 * ph) * (1 - this.wv) + (1 - 4 * Math.abs(ph - 0.5)) * this.wv; }
  proc(iL, iR, oL, oR, n){
    const dph = this.spd / sampleRate, mix = this.mix, wet = this.wet, a = (1 + this.sp) / 2, b = (1 - this.sp) / 2, w = this.w;
    for (let i = 0; i < n; i++){
      this.ph += dph; if (this.ph >= 1) this.ph -= 1;
      for (let c = 0; c < 2; c++){
        const x = c ? iR[i] : iL[i], dd = Math.max(this.dl[c] + this.dp[c] * this.lv(this.ph + c * this.po), 1);
        const y = this.d[c].read(dd);
        this.d[c].write(this.ff ? x + runChain(this.ff[c], y) * this.fb : x);
        w[c] = runChain(this.f[c], y);
      }
      const wl = a * w[0] + b * w[1], wr = a * w[1] + b * w[0];
      const l = iL[i] * (1 - wet) + wl * wet, r = iR[i] * (1 - wet) + wr * wet;
      oL[i] = iL[i] * (1 - mix) + l * mix; oR[i] = iR[i] * (1 - mix) + r * mix;
    }
  }
}
/* ---------- DIMCRS (Dimension CRS): doua linii BBD modulate in antifaza, butoanele 1-4 */
class FxDimCrs {
  constructor(){ this.d = [new DLine(sampleRate * 0.03), new DLine(sampleRate * 0.03)]; this.ph = 0; this.lp = [new BQ().set("lp", 9000, 0.707), new BQ().set("lp", 9000, 0.707)]; this.set({}); }
  set(p){
    const M = [[0.25, 0.4], [0.25, 0.8], [0.5, 0.6], [0.5, 1.2]];
    let r = 0, dp = 0, c = 0; for (let k = 0; k < 4; k++) if (FXB(p, "sw" + (k + 1))){ r += M[k][0]; dp += M[k][1]; c++; }
    this.on = c > 0; this.rate = c ? r / c : 0.25; this.dep = dp * sampleRate / 1000; this.base = 6 * sampleRate / 1000;
    this.mono = FXS(p, "in", "STEREO") === "MONO"; this.dry = p && p.drysw !== undefined ? FXB(p, "drysw") : true;
    this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    const mix = this.mix, dph = this.rate / sampleRate;
    for (let i = 0; i < n; i++){
      let l = iL[i], r = iR[i];
      if (this.mono){ l = r = 0.5 * (l + r); }
      let ol = this.dry ? l : 0, or = this.dry ? r : 0;
      if (this.on){
        this.ph += dph; if (this.ph >= 1) this.ph -= 1;
        const t = 1 - 4 * Math.abs(this.ph - 0.5), x = 0.5 * (l + r);
        this.d[0].write(x); this.d[1].write(x);
        const A = this.lp[0].run(this.d[0].read(this.base + this.dep * (1 + t) / 2)), B = this.lp[1].run(this.d[1].read(this.base + this.dep * (1 - t) / 2));
        ol += 0.7 * (A - 0.35 * B); or += 0.7 * (B - 0.35 * A);
      }
      oL[i] = iL[i] * (1 - mix) + ol * mix; oR[i] = iR[i] * (1 - mix) + or * mix;
    }
  }
}
/* ---------- DOUBLE (Double Vocal): 2-4 voci usor intarziate si dezacordate */
const DBL_V = {TIGHT:[[12, 4], [17, -4]], LOOSE:[[24, 7], [35, -6]], GROUP:[[15, 5], [24, -6], [33, 3], [45, -4]],
  DETUNE:[[8, 12], [10, -12]], THICK:[[10, 9], [14, -8], [20, 5], [26, -6]]};
class FxDouble {
  constructor(){ this.d = new DLine(sampleRate * 0.06); this.ps = [0, 1, 2, 3].map(()=>new PShift(30)); this.ph = [0.1, 0.4, 0.7, 0.9]; this.set({}); }
  set(p){
    const mode = FXS(p, "mode", "TIGHT"), V = DBL_V[mode] || DBL_V.TIGHT, sp = clamp01(FXP(p, "sprd", 50) / 100), fs = sampleRate;
    this.drift = mode === "LOOSE" || mode === "GROUP" ? 6 : 2;
    this.vc = V.map(([ms, ct], k)=>{ const pan = (k & 1 ? 1 : -1) * sp * (k < 2 ? 1 : 0.5), a = (pan + 1) * Math.PI / 4;
      return {dl:ms * fs / 1000, ct, gl:Math.cos(a), gr:Math.sin(a)}; });
    this.wet = clamp01(FXP(p, "mix", 50) / 100) * 1.4 / Math.sqrt(V.length); this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    const mix = this.mix, vc = this.vc, fs = sampleRate;
    for (let i = 0; i < n; i++){
      const x = 0.5 * (iL[i] + iR[i]); this.d.write(x);
      let l = 0, r = 0;
      for (let k = 0; k < vc.length; k++){
        const v = vc[k]; this.ph[k] += (0.13 + 0.07 * k) / fs; if (this.ph[k] >= 1) this.ph[k] -= 1;
        this.ps[k].r = Math.pow(2, (v.ct + this.drift * Math.sin(6.283185307 * this.ph[k])) / 1200);
        const y = this.ps[k].run(this.d.read(v.dl)); l += y * v.gl; r += y * v.gr;
      }
      const wl = iL[i] + l * this.wet, wr = iR[i] + r * this.wet;
      oL[i] = iL[i] * (1 - mix) + wl * mix; oR[i] = iR[i] * (1 - mix) + wr * mix;
    }
  }
}
/* ---------- PHASER: 2-12 trepte all-pass, LFO + plic, rezonanta */
class FxPhaser {
  constructor(){ this.ap = [0, 1].map(()=>Array.from({length:12}, ()=>new AP1())); this.fbk = [0, 0]; this.ph = 0; this.env = new EnvF(); this.cnt = 0; this.set({}); }
  set(p){
    this.spd = FXP(p, "spd", 0.5); this.po = FXP(p, "phase", 90) / 360; this.sk = Math.min(Math.max(0.5 + FXP(p, "wave", 0) / 100, 0.02), 0.98);
    this.span = 6 * clamp01(FXP(p, "range", 60) / 100); this.dep = clamp01(FXP(p, "depth", 70) / 100); this.em = FXP(p, "emod", 0) / 100;
    this.env.set(FXP(p, "att", 50), FXP(p, "hld", 200), FXP(p, "rel", 200));
    this.wet = clamp01(FXP(p, "mix", 50) / 100); this.stg = Math.round(Math.min(Math.max(FXP(p, "stg", 6), 2), 12)); this.res = clamp01(FXP(p, "reso", 30) / 100) * 0.85;
    this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    const fs = sampleRate, mix = this.mix, wet = this.wet, S = this.stg;
    for (let i = 0; i < n; i++){
      const e = this.env.run(0.5 * (iL[i] + iR[i]));
      this.ph += this.spd / fs; if (this.ph >= 1) this.ph -= 1;
      if ((this.cnt++ & 15) === 0){
        const en = clamp01((dbOf(e) + 50) / 50);
        for (let c = 0; c < 2; c++){
          const m = this.dep * skewTri(this.ph + c * this.po, this.sk) + this.em * (2 * en - 1);
          const f = Math.min(Math.max(700 * Math.pow(2, this.span / 2 * m), 30), 16000), t = Math.tan(Math.PI * f / fs), a = (t - 1) / (t + 1);
          for (let k = 0; k < S; k++) this.ap[c][k].a = a;
        }
      }
      for (let c = 0; c < 2; c++){
        const x = c ? iR[i] : iL[i]; let y = x + this.fbk[c] * this.res;
        for (let k = 0; k < S; k++) y = this.ap[c][k].run(y);
        this.fbk[c] = y;
        const o = x * (1 - wet) + y * wet;
        if (c) oR[i] = x * (1 - mix) + o * mix; else oL[i] = x * (1 - mix) + o * mix;
      }
    }
  }
}
/* ---------- PANNER (Tremolo / Panner): PHASE 0 = tremolo, 180 = panoramare */
class FxPanner {
  constructor(){ this.ph = 0; this.env = new EnvF(); this.set({}); }
  set(p){
    this.spd = FXP(p, "spd", 2); this.po = FXP(p, "phase", 180) / 360; this.sk = Math.min(Math.max(0.5 + FXP(p, "wave", 0) / 100, 0.02), 0.98);
    this.dep = clamp01(FXP(p, "depth", 50) / 100); this.es = clamp01(FXP(p, "espd", 0) / 100); this.ed = clamp01(FXP(p, "edep", 0) / 100);
    this.env.set(FXP(p, "att", 50), FXP(p, "hld", 200), FXP(p, "rel", 200)); this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    const fs = sampleRate, mix = this.mix;
    for (let i = 0; i < n; i++){
      const e = clamp01((dbOf(this.env.run(0.5 * (iL[i] + iR[i]))) + 60) / 60);
      this.ph += this.spd * (1 + 3 * this.es * e) / fs; if (this.ph >= 1) this.ph -= 1;
      const d = Math.min(1, this.dep + this.ed * e);
      const gl = 1 - d * (skewTri(this.ph, this.sk) + 1) / 2, gr = 1 - d * (skewTri(this.ph + this.po, this.sk) + 1) / 2;
      oL[i] = iL[i] * (1 - mix) + iL[i] * gl * mix; oR[i] = iR[i] * (1 - mix) + iR[i] * gr * mix;
    }
  }
}
/* ---------- ROTARY (difuzor rotativ): goarna + tambur, accelerare, Doppler si AM */
class FxRotary {
  constructor(){
    const fs = sampleRate; this.xl = new BQ().set("lp", 800, 0.707); this.xh = new BQ().set("hp", 800, 0.707);
    this.dh = new DLine(fs * 0.01); this.dd = new DLine(fs * 0.02); this.th = 0; this.td = 0; this.sh = 0; this.sd = 0; this.set({});
  }
  set(p){
    const fs = sampleRate, sw = FXS(p, "sw", "SLOW");
    this.tgH = sw === "FAST" ? FXP(p, "hi", 6.5) : sw === "SLOW" ? FXP(p, "lo", 0.8) : 0; this.tgD = this.tgH * 0.85;
    this.aH = 1 - Math.exp(-1 / ((0.2 + 2 * (1 - clamp01(FXP(p, "hac", 50) / 100))) * fs));
    this.aD = 1 - Math.exp(-1 / ((0.8 + 5 * (1 - clamp01(FXP(p, "dac", 50) / 100))) * fs));
    const bal = FXP(p, "bal", 0) / 100; this.hG = Math.min(1, 1 + bal); this.dG = Math.min(1, 1 - bal);
    const dist = clamp01(FXP(p, "dist", 50) / 100); this.am = 0.5 * (1 - 0.6 * dist); this.hd = 0.00025 * fs; this.ddp = 0.0006 * fs;
    this.wet = clamp01(FXP(p, "mix", 100) / 100); this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    const fs = sampleRate, mix = this.mix, wet = this.wet, P = 6.283185307;
    for (let i = 0; i < n; i++){
      const x = 0.5 * (iL[i] + iR[i]);
      this.dh.write(this.xh.run(x)); this.dd.write(this.xl.run(x));
      this.sh += (this.tgH - this.sh) * this.aH; this.sd += (this.tgD - this.sd) * this.aD;
      this.th += this.sh / fs; if (this.th >= 1) this.th -= 1; this.td += this.sd / fs; if (this.td >= 1) this.td -= 1;
      const a = P * this.th, b = P * this.td, bh = this.hd + 4, bd = this.ddp + 4;
      const hL = this.dh.read(bh + this.hd * Math.sin(a)) * (1 + this.am * Math.cos(a)), hR = this.dh.read(bh + this.hd * Math.cos(a)) * (1 - this.am * Math.sin(a));
      const dL = this.dd.read(bd + this.ddp * Math.sin(b)) * (1 + 0.3 * this.am * Math.cos(b)), dR = this.dd.read(bd + this.ddp * Math.cos(b)) * (1 - 0.3 * this.am * Math.sin(b));
      const wl = this.hG * hL + this.dG * dL, wr = this.hG * hR + this.dG * dR;
      const l = iL[i] * (1 - wet) + wl * wet, r = iR[i] * (1 - wet) + wr * wet;
      oL[i] = iL[i] * (1 - mix) + l * mix; oR[i] = iR[i] * (1 - mix) + r * mix;
    }
  }
}
/* ---------- MOOD (Mood Filter): filtru LP / HP / BP / NOTCH miscat de plic si LFO */
class FxMood {
  constructor(){ this.f = [0, 1].map(()=>[new Svf(), new Svf()]); this.env = new EnvF(); this.ph = 0; this.rnd = [0, 0]; this.lastPh = [0, 0]; this.cnt = 0; this.set({}); }
  set(p){
    this.fb = FXP(p, "fbase", 500); this.typ = FXS(p, "filt", "LP"); this.two = FXS(p, "slope", "24") === "24";
    this.q = 0.6 + clamp01(FXP(p, "reso", 5) / 10) * 11; const d = FXP(p, "drv", 2) / 10 * 6; this.drv = 1 + d; this.nd = Math.tanh(this.drv);
    this.ea = FXP(p, "env", 50) / 100 * 4; this.env.set(FXP(p, "att", 20), FXP(p, "hld", 50), FXP(p, "rel", 200));
    this.la = clamp01(FXP(p, "lfo", 100) / 100) * 3; this.spd = FXP(p, "spd", 1); this.po = FXP(p, "phase", 0) / 360; this.wave = FXS(p, "wave", "SIN");
    this.wet = clamp01(FXP(p, "mix", 100) / 100); this.mix = fxMix(p);
  }
  out(s){ return this.typ === "HP" ? s.hp : this.typ === "BP" ? s.bp : this.typ === "NOTCH" ? s.lp + s.hp : s.lp; }
  proc(iL, iR, oL, oR, n){
    const fs = sampleRate, mix = this.mix, wet = this.wet;
    for (let i = 0; i < n; i++){
      const e = this.env.run(0.5 * (iL[i] + iR[i]));
      this.ph += this.spd / fs; if (this.ph >= 1) this.ph -= 1;
      if ((this.cnt++ & 15) === 0){
        const en = clamp01((dbOf(e) + 48) / 48);
        for (let c = 0; c < 2; c++){
          let ph = this.ph + c * this.po; ph -= Math.floor(ph);
          let lv;
          if (this.wave === "RND"){ if (ph < this.lastPh[c]) this.rnd[c] = Math.random() * 2 - 1; lv = this.rnd[c]; }
          else lv = lfoV(ph, this.wave);
          this.lastPh[c] = ph;
          const f = Math.min(Math.max(this.fb * Math.pow(2, this.ea * en + this.la * lv), 20), 18000);
          this.f[c][0].set(f, this.q); this.f[c][1].set(f, this.two ? 0.707 : this.q);
        }
      }
      for (let c = 0; c < 2; c++){
        const x = c ? iR[i] : iL[i]; let y = this.drv > 1.01 ? Math.tanh(this.drv * x) / this.nd : x;
        const a = this.f[c][0]; a.run(y); y = this.out(a);
        if (this.two){ const b = this.f[c][1]; b.run(y); y = this.out(b); }
        const o = x * (1 - wet) + y * wet;
        if (c) oR[i] = x * (1 - mix) + o * mix; else oL[i] = x * (1 - mix) + o * mix;
      }
    }
  }
}
/* ---------- PITCH / D-PITCH: schimbator de ton cu intarziere, LC / HC pe semnalul procesat */
class FxPitch {
  constructor(mdl){ this.dual = mdl === "D-PITCH"; this.d = [new DLine(sampleRate * 0.55), new DLine(sampleRate * 0.55)]; this.ps = [new PShift(40), new PShift(40)]; this.set({}); }
  set(p){
    const fs = sampleRate, r = (s, c)=> Math.pow(2, (FXP(p, s, 0) + FXP(p, c, 0) / 100) / 12);
    if (this.dual){
      this.v = [1, 2].map(k=>{ const pan = FXP(p, "pan" + k, k === 1 ? -60 : 60) / 100, a = (pan + 1) * Math.PI / 4, g = linOf(FXP(p, "lvl" + k, -3));
        return {r:r("semi" + k, "cent" + k), dl:Math.max(FXP(p, "dly" + k, 0) * fs / 1000, 1), gl:g * Math.cos(a), gr:g * Math.sin(a)}; });
      this.ps[0].r = this.v[0].r; this.ps[1].r = this.v[1].r; this.wet = 1;
    } else { const rr = r("semi", "cent"); this.ps[0].r = rr; this.ps[1].r = rr; this.dl = Math.max(FXP(p, "dly", 0) * fs / 1000, 1); this.wet = clamp01(FXP(p, "mix", 50) / 100); }
    this.f = [0, 1].map(()=>[new BQ().set("hp", FXP(p, "lc", 20), 0.707), new BQ().set("lp", FXP(p, "hc", 20000), 0.707)]);
    this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    const mix = this.mix, wet = this.wet;
    for (let i = 0; i < n; i++){
      let wl, wr;
      if (this.dual){
        const x = 0.5 * (iL[i] + iR[i]); this.d[0].write(x);
        const a = this.ps[0].run(this.d[0].read(this.v[0].dl)), b = this.ps[1].run(this.d[0].read(this.v[1].dl));
        wl = runChain(this.f[0], a * this.v[0].gl + b * this.v[1].gl); wr = runChain(this.f[1], a * this.v[0].gr + b * this.v[1].gr);
      } else {
        this.d[0].write(iL[i]); this.d[1].write(iR[i]);
        const a = runChain(this.f[0], this.ps[0].run(this.d[0].read(this.dl))), b = runChain(this.f[1], this.ps[1].run(this.d[1].read(this.dl)));
        wl = iL[i] * (1 - wet) + a * wet; wr = iR[i] * (1 - wet) + b * wet;
      }
      oL[i] = iL[i] * (1 - mix) + wl * mix; oR[i] = iR[i] * (1 - mix) + wr * mix;
    }
  }
}

/* ---------- LIMITER (Precision Limiter): plafon OUT GAIN, cu anticipare = ATTACK */
class FxLimiter {
  constructor(){ this.d = [new DLine(sampleRate * 0.004), new DLine(sampleRate * 0.004)]; this.env = new GrEnv(); this.set({}); }
  set(p){
    this.gin = linOf(FXP(p, "gin", 0)); this.ceil = FXP(p, "gout", -1); this.sqz = clamp01(FXP(p, "sqz", 50) / 100); this.knee = FXP(p, "knee", 2);
    const att = Math.min(Math.max(FXP(p, "att", 0.5), 0.05), 1); this.la = Math.max(2, Math.round(att * sampleRate / 1000));
    this.env.set(att * 0.5, Math.max(FXP(p, "rel", 100), 5)); this.ag = FXB(p, "again") ? 1 / this.gin : 1; this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    let gr = 0; const mix = this.mix, k = this.knee, cl = linOf(this.ceil) * this.ag;
    for (let i = 0; i < n; i++){
      const l = iL[i] * this.gin, r = iR[i] * this.gin;
      this.d[0].write(l); this.d[1].write(r);
      const pk = fxDb(Math.max(Math.abs(l), Math.abs(r))) - this.ceil;
      let t = 0; if (pk > k / 2) t = -pk; else if (pk > -k / 2) t = -((pk + k / 2) * (pk + k / 2)) / (2 * Math.max(k, 0.01));
      t += this.sqz * Math.min(0, -Math.max(pk + 12, 0) * 0.25);
      const g = this.env.run(t); if (g < gr) gr = g;
      const gl = linOf(g) * cl, dl = this.d[0].read(this.la) * gl, dr = this.d[1].read(this.la) * gl;
      oL[i] = iL[i] * (1 - mix) + dl * mix; oR[i] = iR[i] * (1 - mix) + dr * mix;
    }
    this.gr = gr;
  }
}
/* ---------- DE-S2: de-esser pe doua benzi (LOW / HIGH), voce feminina / masculina, stereo sau M/S */
class FxDeS2 {
  constructor(){ this.ms = [0, 0, 0]; this.g = [0, 0]; this.set({}); }
  set(p){
    const fem = FXS(p, "gdr", "FEMALE") !== "MALE", fLo = fem ? 5000 : 3800, fHi = fem ? 9000 : 7000;
    this.bL = [0, 1].map(()=>new BQ().set("bp", fLo, 1.4)); this.bH = [0, 1].map(()=>new BQ().set("hp", fHi, 0.707));
    this.r = [FXP(p, "lo", 20) / 50 * 15, FXP(p, "hi", 20) / 50 * 15];
    this.solo = FXP(p, "los", 0) > 0 ? 1 : FXP(p, "his", 0) > 0 ? 2 : 0;
    this.msm = FXS(p, "mode", "STEREO") === "MID/SIDE"; this.ca = coefMs(0.5); this.cr = coefMs(60); this.crms = coefMs(3); this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    let gr = 0; const mix = this.mix, ms = this.ms, g = this.g;
    for (let i = 0; i < n; i++){
      let a = iL[i], b = iR[i]; if (this.msm){ const m = 0.5 * (a + b), s = 0.5 * (a - b); a = m; b = s; }
      const la = this.bL[0].run(a), lb = this.bL[1].run(b), ha = this.bH[0].run(a), hb = this.bH[1].run(b);
      const c = this.crms;
      ms[0] = c * ms[0] + (1 - c) * Math.max(a * a, b * b); ms[1] = c * ms[1] + (1 - c) * Math.max(la * la, lb * lb); ms[2] = c * ms[2] + (1 - c) * Math.max(ha * ha, hb * hb);
      for (let k = 0; k < 2; k++){
        const over = ms[0] > 1e-14 ? 10 * Math.log10((ms[k + 1] + 1e-20) / ms[0]) + 12 : 0, tg = -Math.min(Math.max(over, 0), this.r[k]);
        const cc = tg < g[k] ? this.ca : this.cr; g[k] = cc * g[k] + (1 - cc) * tg; if (g[k] < gr) gr = g[k];
      }
      const kl = 1 - linOf(g[0]), kh = 1 - linOf(g[1]);
      let ya = this.solo === 1 ? la : this.solo === 2 ? ha : a - la * kl - ha * kh, yb = this.solo === 1 ? lb : this.solo === 2 ? hb : b - lb * kl - hb * kh;
      if (this.msm){ const l = ya + yb, r = ya - yb; ya = l; yb = r; }
      oL[i] = iL[i] * (1 - mix) + ya * mix; oR[i] = iR[i] * (1 - mix) + yb * mix;
    }
    this.gr = gr;
  }
}
/* ---------- ENHANCER (ULTRA ENHANCER si partea ENHANCER din *MASTER*):
   bas / mijloc / inalte adaugate peste semnal, separat pe Mid si Side */
class Enhancer {
  constructor(){ this.l = 0; this.r = 0; this.set({}, ""); }
  set(p, pre){
    const v = (k, d)=> FXP(p, pre + k, d);
    this.bass = v("bass", 30) / 100; this.mid = v("mid", 30) / 100; this.high = v("high", 30) / 100;
    const bf = 40 + v("bassf", 25) * 4, mq = 0.3 + v("midq", 25) / 50 * 2.7, hf = 1500 * Math.pow(8, v("highf", 25) / 50);
    this.lp = [0, 1].map(()=>new BQ().set("lp", bf, 0.707)); this.hpB = [0, 1].map(()=>new BQ().set("hp", bf, 0.707));
    this.bpM = [0, 1].map(()=>new BQ().set("bp", 1000, mq)); this.hpH = [0, 1].map(()=>new BQ().set("hp", Math.min(hf, 16000), 0.707));
    this.g = linOf(Math.max(v("g", 0), -60)); this.solo = FXB(p, pre + "solo");
    this.sL = 1 + v("stlvl", 0) / 100; this.mL = 1 + v("mlvl", 0) / 100; this.spr = 1 + v("lmf", 0) / 200; this.stP = v("st", 0) / 100; this.mP = v("m", 0) / 100;
  }
  enh(x, c){
    const lo = this.lp[c].run(x), harm = this.hpB[c].run(Math.tanh(4 * lo) * 0.5);
    return lo * this.bass * 0.6 + harm * this.bass * 0.8 + this.bpM[c].run(x) * this.mid * 0.5 + Math.tanh(3 * this.hpH[c].run(x)) * this.high * 0.4;
  }
  run(l, r){
    const M = 0.5 * (l + r), S = 0.5 * (l - r), eM = this.enh(M, 0) * this.mL, eS = this.enh(S, 1) * this.sL * this.spr;
    const ml = eM * (1 - this.mP), mr = eM * (1 + this.mP), sl = eS * (1 - this.stP), sr = eS * (1 + this.stP);
    if (this.solo){ this.l = (ml + sl) * this.g; this.r = (mr - sr) * this.g; }
    else { this.l = (l + ml + sl) * this.g; this.r = (r + mr - sr) * this.g; }
  }
}
class FxEnhance {
  constructor(){ this.e = new Enhancer(); this.set({}); }
  set(p){ this.e.set(p, ""); this.mix = fxMix(p); }
  proc(iL, iR, oL, oR, n){ const mix = this.mix, e = this.e;
    for (let i = 0; i < n; i++){ e.run(iL[i], iR[i]); oL[i] = iL[i] * (1 - mix) + e.l * mix; oR[i] = iR[i] * (1 - mix) + e.r * mix; } }
}
/* ---------- P-BASS (Psycho Bass): armonici ale basului, ca sa se auda pe boxe mici */
class FxPBass {
  constructor(){ this.set({}); }
  set(p){
    const xf = FXP(p, "xf", 90);
    this.lp = [0, 1].map(()=>[new BQ().set("lp", xf, 0.707), new BQ().set("lp", xf, 0.707)]);
    this.hh = [0, 1].map(()=>[new BQ().set("hp", xf, 0.707), new BQ().set("lp", xf * 4, 0.707)]);
    this.ig = linOf(FXP(p, "int", -6)) * 1.5; this.bg = linOf(FXP(p, "bass", 0)); this.solo = FXB(p, "solo"); this.mix = fxMix(p);
  }
  one(x, c){ const lo = runChain(this.lp[c], x), h = runChain(this.hh[c], Math.tanh(5 * lo) * 0.6) * this.ig; return this.solo ? h : x - lo + lo * this.bg + h; }
  proc(iL, iR, oL, oR, n){ const mix = this.mix;
    for (let i = 0; i < n; i++){ oL[i] = iL[i] * (1 - mix) + this.one(iL[i], 0) * mix; oR[i] = iR[i] * (1 - mix) + this.one(iR[i], 1) * mix; } }
}
/* ---------- SUB-M (Sub Monster): octava de jos, impartita pe 5 benzi in jurul lui FREQ */
class FxSubM {
  constructor(){ this.e = 0; this.f1 = 1; this.arm = true; this.set({}); }
  set(p){
    const fr = FXP(p, "freq", 55);
    this.det = [new BQ().set("lp", fr * 2.2, 0.707), new BQ().set("lp", fr * 2.2, 0.707)];
    this.bp = [0.5, 0.65, 0.8, 1, 1.25].map(k=>new BQ().set("bp", fr * k, 1.5));
    this.bg = [1, 2, 3, 4, 5].map(k=>clamp01(FXP(p, "bd" + k, 50) / 100));
    this.amt = clamp01(FXP(p, "mix", 50) / 100) * 2.5; this.ca = coefMs(3); this.cr = coefMs(60); this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    const mix = this.mix;
    for (let i = 0; i < n; i++){
      const b = runChain(this.det, 0.5 * (iL[i] + iR[i])), a = Math.abs(b);
      this.e = a > this.e ? this.ca * this.e + (1 - this.ca) * a : this.cr * this.e + (1 - this.cr) * a;
      const h = this.e * 0.1;
      if (this.arm && b > h){ this.arm = false; this.f1 = -this.f1; } else if (!this.arm && b < -h) this.arm = true;
      const sq = this.f1 * this.e; let sub = 0;
      for (let k = 0; k < 5; k++) sub += this.bp[k].run(sq) * this.bg[k];
      sub *= this.amt;
      oL[i] = iL[i] + sub * mix; oR[i] = iR[i] + sub * mix;
    }
  }
}
/* ---------- V-IMG (Velvet Imager): latime M/S, culoare VELVET, DEEP = bas lat */
class FxVImg {
  constructor(){ this.set({}); }
  set(p){
    this.sg = Math.max(0, 1 + FXP(p, "wid", 0.3)) * FXP(p, "st", 50) / 50; this.g = linOf(FXP(p, "g", FXP(p, "gain", 0)));
    const st = []; if (FXS(p, "mode", "VELVET") === "VELVET") st.push(["hs", 6000, 0.7, 2], ["ls", 250, 0.7, -1]); if (FXB(p, "deep")) st.push(["ls", 150, 0.7, 4]);
    this.sf = bqChain(st); this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){ const mix = this.mix;
    for (let i = 0; i < n; i++){
      const M = 0.5 * (iL[i] + iR[i]), S = runChain(this.sf, 0.5 * (iL[i] - iR[i]) * this.sg);
      oL[i] = iL[i] * (1 - mix) + (M + S) * this.g * mix; oR[i] = iR[i] * (1 - mix) + (M - S) * this.g * mix;
    } }
}
/* ---------- TAPE (Tape Machine): saturatie, cocoasa de bas si caderea inaltelor dupa viteza */
class FxTape {
  constructor(){ this.dc = [0, 0]; this.set({}); }
  set(p){
    const spd = FXP(p, "spd", 15), st = [];
    if (FXB(p, "low")) st.push(["peak", 30 + spd * 2.4, 1.2, 2.5], ["hp", 22, 0.707]);
    if (FXB(p, "hi")) st.push(["lp", Math.min(3000 + spd * 600, 20000), 0.6]);
    this.eq = [bqChain(st), bqChain(st)]; this.drv = linOf(FXP(p, "drv", 0)); this.cmp = 1 / Math.sqrt(this.drv); this.out = linOf(FXP(p, "out", 0)); this.mix = fxMix(p);
  }
  one(x, c){ const u = x * this.drv; let y = Math.tanh(u + 0.08 * u * u) * this.cmp; this.dc[c] = this.dc[c] * 0.9995 + y * 0.0005; y -= this.dc[c]; return runChain(this.eq[c], y) * this.out; }
  proc(iL, iR, oL, oR, n){ const mix = this.mix;
    for (let i = 0; i < n; i++){ oL[i] = iL[i] * (1 - mix) + this.one(iL[i], 0) * mix; oR[i] = iR[i] * (1 - mix) + this.one(iR[i], 1) * mix; } }
}
/* ---------- BODY (Bodyrez): corecteaza sunetul de piezo (corp la 230 Hz, mai putin „quack”) */
class FxBody {
  constructor(){ this.set({}); }
  set(p){ const b = clamp01(FXP(p, "body", 50) / 100);
    const st = [["peak", 230, 0.9, 6 * b], ["peak", 1100, 1.2, -8 * b], ["peak", 3200, 2, -4 * b], ["hs", 8000, 0.7, -3 * b]];
    this.eq = [bqChain(st), bqChain(st)]; this.mix = fxMix(p); }
  proc(iL, iR, oL, oR, n){ const mix = this.mix;
    for (let i = 0; i < n; i++){ oL[i] = iL[i] * (1 - mix) + runChain(this.eq[0], iL[i]) * mix; oR[i] = iR[i] * (1 - mix) + runChain(this.eq[1], iR[i]) * mix; } }
}
/* ---------- DEQ3 (Triple Dynamic EQ): trei benzi ca dynamic EQ-ul canalului */
class DeqBand {
  constructor(){ this.eq = [new BQ(), new BQ()]; this.ms = 0; this.g2 = 0; this.lastG = 99; this.det = null; this.cnt = 0; }
  set(p, k){
    const v = (s, d)=> FXP(p, k + "-" + s, d), s = (x, d)=> FXS(p, k + "-" + x, d);
    this.thr = v("thr", -20); this.ratio = ratioOf(s("ratio", "2.00"), 2); this.g = v("g", 0); this.f = v("f", 1000); this.q = v("q", 2); this.low = s("mode", "high") === "low";
    const fm = {BP:"bp", LP6:"lp1", LP12:"lp", HP6:"hp1", HP12:"hp"}, ft = s("filt", "BP");
    this.det = fm[ft] ? new BQ().set(fm[ft], this.f, this.q) : null;
    this.ca = coefMs(Math.max(v("att", 10), 0.05)); this.cr = coefMs(Math.max(v("rel", 200), 1)); this.crms = coefMs(5); this.lastG = 99;
  }
  gain(x){
    const dd = this.det ? this.det.run(x) : x;
    this.ms = this.crms * this.ms + (1 - this.crms) * dd * dd;
    const L = this.ms > 1e-20 ? 10 * Math.log10(2 * this.ms) : -200, over = this.low ? this.thr - L : L - this.thr;
    const amt = Math.min(Math.max(over, 0) * (1 - 1 / this.ratio), Math.abs(this.g)), tg = Math.sign(this.g) * amt;
    const c = Math.abs(tg) > Math.abs(this.g2) ? this.ca : this.cr; this.g2 = c * this.g2 + (1 - c) * tg;
    if ((this.cnt++ & 15) === 0 && Math.abs(this.g2 - this.lastG) > 0.05){ for (const q of this.eq){ const z1 = q.z1, z2 = q.z2; q.set("peak", this.f, this.q, this.g2); q.z1 = z1; q.z2 = z2; } this.lastG = this.g2; }
    return this.g2;
  }
}
class FxDeq3 {
  constructor(){ this.b = [new DeqBand(), new DeqBand(), new DeqBand()]; this.set({}); }
  set(p){ this.b.forEach((b, k)=>b.set(p, String(k + 1))); this.mix = fxMix(p); }
  proc(iL, iR, oL, oR, n){
    let gr = 0; const mix = this.mix;
    for (let i = 0; i < n; i++){
      const d = Math.abs(iL[i]) >= Math.abs(iR[i]) ? iL[i] : iR[i]; let l = iL[i], r = iR[i];
      for (const b of this.b){ const g = b.gain(d); if (Math.abs(g) > Math.abs(gr)) gr = g; l = b.eq[0].run(l); r = b.eq[1].run(r); }
      oL[i] = iL[i] * (1 - mix) + l * mix; oR[i] = iR[i] * (1 - mix) + r * mix;
    }
    this.gr = gr;
  }
}
/* ---------- EQ-urile ca efecte (PIA 560 si modelele vintage din sectiunea EQ) */
function eqFxStages(mdl, p){
  const eq = Object.assign({}, p || {}, {mdl, on:true}); if (mdl === "PIA") eq.g = p && p.gain;
  return eqStages(eq).filter(s=>!["peak", "ls", "hs", "gain"].includes(s[0]) || Math.abs(numv(s[3], 0)) > 1e-4);
}
class FxEqFx {
  constructor(mdl){ this.mdl = mdl; this.set({}); }
  set(p){ const st = eqFxStages(this.mdl, p); this.b = [bqChain(st), bqChain(st)]; this.wm = FXP(p, "mix", 100) / 100; this.mix = fxMix(p); }
  proc(iL, iR, oL, oR, n){ const mix = this.mix, wm = this.wm;
    for (let i = 0; i < n; i++){
      const l = iL[i], r = iR[i], vl = runChain(this.b[0], l), vr = runChain(this.b[1], r);
      oL[i] = l * (1 - mix) + (l + (vl - l) * wm) * mix; oR[i] = r * (1 - mix) + (r + (vr - r) * wm) * mix;
    } }
}
/* ---------- amplificatoarele de chitara: UK ROCK, ANGEL, JAZZ CLEAN, DELUXE */
const AMP_CFG = {
  UKROCK:{k:(p)=>1 + Math.pow(FXP(p, "gain", 6), 2) * 1.1, mid:650, bass:100, treb:3200, pw:true,
    cab:[["hp", 80, 0.707], ["peak", 120, 1, 3], ["peak", 2200, 1.5, 4], ["lp", 4800, 0.8]]},
  ANGEL:{k:(p)=>1 + Math.pow(FXP(p, "gain", 7), 2) * 2.4, mid:500, bass:90, treb:3000, pw:true, two:true,
    cab:[["hp", 70, 0.707], ["peak", 100, 1, 4], ["peak", 600, 1, -3], ["peak", 2500, 1.4, 3], ["lp", 5500, 0.8]]},
  JAZZC:{k:(p)=>1 + FXP(p, "vol", 5) * 0.25, mid:800, bass:120, treb:3500, cab:[["hp", 90, 0.707], ["peak", 3000, 1, 2], ["lp", 7000, 0.707]]},
  DELUXE:{k:(p)=>1 + Math.pow(FXP(p, "vol", 5), 2) * 0.45, mid:0, bass:120, treb:2500, cab:[["hp", 100, 0.707], ["peak", 1500, 1, 2], ["lp", 5000, 0.8]]}
};
class FxAmp {
  constructor(mdl){ this.c = AMP_CFG[mdl] || AMP_CFG.UKROCK; this.dc = [0, 0]; this.sag = 0; this.set({}); }
  set(p){
    const c = this.c, t = (k)=> (FXP(p, k, 5) - 5) * 2.4, pre = [["hp", 60, 0.707]];
    if (FXB(p, "bri")) pre.push(["hs", 2500, 0.7, 6]); if (FXB(p, "midb")) pre.push(["peak", 700, 0.8, 6]);
    const tone = [["ls", c.bass, 0.7, t("bass")], ["hs", c.treb, 0.7, t("treb")]]; if (c.mid) tone.push(["peak", c.mid, 0.8, t("mid")]);
    if (FXB(p, "bot") || FXB(p, "bt")) tone.push(["ls", 90, 0.7, 5]); // BOTTOM
    if (c.pw) tone.push(["hs", 4500, 0.6, t("pres")]); // PRESENCE (amp-urile cu putere: UK ROCK, ANGEL)
    const cab = FXB(p, "cab") ? c.cab : [];
    this.pS = [bqChain(pre), bqChain(pre)]; this.tS = [bqChain(tone), bqChain(tone)]; this.cS = [bqChain(cab), bqChain(cab)];
    this.k = c.k(p); this.nk = Math.tanh(this.k); this.pk = c.pw ? 1 + FXP(p, "mstr", 5) * 0.5 : 1; this.npk = Math.tanh(this.pk);
    this.sagA = FXP(p, "sag", 0) / 10; this.out = linOf((FXP(p, "out", 5) - 5) * 2.4) * 0.5; this.ca = coefMs(5); this.cr = coefMs(150); this.mix = fxMix(p);
  }
  one(x, c){
    x = runChain(this.pS[c], x);
    const sg = 1 / (1 + this.sagA * this.sag * 4);
    let y = (Math.tanh(this.k * sg * x + 0.1) - Math.tanh(0.1)) / this.nk;
    if (this.c.two) y = Math.tanh(2.5 * y) / Math.tanh(2.5);
    this.dc[c] = this.dc[c] * 0.999 + y * 0.001; y -= this.dc[c];
    y = runChain(this.tS[c], y);
    if (this.c.pw) y = Math.tanh(this.pk * y) / this.npk;
    return runChain(this.cS[c], y) * this.out;
  }
  proc(iL, iR, oL, oR, n){ const mix = this.mix;
    for (let i = 0; i < n; i++){
      const a = Math.max(Math.abs(iL[i]), Math.abs(iR[i])); this.sag = a > this.sag ? this.ca * this.sag + (1 - this.ca) * a : this.cr * this.sag + (1 - this.cr) * a;
      oL[i] = iL[i] * (1 - mix) + this.one(iL[i], 0) * mix; oR[i] = iR[i] * (1 - mix) + this.one(iR[i], 1) * mix;
    } }
}
/* ---------- channel strips (*EVEN*, *SOUL*, *VINTAGE*, *BUS*): gate / EQ / compresor
   cu exact modelele din sectiunile GATE / EQ / DYNAMICS ale canalului */
class DynUnit {
  constructor(){ this.mdl = ""; this.m = prepModel("", {}); this.g = 0; this.a = 0; this.b = 0; }
  set(mdl, p){
    const keep = this.mdl === mdl ? this.m : null; this.mdl = mdl; const m = this.m = prepModel(mdl, p || {});
    if (keep) m.stages.forEach((st, i)=>{ const o = keep.stages[i]; if (o) for (const k of ["env", "ms", "g", "gF", "gS", "mem", "open", "sus", "hc"]) st[k] = o[k]; });
    if (m.kind === "warm"){ m.dcw = [0, 0]; m.drive = 1 + m.drv / 100 * 9; m.norm = Math.tanh(m.drive);
      m.tl = [0, 1].map(()=>new BQ().set("ls", 400, 0.5, -3 * m.col)); m.th = [0, 1].map(()=>new BQ().set("hs", 3000, 0.5, 3 * m.col)); }
    m.dcc = [0, 0]; m.preL = linOf(m.pre); m.postL = linOf(m.post); m.mkL = linOf(m.makeup);
  }
  run(sA, sB){
    const m = this.m;
    if (m.kind === "none"){ this.a = sA; this.b = sB; this.g = 0; return; }
    const pA = sA * m.preL, pB = sB * m.preL; let wA, wB, g = 0;
    if (m.kind === "warm"){ wA = this.warm(pA, 0); wB = this.warm(pB, 1); }
    else {
      const sig = Math.abs(pA) >= Math.abs(pB) ? pA : pB; let gt = 0;
      for (const st of m.stages) gt += this.stage(st, sig * linOf(gt));
      g = gt; const gl = linOf(g); wA = this.color(pA * gl, 0); wB = this.color(pB * gl, 1);
    }
    const k = m.postL * m.mkL, mix = m.mix; wA *= k; wB *= k;
    this.a = mix >= 0.999 ? wA : sA * (1 - mix) + wA * mix; this.b = mix >= 0.999 ? wB : sB * (1 - mix) + wB * mix; this.g = g;
  }
}
DynUnit.prototype.level = WingProc.prototype.level;
DynUnit.prototype.stage = WingProc.prototype.stage;
DynUnit.prototype.color = WingProc.prototype.color;
DynUnit.prototype.warm = WingProc.prototype.warm;
const STRIP = {
  "*EVEN*":[["dyn", "g_", "E88", "g_on"], ["eq", "E88", "eq_on"], ["dyn", "d_", "ECL33", null]],
  "*SOUL*":[["dyn", "g_", "9000G", "g_on"], ["eq", "SOUL", "eq_on"], ["dyn", "d_", "9000C", "d_on"]],
  "*VINTAGE*":[["dyn", "d_", "76LA", "d_on"], ["eq", "PULSAR", null], ["dyn", "l_", "LA", "l_on"]],
  "*BUS*":[["dyn", "w_", "WARM", "w_on"], ["eq", "E84", "eq_on"], ["dyn", "d_", "SBUS", "d_on"]]
};
function stripSub(p, pre){ const o = {}; for (const k in p || {}) if (k.startsWith(pre)) o[k.slice(pre.length)] = p[k]; return o; }
class FxStrip {
  constructor(mdl){ this.cfg = STRIP[mdl] || STRIP["*SOUL*"]; this.u = this.cfg.map(c=>c[0] === "dyn" ? new DynUnit() : {b:[[], []], on:false, wm:1}); this.set({}); }
  set(p){
    this.cfg.forEach((c, i)=>{
      const u = this.u[i];
      if (c[0] === "dyn"){ const on = c[3] ? FXB(p, c[3]) : true; if (on) u.set(c[2], stripSub(p, c[1])); else u.set("", {}); }
      else { const st = eqFxStages(c[1], p); u.b = [bqChain(st), bqChain(st)]; u.on = (c[2] ? FXB(p, c[2]) : true) && st.length > 0; u.wm = FXP(p, "mix", 100) / 100; }
    });
    this.mix = fxMix(p);
  }
  proc(iL, iR, oL, oR, n){
    let gr = 0; const mix = this.mix, U = this.u, C = this.cfg;
    for (let i = 0; i < n; i++){
      let a = iL[i], b = iR[i];
      for (let k = 0; k < U.length; k++){
        const u = U[k];
        if (C[k][0] === "dyn"){ u.run(a, b); a = u.a; b = u.b; if (u.g < gr) gr = u.g; }
        else if (u.on){ const va = runChain(u.b[0], a), vb = runChain(u.b[1], b); a += (va - a) * u.wm; b += (vb - b) * u.wm; }
      }
      oL[i] = iL[i] * (1 - mix) + a * mix; oR[i] = iR[i] * (1 - mix) + b * mix;
    }
    this.gr = gr;
  }
}
/* ---------- EXT (insert extern): aici semnalul trece, doar cu TRIM */
class FxExt {
  constructor(){ this.set({}); }
  set(p){ this.g = linOf(FXP(p, "trim", 0)); }
  proc(iL, iR, oL, oR, n){ for (let i = 0; i < n; i++){ oL[i] = iL[i] * this.g; oR[i] = iR[i] * this.g; } }
}
const FX_DSP = {"V-REV":FxVRev, "ST-DL":FxStDl, "*MASTER*":FxMaster, "RACKAMP":FxRackAmp, "C5-CMB":FxCmb,
  "SPKMAN":FxSpkman, "SUB":FxSub, "EXCITER":FxExciter, "GEQ":FxGeq, "PCORR":FxPcorr,
  HALL:FxRev, ROOM:FxRev, CHAMBER:FxRev, PLATE:FxRev, CONCERT:FxRev, AMBI:FxRev, VSS3:FxRev, "V-ROOM":FxRev, "V-PLATE":FxRev,
  BPLATE:FxRev, GATED:FxRev, "DEL/REV":FxRev, SHIMMER:FxRev, REVERSE:FxRevRev, SPRING:FxSpring,
  DIMCRS:FxDimCrs, CHORUS:FxChorus, FLANGER:FxChorus, "TAP-DL":FxTapDl, "TAPE-DL":FxEchoDl, OILCAN:FxEchoDl, "BBD-DL":FxEchoDl,
  PITCH:FxPitch, "D-PITCH":FxPitch, PIA:FxEqFx, SOUL:FxEqFx, E88:FxEqFx, E84:FxEqFx, F110:FxEqFx, PULSAR:FxEqFx, MACH4:FxEqFx,
  DEQ3:FxDeq3, LIMITER:FxLimiter, "DE-S2":FxDeS2, ENHANCE:FxEnhance, "P-BASS":FxPBass, "SUB-M":FxSubM, "V-IMG":FxVImg,
  DOUBLE:FxDouble, ROTARY:FxRotary, PHASER:FxPhaser, PANNER:FxPanner, TAPE:FxTape, MOOD:FxMood, BODY:FxBody,
  UKROCK:FxAmp, ANGEL:FxAmp, JAZZC:FxAmp, DELUXE:FxAmp, "*EVEN*":FxStrip, "*SOUL*":FxStrip, "*VINTAGE*":FxStrip, "*BUS*":FxStrip, EXT:FxExt};
const INS_LAT = 32; // esantioane, latenta unui insert pe WING (Remote Protocols, anexa FX)
class WingFx extends AWP_BASE {
  constructor(){
    super(); this.mdl = "NONE"; this.fx = null; this.byp = false; this.n = 0; this.pkI = 0; this.pkO = 0;
    // ca pe WING: un insert trimite semnalul la DSP-ul de FX si inapoi = 32 de esantioane (0,66 ms la 48 kHz)
    this.dl = [new Float32Array(INS_LAT), new Float32Array(INS_LAT)]; this.dp = 0;
    this.port.onmessage = (e)=>{
      const d = e.data || {};
      // la repornire (insert OFF -> ON) efectul porneste curat, fara coada inghetata din urma
      if ("bypass" in d){ const was = this.byp; this.byp = !!d.bypass; if (was && !this.byp && this.fx){ const C = FX_DSP[this.mdl]; this.fx = new C(this.mdl); if (this.p) this.fx.set(this.p); } }
      if (d.mdl !== undefined && d.mdl !== this.mdl){ this.mdl = d.mdl; const C = FX_DSP[d.mdl]; this.fx = C ? new C(d.mdl) : null; }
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
    { const L = this.dl[0], R = this.dl[1]; let p = this.dp; // latenta insertului
      for (let i = 0; i < n; i++){ const a = oL[i], b = oR[i]; oL[i] = L[p]; oR[i] = R[p]; L[p] = a; R[p] = b; p = (p + 1) % INS_LAT; }
      this.dp = p; }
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

/* ---------- AUTOMIX (WING: INSERT 2 in modul AUTO_X / AUTO_Y, grupurile X si Y,
   cate 16 canale). Gain sharing in stilul Dugan: fiecare canal primeste partea
   lui din puterea totala a grupului, P_i / suma(P), ponderata cu WEIGHT (dB).
   Cine vorbeste ramane la ~0 dB, celelalte microfoane coboara; cand nu vorbeste
   nimeni, toate stau la -10*log10(N) dB, deci zgomotul total ramane constant.
   Un nod pentru tot grupul: intrarea / iesirea i = canalul i din grup. */
const AMIX_N = 16;
class WingAmix extends AWP_BASE {
  constructor(){
    super();
    this.on = true; this.w = new Float32Array(AMIX_N).fill(1); this.act = new Uint8Array(AMIX_N);
    this.env = new Float64Array(AMIX_N).fill(1e-9); this.g = new Float32Array(AMIX_N).fill(1); this.n = 0;
    this.port.onmessage = (e)=>{
      const d = e.data || {};
      if ("on" in d) this.on = !!d.on;
      if (d.w) d.w.forEach((v, i)=>{ if (i < AMIX_N) this.w[i] = Math.pow(10, (+v || 0) / 10); });
      if (d.act) d.act.forEach((v, i)=>{ if (i < AMIX_N) this.act[i] = v ? 1 : 0; });
    };
  }
  process(inputs, outputs){
    const N = 128, cA = Math.exp(-N / (sampleRate * 0.005)), cR = Math.exp(-N / (sampleRate * 0.12));
    let sum = 0;
    const ms = new Float64Array(AMIX_N);
    for (let i = 0; i < AMIX_N; i++){
      const inp = inputs[i]; if (!this.act[i] || !inp || !inp.length) continue;
      let q = 0, c = 0;
      for (const ch of inp){ for (let k = 0; k < ch.length; k++) q += ch[k] * ch[k]; c += ch.length; }
      const m = c ? q / c : 0, e = this.env[i], cc = m > e ? cA : cR;
      this.env[i] = Math.max(cc * e + (1 - cc) * m, 1e-12);
      ms[i] = this.env[i] * this.w[i]; sum += ms[i];
    }
    const gr = [];
    for (let i = 0; i < AMIX_N; i++){
      const inp = inputs[i], out = outputs[i]; if (!out || !out.length) continue;
      const tgt = (!this.on || !this.act[i] || !inp || !inp.length) ? 1 : Math.sqrt(ms[i] / (sum + 1e-20));
      const g0 = this.g[i], dg = (tgt - g0) / N;
      for (let c = 0; c < out.length; c++){
        const x = inp && inp.length ? inp[Math.min(c, inp.length - 1)] : null, y = out[c];
        if (!x){ y.fill(0); continue; }
        for (let k = 0; k < N; k++) y[k] = x[k] * (g0 + dg * (k + 1));
      }
      this.g[i] = tgt; gr[i] = 20 * Math.log10(Math.max(tgt, 1e-6));
    }
    if (++this.n % 12 === 0) this.port.postMessage({gr});
    return true;
  }
}
REGISTER("wing-amix", WingAmix);

/* wing-lim: limiterul monitorului (cfg/mon/n/lim): pe varf, atac instant,
   release 80 ms, prag in dB (0 = 0 dBFS). */
class WingLim extends AWP_BASE {
  constructor(){
    super(); this.c = 1; this.g = 1; this.rel = Math.exp(-1 / (sampleRate * 0.08));
    this.port.onmessage = (e)=>{ const d = e.data || {}; if (d.lim != null) this.c = Math.pow(10, Math.min(0, +d.lim || 0) / 20); };
  }
  process(inputs, outputs){
    const inp = inputs[0], out = outputs[0]; if (!out || !out.length) return true;
    if (!inp || !inp.length){ for (const y of out) y.fill(0); return true; }
    const L = inp[0], R = inp[1] || inp[0], n = out[0].length;
    for (let k = 0; k < n; k++){
      const pk = Math.max(Math.abs(L[k]), Math.abs(R[k])), want = pk > this.c ? this.c / pk : 1;
      this.g = want < this.g ? want : want + (this.g - want) * this.rel;
      out[0][k] = L[k] * this.g; if (out[1]) out[1][k] = R[k] * this.g;
    }
    return true;
  }
}
REGISTER("wing-lim", WingLim);

/* wing-rec: USB RECORDER-ul (rec / io/out/REC): ia N canale (2 sau 4) si le
   trimite paginii in bucati de 8192 de probe, cat e pornit. Iesirea e doar
   ca nodul sa fie tras de graf (merge spre un gain 0). */
class WingRec extends AWP_BASE {
  constructor(opt){
    super(); this.nch = ((opt && opt.processorOptions) || {}).nch || 2; this.on = false; this.n = 0;
    this.buf = Array.from({length:this.nch}, ()=>new Float32Array(8192));
    this.port.onmessage = (e)=>{ const d = e.data || {};
      if (d.on === true){ this.n = 0; this.on = true; }
      if (d.on === false){ this.flush(); this.on = false; this.port.postMessage({done:true}); } };
  }
  flush(){ if (this.n){ this.port.postMessage({frames:this.n, ch:this.buf.map(b=>b.slice(0, this.n))}); this.n = 0; } }
  process(inputs, outputs){
    if (outputs[0] && outputs[0][0]) outputs[0][0].fill(0);
    if (!this.on) return true;
    const inp = inputs[0] || [], L = (inp[0] || (outputs[0] && outputs[0][0]) || {length:128}).length;
    for (let c = 0; c < this.nch; c++){ const s = inp[c]; if (s) this.buf[c].set(s, this.n); else this.buf[c].fill(0, this.n, this.n + L); }
    this.n += L; if (this.n + L > 8192) this.flush();
    return true;
  }
}
REGISTER("wing-rec", WingRec);
