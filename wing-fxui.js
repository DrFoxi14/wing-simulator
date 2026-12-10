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
  const SPK_CUTS = ["FLAT", "BW6", "BW12", "BS12", "LR12", "BW18", "BW24", "BS24", "LR24", "BW48", "LR48"]; // ordinea din WING Edit

  /* sections: [titlu, [parametri]]; ns = chei afisate dar nesimulate inca */
  const DEFS = {
    "V-REV": {name:"Vintage Reverb", graph:"rev", sections:[
      ["REVERB", [L("pdel", "PRE DLY", 0, 120, 121, "ms", 20), L("dcy", "DECAY", 0.4, 4.5, 42, "s", 1.5),
        G("lmult", "LO MULT", 0.5, 2, 51, "x", 1), G("hmult", "HI MULT", 0.25, 1, 51, "x", 0.7) /* WING Edit: 0.25–0.67, dar implicitul real e 0.7 */, PCT("mod", "MOD", 100)]],
      ["FILTER", [HZ("lc", "LO CUT", 20, 400, 75), HZ("hc", "HI CUT", 5000, 20000, 12000)]],
      ["OUTPUT", [E("out", "OUTPUT", ["FRONT", "REAR"], "FRONT"), B("trans", "XFORMER", false)]]],
      note:"Reverb FDN cu 8 linii; DECAY = timpul de cădere cu 60 dB la mijloc, LO / HI MULT îl înmulțesc pe joase / înalte. XFORMER pune transformatoarele de intrare ale aparatului original: saturație blândă și bandă puțin mai îngustă."},
    "ST-DL": {name:"Stereo Delay", graph:"dly", sections:[
      ["DELAY", [MS("time", "TIME", 1, 3000, 333), E("fact", "FACTOR", ["1/4", "1/3", "1/2", "2/3", "3/4", "1", "3/8", "5/4", "4/3", "3/2", "2"], "1"),
        E("pat", "PATTERN", ["1/2:1", "2/3:1", "3/4:1", "7/8:1", "1:1", "1:9/8", "1:5/4", "1:4/3", "1:3/2"], "1:1"),
        L("offs", "OFFSET", -50, 50, 101, "ms", 0), E("mode", "MODE", ["ST", "X", "M"], "ST")]],
      ["FEEDBACK", [PCT("feed", "FEED", 35), HZ("flc", "FEED LCUT", 20, 400, 100), HZ("fhc", "FEED HCUT", 200, 20000, 8000)]],
      ["FILTER", [HZ("lc", "LO CUT", 20, 400, 100), HZ("hc", "HI CUT", 200, 20000, 10000)]]],
      note:"Timpul real = TIME × FACTOR; PATTERN împarte timpul între stânga și dreapta (L:R, ex. 1/2:1 = stânga la jumătate). MODE X = feedback încrucișat (ping-pong), M = intrare mono."},
    "RACKAMP": {name:"Rack Amp", graph:"meter", sections:[
      ["AMP", [K10("pre", "PREAMP"), K10("drive", "DRIVE"), K10("buzz", "BUZZ"), K10("punch", "PUNCH"), K10("crunch", "CRUNCH")]],
      ["TONE", [K10("leq", "LOW EQ"), K10("heq", "HIGH EQ"), K10("out", "OUTPUT"), B("cab", "CAB SIM", true)]]],
      note:"Preamp de chitară: ton înainte de distorsiune (BUZZ / PUNCH / CRUNCH), egalizare după, simulare de difuzor cu CAB SIM."},
    "C5-CMB": {name:"Combinator (5 benzi)", graph:"cmb", sections:[
      ["GLOBAL", [L("thr", "THR", -40, 0, 401, "dB", 0), E("ratio", "RATIO", [1.1, 1.2, 1.3, 1.5, 1.7, 2, 2.5, 3, 3.5, 4, 5, 7, 10, 100], 2.5),
        L("gain", "GAIN", -10, 10, 201, "dB", 0), L("att", "ATTACK", 0, 20, 21, "", 5), G("rel", "RELEASE", 20, 3000, 201, "ms", 500), B("arel", "AUTO REL", true),
        E("slope", "SLOPE", ["24", "48"], "48"), L("bandsel", "BAND SELECT", 1, 5, 5, "", 3), PCT("mix", "MIX", 100)]],
      ...[1, 2, 3, 4, 5].map(k=>["BANDA " + k, [L("thr_" + k, k + "-THR", -10, 10, 201, "dB", 0), L("gain_" + k, k + "-GAIN", -10, 10, 201, "dB", 0),
        L("width_" + k, k + "-WIDTH", -50, 50, 101, "", 0), B("byp_" + k, k + "-BYP", false)]]),
      ["SBC", [L("sbc", "SBC SPEED", 1, 10, 10, "", 5), B("sbcon", "SBC ON", true)]]],
      note:"Compresor pe 5 benzi cu detecție legată stereo. SBC (Spectral Balance Control) echilibrează automat benzile: cele comprimate mai mult decât media sunt eliberate, celelalte coborâte; SBC = viteza (0 lent ... 10 rapid). Pragul unei benzi = THRESHOLD + THR-ul benzii. Frecvențele de tăiere (120 / 500 / 2k / 7k Hz) nu sunt în scenă — sunt presupuse."},
    "SPKMAN": {name:"Speaker Manager", graph:"spk", sections:[
      ["CROSSOVER", [G("hpf", "HP FREQ", 20, 20000, 961, "Hz", 100), E("hptype", "HP TYPE", SPK_CUTS, "FLAT"), G("lpf", "LP FREQ", 20, 20000, 961, "Hz", 2000),
        E("lptype", "LP TYPE", SPK_CUTS, "FLAT"), G("tiltf", "TILT F", 100, 10000, 121, "Hz", 1000), L("tiltg", "TILT", -6, 6, 121, "dB", 0)]],
      ["ALIGNMENT", [L("phase", "PHASE", 0, 180, 37, "°", 0), B("invert", "INVERT", false), L("dist", "DISTANCE", 0, 5, 501, "m", 0), L("pos", "POS", -5, 5, 1001, "", 0)]],
      ["DYN EQ", [B("dyneq", "DYN EQ", false), L("deqthr", "THR", -60, 0, 121, "dB", -20), E("deqratio", "RATIO", [1.2, 1.3, 1.5, 2, 3, 5, 10], 2),
        L("deqatt", "ATTACK", 0, 200, 201, "ms", 50), G("deqrel", "RELEASE", 20, 4000, 130, "ms", 300), E("deqfilt", "FILTER", ["OFF", "BP", "LP6", "LP12", "HP6", "HP12"], "BP"),
        L("deqg", "GAIN", -15, 15, 301, "dB", 0), G("deqf", "FREQ", 20, 20000, 961, "Hz", 1000), G("deqq", "Q", 0.442, 10, 181, "", 1), E("deqmode", "MODE", ["low", "high"], "high")]],
      ["LIMITER", [B("lim", "LIMITER", false), L("limthr", "LIM THR", -24, 0, 241, "dB", 0), B("limrms", "LIMRMS", true), G("limrel", "LIM REL", 50, 2000, 121, "ms", 150)]]],
      ns:["pos"],
      note:"Crossover pentru difuzor: HIGH (trece-sus) și LOW (trece-jos), cu tipurile din WING: FLAT = fără filtru, BW = Butterworth, BS = Bessel, LR = Linkwitz-Riley (6–48 dB/oct); DISTANCE (m) = întârzierea până la difuzor; tilt, EQ dinamic (MODE low = lucrează sub prag, high = peste prag) și limiter."},
    "SUB": {name:"Sub Octaver", graph:"meter", sections:[
      ["SUB", [E("rng", "RANGE", ["LOW", "MID", "HIGH"], "LOW"), PCT("oct1", "OCTAVE 1", 50), PCT("oct2", "OCTAVE 2", 0)]]],
      note:"Generează o octavă (OCTAVE 1) și două octave (OCTAVE 2) sub notele de bas; RANGE alege zona din care ascultă."},
    "EXCITER": {name:"Exciter", graph:"meter", sections:[
      ["EXCITER", [HZ("tune", "TUNE", 1000, 10000, 3500), PCT("peak", "PEAK", 28), PCT("zero", "ZFILL", 24), L("tmb", "TIMBRE", -50, 50, 101, "", 14),
        PCT("hrm", "HARM", 30), PCT("mix", "MIX", 30), B("solo", "DRY OFF", false)]]],
      note:"Adaugă armonici peste TUNE; PEAK și ZFILL modelează panta filtrului din sidechain (ZFILL o face mai blândă, umple zona de sub TUNE); HARM = cât de tare e saturată banda, TIMBRE = pare / impare, MIX = cât se adaugă peste semnal."},
    "GEQ": {name:"Graphic EQ (31 benzi)", graph:"geq", sections:[
      ["GEQ", [E("type", "GEQ TYPE", ["STD", "TRU"], "STD"), L("TRIM", "TRIM", -15, 15, 121, "dB", 0)]]],
      note:"GEQ TYPE TRU (TRUE) compensează suprapunerea benzilor vecine: curba e chiar poziția faderelor (STD le adună). 31 de benzi de 1/3 octavă (20 Hz – 20 kHz), Q constant 4,32 (presupunere: scena nu ține Q-ul). Trage fiecare bandă; dublu-clic = 0 dB."},
    "PCORR": {name:"Pitch Correction", graph:"pitch", sections:[
      ["PITCH", [L("spd", "SPEED", 1, 100, 100, "", 50), L("amnt", "AMOUNT", 0, 50, 51, "", 25), L("a4", "A4 PITCH", 410, 470, 601, "Hz", 440)]],
      ["NOTE", [["c", "C"], ["db", "D♭"], ["d", "D"], ["eb", "E♭"], ["e", "E"], ["f", "F"], ["gb", "G♭"], ["g", "G"], ["ab", "A♭"], ["a", "A"], ["bb", "B♭"], ["b", "B"]].map(([k, n])=>B("sw_" + k, n, false))]],
      note:"Detectează tonul (YIN) și îl trage spre cea mai apropiată notă aleasă; fără nicio notă aleasă = toate cele 12. SPEED mare = corecție rapidă (efect robotic)."}
  };
  /* ---------- v6.0: celelalte modele din anexa FX (wing-fxspec.js), cu cheile si
     domeniile exacte din protocol. Channel strip-urile si EQ-urile vintage folosesc
     butoanele modelelor de canal (aceleasi chei), restul se construiesc din specificatie. */
  const SP = (typeof WFXSPEC !== "undefined") ? WFXSPEC : {groups:[], names:{}, p:{}};
  const dbDisp = (v)=> +v <= -60 ? "-∞" : (+v > 0 ? "+" : "") + (+v).toFixed(1) + " dB";
  // numele afisate in WING Edit pentru unele optiuni (VSS3: ER SIZE / ER POS)
  const SPEC_VLAB = {ersize:{SML:"SMALL", MED:"MEDIUM", LRG:"LARGE"}, erpos:{NEAR:"NEAR", DIST:"DISTANT"}};
  function specParam(e){
    const [k, t] = e, def = e[e.length - 1], lab = e[e.length - 2];
    if (t === "e") return SPEC_VLAB[k] ? Object.assign(E(k, lab, e[2], def), {vlab:SPEC_VLAB[k]}) : E(k, lab, e[2], def);
    if (t === "b") return B(k, lab, def);
    if (t === "f") return Object.assign(L(k, lab, -60, 10, 141, "dB", def), {disp:dbDisp, law:"fader"}); // ca fader-ul WING
    return (t === "g" ? G : L)(k, lab, e[2], e[3], e[4], e[5], def);
  }
  const wmParam = (slot, id, key)=>{ const m = (WM.MODELS[slot] || []).find(x=>x.id === id); return m ? m.params.find(q=>q.key === key) : null; };
  function veqParam(eqm, key){ for (const [t, g] of ((WM.VEQ || {})[eqm] || {groups:[]}).groups) for (const q of g) if (q.key === key) return [t, q]; return null; }
  const STRIP_UI = {
    "*EVEN*":{g_:["GATE", "gate", "E88"], d_:["COMP / LIMITER", "dyn", "ECL33"], eq:"E88"},
    "*SOUL*":{g_:["GATE", "gate", "9000G"], d_:["COMPRESSOR", "dyn", "9000C"], eq:"SOUL"},
    "*VINTAGE*":{d_:["76 LIMITER", "dyn", "76LA"], l_:["LEVELING AMP", "dyn", "LA"], eq:"PULSAR"},
    "*BUS*":{w_:["WARMTH", "dyn", "WARM"], d_:["BUS COMP", "dyn", "SBUS"], eq:"E84"},
    "*MASTER*":{t_:["TAPE"], e_:["ENHANCER"], l_:["LIMITER"], eq:"MACH4"}};
  /* etichetele din WING Edit la channel strip: G- = gate, D- = dinamica, W- = warmth, T- = tape */
  const STRIP_LAB = {
    "*EVEN*":{g_on:"G-ON", eq_on:"EQ-ON", mix:"EQMIX", d_lon:"LIM ON", d_con:"CMP ON"},
    "*SOUL*":{g_thr:"G-THR", g_range:"G-RANGE", g_hld:"G-HOLD", g_rel:"G-REL", g_fast:"G-FAST", g_mode:"G-MODE", g_on:"G-ON", eq_on:"EQ-ON", mix:"EQMIX",
      d_on:"D-ON", d_thr:"D-THR", d_ratio:"D-RATIO", d_fast:"D-FAST", d_rel:"D-REL", d_peak:"D-PEAK"},
    "*VINTAGE*":{d_rel:"D-REL", d_ratio:"D-RATIO", d_on:"D-ON", mix:"EQMIX", l_on:"LVL-ON"},
    "*BUS*":{w_trim:"W-TRIM", w_mix:"W-MIX", w_on:"W-ON", eq_on:"EQ-ON", mix:"EQMIX", d_thr:"D-THR", d_ratio:"D-RATIO", d_rel:"D-REL", d_on:"D-ON"},
    "*MASTER*":{t_on:"T-ON", eq_on:"EQ-ON", e_on:"ENH-ON", l_on:"LIM-ON"}};
  const VEQ_FX = ["SOUL", "E88", "E84", "F110", "PULSAR", "MACH4"];
  const REV_M = ["HALL", "ROOM", "CHAMBER", "PLATE", "CONCERT", "AMBI", "VSS3", "V-ROOM", "V-PLATE", "BPLATE", "GATED", "REVERSE", "DEL/REV", "SHIMMER", "SPRING"];
  /* afisate dar nesimulate: PRESET / LOAD / VIEW la VSS3 sunt comenzi ale
     consolei (lista de preseturi nu e in scena); EXT = procesor extern */
  const NS = {VSS3:["preset", "load", "view"], EXT:["egrp", "ein", "emode", "lat"]};
  const ECHO_K = ["ecl", "ecr", "efl", "efr", "ell", "elr", "rfl", "rfr", "rfll", "rflr"];
  const FNOTE = {
    rev:"Reverb FDN cu 8 linii (o aproximare a algoritmului WING, nu DSP-ul Behringer): DECAY = căderea cu 60 dB la mijloc; bas / înalte au decay separat după BASS MULT și DAMPING; reflexiile timpurii și ecourile sunt separate.",
    dly:"Ecou cu saturație și ton în bucla de feedback; modulația (wow / flutter / wobble) mișcă ușor timpul, ca la aparatele cu bandă și BBD.",
    mod:"Linii de întârziere modulate (LFO), ca la aparatele analogice; MIX din model = cât din semnalul procesat, peste cel curat.",
    pitch:"Schimbător de ton cu două ferestre care se suprapun; DELAY întârzie vocea procesată.",
    amp:"Amplificator de chitară: preamp cu distorsiune, ton (BASS / MIDDLE / TREBLE), etaj final (MASTER, SAG) și simulare de difuzor cu CAB SIM.",
    strip:"Channel strip din aceleași module ca secțiunile canalului (GATE / EQ / DYNAMICS, cu aceleași chei); ordinea e cea din protocol.",
    eq:"Același EQ ca modelul din secțiunea EQ a canalului (aceleași chei și curbe); MIX 0–125 % ca pe WING.",
    master:"Lanț de mastering ca pe WING: TAPE (saturație, cocoașă de bas, înalte după viteză) → EQ MACH EQ4 (aceleași butoane ca modelul de EQ) → ENHANCER (bas / mijloc / înalte pe Mid și Side) → LIMITER cu plafon OUT GAIN; AUTO GAIN scade ieșirea cu cât a urcat IN GAIN.",
    ext:"Insert extern: pe WING semnalul pleacă pe o ieșire și se întoarce pe EXT IN. Aici aparatul extern nu există, deci semnalul trece doar cu TRIM.",
    std:"Simulat după aparatul original; cheile și domeniile sunt cele din scena WING (WING Remote Protocols 3.0.6)."};
  const famOf = (m)=> REV_M.includes(m) ? "rev" : ["TAP-DL", "TAPE-DL", "OILCAN", "BBD-DL"].includes(m) ? "dly"
    : ["DIMCRS", "CHORUS", "FLANGER", "PHASER", "PANNER", "ROTARY", "DOUBLE", "MOOD"].includes(m) ? "mod" : ["PITCH", "D-PITCH"].includes(m) ? "pitch"
    : ["UKROCK", "ANGEL", "JAZZC", "DELUXE"].includes(m) ? "amp" : m === "*MASTER*" ? "master" : STRIP_UI[m] ? "strip" : VEQ_FX.includes(m) || m === "PIA" ? "eq" : m === "EXT" ? "ext" : "std";
  function autoDef(m){
    const ps = SP.p[m]; if (!ps) return null;
    const items = [], nm = SP.names[m] || m, su = STRIP_UI[m];
    for (const e of ps){
      const k = e[0], def = e[e.length - 1]; let title = nm, p = null;
      if (su){
        const pre = (/^([gdlwte])_/.exec(k) || [])[0];
        if (pre && su[pre]){ const [t, slot, id] = su[pre], base = k.slice(2), q = slot ? wmParam(slot, id, base) : null;
          title = t; p = base === "on" ? B(k, slot ? "ON" : t.split(" ")[0] + " ON", def) : q ? Object.assign({}, q, {key:k, def}) : null; }
        else { const v = veqParam(su.eq, k); if (v){ title = "EQ " + v[0]; p = Object.assign({}, v[1], {def}); } else title = "EQ"; }
      } else if (VEQ_FX.includes(m)){ const v = veqParam(m, k); if (v){ title = v[0]; p = Object.assign({}, v[1], {def}); } else title = "EQ"; }
      else if (m === "DEQ3"){ const r = /^([123])-/.exec(k); title = r ? "BANDA " + r[1] : nm; }
      else if (m === "D-PITCH") title = /[12]$/.test(k) ? "VOCEA " + k.slice(-1) : "FILTRE";
      else if (m === "VSS3") title = /^er/.test(k) ? "EARLY REFLECTIONS" : ["preset", "load", "view"].includes(k) ? "PRESET"
        : /^m(type|rate|wid)$/.test(k) ? "MODULATION" : /dcy$|xo$|^hsoft|^lshv|^lsdmp|^hcut/.test(k) && k !== "dcy" ? "BAND DECAY" : "REVERB";
      else if (ECHO_K.includes(k)) title = /^rf/.test(k) ? "REFLECTIONS" : "ECHO";
      else if (["lc", "hc", "rlc", "flc", "fhc", "hsf", "hfs", "hsg"].includes(k)) title = "FILTRE";
      if (!p) p = specParam(e);
      const sl = (STRIP_LAB[m] || {})[k]; if (sl) p = Object.assign({}, p, {label:sl});
      items.push([title, p]);
    }
    const sections = [];
    for (const [t, p] of items){ const last = sections[sections.length - 1]; if (last && last[0] === t && last[1].length < 9) last[1].push(p); else sections.push([t, [p]]); }
    const fam = famOf(m);
    return {name:nm, graph:fam, sections, ns:NS[m] || [], note:FNOTE[fam], auto:true};
  }
  for (const [, ms] of SP.groups) for (const m of ms) if (!DEFS[m]){ const d = autoDef(m); if (d) DEFS[m] = d; }
  /* pasii WING (wing-fxspec.js, verificati pe scenele reale) peste parametrii scrisi de mana, cand domeniul e acelasi:
     ST-DL FEED LCUT 51 de pasi (100 -> 100.8 Hz), TIME liniar din ms in ms, V-REV DECAY 83 de pasi ... */
  for (const [m, d] of Object.entries(DEFS)){
    const ps = SP.p[m]; if (!ps) continue;
    const by = Object.fromEntries(ps.map(e=>[e[0], e]));
    for (const sec of d.sections) sec[1] = sec[1].map((x)=>{
      const e = by[x.key]; if (!e || !["l", "g", "i"].includes(e[1]) || (x.t !== "lin" && x.t !== "log") || x.a !== e[2] || x.b !== e[3]) return x;
      const t = e[1] === "g" ? "log" : "lin"; return t === x.t && x.n === e[4] ? x : Object.assign({}, x, {t, n:e[4]});
    });
  }
  const GEQ_P = WM.L("g", "", -15, 15, 121, "dB", 0);
  const LIST = Object.keys(DEFS);
  const NOTES = [["c", "C"], ["db", "C#"], ["d", "D"], ["eb", "D#"], ["e", "E"], ["f", "F"], ["gb", "F#"], ["g", "G"], ["ab", "G#"], ["a", "A"], ["bb", "A#"], ["b", "B"]];
  const MIXP = L("fxmix", "FX MIX", 0, 100, 101, "%", 100);

  function defaults(model){
    const d = DEFS[model], p = {fxmix:100};
    if (!d) return p;
    for (const [, ps] of d.sections) for (const x of ps) p[x.key] = WM.snap(x, x.def); // pe grila WING (C5 RELEASE 500 -> 494.0)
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
  /* ---------- graficele modelelor v6.0 */
  const EQ_G = {"*MASTER*":"MACH4", PIA:"PIA", SOUL:"SOUL", E88:"E88", E84:"E84", F110:"F110", PULSAR:"PULSAR", MACH4:"MACH4", "*EVEN*":"E88", "*SOUL*":"SOUL", "*VINTAGE*":"PULSAR", "*BUS*":"E84"};
  const GR_G = ["*MASTER*", "LIMITER", "DE-S2", "DEQ3", "*EVEN*", "*SOUL*", "*VINTAGE*", "*BUS*"];
  const on = (v)=> v === true || v === 1 || v === "1" || v === "ON";
  function eqGraphStages(m, p){
    if (m === "BODY"){ const b = Math.min(Math.max((+p.body || 0) / 100, 0), 1); return [["peak", 230, 0.9, 6 * b], ["peak", 1100, 1.2, -8 * b], ["peak", 3200, 2, -4 * b], ["hs", 8000, 0.7, -3 * b]]; }
    if (m === "DEQ3") return ["1", "2", "3"].map(k=>["peak", +p[k + "-f"] || 1000, +p[k + "-q"] || 2, +p[k + "-g"] || 0]);
    const eqm = EQ_G[m]; if (!eqm) return [];
    if (STRIP_UI[m] && m !== "*VINTAGE*" && p.eq_on !== undefined && !on(p.eq_on)) return [];
    return eqFxStages(eqm, p);
  }
  function revInfo(m, p){
    const v = (k, d)=> p[k] !== undefined && p[k] !== null ? +p[k] : d;
    let d = v("dcy", 2), lo = d, hi = d * 0.4, pd = v("pdel", 0), txt = "", gate = false, rise = false;
    const hz = (f)=> f >= 1000 ? (f / 1000).toFixed(f % 1000 ? 1 : 0) + "k" : Math.round(f) + "";
    switch (m){
      case "HALL": case "ROOM": case "CHAMBER": case "PLATE": case "CONCERT": case "BPLATE":
        lo = d * v("mult", 1); hi = d * (m === "PLATE" ? 0.55 : 0.35); txt = "BASS MULT " + v("mult", 1).toFixed(2) + " · DAMPING " + hz(v("damp", 6000)) + " Hz"; break;
      case "V-ROOM": lo = d * v("lmult", 1); hi = d * v("hmult", 0.6); txt = on(p.frz) ? "FREEZE: coada ține la nesfârșit" : "LOW / HIGH MULT"; break;
      case "VSS3": { const mid = (v("lmdcy", 1) + v("hmdcy", 0.9)) / 2; lo = d * v("ldcy", 1.2); hi = d * v("hdcy", 0.6); d *= mid; pd = v("rvpdly", 20);
        txt = "LO < " + hz(v("lxo", 200)) + " Hz · HI > " + hz(v("hxo", 5000)) + " Hz"; break; }
      case "V-PLATE": { const c = v("col", 0) / 20; lo = d * (1 - 0.35 * c); hi = d * (0.5 + 0.35 * c); txt = "COLOR " + v("col", 0); break; }
      case "GATED": d = lo = hi = v("dcy", 0.35); gate = true; txt = "poarta se închide după " + Math.round(d * 1000) + " ms"; break;
      case "REVERSE": d = lo = hi = v("dcy", 0.6); rise = true; txt = "coada crește în " + Math.round(d * 1000) + " ms, apoi se taie"; break;
      case "SHIMMER": hi = d * (1 - 0.8 * v("damp", 40) / 100); txt = "SHIMMER " + Math.round(v("shim", 40)) + " % (octava de sus în coadă)"; break;
      case "SPRING": lo = hi = d; pd = 0; txt = "3 arcuri, DENSITY " + v("dens", 15); break;
      case "DEL/REV": txt = "DELAY " + Math.round(v("time", 375)) + " ms · feedback " + Math.round(v("feed", 30)) + " % → reverb"; break;
      case "AMBI": txt = "TAIL GAIN " + Math.round(v("tail", 40)) + " %"; break;
    }
    if (!txt) txt = "decay -60 dB";
    return {rows:[["LOW", lo], ["MID", d], ["HIGH", hi]], pd:pd / 1000, txt:"PRE DELAY " + Math.round(pd) + " ms · " + txt, gate, rise};
  }
  function dlyTaps(m, p){
    const v = (k, d)=> p[k] !== undefined && p[k] !== null ? +p[k] : d, out = [];
    if (m === "TAP-DL"){
      const rep = Math.round(Math.min(Math.max(v("rep", 4), 1), 16)), T = v("time", 500) * fxFact(p.fact || "1"), pd = v("pdel", 0), slp = v("slp", -3), w = v("wid", 60) / 100, mode = p.mode || "SPREAD";
      const gs = []; for (let k = 0; k < rep; k++) gs.push(Math.pow(10, slp * 4 * (rep > 1 ? k / (rep - 1) : 0) / 20)); const mx = Math.max(...gs);
      for (let k = 0; k < rep; k++){ const u = rep > 1 ? k / (rep - 1) : 0, sg = k & 1 ? 1 : -1;
        out.push([pd + T * (k + 1) / rep, gs[k] / mx, w * (mode === "MOVE" ? -1 + 2 * u : mode === "JUMP" ? sg : mode === "FOCUS" ? sg * (1 - u) : sg * u)]); }
      return out;
    }
    const T = m === "TAPE-DL" ? v("time", 300) : m === "OILCAN" ? 40 + v("time", 4) / 10 * 260 : 20 * Math.pow(30, v("dly", 30) / 100);
    const fb = m === "TAPE-DL" ? v("sust", 35) / 100 * 1.05 : m === "OILCAN" ? v("sust", 4) / 10 : v("fb", v("feed", 35)) / 100 * 1.02;
    for (let k = 1, a = 1; k <= 12 && a > 0.03; k++, a *= Math.min(fb, 0.97)) out.push([T * k, a, 0]);
    return out;
  }
  function dlyText(m, p){
    const t = dlyTaps(m, p);
    return m === "TAP-DL" ? t.length + " prize · ultima la " + Math.round(t[t.length - 1][0]) + " ms" : "timp " + Math.round(t[0][0]) + " ms · " + t.length + " repetiții vizibile";
  }
  /* ---------- graficele celorlalte modele (v10.7), ca in WING Edit fiecare FX are ecranul lui:
     modulatii (LFO pe L / R), pitch / double (axa de semitonuri), amp-uri (fata aparatului),
     exciter / enhancer / sub (banda pe care lucreaza), tape (saturatia), imager (campul stereo), EXT */
  const MOD_G = ["CHORUS", "FLANGER", "DIMCRS", "PHASER", "PANNER", "ROTARY"];
  const AMP_G = ["UKROCK", "ANGEL", "JAZZC", "DELUXE", "RACKAMP"];
  const nv = (p, k, d)=> p[k] !== undefined && p[k] !== null && p[k] !== "" && Number.isFinite(+p[k]) ? +p[k] : d;
  const hzT = (f)=> f >= 1000 ? (f / 1000).toFixed(1).replace(".", "k") + " Hz" : Math.round(f) + " Hz";
  function lfoAt(ph, wave){
    ph = ((ph % 1) + 1) % 1;
    const sin = Math.sin(2 * Math.PI * ph), tri = 1 - 4 * Math.abs(((ph + 0.25) % 1) - 0.5);
    if (typeof wave === "string" && !/^-?[\d.]+$/.test(wave)) switch (wave){
      case "TRI": return tri; case "SAW+": return 2 * ph - 1; case "SAW-": return 1 - 2 * ph;
      case "RMP": return ph < 0.5 ? 4 * ph - 1 : 1; case "SQU": return ph < 0.5 ? 1 : -1;
      case "RND": return Math.sin(Math.floor(ph * 8) * 12.9898) * 0.9; default: return sin;
    }
    const w = Math.min(Math.max(+wave || 0, -50), 50); // PHASER / PANNER WAVE -50..50: triunghi <- sinus -> patrat
    return w < 0 ? sin + (tri - sin) * (-w / 50) : Math.tanh(sin * (1 + w / 5)) / Math.tanh(1 + w / 5);
  }
  function modInfo(m, p){
    const v = (k, d)=> nv(p, k, d), pc = (x)=> Math.min(Math.max(x / 100, 0), 1);
    switch (m){
      case "CHORUS": return {rate:v("spd", 0.5), dl:pc(v("depl", 40)), dr:pc(v("depr", 40)), ph:v("phase", 50) * 1.8, wave:(ph)=>{ const s = Math.sin(2 * Math.PI * ph), t = 1 - 4 * Math.abs((((ph % 1) + 1.25) % 1) - 0.5), w = pc(v("wave", 50)); return s + (t - s) * w; },
        lanes:["L", "R"], txt:"DELAY L " + v("dlyl", 15) + " ms · R " + v("dlyr", 20) + " ms · SPREAD " + v("sprd", 60) + " % · MIX " + v("mix", 50) + " %"};
      case "FLANGER": return {rate:v("spd", 0.3), dl:pc(v("depl", 60)), dr:pc(v("depr", 60)), ph:v("phase", 90), wave:(ph)=>lfoAt(ph, -50),
        lanes:["L", "R"], txt:"DELAY L " + v("dlyl", 2) + " ms · R " + v("dlyr", 3) + " ms · FEEDBACK " + v("feed", 40) + " % · MIX " + v("mix", 50) + " %"};
      case "PHASER": return {rate:v("spd", 0.5), dl:pc(v("depth", 70)), dr:pc(v("depth", 70)), ph:v("phase", 90), wave:(ph)=>lfoAt(ph, v("wave", 0)),
        lanes:["L", "R"], txt:Math.round(v("stg", 6)) + " STAGES · RANGE " + v("range", 60) + " % · RESO " + v("reso", 30) + " % · ENV MOD " + v("emod", 0)};
      case "PANNER": return {rate:v("spd", 2), dl:pc(v("depth", 50)), dr:pc(v("depth", 50)), ph:v("phase", 180), wave:(ph)=>lfoAt(ph, v("wave", 0)),
        lanes:["L", "R"], txt:"TREMOLO / PANNER · ENV>SPEED " + v("espd", 0) + " % · ENV>DEPTH " + v("edep", 0) + " %"};
      case "MOOD": return {rate:v("spd", 1), dl:pc(v("lfo", 0) * 10), dr:pc(v("lfo", 0) * 10), ph:v("phase", 0), wave:(ph)=>lfoAt(ph, String(p.wave || "SIN")),
        lanes:["L", "R"], txt:(p.filt || "LP") + " " + (p.slope || "24") + " · BASE " + hzT(v("fbase", 500)) + " · RESO " + v("reso", 5) + " · ENV " + v("env", 50) + " %"};
      case "DIMCRS": { const act = [1, 2, 3, 4].filter(i=>on(p["sw" + i])), md = act.length ? Math.max(...act) : 0;
        return {rate:md ? [0.25, 0.25, 0.25, 0.5][md - 1] : 0, dl:md ? [0.25, 0.45, 0.65, 0.85][md - 1] : 0, dr:md ? [0.25, 0.45, 0.65, 0.85][md - 1] : 0, ph:180, wave:(ph)=>lfoAt(ph, "TRI"),
          lanes:["L", "R"], txt:"MODE " + (act.join(" + ") || "—") + " · " + (p.in || "STEREO") + " · DRY " + (on(p.drysw) ? "ON" : "OFF")}; }
      case "ROTARY": { const sw = String(p.sw || "SLOW"), r = sw === "STOP" ? 0 : sw === "FAST" ? v("hi", 6.5) : v("lo", 0.8);
        return {rate:r, rate2:r * 0.85, dl:0.85, dr:0.6, ph:0, wave:(ph)=>Math.sin(2 * Math.PI * ph), lanes:["HORN", "DRUM"],
          txt:sw + " · SLOW " + v("lo", 0.8).toFixed(2) + " Hz · FAST " + v("hi", 6.5).toFixed(2) + " Hz · BALANCE " + v("bal", 0) + " · DISTANCE " + v("dist", 50)}; }
    }
    return null;
  }
  function knob(g, x, y, r, u, lab, val, col){
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, a = a0 + (a1 - a0) * Math.min(Math.max(u, 0), 1);
    g.lineWidth = 3; g.strokeStyle = "#2a2a2a"; g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke();
    g.strokeStyle = col || "#f2c200"; g.beginPath(); g.arc(x, y, r, a0, a); g.stroke();
    g.fillStyle = "#1d1d1d"; g.beginPath(); g.arc(x, y, r - 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#eee"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13)); g.lineTo(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5)); g.stroke();
    g.fillStyle = "#999"; g.font = "9px system-ui"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(lab, x, y - r - 5);
    g.fillStyle = "#ddd"; g.font = "10px system-ui"; g.fillText(val, x, y + r + 13);
  }
  function drawMore(g, W, H, model, p, mt, io){
    const v = (k, d)=> nv(p, k, d);
    if (MOD_G.includes(model)){
      const mi = modInfo(model, p); if (!mi) return false;
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      const x0 = 50, w = W - 160, lh = (H - 40) / 2, rmax = Math.max(mi.rate || 0, mi.rate2 || 0), T = rmax > 0 ? Math.min(Math.max(2 / rmax, 0.4), 20) : 2;
      mi.lanes.forEach((nm, li)=>{
        const yc = 14 + lh * li + lh / 2, amp = (li ? mi.dr : mi.dl) * (lh / 2 - 6), rate = li && mi.rate2 != null ? mi.rate2 : mi.rate, off = li && mi.rate2 == null ? mi.ph / 360 : 0;
        g.strokeStyle = "#1f1f1f"; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, yc); g.lineTo(x0 + w, yc); g.stroke();
        g.fillStyle = "#888"; g.font = "10px system-ui"; g.textAlign = "right"; g.textBaseline = "middle"; g.fillText(nm, x0 - 8, yc);
        g.strokeStyle = li ? "#58a6ff" : "#4cd964"; g.lineWidth = 2; g.beginPath();
        for (let x = 0; x <= w; x += 2){ const t = T * x / w, y = yc - amp * (rate > 0 ? mi.wave(t * rate + off) : 0); x ? g.lineTo(x0 + x, y) : g.moveTo(x0 + x, y); }
        g.stroke();
      });
      g.fillStyle = "#777"; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.font = "10px system-ui";
      g.fillText((rmax > 0 ? "LFO " + mi.rate.toFixed(2) + " Hz" + (mi.lanes[0] === "L" && mi.ph ? " · PHASE " + Math.round(mi.ph) + "°" : "") : "LFO oprit") + " · " + T.toFixed(1) + " s  ·  " + mi.txt, x0, H - 8);
      meterBars(g, W - 82, 22, 76, H - 50, io);
      return true;
    }
    if (model === "PITCH" || model === "D-PITCH" || model === "DOUBLE"){
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      const dbl = model === "DOUBLE", lo = dbl ? -50 : -12, hi = dbl ? 50 : 12, x0 = 40, w = W - 150, base = H - 34;
      const X = (s)=> x0 + w * (Math.min(Math.max(s, lo), hi) - lo) / (hi - lo);
      g.font = "9px system-ui"; g.textAlign = "center"; g.textBaseline = "alphabetic";
      for (let s = lo; s <= hi; s += dbl ? 10 : 1){
        const big = dbl ? s % 50 === 0 || s === 0 : [-12, -7, -5, 0, 5, 7, 12].includes(s);
        g.strokeStyle = s === 0 ? "#555" : big ? "#2c2c2c" : "#161616"; g.lineWidth = 1; g.beginPath(); g.moveTo(X(s), 10); g.lineTo(X(s), base); g.stroke();
        if (big || dbl){ g.fillStyle = "#777"; g.fillText((s > 0 ? "+" : "") + s, X(s), base + 12); }
      }
      g.fillStyle = "#666"; g.textAlign = "right"; g.fillText(dbl ? "cent" : "semitone", x0 + w, base + 24);
      let voices;
      if (model === "PITCH") voices = [["", v("semi", 0) + v("cent", 10) / 100, 0, v("dly", 15), 0]];
      else if (model === "D-PITCH") voices = [1, 2].map(i=>["V" + i, v("semi" + i, 0) + v("cent" + i, 0) / 100, v("pan" + i, 0), v("dly" + i, 10), v("lvl" + i, -3)]);
      else { const md = String(p.mode || "TIGHT"), D = {TIGHT:[6, 12], LOOSE:[14, 30], GROUP:[9, 22], DETUNE:[18, 8], THICK:[11, 18]}[md] || [6, 12], sp = v("sprd", 50);
        voices = (md === "GROUP" ? [-1, -0.5, 0.5, 1] : [-1, 1]).map((k, i)=>["", k * D[0], k * sp, D[1] * (i + 1) / 2, -3]); }
      voices.forEach(([nm, s, pan, dly, lvl], i)=>{
        const x = X(s), hgt = (base - 24) * Math.min(Math.max((lvl + 60) / 70, 0.15), 1), col = ["#4cd964", "#58a6ff", "#f5a623", "#e5484d"][i % 4];
        g.fillStyle = col; g.fillRect(x - 2, base - hgt, 4, hgt);
        const st = dbl ? (s > 0 ? "+" : "") + s.toFixed(0) + " ct" : (s > 0 ? "+" : "") + s.toFixed(2) + " st";
        const txt = (nm ? nm + "  " : "") + st + " · " + Math.round(dly) + " ms" + (pan ? " · PAN " + (pan < 0 ? "L" : "R") + Math.abs(Math.round(pan)) : "") + (model === "D-PITCH" ? " · " + lvl + " dB" : "");
        g.font = "10px system-ui"; g.textBaseline = "alphabetic";
        if (nm){ g.fillStyle = col; g.textAlign = "center"; g.fillText(nm, x, base - hgt - 4 - i * 12); g.textAlign = "left"; g.fillText("■", x0, 16 + i * 14); g.fillStyle = "#ddd"; g.fillText(txt, x0 + 12, 16 + i * 14); }
        else { g.fillStyle = "#ddd"; g.textAlign = x > x0 + w * 0.8 ? "right" : "left"; g.fillText(txt, x + (g.textAlign === "left" ? 6 : -6), base - hgt + 10); }
      });
      if (dbl){ g.fillStyle = "#777"; g.textAlign = "left"; g.fillText((p.mode || "TIGHT") + " · SPREAD " + v("sprd", 50) + " % · MIX " + v("mix", 50) + " %", x0, 14); }
      meterBars(g, W - 82, 22, 76, H - 50, io);
      return true;
    }
    if (AMP_G.includes(model)){
      const d = DEFS[model]; if (!d) return false;
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      const ps = d.sections.flatMap(([, x])=>x), knobs = ps.filter(x=>x.t === "lin" || x.t === "log"), sws = ps.filter(x=>x.t === "bool");
      const pw = W - 110, px = 14, py = 12, ph = H - 26;
      const grd = g.createLinearGradient(0, py, 0, py + ph); grd.addColorStop(0, "#2a2620"); grd.addColorStop(1, "#14120f");
      g.fillStyle = grd; g.fillRect(px, py, pw, ph); g.strokeStyle = "#8a7440"; g.lineWidth = 2; g.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
      g.fillStyle = "#c9a85a"; g.font = "bold 12px system-ui"; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillText(model === "RACKAMP" ? "RACK AMP" : d.sections[0][0], px + 12, py + 18);
      const n = knobs.length, step = Math.min(84, (pw - 40) / Math.max(n, 1)), r = Math.min(22, step / 2 - 8), ky = py + ph / 2 + 4;
      knobs.forEach((k, i)=>{ const val = v(k.key, k.def), u = k.t === "log" ? Math.log(val / k.a) / Math.log(k.b / k.a) : (val - k.a) / (k.b - k.a);
        knob(g, px + 30 + step * i + step / 2 - 10, ky, r, u, k.label, (Math.round(val * 10) / 10) + (k.unit && k.unit.length < 4 ? " " + k.unit : ""), "#f2c200"); });
      sws.forEach((s, i)=>{ const x = px + pw - 18 - (sws.length - i) * 64, y = py + ph - 18, lit = on(p[s.key] ?? s.def);
        g.fillStyle = lit ? "#e5484d" : "#3a1414"; g.beginPath(); g.arc(x, y - 4, 4, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#aaa"; g.font = "9px system-ui"; g.textAlign = "left"; g.fillText(s.label, x + 8, y); });
      meterBars(g, W - 82, 22, 76, H - 50, io);
      return true;
    }
    if (model === "MOOD"){
      const fy = freqGrid(g, W - 90, H, -30, 18, 6), f0 = v("fbase", 500), q = 0.6 + v("reso", 5) * 0.9, ft = String(p.filt || "LP"), n2 = String(p.slope || "24") === "24" ? 2 : 1;
      const env = v("env", 50) / 100, lfo = v("lfo", 0) / 10, oct = 4 * Math.abs(env) + 2 * lfo, f1 = Math.min(Math.max(f0 * Math.pow(2, (env < 0 ? -1 : 1) * oct), 20), 20000);
      const lo = Math.min(f0, f1), hi = Math.max(f0, f1);
      if (hi / lo > 1.01){ g.fillStyle = "rgba(242,194,0,.08)"; g.fillRect(fx(lo, W - 90), 8, fx(hi, W - 90) - fx(lo, W - 90), H - 22); }
      const st = (f)=> ft === "NOTCH" ? [["peak", f, q, -30]] : Array.from({length:n2}, ()=>[{LP:"lp", HP:"hp", BP:"bp"}[ft] || "lp", f, ft === "BP" ? q : q / n2, 0]);
      if (hi / lo > 1.01){ const b1 = bqs(st(f1)); curve(g, W - 90, H, fy, -30, 18, (f)=>WM.respDb(b1, f), "rgba(245,166,35,.35)"); }
      const b = bqs(st(f0)); curve(g, W - 90, H, fy, -30, 18, (f)=>WM.respDb(b, f), "#f5a623");
      g.fillStyle = "#999"; g.font = "10px system-ui"; g.textAlign = "left"; g.textBaseline = "alphabetic";
      g.fillText(ft + " " + (p.slope || "24") + " dB/oct · BASE " + hzT(f0) + " · RESO " + v("reso", 5) + " · DRIVE " + v("drv", 2) + " · ENV " + v("env", 50) + " % · LFO " + v("lfo", 0) + " (" + v("spd", 1) + " Hz, " + (p.wave || "SIN") + ")", 40, 20);
      meterBars(g, W - 82, 22, 76, H - 50, io);
      return true;
    }
    if (["EXCITER", "ENHANCE", "P-BASS", "SUB", "SUB-M"].includes(model)){
      const fy = freqGrid(g, W - 90, H, -18, 18, 6);
      let st = [], txt = "", band = null;
      if (model === "EXCITER"){ const f = v("tune", 3000), hg = v("hrm", 40) / 100 * 12 * v("mix", 30) / 100 * 2;
        st = [["hs", f, 0.7, hg], ["peak", f, 1.4, v("peak", 20) / 100 * 6]]; band = [f, 20000]; txt = "TUNE " + hzT(f) + " · HARMONICS " + v("hrm", 40) + " % · PEAK " + v("peak", 20) + " % · MIX " + v("mix", 30) + " %"; }
      else if (model === "ENHANCE"){ const bf = 40 + v("bassf", 25) * 4, hf = 2000 + v("highf", 25) * 200;
        st = [["ls", bf, 0.7, v("bass", 30) / 100 * 9], ["peak", 1200, 0.3 + v("midq", 25) / 25, v("mid", 30) / 100 * 6], ["hs", hf, 0.7, v("high", 30) / 100 * 9]];
        txt = "BASS " + v("bass", 30) + " % @ " + hzT(bf) + " · MID " + v("mid", 30) + " % · TREBLE " + v("high", 30) + " % @ " + hzT(hf); }
      else if (model === "P-BASS"){ const xf = v("xf", 90); st = [["ls", xf, 0.7, Math.max(v("int", -6) + 12, 0)]]; band = [20, xf]; txt = "X/O " + hzT(xf) + " · INTENSITY " + v("int", -6) + " dB · BASS " + v("bass", 0) + " dB"; }
      else if (model === "SUB"){ const rg = {LO:[30, 60], MID:[45, 90], HI:[60, 120]}[p.rng || "MID"] || [45, 90];
        st = [["peak", rg[0] / 2 * 1.4, 1.5, v("oct1", 0) / 100 * 12], ["peak", rg[0] / 4 * 1.4, 1.5, v("oct2", 0) / 100 * 12]]; band = rg; txt = "RANGE " + (p.rng || "MID") + " (" + rg[0] + "–" + rg[1] + " Hz) · OCT −1 " + v("oct1", 0) + " % · OCT −2 " + v("oct2", 0) + " %"; }
      else { const f = v("freq", 55); st = [0.5, 0.75, 1, 1.5, 2].map((k, i)=>["peak", f * k, 2.5, (v("bd" + (i + 1), 50) - 50) / 50 * 9]); band = [f * 0.4, f * 2.4]; txt = "FREQ " + f.toFixed(1) + " Hz · MIX " + v("mix", 50) + " %"; }
      if (band){ g.fillStyle = "rgba(242,194,0,.08)"; g.fillRect(fx(band[0], W - 90), 8, fx(band[1], W - 90) - fx(band[0], W - 90), H - 22); }
      const b = bqs(st); curve(g, W - 90, H, fy, -18, 18, (f)=>WM.respDb(b, f), "#f5a623");
      g.fillStyle = "#999"; g.font = "10px system-ui"; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillText(txt, 40, 20);
      meterBars(g, W - 82, 22, 76, H - 50, io);
      return true;
    }
    if (model === "LIMITER"){
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      const s = Math.min(H - 30, 150), x0 = 40, y0 = 12, lo = -48, hi = 6, gin = v("gin", 0), ceil = v("gout", -1), kn = v("knee", 2);
      const X = (d)=> x0 + s * (d - lo) / (hi - lo), Y = (d)=> y0 + s * (hi - d) / (hi - lo);
      const outAt = (d)=>{ const x = d + gin, e = x - ceil; if (kn > 0 && Math.abs(e) <= kn / 2) return x - (e + kn / 2) * (e + kn / 2) / (2 * kn); return e > 0 ? ceil : x; };
      g.strokeStyle = "#1f1f1f"; g.lineWidth = 1; g.strokeRect(x0, y0, s, s);
      g.font = "9px system-ui"; g.fillStyle = "#666"; g.textAlign = "right"; g.textBaseline = "middle";
      for (const d of [0, -12, -24, -36, -48]){ g.strokeStyle = "#161616"; g.beginPath(); g.moveTo(x0, Y(d)); g.lineTo(x0 + s, Y(d)); g.stroke(); g.fillText(d, x0 - 4, Y(d)); }
      g.strokeStyle = "#2a2a2a"; g.beginPath(); g.moveTo(X(lo), Y(lo)); g.lineTo(X(hi), Y(hi)); g.stroke();
      g.strokeStyle = "rgba(229,72,77,.6)"; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x0, Y(ceil)); g.lineTo(x0 + s, Y(ceil)); g.stroke(); g.setLineDash([]);
      g.save(); g.beginPath(); g.rect(x0, y0, s, s); g.clip();
      g.strokeStyle = "#f5a623"; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i <= 80; i++){ const d = lo + (hi - lo) * i / 80, X1 = X(d), Y1 = Y(outAt(d)); i ? g.lineTo(X1, Y1) : g.moveTo(X1, Y1); }
      g.stroke(); g.restore();
      g.fillStyle = "#ddd"; g.font = "12px system-ui"; g.textAlign = "left"; g.textBaseline = "alphabetic";
      const tx = x0 + s + 30;
      g.fillText("GAIN " + gin.toFixed(1) + " dB · CEILING " + ceil.toFixed(1) + " dB · KNEE " + kn, tx, 40);
      g.fillText("SQUEEZE " + v("sqz", 50) + " · ATTACK " + v("att", 0.5) + " ms · RELEASE " + Math.round(v("rel", 100)) + " ms" + (on(p.again) ? " · AUTO GAIN" : ""), tx, 62);
      g.fillStyle = "#777"; g.font = "10px system-ui"; g.fillText("intrare → ieșire (dBFS); linia roșie = plafonul", tx, 86);
      meterBars(g, W - 140, 22, 130, H - 50, [...io, ["GR", mt.gr || 0, "gr"]]);
      return true;
    }
    if (model === "DE-S2"){
      const fy = freqGrid(g, W - 150, H, -18, 6, 6), fem = String(p.gdr || "FEMALE") !== "MALE", fl = fem ? 5500 : 4000, fh = fem ? 9500 : 7500;
      for (const [f, q] of [[fl, 1.6], [fh, 1.4]]){ const a = f / Math.pow(2, 0.7 / q), b = f * Math.pow(2, 0.7 / q); g.fillStyle = "rgba(242,194,0,.08)"; g.fillRect(fx(a, W - 150), 8, fx(b, W - 150) - fx(a, W - 150), H - 22); }
      const dl = -v("lo", 20) / 50 * 12, dh = -v("hi", 20) / 50 * 12, st = [["peak", fl, 1.6, dl], ["peak", fh, 1.4, dh]], b = bqs(st);
      curve(g, W - 150, H, fy, -18, 6, (f)=>WM.respDb(b, f), "rgba(245,166,35,.4)");
      const gr = Math.max(mt.gr || 0, -18);
      if (gr < -0.05){ const k = gr / Math.min(dl, dh, -0.1), bl = bqs([["peak", fl, 1.6, dl * k], ["peak", fh, 1.4, dh * k]]); curve(g, W - 150, H, fy, -18, 6, (f)=>WM.respDb(bl, f), "#f5a623"); }
      g.fillStyle = "#999"; g.font = "10px system-ui"; g.textAlign = "left"; g.textBaseline = "alphabetic";
      g.fillText((fem ? "FEMALE" : "MALE") + " · " + (p.mode || "STEREO") + " · LO " + v("lo", 20) + " / HI " + v("hi", 20) + " · LO SHELF " + v("los", 0) + " / HI SHELF " + v("his", 0), 40, 20);
      meterBars(g, W - 140, 22, 130, H - 50, [...io, ["GR", mt.gr || 0, "gr"]]);
      return true;
    }
    if (model === "TAPE"){
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      const s = Math.min(H - 30, 150), x0 = 40, y0 = 12, k = Math.pow(10, v("drv", 0) / 20) * 1.5, nrm = Math.tanh(k);
      g.strokeStyle = "#1f1f1f"; g.lineWidth = 1; g.strokeRect(x0, y0, s, s); g.beginPath(); g.moveTo(x0, y0 + s); g.lineTo(x0 + s, y0); g.stroke();
      g.strokeStyle = "#f5a623"; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i <= 60; i++){ const xin = -1 + 2 * i / 60, y = Math.tanh(k * xin) / nrm; const X = x0 + s * (xin + 1) / 2, Y = y0 + s * (1 - (y + 1) / 2); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
      g.stroke();
      g.fillStyle = "#ddd"; g.font = "12px system-ui"; g.textAlign = "left"; g.textBaseline = "alphabetic";
      const tx = x0 + s + 30;
      g.fillText("DRIVE " + v("drv", 0).toFixed(1) + " dB · OUTPUT " + v("out", 0).toFixed(1) + " dB", tx, 40);
      g.fillText("SPEED " + v("spd", 15).toFixed(1) + " ips · BASS " + (on(p.low ?? true) ? "ON" : "OFF") + " · HI SPEED " + (on(p.hi ?? true) ? "ON" : "OFF"), tx, 62);
      g.fillStyle = "#777"; g.font = "10px system-ui"; g.fillText("curba de saturație a benzii (intrare → ieșire)", tx, 86);
      meterBars(g, W - 82, 22, 76, H - 50, io);
      return true;
    }
    if (model === "V-IMG"){
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      const cx = (W - 90) / 2, cy = H - 20, R = Math.min(H - 40, (W - 90) / 2 - 20), wd = v("wid", 0.3), half = Math.PI / 4 * (1 + wd), pan = (v("st", 50) - 50) / 50 * Math.PI / 4;
      g.strokeStyle = "#2a2a2a"; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R, Math.PI, 2 * Math.PI); g.stroke();
      g.fillStyle = "rgba(88,166,255,.25)"; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, -Math.PI / 2 + pan - half, -Math.PI / 2 + pan + half); g.closePath(); g.fill();
      g.strokeStyle = "#58a6ff"; g.lineWidth = 2; g.stroke();
      g.fillStyle = "#888"; g.font = "10px system-ui"; g.textAlign = "center"; g.fillText("L", cx - R - 10, cy); g.fillText("R", cx + R + 10, cy);
      g.fillStyle = "#ddd"; g.textAlign = "left"; g.fillText("WIDTH " + wd.toFixed(2) + " · ST PAN " + v("st", 50) + " % · " + (p.mode || "VELVET") + (on(p.deep) ? " · DEEP" : "") + " · GAIN " + v("g", v("gain", 0)) + " dB", 20, 18);
      meterBars(g, W - 82, 22, 76, H - 50, io);
      return true;
    }
    if (model === "EXT"){
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      const grp = p.egrp || "OFF", n = Math.round(v("ein", 1)), y = H / 2 - 10;
      const box = (x, t, s)=>{ g.strokeStyle = "#444"; g.lineWidth = 1; g.strokeRect(x, y - 22, 150, 44); g.fillStyle = "#ddd"; g.font = "bold 12px system-ui"; g.textAlign = "center"; g.fillText(t, x + 75, y - 2); g.fillStyle = "#888"; g.font = "10px system-ui"; g.fillText(s, x + 75, y + 14); };
      box(30, "INSERT", "de pe fășie"); box(260, grp === "OFF" ? "—" : grp + " " + n, "aparatul extern"); box(490, "RETURN", "TRIM " + v("trim", 0) + " dB");
      g.strokeStyle = "#f2c200"; g.lineWidth = 2; for (const [a, b] of [[180, 260], [410, 490]]){ g.beginPath(); g.moveTo(a, y); g.lineTo(b - 6, y); g.stroke(); g.beginPath(); g.moveTo(b - 6, y - 5); g.lineTo(b, y); g.lineTo(b - 6, y + 5); g.fill(); }
      g.fillStyle = "#777"; g.font = "10px system-ui"; g.textAlign = "left"; g.fillText("EXT MODE " + (p.emode || "ST") + " · LATENCY " + v("lat", 0) + " · ieșirea / intrarea fizică le alegi în ROUTING", 30, H - 12);
      meterBars(g, W - 82, 22, 76, H - 50, io);
      return true;
    }
    return false;
  }
  function draw(cv, model, p, mt){
    if (!cv || !cv.isConnected || !cv.clientWidth) return; // ascuns: se deseneaza cand apare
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
    } else if (EQ_G[model] || model === "DEQ3" || model === "BODY"){
      const fy = freqGrid(g, W - 90, H, -18, 18, 6), st = eqGraphStages(model, p), b = bqs(st);
      curve(g, W - 90, H, fy, -18, 18, (f)=>WM.respDb(b, f), "#f5a623");
      if (model === "DEQ3") for (const k of ["1", "2", "3"]){ const f = +p[k + "-f"] || 1000, x = fx(f, W - 90); g.strokeStyle = "rgba(88,166,255,.5)"; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, 8); g.lineTo(x, H - 14); g.stroke(); g.setLineDash([]); }
      meterBars(g, W - 82, 22, 76, H - 50, GR_G.includes(model) ? [...io, ["GR", mt.gr || 0, "gr"]] : io);
    } else if (REV_M.includes(model)){
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      const ri = revInfo(model, p), mx = Math.max(2, ...ri.rows.map(r=>r[1])) * 1.1 + ri.pd, x0 = 50, w = W - 160;
      g.font = "10px system-ui"; g.textBaseline = "middle";
      ri.rows.forEach(([n, t], i)=>{
        const y = 26 + i * 32;
        g.fillStyle = "#888"; g.textAlign = "right"; g.fillText(n, x0 - 8, y);
        const grd = g.createLinearGradient(x0 + w * ri.pd / mx, 0, x0 + w * (ri.pd + t) / mx, 0);
        if (ri.rise){ grd.addColorStop(0, "rgba(88,166,255,0)"); grd.addColorStop(1, "#58a6ff"); } else { grd.addColorStop(0, "#58a6ff"); grd.addColorStop(1, ri.gate ? "#58a6ff" : "rgba(88,166,255,0)"); }
        g.fillStyle = grd; g.fillRect(x0 + w * ri.pd / mx, y - 10, w * t / mx, 20);
        g.fillStyle = "#ddd"; g.textAlign = "left"; g.fillText(t.toFixed(2) + " s", x0 + w * (ri.pd + t) / mx + 6, y);
      });
      g.fillStyle = "#777"; g.textAlign = "left"; g.fillText(ri.txt, x0, H - 12);
      meterBars(g, W - 82, 22, 76, H - 50, io);
    } else if (model === "TAP-DL" || model === "TAPE-DL" || model === "OILCAN" || model === "BBD-DL"){
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      const taps = dlyTaps(model, p), span = Math.max(...taps.map(t=>t[0]), 1) * 1.1, x0 = 40, w = W - 150, y = H / 2 - 4;
      g.fillStyle = "#e8e8e8"; g.fillRect(x0, y - 30, 3, 60);
      for (const [t, a, pan] of taps){ const x = x0 + w * t / span, h = 56 * Math.min(a, 1); g.fillStyle = "#4cd964"; g.fillRect(x, y - h / 2 + pan * 14, 3, h); }
      g.fillStyle = "#777"; g.textAlign = "left"; g.font = "10px system-ui"; g.fillText(dlyText(model, p), x0, H - 10);
      meterBars(g, W - 82, 22, 76, H - 50, io);
    } else if (drawMore(g, W, H, model, p, mt, io)){
      // desenat mai sus (modulatii, pitch, amp-uri ...)
    } else if (GR_G.includes(model)){
      g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
      meterBars(g, W - 140, 22, 130, H - 50, [...io, ["GR", mt.gr || 0, "gr"]]);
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

  /* TAP tempo pe delay-uri: ce parametru seteaza; apasarile vechi (> 3 s) se uita */
  const TAP_KEY = {"ST-DL":"time", "TAP-DL":"time", "DEL/REV":"time", "TAPE-DL":"time"};
  const taps = {};
  function tapTempo(slot, now){
    now = now ?? performance.now();
    const t = (taps[slot] || []).filter(x=>now - x < 3000); t.push(now); taps[slot] = t.slice(-5);
    if (taps[slot].length < 2) return null;
    const a = taps[slot]; let s = 0; for (let i = 1; i < a.length; i++) s += a[i] - a[i - 1];
    return s / (a.length - 1);
  }
  /* ---------- pagina de editare a unui slot ----------
     ctx: {slot, data()->{model, p}, setModel(m), setParam(k, v), usedAt()->text, meter()->{inp,out,gr,grB,f0}} */
  function render(box, ctx){
    const d = ctx.data(), def = DEFS[d.model];
    box.innerHTML = "";
    const pg = el("div", "wpg wfxp"); box.appendChild(pg);
    const hdr = el("div", "whdr");
    hdr.appendChild(WP.hfield("FX PROCESSOR", "FX" + ctx.slot)); // ca in WING Edit (FX PROCESSOR / FX TYPE / RESET / POP OUT)
    // ca pe WING: FX1-8 primesc orice model; FX9-16 doar STANDARD si CHANNEL
    const prem = +ctx.slot >= 1 && +ctx.slot <= 8, seen = new Set();
    const opts = [["NONE", "NONE"]];
    for (const [g, ms] of SP.groups){ ms.forEach(m=>seen.add(m)); opts.push({group:g + (g === "PREMIUM" && !prem ? " (doar FX1–FX8)" : ""), items:ms.filter(m=>DEFS[m]).map(m=>[m, (SP.names[m] || DEFS[m].name), g === "PREMIUM" && !prem && m !== d.model])}); }
    const rest = LIST.filter(m=>!seen.has(m)); if (rest.length) opts.push({group:"OTHER", items:rest.map(m=>[m, m + " · " + DEFS[m].name])});
    if (d.model && d.model !== "NONE" && !def) opts.push([d.model, d.model + " (nesimulat)", true]);
    hdr.appendChild(WP.hfield("FX TYPE", d.model || "NONE", {options:opts, value:d.model || "NONE", onSelect:(m)=>ctx.setModel(m), cls:"model"}));
    let cv = null;
    const redraw = ()=>{ if (cv) draw(cv, d.model, ctx.data().p, ctx.meter && ctx.meter()); };
    if (def) hdr.appendChild(WP.hring(MIXP, +(d.p.fxmix ?? 100), (v)=>{ ctx.setParam("fxmix", v); redraw(); }, {label:"FX MIX"}));
    const parW = {}; // widgeturile parametrilor (TAP le actualizeaza)
    // fata aparatului (wing-fxfaces.js) si randurile de jos arata aceiasi parametri: ce misti intr-o parte se vede si in cealalta
    let face = null; const fregs = {};
    const fxReg = (k, c)=>{ (fregs[k] = fregs[k] || []).push(c); return c; };
    const sync = (k, v, from)=>{
      for (const c of fregs[k] || []) if (c !== from && c.setValue) c.setValue(v);
      if (parW[k] && parW[k] !== from && parW[k].setValue) parW[k].setValue(v);
      if (face) face.refresh(ctx.data().p);
    };
    const tapP = def && TAP_KEY[d.model] && def.sections.flatMap(x=>x[1]).find(p=>p.key === TAP_KEY[d.model]);
    if (tapP){ // TAP tempo, ca pe WING: timpul delay-ului = intervalul dintre apasari
      const tb = el("button", "wfxtap", "TAP"); tb.title = "apasă în ritm: TIME = intervalul dintre apăsări (media ultimelor 4)";
      tb.addEventListener("pointerdown", (e)=>{
        e.preventDefault();
        const ms = tapTempo(ctx.slot); tb.classList.add("hit"); setTimeout(()=>tb.classList.remove("hit"), 90);
        if (ms == null) return;
        const v = Math.round(Math.min(+tapP.b, Math.max(+tapP.a, ms)));
        ctx.setParam(tapP.key, v); sync(tapP.key, v, null);
        tb.textContent = "TAP " + v + " ms" + (v > 0 ? " · " + Math.round(60000 / v) + " BPM" : ""); redraw();
      });
      hdr.appendChild(tb);
    }
    if (def && ctx.reset){ // RESET FX PROCESSOR, ca in WING Edit: intreaba, apoi parametrii revin la valorile de pornire
      const rb = el("button", "wfxtap wfxreset", "RESET"); rb.title = "RESET FX PROCESSOR: parametrii revin la valorile din WING Edit (modelul rămâne)";
      rb.addEventListener("click", async ()=>{
        const r = typeof weAsk === "function" ? await weAsk("RESET FX PROCESSOR", [{t:"FX" + ctx.slot + " · " + (SP.names[d.model] || d.model), cls:"dim"}, {t:"ARE YOU SURE?", cls:"warn"}], [[null, "CANCEL"], ["yes", "YES"]]) : "yes";
        if (r !== "yes") return;
        ctx.reset(); if (box.isConnected && box.firstChild === pg) render(box, ctx); // paginile care nu se refac singure
      });
      hdr.appendChild(rb);
    }
    if (ctx.popOut){ // POP OUT, ca in WING Edit: FX-ul intr-o fereastra a lui
      const pb = el("button", "wfxtap wfxpop", "POP OUT"); pb.title = "POP OUT: FX" + ctx.slot + " într-o fereastră separată, pe care o muți oriunde";
      pb.addEventListener("click", ()=>ctx.popOut()); hdr.appendChild(pb);
    }
    if (def && ctx.setCust){ // SET CUST, ca in WING Edit: encoderele CUSTOM CONTROLS (pagina USER de acum) iau parametrii FX-ului
      const cb = el("button", "wfxtap wfxcust", "SET CUST"); cb.title = "SET CUST: cele 4 encodere ale paginii USER din CUSTOM CONTROLS iau primii parametri ai FX" + ctx.slot;
      cb.addEventListener("click", ()=>ctx.setCust()); hdr.appendChild(cb);
    }
    hdr.appendChild(el("span", "sp"));
    const as = ctx.assigned ? ctx.assigned() : null;
    const used = WP.hfield("ASSGN CH", as ? as.ch : (ctx.usedAt() || "—")); used.title = "ASSGN CH ($a_chn): fășia în al cărei insert stă FX-ul"; used.classList.add("wfxused"); hdr.appendChild(used);
    const upos = WP.hfield("ASSGN POS", as ? as.pos : "—"); upos.title = "ASSGN POS ($a_pos): PRE INSERT (INSERT 1) sau POST INSERT (INSERT 2)"; upos.classList.add("wfxused"); hdr.appendChild(upos);
    pg.appendChild(hdr);
    const body = el("div", "wfxb"); pg.appendChild(body);
    if (!def){
      body.appendChild(el("p", "note", d.model && d.model !== "NONE"
        ? "Modelul " + d.model + " nu e încă simulat: slotul lasă semnalul să treacă nemodificat."
        : "Slot gol. Alege un model din FX TYPE ca să-l poți pune ca insert."));
      return {redraw(){}, meter(){}};
    }
    let io = null;
    if (typeof WFXF !== "undefined" && WFXF.has(d.model)) face = WFXF.build(d.model, def, d.p, (k, v, from)=>{ ctx.setParam(k, v); sync(k, v, from); redraw(); }, fxReg);
    if (face){ // ca in WING Edit: fata aparatului; graficul ramane doar unde il are si fata (SPKMAN, DEQ, C5)
      const fw = el("div", "wfxface"); fw.appendChild(face.el);
      io = el("div", "wfxio"); io.innerHTML = '<div><b><i></i></b><span>IN</span></div><div><b><i></i></b><span>OUT</span></div>'; fw.appendChild(io);
      body.appendChild(fw);
      const gs = face.el.querySelector(".fxgr"); if (gs){ cv = el("canvas", "wfxg"); gs.appendChild(cv); }
      if (window.ResizeObserver){ const ro = new ResizeObserver(()=>{ if (!fw.isConnected){ ro.disconnect(); return; } if (fw.clientWidth) face.fit(); }); ro.observe(fw); }
      requestAnimationFrame(()=>face.fit());
    } else { cv = el("canvas", "wfxg"); body.appendChild(cv); }
    // graficul se deseneaza la marimea reala: si cand pagina era ascunsa la creare (altfel iese intins)
    if (cv && window.ResizeObserver){ const ro = new ResizeObserver(()=>{ if (!cv.isConnected){ ro.disconnect(); return; } if (cv.clientWidth) redraw(); }); ro.observe(cv); }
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
        c.setValue = (nv)=>{ v = +nv || 0; show(); }; fxReg(k, c);
        c.title = (f >= 1000 ? (f / 1000) + " kHz" : f + " Hz");
        show(); row.appendChild(c);
      }
      ((face && face.slot("geq")) || body).appendChild(row);
    }
    if (d.model === "PCORR"){
      const row = el("div", "wnotes");
      row.appendChild(el("div", "whst", "NOTE"));
      for (const [k, n] of NOTES){
        const b = WP.obtn(n, !!d.p["sw_" + k], (v)=>{ ctx.setParam("sw_" + k, v); });
        if (n.includes("#")) b.classList.add("blk");
        row.appendChild(b);
      }
      ((face && face.slot("notes")) || body).appendChild(row);
    }
    const ns = def.ns || [];
    for (const [title, ps] of def.sections){
      const row = el("div", "wparams wfxrow" + (ps.length > 6 ? " many" : ""));
      row.appendChild(el("div", "whst", title));
      for (const p of ps){
        const w = WP.wpar(p, d.p[p.key] ?? p.def, (v)=>{ ctx.setParam(p.key, v); sync(p.key, v, w); redraw(); }); parW[p.key] = w;
        if (ns.includes(p.key)){ w.classList.add("ns"); w.title = "din scenă — încă nu se aude"; }
        row.appendChild(w);
      }
      body.appendChild(row);
    }
    if (def.note) body.appendChild(el("p", "note wfxnote", def.note));
    requestAnimationFrame(redraw);
    const ioPc = (db)=> Math.min(100, Math.max(0, ((db ?? -120) + 60) / 60 * 100)).toFixed(1) + "%";
    return {redraw, meter(){
      redraw();
      if (!face) return;
      const m = (ctx.meter && ctx.meter()) || {}, live = !ctx.assigned || !!(ctx.assigned() || ctx.usedAt());
      face.meter(live ? m : {gr:0});
      if (io){ const b = io.querySelectorAll("i"); b[0].style.height = ioPc(live ? m.inp : -120); b[1].style.height = ioPc(live ? m.out : -120); }
    }};
  }
  return {DEFS, LIST, defaults, simulated, fxName, render, draw, tapTempo, TAP_KEY};
})();
