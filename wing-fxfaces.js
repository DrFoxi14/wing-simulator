"use strict";
/* wing-fxfaces.js — fetele aparatelor din rack-ul FX (FX1–FX16), ca in WING Edit: reverb-urile WING
   crem cu afisaj si fadere, pedalele (CHORUS, FLANGER, SHIMMER, BBD), amplificatoarele, EQ-urile
   (PIA 560, SOUL, EVEN, MACH), strip-urile de canal (*EVEN* ... *MASTER*) etc. Sunt desenate in
   CSS/SVG pe motorul fetelor din wing-faces.js (nu sunt imaginile Behringer); fiecare buton,
   fader sau lista e legat de parametrul lui din .snap, iar afisajele arata valorile curente.
   Sub fata raman randurile cu toti parametrii (ca encoderele consolei). */
const WFXF = (()=>{
  const el = (t, c, x)=>{ const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const K = (k, kn, sz, lbl, o)=>Object.assign({k, kn, sz, lbl}, o || {});
  const F = (skin, o)=>Object.assign({skin}, o || {});
  const num = (p)=> p.t === "lin" || p.t === "log";
  const T = (t)=> String(t || "").replace(/^FILTRE$/, "FILTER").replace(/^BANDA /, "BAND ").replace(/^VOCEA /, "VOICE ");

  /* ---------- ce are fiecare model ----------
     skin: pielea (CSS .sk-fx<skin>); logo/sub/lcls: sigla; kn: culoarea butoanelor; knc: culoarea pe parametru;
     skn: culoarea pe sectiune; ksz: marimea (S/M/L); big: butoanele mari; fad: sectiunile cu fadere; fadk: parametrii pe fader;
     lcd: afisajul de sus ({sec} sau {keys}, st: amber/green/red/seg/white, title); disp: ecranul cu o valoare;
     graph: graficul in fata (SPKMAN, DEQ, C5); slot: GEQ / NOTE; pd / pdre: panourile colorate (pedale, strip-uri);
     vu: VU-ul de reducere; hide / hideRe: ce nu apare pe fata; rowMax: cate comenzi pe rand; klab: eticheta de pe fata (PIA: frecventa benzii) */
  const WREV = ()=>F("wrev", {custom:"wrev"}); // ca in WING Edit: afisajul cu LAYER, 6 fadere, ecranul rosu
  const SPEC = {
    HALL:WREV("HALL REVERB"), ROOM:WREV("ROOM REVERB"), CHAMBER:WREV("CHAMBER REVERB"), PLATE:WREV("PLATE REVERB"),
    CONCERT:WREV("CONCERT REVERB"), AMBI:WREV("AMBIENCE"),
    VSS3:F("vss3", {logo:"tc electronic", lcls:"lg-tc", sub:"VSS3 REVERB", kn:"grey", ksz:"S", maxb:4, rowMax:16}),
    "V-ROOM":F("vroom", {logo:"VINTAGE ROOM", lcls:"lg-wide", lcd:{sec:0, st:"red"}, kn:"silver", ksz:"S"}),
    "V-REV":F("vrev", {custom:"vrev"}),
    "V-PLATE":F("vpl", {custom:"vplate"}), // VINTAGE PLATE (otel, lampa rosie, COLOUR, VU)
    BPLATE:F("bpl", {custom:"bplate"}), // "Plate REVERB" albastru cu doua afisaje
    GATED:F("wdark", {logo:"WING", lcls:"lg-wing", lcd:{keys:["dcy"], st:"seg", title:"GATED REVERB"}, kn:"black"}),
    REVERSE:F("wdark", {logo:"WING", lcls:"lg-wing", lcd:{keys:["rise"], st:"seg", title:"REVERSE REVERB"}, kn:"black"}),
    "DEL/REV":F("lex", {logo:"Dual", sub:"FX", lcls:"lg-lex", lcd:{keys:["time", "dcy"], st:"seg"}, kn:"black", ksz:"S"}),
    SHIMMER:F("pedal", {pd:{"SHIMMER REVERB":"pd-mag", "FILTRE":"pd-purple"}, logo:"Shimmer", lcls:"lg-script", kn:"black"}),
    SPRING:F("spring", {logo:"SPRING REVERB", lcls:"lg-wide", disp:{k:"dcy", st:"green"}, kn:"black", ksz:"L"}),
    DIMCRS:F("dim", {logo:"DIMENSION", sub:"CHORUS", lcls:"lg-wide", kn:"black"}),
    CHORUS:F("pedal", {pd:{"STEREO CHORUS":"pd-cyan", "FILTRE":"pd-purple"}, logo:"CHORUS", lcls:"lg-ped", kn:"black", ksz:"S"}),
    FLANGER:F("pedal", {pd:{"STEREO FLANGER":"pd-yellow", "FILTRE":"pd-purple"}, logo:"Flanger", lcls:"lg-script", kn:"black", ksz:"S"}),
    "ST-DL":F("wdl", {custom:"stdl"}),
    "TAP-DL":F("tapdl", {logo:"ULTRATAP", sub:"DELAY", lcls:"lg-wide", lcd:{keys:["time", "rep"], st:"amber"}, kn:"black"}),
    "TAPE-DL":F("echo", {logo:"TAPE-ECHO", lcls:"lg-wide", kn:"silver", big:["time"], vu:"cream", vulvl:true}),
    OILCAN:F("oil", {logo:"OIL CAN", lcls:"lg-plate", kn:"black", ksz:"L"}),
    "BBD-DL":F("pedal", {pd:{"BBD DELAY":"pd-purple"}, logo:"BBD DELAY", lcls:"lg-ped", kn:"black", ksz:"L"}),
    PITCH:F("lex", {logo:"Stereo", sub:"Pitch", lcls:"lg-lex", lcd:{keys:["semi", "cent", "dly"], st:"seg"}, kn:"black"}),
    "D-PITCH":F("dp", {logo:"DUAL PITCH", lcls:"lg-wide", lcd:{keys:["semi1", "cent1", "semi2", "cent2"], st:"red"}, kn:"grey", ksz:"S"}),
    EXT:F("ext", {logo:"EXTERNAL EFFECT", lcls:"lg-thin", kn:"black"}),
    GEQ:F("geq", {custom:"geq", hide:["TRIM"]}), // TRIM nu e pe fata din WING Edit (ramane in randul de jos)
    PIA:F("pia", {logo:"pia", sub:"560", lcls:"lg-pia", klab:(p)=>/^\d/.test(p.key) ? p.key : null, fadk:["31", "63", "125", "250", "500", "1k", "2k", "4k", "8k", "16k"], kn:"black", flat:true, rowMax:14}),
    SPKMAN:F("spk", {custom:"spk", graph:{w:414, h:230}}),
    DEQ3:F("deq", {logo:"TRIPLE DYNAMIC EQ", lcls:"lg-thin", graph:{w:320, h:120}, kn:"black", ksz:"S", rowMax:10}),
    "C5-CMB":F("cmb", {custom:"c5", hideRe:/^(thr|gain|width|byp)_\d$/}), // ca in WING Edit: doar banda aleasa (BAND SELECT)
    LIMITER:F("lim", {custom:"plim"}),
    "DE-S2":F("des", {custom:"des2"}),
    ENHANCE:F("enh", {logo:"ULTRA ENHANCER", lcls:"lg-wide", kn:"cream", ksz:"S"}),
    EXCITER:F("exc", {custom:"exc"}),
    "P-BASS":F("pb", {logo:"PSYCHO", sub:"BASS", lcls:"lg-wide", kn:"navy", ksz:"L"}),
    SUB:F("pedal", {custom:"sub"}),
    "SUB-M":F("subm", {logo:"SUB Monster", lcls:"lg-script", fadk:["bd1", "bd2", "bd3", "bd4", "bd5"], kn:"grey", flat:true}),
    "V-IMG":F("vimg", {logo:"velvet", sub:"IMAGER", lcls:"lg-thin", kn:"black", ksz:"L"}),
    DOUBLE:F("dbl", {logo:"DOUBLE VOCAL", lcls:"lg-flat", kn:"orange", ksz:"L"}),
    PCORR:F("pfix", {custom:"pcorr"}),
    ROTARY:F("rot", {logo:"Rotary", lcls:"lg-script", kn:"black"}),
    PHASER:F("phs", {logo:"MULTI PHASER", lcls:"lg-wide", kn:"silver", ksz:"S", pdall:"pd-blue"}),
    PANNER:F("trem", {logo:"TREMOLO", sub:"PANNER", lcls:"lg-wide", kn:"black", ksz:"S"}),
    TAPE:F("tape", {logo:"TAPE MACHINE", lcls:"lg-thin", kn:"black", ksz:"L", vu:"cream", vulvl:true}),
    MOOD:F("mood", {logo:"mood", sub:"MULTIMODE FILTER", lcls:"lg-thin", kn:"black", ksz:"S", rowMax:10}),
    BODY:F("pedal", {pd:{"BODYREZ":"pd-black"}, logo:"BODYREZ", sub:"acoustic pickup enhancer", lcls:"lg-ped", kn:"black", ksz:"XL"}),
    RACKAMP:F("ramp", {custom:"ramp"}),
    UKROCK:F("uk", {logo:"Musichall", sub:"UK ROCK GUITAR AMP", lcls:"lg-script", kn:"gold", ksz:"S", pdall:"pd-gold"}),
    ANGEL:F("angel", {logo:"ANGEL", lcls:"lg-angel", kn:"black", ksz:"S"}),
    JAZZC:F("jazz", {logo:"JAZZ CLEAN", lcls:"lg-wide", kn:"silver", ksz:"S"}),
    DELUXE:F("dlx", {logo:"Deluxe", sub:"Amplifier", lcls:"lg-script", kn:"black", ksz:"S", pdall:"pd-brown"}),
    SOUL:F("soul", {logo:"SOUL Analog", lcls:"lg-thin", skn:{LF:"black", LMF:"blue", HMF:"green", HF:"red"}, kn:"grey", ksz:"S"}),
    E88:F("e88", {logo:"Even", sub:"88 FORMANT", lcls:"lg-even", skn:{LF:"blue", LMF:"green", HMF:"blue", HF:"green"}, kn:"grey", ksz:"S"}),
    E84:F("e84", {logo:"Even", sub:"84", lcls:"lg-even", skn:{LF:"red", MID:"blue", HF:"grey", OUTPUT:"red"}, kn:"grey", ksz:"S"}),
    F110:F("f110", {logo:"FORTISSIMO", sub:"110", lcls:"lg-thin", kn:"black", ksz:"S"}),
    PULSAR:F("puls", {logo:"PULSAR EQ", sub:"P1a / M5", lcls:"lg-thin", kn:"black", ksz:"S"}),
    MACH4:F("mach", {logo:"mach", sub:"EQ4", lcls:"lg-mach", knc:{sub:"blue", "40":"green", "160":"yellow", "650":"orange", "2k5":"red", air:"purple"}, kn:"white"}),
    "*EVEN*":F("strip", {logo:"EVEN CHANNEL", lcls:"lg-wide", pdre:[[/^GATE/, "pd-even"], [/^EQ/, "pd-evenq"], [/^COMP/, "pd-evenc"]], kn:"black", ksz:"S", rowMax:16}),
    "*SOUL*":F("strip", {logo:"SOUL CHANNEL", lcls:"lg-wide", pdre:[[/^GATE/, "pd-soulg"], [/^EQ/, "pd-soule"], [/^COMP/, "pd-soulc"]], kn:"black", ksz:"S", rowMax:16}),
    "*VINTAGE*":F("strip", {logo:"VINTAGE CHANNEL", lcls:"lg-wide", pdre:[[/^76/, "pd-76"], [/^EQ/, "pd-p1a"], [/^LEVEL/, "pd-la"]], kn:"black", ksz:"S", rowMax:16}),
    "*BUS*":F("strip", {logo:"BUS CHANNEL", lcls:"lg-wide", pdre:[[/^WARM/, "pd-warm"], [/^EQ/, "pd-e84"], [/^BUS/, "pd-buscomp"]], kn:"black", ksz:"S", rowMax:16}),
    "*MASTER*":F("strip", {logo:"MASTERING", lcls:"lg-wide", pdre:[[/^TAPE/, "pd-tape"], [/^EQ/, "pd-mach"], [/^ENH/, "pd-enh"], [/^LIM/, "pd-lim"]], kn:"black", ksz:"S", rowMax:16})
  };
  const has = (m)=> !!SPEC[m];

  /* ---------- fader vertical (reverb-urile WING, PIA 560, SUB MONSTER) ---------- */
  function vfader(p, v, onSet, lbl){
    const d = el("div", "hvf"); d.dataset.key = p.key;
    d.innerHTML = '<div class="hkl"></div><div class="vt" tabindex="0"><i class="vs"></i><b class="vc"></b></div><div class="hkv"></div>';
    d.querySelector(".hkl").textContent = lbl || p.label;
    const cap = d.querySelector(".vc"), val = d.querySelector(".hkv");
    const show = ()=>{ const u = WP.uOf(p, v); cap.style.bottom = (u * 100).toFixed(2) + "%"; val.textContent = WP.vtxt(p, v); d.title = (lbl || p.label) + ": " + WP.vtxt(p, v); };
    WP.bindValue(d.querySelector(".vt"), p, ()=>v, (nv)=>{ v = nv; show(); onSet(nv); });
    d.setValue = (nv)=>{ v = nv; show(); };
    show(); return d;
  }
  /* ---------- lista (PRESET, FACTOR, PATTERN ... cu multe valori) ---------- */
  function vsel(p, v, onSet, lbl){
    const d = el("div", "hsel"); d.dataset.key = p.key;
    d.appendChild(el("div", "hkl", lbl || p.label));
    const s = el("select");
    for (const x of p.opts){ const o = el("option", "", WP.vtxt(p, x)); o.value = String(x); s.appendChild(o); }
    s.value = String(v);
    s.addEventListener("change", ()=>{ const x = p.opts.find(q=>String(q) === s.value); if (x !== undefined) onSet(x); });
    d.appendChild(s); d.setValue = (nv)=>{ s.value = String(nv); };
    return d;
  }
  /* ---------- afisajul (LCD, cifre rosii / verzi) ---------- */
  function lcd(ps, P, o){
    const d = el("div", "flcd " + (o.st || "amber")), cells = [];
    if (o.title) d.appendChild(el("div", "lt", o.title));
    const g = el("div", "lg"); d.appendChild(g);
    for (const p of ps){ const c = el("div", "lc"); c.innerHTML = "<b></b><span></span>"; c.querySelector("span").textContent = p.label; g.appendChild(c); cells.push([p, c.querySelector("b")]); }
    d.refresh = (Q)=>{ for (const [p, b] of cells) b.textContent = WP.vtxt(p, Q[p.key] ?? p.def); };
    d.refresh(P); return d;
  }

  /* ---------- C5-COMBINATOR, ca in WING Edit ----------
     stanga: ecranul cu cele 5 benzi (<120, 120-500, 500-2k, 2k-7k, >7k), fiecare in culoarea ei, la nivelul
     GAIN + reducerea de acum; banda aleasa e plina. Clic pe o banda o alege (BAND SELECT).
     dreapta: Attack, Release (stins cu Auto), Auto, SBC, SBC (on), Thresh, Gain, Ratio; jos panoul benzii
     alese (Thresh, Gain, Bypass, Width) in culoarea ei, Slope si Mix. */
  const C5_COL = ["#ff5b4d", "#f5a623", "#b65ad8", "#8a7dff", "#17c3c3"], C5_XO = [120, 500, 2000, 7000];
  function c5(model, def, P, setP, reg){
    const all = def.sections.flatMap(s=>s[1]), par = (k)=> all.find(p=>p.key === k);
    const st = {grB:[0, 0, 0, 0, 0], sel:0, cv:null, band:null, selBox:null, rel:null};
    const bandOf = ()=> Math.min(5, Math.max(1, Math.round(+(P.bandsel ?? 3)) || 3));
    const kv = (k, lbl, kn, sz)=> K(k, kn || "silver", sz || "M", lbl, {val:true});
    const draw = ()=>{
      const cv = st.cv; if (!cv || !cv.isConnected) return;
      const {g, W, H} = WM.prepCanvas(cv, 200);
      g.fillStyle = "#0a0a0a"; g.fillRect(0, 0, W, H);
      const L = 34, R = W - 8, T = 8, B = H - 8, fx = (f)=> L + (R - L) * Math.log(f / 20) / Math.log(1000), fy = (db)=> T + (B - T) * (10 - db) / 30;
      g.font = "10px system-ui"; g.textAlign = "right"; g.textBaseline = "middle";
      for (const db of [10, 5, 0, -5, -10, -15, -20]){ const y = Math.round(fy(db)) + 0.5; g.strokeStyle = db === 0 ? "#3a3a3a" : "#222"; g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); g.fillStyle = "#9a9a9a"; g.fillText((db > 0 ? "+" : "") + db, L - 6, y); }
      for (const f of [30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000]){ const x = Math.round(fx(f)) + 0.5; g.strokeStyle = /^(100|1000|10000)$/.test(String(f)) ? "#333" : "#1c1c1c"; g.beginPath(); g.moveTo(x, T); g.lineTo(x, B); g.stroke(); }
      const ord = String(P.slope || "48") === "24" ? 2 : 4, lr = (x)=> -20 * Math.log10(1 + Math.pow(x, 2 * ord));
      const sel = bandOf() - 1, gg = +(P.gain ?? 0);
      for (let b = 0; b < 5; b++){
        const lo = b ? C5_XO[b - 1] : 0, hi = b < 4 ? C5_XO[b] : 0, byp = !!P["byp_" + (b + 1)];
        const lvl = byp ? 0 : gg + (+(P["gain_" + (b + 1)] ?? 0)) + (st.grB[b] || 0);
        const pts = [];
        for (let x = L; x <= R; x += 2){ const f = 20 * Math.pow(1000, (x - L) / (R - L)); let d = lvl; if (lo) d += lr(lo / f); if (hi) d += lr(f / hi); pts.push([x, fy(Math.max(-40, d))]); }
        if (b === sel){ g.fillStyle = C5_COL[b] + "55"; g.beginPath(); g.moveTo(L, B); for (const [x, y] of pts) g.lineTo(x, Math.min(y, B)); g.lineTo(R, B); g.closePath(); g.fill(); }
        g.strokeStyle = C5_COL[b]; g.lineWidth = b === sel ? 2.2 : 1.6; g.setLineDash(byp ? [4, 3] : []);
        g.beginPath(); pts.forEach(([x, y], i)=> i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.setLineDash([]);
      }
      g.lineWidth = 1;
    };
    const paintBand = ()=>{
      const b = bandOf(); st.sel = b;
      if (st.selBox) st.selBox.querySelectorAll("button").forEach((x, i)=>x.classList.toggle("on", i + 1 === b));
      const box = st.band; if (!box) return;
      box.innerHTML = ""; box.style.setProperty("--bc", C5_COL[b - 1]);
      const add = (k, mk)=>{ const p = par(k + "_" + b); if (!p) return; const c = mk(p); reg(p.key, c); box.appendChild(c); };
      const knob = (lbl)=> (p)=>{ const c = WF.hk(p, P[p.key] ?? p.def, (v)=>setP(p.key, v, c), {kn:"silver", sz:"L", lbl, val:true}); return c; };
      const tog = (lbl)=> (p)=>{ const c = WF.sw(p, !!(P[p.key] ?? p.def), (v)=>setP(p.key, v, c), {lbl, top:"", bot:"", topV:true, botV:false}); return c; };
      add("thr", knob("Thresh")); add("gain", knob("Gain")); add("byp", tog("Bypass")); add("width", knob("Width"));
    };
    const scr = {fn:()=>{ const w = el("div", "c5scr"), cv = el("canvas"); w.appendChild(cv); st.cv = cv;
      cv.addEventListener("click", (e)=>{ const r = cv.getBoundingClientRect(), L = 34 * r.width / cv.clientWidth, f = 20 * Math.pow(1000, (e.clientX - r.left - L) / (r.width - L - 8 * r.width / cv.clientWidth));
        const b = 1 + C5_XO.filter(x=>f > x).length; setP("bandsel", b, null); });
      cv.title = "clic pe o bandă: BAND SELECT"; return w; }};
    const selB = {fn:()=>{ const d = el("div", "c5sel"); d.dataset.key = "bandsel"; st.selBox = d;
      for (let b = 1; b <= 5; b++){ const x = el("button", "", String(b)); x.style.setProperty("--bc", C5_COL[b - 1]); x.title = "BAND " + b + " " + ["<120 Hz", "120–500 Hz", "500 Hz–2 kHz", "2–7 kHz", ">7 kHz"][b - 1];
        x.addEventListener("click", ()=>setP("bandsel", b, null)); d.appendChild(x); }
      d.setValue = ()=>paintBand(); return d; }};
    const band = {fn:()=>{ const d = el("div", "fpanel c5band"); st.band = d; return d; }};
    const relK = {fn:()=>{ const p = par("rel"); const c = WF.hk(p, P.rel ?? p.def, (v)=>setP("rel", v, c), {kn:"silver", sz:"M", lbl:"Release", val:true}); reg("rel", c); st.rel = c; return c; }};
    const tog = (k, lbl, topV, botV)=>({sw:k, lbl, top:topV === undefined ? "" : String(topV), bot:botV === undefined ? "" : String(botV), topV:topV === undefined ? true : topV, botV:botV === undefined ? false : botV});
    const wspec = {skin:"fx sk-fxcmb sk-fxc5", rows:[
      [{fn:()=>{ const l = el("div", "flogo c5logo"); l.appendChild(el("b", "", "C5-COMBINATOR")); return l; }}],
      [scr, {panel:"", cls:"c5main", items:[
        [kv("att", "Attack"), relK, tog("arel", "Auto"), kv("sbc", "SBC"), tog("sbcon", "SBC"), kv("thr", "Thresh"), kv("gain", "Gain"), kv("ratio", "Ratio")],
        [[selB, band], tog("slope", "Slope", "48", "24"), kv("mix", "Mix")]]}]]};
    const face = WF.build("fx", {id:model, name:def.name, params:all}, Object.assign({on:true}, P), setP, reg, wspec);
    const refresh = (Q)=>{ P = Q || P; if (bandOf() !== st.sel) paintBand(); if (st.rel) st.rel.classList.toggle("dim", !!P.arel); draw(); };
    paintBand(); requestAnimationFrame(()=>refresh(P));
    if (window.ResizeObserver && st.cv){ const ro = new ResizeObserver(()=>{ if (!st.cv.isConnected){ ro.disconnect(); return; } draw(); }); ro.observe(st.cv); }
    return {el:face.el, fit:()=>face.fit(), refresh, slot:()=>null,
      meter(m){ const g = (m && m.grB) || null; st.grB = g ? [0, 1, 2, 3, 4].map(i=>+g[i] || 0) : [0, 0, 0, 0, 0]; draw(); }};
  }
  /* ---------- fetele desenate pe coordonatele din WING Edit (1096 x 336) ----------
     V-REV, ST-DL, SPKMAN, PCORR, GEQ, RACKAMP, SUB, EXCITER: fiecare comanda sta unde o are WING Edit;
     fata se mareste / micsoreaza intreaga (fit), ca acolo. Fiecare buton e legat de parametrul lui. */
  const quant = (p, x)=>{
    if (p.t === "log") return WM.snap(p, x);
    if (p.t === "lin" && p.n > 1){ const st = (p.b - p.a) / (p.n - 1); return +(p.a + Math.round((x - p.a) / st) * st).toPrecision(7); }
    return x;
  };
  function abFace(model, def, P, setP, reg, skin, W, H, make){
    const all = def.sections.flatMap(s=>s[1]), par = (k)=> all.find(p=>p.key === k);
    const box = el("div", "fxab"); box.style.width = W + "px"; box.style.height = H + "px";
    const refs = [], mets = [], slots = {};
    const put = (n, x, y, o)=>{ n.classList.add("ab"); if (o && o.w) n.style.width = o.w + "px"; if (o && o.h) n.style.height = o.h + "px"; n.style.left = x + "px"; n.style.top = y + "px"; box.appendChild(n); return n; };
    const C = {
      P, par, box, put, refs, mets, slots,
      tx:(s, x, y, cls)=> put(el("div", "abt " + (cls || ""), s), x, y),
      deco:(cls, x, y, w, h, html)=>{ const d = el("div", "abd " + cls); if (html) d.innerHTML = html; d.style.width = w + "px"; d.style.height = h + "px"; d.style.left = x + "px"; d.style.top = y + "px"; box.appendChild(d); return d; },
      knob:(k, x, y, D, kn, o)=>{
        const p = par(k); if (!p) return el("span");
        const c = WF.hk(p, P[k] ?? p.def, (v)=>setP(k, v, c), Object.assign({kn:kn || "black", sz:"M", lbl:""}, o || {}));
        c.style.setProperty("--ks", D + "px"); reg(k, c); return put(c, x, y);
      },
      val:(k, x, y, cls)=>{ const p = par(k), t = C.tx("", x, y, "abv " + (cls || "")); const f = (Q)=>{ t.textContent = WP.vtxt(p, Q[k] ?? p.def); }; f(P); refs.push(f); return t; },
      // butoane pentru un enum / bool; sel = butonul aprins
      bset:(k, items, cls)=>{ // items: [[valoare, text, x, y, w, h]]
        const p = par(k), d = {}; let v = P[k] ?? p.def;
        const bs = items.map(([ov, t, x, y, w, h])=>{ const b = el("button", "abb " + (cls || ""), t); b.dataset.key = k; b.title = p.label + ": " + t;
          b.addEventListener("click", ()=>{ v = ov; show(); setP(k, ov, d); }); put(b, x, y, {w, h}); return [ov, b]; });
        const show = ()=> bs.forEach(([ov, b])=>b.classList.toggle("on", String(ov) === String(v)));
        d.setValue = (nv)=>{ v = nv; show(); }; show(); reg(k, d); return bs.map(x=>x[1]);
      },
      tog:(k, t, x, y, w, h, cls)=>{ const p = par(k), b = el("button", "abb " + (cls || ""), t); b.dataset.key = k; let v = !!(P[k] ?? p.def);
        const show = ()=>{ b.classList.toggle("on", v); b.title = p.label + ": " + (v ? "ON" : "OFF"); };
        b.addEventListener("click", ()=>{ v = !v; show(); setP(k, v, b); }); b.setValue = (nv)=>{ v = !!nv; show(); }; show(); reg(k, b); return put(b, x, y, {w, h}); },
      // lista: in casuta codul scurt (FLAT, BW6 ...), in lista numele lungi din WING Edit
      sel:(k, x, y, w, h, names, cls)=>{ const p = par(k), d = el("div", "absel " + (cls || "")); d.dataset.key = k; d.innerHTML = "<b></b><i></i>";
        const s = el("select"); for (const o of p.opts){ const op = el("option", "", (names && names[o]) || String(o)); op.value = String(o); s.appendChild(op); } d.appendChild(s);
        let v = P[k] ?? p.def; const show = ()=>{ d.querySelector("b").textContent = (names && names["_" + v]) || String(v); s.value = String(v); d.title = p.label + ": " + ((names && names[v]) || v); };
        s.addEventListener("change", ()=>{ const x = p.opts.find(o=>String(o) === s.value); if (x === undefined) return; v = x; show(); setP(k, x, d); });
        d.setValue = (nv)=>{ v = nv; show(); }; show(); reg(k, d); return put(d, x, y, {w, h}); }
    };
    make(C);
    const face = WF.build("fx", {id:model, name:def.name, params:all}, Object.assign({on:true}, P), setP, reg, {skin:"fx sk-fxab " + skin, rows:[[{fn:()=>box}]]});
    return {el:face.el, fit:()=>face.fit(), refresh(Q){ P = Q || P; for (const f of refs) f(P); },
      slot:(k)=> slots[k] || null, meter(m){ for (const f of mets) f(m || {}); }};
  }

  /* VINTAGE REVERB: patru manete; LED-urile rosii arata valoarea manetei (DECAY, LO / HI MULTI, MODULATE),
     cele verzi pe a doua (PREDELAY, LO / HI CUT); clic pe un LED o alege, rotita o muta */
  function vrev(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxvrv", 1096, 336, (C)=>{
      C.deco("vrside", 0, 0, 150, 336, "<i></i>"); C.deco("vrbody", 150, 0, 946, 336);
      C.tx("VINTAGE REVERB", 570, 40, "vrtitle"); C.deco("vrled", 1005, 39, 26, 26);
      const near = (p, vals, v)=>{ let bi = 0, bd = 1e9; vals.forEach((x, i)=>{ const d = Math.abs(WP.uOf(p, x) - WP.uOf(p, v)); if (d < bd){ bd = d; bi = i; } }); return bi; };
      const ladder = (k, vals, lbls, x, y0, y1, side, col, name, nx)=>{
        const p = C.par(k), d = el("div", "vlad " + side + " " + col); d.dataset.key = k;
        d.style.height = (y1 - y0) + "px";
        const its = vals.map((xv, i)=>{ const r = el("div", "vl"); r.innerHTML = "<span></span><i></i>"; r.querySelector("span").textContent = lbls[i];
          r.title = p.label + ": " + WP.vtxt(p, xv); r.addEventListener("click", ()=>{ const q = quant(p, xv); v = q; show(); setP(k, q, d); }); d.appendChild(r); return r; });
        let v = C.P[k] ?? p.def;
        const show = ()=>{ const j = near(p, vals, v); its.forEach((r, i)=>r.classList.toggle("on", i === j)); d.title = p.label + ": " + WP.vtxt(p, v); };
        d.addEventListener("wheel", (e)=>{ e.preventDefault(); const j = near(p, vals, v), nj = Math.min(vals.length - 1, Math.max(0, j + (e.deltaY < 0 ? -1 : 1))); if (nj === j) return; v = quant(p, vals[nj]); show(); setP(k, v, d); }, {passive:false});
        d.setValue = (nv)=>{ v = nv; show(); }; show(); reg(k, d);
        C.put(d, side === "l" ? x + 6 : x - 6, (y0 + y1) / 2); // x = mijlocul LED-urilor
        if (name){ C.tx(name, nx ?? x, 312, "vrname"); if (vals.length < 8) C.deco("vrline " + side, x - 0.5, y1 + 4, 1, 292 - y1); }
        return d;
      };
      const lever = (k, vals, x, y0, y1, cap)=>{ // maneta: pozitia urmeaza LED-urile (pe bucati), valoarea se pune pe grila WING
        const p = C.par(k), asc = vals.slice().reverse(), n = asc.length, lg = p.t === "log", f = (x)=> lg ? Math.log(x) : x;
        const posOf = (v)=>{ const yv = f(v); if (yv <= f(asc[0])) return 0; if (yv >= f(asc[n - 1])) return 1;
          for (let i = 0; i < n - 1; i++){ const a = f(asc[i]), b = f(asc[i + 1]); if (yv <= b) return (i + (yv - a) / (b - a)) / (n - 1); } return 1; };
        const valOf = (u)=>{ const t = Math.min(Math.max(u, 0), 1) * (n - 1), i = Math.min(n - 2, Math.floor(t)), a = f(asc[i]), b = f(asc[i + 1]), yv = a + (b - a) * (t - i); return quant(p, lg ? Math.exp(yv) : yv); };
        const P2 = {key:k, label:p.label, t:"lin", a:0, b:1, n:401, unit:"", def:posOf(p.def)};
        const d = el("div", "vlev " + cap); d.dataset.key = k; d.innerHTML = '<div class="vt" tabindex="0"><i class="vs"></i><b class="vc"></b></div>';
        d.style.height = (y1 - y0) + "px";
        let v = C.P[k] ?? p.def; const capE = d.querySelector(".vc");
        const show = ()=>{ capE.style.bottom = (posOf(v) * 100).toFixed(2) + "%"; d.title = p.label + ": " + WP.vtxt(p, v); };
        const vt = d.querySelector(".vt");
        WP.bindValue(vt, P2, ()=>posOf(v), (u)=>{ const nv = valOf(u); if (nv === v) return; v = nv; show(); setP(k, nv, d); WP.bubble(vt, p.label + "  " + WP.vtxt(p, v)); }, {onDrag:(x)=>{ if (!x) WP.bubble(null); }});
        d.setValue = (nv)=>{ v = nv; show(); }; show(); reg(k, d); C.put(d, x, (y0 + y1) / 2); return d;
      };
      const DCY = [4.5, 4.0, 3.6, 3.3, 3.0, 2.8, 2.5, 2.2, 2.0, 1.8, 1.5, 1.2, 1.0, 0.8, 0.6, 0.4], PDL = [120, 110, 100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 0];
      ladder("dcy", DCY, DCY.map(x=>x.toFixed(1)), 240, 40, 296, "l", "red", "Decay", 230);
      lever("dcy", DCY, 280, 34, 300, "red");
      ladder("pdel", PDL, PDL.map(String), 320, 64, 272, "r", "grn", "Predelay", 322);
      const LM = [2, 1.5, 1, 0.5], LC = [200, 100, 50, 20];
      ladder("lmult", LM, ["X2.0", "X1.5", "X1.0", "X0.5"], 432, 128, 256, "l", "red", "Lo Multi", 432);
      lever("lmult", LM, 470, 80, 300, "red");
      ladder("lc", LC, ["200 Hz", "100 Hz", "50 Hz", "20 Hz"], 511, 128, 256, "r", "grn", "Lo Cut", 513);
      const HM = [C.par("hmult").b, 0.5, 0.33, 0.25], HC = [20000, 15000, 10000, 5000];
      ladder("hmult", HM, ["max", "X0.5", "X0.33", "X0.25"], 623, 128, 256, "l", "red", "Hi Multi", 624);
      lever("hmult", HM, 662, 80, 300, "red");
      ladder("hc", HC, ["20 kHz", "15 kHz", "10 kHz", "5 kHz"], 705, 128, 256, "r", "grn", "Hi Cut", 706);
      const MD = [100, 70, 50, 25];
      ladder("mod", MD, MD.map(x=>x + " %"), 816, 128, 256, "l", "red", "Modulate", 816);
      lever("mod", MD, 855, 80, 300, "silver");
      C.bset("out", [["FRONT", "FRONT", 953, 128, 64, 64], ["REAR", "BACK", 1019, 128, 64, 64]], "vrsq");
      C.tx("Output", 985, 185, "vrname");
      C.bset("trans", [[false, "OFF", 953, 258, 64, 64], [true, "ON", 1019, 258, 64, 64]], "vrsq");
      C.tx("Transformer", 985, 312, "vrname");
    });
  }

  /* WING DELAY (ST-DL): TIME si FEEDBACK mari, STEREO / CROSS / MONO cu schema lor, VU-ul de iesire */
  const DL_SVG = (m)=>{
    const ar = (x1, y1, x2, y2)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="url(#dla)"/>`, ln = (pts)=>`<polyline points="${pts}" fill="none"/>`;
    const bx = (x, y, t)=>`<rect x="${x}" y="${y}" width="24" height="18"/><text x="${x + 12}" y="${y + 13}">${t}</text>`;
    const fl = (x, y, hp)=>`<rect x="${x}" y="${y}" width="20" height="14"/><path d="${hp ? `M${x + 3} ${y + 11}Q${x + 8} ${y + 2} ${x + 17} ${y + 4}` : `M${x + 3} ${y + 4}Q${x + 12} ${y + 2} ${x + 17} ${y + 11}`}" fill="none"/>`;
    const fd = (x, y)=>`<line x1="${x - 6}" y1="${y + 6}" x2="${x + 6}" y2="${y - 6}" marker-end="url(#dla)"/>`;
    let s = `<svg viewBox="0 0 210 120"><defs><marker id="dla" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L6 3L0 6z" fill="#fff"/></marker></defs><g>`;
    if (m === "M"){
      s += `<text x="8" y="34" class="io">L</text><text x="8" y="94" class="io">R</text>` + ln("16,30 30,30 30,56") + ln("16,90 30,90 30,64") + `<circle cx="30" cy="60" r="4"/>` + ar(34, 60, 76, 60) + bx(76, 51, "M") + ln("100,60 120,60")
        + `<circle cx="120" cy="60" r="2.5" class="dot"/>` + ar(120, 60, 120, 30) + ar(120, 30, 188, 30) + ar(120, 60, 120, 90) + ar(120, 90, 188, 90)
        + `<text x="198" y="34" class="io">L</text><text x="198" y="94" class="io">R</text>`
        + ln("120,60 150,60 150,108 58,108") + fl(58, 101, 0) + fl(36, 101, 1) + ln("36,108 22,108 22,64") + ar(22, 64, 26, 62) + fd(150, 84) + `<text x="160" y="80" class="fdt">Feed</text>`;
    } else {
      const X = m === "X";
      s += `<text x="8" y="26" class="io">L</text><text x="8" y="104" class="io">R</text>`
        + `<circle cx="32" cy="22" r="4"/><circle cx="32" cy="100" r="4"/>` + ln("16,22 28,22") + ln("16,100 28,100")
        + ar(36, 22, 98, 22) + bx(98, 13, "L") + ar(122, 22, 192, 22) + `<circle cx="140" cy="22" r="2.5" class="dot"/>`
        + ar(36, 100, 98, 100) + bx(98, 91, "R") + ar(122, 100, 192, 100) + `<circle cx="140" cy="100" r="2.5" class="dot"/>`
        + `<text x="198" y="26" class="io">L</text><text x="198" y="104" class="io">R</text>`;
      if (!X) s += ln("140,22 140,44 82,44") + fl(62, 37, 0) + fl(40, 37, 1) + ln("40,44 32,44") + ar(32, 44, 32, 27)
        + ln("140,100 140,78 82,78") + fl(62, 71, 0) + fl(40, 71, 1) + ln("40,78 32,78") + ar(32, 78, 32, 95) + fd(150, 61) + `<text x="158" y="65" class="fdt">Feed</text>`;
      else s += ln("140,22 140,40 82,40") + fl(62, 33, 0) + fl(40, 33, 1) + ln("40,40 32,40") + ln("32,40 22,82") + ar(22, 82, 29, 96)
        + ln("140,100 140,82 82,82") + fl(62, 75, 0) + fl(40, 75, 1) + ln("40,82 32,82") + ln("32,82 22,40") + ar(22, 40, 29, 26) + fd(150, 61) + `<text x="158" y="65" class="fdt">Feed</text>`;
    }
    return s + "</g></svg>";
  };
  function stdl(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxdl", 1096, 336, (C)=>{
      C.tx("Wing", 98, 70, "dlw"); C.tx("Delay", 96, 106, "dld");
      const sc = (x, y, l, m, r, w)=>{ C.tx(l, x - w, y, "dlsc"); if (m) C.tx(m, x, y + 8, "dlsc"); C.tx(r, x + w, y, "dlsc"); };
      C.tx("TIME", 260, 30, "dll"); C.knob("time", 262, 118, 150, "black", {cls:"big"}); sc(262, 198, "1", "MS", "3000", 50);
      C.bset("mode", [["ST", "STEREO", 452, 75, 64, 48], ["X", "CROSS", 521, 75, 64, 48], ["M", "MONO", 590, 75, 64, 48]], "dlmode");
      const lc = C.deco("dllcd", 412, 122, 218, 146, '<div class="t"></div><div class="g"></div>');
      const fm = (Q)=>{ const m = String(Q.mode ?? "ST"); if (lc.dataset.m === m) return; lc.dataset.m = m;
        lc.querySelector(".t").textContent = (m === "X" ? "Cross" : m === "M" ? "Mono" : "Stereo") + " Feed Mode"; lc.querySelector(".g").innerHTML = DL_SVG(m); };
      fm(C.P); C.refs.push(fm);
      C.tx("FEEDBACK", 770, 30, "dll"); C.knob("feed", 760, 108, 140, "black", {cls:"big"}); sc(764, 198, "0", "%", "100", 38);
      const led = C.deco("dlled", 904, 34, 24, 24);
      const vu = C.deco("dlvu", 897, 75, 40, 224, '<div class="s"></div><b class="m"></b>');
      const sv = vu.querySelector(".s"); for (const [t, y] of [["0", 22], ["3", 49], ["6", 73], ["12", 109], ["24", 149], ["36", 169], ["48", 185]]){ const e = el("span", "", t); e.style.top = y + "px"; sv.appendChild(e); }
      const YS = [[0, 22], [-3, 49], [-6, 73], [-12, 109], [-24, 149], [-36, 169], [-48, 185]];
      const yOf = (db)=>{ if (!(db > -48)) return 200; if (db >= 0) return 22; for (let i = 0; i < YS.length - 1; i++){ const [a, ya] = YS[i], [b, yb] = YS[i + 1]; if (db >= b) return ya + (yb - ya) * (a - db) / (a - b); } return 200; };
      const mk = vu.querySelector(".m");
      C.mets.push((m)=>{ const db = m.out ?? -120; mk.style.top = yOf(db).toFixed(1) + "px"; led.classList.toggle("on", db > -3); });
      C.tx("HIGH CUT", 1006, 48, "dll"); C.knob("hc", 1009, 105, 84, "black"); sc(1009, 156, "200", "HZ", "20K", 27);
      C.tx("LOW CUT", 1006, 205, "dll"); C.knob("lc", 1009, 255, 84, "black"); sc(1009, 306, "20", "HZ", "400", 23);
      const fa = C.par("fact"), pa = C.par("pat");
      C.tx("FACTOR", 95, 222, "dls"); C.knob("fact", 95, 264, 72, "black"); sc(95, 312, fa.opts[0], "", fa.opts[fa.opts.length - 1], 24);
      C.tx("PATTERN", 222, 222, "dls"); C.knob("pat", 222, 264, 72, "black"); sc(222, 312, pa.opts[0], "", pa.opts[pa.opts.length - 1], 28);
      C.tx("OFFSET", 352, 222, "dls"); C.knob("offs", 350, 264, 72, "black"); sc(350, 312, "-50", "MS", "50", 28);
      C.tx("FB LOCUT", 692, 222, "dls"); C.knob("flc", 692, 264, 72, "black"); sc(692, 312, "20", "HZ", "400", 26);
      C.tx("FB HICUT", 820, 222, "dls"); C.knob("fhc", 820, 264, 72, "black"); sc(820, 312, "200", "HZ", "20K", 26);
    });
  }

  /* SPEAKER MANAGER: FILTER / DYN EQ / LIMITER in stanga (tab-uri), graficul in dreapta */
  const SPK_NAMES = {FLAT:"FLAT", BW6:"BUTTERWORTH 6 dB/Oct", BW12:"BUTTERWORTH 12 dB/Oct", BS12:"BESSEL 12 dB/Oct", LR12:"LINKWITZ-RILEY 12 dB/Oct",
    BW18:"BUTTERWORTH 18 dB/Oct", BW24:"BUTTERWORTH 24 dB/Oct", BS24:"BESSEL 24 dB/Oct", LR24:"LINKWITZ-RILEY 24 dB/Oct", BW48:"BUTTERWORTH 48 dB/Oct", LR48:"LINKWITZ-RILEY 48 dB/Oct"};
  const DEQ_NAMES = {OFF:"OFF", BP:"BP", LP6:"6dB LP", LP12:"12dB LP", HP6:"6dB HP", HP12:"12dB HP"};
  let spkTab = "FILTER";
  function spk(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxspk", 1096, 336, (C)=>{
      C.deco("spline", 15, 26, 170, 1); C.deco("spline", 450, 26, 415, 1);
      C.tx("Speaker Manager", 962, 24, "sptitle");
      C.deco("sppanel", 40, 50, 552, 240);
      const gr = C.deco("fxgr spgr", 640, 52, 414, 230);
      const pages = {};
      const tabs = ["FILTER", "DYN EQ", "LIMITER"].map((t, i)=>{ const b = el("button", "abb sptab", t); b.addEventListener("click", ()=>{ spkTab = t; show(); }); C.put(b, 228 + i * 88, 26, {w:80, h:26}); return [t, b]; });
      const pg = (t, fn)=>{ const g = []; const n0 = C.box.childElementCount; fn(); for (let i = n0; i < C.box.childElementCount; i++) g.push(C.box.children[i]); pages[t] = g; };
      const lk = (k, lbl, x, y)=>{ C.tx(lbl, x, y - 47, "spl"); C.knob(k, x, y, 70, "silver"); C.val(k, x, y + 44, "spv"); };
      pg("FILTER", ()=>{
        lk("hpf", "High Pass", 96, 114); lk("tiltg", "Tilt EQ", 205, 114); lk("lpf", "Low Pass", 312, 114); lk("phase", "Phase", 420, 114); lk("dist", "Precision Delay", 529, 114);
        C.tx("Filter Type", 97, 200, "spl"); C.sel("hptype", 97, 229, 76, 34, SPK_NAMES, "spsel");
        lk("tiltf", "Tilt Freq", 205, 226);
        C.tx("Filter Type", 312, 200, "spl"); C.sel("lptype", 312, 229, 76, 34, SPK_NAMES, "spsel");
        C.tx("Polarity", 420, 200, "spl"); C.tog("invert", "Invert", 420, 229, 48, 30, "spinv");
        lk("pos", "Position", 529, 226);
      });
      pg("DYN EQ", ()=>{
        C.tx("Dyn EQ", 96, 67, "spl"); C.tog("dyneq", "On", 96, 114, 48, 30, "spinv");
        lk("deqthr", "Threshold", 205, 114); lk("deqratio", "Ratio", 312, 114); lk("deqatt", "Attack", 420, 114); lk("deqrel", "Release", 529, 114);
        C.tx("Filter Type", 97, 200, "spl"); C.sel("deqfilt", 97, 229, 76, 34, DEQ_NAMES, "spsel");
        lk("deqf", "Frequency", 205, 226); lk("deqg", "Gain", 312, 226); lk("deqq", "Q", 420, 226);
        C.tx("Mode", 529, 200, "spl"); C.bset("deqmode", [["low", "low", 507, 229, 42, 26], ["high", "high", 551, 229, 42, 26]], "spmode");
      });
      pg("LIMITER", ()=>{
        C.tx("Limiter", 96, 67, "spl"); C.tog("lim", "On", 96, 114, 48, 30, "spinv");
        lk("limthr", "Threshold", 205, 114); lk("limrel", "Release", 312, 114);
        C.tx("RMS", 420, 67, "spl"); C.tog("limrms", "RMS", 420, 114, 48, 30, "spinv");
      });
      const show = ()=>{ for (const [t, b] of tabs) b.classList.toggle("on", t === spkTab); for (const t in pages) for (const n of pages[t]) n.classList.toggle("off", t !== spkTab); };
      show(); void gr;
    });
  }

  /* PITCH FIX: SPEED, AMOUNT, A4 PITCH cu inelul albastru, clapele (notele permise) jos */
  function pcorr(model, def, P, setP, reg){
    const hidden = el("div"); // randul de note din rack nu mai trebuie: notele sunt clapele de pe fata
    const api = abFace(model, def, P, setP, reg, "sk-fxpf", 1096, 336, (C)=>{
      C.deco("pfmid", 275, 0, 546, 262); C.tx("PITCH FIX", 360, 38, "pft");
      const ring = (k, lbl, x)=>{
        const p = C.par(k), d = el("div", "pfk"); d.dataset.key = k; d.tabIndex = 0;
        let tk = ""; for (let i = 0; i < 7; i++){ const a = (-135 + 45 * i) * Math.PI / 180; tk += `<line x1="${100 + 82 * Math.sin(a)}" y1="${100 - 82 * Math.cos(a)}" x2="${100 + 96 * Math.sin(a)}" y2="${100 - 96 * Math.cos(a)}"/>`; }
        d.innerHTML = `<svg viewBox="0 0 200 200"><g class="tk">${tk}</g><circle cx="100" cy="100" r="76" class="o"/><path class="tr" d="${WM.arcPath(100, 100, 64, -0.75 * Math.PI, 0.75 * Math.PI)}"/><path class="va"/><circle cx="100" cy="100" r="52" class="kb"/><g class="rot"><path d="M100 60 L108 74 L92 74z" class="pt"/></g></svg>`;
        let v = C.P[k] ?? p.def;
        const show = ()=>{ const u = WP.uOf(p, v), a1 = -0.75 * Math.PI + 1.5 * Math.PI * Math.max(u, 0.002);
          d.querySelector(".va").setAttribute("d", WM.arcPath(100, 100, 64, -0.75 * Math.PI, a1));
          d.querySelector(".rot").setAttribute("transform", `rotate(${(-135 + 270 * u).toFixed(1)} 100 100)`); d.title = p.label + ": " + WP.vtxt(p, v); };
        let drag = false, hov = false;
        WP.bindValue(d, p, ()=>v, (nv)=>{ v = nv; show(); setP(k, nv, d); if (drag || hov) WP.bubble(d, p.label + "  " + WP.vtxt(p, v)); }, {onDrag:(x)=>{ drag = x; if (!x && !hov) WP.bubble(null); }});
        d.addEventListener("pointerenter", ()=>{ hov = true; WP.bubble(d, p.label + "  " + WP.vtxt(p, v)); });
        d.addEventListener("pointerleave", ()=>{ hov = false; if (!drag) WP.bubble(null); });
        d.setValue = (nv)=>{ v = nv; show(); }; show(); reg(k, d); C.put(d, x, 125, {w:190, h:190});
        const pill = C.deco("pfpill", x - 83, 215, 166, 32, "<span></span><b></b>"); pill.querySelector("span").textContent = lbl;
        const f = (Q)=>{ pill.querySelector("b").textContent = (k === "a4" ? (+(Q[k] ?? p.def)).toFixed(1) : String(Math.round(+(Q[k] ?? p.def)))); }; f(C.P); C.refs.push(f);
      };
      ring("spd", "SPEED", 183); ring("amnt", "AMOUNT", 546); ring("a4", "A4 PITCH", 906);
      const kb = C.deco("fxslot notes pfkeys", 0, 268, 1096, 68);
      const N = [["c", "C"], ["db", "C# Db"], ["d", "D"], ["eb", "D# Eb"], ["e", "E"], ["f", "F"], ["gb", "F# Gb"], ["g", "G"], ["ab", "G# Ab"], ["a", "A"], ["bb", "A# Bb"], ["b", "B"]];
      N.forEach(([n, t], i)=>{ const k = "sw_" + n, p = C.par(k); if (!p) return;
        const b = el("button", "pfkey " + (t.includes("#") ? "pfb" : "pfw"), t); b.dataset.key = k; b.style.left = (4 + i * 91.8) + "px";
        let v = !!(C.P[k] ?? p.def); const show = ()=>{ b.classList.toggle("on", v); b.title = t + ": " + (v ? "ON" : "OFF"); };
        b.addEventListener("click", ()=>{ v = !v; show(); setP(k, v, b); }); b.setValue = (nv)=>{ v = !!nv; show(); }; show(); reg(k, b); kb.appendChild(b); });
    });
    const sl = api.slot; api.slot = (k)=> k === "notes" ? hidden : sl(k);
    return api;
  }

  /* GEQ: cele 31 de fadere pe panoul albastru, TRUE CURVE sus in dreapta (GEQ TYPE: STD / TRU) */
  function geq(model, def, P, setP, reg){
    const api = abFace(model, def, P, setP, reg, "sk-fxgeqw", 1096, 336, (C)=>{
      C.deco("gqplate", 468, 0, 160, 40, "<b>GEQ</b>");
      C.tx("TRUE CURVE", 1000, 20, "gql"); C.tx("OFF", 963, 52, "gqs"); C.tx("ON", 1037, 52, "gqs");
      const p = C.par("type"), sw = el("div", "gqsw"); sw.dataset.key = "type"; sw.innerHTML = "<b></b>";
      let v = C.P.type ?? p.def; const show = ()=>{ sw.classList.toggle("on", String(v) === "TRU"); sw.title = "TRUE CURVE: " + (String(v) === "TRU" ? "ON" : "OFF"); };
      sw.addEventListener("click", ()=>{ v = String(v) === "TRU" ? "STD" : "TRU"; show(); setP("type", v, sw); }); sw.setValue = (nv)=>{ v = nv; show(); }; show(); reg("type", sw);
      C.put(sw, 1000, 44, {w:48, h:22});
      for (const [t, y] of [["+15", 76], ["0", 168], ["-15", 260]]){ C.tx(t, 26, y, "gqs"); C.deco("gqgrid", 50, y, 1000, 1); }
      const s = C.deco("fxslot geq", 52, 58, 994, 252); C.slots.geq = s;
      const lab = ()=>{ for (const e of s.querySelectorAll(".wgeqb small")) if (e.textContent === "31") e.textContent = "31.5"; };
      const mo = new MutationObserver(lab); mo.observe(s, {childList:true});
    });
    return api;
  }

  /* WING AMP (RACKAMP): amplificatorul, comutatoarele BYPASS / CABINET SIMULATION, pedala Colour (HI / LO EQ) */
  function ramp(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxamp", 1096, 336, (C)=>{
      C.deco("ampbody", 88, -8, 600, 352); C.deco("ampbox", 133, 42, 122, 108); C.deco("ampbox", 262, 42, 392, 108);
      C.tx("OUT", 100, 70, "ampv");
      const sc = (x, y, l, m, r, w)=>{ C.tx(l, x - w, y, "amps"); C.tx(m, x, y + 6, "amps"); C.tx(r, x + w, y, "amps"); };
      C.knob("out", 181, 75, 58, "black"); sc(181, 104, "0", "dB", "10", 18); C.tx("OUT GAIN", 191, 136, "ampl");
      C.knob("drive", 291, 75, 58, "black"); sc(291, 104, "min", "%", "max", 20); C.tx("DRIVE", 291, 136, "ampl");
      C.knob("pre", 376, 75, 58, "black"); sc(376, 104, "0", "dB", "10", 18); C.tx("PRE AMP", 376, 136, "ampl");
      for (const [k, t, x] of [["buzz", "BUZZ", 457], ["punch", "PUNCH", 537], ["crunch", "CRUNCH", 617]]){ C.tx(t, x, 62, "ampl"); C.knob(k, x, 100, 58, "black"); sc(x, 129, "min", "%", "max", 20); }
      C.deco("ampled on", 435, 176, 16, 16); const cl = C.deco("ampled", 600, 176, 16, 16);
      C.tx("BYPASS", 442, 235, "ampl"); C.deco("ampfs", 422, 250, 40, 40).title = "BYPASS: pe WING, FX-ul se oprește din INSERT (ON)";
      C.tx("CABINET SIMULATION", 605, 235, "ampl");
      const cab = C.par("cab"), fs = el("div", "ampfs act"); fs.dataset.key = "cab"; let v = !!(C.P.cab ?? cab.def);
      const show = ()=>{ cl.classList.toggle("on", v); fs.title = "CABINET SIMULATION: " + (v ? "ON" : "OFF"); };
      fs.addEventListener("click", ()=>{ v = !v; show(); setP("cab", v, fs); }); fs.setValue = (nv)=>{ v = !!nv; show(); }; show(); reg("cab", fs); C.put(fs, 605, 270, {w:40, h:40});
      C.deco("amplogo", 120, 260, 172, 30, "<b>WING AMP</b>");
      C.deco("ampcab", 678, 128, 30, 18); C.deco("ampcab", 842, 128, 22, 18); C.deco("ampwire", 690, 136, 166, 64);
      C.deco("amppedal", 852, -10, 140, 356); C.tx("OUT", 842, 140, "ampv ped"); C.tx("IN", 1002, 170, "ampv ped");
      C.knob("heq", 912, 62, 64, "black"); C.tx("HI EQ", 912, 105, "amppl"); C.knob("leq", 912, 170, 64, "black"); C.tx("LO EQ", 912, 213, "amppl");
      C.tx("Colour", 920, 272, "ampcol"); C.deco("ampcab2", 1010, 0, 86, 200);
    });
  }

  /* SUBOCTAVER (SUB): pedala cu OCTAVE 1 / OCTAVE 2 si RANGE (LOW / MID / HIGH) */
  function sub(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxsubo", 1096, 336, (C)=>{
      C.deco("sbcab", 0, 88, 380, 26); C.deco("sbcab", 0, 218, 380, 26);
      C.deco("sbbody", 372, 5, 654, 340); C.deco("sbtop", 706, 5, 320, 340);
      C.tx("OCTAVE 1", 398, 90, "sbv"); C.knob("oct1", 476, 80, 96, "black"); C.tx("50 %", 476, 30, "sbs"); C.tx("0 %", 436, 145, "sbs"); C.tx("100 %", 520, 145, "sbs");
      C.deco("sbled", 389, 165, 14, 14);
      C.tx("OCTAVE 2", 398, 240, "sbv"); C.knob("oct2", 476, 250, 96, "black"); C.tx("50 %", 476, 195, "sbs"); C.tx("0 %", 436, 305, "sbs"); C.tx("100 %", 520, 305, "sbs");
      C.tx("RANGE", 628, 86, "sbs"); C.deco("sbrng", 565, 105, 130, 140);
      C.tx("MID", 628, 128, "sbs"); C.knob("rng", 628, 176, 60, "black"); C.tx("LOW", 595, 220, "sbs"); C.tx("HIGH", 665, 220, "sbs");
      C.tx("INPUT →", 765, 70, "sbv io"); C.tx("← OUTPUT", 765, 252, "sbv io"); C.tx("SUBOCTAVER", 828, 168, "sbv big");
      C.deco("sbpad", 880, 18, 130, 292, "<b>PRESS</b>");
    });
  }

  /* EXCITER: TUNE, PEAK, ZERO FILL, TIMBRE, HARMONICS, SOLO si MIX */
  function exc(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxexc", 1096, 336, (C)=>{
      C.deco("exdiv", 148, 0, 2, 336); C.deco("exdiv", 797, 0, 2, 336); C.deco("exdiv", 1008, 0, 2, 336);
      C.deco("exslots", 150, 0, 858, 336);
      C.deco("expwr", 46, 146, 52, 52, "<i></i>"); C.tx("⏻", 128, 176, "exsym"); C.tx("EXCITER", 70, 252, "exname");
      const sc = (x, l, m, r, w)=>{ C.tx(l, x - w, 214, "exs"); if (m) C.tx(m, x, 228, "exs"); C.tx(r, x + w, 214, "exs"); };
      for (const [k, t, x, l, m, r] of [["tune", "TUNE", 214, "1K", "Hz", "10K"], ["peak", "PEAK", 342, "MIN", "%", "MAX"], ["zero", "ZERO FILL", 470, "MIN", "%", "MAX"],
        ["tmb", "TIMBRE", 597, "LOW", "", "HIGH"], ["hrm", "HARMONICS", 725, "MIN", "%", "MAX"]]){ C.tx(t, x, 115, "exl"); C.knob(k, x, 172, 92, "green"); sc(x, l, m, r, 26); }
      C.tx("SOLO", 855, 115, "exl"); C.tog("solo", "", 855, 172, 40, 40, "exsolo");
      C.tx("MIX", 940, 115, "exl"); C.knob("mix", 940, 172, 76, "grey"); sc(940, "DRY", "%", "WET", 22);
    });
  }
  /* REVERB-urile WING (HALL, ROOM, CHAMBER, PLATE, CONCERT, AMBIENCE), ca in WING Edit: afisajul cu 6 parametri
     si LAYER n, 6 fadere, ecranul rosu cu anvelopa (PRE DLY, DECAY) si cele 3 butoane LAYER.
     LAYER 1 = primii 5 + DIFFUSION (ca in WING Edit), LAYER 2 si 3 = restul, in ordine. */
  let revLayer = 1;
  const REV_NAME = {AMBI:"AMBIENCE"};
  function wrev(model, def, P, setP, reg){
    const all = def.sections.flatMap(s=>s[1]).filter(p=>num(p));
    const l1 = all.filter(p=>p.key !== "diff").slice(0, 5).concat(all.filter(p=>p.key === "diff"));
    const rest = all.filter(p=>!l1.includes(p)), layers = [l1, rest.slice(0, 6), rest.slice(6, 12)];
    return abFace(model, def, P, setP, reg, "sk-fxwrv", 1096, 336, (C)=>{
      const lc = C.deco("wrlcd", 28, 24, 1040, 80);
      const name = C.tx(REV_NAME[model] || model, 940, 48, "wrt"), lay = C.tx("LAYER 1", 940, 80, "wrt");
      void name;
      const X = [104, 244, 384, 524, 664, 804], groups = [];
      layers.forEach((ps, li)=>{
        const g = [];
        ps.forEach((p, i)=>{
          g.push(C.tx(p.label, X[i] - 6, 48, "wrt"));
          const v = C.tx("", X[i] - 6, 80, "wrt"), f = (Q)=>{ v.textContent = WP.vtxt(p, Q[p.key] ?? p.def).toUpperCase(); }; f(C.P); C.refs.push(f); g.push(v);
          if (i < 5) for (let j = 0; j < 15; j++) g.push(C.deco("wrsc", X[i] + 30, 131 + j * 12, 82, 2)); // langa al 6-lea e ecranul
          const d = el("div", "hvf wrf"); d.dataset.key = p.key; d.innerHTML = '<div class="vt" tabindex="0"><i class="vs"></i><b class="vc"></b></div>';
          let val = C.P[p.key] ?? p.def; const cap = d.querySelector(".vc"), vt = d.querySelector(".vt");
          const show = ()=>{ cap.style.bottom = (WP.uOf(p, val) * 100).toFixed(2) + "%"; d.title = p.label + ": " + WP.vtxt(p, val); };
          WP.bindValue(vt, p, ()=>val, (nv)=>{ val = nv; show(); setP(p.key, nv, d); WP.bubble(vt, p.label + "  " + WP.vtxt(p, val)); }, {onDrag:(x)=>{ if (!x) WP.bubble(null); }});
          d.setValue = (nv)=>{ val = nv; show(); }; show(); reg(p.key, d); g.push(C.put(d, X[i], 215, {w:40, h:176}));
        });
        groups.push(g);
      });
      void lc;
      const scr = C.deco("wrscr", 868, 118, 200, 142), cv = el("canvas"); scr.appendChild(cv);
      const draw = (Q)=>{
        if (!cv.isConnected || !cv.clientWidth) return;
        const {g, W, H} = WM.prepCanvas(cv, 142);
        g.clearRect(0, 0, W, H); g.strokeStyle = "rgba(255,40,40,.35)"; g.lineWidth = 1;
        for (let x = 0; x <= W; x += W / 10){ g.beginPath(); g.moveTo(Math.round(x) + 0.5, 0); g.lineTo(Math.round(x) + 0.5, H); g.stroke(); }
        for (let y = 0; y <= H; y += H / 8){ g.beginPath(); g.moveTo(0, Math.round(y) + 0.5); g.lineTo(W, Math.round(y) + 0.5); g.stroke(); }
        const pd = (+(Q.pdel ?? 20) || 0) / 1000, dc = Math.max(0.1, +(Q.dcy ?? 1.5) || 1.5), span = pd + dc * 1.15 + 0.05;
        const att = 0.01 + 0.06 * (+(Q.size ?? 50) || 0) / 100, xs = (t)=> t / span * W, ydb = (db)=> H * Math.min(1, -db / 60);
        const pts = [[xs(0), H], [xs(pd), H], [xs(pd + att), ydb(0)]];
        for (let t = pd + att; t <= span; t += span / 60) pts.push([xs(t), ydb(-60 * (t - pd - att) / dc)]);
        pts.push([W, H]);
        g.fillStyle = "rgba(255,30,30,.28)"; g.beginPath(); pts.forEach(([x, y], i)=> i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
        g.strokeStyle = "#ff4a4a"; g.lineWidth = 1.6; g.beginPath(); pts.slice(0, -1).forEach(([x, y], i)=> i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
      };
      C.refs.push(draw); requestAnimationFrame(()=>draw(C.P));
      if (window.ResizeObserver){ const ro = new ResizeObserver(()=>{ if (!cv.isConnected){ ro.disconnect(); return; } draw(C.P); }); ro.observe(cv); }
      const bt = [0, 1, 2].map((i)=>{ const b = el("button", "abb wrbt"); b.title = "LAYER " + (i + 1) + (layers[i].length ? ": " + layers[i].map(p=>p.label).join(", ") : "");
        b.disabled = !layers[i].length; b.addEventListener("click", ()=>{ revLayer = i + 1; show(); }); return C.put(b, 905 + i * 65, 288, {w:58, h:40}); });
      const show = ()=>{ if (!layers[revLayer - 1].length) revLayer = 1;
        groups.forEach((g, i)=>g.forEach(n=>n.classList.toggle("off", i !== revLayer - 1)));
        bt.forEach((b, i)=>b.classList.toggle("on", i === revLayer - 1)); lay.textContent = "LAYER " + revLayer; };
      show();
    });
  }
  /* afisajul cu cifre (7 segmente): numarul si unitatea, ca pe aparatele din WING Edit */
  const segTxt = (p, v)=>{
    v = +v; const u = String(p.unit || "").toUpperCase();
    if (u === "HZ" && v >= 1000) return [(v / 1000).toFixed(v >= 10000 ? 1 : 2), "KHZ"];
    const a = Math.abs(v), n = a < 10 && !Number.isInteger(v) ? v.toFixed(2) : a < 100 && !Number.isInteger(v) ? v.toFixed(1) : String(Math.round(v));
    return [n, u === "MS" ? "MS" : u];
  };
  /* trage / rotita pe un afisaj care arata un parametru ales (BLUE PLATE: Diff, LoCut, HiCut, Mod, Spd) */
  const bindDyn = (node, getP, getV, setV)=>{
    let dr = null;
    node.addEventListener("pointerdown", (e)=>{ if (e.button) return; e.preventDefault(); try{ node.setPointerCapture(e.pointerId); }catch(_){} dr = {y:e.clientY, u:WP.uOf(getP(), getV())}; });
    node.addEventListener("pointermove", (e)=>{ if (!dr) return; const p = getP(), nv = WP.vOf(p, dr.u + (dr.y - e.clientY) / 180); if (String(nv) !== String(getV())) setV(nv); });
    const end = ()=>{ dr = null; }; node.addEventListener("pointerup", end); node.addEventListener("pointercancel", end);
    node.addEventListener("wheel", (e)=>{ e.preventDefault(); const p = getP(), n = p.n || 101, nv = WP.vOf(p, WP.uOf(p, getV()) + (e.deltaY < 0 ? 1 : -1) / (n - 1)); if (String(nv) !== String(getV())) setV(nv); }, {passive:false});
  };

  /* BLUE PLATE (BPLATE): doua afisaje (cel din stanga: ultimul buton miscat; cel din dreapta: DAMPING sau
     parametrul ales cu Diff / LoCut / HiCut / Mod / Spd, care se schimba tragand sau cu rotita pe afisaj) */
  function bplate(model, def, P, setP, reg){
    const all = def.sections.flatMap(s=>s[1]), par = (k)=> all.find(p=>p.key === k);
    let last = "dcy", pick = null;
    const setP2 = (k, v, f)=>{ if (["pdel", "size", "dcy", "damp", "mult", "xover"].includes(k)) last = k; setP(k, v, f); };
    return abFace(model, def, P, setP2, reg, "sk-fxbpl", 1096, 336, (C)=>{
      C.deco("bplblue", 0, 246, 1096, 90); C.deco("bplblue", 872, 0, 168, 336); C.deco("bplside", 1040, 0, 56, 336);
      C.tx("Plate", 72, 70, "bplogo"); C.tx("REVERB", 88, 102, "bpltag");
      const disp = (x)=>{ const d = C.deco("bpld", x, 37, 310, 82, '<i class="gh">88.88</i><b class="n"></b><span class="nm"></span><span class="un"></span>'); return d; };
      const d1 = disp(165), d2 = disp(540);
      const show = (d, p, Q)=>{ const [n, u] = segTxt(p, Q[p.key] ?? p.def); d.querySelector(".n").textContent = n; d.querySelector(".nm").textContent = p.label.replace(/ /g, "").toUpperCase(); d.querySelector(".un").textContent = u; d.title = p.label + ": " + WP.vtxt(p, Q[p.key] ?? p.def); };
      const f = (Q)=>{ show(d1, par(last), Q); show(d2, par(pick || "damp"), Q); };
      C.refs.push(f); f(C.P);
      let Pc = C.P; C.refs.push((Q)=>{ Pc = Q; });
      bindDyn(d2, ()=>par(pick || "damp"), ()=>{ const p = par(pick || "damp"); return Pc[p.key] ?? p.def; }, (v)=>{ const k = (pick || "damp"); setP2(k, v, null); });
      const bs = [];
      const pb = (k, t, x, y)=>{ const b = el("button", "abb bplbt", t); b.dataset.key = k; b.title = par(k).label + " (pe afișajul din dreapta: trage sau rotița)";
        b.addEventListener("click", ()=>{ pick = pick === k ? null : k; bs.forEach(x=>x.classList.toggle("on", x.dataset.key === pick)); f(Pc); }); bs.push(b); return C.put(b, x, y, {w:56, h:28}); };
      pb("diff", "Diff", 400, 167); pb("lc", "LoCut", 912, 48); pb("hc", "HiCut", 991, 48); pb("mdep", "Mod", 912, 128); pb("mspd", "Spd", 991, 128);
      for (const [k, t, x] of [["pdel", "Predelay", 143], ["size", "Size", 270], ["dcy", "Decay", 400], ["damp", "Damping", 615], ["mult", "BassMult", 783], ["xover", "Xover", 950]]){
        C.knob(k, x, 243, 96, "black"); C.tx(t, x, 297, "bpll"); }
      // fara buton pe fata: cei din dreapta au [data-key] pe butoane (Diff, LoCut ...); valorile se schimba pe afisaj
    });
  }

  /* VINTAGE PLATE (V-PLATE): FILTER, DECAY si PRE DELAY pe fadere cu afisajul lor si +/-, COLOUR, VU-ul */
  function vplate(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxvpl", 1096, 336, (C)=>{
      C.deco("vpbox", 40, 36, 76, 270); C.deco("vpbox", 140, 36, 252, 270); C.deco("vpbox", 572, 52, 216, 244);
      C.tx("FILTER", 78, 52, "vpl"); C.tx("DECAY", 170, 52, "vpl"); C.tx("PRE DELAY", 325, 52, "vpl"); C.tx("COLOUR", 680, 86, "vpl");
      const fad = (k, x, top, mid, bot, unit)=>{
        const p = C.par(k), d = el("div", "hvf vpf"); d.dataset.key = k; d.innerHTML = '<div class="vt" tabindex="0"><i class="vs"></i><b class="vc"></b></div>';
        let v = C.P[k] ?? p.def; const cap = d.querySelector(".vc"), vt = d.querySelector(".vt");
        const show = ()=>{ cap.style.bottom = (WP.uOf(p, v) * 100).toFixed(2) + "%"; d.title = p.label + ": " + WP.vtxt(p, v); };
        WP.bindValue(vt, p, ()=>v, (nv)=>{ v = nv; show(); setP(k, nv, d); WP.bubble(vt, p.label + "  " + WP.vtxt(p, v)); }, {onDrag:(x)=>{ if (!x) WP.bubble(null); }});
        d.setValue = (nv)=>{ v = nv; show(); }; show(); reg(k, d); C.put(d, x, 180, {w:24, h:220});
        for (let j = 0; j < 11; j++) C.deco("vptk", x - 22, 78 + j * 20, 12, 2);
        C.tx(top, x + 20, 85, "vps"); C.tx(unit, x + 18, 180, "vps"); C.tx(bot, x + 20, 268, "vps"); void mid;
      };
      fad("lc", 78, "400", "", "20", "Hz"); fad("dcy", 172, "6", "", "1", "s"); fad("pdel", 287, "250", "", "0", "ms");
      // afisajul de langa fader (scara cu semnul rosu) si +/- (un pas)
      const meter = (k, x, marks, cls)=>{
        const p = C.par(k), d = C.deco("vpmet " + cls, x, 60, 52, 240, '<div class="sc"></div><i class="mk"></i>');
        const sc = d.querySelector(".sc"); marks.forEach((m, i)=>{ const s = el("span", "", m); s.style.top = (8 + i * (84 / (marks.length - 1))) + "px"; sc.appendChild(s); });
        const mk = d.querySelector(".mk"), f = (Q)=>{ mk.style.top = (8 + (1 - WP.uOf(p, Q[k] ?? p.def)) * 84).toFixed(1) + "px"; }; f(C.P); C.refs.push(f);
        let Pc = C.P; C.refs.push((Q)=>{ Pc = Q; });
        const step = (dir)=>{ const n = p.n || 101, nv = WP.vOf(p, WP.uOf(p, Pc[k] ?? p.def) + dir / (n - 1)); setP(k, nv, null); };
        for (const [dir, y] of [[1, 213], [-1, 262]]){ const b = el("button", "abb vpbt"); b.title = p.label + (dir > 0 ? " +" : " −"); b.addEventListener("click", ()=>step(dir)); C.put(b, x + 26, y, {w:30, h:30}); }
      };
      meter("dcy", 199, ["6", "5", "4", "3", "2", "1"], "y"); meter("pdel", 313, ["250", "200", "150", "100", "50", "0"], "w");
      C.deco("vplamp", 441, 95, 90, 82, "<b>PLATE</b><span>VINTAGE</span>");
      C.tx("POWER", 486, 226, "vps"); C.tx("OFF", 452, 246, "vps"); C.tx("ON", 520, 246, "vps"); C.deco("vppwr", 470, 238, 34, 18, "<i></i>").title = "POWER: FX-ul e pornit (se oprește din INSERT)";
      let rays = ""; for (let i = 0; i <= 30; i++){ const a = (-130 + 260 * i / 30) * Math.PI / 180; rays += `<line x1="${100 + 46 * Math.sin(a)}" y1="${100 - 46 * Math.cos(a)}" x2="${100 + 86 * Math.sin(a)}" y2="${100 - 86 * Math.cos(a)}"/>`; }
      C.deco("vprays", 600, 105, 160, 160, `<svg viewBox="0 0 200 200">${rays}</svg>`);
      C.knob("col", 680, 185, 92, "black"); C.tx("DARK", 610, 245, "vps"); C.tx("BRIGHT", 757, 245, "vps");
      const vu = C.deco("vpvu", 840, 82, 206, 164, "<canvas></canvas>"), cv = vu.querySelector("canvas");
      let lvl = -60;
      const drawVu = ()=>{ if (!cv.isConnected || !cv.clientWidth) return; const {g, W, H} = WM.prepCanvas(cv, 140);
        g.clearRect(0, 0, W, H); const cx = W / 2, cy = H * 1.02, r = H * 0.82, ang = (db)=> (-50 + 100 * Math.min(1, Math.max(0, (db + 20) / 23))) * Math.PI / 180;
        g.lineWidth = 2; g.strokeStyle = "#222"; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2 + ang(-20), -Math.PI / 2 + ang(0)); g.stroke();
        g.strokeStyle = "#c01818"; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, r - 2, -Math.PI / 2 + ang(0), -Math.PI / 2 + ang(3)); g.stroke();
        g.fillStyle = "#222"; g.font = "9px system-ui"; g.textAlign = "center";
        for (const m of [-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3]){ const a = ang(m); g.fillStyle = m > 0 ? "#c01818" : "#222"; g.fillText(String(Math.abs(m)), cx + (r + 10) * Math.sin(a), cy - (r + 10) * Math.cos(a)); }
        const a = ang(lvl); g.strokeStyle = "#111"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r * 1.02 * Math.sin(a), cy - r * 1.02 * Math.cos(a)); g.stroke(); };
      C.mets.push((m)=>{ const db = (m.out ?? -120) + 18; lvl = lvl * 0.7 + Math.max(-25, db) * 0.3; drawVu(); });
      requestAnimationFrame(drawVu);
    });
  }
  /* PRECISION LIMITER: IN / OUT GAIN, AUTO GAIN, REDUCTION (LED-uri albastre), SQUEEZE, KNEE, ATTACK, RELEASE */
  function plim(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxplim", 1096, 336, (C)=>{
      for (const [x, y] of [[82, 22], [1007, 22], [82, 310], [1007, 310]]) C.deco("plscr", x - 9, y - 9, 18, 18);
      C.tx("P R E C I S I O N", 232, 76, "plbr"); C.tx("L I M I T E R", 232, 100, "plbr"); C.deco("plln", 290, 76, 86, 1); C.deco("plln", 128, 100, 70, 1);
      const sc = (x, y, l, m, r, w)=>{ C.tx(l, x - w, y, "pls"); if (m) C.tx(m, x, y + 4, "pls"); C.tx(r, x + w, y, "pls"); };
      C.tx("IN GAIN", 172, 186, "pll"); C.knob("gin", 172, 240, 100, "silver"); sc(172, 289, "0", "db", "18", 25);
      C.tx("AUTO GAIN", 275, 186, "pll"); C.tog("again", "", 275, 226, 38, 38, "plag");
      const led = C.deco("plled", 267, 265, 16, 16), fl = (Q)=>{ led.classList.toggle("on", !!(Q.again ?? true)); }; fl(C.P); C.refs.push(fl);
      C.tx("OUT GAIN", 380, 186, "pll"); C.knob("gout", 380, 240, 100, "silver"); sc(380, 289, "-18", "db", "0", 26);
      const mt = C.deco("plmet", 485, 62, 30, 224); const segs = [];
      for (let i = 0; i < 20; i++){ const s = el("i"); mt.appendChild(s); segs.push(s); }
      for (const [t, i] of [["0", 0], ["2", 3.3], ["4", 6.6], ["6", 10], ["8", 13.3], ["10", 16.6], ["12", 19.6]]) C.tx(t, 468, 66 + i * 11, "pls");
      C.tx("REDUCTION", 500, 300, "pls");
      C.mets.push((m)=>{ const a = Math.abs(Math.min(0, m.gr || 0)), n = Math.min(20, Math.ceil(a / 0.6 - 0.2)); segs.forEach((s, i)=>s.classList.toggle("on", i < n)); });
      C.tx("SQUEEZE", 604, 47, "pll"); C.knob("sqz", 604, 103, 100, "silver"); sc(604, 153, "0", "", "100", 24);
      C.tx("KNEE", 809, 47, "pll"); C.knob("knee", 809, 103, 100, "silver"); sc(809, 153, "Hard", "", "Soft", 30);
      C.tx("ATTACK", 707, 186, "pll"); C.knob("att", 707, 240, 100, "silver"); sc(707, 289, "0.05", "ms", "1", 26);
      C.tx("RELEASE", 921, 186, "pll"); C.knob("rel", 921, 240, 100, "silver"); sc(921, 289, "20", "ms", "2000", 26);
    });
  }

  /* DUAL DE-ESSER (DE-S2): LOW / HIGH mari, FEMALE / MALE, M/S MODE, LOW / HIGH (SIDE) */
  function des2(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxdes", 1096, 336, (C)=>{
      C.deco("desin", 66, 58, 964, 234);
      for (const [x, y] of [[38, 158], [1060, 158]]) C.deco("plscr", x - 9, y - 9, 18, 18);
      const ring = (x, y, r)=>{ let s = ""; for (let i = 0; i <= 26; i++){ const a = (-135 + 270 * i / 26) * Math.PI / 180; s += `<circle cx="${(r + 8) + r * Math.sin(a)}" cy="${(r + 8) - r * Math.cos(a)}" r="2"/>`; }
        C.deco("desring", x - r - 8, y - r - 8, 2 * r + 16, 2 * r + 16, `<svg viewBox="0 0 ${2 * r + 16} ${2 * r + 16}">${s}</svg>`); };
      const leds = [];
      const big = (k, t, x)=>{ ring(x, 150, 80); C.knob(k, x, 150, 200, "white"); C.tx("1", x - 34, 237, "dess"); C.tx("50", x + 38, 237, "dess"); C.tx(t, x, 252, "desl"); leds.push(C.deco("desled", x + 44, 243, 14, 14)); };
      big("lo", "LOW", 186); big("hi", "HIGH", 472);
      C.tx("FEMALE", 327, 90, "desl"); C.tx("MALE", 327, 228, "desl");
      const [bf, bm] = C.bset("gdr", [["FEMALE", "", 327, 128, 26, 26], ["MALE", "", 327, 190, 26, 26]], "desgd"); bf.classList.add("f"); bm.classList.add("m"); bf.title = "GENDER: FEMALE"; bm.title = "GENDER: MALE";
      C.tx("M/S MODE", 631, 90, "desl");
      const mp = C.par("mode"), mb = el("button", "abb desms"); mb.dataset.key = "mode"; let mv = C.P.mode ?? mp.def;
      const ms = ()=>{ mb.classList.toggle("on", String(mv) !== "STEREO"); mb.title = "M/S MODE: " + mv; };
      mb.addEventListener("click", ()=>{ mv = String(mv) === "STEREO" ? "MID/SIDE" : "STEREO"; ms(); setP("mode", mv, mb); });
      mb.setValue = (nv)=>{ mv = nv; ms(); }; ms(); reg("mode", mb); C.put(mb, 631, 128, {w:40, h:40});
      C.tx("Dual", 672, 206, "deslogo b"); C.tx("DeEsser", 660, 232, "deslogo g");
      const small = (k, t, x)=>{ ring(x, 185, 54); C.tx(t, x, 108, "desl"); C.knob(k, x, 185, 120, "white"); C.tx("1", x - 26, 240, "dess"); C.tx("50", x + 28, 240, "dess"); leds.push(C.deco("desled", x + 45, 115, 14, 14)); };
      small("los", "LOW (SIDE)", 786); small("his", "HIGH (SIDE)", 938);
      C.mets.push((m)=>{ const g = (m.grB && m.grB.length ? m.grB : [m.gr || 0, m.gr || 0]); leds.forEach((l, i)=>l.classList.toggle("on", (g[i % 2] || 0) < -1)); });
    });
  }
  const CUSTOM = {c5, vrev, stdl, spk, pcorr, geq, ramp, sub, exc, wrev, bplate, vplate, plim, des2};

  /* ---------- fata ---------- */
  function build(model, def, P, setP, reg){
    const spec = SPEC[model]; if (!spec || typeof WF === "undefined") return null;
    if (spec.custom && CUSTOM[spec.custom]) return CUSTOM[spec.custom](model, def, P, setP, reg, spec);
    const all = def.sections.flatMap(s=>s[1]), lcds = [], slots = {};
    const hide = (p)=> (spec.hide || []).includes(p.key) || (spec.hideRe && spec.hideRe.test(p.key));
    const name = String((def && def.name) || "").toUpperCase();
    const kOf = (p0, sec)=>{
      const lb = spec.klab && spec.klab(p0), p = lb ? Object.assign({}, p0, {label:lb}) : p0;
      const kn = (spec.knc && spec.knc[p.key]) || (spec.skn && spec.skn[T(sec).replace(/^EQ /, "")]) || spec.kn || "black";
      if (p.t === "bool") return {push:p.key, lbl:p.label};
      if (p.t === "enum"){
        if (p.opts.length > (spec.maxb || 6)) return {fn:()=>{ const c = vsel(p, P[p.key] ?? p.def, (v)=>setP(p.key, v, c)); reg(p.key, c); return c; }};
        return p.opts.length > 3 ? {btns:p.key, lbl:p.label, dir:"col", grid:Math.ceil(p.opts.length / 2)} : {btns:p.key, lbl:p.label};
      }
      if ((spec.fadk || []).includes(p.key) || (spec.fad || []).includes(def.sections.findIndex(s=>s[1].includes(p0))))
        return {fn:()=>{ const c = vfader(p, P[p.key] ?? p.def, (v)=>setP(p.key, v, c)); reg(p.key, c); return c; }};
      return K(p.key, kn, (spec.big || []).includes(p.key) ? (spec.ksz === "L" ? "XL" : "L") : spec.ksz || "M", p.label);
    };
    // grupurile: cate unul pe sectiune; panourile colorate le strang pe cele cu aceeasi culoare
    const pdOf = (t)=> spec.pd ? spec.pd[t] : spec.pdre ? ((spec.pdre.find(([re])=>re.test(t)) || [])[1]) : spec.pdall || null;
    const groups = def.sections.map(([t, ps])=>({t, pd:pdOf(t), items:ps.filter(p=>!hide(p)).map(p=>kOf(p, t))})).filter(g=>g.items.length);
    const maxRow = spec.rowMax || 12;
    const chunk = (a, n)=>{ const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };
    const titled = (g)=> groups.length > 1 && T(g.t).toUpperCase() !== name && !spec.flat;
    const gnode = (g)=>{ // grupul: titlul (daca are sens) si randurile lui
      const rows = chunk(g.items, maxRow);
      const col = []; if (titled(g)) col.push({fn:()=>el("div", "fst", T(g.t))});
      for (const r of rows) col.push(r);
      return col;
    };
    let units = [];
    if (spec.flat) units = chunk(groups.flatMap(g=>g.items), maxRow).map(r=>({n:r.length, node:[r]}));
    else if (spec.pd || spec.pdre || spec.pdall){
      for (const g of groups){
        const last = units[units.length - 1];
        if (last && last.pd === g.pd && (spec.pd || spec.pdre)){ last.groups.push(g); last.n += g.items.length; continue; }
        units.push({pd:g.pd, groups:[g], n:g.items.length});
      }
      units = units.map(u=>({n:Math.min(u.n, maxRow), node:{panel:"", cls:u.pd || "", items:[u.groups.map(gnode)]}}));
    } else units = groups.map(g=>({n:Math.min(g.items.length, maxRow), node:gnode(g)}));
    // randurile fetei: unitatile puse una langa alta pana la maxRow comenzi
    const rows = []; let cur = null;
    for (const u of units){
      if (!cur || cur.n + u.n > maxRow){ cur = {n:0, items:[]}; rows.push(cur); }
      cur.items.push(u.node); cur.n += u.n;
    }
    const body = rows.map(r=>r.items);
    // sus: sigla, afisajul, ecranul, VU-ul, graficul
    const top = [];
    const logo = spec.logo ? {logo:spec.logo, sub:spec.sub, cls:spec.lcls || ""} : null;
    if (logo) top.push(logo);
    if (spec.lcd){
      const ps = (spec.lcd.keys ? spec.lcd.keys.map(k=>all.find(p=>p.key === k)) : (def.sections[spec.lcd.sec || 0] || [, []])[1]).filter(p=>p && num(p));
      if (ps.length) top.push({fn:()=>{ const c = lcd(ps, P, spec.lcd); lcds.push(c); return c; }});
    }
    if (spec.disp){ const p = all.find(q=>q.key === spec.disp.k); if (p) top.push({fn:()=>{ const c = lcd([p], P, {st:(spec.disp.st || "red") + " disp"}); lcds.push(c); return c; }}); }
    if (spec.vu) top.push({vu:spec.vu, w:120, h:74});
    if (spec.graph) top.push({fn:()=>{ const g = el("div", "fxgr"); g.style.width = spec.graph.w + "px"; g.style.height = spec.graph.h + "px"; return g; }});
    if (spec.slot) body.push([{fn:()=>{ const s = el("div", "fxslot " + spec.slot); slots[spec.slot] = s; return s; }}]);
    const wspec = {skin:"fx sk-fx" + spec.skin, rows:[top, ...body].filter(r=>r.length)};
    const P2 = Object.assign({on:true}, P);
    const face = WF.build("fx", {id:model, name:def.name, params:all}, P2, setP, reg, wspec);
    let vuLvl = !!spec.vulvl;
    return {
      el:face.el, fit:()=>face.fit(),
      refresh(Q){ for (const c of lcds) c.refresh(Q); },
      slot:(k)=>slots[k] || null,
      meter(m){ // VU-ul: reducerea (LIMITER) sau nivelul (TAPE): acul pleaca de la 0 VU spre stanga
        const msg = Object.assign({on:true, gr:0}, m || {});
        if (vuLvl) msg.gr = Math.min(0, Math.max(-20, (msg.out ?? -120) + 18) - 20);
        face.meter(msg);
      }
    };
  }
  return {has, build, SPEC};
})();
