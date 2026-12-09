/* wing-fxui.js — rack-ul FX (FX1–FX16) in stilul WING Edit: parametrii
   fiecarui model, paginile de editare si graficele lor.

   Cheile parametrilor sunt exact cele din .snap (ae_data.fx.N). Sunetul e
   in worklet.js (wing-fx: FxVRev, FxStDl, FxMaster, ...); graficele folosesc
   aceleasi formule (BQ, geqStages, cutChain), incarcate in pagina din
   worklet.js. Domeniile (min / max) sunt alese dupa valorile din scenele
   tale si dupa WING Edit; unde scena are o valoare in afara lor, se afiseaza
   valoarea din scena, nu se taie. */

const WFX = (()=>{
  const {L, G, E, B} = WM;
  const el = WP.el;
  const DB = (key, label, a, b, def)=> L(key, label, a, b, Math.round((b - a) * 10) + 1, "dB", def || 0);
  const PCT = (key, label, def)=> L(key, label, 0, 100, 101, "%", def ?? 0);
  const HZ = (key, label, a, b, def)=> G(key, label, a, b, 241, "Hz", def);
  const MS = (key, label, a, b, def)=> G(key, label, a, b, 241, "ms", def);
  const K10 = (key, label)=> L(key, label, 0, 10, 101, "", 5);
  const CUTS = ["BW12", "BW24", "BW48", "LR12", "LR24", "LR48"];

  /* sections: [titlu, [parametri]]; ns = chei afisate dar nesimulate inca */
  const DEFS = {
    "V-REV": {name:"Vintage Reverb", graph:"rev", sections:[
      ["REVERB", [L("pdel", "PRE DELAY", 0, 200, 201, "ms", 20), G("dcy", "DECAY", 0.2, 20, 181, "s", 2.5),
        G("lmult", "LOW MULT", 0.25, 4, 121, "x", 1), G("hmult", "HIGH MULT", 0.1, 1, 121, "x", 0.5), PCT("mod", "MOD", 50)]],
      ["FILTRE", [HZ("lc", "LO CUT", 10, 1000, 20), HZ("hc", "HI CUT", 200, 20000, 10000)]],
      ["IEȘIRE", [E("out", "OUT", ["FRONT", "REAR"], "FRONT"), B("trans", "TRANS", false)]]],
      ns:["trans"], note:"Reverb FDN cu 8 linii; DECAY = timpul de cădere cu 60 dB la mijloc, LOW / HIGH MULT îl înmulțesc pe joase / înalte."},
    "ST-DL": {name:"Stereo Delay", graph:"dly", sections:[
      ["DELAY", [MS("time", "TIME", 1, 3000, 500), E("fact", "FACTOR", ["1/4", "1/3", "3/8", "1/2", "2/3", "3/4", "1", "4/3", "3/2", "2", "3"], "1"),
        E("pat", "PATTERN L:R", ["1:1", "4:3", "3:2", "2:1", "3:1", "4:1", "1:4", "1:3", "1:2", "2:3", "3:4"], "1:1"),
        L("offs", "OFFSET L/R", -100, 100, 201, "ms", 0), E("mode", "MODE", ["ST", "X", "M"], "ST")]],
      ["FEEDBACK", [PCT("feed", "FEEDBACK", 30), HZ("flc", "FB LO CUT", 10, 1000, 20), HZ("fhc", "FB HI CUT", 200, 20000, 18000)]],
      ["FILTRE", [HZ("lc", "LO CUT", 10, 1000, 20), HZ("hc", "HI CUT", 200, 20000, 18000)]]],
      note:"Timpul real = TIME × FACTOR; PATTERN împarte timpul între stânga și dreapta. MODE X = feedback încrucișat (ping-pong), M = intrare mono."},
    "*MASTER*": {name:"Mastering", graph:"master", sections:[
      ["EQ", [B("eq_on", "EQ ON", true), DB("sub", "SUB", -12, 12), DB("40", "40 Hz", -12, 12), DB("160", "160 Hz", -12, 12),
        DB("650", "650 Hz", -12, 12), DB("2k5", "2.5 kHz", -12, 12), DB("air", "AIR", -12, 12), E("airm", "AIR FREQ", ["5k", "10k", "15k", "20k"], "10k")]],
      ["TAPE", [B("t_on", "TAPE ON", false), L("t_drv", "DRIVE", 0, 24, 241, "dB", 0), L("t_spd", "SPEED", 0, 30, 301, "", 15),
        B("t_low", "LOW BUMP", false), B("t_hi", "HI ROLL", false)]],
      ["ENHANCER", [B("e_on", "ENH ON", false), L("e_stlvl", "ST LEVEL", 0, 100, 101, "", 0), L("e_lmf", "LMF", -100, 100, 201, "", 0),
        L("e_bass", "BASS", 0, 100, 101, "", 0), L("e_mid", "MID", 0, 100, 101, "", 0), L("e_high", "HIGH", 0, 100, 101, "", 0)]],
      ["LIMITER", [B("l_on", "LIM ON", false), DB("l_gin", "IN GAIN", -12, 24), DB("l_gout", "OUT GAIN", -24, 12), PCT("l_sqz", "SQUEEZE", 0),
        L("l_knee", "KNEE", 0, 10, 101, "dB", 3), MS("l_att", "ATTACK", 0.05, 50, 1), MS("l_rel", "RELEASE", 10, 3000, 200), B("l_again", "AUTO GAIN", false)]]],
      ns:["e_on", "e_stlvl", "e_lmf", "e_bass", "e_mid", "e_high", "l_again"],
      note:"EQ de mastering, saturație de bandă și limiter cu plafon la 0 dBFS, legat stereo. ENHANCER-ul e afișat din scenă, dar nu e încă simulat."},
    "RACKAMP": {name:"Rack Amp", graph:"meter", sections:[
      ["AMP", [K10("pre", "PREAMP"), K10("drive", "DRIVE"), K10("buzz", "BUZZ"), K10("punch", "PUNCH"), K10("crunch", "CRUNCH")]],
      ["TON", [K10("leq", "LOW"), K10("heq", "HIGH"), K10("out", "OUTPUT"), B("cab", "CABINET", false)]]],
      note:"Preamp de chitară: ton înainte de distorsiune (BUZZ / PUNCH / CRUNCH), egalizare după, simulare de difuzor cu CABINET."},
    "C5-CMB": {name:"Combinator (5 benzi)", graph:"cmb", sections:[
      ["GLOBAL", [L("thr", "THRESHOLD", -60, 0, 601, "dB", -20), L("ratio", "RATIO", 1, 10, 91, "", 2.5), DB("gain", "GAIN", -12, 12),
        MS("att", "ATTACK", 0.5, 100, 5), MS("rel", "RELEASE", 20, 3000, 200), B("arel", "AUTO REL", false),
        E("slope", "XOVER SLOPE", ["12", "24", "48"], "48"), PCT("mix", "MIX", 100)]],
      ...[1, 2, 3, 4, 5].map(k=>["BANDA " + k, [DB("thr_" + k, "THR", -24, 24), DB("gain_" + k, "GAIN", -12, 12),
        L("width_" + k, "WIDTH", -50, 50, 101, "%", 0), B("byp_" + k, "BYPASS", false)]]),
      ["SBC", [L("sbc", "SBC", 0, 10, 101, "", 5), B("sbcon", "SBC ON", false)]]],
      ns:["sbc", "sbcon"],
      note:"Compresor pe 5 benzi cu detecție legată stereo. Pragul unei benzi = THRESHOLD + THR-ul benzii. Frecvențele de tăiere (120 / 500 / 2k / 7k Hz) nu sunt în scenă — sunt presupuse."},
    "SPKMAN": {name:"Speaker Manager", graph:"spk", sections:[
      ["CROSSOVER", [HZ("hpf", "HPF", 10, 1000, 20), E("hptype", "HPF TYPE", CUTS, "BW24"), HZ("lpf", "LPF", 20, 20000, 20000),
        E("lptype", "LPF TYPE", CUTS, "BW24"), HZ("tiltf", "TILT FREQ", 100, 10000, 1000), DB("tiltg", "TILT", -12, 12)]],
      ["ALINIERE", [L("phase", "PHASE", 0, 180, 181, "°", 0), B("invert", "INVERT", false), L("dist", "DISTANCE", 0, 50, 501, "m", 0), L("pos", "POS", -100, 100, 201, "", 0)]],
      ["EQ DINAMIC", [B("dyneq", "DYN EQ", false), L("deqthr", "THR", -60, 0, 601, "dB", 0), L("deqratio", "RATIO", 1, 20, 191, "", 4),
        MS("deqatt", "ATTACK", 1, 500, 20), MS("deqrel", "RELEASE", 10, 3000, 200), E("deqfilt", "FILTER", ["BP", "LP12", "HP12"], "BP"),
        DB("deqg", "GAIN", -15, 15), HZ("deqf", "FREQ", 20, 20000, 100), G("deqq", "Q", 0.5, 16, 121, "", 2), E("deqmode", "MODE", ["low", "high"], "high")]],
      ["LIMITER", [B("lim", "LIM ON", false), L("limthr", "THR", -60, 0, 601, "dB", 0), B("limrms", "RMS", false), MS("limrel", "RELEASE", 10, 2000, 150)]]],
      ns:["pos"],
      note:"Crossover pentru difuzor: HPF și LPF (Butterworth / Linkwitz-Riley), tilt, EQ dinamic (MODE low = lucrează sub prag, high = peste prag) și limiter."},
    "SUB": {name:"Sub Octaver", graph:"meter", sections:[
      ["SUB", [E("rng", "RANGE", ["LO", "MID", "HI"], "MID"), PCT("oct1", "OCT -1", 0), PCT("oct2", "OCT -2", 0)]]],
      note:"Generează o octavă (OCT -1) și două octave (OCT -2) sub notele de bas; RANGE alege zona din care ascultă."},
    "EXCITER": {name:"Exciter", graph:"meter", sections:[
      ["EXCITER", [HZ("tune", "TUNE", 1000, 10000, 3000), PCT("peak", "PEAK", 20), PCT("zero", "ZERO FILL", 0), L("tmb", "TIMBRE", -50, 50, 101, "", 0),
        PCT("hrm", "HARMONICS", 40), PCT("mix", "MIX", 30), B("solo", "SOLO", false)]]],
      ns:["zero"],
      note:"Adaugă armonici peste TUNE; HARMONICS = cât de tare e saturată banda, TIMBRE = pare / impare, MIX = cât se adaugă peste semnal."},
    "GEQ": {name:"Graphic EQ (31 benzi)", graph:"geq", sections:[
      ["GEQ", [E("type", "TYPE", ["STD", "TRUE"], "STD"), DB("TRIM", "TRIM", -15, 15)]]],
      ns:["type"],
      note:"31 de benzi de 1/3 octavă (20 Hz – 20 kHz), Q constant 4,32 (presupunere: scena nu ține Q-ul). Trage fiecare bandă; dublu-clic = 0 dB."},
    "PCORR": {name:"Pitch Correction", graph:"pitch", sections:[
      ["PITCH", [PCT("spd", "SPEED", 50), PCT("amnt", "AMOUNT", 50), L("a4", "A4", 430, 450, 201, "Hz", 440)]]],
      note:"Detectează tonul (YIN) și îl trage spre cea mai apropiată notă aleasă; fără nicio notă aleasă = toate cele 12. SPEED mare = corecție rapidă (efect robotic)."}
  };
  const GEQ_P = WM.L("g", "", -15, 15, 121, "dB", 0);
  const LIST = Object.keys(DEFS);
  const NOTES = [["c", "C"], ["db", "C#"], ["d", "D"], ["eb", "D#"], ["e", "E"], ["f", "F"], ["gb", "F#"], ["g", "G"], ["ab", "G#"], ["a", "A"], ["bb", "A#"], ["b", "B"]];
  const MIXP = L("fxmix", "MIX", 0, 100, 101, "%", 100);

  function defaults(model){
    const d = DEFS[model], p = {fxmix:100};
    if (!d) return p;
    for (const [, ps] of d.sections) for (const x of ps) p[x.key] = x.def;
    if (model === "GEQ") for (const [k] of GEQ_BANDS) p[k] = 0;
    if (model === "PCORR") for (const [k] of NOTES) p["sw_" + k] = false;
    return p;
  }
  const simulated = (m)=> !!DEFS[m];
  const fxName = (m)=> !m || m === "NONE" ? "—" : m;

  /* ---------- grafice ---------- */
  const fx = (f, W)=> 34 + (W - 44) * Math.log(f / 20) / Math.log(1000);
  function freqGrid(g, W, H, lo, hi, step){
    g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
    const fy = (db)=> 8 + (H - 22) * (hi - db) / (hi - lo);
    g.font = "9px system-ui"; g.textBaseline = "middle"; g.lineWidth = 1;
    for (let db = lo; db <= hi + 1e-6; db += step){
      g.strokeStyle = Math.abs(db) < 1e-6 ? "#3a3a3a" : "#1c1c1c"; g.beginPath(); g.moveTo(34, fy(db)); g.lineTo(W - 10, fy(db)); g.stroke();
      g.fillStyle = "#777"; g.textAlign = "right"; g.fillText((db > 0 ? "+" : "") + db, 30, fy(db));
    }
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    for (const f of [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]){
      const x = fx(f, W); g.strokeStyle = "#1c1c1c"; g.beginPath(); g.moveTo(x, 8); g.lineTo(x, H - 14); g.stroke();
      g.fillStyle = "#777"; g.fillText(f >= 1000 ? (f / 1000) + "k" : String(f), x, H - 3);
    }
    return fy;
  }
  function curve(g, W, H, fy, lo, hi, dbAt, color){
    g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
    for (let x = 34; x <= W - 10; x += 2){
      const f = 20 * Math.pow(1000, (x - 34) / (W - 44));
      const y = fy(Math.min(Math.max(dbAt(f), lo), hi));
      x === 34 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
  }
  const bqs = (st)=> st.map(s=>new BQ().set(s[0], s[1], s[2], s[3] || 0));
  function masterStages(p){
    const af = {"5k":5000, "10k":10000, "15k":15000, "20k":20000}[p.airm] || 10000, v = (k)=> +(p[k] || 0);
    return [["ls", 25, 0.7, v("sub")], ["peak", 40, 0.9, v("40")], ["peak", 160, 0.9, v("160")], ["peak", 650, 0.9, v("650")],
      ["peak", 2500, 0.9, v("2k5")], ["hs", af, 0.7, v("air")]];
  }
  function meterBars(g, x, y, w, h, items){
    // items: [eticheta, dB (-60..0) sau GR (0..-20), tip]
    const n = items.length, bw = Math.min(26, (w - 8 * (n - 1)) / n), step = Math.max(bw + 8, Math.min(64, w / n));
    items.forEach(([lab, v, kind], i)=>{
      const bx = x + i * step;
      g.fillStyle = "#111"; g.fillRect(bx, y, bw, h);
      if (kind === "gr"){ const u = Math.min(Math.max(-v / 20, 0), 1); g.fillStyle = "#f5a623"; g.fillRect(bx, y, bw, h * u); }
      else { const u = Math.min(Math.max((v + 60) / 60, 0), 1); g.fillStyle = v > -3 ? "#e5484d" : v > -12 ? "#e7c547" : "#36c46b"; g.fillRect(bx, y + h * (1 - u), bw, h * u); }
      g.fillStyle = "#999"; g.font = "9px system-ui"; g.textAlign = "center";
      const sp = lab.indexOf(" "); // "B2 120-500": banda pe un rand, frecventele dedesubt
      if (sp > 0){ g.fillText(lab.slice(0, sp), bx + bw / 2, y + h + 11); g.fillText(lab.slice(sp + 1), bx + bw / 2, y + h + 21); }
      else g.fillText(lab, bx + bw / 2, y + h + 11);
      g.fillStyle = "#ddd"; g.fillText(kind === "gr" ? v.toFixed(1) : (v <= -90 ? "-∞" : v.toFixed(0)), bx + bw / 2, y - 4);
    });
  }
  function draw(cv, model, p, mt){
    if (!cv || !cv.isConnected) return;
    const {g, W, H} = WM.prepCanvas(cv, 170);
    mt = mt || {};
    const io = [["IN", mt.inp ?? -120, "lvl"], ["OUT", mt.out ?? -120, "lvl"]];
    if (model === "GEQ"){
      const fy = freqGrid(g, W, H, -15, 15, 5), b = bqs(geqStages(p));
      curve(g, W, H, fy, -15, 15, (f)=>WM.respDb(b, f), "#f5a623");
      g.fillStyle = "rgba(245,166,35,.35)";
      for (const [k, f] of GEQ_BANDS){ const v = +(p[k] || 0), x = fx(f, W); g.fillRect(x - 2, Math.min(fy(0), fy(v)), 4, Math.abs(fy(v) - fy(0))); }
    } else if (model === "SPKMAN"){
      const fy = freqGrid(g, W, H, -48, 12, 12);
      const st = [...cutChain("hp", p.hptype || "BW24", +p.hpf || 20), ...cutChain("lp", p.lptype || "BW24", +p.lpf || 20000)];
      if (Math.abs(+p.tiltg || 0) > 0.01) st.push(new BQ().set("ls", +p.tiltf || 1000, 0.5, -(+p.tiltg) / 2), new BQ().set("hs", +p.tiltf || 1000, 0.5, (+p.tiltg) / 2));
      curve(g, W, H, fy, -48, 12, (f)=>WM.respDb(st, f), "#58a6ff");
      if (p.dyneq){ const x = fx(+p.deqf || 100, W); g.strokeStyle = "#f5a623"; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, 8); g.lineTo(x, H - 14); g.stroke(); g.setLineDash([]);
        const gr = mt.gr || 0; if (gr < -0.05){ const pk = [new BQ().set("peak", +p.deqf || 100, +p.deqq || 2, gr)]; curve(g, W, H, fy, -48, 12, (f)=>WM.respDb(st, f) + WM.respDb(pk, f), "#f5a623"); } }
    } else if (model === "*MASTER*"){
      const fy = freqGrid(g, W - 90, H, -12, 12, 6), b = bqs(masterStages(p));
      curve(g, W - 90, H, fy, -12, 12, (f)=> p.eq_on ? WM.respDb(b, f) : 0, p.eq_on ? "#4cd964" : "#555");
      meterBars(g, W - 82, 22, 76, H - 50, [...io, ["GR", mt.gr || 0, "gr"]]);
    } else if (model === "C5-CMB"){
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      const grB = mt.grB || [0, 0, 0, 0, 0], lab = ["<120", "120-500", "500-2k", "2k-7k", ">7k"];
      meterBars(g, 16, 24, Math.min(W - 120, 360), H - 58, grB.map((v, i)=>["B" + (i + 1) + " " + lab[i], v, "gr"]));
      meterBars(g, W - 82, 24, 76, H - 52, io);
    } else if (model === "V-REV"){
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      const dcy = +p.dcy || 2.5, rt = [["LOW", dcy * (+p.lmult || 1)], ["MID", dcy], ["HIGH", dcy * (+p.hmult || 0.5)]];
      const mx = Math.max(4, ...rt.map(r=>r[1])) * 1.1, x0 = 50, w = W - 160, pd = (+p.pdel || 0) / 1000;
      g.font = "10px system-ui"; g.textBaseline = "middle";
      rt.forEach(([n, t], i)=>{
        const y = 30 + i * 36;
        g.fillStyle = "#888"; g.textAlign = "right"; g.fillText(n, x0 - 8, y);
        const grd = g.createLinearGradient(x0, 0, x0 + w * (pd + t) / mx, 0); grd.addColorStop(0, "#58a6ff"); grd.addColorStop(1, "rgba(88,166,255,0)");
        g.fillStyle = grd; g.fillRect(x0 + w * pd / mx, y - 10, w * t / mx, 20);
        g.fillStyle = "#ddd"; g.textAlign = "left"; g.fillText(t.toFixed(2) + " s", x0 + w * (pd + t) / mx + 6, y);
      });
      g.fillStyle = "#777"; g.textAlign = "left"; g.fillText("PRE DELAY " + Math.round(pd * 1000) + " ms · decay -60 dB", x0, H - 12);
      meterBars(g, W - 82, 22, 76, H - 50, io);
    } else if (model === "ST-DL"){
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      const t = (+p.time || 500) * fxFact(p.fact), [a, b] = fxPat(p.pat), m = Math.max(a, b), tl = t * a / m, tr = t * b / m, fb = Math.min(+p.feed || 0, 100) / 100;
      const span = Math.max(tl, tr) * 6, x0 = 40, w = W - 150;
      [["L", tl, 40], ["R", tr, 90]].forEach(([n, tt, y])=>{
        g.fillStyle = "#888"; g.font = "10px system-ui"; g.textAlign = "right"; g.fillText(n, x0 - 8, y);
        g.fillStyle = "#e8e8e8"; g.fillRect(x0, y - 16, 3, 32);
        for (let k = 1, amp = 1; k < 12 && amp > 0.02; k++, amp *= fb){ const x = x0 + w * (k * tt) / span; if (x > x0 + w) break; const h = 32 * amp; g.fillStyle = "#4cd964"; g.fillRect(x, y + 16 - h, 3, h); }
      });
      g.fillStyle = "#777"; g.textAlign = "left"; g.font = "10px system-ui"; g.fillText("L " + tl.toFixed(0) + " ms · R " + tr.toFixed(0) + " ms · feedback " + Math.round(fb * 100) + " %", x0, H - 12);
      meterBars(g, W - 82, 22, 76, H - 50, io);
    } else {
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      if (model === "PCORR"){
        g.fillStyle = "#ddd"; g.font = "bold 22px system-ui"; g.textAlign = "left"; g.textBaseline = "middle";
        const f0 = mt.f0 || 0;
        if (f0 > 0){ const nn = 69 + 12 * Math.log2(f0 / (+p.a4 || 440)), r = Math.round(nn), names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
          g.fillText(names[((r % 12) + 12) % 12] + (Math.floor(r / 12) - 1) + "  " + f0.toFixed(1) + " Hz  " + ((nn - r) * 100 >= 0 ? "+" : "") + ((nn - r) * 100).toFixed(0) + " ct", 24, H / 2); }
        else { g.fillStyle = "#666"; g.fillText("— (nu e ton)", 24, H / 2); }
      }
      meterBars(g, W - 82, 22, 76, H - 50, io);
    }
  }

  /* ---------- pagina de editare a unui slot ----------
     ctx: {slot, data()->{model, p}, setModel(m), setParam(k, v), usedAt()->text, meter()->{inp,out,gr,grB,f0}} */
  function render(box, ctx){
    const d = ctx.data(), def = DEFS[d.model];
    box.innerHTML = "";
    const pg = el("div", "wpg wfxp"); box.appendChild(pg);
    const hdr = el("div", "whdr");
    hdr.appendChild(WP.hfield("SLOT", "FX" + ctx.slot));
    const opts = [["NONE", "NONE"], ...LIST.map(m=>[m, m + " · " + DEFS[m].name])];
    if (d.model && d.model !== "NONE" && !def) opts.push([d.model, d.model + " (nesimulat)", true]);
    hdr.appendChild(WP.hfield("FX MODEL", d.model || "NONE", {options:opts, value:d.model || "NONE", onSelect:(m)=>ctx.setModel(m), cls:"model"}));
    let cv = null;
    const redraw = ()=>{ if (cv) draw(cv, d.model, ctx.data().p, ctx.meter && ctx.meter()); };
    if (def) hdr.appendChild(WP.hring(MIXP, +(d.p.fxmix ?? 100), (v)=>{ ctx.setParam("fxmix", v); redraw(); }, {label:"MIX"}));
    hdr.appendChild(el("span", "sp"));
    const used = WP.hfield("INSERT ÎN", ctx.usedAt() || "— (nefolosit)"); used.classList.add("wfxused"); hdr.appendChild(used);
    pg.appendChild(hdr);
    const body = el("div", "wfxb"); pg.appendChild(body);
    if (!def){
      body.appendChild(el("p", "note", d.model && d.model !== "NONE"
        ? "Modelul " + d.model + " nu e încă simulat: slotul lasă semnalul să treacă nemodificat."
        : "Slot gol. Alege un model din FX MODEL ca să-l poți pune ca insert."));
      return {redraw(){}, meter(){}};
    }
    cv = el("canvas", "wfxg"); body.appendChild(cv);
    if (d.model === "GEQ"){
      const row = el("div", "wgeq");
      for (const [k, f] of GEQ_BANDS){
        const c = el("div", "wgeqb"); c.tabIndex = 0;
        c.innerHTML = '<b></b><div class="tr"><i class="z"></i><i class="f"></i><i class="k"></i></div><small></small>';
        c.querySelector("small").textContent = k;
        let v = +(d.p[k] || 0);
        const show = ()=>{ const u = (v + 15) / 30; c.querySelector(".k").style.bottom = (u * 100) + "%";
          const z = 50, top = Math.max(u * 100, z), bot = Math.min(u * 100, z); const fl = c.querySelector(".f"); fl.style.bottom = bot + "%"; fl.style.height = (top - bot) + "%";
          c.querySelector("b").textContent = (v > 0 ? "+" : "") + v.toFixed(v % 1 ? 2 : 0); };
        WP.bindValue(c, GEQ_P, ()=>v, (nv)=>{ v = nv; show(); ctx.setParam(k, nv); redraw(); });
        c.title = (f >= 1000 ? (f / 1000) + " kHz" : f + " Hz");
        show(); row.appendChild(c);
      }
      body.appendChild(row);
    }
    if (d.model === "PCORR"){
      const row = el("div", "wnotes");
      row.appendChild(el("div", "whst", "NOTE"));
      for (const [k, n] of NOTES){
        const b = WP.obtn(n, !!d.p["sw_" + k], (v)=>{ ctx.setParam("sw_" + k, v); });
        if (n.includes("#")) b.classList.add("blk");
        row.appendChild(b);
      }
      body.appendChild(row);
    }
    const ns = def.ns || [];
    for (const [title, ps] of def.sections){
      const row = el("div", "wparams wfxrow" + (ps.length > 6 ? " many" : ""));
      row.appendChild(el("div", "whst", title));
      for (const p of ps){
        const w = WP.wpar(p, d.p[p.key] ?? p.def, (v)=>{ ctx.setParam(p.key, v); redraw(); });
        if (ns.includes(p.key)){ w.classList.add("ns"); w.title = "din scenă — încă nu se aude"; }
        row.appendChild(w);
      }
      body.appendChild(row);
    }
    if (def.note) body.appendChild(el("p", "note wfxnote", def.note));
    requestAnimationFrame(redraw);
    return {redraw, meter(){ redraw(); }};
  }
  return {DEFS, LIST, defaults, simulated, fxName, render, draw};
})();
