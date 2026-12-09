/* wing-dynamics — AudioWorklet pentru Wing Simulator.
   Port din wing_lab.py (Python): gate / LA-2A / COMP / 1176.
   Modele comportamentale, NU DSP-ul exact Behringer.
   Incarcat cu audioWorklet.addModule("worklet.js"). */
class WingDynamics extends AudioWorkletProcessor {
  constructor(){
    super();
    this.mode = "off";
    this.p = {thr:-45, ratio:2, range:12, att:2, rel:250, peak:50};
    this.env = 0; this.gain_db = 0;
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
    const x = inp[0], y = out[0];
    const p = this.p, mode = this.mode;
    if (mode === "off"){
      for (let i=0;i<x.length;i++) y[i]=x[i];
      if (this.gain_db !== 0){ this.gain_db = 0; this.port.postMessage({gr:0}); }
      return true;
    }
    const ca = this.coef(mode==="la" ? 10 : (mode==="gate" ? 1 : p.att));
    const cr = this.coef(mode==="la" ? 60 : (mode==="gate" ? 10 : p.rel));
    for (let i=0;i<x.length;i++){
      const s = x[i], a = Math.abs(s);
      const c = a > this.env ? ca : cr;
      this.env += (1-c)*(a-this.env);
      const lvl = this.db(this.env);
      let target = 0;
      if (mode === "gate"){
        if (lvl < p.thr) target = Math.max((lvl-p.thr)*(p.ratio-1), -p.range);
      } else if (mode === "la"){
        const thr = -40*(p.peak/100);
        target = -this.softKneeGR(lvl, thr, 3, 10);
      } else { /* comp / fet */
        const knee = mode==="comp" ? 3 : 0.5;
        target = -this.softKneeGR(lvl, p.thr, p.ratio, knee);
      }
      if (mode === "la"){
        if (target < this.gain_db){
          const cc = this.coef(10);
          this.gain_db += (1-cc)*(target-this.gain_db);
        } else {
          const relMs = 60 + 400*Math.min(Math.abs(this.gain_db)/12, 1);
          const cc = this.coef(relMs);
          this.gain_db += (1-cc)*(target-this.gain_db);
        }
      } else {
        const cc = target > this.gain_db ? this.coef(p.att) : this.coef(p.rel);
        this.gain_db += (1-cc)*(target-this.gain_db);
      }
      y[i] = s * Math.pow(10, this.gain_db/20);
    }
    this._n = (this._n||0)+1;
    if (this._n % 12 === 0) this.port.postMessage({gr:this.gain_db});
    return true;
  }
}
registerProcessor("wing-dynamics", WingDynamics);
