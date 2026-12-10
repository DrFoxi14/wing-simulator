/* wing-models.js — modelele din sloturile GATE si DYNAMICS ale WING si
   paginile canalului in stilul WING Edit (butoane rotative, panouri, grafice).

   Numele modelelor, parametrii si domeniile lor (min, max, numarul de pasi,
   unitati) sunt cei din "WING Remote Protocols" 3.0.6 (Patrick-Gilles
   Maillot), adica exact cheile din .snap. Sunetul fiecarui model e in
   worklet.js (wing-proc); graficele folosesc aceleasi formule (prepModel,
   staticGain), incarcate in pagina din worklet.js. */

const WM = (()=>{
  /* ---------- descrierea parametrilor ---------- */
  const L = (key, label, a, b, n, unit, def)=>({key, label, t:"lin", a, b, n, unit, def});
  const G = (key, label, a, b, n, unit, def)=>({key, label, t:"log", a, b, n, unit, def});
  const E = (key, label, opts, def)=>({key, label, t:"enum", opts, def});
  const B = (key, label, def)=>({key, label, t:"bool", def:!!def});
  const I = (key, label, a, b, def)=>({key, label, t:"lin", a, b, n:b - a + 1, unit:"", def});
  /* pasii WING: consola tine valorile pe grila parametrului (a..b in n pasi, liniar / log). Din scenele reale:
     COMP RELEASE 150 -> 152.565, GATE RELEASE 200 -> 199.404, LO CUT 100 -> 100.237, HI CUT 10000 -> 10018.26,
     C5 RELEASE 500 -> 494.0, Q 1 -> 0.998. Valorile implicite se pun pe grila. Doar scarile log (timpi, frecvente, Q):
     acolo scenele confirma grila; la cele liniare pasii din protocol nu sunt siguri (CONCERT DIFFUSION, ENHANCE GAIN). */
  function snap(p, v){
    if (!p || p.free || p.t !== "log" || !(p.n > 1) || typeof v !== "number" || !Number.isFinite(v) || !(p.a > 0) || !(v > 0)) return v;
    const last = p.n - 1, k = Math.min(last, Math.max(0, Math.round(Math.log(v / p.a) / Math.log(p.b / p.a) * last)));
    return +(p.a * Math.pow(p.b / p.a, k / last)).toPrecision(7);
  }
  const MIX = ()=>L("mix", "MIX", 0, 100, 101, "%", 100);
  const GAIN = ()=>L("gain", "GAIN", -6, 12, 37, "dB", 0);
  const COMP_RATIOS = [1.1, 1.2, 1.3, 1.5, 1.7, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 20, 50, 100];

  const la = (extra)=>[L("ingain", "GAIN", 0, 100, 101, "", 50), L("peak", "PEAK", 0, 100, 101, "", 50),
    E("mode", "MODE", ["COMP", "LIM"], "COMP"), ...extra];
  const fet = (extra)=>[L("in", "INPUT", -48, 0, 97, "dB", -24), L("out", "OUTPUT", -48, 0, 97, "dB", -24),
    L("att", "ATTACK", 1, 7, 61, "", 4), L("rel", "RELEASE", 1, 7, 61, "", 4),
    E("ratio", "RATIO", ["4", "8", "12", "20", "ALL"], "4"), ...extra];
  const wave = (extra)=>[L("att", "ATTACK", -15, 15, 61, "dB", 0), L("sust", "SUSTAIN", -24, 24, 97, "dB", 0),
    L("g", "OUT GAIN", -18, 9, 55, "dB", 0), ...extra];
  const ride = (extra)=>[L("thr", "THR", -54, 18, 73, "dB", -40), L("tgt", "TARGET", -48, 0, 97, "dB", -18),
    I("spd", "SPEED", 1, 50, 10), E("ratio", "RATIO", [2, 4, 8, 20, 100], 4), G("hld", "HOLD", 0.1, 10, 65, "s", 1),
    L("range", "RANGE", 1, 15, 29, "dB", 6), ...extra];
  const pse = ()=>[L("thr", "THR", -36, 12, 97, "dBu", -10), L("depth", "DEPTH", 0, 20, 41, "dB", 10),
    B("fast", "FAST"), B("peak", "PEAK")];

  /* o banda a lui DEQ2 (cheile "1-thr", "2-f" ..., ca in WING Edit) */
  const deqBand = (n, f)=>[L(n + "-thr", "THR " + n, -60, 0, 121, "dB", -20), E(n + "-ratio", "RATIO " + n, [1.2, 1.3, 1.5, 2, 3, 5, 10], 2),
    L(n + "-att", "ATTACK " + n, 0, 200, 201, "ms", 50), G(n + "-rel", "RELEASE " + n, 20, 4000, 130, "ms", 300),
    E(n + "-filt", "DETECTOR " + n, ["OFF", "BP", "LP6", "LP12", "HP6", "HP12"], "BP"), L(n + "-g", "GAIN " + n, -15, 15, 301, "dB", 0),
    G(n + "-f", "FREQ " + n, 20, 20000, 961, "Hz", f), G(n + "-q", "Q " + n, 0.442, 10, 181, "", 1), E(n + "-mode", "MODE " + n, ["low", "high"], "high")];
  /* o banda a lui 3CMP: "1-thr" ... "3-rel" */
  const cmpBand = (n)=>[L(n + "-thr", "THR " + n, -60, 0, 121, "dB", 0), E(n + "-ratio", "RATIO " + n, [1.5, 2, 3, 4, 6, 10, 20], 3),
    L(n + "-att", "ATTACK " + n, 0, 200, 201, "ms", 10), G(n + "-rel", "RELEASE " + n, 20, 4000, 130, "ms", 350), L(n + "-g", "GAIN " + n, -12, 12, 49, "dB", 0)];
  const GATE_MODELS = [
    {id:"GATE", name:"WING GATE", face:"wing", hw:"poarta WING (accent după Klark Teknik DN530)", params:[
      L("thr", "THR", -80, 0, 161, "dB", -40), L("range", "RANGE", 3, 60, 115, "dB", 40),
      L("att", "ATTACK", 0, 120, 121, "ms", 10), L("hld", "HOLD", 0, 200, 201, "ms", 10),
      G("rel", "RELEASE", 4, 4000, 130, "ms", 200), L("acc", "ACCENT", 0, 100, 21, "%", 0),
      E("ratio", "RATIO", ["1:1.5", "1:2", "1:3", "1:4", "gate"], "1:3")]},
    {id:"DUCK", name:"WING DUCKER", face:"wing", hw:"ducker WING", params:[
      L("thr", "THR", -80, 0, 161, "dB", -30), L("range", "RANGE", 3, 60, 115, "dB", 20),
      L("att", "ATTACK", 0, 120, 121, "ms", 10), L("hld", "HOLD", 1, 200, 200, "ms", 10),
      L("rel", "RELEASE", 20, 4000, 130, "ms", 300)]},
    {id:"E88", name:"EVEN 88 GATE", face:"neve", hw:"după poarta consolei Neve 88RS", params:[
      L("thr", "THR", -40, 0, 81, "dB", -20), L("hyst", "HYST", 0, 25, 51, "dB", 3),
      L("range", "RANGE", 0, 60, 61, "dB", 40), G("rel", "RELEASE", 100, 3000, 130, "ms", 300),
      B("fast", "FAST ATT"), B("m40", "THR -40")]},
    {id:"9000G", name:"SOUL 9000 GATE", face:"ssl", hw:"după poarta SSL 9000", params:[
      L("thr", "THR", -40, 0, 81, "dB", -20), L("range", "RANGE", 0, 40, 41, "dB", 20),
      G("hld", "HOLD", 10, 4000, 130, "ms", 10), G("rel", "RELEASE", 100, 4000, 130, "ms", 500),
      B("fast", "FAST ATT"), E("mode", "MODE", ["GATE", "EXP"], "GATE")]},
    {id:"D241", name:"DRAW MORE 241", face:"drawmer", hw:"după gate-ul Drawmer DL241", params:[
      L("thr", "THR", -80, 0, 161, "dB", -40), B("slow", "SLOW")]},
    {id:"DS902", name:"BDX902 DEESSER", face:"dbx", hw:"după de-esser-ul dbx 902", params:[
      G("f", "FREQ", 800, 8000, 130, "Hz", 5000), L("range", "RANGE", 3, 12, 19, "dB", 6), // pasi de 0,5 dB, ca in scenele reale
      E("mode", "MODE", ["FULL", "HF"], "FULL")]},
    {id:"WAVE", name:"WAVE DESIGNER", face:"spl", hw:"după SPL Transient Designer", params:wave([])},
    {id:"DEQ", name:"DYNAMIC EQ", face:"wing", hw:"EQ dinamic WING", params:[
      L("thr", "THR", -60, 0, 121, "dB", -20), E("ratio", "RATIO", [1.2, 1.3, 1.5, 2, 3, 5, 10], 2),
      L("att", "ATTACK", 0, 200, 201, "ms", 20), G("rel", "RELEASE", 20, 4000, 130, "ms", 200),
      E("filt", "DETECTOR", ["OFF", "BP", "LP6", "LP12", "HP6", "HP12"], "BP"),
      L("g", "GAIN", -15, 15, 301, "dB", 0), G("f", "FREQ", 20, 20000, 961, "Hz", 1000),
      G("q", "Q", 0.442, 10, 181, "", 2), E("mode", "MODE", ["low", "high"], "high")]},
    {id:"DEQ2", name:"DUAL DYNAMIC EQ", face:"wing", hw:"EQ dinamic WING pe două benzi (firmware 3.1)", params:[...deqBand("1", 200), ...deqBand("2", 3000)]},
    {id:"WARM", name:"SOUL WARMTH PRE", face:"ssl", hw:"după preamplificatorul consolei SSL", params:[
      L("drv", "DRIVE", 10, 100, 91, "%", 30), L("hrm", "HARM", -100, 100, 201, "", 0),
      L("col", "COLOR", -1, 1, 41, "", 0), L("trim", "TRIM", -18, 6, 49, "dB", 0), L("wmix", "MIX", 0, 100, 101, "%", 100), MIX()]},
    {id:"76LA", name:"76 LIMITER AMP", face:"fet", hw:"după UREI 1176 (FET)", params:fet([])},
    {id:"LA", name:"LA LEVELER", face:"la", hw:"după Teletronix LA-2A (optic)", params:la([])},
    {id:"RIDE", name:"AUTO RIDER", face:"wing", hw:"după Waves Vocal Rider", params:ride([])},
    {id:"PSE", name:"SOURCE EXTRACTOR", face:"neve", hw:"după Rupert Neve PSE-545", params:pse()},
    {id:"CMB", name:"PSE/LA COMBO", face:"la", hw:"PSE-545 urmat de LA-2A", params:[...pse(),
      L("ingain", "GAIN", 0, 100, 101, "", 50), L("cpeak", "PEAK", 0, 100, 101, "", 50),
      E("cmode", "MODE", ["COMP", "LIM"], "COMP")]},
  ];
  const DYN_MODELS = [
    {id:"COMP", name:"WING COMPRESSOR", face:"wing", hw:"compresorul WING", params:[
      L("thr", "THR", -60, 0, 121, "dB", -10), E("ratio", "RATIO", COMP_RATIOS, 3),
      I("knee", "KNEE", 0, 5, 3), E("det", "DETECTOR", ["PEAK", "RMS"], "RMS"),
      L("att", "ATTACK", 0, 120, 121, "ms", 50), L("hld", "HOLD", 1, 200, 200, "ms", 20),
      G("rel", "RELEASE", 4, 4000, 130, "ms", 153), E("env", "ENVELOPE", ["LIN", "LOG"], "LOG"),
      B("auto", "AUTO"), GAIN(), MIX()]},
    {id:"EXP", name:"WING EXPANDER", face:"wing", hw:"expanderul WING", params:[
      L("thr", "THR", -60, 0, 121, "dB", -30), E("ratio", "RATIO", COMP_RATIOS, 2),
      I("knee", "KNEE", 0, 5, 3), E("det", "DETECTOR", ["PEAK", "RMS"], "RMS"),
      L("att", "ATTACK", 0, 120, 121, "ms", 10), L("hld", "HOLD", 1, 200, 200, "ms", 20),
      G("rel", "RELEASE", 4, 4000, 130, "ms", 153), E("env", "ENVELOPE", ["LIN", "LOG"], "LOG"),
      B("auto", "AUTO"), GAIN(), MIX()]},
    {id:"B160", name:"BDX 160 COMP", face:"dbx", hw:"după dbx 160 (VCA)", params:[
      G("thr", "THR", 0.01, 5, 65, "V", 0.5), E("comp", "COMP", COMP_RATIOS.slice(0, 16), 3), GAIN(), MIX()]}, // cheia WING: comp
    {id:"B560", name:"BDX 560 EASY", face:"dbx", hw:"după dbx 560A (OverEasy)", params:[
      L("thr", "THR", -40, 20, 121, "dBu", 0),
      E("ratio", "RATIO", [1.1, 1.2, 1.5, 2, 3, 4, 5, 7, 10, 50, 999, -5, -3, -2, -1], 3),
      B("easy", "EASY", true), GAIN(), MIX()]},
    {id:"D241", name:"DRAW MORE COMP", face:"drawmer", hw:"după compresorul Drawmer DL241", params:[
      L("thr", "THR", -60, 0, 121, "dB", -20),
      E("ratio", "RATIO", [1.1, 1.2, 1.3, 1.5, 1.7, 2, 3, 3.5, 4, 5, 6, 8, 10, 20, 50, 100], 3),
      L("att", "ATTACK", 0.5, 100, 65, "ms", 10), G("rel", "RELEASE", 50, 5000, 130, "ms", 300),
      L("lim", "LIMITER", 0, 20, 41, "dBu", 20), G("lrel", "LIM REL", 50, 5000, 130, "ms", 200),
      B("auto", "AUTO"), GAIN(), MIX()]},
    {id:"ECL33", name:"EVEN COMP/LIM", face:"neve", hw:"după Neve 33609", params:[
      B("lon", "LIMITER"), L("lthr", "LIM THR", -12, 0, 25, "dB", -6),
      E("lrec", "LIM REC", ["50", "100", "200", "800", "A1", "A2"], "100"), B("lfast", "LIM FAST"),
      B("con", "COMP", true), L("cthr", "CMP THR", -35, -5, 61, "dB", -20),
      E("ratio", "RATIO", ["1.5", "2.0", "3.0", "4.0", "6.0"], "2.0"),
      E("crec", "CMP REC", ["100", "400", "800", "1500", "A1", "A2"], "400"), B("cfast", "CMP FAST"), L("cgain", "C GAIN", 0, 20, 41, "dB", 0), GAIN(), MIX()]},
    {id:"9000C", name:"SOUL 9000", face:"ssl", hw:"după compresorul SSL 9000", params:[
      L("thr", "THR", -48, 0, 97, "dB", -20),
      E("ratio", "RATIO", [1.3, 1.43, 1.57, 1.8, 2, 2.8, 3.3, 4, 5, 6, 7, 9, 12, 20, 50, 100], 4),
      B("fast", "FAST ATT"), G("rel", "RELEASE", 100, 4000, 65, "ms", 300), B("peak", "PEAK"), GAIN(), MIX()]},
    {id:"SBUS", name:"SOUL BUS COMP", face:"ssl", hw:"după SSL G-Bus", params:[
      L("thr", "THR", -48, 0, 81, "dB", -20), E("ratio", "RATIO", [1.5, 2, 3, 4, 5, 10], 4),
      E("att", "ATTACK", [0.1, 0.3, 1, 3, 10, 30], 10), E("rel", "RELEASE", [0.1, 0.2, 0.4, 0.8, 1.6, "AUTO"], "AUTO"),
      GAIN(), MIX()]},
    {id:"RED3", name:"RED3 COMPRESSOR", face:"red", hw:"după Focusrite Red 3", params:[
      L("thr", "THR", -48, 0, 97, "dB", -20),
      E("ratio", "RATIO", [1.1, 1.2, 1.3, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10], 3),
      L("att", "ATTACK", 1, 50, 65, "ms", 10), G("rel", "RELEASE", 100, 4000, 65, "ms", 400),
      B("auto", "AUTO"), GAIN(), MIX()]},
    {id:"76LA", name:"76 LIMITER AMP", face:"fet", hw:"după UREI 1176 (FET)", params:fet([GAIN(), MIX()])},
    {id:"LA", name:"LA LEVELER", face:"la", hw:"după Teletronix LA-2A (optic)", params:la([GAIN(), MIX()])},
    {id:"F670", name:"FAIR KID", face:"fair", hw:"după Fairchild 670 (variable-mu)", params:[
      L("in", "INPUT", -20, 0, 81, "dB", 0), L("thr", "THR", 0, 10, 41, "", 5),
      I("time", "TIME CONSTANT", 1, 6, 1), L("bias", "BIAS", 0, 1, 101, "", 0.5), GAIN(), MIX()]},
    {id:"BLISS", name:"ETERNAL BLISS", face:"elysia", hw:"după Elysia mpressor", params:[
      L("thr", "THR", -50, 0, 101, "dB", -20), E("ratio", "RATIO", [1.2, 1.3, 1.6, 2, 3, -1, -2, -3, -4], 2),
      L("att", "ATTACK", 0.4, 150, 65, "ms", 10), G("rel", "RELEASE", 5, 1200, 65, "ms", 200),
      B("afast", "AUTO FAST"), B("alog", "ANTI LOG"), B("glon", "GR LIMIT ON"), L("glim", "GR LIMIT", -21, 0, 43, "dB", -12),
      GAIN(), MIX()]},
    {id:"NSTR", name:"NO-STRESSOR", face:"dist", hw:"după Empirical Labs Distressor", params:[
      L("in", "INPUT", 0, 10, 101, "", 5), L("out", "OUTPUT", 0, 10, 101, "", 5),
      L("att", "ATTACK", 0, 10, 101, "", 5), L("rel", "RELEASE", 0, 10, 101, "", 5),
      E("ratio", "RATIO", ["1.5:1", "2:1", "3:1", "4:1", "6:1", "10:1", "20:1", "NUKE"], "4:1"), GAIN(), MIX()]},
    {id:"WAVE", name:"WAVE DESIGNER", face:"spl", hw:"după SPL Transient Designer", params:wave([GAIN(), MIX()])},
    {id:"RIDE", name:"AUTO RIDER", face:"wing", hw:"după Waves Vocal Rider", params:ride([GAIN(), MIX()])},
    {id:"2250", name:"PIA2250 RACK", face:"api", hw:"după API 2500 (225L)", params:[
      L("thr", "THR", 0, 10, 101, "", 5), L("ratio", "RATIO", 0, 10, 101, "", 5),
      E("att", "ATTACK", ["FAST", "MED", "SLOW"], "MED"), G("rel", "RELEASE", 50, 3000, 130, "ms", 300),
      E("knee", "KNEE", ["HARD", "SOFT"], "SOFT"), E("type", "TYPE", ["OLD", "NEW"], "NEW"), GAIN(), MIX()]},
    {id:"L100", name:"LTA100 LEVELER", face:"la", hw:"după Summit Audio TLA-100A", params:[
      L("ingain", "GAIN", 0, 10, 101, "", 5), L("gr", "GAIN RED", 0, 10, 101, "", 5),
      E("att", "ATTACK", ["FAST", "MED", "SLOW"], "MED"), E("rel", "RELEASE", ["FAST", "MED", "SLOW"], "MED"),
      GAIN(), MIX()]},
    /* noi in firmware 3.1 / 3.3 (cheile si valorile implicite din WING Edit 3.3.3; scarile sunt estimate) */
    {id:"E88C", name:"EVEN 88 COMP", face:"neve", hw:"după compresorul consolei Neve 88RS", params:[
      L("thr", "THR", -20, 20, 81, "dB", 0), B("thrpull", "THR -20"), L("ratio", "RATIO", 1.1, 20, 190, "", 3),
      E("att", "ATTACK", ["FAST", "SLOW"], "SLOW"), G("rel", "RELEASE", 50, 3000, 130, "ms", 350), E("knee", "KNEE", ["SOFT", "HARD"], "SOFT"), GAIN(), MIX()]},
    {id:"LMT", name:"LMT COMPRESSOR", face:"ssl", hw:"după compresorul Listen Mic al consolei SSL 4000E", params:[
      B("con", "C ON", true), L("comp", "COMP", 0, 20, 41, "", 10), L("cgain", "C GAIN", 0, 24, 49, "dB", 0),
      B("ton", "T ON"), L("trans", "TRANS", -100, 100, 201, "%", 0), L("tspd", "T SPEED", 0, 1, 101, "", 0.5),
      L("tgain", "T GAIN", -12, 12, 49, "dB", 0), GAIN(), MIX()]},
    {id:"ONEC", name:"ONE KNOB COMP", face:"wing", hw:"compresor cu un singur buton (prag, raport și timpi împreună)", params:[
      L("gr", "AMOUNT", 0, 10, 101, "", 3), B("dag", "AUTO GAIN", true), GAIN(), MIX()]},
    {id:"3CMP", name:"THREE BAND COMP", face:"wing", hw:"compresor WING pe trei benzi", params:[
      I("knee", "KNEE", 0, 10, 5), G("lmf", "LO/MID F", 40, 1000, 130, "Hz", 200), G("mhf", "MID/HI F", 500, 12000, 130, "Hz", 2000),
      ...cmpBand("1"), ...cmpBand("2"), ...cmpBand("3"), GAIN(), MIX()]},
    {id:"CMB", name:"PSE/LA COMBO", face:"la", hw:"PSE-545 urmat de LA-2A", params:[...pse(),
      L("ingain", "GAIN", 0, 100, 101, "", 50), L("cpeak", "PEAK", 0, 100, 101, "", 50),
      E("cmode", "MODE", ["COMP", "LIM"], "COMP"), GAIN(), MIX()]},
  ];
  const MODELS = {gate:GATE_MODELS, dyn:DYN_MODELS};
  /* valorile implicite din WING Edit 3.3.3 (cand alegi un model), citite din aplicatie; aliniate la
     optiunile / scara fiecarui parametru de aici. Un model din ambele liste (76LA, LA) le ia pe ale lui. */
  const WE_DEFS = {
    gate:{DUCK:{thr:-20, att:100, hld:100, rel:500}, E88:{thr:-35, hyst:6, range:60, rel:350}, "9000G":{thr:-35, range:40, hld:50, rel:800},
      DS902:{range:4, mode:"HF"}, DEQ:{att:50, rel:300, q:1}, PSE:{thr:0, depth:12}, CMB:{thr:-36, depth:12, ingain:40, cpeak:0},
      RIDE:{hld:1.5}, WARM:{drv:33}},
    dyn:{COMP:{rel:150, auto:true}, EXP:{thr:-40, ratio:3, att:50, hld:100, rel:150, knee:1, auto:true}, D241:{rel:400, lim:20, lrel:400, auto:true},
      ECL33:{lthr:-5, lrec:"A1", cthr:-15, ratio:3, crec:"A1"}, "9000C":{thr:-10, ratio:3, rel:400}, SBUS:{thr:-12, ratio:3},
      RED3:{thr:-12, att:20}, "76LA":{in:-30, out:-27, att:2, rel:2, ratio:8}, LA:{ingain:40, peak:20}, F670:{in:-10, time:2, bias:1},
      BLISS:{thr:-15, ratio:3, rel:100}, NSTR:{in:4, out:3, att:4, ratio:"3:1"}, "2250":{thr:2, ratio:3, rel:200}, L100:{ingain:3, gr:3}}};
  /* o valoare pe scara parametrului: optiunea egala (si "high" = "HIGH"), altfel cea mai apropiata; numerele intre a..b */
  function fitVal(p, v){
    if (p.t === "bool") return v === true || v === 1 || v === "1" || String(v).toUpperCase() === "ON";
    if (p.t === "enum"){
      const o = p.opts.map(x=>Array.isArray(x) ? x[0] : x);
      const hit = o.find(x=>String(x).toLowerCase() === String(v).toLowerCase() || (Number.isFinite(+v) && String(v) !== "" && +x === +v));
      if (hit !== undefined) return hit;
      let best = p.def, bd = Infinity;
      if (Number.isFinite(+v)) for (const x of o) if (Number.isFinite(+x) && Math.abs(+x - +v) < bd){ bd = Math.abs(+x - +v); best = x; }
      return best;
    }
    return Math.min(Math.max(+v, p.a), p.b);
  }
  for (const slot of ["gate", "dyn"]) for (const m of MODELS[slot]){
    const o = WE_DEFS[slot][m.id] || (m.id !== "D241" && WE_DEFS[slot === "gate" ? "dyn" : "gate"][m.id]); if (!o) continue;
    for (const p of m.params) if (o[p.key] !== undefined) p.def = fitVal(p, o[p.key]);
  }
  /* firmware 3.1: orice model de gate / dinamica merge in ambele sloturi (si pe AUX).
     Un id care exista in ambele liste (D241, WAVE, 76LA, LA, RIDE, CMB) e varianta slotului. */
  const OTHER_SLOT = {gate:"dyn", dyn:"gate"};
  const modelOf = (slot, id)=> MODELS[slot].find(m=>m.id === id) || (MODELS[OTHER_SLOT[slot]] || []).find(m=>m.id === id) || null;
  const slotModels = (slot)=> [...MODELS[slot], ...(MODELS[OTHER_SLOT[slot]] || []).filter(m=>!MODELS[slot].some(x=>x.id === m.id))];
  /* model din scena pe care simulatorul nu-l stie (ex. unul nou din firmware): il aratam cu numele lui, ocolit */
  const unknownModel = (id)=> ({id, name:String(id) + " (necunoscut)", params:[], unknown:true});
  function defaults(slot, id){
    const m = modelOf(slot, id), o = {};
    if (m) for (const p of m.params) o[p.key] = snap(p, p.def); // pe grila WING
    if (o.mix === undefined) o.mix = 100;
    if (o.gain === undefined) o.gain = 0;
    return o;
  }

  const NOTES = {
    gate:{
      GATE:"Sub THRESHOLD coboară canalul cu RANGE dB. RATIO 1:1.5…1:4 = expander, gate = închis de tot. ACCENT dă până la +12 dB în primele 50 ms după deschidere.",
      DUCK:"Când semnalul (sau sidechain-ul) trece de prag, canalul scade cu RANGE dB.",
      E88:"HYSTERESIS = cât trebuie să scadă sub prag ca să se închidă. THR −40 mută pragul cu 40 dB mai jos.",
      "9000G":"FAST ATT = deschidere în 0,1 ms. MODE EXP = expander 1:2 în loc de gate.",
      D241:"Doar prag; SLOW = închidere lentă.",
      DS902:"FREQUENCY = de unde începe sâsâitul, RANGE = cât îl taie. FULL scade tot semnalul, HF doar frecvențele de sus.",
      WAVE:"ATTACK + scoate atacul în față, − îl îndulcește. SUSTAIN + lungește coada, − o scurtează.",
      DEQ:"O bandă de EQ care lucrează doar când nivelul din banda de detecție trece pragul (mode high) sau scade sub el (mode low). GAIN = cât, cel mult.",
      WARM:"DRIVE = cât împinge, HARMONICS = armonice, COLOR = mai cald (−) sau mai strălucitor (+).",
      "76LA":"Pragul e fix. INPUT împinge semnalul în compresor, OUTPUT compensează. ATTACK și RELEASE: 1 = cel mai lent, 7 = cel mai rapid. ALL = toate butoanele de ratio apăsate.",
      LA:"PEAK REDUCTION = cât trage în jos, GAIN = câștig după compresie. Attack lent (~10 ms), release în două trepte. COMP ≈ 3:1, LIM ≈ ∞:1.",
      RIDE:"Duce canalul spre TARGET cât timp semnalul e peste THRESHOLD, cu cel mult RANGE dB în sus sau în jos.",
      PSE:"Expander care coboară bleed-ul dintre fraze cu până la DEPTH dB.",
      CMB:"PSE urmat de LA-2A.",
      DEQ2:"Două benzi de EQ dinamic (1 și 2), fiecare cu detector, prag, ratio, attack / release și GAIN proprii. Banda 1 pornește de la 200 Hz, banda 2 de la 3 kHz."},
    dyn:{
      COMP:"THRESHOLD, RATIO, KNEE 0–5, ATTACK / HOLD / RELEASE. AUTO = release după program, ENVELOPE LOG = release natural.",
      EXP:"Sub prag coboară semnalul după RATIO.",
      B160:"Prag în volți (0,775 V = 0 dBu); attack și release sunt automate, ca pe dbx 160.",
      B560:"Prag în dBu. OVEREASY = knee moale. Ratio negativ = semnalul scade când crește (efect).",
      D241:"Compresor plus limitator separat (LIMITER = pragul limitatorului).",
      ECL33:"Limitator și compresor separate, fiecare cu recovery propriu (A1 / A2 = automat).",
      "9000C":"FAST ATT = attack rapid; PEAK sau RMS.",
      SBUS:"Compresorul de grup: ATTACK și RELEASE pe trepte, AUTO = release după program.",
      RED3:"AUTO = release după program.",
      "76LA":"Pragul e fix. INPUT împinge semnalul în compresor, OUTPUT compensează. ATTACK și RELEASE: 1 = cel mai lent, 7 = cel mai rapid. ALL = toate butoanele de ratio apăsate.",
      LA:"PEAK REDUCTION = cât trage în jos, GAIN = câștig după compresie. Attack lent (~10 ms), release în două trepte. COMP ≈ 3:1, LIM ≈ ∞:1.",
      F670:"TIME CONSTANT 1–6 (5 și 6 = automat), BIAS = cât de repede crește ratio-ul.",
      E88C:"Compresorul consolei 88RS: THRESHOLD ±20 dB (THR −20 îl coboară cu 20 dB), RATIO continuu, ATTACK FAST / SLOW, RELEASE în ms, KNEE SOFT / HARD.",
      LMT:"Compresorul „Listen Mic”: COMPRESS = cât strivește (foarte rapid, ratio mare), COMP GAIN = câștigul după. TRANS ON pornește modelarea transientelor: TRANSIENTS + scoate atacul, − îl îndulcește; T SPEED = cât de repede, T GAIN = câștig.",
      ONEC:"Un singur buton: AMOUNT mută împreună pragul, ratio-ul și timpii. AUTO GAIN compensează nivelul.",
      "3CMP":"Trei benzi (LO / MID / HI) despărțite la LO/MID F și MID/HI F, fiecare cu compresorul ei (THR, RATIO, ATTACK, RELEASE) și GAIN după. KNEE e comun.",
      BLISS:"Ratio negativ = efect (semnalul scade peste prag). GR LIMIT = reducerea maximă.",
      NSTR:"INPUT împinge, OUTPUT compensează. NUKE = limitator brickwall.",
      WAVE:"ATTACK + scoate atacul în față, − îl îndulcește. SUSTAIN + lungește coada, − o scurtează.",
      RIDE:"Duce canalul spre TARGET cât timp semnalul e peste THRESHOLD, cu cel mult RANGE dB.",
      "2250":"THRESHOLD și RATIO pe scala 0–10, KNEE HARD / SOFT. TYPE OLD = detector RMS, NEW = vârf.",
      L100:"GAIN REDUCTION = cât trage în jos; ATTACK și RELEASE pe trei trepte.",
      CMB:"PSE urmat de LA-2A."}
  };
  for (const slot of ["gate", "dyn"]) for (const m of MODELS[slot]) m.note = NOTES[slot][m.id] || "";

  /* sectiunea FILTER si EQ-ul STD (domeniile din WING Remote Protocols) */
  const FLT = {
    lc:B("lc", "LOW CUT"), lcf:G("lcf", "LC FREQ", 20, 2000, 641, "Hz", 100), lcs:E("lcs", "LC SLOPE", ["6", "12", "18", "24"], "24"),
    hc:B("hc", "HIGH CUT"), hcf:G("hcf", "HC FREQ", 50, 20000, 833, "Hz", 10000), hcs:E("hcs", "HC SLOPE", ["6", "12"], "12"),
    tf:B("tf", "TOOL FILT"), mdl:E("mdl", "TOOL TYPE", ["TILT", "MAX", "AP1", "AP2"], "TILT"),
    tilt:L("tilt", "TILT", -6, 6, 49, "dB", 0), low:L("low", "LOW CONT", 0, 100, 101, "%", 0),
    proc:L("proc", "HIGH PROC", 0, 100, 101, "%", 0), freq:G("freq", "FREQ", 100, 10000, 100, "Hz", 1000),
    f:G("f", "FREQ", 100, 10000, 100, "Hz", 1000), q:G("q", "Q", 0.442, 10, 181, "", 1)
  };
  const TOOL_PARAMS = {TILT:["tilt"], MAX:["low", "proc"], AP1:["freq"], AP2:["f", "q"]};
  const TOOL_NAMES = {TILT:"TILT EQ", MAX:"MAXER", AP1:"AP 90", AP2:"AP 180"};
  const EQB = [
    {k:"l", name:"LOW", f:G("lf", "FREQ", 20, 2000, 641, "Hz", 80), type:"leq"},
    {k:"1", name:"1", f:G("1f", "FREQ", 20, 20000, 961, "Hz", 250)},
    {k:"2", name:"2", f:G("2f", "FREQ", 20, 20000, 961, "Hz", 800)},
    {k:"3", name:"3", f:G("3f", "FREQ", 20, 20000, 961, "Hz", 2500)},
    {k:"4", name:"4", f:G("4f", "FREQ", 20, 20000, 961, "Hz", 6000)},
    {k:"h", name:"HIGH", f:G("hf", "FREQ", 20, 20000, 961, "Hz", 12000), type:"heq"}];
  const BAND_COLORS = ["#e5484d", "#f5a524", "#e2d21d", "#3fb96b", "#3d8bfd", "#b46bff"];
  const BAND_COLORS8 = ["#e5484d", "#f5a524", "#e2d21d", "#3fb96b", "#1fb5b5", "#3d8bfd", "#7a6bff", "#c46bff"];
  /* benzile EQ-ului, dupa cum arata nodul "eq": canal L 1-4 H, bus / main /
     matrice L 1-6 H, PIA 560 cu 10 benzi fixe. k = cheia benzii, gk = cheia
     gain-ului, lab = eticheta de pe grafic. */
  const EQB6 = {"5":{k:"5", name:"5", f:G("5f", "FREQ", 20, 20000, 961, "Hz", 4000)},
    "6":{k:"6", name:"6", f:G("6f", "FREQ", 20, 20000, 961, "Hz", 8000)}};
  const PIA_B = [["31", 31], ["63", 63], ["125", 125], ["250", 250], ["500", 500], ["1k", 1000], ["2k", 2000], ["4k", 4000], ["8k", 8000], ["16k", 16000]];
  function eqBands(eq){
    eq = eq || {};
    if (VEQ[eq.mdl]) return [];
    if (eq.mdl === "PIA")
      return PIA_B.map(([k, f], i)=>({k, name:k, lab:k, gk:k, pia:true, f:{key:null, def:f}, color:BAND_COLORS8[i % 8]}));
    const six = eq["5f"] != null || eq["5g"] != null || eq["6f"] != null;
    const list = six ? [EQB[0], EQB[1], EQB[2], EQB[3], EQB[4], EQB6["5"], EQB6["6"], EQB[5]] : EQB;
    const cols = six ? BAND_COLORS8 : BAND_COLORS;
    return list.map((b, i)=>Object.assign({}, b, {gk:b.k + "g", lab:b.k === "l" ? "L" : b.k === "h" ? "H" : b.k, color:cols[i]}));
  }
  const isCutType = (t)=> t === "CUT" || /^(LR|BW)(12|24|48)$/.test(t || "");
  /* ---------- modelele vintage de EQ (cheile din WING Remote Protocols 3.0.6;
     sunetul e in worklet.js, veqStages). Butoanele au scarile aparatelor
     (0..10, -5..+5); dedesubt se vede valoarea in Hz / dB. */
  const hzT = (f)=> f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 1 : 2).replace(/\.?0+$/, "") + " kHz" : Math.round(f) + " Hz";
  const KF = (m, key, label, def)=> Object.assign(L(key, label, 0, 10, 101, "", def), {disp:(v)=>hzT(k10(v, VEQ_RANGE[m][key][0], VEQ_RANGE[m][key][1]))});
  const KQ = (m, key, label)=> Object.assign(L(key, label, 0, 10, 101, "", 5), {disp:(v)=>"Q " + k10(v, VEQ_RANGE[m][key][0], VEQ_RANGE[m][key][1]).toFixed(2)});
  const KG = (m, key, label)=> Object.assign(L(key, label, -5, 5, 101, "", 0), {disp:(v)=>{ const d = (+v || 0) * VEQ_GAIN[m]; return (d > 0 ? "+" : "") + d.toFixed(1) + " dB"; }});
  const K10 = (key, label, def)=> Object.assign(L(key, label, 0, 10, 101, "", def || 0), {disp:(v)=>(+v || 0).toFixed(1)});
  const VMIX = ()=>L("mix", "MIX", 0, 125, 126, "%", 100);
  /* valorile de pornire = cele din WING Edit 3.3.3 (aceleasi ca la FX-urile cu acelasi EQ) */
  const VEQ = {
    SOUL:{name:"SOUL ANALOGUE", hw:"după EQ-ul consolei SSL 4000 E", groups:[
      ["LF", [KF("SOUL", "lf", "LO FREQ", 2), KG("SOUL", "lg", "LO GAIN")]],
      ["LMF", [KF("SOUL", "lmf", "LM FREQ", 6), KQ("SOUL", "lmq", "LM Q"), KG("SOUL", "lmg", "LM GAIN"), B("lmf3", "LM /3", true)]],
      ["HMF", [KF("SOUL", "hmf", "HM FREQ", 3), KQ("SOUL", "hmq", "HM Q"), KG("SOUL", "hmg", "HM GAIN"), B("hmf3", "HM x3")]],
      ["HF", [KF("SOUL", "hf", "HF FREQ", 8), KG("SOUL", "hg", "HF GAIN")]]]},
    E88:{name:"EVEN 88 FORMANT", hw:"după EQ-ul consolei Neve 88RS", groups:[
      ["LF", [KF("E88", "lf", "LF FREQ", 2), KG("E88", "lg", "LF GAIN"), E("lq", "LF Q", ["LOW", "HIGH"], "LOW"), E("lt", "LF TYPE", ["BELL", "SHELV"], "SHELV")]],
      ["LMF", [KF("E88", "lmf", "LM FREQ", 3), KQ("E88", "lmq", "LM Q"), KG("E88", "lmg", "LM GAIN")]],
      ["HMF", [KF("E88", "hmf", "HM FREQ", 5), KQ("E88", "hmq", "HM Q"), KG("E88", "hmg", "HM GAIN")]],
      ["HF", [KF("E88", "hf", "HF FREQ", 7), KG("E88", "hg", "HF GAIN"), E("hq", "HF Q", ["LOW", "HIGH"], "LOW"), E("ht", "HF TYPE", ["BELL", "SHELV"], "SHELV")]]]},
    E84:{name:"EVEN 84", hw:"după Neve 1084", groups:[
      ["LF", [E("lf", "LF FREQ", ["OFF", "35", "60", "110", "220"], "35"), KG("E84", "lg", "LF GAIN")]],
      ["MID", [E("mf", "MID FREQ", ["OFF", "350", "700", "1k6", "3k2", "4k8", "7k2"], "1k6"), KG("E84", "mg", "MID GAIN"), E("mq", "MID Q", ["LOW", "HIGH"], "LOW")]],
      ["HF", [E("hf", "HF FREQ", ["10k", "12k", "16k", "OFF"], "16k"), KG("E84", "hg", "HF GAIN")]],
      ["OUTPUT", [L("g", "GAIN", -20, 20, 81, "dB", 0)]]]},
    F110:{name:"FORTISSIMO 110", hw:"după Focusrite ISA 110", groups:[
      ["PEQ", [B("peq", "PEQ ON", true)]],
      ["LMF", [KF("F110", "lmf", "LM FREQ", 7), KQ("F110", "lmq", "LM Q"), KG("F110", "lmg", "LM GAIN"), B("lmf3", "LM x3")]],
      ["HMF", [KF("F110", "hmf", "HM FREQ", 3), KQ("F110", "hmq", "HM Q"), KG("F110", "hmg", "HM GAIN"), B("hmf3", "HM x3")]],
      ["SHELF", [B("shv", "SHV ON", true), E("lf", "LF FREQ", ["33", "56", "95", "160", "270", "460"], "56"), KG("F110", "lg", "LF GAIN"),
        E("hf", "HF FREQ", ["3k3", "4k7", "6k8", "10k", "15k", "18k"], "10k"), KG("F110", "hg", "HF GAIN")]],
      ["OUTPUT", [L("g", "GAIN", -18, 18, 73, "dB", 0)]]]},
    PULSAR:{name:"PULSAR", hw:"după Pultec EQP-1A + MEQ-5", groups:[
      ["P1A LOW", [B("eq1", "EQ1 ON", true), E("1lf", "LF FREQ", ["20", "30", "60", "100"], "30"), K10("1lb", "LF BOOST"), K10("1latt", "LF ATT")]],
      ["P1A HIGH", [E("1hf", "HF FREQ", ["3k", "4k", "5k", "8k", "10k", "12k", "16k"], "10k"), K10("1hw", "HF WID", 5), K10("1hb", "HF BOOST"),
        E("1hattf", "HF ATT F", ["5k", "10k", "20k"], "20k"), K10("1hatt", "HF ATT")]],
      ["M5 MID", [B("eq5", "EQ5 ON", true), E("5lf", "LM FREQ", ["200", "300", "500", "700", "1k"], "300"), K10("5lb", "LM BOOST"),
        E("5mf", "MID FREQ", ["200", "300", "500", "700", "1k", "1k5", "2k", "3k", "4k", "5k", "7k"], "1k"), K10("5md", "MID DIP"),
        E("5hf", "HM FREQ", ["1k5", "2k", "3k", "4k", "5k"], "3k"), K10("5hb", "HM BOOST")]]]},
    MACH4:{name:"MACH EQ4", hw:"după Maag EQ4", groups:[
      ["BANDS", [KG("MACH4", "sub", "SUB"), KG("MACH4", "40", "40 Hz"), KG("MACH4", "160", "160 Hz"), KG("MACH4", "650", "650 Hz"), KG("MACH4", "2k5", "2.5 kHz")]],
      ["AIR BAND", [E("airm", "AIR MODE", ["OFF", "2k5", "5k", "10k", "20k", "40k"], "10k"), Object.assign(L("air", "AIR", 0, 10, 101, "", 0), {disp:(v)=>"+" + ((+v || 0) * 1.5).toFixed(1) + " dB"}),
        B("again", "AUTO GAIN")]]]}};
  /* ce modele de EQ are fiecare loc (ca pe WING): canal, AUX, bus / main / matrice */
  const EQ_MODELS = {ch:["STD", "SOUL", "E88", "E84", "F110", "PULSAR", "MACH4"], aux:["STD", "SOUL", "E88", "E84", "F110", "PULSAR"],
    route:["STD", "SOUL", "E88", "E84", "F110", "PULSAR", "PIA"]};
  const EQ_NAMES = {STD:"WING EQ", PIA:"PIA 560", SOUL:"SOUL ANALOGUE", E88:"EVEN 88 FORMANT", E84:"EVEN 84", F110:"FORTISSIMO 110", PULSAR:"PULSAR", MACH4:"MACH EQ4"};
  function veqDefaults(m){
    const d = {mix:100};
    for (const [, ps] of (VEQ[m] || {groups:[]}).groups) for (const p of ps) d[p.key] = snap(p, p.def);
    return d;
  }
  const eqG = (k)=>L(k + "g", "GAIN", -15, 15, 301, "dB", 0), eqQ = (k)=>G(k + "q", "Q", 0.442, 10, 181, "", 1);
  const EQ_MIX = L("mix", "MIX", 0, 125, 126, "%", 100);
  const PROC_ORDERS = ["GEDI", "GEID", "GIED", "IGED", "GDEI", "GDIE", "GIDE", "IGDE", "EGDI", "EGID", "EIGD", "IEGD",
    "EDGI", "EDIG", "EIDG", "IEDG", "DEGI", "DEIG", "DIEG", "IDEG", "DGEI", "DGIE", "DIGE", "IDGE"];

  /* ---------- valori: pozitia butonului (0..1) <-> valoare ---------- */
  /* legea fader-ului WING (nivelurile din FX: ECHO LVL, ER LVL, REV LVL ...): 0.5..1 -> -10..+10 dB,
     0.25..0.5 -> -30..-10, 0.0625..0.25 -> -60..-30, dedesubt -inf */
  const fdrU = (db)=> db <= -60 ? 0 : db >= -10 ? (db + 30) / 40 : db >= -30 ? (db + 50) / 80 : (db + 70) / 160;
  const fdrDb = (u)=> u >= 0.5 ? 40 * u - 30 : u >= 0.25 ? 80 * u - 50 : u >= 0.0625 ? 160 * u - 70 : -60;
  function toU(p, v){
    v = +v;
    if (p.law === "fader") return Math.min(1, Math.max(0, fdrU(v)));
    if (p.t === "log") return Math.log(Math.max(v, p.a) / p.a) / Math.log(p.b / p.a);
    return (v - p.a) / (p.b - p.a);
  }
  function fromU(p, u){
    u = Math.min(Math.max(u, 0), 1);
    if (p.law === "fader") return Math.min(p.b, Math.max(p.a, Math.round(fdrDb(u) * 10) / 10));
    const n = p.n || 101, k = Math.round(u * (n - 1)) / (n - 1);
    const v = p.t === "log" ? p.a * Math.pow(p.b / p.a, k) : p.a + (p.b - p.a) * k;
    return +v.toPrecision(6);
  }
  function fmt(p, v){
    if (p.t === "bool") return v ? "ON" : "OFF";
    if (p.t === "enum"){
      if (p.vlab && p.vlab[v] != null) return p.vlab[v]; // numele afisate (ex. prizele: TAP 3, PRE FDR, POST INS2)
      if (v === 999 || v === "999") return "∞";
      if (p.key === "ratio" && typeof v === "number") return v + ":1";
      if (p.key === "rel" && typeof v === "number") return v + " s";
      if (p.key === "att" && typeof v === "number") return v + " ms";
      if (p.key === "lcs" || p.key === "hcs") return v + " dB/oct";
      if (p.key === "mdl" && TOOL_NAMES[v]) return TOOL_NAMES[v];
      return String(v);
    }
    v = +v;
    const u = p.unit;
    if (u === "Hz") return v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 1 : 2) + "k" : (v < 100 ? v.toFixed(1) : Math.round(v)) + "";
    if (u === "ms") return v >= 1000 ? (v / 1000).toFixed(2) + "s" : (v < 10 ? v.toFixed(1) : Math.round(v)) + "";
    if (u === "dB" || u === "dBu") return (v > 0 && p.a < 0 ? "+" : "") + v.toFixed(1); // "+" doar la butoanele cu zero la mijloc
    if (u === "s") return v.toFixed(v < 1 ? 2 : 1);
    if (u === "V") return v.toFixed(v < 0.1 ? 3 : 2);
    if (p.key.endsWith("q") || p.key === "q") return v.toFixed(2);
    if (p.n && p.n - 1 === p.b - p.a) return Math.round(v) + "";
    return Math.abs(v) < 10 ? v.toFixed(1) : Math.round(v) + "";
  }
  function unitOf(p, v){
    if (p.unit === "Hz") return "Hz";
    if (p.unit === "ms") return +v >= 1000 ? "" : "ms";
    return p.unit || "";
  }

  /* ---------- buton rotativ (stil WING Edit) ---------- */
  function arcPath(cx, cy, r, a0, a1){
    const p = (a)=>[cx + r * Math.sin(a), cy - r * Math.cos(a)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1), large = (a1 - a0) > Math.PI ? 1 : 0;
    return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  }
  /* trage in sus/jos (Shift = fin), rotita, dublu-clic = valoarea implicita */
  function knob(p, value, onChange, opts){
    opts = opts || {};
    const el = document.createElement("div"); el.className = "wk" + (opts.big ? " big" : "") + (opts.small ? " sm" : "");
    el.dataset.key = p.key; el.tabIndex = 0;
    const A0 = -0.75 * Math.PI, A1 = 0.75 * Math.PI;
    el.innerHTML = '<div class="wkl"></div><svg viewBox="0 0 48 48"><circle class="wkb" cx="24" cy="24" r="15"/>'
      + '<path class="wkt"/><path class="wka"/><line class="wkp" x1="24" y1="24" x2="24" y2="11"/></svg><div class="wkv"></div>';
    el.querySelector(".wkl").textContent = opts.label || p.label;
    el.querySelector(".wkt").setAttribute("d", arcPath(24, 24, 20, A0, A1));
    if (opts.color) el.style.setProperty("--kc", opts.color);
    let v = value;
    const show = ()=>{
      const u = Math.min(Math.max(toU(p, v), 0), 1), a = A0 + (A1 - A0) * u;
      const z = (p.a < 0 && p.b > 0) ? A0 + (A1 - A0) * toU(p, 0) : A0;
      el.querySelector(".wka").setAttribute("d", Math.abs(a - z) < 0.01 ? "" : arcPath(24, 24, 20, Math.min(a, z), Math.max(a, z)));
      el.querySelector(".wkp").setAttribute("transform", `rotate(${(a * 180 / Math.PI).toFixed(1)} 24 24)`);
      const vv = el.querySelector(".wkv"); vv.textContent = fmt(p, v);
      const un = unitOf(p, v); if (un){ const sm = document.createElement("small"); sm.textContent = un; vv.appendChild(sm); }
      el.title = (opts.label || p.label) + ": " + fmt(p, v) + " " + un + " (trage sus/jos, Shift = fin, dublu-clic = implicit)";
    };
    const set = (nv)=>{ if (nv === v) return; v = nv; show(); onChange(v); };
    let drag = null;
    el.addEventListener("pointerdown", (e)=>{
      e.preventDefault(); el.focus(); try{ el.setPointerCapture(e.pointerId); }catch(_){}
      drag = {y:e.clientY, u:toU(p, v)}; el.classList.add("drag");
    });
    el.addEventListener("pointermove", (e)=>{
      if (!drag) return;
      set(fromU(p, drag.u + (drag.y - e.clientY) / (e.shiftKey ? 900 : 180)));
    });
    const end = ()=>{ drag = null; el.classList.remove("drag"); };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
    const step = (dir, fine)=>{ const n = p.n || 101; set(fromU(p, toU(p, v) + dir / (n - 1) * (fine ? 1 : Math.max(1, Math.round((n - 1) / 60))))); };
    el.addEventListener("wheel", (e)=>{ if (typeof weWheelOn === "function" && !weWheelOn()) return; e.preventDefault(); step(e.deltaY < 0 ? 1 : -1, e.shiftKey); }, {passive:false});
    el.addEventListener("keydown", (e)=>{
      if (e.key === "ArrowUp" || e.key === "ArrowRight"){ e.preventDefault(); step(1, e.shiftKey); }
      if (e.key === "ArrowDown" || e.key === "ArrowLeft"){ e.preventDefault(); step(-1, e.shiftKey); }
    });
    el.addEventListener("dblclick", ()=>set(snap(p, p.def))); // implicit, pe grila WING
    el.setValue = (nv)=>{ v = nv; show(); };
    show();
    return el;
  }
  function enumCtl(p, value, onChange){
    const el = document.createElement("div"); el.className = "wenum"; el.dataset.key = p.key;
    el.innerHTML = '<div class="wkl"></div><div class="wseg"></div>';
    el.querySelector(".wkl").textContent = p.label;
    const seg = el.querySelector(".wseg");
    for (const o of p.opts){
      const b = document.createElement("button"); b.textContent = fmt(p, o).replace(" dB/oct", ""); b.dataset.v = String(o);
      if (String(o) === String(value)) b.classList.add("on");
      b.addEventListener("click", ()=>{
        seg.querySelectorAll("button").forEach(x=>x.classList.toggle("on", x === b)); onChange(o);
      });
      seg.appendChild(b);
    }
    if (p.opts.length > 6) el.classList.add("many");
    return el;
  }
  function boolCtl(p, value, onChange){
    const el = document.createElement("div"); el.className = "wbool"; el.dataset.key = p.key;
    const b = document.createElement("button"); b.textContent = p.label;
    b.classList.toggle("on", !!value);
    b.addEventListener("click", ()=>{ const nv = !b.classList.contains("on"); b.classList.toggle("on", nv); onChange(nv); });
    el.appendChild(b); return el;
  }
  function control(p, value, onChange, opts){
    if (p.t === "enum") return enumCtl(p, value, onChange);
    if (p.t === "bool") return boolCtl(p, value, onChange);
    return knob(p, value, onChange, opts);
  }
  function onBtn(label, on, onChange){
    const b = document.createElement("button"); b.className = "sloton" + (on ? " on" : ""); b.textContent = label;
    b.addEventListener("click", ()=>{ const nv = !b.classList.contains("on"); b.classList.toggle("on", nv); onChange(nv); });
    return b;
  }

  /* ---------- raspuns in frecventa (aceleasi biquad-uri ca in worklet.js) ---------- */
  const FS = (typeof sampleRate === "number") ? sampleRate : 48000;
  const mkBQ = (st)=> new BQ().set(st[0], st[1], st[2], st[3]);
  function cresp(b, f){ // [re, im] pentru un biquad deja calculat
    const w = 2 * Math.PI * f / FS, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
    const br = b.b0 + b.b1 * c1 + b.b2 * c2, bi = -(b.b1 * s1 + b.b2 * s2);
    const ar = 1 + b.a1 * c1 + b.a2 * c2, ai = -(b.a1 * s1 + b.a2 * s2);
    const d = ar * ar + ai * ai;
    return [(br * ar + bi * ai) / d, (bi * ar - br * ai) / d];
  }
  function respDb(bqs, f, mix){
    let re = 1, im = 0;
    for (const b of bqs){ const [r, i] = cresp(b, f); const nr = re * r - im * i; im = re * i + im * r; re = nr; }
    if (mix !== undefined && mix !== 1){ re = 1 + (re - 1) * mix; im = im * mix; }
    const m = Math.sqrt(re * re + im * im);
    return m > 1e-6 ? 20 * Math.log10(m) : -120;
  }
  const eqActive = (eq)=> !!eq && eq.on !== false && (!eq.mdl || eq.mdl === "STD" || eq.mdl === "PIA" || !!VEQ[eq.mdl]);
  /* raspunsul total: FILTER + EQ (cu MIX), cum il aude canalul */
  /* raspunsul (dB) la frecventa f; prep() calculeaza o data biquad-urile */
  function chanPrep(wing, what){
    return {flt:what !== "eq" ? fltStages(wing.flt || {}).map(mkBQ) : [],
      eq:(what !== "flt" && wing.eq && eqActive(wing.eq)) ? eqStages(wing.eq).map(mkBQ) : [],
      mix:wing.eq ? numv(wing.eq.mix, 100) / 100 : 1};
  }
  function chanResp(wing, f, what, pre){
    const P = pre || chanPrep(wing, what);
    return respDb(P.flt, f) + (P.eq.length ? respDb(P.eq, f, P.mix) : 0);
  }
  const FREQS = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
  function prepCanvas(cv, hDef){
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 300, H = cv.clientHeight || hDef || 150;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return {g, W, H};
  }
  /* graficul in stilul WING Edit: 20 Hz – 20 kHz, +/-range dB */
  function drawResp(cv, wing, opts){
    opts = opts || {};
    const {g, W, H} = prepCanvas(cv, 160), R = opts.range || 18, mini = !!opts.mini;
    const fx = (f)=> Math.log10(f / 20) / 3 * W, fy = (db)=> H / 2 - db / R * (H / 2 - 4);
    g.fillStyle = "#0b0b0b"; g.fillRect(0, 0, W, H);
    g.lineWidth = 1; g.strokeStyle = "#1f1f1f";
    for (const f of FREQS){ g.beginPath(); g.moveTo(fx(f) + 0.5, 0); g.lineTo(fx(f) + 0.5, H); g.stroke(); }
    for (let d = -R + 6; d < R; d += 6){ g.strokeStyle = d === 0 ? "#3a3a3a" : "#1f1f1f"; g.beginPath(); g.moveTo(0, fy(d) + 0.5); g.lineTo(W, fy(d) + 0.5); g.stroke(); }
    if (!mini){
      g.fillStyle = "#6b6b6b"; g.font = "10px sans-serif";
      for (const f of FREQS.slice(0, -1)) g.fillText(f >= 1000 ? (f / 1000) + "k" : String(f), fx(f) + 3, H - 4);
      for (let d = -R + 6; d < R; d += 6) g.fillText((d > 0 ? "+" : "") + d, W - 22, fy(d) - 2);
    }
    const what = opts.what || "all";
    const N = Math.max(2, Math.round(W / (mini ? 2 : 1)));
    // curbele fiecarei benzi (slab, colorate)
    if (opts.bands && eqActive(wing.eq)){
      const mix = numv(wing.eq.mix, 100) / 100;
      eqBands(wing.eq).forEach((bd, i)=>{
        const st = eqBandStages(wing.eq, bd.k);
        if (!st.length || (st.length === 1 && Math.abs(st[0][3]) < 0.05)) return;
        const b = st.map(mkBQ);
        g.strokeStyle = bd.color + "66"; g.lineWidth = 1; g.beginPath();
        for (let k = 0; k <= N; k++){ const f = 20 * Math.pow(1000, k / N), y = fy(Math.max(Math.min(respDb(b, f, mix), R), -R)); k ? g.lineTo(k / N * W, y) : g.moveTo(0, y); }
        g.stroke();
      });
    }
    const on = opts.on !== false;
    g.strokeStyle = on ? (opts.color || "#f5b83d") : "#666"; g.lineWidth = mini ? 1.5 : 2; g.beginPath();
    const pts = [], pre = opts.stages ? {flt:opts.stages.map(mkBQ), eq:[], mix:1} : chanPrep(wing, what);
    for (let k = 0; k <= N; k++){
      const f = 20 * Math.pow(1000, k / N), db = chanResp(wing, f, what, pre);
      const y = fy(Math.max(Math.min(db, R + 2), -R - 2)); pts.push([k / N * W, y]);
      k ? g.lineTo(k / N * W, y) : g.moveTo(0, y);
    }
    g.stroke();
    g.globalAlpha = 0.12; g.fillStyle = on ? (opts.color || "#f5b83d") : "#666";
    g.beginPath(); g.moveTo(0, fy(0)); pts.forEach(p=>g.lineTo(p[0], p[1])); g.lineTo(W, fy(0)); g.closePath(); g.fill(); g.globalAlpha = 1;
    const dots = [];
    if (opts.bands && wing && wing.eq){
      const eq = wing.eq;
      eqBands(eq).forEach((b, i)=>{
        const f = numv(eq[b.f.key], b.f.def), gn = numv(eq[b.gk], 0), x = fx(f), y = fy(Math.max(Math.min(gn, R), -R));
        dots.push({i, x, y, b});
        g.fillStyle = b.color; g.beginPath(); g.arc(x, y, opts.sel === i ? 8 : 6.5, 0, 7); g.fill();
        g.fillStyle = "#000"; g.font = "bold 9px sans-serif"; g.textAlign = "center";
        g.fillText(b.lab, x, y + 3); g.textAlign = "left";
      });
    }
    return {fx, fy, W, H, R, dots};
  }

  /* ---------- curba de transfer (aceleasi formule ca worklet.js) ---------- */
  function transferOut(mdl, params, L, prepared){
    const m = prepared || prepModel(mdl, params || {});
    if (!m.stages.length) return L;
    let x = L + m.pre, g = 0;
    if (m.kind === "mb3"){ for (const st of m.stages) g = Math.min(g, staticGain(st, x)); return x + g + m.post + m.makeup; }
    for (const st of m.stages){
      const lv = x + g + st.scGain;
      if (st.kind === "gate"){
        if (lv < st.thr) g += st.ratio === Infinity ? -st.range : Math.max((lv - st.thr) * (st.ratio - 1), -st.range);
      } else if (st.kind === "duck") g += lv > st.thr ? -st.range : 0;
      else g += staticGain(st, lv);
    }
    const wet = x + g + m.post + m.makeup, mix = m.mix;
    if (mix >= 0.999) return wet;
    const a = Math.pow(10, L / 20) * (1 - mix) + Math.pow(10, wet / 20) * mix;
    return 20 * Math.log10(Math.max(a, 1e-9));
  }
  const hasCurve = (mdl)=> prepModel(mdl, {}).stages.length > 0;
  function drawTransfer(cv, slot, mdl, params, inDb, on){
    const {g, W, H} = prepCanvas(cv, 200), mini = W < 140;
    g.fillStyle = "#0b0b0b"; g.fillRect(0, 0, W, H);
    const lo = slot === "gate" ? -80 : -60, X = (d)=> (d - lo) / -lo * W, Y = (d)=> H - (d - lo) / -lo * H;
    g.strokeStyle = "#1f1f1f"; g.lineWidth = 1;
    for (let d = lo; d <= 0; d += 10){ g.beginPath(); g.moveTo(X(d), 0); g.lineTo(X(d), H); g.stroke(); g.beginPath(); g.moveTo(0, Y(d)); g.lineTo(W, Y(d)); g.stroke(); }
    g.strokeStyle = "#3a3a3a"; g.beginPath(); g.moveTo(X(lo), Y(lo)); g.lineTo(X(0), Y(0)); g.stroke();
    g.strokeStyle = on === false ? "#666" : (slot === "gate" ? "#f0b429" : "#3d8bfd"); g.lineWidth = mini ? 1.5 : 2; g.beginPath();
    const m = prepModel(mdl, params || {});
    for (let i = 0; i <= W; i += mini ? 2 : 1){
      const Lx = lo + (i / W) * -lo, o = transferOut(mdl, params, Lx, m);
      const y = Y(Math.max(Math.min(o, 12), lo - 30));
      i ? g.lineTo(i, y) : g.moveTo(i, y);
    }
    g.stroke();
    if (inDb > lo && on !== false){
      const o = transferOut(mdl, params, inDb, m);
      g.fillStyle = "#fff"; g.beginPath(); g.arc(X(Math.min(inDb, 0)), Y(Math.max(Math.min(o, 0), lo)), mini ? 3 : 4, 0, 7); g.fill();
    }
    if (!mini){ g.fillStyle = "#6b6b6b"; g.font = "10px sans-serif"; g.fillText("IN " + lo + " dB", 3, H - 4); g.fillText("0", W - 9, H - 4); g.fillText("OUT", 3, 11); }
  }

  /* ---------- VU (LA-2A / 1176): acul arata reducerea de castig ---------- */
  function drawVU(cv, grDb, face){
    const {g, W, H} = prepCanvas(cv, 100);
    g.fillStyle = face === "fet" ? "#e9dfc4" : "#f1e6c8"; g.fillRect(0, 0, W, H);
    const r = Math.min(W * 0.66, H * 1.45), cx = W / 2, cy = H * 0.2 + r; // pivotul sub cadran, ca la un VU adevarat
    const angOf = (db)=> -0.78 + Math.pow(10, db / 20);
    g.lineWidth = 1; g.font = Math.round(H * 0.11) + "px sans-serif"; g.textAlign = "center";
    for (const db of [-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3]){
      const a = angOf(db);
      g.strokeStyle = db > 0 ? "#b0201a" : "#222"; g.beginPath();
      g.moveTo(cx + Math.sin(a) * r, cy - Math.cos(a) * r); g.lineTo(cx + Math.sin(a) * r * 0.9, cy - Math.cos(a) * r * 0.9); g.stroke();
      if ([-20, -10, -5, -3, 0, 3].includes(db)){ g.fillStyle = db > 0 ? "#b0201a" : "#222";
        g.fillText(String(db), cx + Math.sin(a) * r * 1.1, cy - Math.cos(a) * r * 1.1 + 3); }
    }
    g.strokeStyle = "#b0201a"; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, angOf(0) - Math.PI / 2, angOf(3) - Math.PI / 2); g.stroke();
    const a = angOf(Math.max(Math.min(grDb, 3), -20));
    g.strokeStyle = "#111"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * r * 1.02, cy - Math.cos(a) * r * 1.02); g.stroke();
    g.fillStyle = "#222"; g.font = "bold " + Math.round(H * 0.12) + "px sans-serif"; g.fillText("VU", cx, H * 0.62);
    g.font = Math.round(H * 0.09) + "px sans-serif"; g.fillText("GAIN REDUCTION", cx, H * 0.78); g.textAlign = "left";
  }

  /* de-esser-ul si EQ-ul dinamic: cat pot taia / ridica, in frecventa */
  function slotStages(mdl, n){
    if (mdl === "DS902") return n.mode === "HF" ? [["hs", numv(n.f, 5000), 0.7071, -numv(n.range, 6)]]
      : [["hs", 10, 0.7071, -numv(n.range, 6)]]; // FULL: tot semnalul scade cand detecteaza sâsâit
    if (mdl === "DEQ") return [["peak", numv(n.f, 1000), numv(n.q, 2), numv(n.g, 0)]];
    if (mdl === "DEQ2") return ["1", "2"].map(k=>["peak", numv(n[k + "-f"], k === "1" ? 200 : 3000), numv(n[k + "-q"], 1), numv(n[k + "-g"], 0)]);
    return null;
  }
  function drawSlotMini(cv, slot, mdl, n, on){
    if (hasCurve(mdl)) return drawTransfer(cv, slot, mdl, n, -120, on);
    const st = slotStages(mdl, n);
    if (st) return drawResp(cv, null, {stages:st, mini:true, range:18, on, color:slot === "gate" ? "#f0b429" : "#3d8bfd"});
    const {g, W, H} = prepCanvas(cv, 64);
    g.fillStyle = "#0b0b0b"; g.fillRect(0, 0, W, H);
    g.fillStyle = on ? "#bdbdbd" : "#555"; g.font = "bold 11px sans-serif"; g.textAlign = "center";
    g.fillText(mdl || "—", W / 2, H / 2 + 4); g.textAlign = "left";
  }

  const el = (tag, cls, txt)=>{ const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };

  /* ---------- pagina GATE / DYNAMICS ---------- */
  /* ctx: {slot, data(), setParam(k,v), setModel(id), setOn(b), sc(), setSc(k,v), xo(), setXo(k,v)} */
  function renderSlot(box, ctx){
    const d = ctx.data(), slot = ctx.slot, m = modelOf(slot, d.mdl) || MODELS[slot][0];
    box.innerHTML = "";
    const head = el("div", "slothead");
    const on = onBtn(slot === "gate" ? "GATE" : "DYNAMICS", !!d.on, (v)=>{ face.classList.toggle("off", !v); ctx.setOn(v); });
    const sel = el("select", "slotmodel");
    for (const x of slotModels(slot)){ const o = el("option", "", x.name); o.value = x.id; sel.appendChild(o); }
    sel.value = m.id;
    sel.addEventListener("change", ()=>ctx.setModel(sel.value));
    head.append(on, sel, el("span", "slothw", m.hw));
    box.appendChild(head);

    const body = el("div", "slotbody");
    const face = el("div", "face face-" + m.face + (d.on ? "" : " off"));
    face.appendChild(el("div", "facetitle", m.name));
    const ctlRow = el("div", "facectl");
    const big = ["la", "fet", "fair"].includes(m.face);
    const ctls = {};
    for (const p of m.params){
      const v = d[p.key] ?? p.def;
      const c = control(p, v, (nv)=>{ ctx.setParam(p.key, nv); api.redraw(); },
        {big:big && ["ingain", "peak", "cpeak", "in", "out", "thr", "gr"].includes(p.key)});
      ctls[p.key] = c; ctlRow.appendChild(c);
    }
    face.appendChild(ctlRow);
    if (m.note) face.appendChild(el("p", "facenote", m.note));
    body.appendChild(face);

    const side = el("div", "slotside");
    let cv = null, vu = null;
    if (["la", "fet"].includes(m.face)){ vu = el("canvas", "vu"); side.appendChild(vu); }
    let rc = null;
    if (hasCurve(m.id)){ cv = el("canvas", "xfer"); side.appendChild(cv); }
    else if (slotStages(m.id, d)){ rc = el("canvas", "xfer"); side.appendChild(rc); }
    const meters = el("div", "slotmeters");
    meters.innerHTML = '<div><b><i class="mIn"></i></b><span>IN</span></div><div class="gr"><b><i class="mGr"></i></b><span>GR</span></div><div><b><i class="mOut"></i></b><span>OUT</span></div>';
    side.appendChild(meters);
    const grTxt = el("div", "grtxt", "GR 0.0 dB"); side.appendChild(grTxt);
    body.appendChild(side);
    box.appendChild(body);

    // sidechain (si crossover pe DYNAMICS)
    const sc = ctx.sc() || {}, scRow = el("div", "scrow");
    scRow.appendChild(el("span", "sclab", "SIDECHAIN"));
    scRow.appendChild(enumCtl(Object.assign(E("type", "FILTER", ["OFF", "LP12", "HP12", "BP"], "OFF"), {vlab:{LP12:"LOWPASS", HP12:"HIGHPASS", BP:"BANDPASS"}}), String(sc.type || "OFF").toUpperCase(), (v)=>ctx.setSc("type", v)));
    const fN = slot === "gate" ? 961 : 901;
    scRow.appendChild(knob(G("f", "FREQ", 20, 20000, fN, "Hz", 1000), numv(sc.f, 1000), (v)=>ctx.setSc("f", v)));
    scRow.appendChild(knob(G("q", "Q", 0.442, 10, 181, "", 2), numv(sc.q, 2), (v)=>ctx.setSc("q", v)));
    const src = el("div", "scsrc");
    src.append(el("div", "wkl", "SOURCE"), el("b", "", sc.src || "SELF"), el("div", "wkl", "TAP"), el("b", "", sc.tap || "IN"));
    src.title = "KEY SOURCE / KEY TAP: cheia (sidechain), SELF sau alt canal / bus; se aleg în antetul paginii, la KEY SOURCE și KEY FILTER.";
    scRow.appendChild(src);
    box.appendChild(scRow);
    if (slot === "dyn"){
      const xo = ctx.xo() || {}, xr = el("div", "scrow");
      xr.appendChild(el("span", "sclab", "CROSSOVER"));
      xr.appendChild(enumCtl(E("type", "TYPE", ["OFF", "LO6", "LO12", "HI6", "HI12", "PC"], "OFF"), xo.type || "OFF", (v)=>ctx.setXo("type", v)));
      xr.appendChild(knob(G("f", "FREQ", 20, 20000, 901, "Hz", 1000), numv(xo.f, 1000), (v)=>ctx.setXo("f", v)));
      xr.appendChild(knob(L("depth", "DEPTH", 0, 20, 41, "dB", 6), numv(xo.depth, 6), (v)=>ctx.setXo("depth", v)));
      box.appendChild(xr);
    }

    let lastIn = -120;
    const api = {
      model:m.id,
      redraw(){
        if (cv) drawTransfer(cv, slot, m.id, ctx.data(), lastIn, ctx.data().on);
        if (rc) drawResp(rc, null, {stages:slotStages(m.id, ctx.data()), range:18, on:ctx.data().on, color:slot === "gate" ? "#f0b429" : "#3d8bfd"});
        if (vu) drawVU(vu, 0, m.face);
      },
      meter(msg){
        if (!msg) return;
        const pct = (db)=> Math.min(Math.max((db + 60) / 60 * 100, 0), 100) + "%";
        meters.querySelector(".mIn").style.height = pct(msg.inp);
        meters.querySelector(".mOut").style.height = pct(msg.out);
        const gi = meters.querySelector(".mGr");
        gi.style.height = Math.min(Math.abs(msg.gr) / 30 * 100, 100) + "%"; gi.classList.toggle("up", msg.gr > 0);
        grTxt.textContent = "GR " + (msg.gr > 0 ? "+" : "") + msg.gr.toFixed(1) + " dB";
        lastIn = msg.inp;
        if (cv) drawTransfer(cv, slot, m.id, ctx.data(), msg.inp, ctx.data().on);
        if (vu) drawVU(vu, msg.gr, m.face);
      },
      setOn(v){ on.classList.toggle("on", v); face.classList.toggle("off", !v); api.redraw(); }
    };
    requestAnimationFrame(()=>api.redraw());
    return api;
  }

  /* ---------- pagina FILTER ---------- */
  /* ctx: {data() -> flt, set(k, v)} */
  function renderFilter(box, ctx){
    const f = ctx.data();
    box.innerHTML = "";
    const cv = el("canvas", "respgraph"); box.appendChild(cv);
    const redraw = ()=> drawResp(cv, {flt:ctx.data()}, {what:"flt", range:24, color:"#5fb3ff"});
    const set = (k, v)=>{ ctx.set(k, v); redraw(); };
    const row = el("div", "fltrow");
    const sec = (title, onKey, keys)=>{
      const s = el("div", "fltsec");
      const h = el("div", "slothead");
      h.appendChild(onBtn(title, !!ctx.data()[onKey], (v)=>set(onKey, v)));
      s.appendChild(h);
      const c = el("div", "facectl");
      for (const k of keys) c.appendChild(control(FLT[k], ctx.data()[k] ?? FLT[k].def, (v)=>set(k, v)));
      s.appendChild(c); return s;
    };
    row.appendChild(sec("LOW CUT", "lc", ["lcf", "lcs"]));
    row.appendChild(sec("HIGH CUT", "hc", ["hcf", "hcs"]));
    const tool = el("div", "fltsec");
    const th = el("div", "slothead");
    th.appendChild(onBtn("TOOL FILTER", !!f.tf, (v)=>set("tf", v)));
    tool.appendChild(th);
    const tc = el("div", "facectl");
    const toolParams = el("div", "facectl");
    const fillTool = ()=>{
      toolParams.innerHTML = "";
      for (const k of TOOL_PARAMS[ctx.data().mdl || "TILT"] || []) toolParams.appendChild(control(FLT[k], ctx.data()[k] ?? FLT[k].def, (v)=>set(k, v)));
    };
    tc.appendChild(enumCtl(FLT.mdl, f.mdl || "TILT", (v)=>{ set("mdl", v); fillTool(); }));
    tool.append(tc, toolParams); fillTool();
    row.appendChild(tool);
    box.appendChild(row);
    box.appendChild(el("p", "facenote", "LOW CUT 6 / 12 / 18 / 24 dB/oct și HIGH CUT 6 / 12 dB/oct (Butterworth). TILT: −/+ dB la capete, pivot pe la 1 kHz. MAXER, AP 90 și AP 180 sunt aproximări."));
    requestAnimationFrame(redraw);
    return {redraw};
  }

  /* ---------- pagina EQ (STD, 6 benzi) ---------- */
  /* ctx: {data() -> eq, flt() -> flt, set(k, v), setMany(obj)} */
  function renderEq(box, ctx){
    const eq = ctx.data();
    box.innerHTML = "";
    const head = el("div", "slothead");
    head.appendChild(onBtn("EQ", eq.on !== false, (v)=>set("on", v)));
    const mdl = el("select", "slotmodel");
    for (const [v, n] of [["STD", "WING EQ (STD)"]]){ const o = el("option", "", n); o.value = v; mdl.appendChild(o); }
    mdl.value = "STD"; mdl.disabled = true;
    head.appendChild(mdl);
    if (eq.mdl && eq.mdl !== "STD") head.appendChild(el("span", "slothw", "în scenă e modelul " + eq.mdl + " — simulatorul are doar STD deocamdată, deci EQ-ul e ocolit"));
    else head.appendChild(el("span", "slothw", "trage de puncte: stânga-dreapta = frecvență, sus-jos = gain, rotița = Q"));
    const mixK = knob(EQ_MIX, numv(eq.mix, 100), (v)=>set("mix", v));
    head.appendChild(mixK);
    box.appendChild(head);
    const cv = el("canvas", "respgraph eqgraph"); box.appendChild(cv);
    let sel = -1, geo = null;
    const knobs = {};
    const redraw = ()=>{ geo = drawResp(cv, {flt:ctx.flt(), eq:ctx.data()}, {bands:true, sel, on:ctx.data().on !== false}); };
    function set(k, v){ ctx.set(k, v); if (knobs[k]) knobs[k].setValue(v); redraw(); }
    const bands = el("div", "eqbands");
    EQB.forEach((b, i)=>{
      const col = el("div", "eqcol"); col.style.setProperty("--bc", BAND_COLORS[i]);
      const top = el("div", "eqtop"); top.appendChild(el("div", "eqname", b.name));
      if (b.type){
        const tp = E(b.type, "", ["PEQ", "SHV"], "PEQ");
        top.appendChild(enumCtl(tp, eq[b.type] || "PEQ", (v)=>set(b.type, v)));
      }
      col.appendChild(top);
      const row = el("div", "eqknobs");
      for (const p of [eqG(b.k), b.f, eqQ(b.k)]){
        const k = knob(p, numv(eq[p.key], p.def), (v)=>set(p.key, v), {color:BAND_COLORS[i], small:true});
        knobs[p.key] = k; row.appendChild(k);
      }
      col.appendChild(row);
      col.addEventListener("pointerdown", ()=>{ sel = i; redraw(); });
      bands.appendChild(col);
    });
    box.appendChild(bands);
    // trasul punctelor pe grafic
    let drag = null;
    const hit = (e)=>{
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = 18;
      for (const d of (geo ? geo.dots : [])){ const dd = Math.hypot(d.x - x, d.y - y); if (dd < bd){ bd = dd; best = d; } }
      return {best, x, y};
    };
    cv.addEventListener("pointerdown", (e)=>{
      const {best} = hit(e); if (!best) return;
      e.preventDefault(); try{ cv.setPointerCapture(e.pointerId); }catch(_){}
      sel = best.i; drag = best; redraw();
    });
    cv.addEventListener("pointermove", (e)=>{
      if (!drag || !geo) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const b = drag.b, fp = b.f;
      const f = fromU(fp, toU(fp, 20 * Math.pow(1000, Math.min(Math.max(x / geo.W, 0), 1))));
      const gp = eqG(b.k), gdb = fromU(gp, toU(gp, -(y - geo.H / 2) / (geo.H / 2 - 4) * geo.R));
      set(fp.key, f); set(gp.key, gdb);
    });
    const end = ()=>{ drag = null; };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("wheel", (e)=>{
      if (typeof weWheelOn === "function" && !weWheelOn()) return; 
      const {best} = hit(e); const i = best ? best.i : sel; if (i < 0) return;
      e.preventDefault();
      const b = EQB[i], qp = eqQ(b.k), cur = numv(ctx.data()[qp.key], 1);
      set(qp.key, fromU(qp, toU(qp, cur) + (e.deltaY < 0 ? 3 : -3) / 180)); sel = i;
    }, {passive:false});
    cv.addEventListener("dblclick", (e)=>{ const {best} = hit(e); if (best) set(best.b.k + "g", 0); });
    requestAnimationFrame(redraw);
    return {redraw};
  }

  return {MODELS, modelOf, slotModels, unknownModel, defaults, snap, knob, enumCtl, boolCtl, control, onBtn, renderSlot, renderFilter, renderEq,
    fmt, L, G, E, B, I, FLT, EQB, BAND_COLORS, eqBands, VEQ, EQ_MODELS, EQ_NAMES, veqDefaults, isCutType, PROC_ORDERS, TOOL_NAMES, TOOL_PARAMS, drawVU, drawTransfer, drawResp, drawSlotMini,
    transferOut, hasCurve, chanResp, chanPrep, respDb, mkBQ, eqActive, toU, fromU, prepCanvas, slotStages, eqG, eqQ, EQ_MIX, arcPath};
})();
