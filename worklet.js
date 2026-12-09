/* worklet.js — procesoarele audio ale Wing Simulator (AudioWorklet).
   Incarcat cu audioWorklet.addModule("worklet.js").

   1. wing-dynamics: gate / LA-2A / COMP / 1176. Port din wing_lab.py.
      Modele comportamentale, NU DSP-ul exact Behringer.
   2. wing-player: canta pistele inregistrarii de pe card (WING-LIVE). Pagina
      ii trimite bucati de audio (cate o pista pe fiecare iesire) citite de pe
      disc pe masura ce canta, asa ca o repetitie de o ora nu trebuie tinuta
      toata in memorie. */

class WingDynamics extends AudioWorkletProcessor {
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
registerProcessor("wing-dynamics", WingDynamics);

/* ---------------- wing-player: pistele de pe card ------------------------
   Mesaje primite:
     {type:"chunk", gen, start, frames, data:[Float32Array|null per iesire]}
     {type:"play"} / {type:"pause"}
     {type:"seek", gen, frame}  — goleste coada, pozitia sare la frame
   Trimite inapoi, de ~60 de ori pe secunda:
     {type:"pos", frame, buffered, playing, underruns, gen}
   Daca nu are inca audio pentru pozitia curenta (disc lent), tace si NU
   avanseaza — pistele raman sincron intre ele. */
class WingPlayer extends AudioWorkletProcessor {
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
registerProcessor("wing-player", WingPlayer);
