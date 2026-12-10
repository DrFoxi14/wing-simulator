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
    VSS3:{custom:"vss3"},
    "V-ROOM":F("vroom", {custom:"vroom"}),
    "V-REV":F("vrev", {custom:"vrev"}),
    "V-PLATE":F("vpl", {custom:"vplate"}), // VINTAGE PLATE (otel, lampa rosie, COLOUR, VU)
    BPLATE:F("bpl", {custom:"bplate"}), // "Plate REVERB" albastru cu doua afisaje
    GATED:F("wdr", {custom:"wdrev"}),
    REVERSE:F("wdr", {custom:"wdrev"}),
    "DEL/REV":F("drv", {custom:"delrev"}),
    SHIMMER:F("pedal", {custom:"shimmer"}),
    SPRING:F("spring", {custom:"spring"}),
    DIMCRS:F("dim", {custom:"dimcrs"}),
    CHORUS:F("pedal", {custom:"chorus"}),
    FLANGER:F("pedal", {custom:"flanger"}),
    "ST-DL":F("wdl", {custom:"stdl"}),
    "TAP-DL":F("tapdl", {custom:"ultratap"}),
    "TAPE-DL":F("echo", {custom:"tapedl"}),
    OILCAN:F("oil", {custom:"oilcan"}),
    "BBD-DL":F("pedal", {custom:"bbd"}),
    PITCH:F("spt", {custom:"spitch"}),
    "D-PITCH":F("dp", {custom:"dpitch"}),
    EXT:F("ext", {custom:"extfx"}),
    GEQ:F("geq", {custom:"geq", hide:["TRIM"]}), // TRIM nu e pe fata din WING Edit (ramane in randul de jos)
    PIA:F("pia", {custom:"pia"}),
    SPKMAN:F("spk", {custom:"spk", graph:{w:414, h:230}}),
    DEQ3:F("deq", {custom:"deq3", graph:{w:416, h:230}}),
    "C5-CMB":F("cmb", {custom:"c5", hideRe:/^(thr|gain|width|byp)_\d$/}), // ca in WING Edit: doar banda aleasa (BAND SELECT)
    LIMITER:F("lim", {custom:"plim"}),
    "DE-S2":F("des", {custom:"des2"}),
    ENHANCE:F("enh", {custom:"enh"}),
    EXCITER:F("exc", {custom:"exc"}),
    "P-BASS":F("pb", {custom:"pbass"}),
    SUB:F("pedal", {custom:"sub"}),
    "SUB-M":F("subm", {custom:"subm"}),
    "V-IMG":F("vimg", {custom:"vimg"}),
    DOUBLE:F("dbl", {custom:"dbl"}),
    PCORR:F("pfix", {custom:"pcorr"}),
    ROTARY:F("rot", {custom:"rotary"}),
    PHASER:F("phs", {custom:"phaser"}),
    PANNER:F("trem", {custom:"panner"}),
    TAPE:F("tape", {custom:"tape"}),
    MOOD:F("mood", {custom:"mood"}),
    BODY:F("pedal", {custom:"bodyrez"}),
    RACKAMP:F("ramp", {custom:"ramp"}),
    UKROCK:F("uk", {custom:"ukrock"}),
    ANGEL:F("angel", {custom:"angel"}),
    JAZZC:F("jazz", {custom:"jazzc"}),
    DELUXE:F("dlx", {custom:"deluxe"}),
    SOUL:F("soul", {custom:"soul"}),
    E88:F("e88", {custom:"e88"}),
    E84:F("e84", {custom:"e84"}),
    F110:F("f110", {custom:"f110"}),
    PULSAR:F("puls", {custom:"pulsar"}),
    MACH4:F("mach", {custom:"mach4"}),
    "*EVEN*":F("strip", {custom:"stripx"}),
    "*SOUL*":F("strip", {custom:"stripx"}),
    "*VINTAGE*":F("strip", {custom:"stripx"}),
    "*BUS*":F("strip", {custom:"stripx"}),
    "*MASTER*":F("strip", {custom:"stripx"})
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
  /* TRIPLE DYNAMIC EQ (DEQ3): DEQ 1 / 2 / 3 aleg banda; Attack, Release, Above / Below, Gain, Freq, Q,
     Threshold, Filter Types, Ratio; graficul in dreapta */
  let deqBand = 1;
  function deq3(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxdeq", 1096, 336, (C)=>{
      for (const [x, y] of [[18, 16], [1078, 16], [18, 320], [1078, 320]]) C.deco("dqscr", x - 10, y - 10, 20, 20);
      C.tx("Dynamic Equalizer", 147, 26, "dqtitle");
      C.deco("dqpanel", 40, 50, 555, 238);
      C.deco("fxgr dqgr", 640, 52, 416, 230);
      const pages = {};
      const tabs = [1, 2, 3].map((b)=>{ const t = el("button", "abb dqtab", "DEQ " + b); t.addEventListener("click", ()=>{ deqBand = b; show(); });
        C.put(t, 329 + (b - 1) * 87, 24, {w:82, h:26}); return [b, t]; });
      const pg = (b, fn)=>{ const g = []; const n0 = C.box.childElementCount; fn(); for (let i = n0; i < C.box.childElementCount; i++) g.push(C.box.children[i]); pages[b] = g; };
      for (const b of [1, 2, 3]) pg(b, ()=>{
        const k = (s)=> b + "-" + s;
        const lk = (s, lbl, x)=>{ C.tx(lbl, x, 73, "dql"); C.knob(k(s), x, 113, 46, "keyhole"); C.val(k(s), x, 152, "dqv"); };
        lk("att", "Attack", 95); lk("rel", "Release", 183);
        // Above / Below: comutatorul cu maneta (MODE high = Above, low = Below)
        C.tx("Above", 270, 73, "dql"); C.tx("Below", 270, 152, "dql");
        const mp = C.par(k("mode")), sw = el("button", "abb dqsw"); sw.dataset.key = k("mode"); sw.innerHTML = "<i></i>";
        let mv = C.P[k("mode")] ?? mp.def; const ms = ()=>{ sw.classList.toggle("dn", String(mv) === "low"); sw.title = mp.label + ": " + (String(mv) === "low" ? "Below" : "Above"); };
        sw.addEventListener("click", ()=>{ mv = String(mv) === "low" ? "high" : "low"; ms(); setP(k("mode"), mv, sw); });
        sw.setValue = (nv)=>{ mv = nv; ms(); }; ms(); reg(k("mode"), sw); C.put(sw, 270, 113, {w:34, h:44});
        lk("g", "Gain", 358); lk("f", "Freq", 444); lk("q", "Q", 533);
        C.tx("Threshold", 140, 181, "dql"); C.deco("dqtk", 101, 189, 78, 78, dqTicks()); C.knob(k("thr"), 140, 228, 60, "keyhole"); C.val(k("thr"), 140, 273, "dqv");
        C.tx("Filter Types", 314, 181, "dql");
        C.bset(k("filt"), [["LP6", "LP 6dB", 252, 210, 50, 32], ["OFF", "Flat", 315, 210, 50, 32], ["HP6", "HP 6dB", 377, 210, 50, 32],
          ["LP12", "LP 12dB", 252, 256, 50, 32], ["BP", "BP", 315, 256, 50, 32], ["HP12", "HP 12dB", 377, 256, 50, 32]], "dqft");
        C.deco("dqbr", 432, 180, 118, 102); C.tx("Ratio", 491, 180, "dql");
        for (const [t, x, y] of [["2.0", 491, 196], ["1.5", 461, 210], ["3.0", 521, 210], ["1.3", 452, 239], ["5.0", 530, 239], ["1.2", 470, 266], ["10", 511, 266]]) C.tx(t, x, y, "dqrs");
        C.knob(k("ratio"), 491, 232, 50, "white");
      });
      const show = ()=>{ for (const [b, t] of tabs) t.classList.toggle("on", b === deqBand); for (const b in pages) for (const n of pages[b]) n.classList.toggle("off", +b !== deqBand); };
      show();
    });
  }
  const dqTicks = ()=>{ let s = ""; for (let i = 0; i <= 24; i++){ const a = (-135 + 270 * i / 24) * Math.PI / 180, r1 = i % 3 ? 33 : 31; s += `<line x1="${39 + r1 * Math.sin(a)}" y1="${39 - r1 * Math.cos(a)}" x2="${39 + 38 * Math.sin(a)}" y2="${39 - 38 * Math.cos(a)}"/>`; }
    return `<svg viewBox="0 0 78 78">${s}</svg>`; };

  /* VU rotunjit (ENHANCER): fata galbena, -20 ... +3, zona rosie, acul */
  function vuDome(C, x, y, w, h, pick){
    const d = C.deco("vudome", x, y, w, h, "<canvas></canvas><i></i>"), cv = d.querySelector("canvas"); let lvl = -40;
    const draw = ()=>{ if (!cv.isConnected || !cv.clientWidth) return; const {g, W, H} = WM.prepCanvas(cv, cv.clientHeight);
      g.clearRect(0, 0, W, H); const cx = W / 2, cy = H * 1.05, r = H * 0.86, ang = (db)=> (-48 + 96 * Math.min(1, Math.max(0, (db + 20) / 23))) * Math.PI / 180;
      g.strokeStyle = "#3a3020"; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2 + ang(-20), -Math.PI / 2 + ang(0)); g.stroke();
      g.strokeStyle = "#d01818"; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, r - 3, -Math.PI / 2 + ang(0), -Math.PI / 2 + ang(3)); g.stroke();
      g.font = "bold 7px system-ui"; g.textAlign = "center";
      for (const m of [-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3]){ const a = ang(m); g.fillStyle = m >= 0 ? "#d01818" : "#3a3020"; g.fillText(String(m), cx + (r + 8) * Math.sin(a), cy - (r + 8) * Math.cos(a) + 2);
        g.strokeStyle = g.fillStyle; g.lineWidth = 1; g.beginPath(); g.moveTo(cx + (r - 4) * Math.sin(a), cy - (r - 4) * Math.cos(a)); g.lineTo(cx + r * Math.sin(a), cy - r * Math.cos(a)); g.stroke(); }
      g.fillStyle = "#3a3020"; g.font = "bold 8px system-ui"; g.fillText("VU", cx, cy - r * 0.45);
      const a = ang(lvl); g.strokeStyle = "#1a1a1a"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r * 1.04 * Math.sin(a), cy - r * 1.04 * Math.cos(a)); g.stroke(); };
    C.mets.push((m)=>{ const db = (pick(m) ?? -120) + 18; lvl = lvl * 0.7 + Math.max(-25, db) * 0.3; draw(); });
    requestAnimationFrame(draw); return d;
  }

  /* ULTRA ENHANCER (ENHANCE): BASS / MID / HIGH, STEREO si MONO cu VU-urile lor, SOLO, GAIN */
  function enh(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxenh", 1096, 336, (C)=>{
      for (const [x, y] of [[26, 27], [1068, 22], [30, 300], [1068, 302]]) C.deco("plscr", x - 10, y - 10, 20, 20);
      C.tx("Enhancer", 46, 168, "enlogo");
      const bx = (x0, x1, t)=>{ C.deco("enbox", x0, 15, x1 - x0, 297); C.tx(t, (x0 + x1) / 2, 40, "enl"); };
      bx(100, 198, "BASS"); bx(205, 303, "MID"); bx(310, 408, "HIGH"); bx(415, 748, "STEREO"); bx(757, 978, "MONO");
      const sc = (x, y, l, m, r, w)=>{ C.tx(l, x - w, y, "ens"); if (m) C.tx(m, x, y + 4, "ens"); C.tx(r, x + w, y, "ens"); };
      const kb = (k, x, y, lbl)=>{ C.knob(k, x, y, 60, "cream"); C.tx(lbl, x, y + 57, "enl"); };
      kb("bassf", 150, 108, "FREQ"); sc(150, 147, "min", "", "max", 20); kb("bass", 150, 238, "GAIN"); sc(150, 277, "0", "%", "100", 18);
      kb("midq", 255, 108, "Q"); sc(255, 147, "min", "", "max", 20); kb("mid", 255, 238, "GAIN"); sc(255, 277, "0", "%", "100", 18);
      kb("highf", 359, 108, "FREQ"); sc(359, 147, "min", "", "max", 20); kb("high", 359, 238, "GAIN"); sc(359, 277, "0", "%", "100", 18);
      vuDome(C, 520, 52, 125, 118, (m)=>m.out);
      kb("lmf", 471, 238, "LMF SPREAD"); sc(471, 277, "-100", "%", "100", 20);
      kb("stlvl", 583, 238, "LEVEL"); sc(583, 277, "-100", "%", "100", 20);
      kb("st", 695, 238, "PAN"); sc(695, 277, "L", "", "R", 14);
      vuDome(C, 803, 52, 125, 118, (m)=>m.inp);
      kb("mlvl", 815, 238, "LEVEL"); sc(815, 277, "-100", "", "100", 20);
      kb("m", 918, 238, "PAN"); sc(918, 277, "L", "", "R", 14);
      const led = C.deco("enled", 1024, 59, 13, 13), fl = (Q)=>{ led.classList.toggle("on", !!(Q.solo ?? false)); }; fl(C.P); C.refs.push(fl);
      C.tog("solo", "", 1031, 120, 50, 50, "ensolo"); C.tx("SOLO", 1031, 163, "enl");
      kb("g", 1031, 238, "GAIN"); sc(1031, 277, "-12", "dB", "12", 20);
    });
  }
  /* WING DIGITAL REVERB (GATED / REVERSE): afisajul cu LED-urile de intrare, numele pe LCD verde, cifrele rosii
     (ultimul buton miscat; la inceput DECAY / RISE), LO CUT, HIGH SHELV FREQ / GAIN si randul de jos */
  function wdrev(model, def, P, setP, reg){
    const gated = model === "GATED", all = def.sections.flatMap(s=>s[1]), par = (k)=> all.find(p=>p.key === k);
    let last = gated ? "dcy" : "rise";
    const setP2 = (k, v, f)=>{ last = k; setP(k, v, f); };
    return abFace(model, def, P, setP2, reg, "sk-fxwdr", 1096, 336, (C)=>{
      for (const [x, y] of [[18, 18], [1074, 18], [18, 314], [1074, 314]]) C.deco("plscr", x - 9, y - 9, 18, 18);
      C.deco("wdrdisp", 55, 24, 583, 143);
      C.tx("WING", 110, 95, "wdrlogo"); C.tx("DIGITAL REVERB", 110, 116, "wdrsub");
      const lv = [["CLIP", 3], ["0", 0], ["-3", -3], ["-6", -6], ["-10", -10], ["-15", -15], ["-20", -20], ["-30", -30]], leds = [];
      lv.forEach(([t, db], i)=>{ leds.push([db, C.deco("wdrled" + (i ? "" : " clip"), 158, 60 + i * 10, 12, 4)]); C.tx(t, 186, 63 + i * 10, "wdrls"); });
      C.mets.push((m)=>{ const x = m.inp ?? -120; for (const [db, l] of leds) l.classList.toggle("on", x >= db); });
      C.deco("wdrlcd", 220, 80, 223, 33, "<b>" + (gated ? "GATED REVERB" : "REVERSE REVERB") + "</b>");
      const red = C.deco("wdrseg", 448, 62, 172, 74, '<i class="gh">888</i><b class="n"></b><span class="un"></span>');
      const f = (Q)=>{ const p = par(last) || par("dcy"), v = +(Q[p.key] ?? p.def), u = String(p.unit || "").toUpperCase();
        let n = Number.isInteger(v) ? String(v) : v < 10 ? v.toFixed(2) : v < 1000 ? v.toFixed(0) : (v / 1000).toFixed(1);
        red.querySelector(".n").textContent = n; red.querySelector(".un").textContent = u === "S" ? "S" : u === "HZ" ? (v >= 1000 ? "K" : "") : u === "DB" ? "dB" : u === "MS" ? "MS" : "";
        red.title = p.label + ": " + WP.vtxt(p, v); };
      f(C.P); C.refs.push(f);
      const kn = (k, x, y, D, lbl, ly, lo, hi, w)=>{ C.tx(lbl, x, ly, "wdrl"); C.deco("wdrtk", x - D / 2 - 14, y - D / 2 - 14, D + 28, D + 28, wdrTicks(D + 28)); C.knob(k, x, y, D, "black");
        C.tx(lo, x - w, y + D / 2 + 22, "wdrs"); C.tx(hi, x + w, y + D / 2 + 22, "wdrs"); };
      kn("lc", 702, 98, 72, "LO CUT", 40, gated ? "20" : "10", gated ? "400" : "500", 30);
      C.deco("wdrln", 782, 12, 2, 148); C.deco("wdrln", 668, 177, 404, 2);
      C.tx("HIGH SHELV", 963, 40, "wdrl"); C.deco("wdrbr", 858, 40, 50, 8); C.deco("wdrbr r", 1018, 40, 4, 8);
      kn("hsf", 856, 115, 56, "FREQ", 58, gated ? "200" : "0.2", gated ? "20k" : "20", 26);
      kn("hsg", 1022, 115, 56, "GAIN", 58, "-30", "0", 26);
      const row = gated ? [["pdel", "PRE DELAY", 143, "0", "200"], ["dcy", "DECAY", 303, "0.14", "1"], ["att", "ATTACK", 465, "0", "30"], ["dens", "DENSITY", 622, "1", "50"], ["sprd", "SPREAD", 782, "0", "100"], ["diff", "DIFFUSE", 942, "1", "30"]]
        : [["pdel", "PRE DELAY", 143, "0", "200"], ["dcy", "DECAY", 303, "0.14", "1"], ["rise", "RISE", 465, "0", "50"], ["sprd", "SPREAD", 782, "0", "100"], ["diff", "DIFFUSE", 942, "1", "30"]];
      for (const [k, l, x, lo, hi] of row) kn(k, x, 266, 74, l, 200, lo, hi, 30);
    });
  }
  const wdrTicks = (S)=>{ let s = ""; const c = S / 2; for (let i = 0; i <= 10; i++){ const a = (-135 + 27 * i) * Math.PI / 180; s += `<line x1="${c + (c - 9) * Math.sin(a)}" y1="${c - (c - 9) * Math.cos(a)}" x2="${c + (c - 2) * Math.sin(a)}" y2="${c - (c - 2) * Math.cos(a)}"/>`; }
    return `<svg viewBox="0 0 ${S} ${S}">${s}</svg>`; };
  /* afisaj albastru cu cifre: numarul (cu 8-urile stinse in spate), numele si unitatea parametrului */
  function blueDisp(C, x, y, w, getKey, cls, nmOf){
    const d = C.deco("bpld " + (cls || ""), x, y, w, 82, '<i class="gh">88.88</i><b class="n"></b><span class="nm"></span><span class="un"></span>');
    let Pc = C.P;
    const f = (Q)=>{ Pc = Q; const p = C.par(getKey()); if (!p) return; const [n, u] = segTxt(p, Q[p.key] ?? p.def); d.querySelector(".n").textContent = n;
      d.querySelector(".nm").textContent = nmOf ? nmOf(p) : p.label.replace(/ /g, "").toUpperCase(); d.querySelector(".un").textContent = u; d.title = p.label + ": " + WP.vtxt(p, Q[p.key] ?? p.def); };
    f(C.P); C.refs.push(f);
    bindDyn(d, ()=>C.par(getKey()), ()=>{ const p = C.par(getKey()); return Pc[p.key] ?? p.def; }, (v)=>{ C.setP(getKey(), v, null); });
    return d;
  }

  /* DUAL FX (DEL/REV): afisajul DELAY (Time, Feedback, Level; HiCut) si REVERB (Input Delay / Direct, Decay;
     Size, PreDel, Damp, LoCut) */
  function delrev(model, def, P, setP, reg){
    let lastD = "time", lastR = "d2r", pickD = null, pickR = null;
    const setP2 = (k, v, f)=>{ if (["time", "feed", "dly"].includes(k)) lastD = k; if (["d2r", "i2r", "dcy"].includes(k)) lastR = k; setP(k, v, f); };
    return abFace(model, def, P, setP2, reg, "sk-fxbpl sk-fxdrv", 1096, 336, (C)=>{
      C.setP = setP2;
      C.deco("bplblue", 0, 246, 468, 90); C.deco("bplblue", 548, 246, 324, 90); C.deco("bplblue", 872, 0, 168, 336); C.deco("bplside", 1040, 0, 56, 336);
      C.tx("Dual", 65, 72, "bplogo"); C.tx("FX", 104, 102, "bpltag");
      blueDisp(C, 165, 37, 310, ()=>pickD || lastD); blueDisp(C, 540, 37, 310, ()=>pickR || lastR);
      C.tx("DELAY", 400, 167, "drvt"); C.tx("REVERB", 617, 167, "drvt"); C.tx("Input", 700, 262, "bpll");
      const pb = (k, t, x, y, side)=>{ const b = el("button", "abb bplbt", t); b.dataset.key = k; b.title = C.par(k).label + " (pe afișaj: trage sau rotița)";
        b.addEventListener("click", ()=>{ if (side === "D") pickD = pickD === k ? null : k; else pickR = pickR === k ? null : k;
          C.box.querySelectorAll("button.bplbt").forEach(x=>x.classList.toggle("on", x.dataset.key === pickD || x.dataset.key === pickR)); for (const f of C.refs) f(C.cur()); });
        return C.put(b, x, y, {w:56, h:28}); };
      let Pc = C.P; C.refs.push((Q)=>{ Pc = Q; }); C.cur = ()=>Pc;
      pb("fhc", "HiCut", 272, 167, "D"); pb("size", "Size", 912, 48, "R"); pb("pdel", "PreDel", 991, 48, "R"); pb("damp", "Damp", 912, 128, "R"); pb("rlc", "LoCut", 991, 128, "R");
      for (const [k, t, x] of [["time", "Time", 142], ["feed", "Feedback", 270], ["dly", "Level", 397], ["d2r", "Delay", 612], ["i2r", "Direct", 783], ["dcy", "Decay", 950]]){
        C.knob(k, x, 243, 70, "black"); C.tx(t, x, 297, "bpll"); }
    });
  }

  /* STEREO PITCH (PITCH): SEMI, CENTS si MS pe afisaj; Mix, cele trei butoane mari, HiCut / LoCut */
  function spitch(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxbpl sk-fxspt", 1096, 336, (C)=>{
      C.setP = setP;
      C.deco("bplblue", 336, 137, 216, 199); C.deco("bplblue", 892, 0, 120, 336);
      C.tx("Stereo", 80, 72, "bplogo"); C.tx("Pitch", 98, 102, "bpltag");
      C.deco("bpld sptwide", 165, 37, 685, 100);
      const NM = {semi:"SEMI", cent:"CENTS", dly:"MS"}, seg = (k, x, w)=> blueDisp(C, x, 45, w, ()=>k, "sptd", (p)=>NM[p.key]);
      seg("semi", 175, 225); seg("cent", 405, 225); seg("dly", 632, 214);
      C.tx("Mix", 147, 183, "bpll"); C.deco("sptdots", 99, 199, 96, 96, sptDots(96)); C.knob("mix", 147, 247, 66, "black"); C.tx("0", 120, 292, "bpll"); C.tx("100", 170, 292, "bpll dim");
      C.knob("semi", 335, 243, 80, "black"); C.tx("Pitch", 444, 247, "sptl"); C.knob("cent", 546, 243, 80, "black"); C.tx("Delay", 659, 247, "sptl"); C.knob("dly", 767, 243, 80, "black");
      C.tx("HiCut", 952, 24, "bpll"); C.deco("sptdots", 906, 54, 92, 92, sptDots(92)); C.knob("hc", 952, 100, 64, "black"); C.tx("200", 928, 130, "bpll"); C.tx("20k", 978, 130, "bpll dim");
      C.tx("LoCut", 952, 184, "bpll"); C.deco("sptdots", 906, 194, 92, 92, sptDots(92)); C.knob("lc", 952, 240, 64, "black"); C.tx("20", 928, 292, "bpll"); C.tx("400", 978, 292, "bpll dim");
    });
  }
  const sptDots = (S)=>{ let s = ""; const c = S / 2; for (let i = 0; i <= 8; i++){ const a = (-135 + 33.75 * i) * Math.PI / 180; s += `<circle cx="${c + (c - 3) * Math.sin(a)}" cy="${c - (c - 3) * Math.cos(a)}" r="2"/>`; }
    return `<svg viewBox="0 0 ${S} ${S}">${s}</svg>`; };
  /* DUAL PITCH (D-PITCH): partile A si B (DELAY, PAN, SEMITONES, CENTS, LEVEL), HI / LO CUT, LED-urile de iesire */
  function dpitch(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxplim sk-fxdp", 1096, 336, (C)=>{
      for (const [x, y] of [[26, 22], [1072, 22], [26, 312], [1072, 312]]) C.deco("plscr", x - 9, y - 9, 18, 18);
      C.tx("DUAL", 64, 120, "dplogo"); C.tx("PITCH", 89, 120, "dplogo2");
      const led = C.deco("dpled", 68, 217, 14, 14); led.classList.add("on");
      C.deco("dppwr", 42, 244, 66, 18, "<i>⏻</i><b>—</b>"); C.tx("POWER", 75, 277, "dps");
      for (const [x0, t, n] of [[150, "A", 1], [677, "B", 2]]){
        C.deco("dppanel", x0, 12, 380, 311); const o = x0 - 150;
        C.deco("dplcd", 167 + o, 38, 341, 34, '<b style="left:18px">DELAY</b><b style="right:30px">PAN</b>');
        C.deco("dplcd", 167 + o, 180, 341, 34, '<b style="left:4px">SEMITONES</b><b style="left:136px">CENTS</b><b style="right:18px">LEVEL</b>');
        C.tx(t, 337 + o, 121, "dpab");
        for (const [k, x, y] of [["dly", 217, 113], ["pan", 458, 113], ["semi", 217, 258], ["cent", 336, 258], ["lvl", 458, 258]]) C.knob(k + n, x + o, y, 70, "silver");
      }
      C.tx("HI CUT", 604, 22, "dps b"); C.knob("hc", 604, 58, 56, "silver"); C.tx("200", 580, 93, "dps"); C.tx("Hz", 604, 97, "dps"); C.tx("20K", 628, 93, "dps");
      C.tx("LO CUT", 604, 112, "dps b"); C.knob("lc", 604, 146, 56, "silver"); C.tx("20", 582, 184, "dps"); C.tx("Hz", 604, 188, "dps"); C.tx("400", 628, 184, "dps");
      C.deco("dpmet", 567, 198, 74, 125);
      const cols = ["r", "y", "y", "g", "g", "g"], dbs = [-1, -6, -12, -18, -30, -45], segs = [];
      for (let c = 0; c < 2; c++) for (let i = 0; i < 6; i++){ const s = C.deco("dpm " + cols[i], 578 + c * 30, 205 + i * 19, 20, 14); segs.push([dbs[i], s]); }
      C.mets.push((m)=>{ const x = m.out ?? -120; for (const [db, s] of segs) s.classList.toggle("on", x >= db); });
    });
  }
  /* DIMENSION CHORUS (DIMCRS): MODE (STEREO), OUTPUT dB, MIX (DRY), OFF / 1 / 2 / 3 / 4, POWER */
  function dimcrs(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxdim", 1096, 336, (C)=>{
      for (const [x, y] of [[18, 18], [1078, 18], [18, 52], [1078, 52], [18, 278], [1078, 278], [18, 314], [1078, 314]]) C.deco("dqscr", x - 8, y - 8, 16, 16);
      // MODE: IN MODE MONO / STEREO (LED galben = STEREO)
      const mp = C.par("in"), mb = el("button", "abb dimbt"); mb.dataset.key = "in"; let mv = C.P.in ?? mp.def;
      const ml = C.deco("dimled y", 91, 74, 12, 12); C.tx("STEREO", 136, 80, "dims");
      const ms = ()=>{ ml.classList.toggle("on", String(mv) === "STEREO"); mb.title = "MODE: " + mv; };
      mb.addEventListener("click", ()=>{ mv = String(mv) === "STEREO" ? "MONO" : "STEREO"; ms(); setP("in", mv, mb); });
      mb.setValue = (nv)=>{ mv = nv; ms(); }; ms(); reg("in", mb); C.put(mb, 120, 121, {w:86, h:50}); C.tx("MODE", 120, 164, "diml");
      const gr = C.deco("dimgrill", 82, 186, 84, 112); for (let i = 0; i < 9; i++){ const s = el("i"); s.style.top = (6 + i * 12) + "px"; gr.appendChild(s); }
      C.tx("OUTPUT", 261, 42, "diml"); C.tx("dB", 255, 62, "dims");
      const segs = [], mt = C.deco("dimmet", 241, 78, 30, 222);
      for (let i = 0; i < 18; i++){ const s = el("i"); mt.appendChild(s); segs.push(12 - i * (84 / 17)); }
      [["+12", 80], ["+6", 106], ["0", 132], ["-12", 159], ["-24", 185], ["-36", 211], ["-48", 237], ["-60", 263], ["-72", 289]].forEach(([t, y])=>C.tx(t, 292, y, "dims"));
      C.mets.push((m)=>{ const x = (m.out ?? -120); [...mt.children].forEach((s, i)=>s.classList.toggle("on", x >= segs[i])); });
      // MIX: DRY
      const dl = C.deco("dimled r", 396, 74, 12, 12); C.tx("DRY", 428, 80, "dims");
      C.tog("drysw", "", 422, 121, 86, 50, "dimbt"); C.tx("MIX", 422, 164, "diml");
      const fd = (Q)=>{ dl.classList.toggle("on", !!(Q.drysw ?? true)); }; fd(C.P); C.refs.push(fd);
      // OFF / 1 / 2 / 3 / 4
      const sws = ["sw1", "sw2", "sw3", "sw4"], cur = {}; for (const k of sws) cur[k] = !!(C.P[k] ?? C.par(k).def);
      const off = el("button", "abb dimsw off"); off.title = "OFF: toate oprite";
      const showOff = ()=> off.classList.toggle("on", sws.every(k=>!cur[k]));
      off.addEventListener("click", ()=>{ for (const k of sws) if (cur[k]){ cur[k] = false; setP(k, false, null); } showOff(); });
      C.put(off, 590, 121, {w:58, h:36}); C.tx("OFF", 590, 73, "diml");
      sws.forEach((k, i)=>{ const b = C.tog(k, "", 651 + i * 60, 121, 58, 36, "dimsw s" + (i + 1)); C.tx(String(i + 1), 651 + i * 60, 73, "diml");
        const f = (Q)=>{ cur[k] = !!(Q[k] ?? false); showOff(); }; C.refs.push(f); void b; });
      showOff();
      C.deco("dimled r on", 949, 74, 12, 12); C.tx("ON", 975, 80, "dims");
      C.deco("dimbt dimpw", 933, 96, 86, 50).title = "POWER: FX-ul e pornit (se oprește din INSERT)"; C.tx("POWER", 976, 164, "diml");
      C.deco("dimln", 750, 270, 275, 1); C.tx("DIMENSION", 888, 256, "dimlogo"); C.tx("CHORUS", 888, 279, "dimlogo2");
    });
  }
  /* DOUBLE VOCAL (DOUBLE): MODE (Tight / Loose / Group / Detune / Thick), MIX si SPREAD cu arcul portocaliu */
  function dbl(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxdbl", 1096, 336, (C)=>{
      C.deco("dblhead", 0, 0, 1096, 76); C.deco("dblicon", 0, 0, 76, 76, dblIcon()); C.tx("DOUBLE VOCAL", 287, 38, "dbltitle");
      const drag = (node, k, draw)=>{ const p = C.par(k); let v = C.P[k] ?? p.def;
        WP.bindValue(node, p, ()=>v, (nv)=>{ v = nv; draw(v); setP(k, nv, node); WP.bubble(node, p.label + "  " + WP.vtxt(p, v)); }, {onDrag:(x)=>{ if (!x) WP.bubble(null); }});
        node.dataset.key = k; node.tabIndex = 0; node.setValue = (nv)=>{ v = nv; draw(v); }; reg(k, node); draw(v); return ()=>v; };
      // MODE
      const mp = C.par("mode"), md = C.deco("dblmode", 125, 125, 140, 140, dblRings() + '<b></b><i></i>'), ptr = md.querySelector("i");
      const ang = (v)=> -120 + 60 * Math.max(0, mp.opts.indexOf(String(v)));
      drag(md, "mode", (v)=>{ ptr.style.transform = "rotate(" + ang(v) + "deg)"; md.title = "MODE: " + v; C.box.querySelectorAll(".dblopt").forEach(o=>o.classList.toggle("on", o.dataset.v === String(v))); });
      [["TIGHT", "Tight", 88, 246], ["LOOSE", "Loose", 87, 168], ["GROUP", "Group", 196, 117], ["DETUNE", "Detune", 310, 168], ["THICK", "Thick", 303, 246]].forEach(([v, t, x, y])=>{
        const o = C.tx(t, x, y, "dblopt"); o.dataset.v = v; if (String(C.P.mode ?? mp.def) === v) o.classList.add("on"); o.addEventListener("click", ()=>{ md.setValue(v); setP("mode", v, md); }); });
      C.tx("MODE", 196, 308, "dbll");
      // MIX / SPREAD: arcul gri, cel portocaliu pana la valoare, bara alba
      const arc = (k, x, lbl)=>{ const p = C.par(k), R = 58, S = 2 * R + 12, c = S / 2;
        const d = C.deco("dblarc", x - c, 205 - c, S, S, `<svg viewBox="0 0 ${S} ${S}"><path class="bg" d="${WM.arcPath(c, c, R, -135 * Math.PI / 180, 135 * Math.PI / 180)}"/><path class="va"/></svg><i></i>`);
        const va = d.querySelector(".va"), bar = d.querySelector("i");
        drag(d, k, (v)=>{ const u = WP.uOf(p, v), a = (-135 + 270 * u); va.setAttribute("d", u > 0.001 ? WM.arcPath(c, c, R, -135 * Math.PI / 180, a * Math.PI / 180) : ""); bar.style.transform = "rotate(" + a + "deg)"; d.title = p.label + ": " + WP.vtxt(p, v); });
        C.tx("0", x - 78, 266, "dbls"); C.tx("50", x, 128, "dbls"); C.tx("100", x + 77, 266, "dbls"); C.tx(lbl, x, 303, "dbll"); };
      arc("mix", 550, "MIX"); arc("sprd", 869, "SPREAD");
    });
  }
  const dblRings = ()=>{ let s = '<svg viewBox="0 0 140 140">'; for (let r = 0; r < 6; r++){ let d = ""; const R = 40 + r * 5;
      for (let i = 0; i <= 72; i++){ const a = i / 72 * 2 * Math.PI, rr = R + 2.2 * Math.sin(a * 10 + r * 1.3); d += (i ? "L" : "M") + (70 + rr * Math.sin(a)).toFixed(1) + " " + (70 - rr * Math.cos(a)).toFixed(1); }
      s += `<path d="${d}Z" style="opacity:${(1 - r * 0.13).toFixed(2)}"/>`; } return s + "</svg>"; };
  const dblIcon = ()=>{ let s = '<svg viewBox="0 0 76 76">'; for (let r = 0; r < 4; r++){ let d = ""; const R = 20 + r * 4;
      for (let i = 0; i <= 60; i++){ const a = i / 60 * 2 * Math.PI, rr = R + 1.6 * Math.sin(a * 9 + r); d += (i ? "L" : "M") + (38 + rr * Math.sin(a)).toFixed(1) + " " + (38 - rr * Math.cos(a)).toFixed(1); }
      s += `<path d="${d}Z"/>`; } return s + '<circle cx="38" cy="38" r="15"/></svg>'; };
  /* scala in jurul unui buton (liniute pe arc) */
  const evTicks = (S, n, r0, r1, a0, a1)=>{ let s = ""; const c = S / 2; a0 = a0 ?? -135; a1 = a1 ?? 135;
    for (let i = 0; i < n; i++){ const a = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180; s += `<line x1="${(c + r0 * Math.sin(a)).toFixed(1)}" y1="${(c - r0 * Math.cos(a)).toFixed(1)}" x2="${(c + r1 * Math.sin(a)).toFixed(1)}" y2="${(c - r1 * Math.cos(a)).toFixed(1)}"/>`; }
    return `<svg viewBox="0 0 ${S} ${S}"><circle cx="${c}" cy="${c}" r="${r1}" class="rim"/>${s}</svg>`; };
  const evIcon = (t)=> t === "lo" ? '<svg viewBox="0 0 24 12"><path d="M1 3H9C12 3 12 9 15 9H23"/></svg>' : t === "hi" ? '<svg viewBox="0 0 24 12"><path d="M1 9H9C12 9 12 3 15 3H23"/></svg>'
    : '<svg viewBox="0 0 24 12"><path d="M1 6H8"/><path d="M16 6H23"/><ellipse cx="12" cy="6" rx="4" ry="3.5"/></svg>';

  /* EVEN 84 (E84): GAIN, LOW / MID / HIGH cu inelul de frecventa (enum) in jurul butonului de castig, HI-Q, MIX */
  function e84(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxeven", 1096, 336, (C)=>{
      for (const [x, y] of [[18, 30], [1078, 30], [18, 306], [1078, 306]]) C.deco("dqscr", x - 8, y - 8, 16, 16);
      C.tx("GAIN", 143, 73, "evl"); C.deco("evtk", 81, 96, 124, 124, evTicks(124, 21, 46, 56)); C.knob("g", 143, 158, 62, "red");
      [["0", 143, 106], ["-10", 84, 148], ["+10", 205, 148], ["-20", 102, 213], ["+20", 185, 213], ["dB", 143, 233]].forEach(([t, x, y])=>C.tx(t, x, y, "evs"));
      // inelul de frecventa: trage / rotita / clic pe eticheta
      const ring = (k, x, lbls, angs)=>{ const p = C.par(k), d = C.deco("evring", x - 50, 108, 100, 100, '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="38" class="in"/></svg><i></i>'), ptr = d.querySelector("i");
        let v = C.P[k] ?? p.def; d.dataset.key = k; d.tabIndex = 0;
        const draw = ()=>{ const i = Math.max(0, p.opts.indexOf(String(v))); ptr.style.transform = "rotate(" + angs[i] + "deg)"; d.title = p.label + ": " + v;
          lb.forEach((l, j)=>l.classList.toggle("on", j === i)); };
        const lb = p.opts.map((o, i)=>{ const a = angs[i] * Math.PI / 180, t = C.tx(lbls[i], x + 66 * Math.sin(a), 158 - 66 * Math.cos(a), "evs evopt");
          t.addEventListener("click", ()=>{ v = o; draw(); setP(k, o, d); }); return t; });
        WP.bindValue(d, p, ()=>v, (nv)=>{ v = nv; draw(); setP(k, nv, d); WP.bubble(d, p.label + "  " + v); }, {onDrag:(x)=>{ if (!x) WP.bubble(null); }});
        d.setValue = (nv)=>{ v = nv; draw(); }; reg(k, d); draw(); };
      const band = (fk, gk, x, icon, name, unit, lbls, angs)=>{ C.deco("evic", x - 12, 66, 24, 12, evIcon(icon)); ring(fk, x, lbls, angs); C.knob(gk, x, 158, 54, "cyan");
        C.tx("−", x - 26, 220, "evs"); C.tx("+", x + 38, 220, "evs"); C.tx(unit, x, 233, "evs"); C.tx(name, x, 258, "evl"); };
      band("lf", "lg", 298, "lo", "LOW", "Hz", ["off", "35", "60", "110", "220"], [-115, -72, -38, 0, 45]);
      band("mf", "mg", 560, "bell", "MID", "kHz", ["off", "0.35", "0.7", "1.6", "3.2", "4.8", "7.2"], [-115, -80, -45, 0, 40, 75, 108]);
      band("hf", "hg", 721, "hi", "HIGH", "kHz", ["10", "12", "16", "off"], [-3, 38, 75, 112]);
      C.bset("mq", [["HIGH", "HI-Q", 415, 168, 58, 30]], "evbt");
      const hq = C.box.querySelector('button.evbt[data-key="mq"]'); hq.addEventListener("click", (e)=>{ if (String(C.cur().mq) === "HIGH"){ e.stopImmediatePropagation(); setP("mq", "LOW", null); } }, true);
      let Pc = C.P; C.refs.push((Q)=>{ Pc = Q; }); C.cur = ()=>Pc;
      C.tx("MIX", 870, 73, "evl"); C.deco("evtk", 808, 108, 124, 124, evTicks(124, 21, 46, 56, -135, 135)); C.knob("mix", 870, 170, 62, "grey");
      [["50", 851, 116], ["100", 942, 168], ["0", 845, 215], ["125", 918, 215], ["%", 880, 233]].forEach(([t, x, y])=>C.tx(t, x, y, "evs"));
      const eq = C.deco("evbt evdeco on", 971, 153, 58, 30, "EQ"); eq.title = "EQ: FX-ul e pornit (se oprește din INSERT)";
      C.tx("Even", 850, 305, "evlogo"); C.tx("84", 919, 310, "evsub");
    });
  }

  /* EVEN 88-FORMANT (E88): LOW, LOW MID, HIGH MID, HIGH cu scalele lor, HI-Q, LF / HF TYPE, MIX */
  function e88(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxeven", 1096, 336, (C)=>{
      for (const [x, y] of [[44, 22], [1052, 22], [44, 306], [1052, 306]]) C.deco("dqscr", x - 8, y - 8, 16, 16);
      const eq = C.deco("evbt evdeco on", 42, 48, 58, 30, "EQ"); eq.title = "EQ: FX-ul e pornit (se oprește din INSERT)";
      const kn = (k, x, y, kc, lbls)=>{ C.deco("evtk", x - 48, y - 48, 96, 96, evTicks(96, 11, 40, 47, -140, 140)); C.knob(k, x, y, 54, kc);
        if (lbls) lbls.forEach(([t, dx, dy])=>C.tx(t, x + dx, y + dy, "evs")); };
      const typ = (k, x, y, icon)=>{ const p = C.par(k), b = el("button", "abb evbt evtyp"); b.dataset.key = k; b.innerHTML = evIcon(icon); let v = C.P[k] ?? p.def;
        const s = ()=>{ b.classList.toggle("on", String(v) === "SHELV"); b.title = p.label + ": " + v; };
        b.addEventListener("click", ()=>{ v = String(v) === "SHELV" ? "BELL" : "SHELV"; s(); setP(k, v, b); }); b.setValue = (nv)=>{ v = nv; s(); }; s(); reg(k, b); C.put(b, x, y, {w:58, h:30}); };
      const hiq = (k, x, y)=>{ const p = C.par(k), b = el("button", "abb evbt", "HI-Q"); b.dataset.key = k; let v = C.P[k] ?? p.def;
        const s = ()=>{ b.classList.toggle("on", String(v) !== "LOW"); b.title = p.label + ": " + v; };
        b.addEventListener("click", ()=>{ v = String(v) === "LOW" ? p.opts[1] : "LOW"; s(); setP(k, v, b); }); b.setValue = (nv)=>{ v = nv; s(); }; s(); reg(k, b); C.put(b, x, y, {w:58, h:30}); };
      typ("lt", 71, 141, "lo"); typ("ht", 1030, 145, "hi");
      kn("lmq", 167, 108, "cyan", [["Q", 0, 47]]); C.deco("evic", 120, 146, 20, 10, evIcon("bell")); C.deco("evic", 196, 146, 20, 10, evIcon("bell"));
      kn("lmf", 353, 108, "cyan", [["120", -23, 47], ["330", -44, 5], ["570", -20, -38], ["940", 34, -38], ["1.4k", 55, 5], ["2k", 30, 47], ["Hz", 0, 52]]);
      kn("hmf", 553, 108, "blue", [["0.8", -25, 47], ["1.4", -49, 5], ["2.4", -23, -38], ["3.7", 24, -38], ["6.0", 46, 5], ["9.0", 22, 47], ["kHz", 0, 52]]);
      kn("hmq", 745, 108, "blue", [["Q", 0, 47]]);
      kn("mix", 915, 108, "grey"); C.tx("MIX", 915, 152, "evs");
      kn("lf", 68, 220, "black", [["33", -23, 48], ["73", -46, 2], ["120", -25, -40], ["200", 29, -40], ["300", 50, 2], ["440", 27, 48], ["Hz", 0, 50]]);
      hiq("lq", 168, 236); C.tx("LOW", 168, 275, "evl");
      kn("lg", 263, 215, "black", [["−", -20, 45], ["dB", 0, 47], ["+", 22, 45]]);
      kn("lmg", 447, 215, "cyan", [["−", -20, 45], ["dB", 0, 47], ["+", 22, 45]]); C.tx("LOW MID", 447, 296, "evl");
      kn("hmg", 648, 215, "blue", [["−", -20, 45], ["dB", 0, 47], ["+", 22, 45]]); C.tx("HIGH MID", 648, 296, "evl");
      kn("hg", 840, 215, "green", [["−", -20, 45], ["dB", 0, 47], ["+", 22, 45]]);
      hiq("hq", 936, 236); C.tx("HIGH", 936, 275, "evl");
      kn("hf", 1030, 220, "green", [["1.5", -26, 48], ["3.2", -46, 2], ["5.3", -23, -40], ["8", 24, -40], ["13", 46, 2], ["18", 24, 48], ["kHz", 0, 50]]);
      C.tx("Even", 850, 305, "evlogo"); C.tx("88-FORMANT", 965, 310, "evsub");
    });
  }
  /* VINTAGE ROOM (V-ROOM): 12 afisaje rosii (clic = il alege pentru butonul mare; trage / rotita = schimba direct),
     butonul mare, ADD, FREEZE, INPUTS / OUTPUTS */
  let vroomSel = "dcy";
  function vroom(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxvrm", 1096, 336, (C)=>{
      for (const [x, y] of [[18, 18], [1078, 18], [18, 300], [1078, 300]]) C.deco("dqscr", x - 8, y - 8, 16, 16);
      C.deco("vrmbox", 43, 28, 195, 277); C.tx("INPUTS", 90, 50, "vrml"); C.tx("dB", 142, 50, "vrms"); C.tx("OUTPUTS", 190, 50, "vrml");
      const cols = [], mk = (x)=>{ const c = C.deco("vrmmet", x - 12, 66, 24, 206); const s = []; for (let i = 0; i < 18; i++){ const e = el("i"); c.appendChild(e); s.push(e); } cols.push(s); };
      mk(83); mk(110); mk(177); mk(204);
      [["+12", 73], ["+6", 97], ["0", 121], ["-12", 145], ["-24", 169], ["-36", 193], ["-48", 217], ["-60", 241], ["-72", 267]].forEach(([t, y])=>C.tx(t, 142, y, "vrms"));
      [["L", 83], ["R", 110], ["L", 177], ["R", 204]].forEach(([t, x])=>C.tx(t, x, 284, "vrms"));
      const thr = (i)=> 12 - i * (84 / 17);
      C.mets.push((m)=>{ const v = [m.inp, m.inp, m.out, m.out]; cols.forEach((s, c)=>s.forEach((e, i)=>e.classList.toggle("on", (v[c] ?? -120) >= thr(i)))); });
      C.deco("vrmpanel", 248, 28, 810, 277);
      for (const [x, y, w, h] of [[256, 36, 182, 128], [256, 172, 182, 128], [666, 36, 188, 128], [860, 36, 190, 128], [666, 172, 188, 128], [860, 172, 190, 128]]) C.deco("vrmgrp", x, y, w, h);
      C.deco("vrmctr", 446, 30, 212, 272);
      const disps = [];
      let Pc = C.P; C.refs.push((Q)=>{ Pc = Q; });
      const disp = (k, x, y, w, unit, ux, lbl, lx)=>{ const p = C.par(k), d = C.deco("vrmd", x, y, w, 34, '<i class="gh"></i><b></b>'); d.dataset.key = k;
        if (unit) C.tx(unit, ux, y + 17, "vrmu"); C.deco("vrmlab", lx - 84, y + 40, 168, 22, "<span>" + lbl + "</span>");
        const f = (Q)=>{ const v = +(Q[k] ?? p.def); let t;
          if (k === "hc") t = (v / 1000).toFixed(2); else if (k === "lvl") t = v.toFixed(1); else if (["dcy", "lmult", "hmult"].includes(k)) t = v.toFixed(2); else t = String(Math.round(v));
          d.querySelector("b").textContent = t; d.querySelector(".gh").textContent = t.replace(/\d/g, "8"); d.title = p.label + ": " + WP.vtxt(p, v); };
        f(C.P); C.refs.push(f);
        bindDyn(d, ()=>p, ()=>Pc[k] ?? p.def, (v)=>setP(k, v, null));
        d.addEventListener("pointerdown", ()=>{ vroomSel = k; selShow(); });
        disps.push(d); };
      disp("pdel", 300, 42, 133, "MS", 285, "REV DELAY", 347); disp("dcy", 300, 108, 133, "S", 285, "DECAY", 347);
      disp("size", 300, 180, 133, "", 0, "ROOM SIZE", 347); disp("dens", 300, 244, 133, "", 0, "DENSITY", 347);
      disp("lmult", 673, 42, 133, "", 0, "LOW MULTIPLY", 760); disp("hmult", 673, 108, 133, "", 0, "HIGH MULTIPLY", 760);
      disp("lc", 866, 42, 140, "Hz", 1024, "LOW CUT", 955); disp("hc", 866, 108, 140, "kHz", 1024, "HIGH CUT", 955);
      disp("erl", 673, 180, 133, "MS", 830, "ER DELAY L", 760); disp("err", 673, 244, 133, "MS", 830, "ER DELAY R", 760);
      disp("erlvl", 866, 180, 140, "%", 1024, "ER LEVEL", 955); disp("lvl", 866, 244, 140, "dB", 1024, "LEVEL", 955);
      const selShow = ()=> disps.forEach(d=>d.classList.toggle("sel", d.dataset.key === vroomSel));
      selShow();
      C.tx("VINTAGE", 553, 40, "vrmlogo"); C.tx("ROOM", 553, 60, "vrmlogo"); C.tx("-", 508, 98, "vrmpm"); C.tx("+", 601, 98, "vrmpm");
      // butonul mare: schimba afisajul ales
      const jog = C.deco("vrmjog", 498, 85, 110, 110, "<i></i>"), jp = jog.querySelector("i"); jog.tabIndex = 0; jog.title = "Butonul mare: schimbă afișajul ales (clic pe un afișaj)";
      let rot = 0; const step = (dir)=>{ const p = C.par(vroomSel), n = p.n || 101, v = Pc[vroomSel] ?? p.def, nv = WP.vOf(p, WP.uOf(p, v) + dir / (n - 1)); rot += dir * 12; jp.style.transform = "rotate(" + rot + "deg)"; if (String(nv) !== String(v)) setP(vroomSel, nv, null); };
      let dy = null, acc = 0;
      jog.addEventListener("pointerdown", (e)=>{ e.preventDefault(); try{ jog.setPointerCapture(e.pointerId); }catch(_){} dy = e.clientY; acc = 0; });
      jog.addEventListener("pointermove", (e)=>{ if (dy === null) return; acc += dy - e.clientY; dy = e.clientY; while (Math.abs(acc) >= 6){ step(Math.sign(acc)); acc -= 6 * Math.sign(acc); } });
      jog.addEventListener("pointerup", ()=>{ dy = null; }); jog.addEventListener("pointercancel", ()=>{ dy = null; });
      jog.addEventListener("wheel", (e)=>{ e.preventDefault(); step(e.deltaY < 0 ? 1 : -1); }, {passive:false});
      jog.addEventListener("keydown", (e)=>{ if (e.key === "ArrowUp" || e.key === "ArrowRight"){ e.preventDefault(); step(1); } if (e.key === "ArrowDown" || e.key === "ArrowLeft"){ e.preventDefault(); step(-1); } });
      const btn = (k, t, x)=>{ C.tog(k, t, x, 262, 76, 34, "vrmbt"); const l = C.deco("vrmled", x - 36, 234, 8, 8); const f = (Q)=>l.classList.toggle("on", !!(Q[k] ?? false)); f(C.P); C.refs.push(f); C.deco("vrmbtbox", x - 41, 232, 82, 64); };
      btn("add", "ADD", 500); btn("frz", "FREEZE", 602);
    });
  }

  /* SPRING REVERB: fereastra cu arcurile (stralucesc cu iesirea), DECAY, DENSITY, BASS, TREBLE */
  function spring(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxspr", 1096, 336, (C)=>{
      C.deco("sprwood", 0, 0, 55, 336); C.deco("sprwood r", 1041, 0, 55, 336); C.deco("sprplate", 55, 0, 986, 336);
      C.deco("sprlab", 740, 32, 200, 25, "<i></i><span>Spring Reverb</span>");
      for (const x of [133, 962]) C.deco("plscr", x - 9, 119, 18, 18);
      const w = C.deco("sprwin", 156, 72, 784, 111, "<canvas></canvas>"), cv = w.querySelector("canvas"); let glow = 0, ph = 0;
      const draw = ()=>{ if (!cv.isConnected || !cv.clientWidth) return; const {g, W, H} = WM.prepCanvas(cv, cv.clientHeight);
        g.clearRect(0, 0, W, H); const cx = W * 0.6, rg = g.createRadialGradient(cx, H / 2, 10, cx, H / 2, W * 0.45);
        rg.addColorStop(0, "rgba(20,190,60," + (0.35 + 0.5 * glow).toFixed(2) + ")"); rg.addColorStop(1, "rgba(0,30,20,0)"); g.fillStyle = rg; g.fillRect(0, 0, W, H);
        g.strokeStyle = "rgba(60,230,90,0.75)"; g.lineWidth = 0.9;
        const n = 44; for (let i = 0; i < n; i++){ const x0 = 10 + i * (W - 20) / n, wob = Math.sin(ph + i * 0.35) * glow * 4; g.beginPath();
          g.moveTo(x0 + wob, 4); g.bezierCurveTo(x0 - 12 + wob, H * 0.3, x0 + 18 - wob, H * 0.55, x0 + 4, H - 4); g.stroke(); } };
      C.mets.push((m)=>{ const db = m.out ?? -120; glow = glow * 0.8 + Math.max(0, Math.min(1, (db + 50) / 50)) * 0.2; ph += 0.25; draw(); });
      requestAnimationFrame(draw);
      const kb = (k, lbl, lx, x, lo, mid, hi)=>{ C.tx(lbl, lx, 262, "sprl"); C.knob(k, x, 262, 64, "white"); C.tx(lo, x - 22, 306, "sprs"); if (mid) C.tx(mid, x, 309, "sprs"); C.tx(hi, x + 20, 306, "sprs"); };
      kb("dcy", "DECAY", 144, 228, "1.5", "s", "6"); kb("dens", "DENSITY", 376, 463, "min", "", "max"); kb("low", "BASS", 614, 700, "min", "", "max"); kb("high", "TREBLE", 858, 936, "min", "", "max");
    });
  }
  /* pedale: cablu, comutator de picior, pedala de filtre (LO CUT / HI CUT) */
  const pdCable = (C, x, y, w, h, cls)=>{ C.deco("pdcable " + (cls || ""), x, y, w, h, `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="M${w * 0.15} 6 C${w * 0.05} ${h * 0.3} ${w * 0.95} ${h * 0.25} ${w * 0.85} ${h / 2} S${w * 0.1} ${h * 0.8} ${w * 0.2} ${h - 6}"/></svg>`); };
  const pdFoot = (C, x, y, lbl, cls)=>{ C.deco("pdfoot", x - 20, y - 20, 40, 40, "<i></i>"); if (lbl) C.tx(lbl, x, y + 30, "pdfl " + (cls || "")); };
  function pdFilter(C, x0, title, lo, hi){
    C.deco("pdfilt", x0, 0, 196, 336); C.deco("pdfrim", x0 + 8, 8, 180, 320);
    const lc = x0 + 54, hc = x0 + 140;
    C.tx("LO CUT", lc, 36, "pdfk"); C.knob("lc", lc, 78, 58, "black"); C.tx(lo[0], lc - 20, 114, "pdfs"); C.tx("Hz", lc, 118, "pdfs"); C.tx(lo[1], lc + 22, 114, "pdfs");
    C.tx("HI CUT", hc, 36, "pdfk"); C.knob("hc", hc, 78, 58, "black"); C.tx(hi[0], hc - 22, 114, "pdfs"); C.tx("Hz", hc, 118, "pdfs"); C.tx(hi[1], hc + 22, 114, "pdfs");
    C.deco("pdfled", x0 + 72, 152, 16, 16); C.tx("filter", x0 + 100, 186, "pdflogo"); pdFoot(C, x0 + 98, 245, "RESET", "d"); C.tx("OUT", x0 + 18, 262, "pdvert d");
    C.deco("pdfname", x0 + 10, 302, 176, 28, "<span>" + title + "</span>");
  }

  /* SHIMMER: pedala Shimmer (SHIMMER, SHINE), WING REVERB (PRE DELAY pe afisaj, DECAY, SIZE, DAMPING), TWIN FILTER */
  function shimmer(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxpdl", 1096, 336, (C)=>{
      C.deco("pdwood", 0, 0, 1096, 336);
      C.deco("shped", 0, 0, 255, 336);
      C.knob("shim", 72, 72, 66, "black"); C.knob("shine", 185, 72, 66, "black");
      for (const x of [72, 185]){ C.tx("min", x - 23, 117, "pdfl"); C.tx("max", x + 23, 117, "pdfl"); }
      C.tx("SHIMMER", 72, 140, "pdfl"); C.tx("SHINE", 185, 140, "pdfl"); C.deco("shled", 120, 161, 14, 14); C.tx("Shimmer", 125, 198, "shlogo");
      pdFoot(C, 127, 240, "BYPASS"); C.tx("TRANSFORM OUT", 242, 240, "pdvert");
      pdCable(C, 268, 30, 46, 270, "cab");
      C.deco("shrev", 318, 0, 452, 336);
      const dsp = C.deco("shdisp", 367, 48, 120, 46, '<i class="gh">888</i><b></b>'); let Pc = C.P;
      const f = (Q)=>{ Pc = Q; const v = Math.round(+(Q.pdel ?? 100)); dsp.querySelector("b").textContent = String(v); dsp.title = "PRE DELAY: " + v + " ms"; }; f(C.P); C.refs.push(f);
      bindDyn(dsp, ()=>C.par("pdel"), ()=>Pc.pdel ?? C.par("pdel").def, (v)=>setP("pdel", v, null));
      C.knob("pdel", 605, 72, 46, "black"); C.tx("PRE DELAY", 688, 72, "pdwl");
      for (const [k, t, x] of [["dcy", "DECAY", 400], ["size", "SIZE", 544], ["damp", "DAMPING", 688]]){ C.knob(k, x, 215, 66, "black"); C.tx(t, x, 265, "pdwl"); }
      C.tx("W I N G   R E V E R B", 650, 303, "shwr");
      pdCable(C, 790, 100, 100, 170, "cab");
      pdFilter(C, 893, "TWIN FILTER", ["25", "250"], ["500", "7k"]);
    });
  }

  /* CHORUS: pedala MODULATOR (SPEED, WAVE, SPREAD, PHASE), CHORUS (DELAY / DEPTH L si R, MIX), FILTER WING */
  function chorus(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxpdl", 1096, 336, (C)=>{
      C.deco("pdwood", 0, 0, 1096, 336);
      C.deco("chmod", 0, 0, 362, 336); C.deco("chmodtop", 6, 6, 350, 150); C.deco("chexp", 8, 168, 122, 160); C.tx("MODULATOR", 245, 315, "chmodn"); C.tx("CV OUT", 350, 292, "pdvert w");
      C.tx("SPEED", 65, 35, "chml"); C.knob("spd", 65, 85, 58, "black"); C.tx("0.05", 40, 130, "chms"); C.tx("Hz", 65, 132, "chms"); C.tx("5", 90, 130, "chms");
      C.tx("WAVE", 153, 48, "chml"); C.knob("wave", 153, 100, 42, "silver"); C.tx("∿", 140, 130, "chms"); C.tx("⋀⋀", 167, 130, "chms");
      C.tx("SPREAD", 222, 48, "chml"); C.knob("sprd", 222, 100, 42, "silver"); C.tx("0", 208, 130, "chms"); C.tx("100", 238, 130, "chms");
      C.tx("PHASE", 295, 48, "chml"); C.knob("phase", 295, 100, 42, "silver"); C.tx("0", 281, 130, "chms"); C.tx("180", 311, 130, "chms");
      pdCable(C, 375, 40, 46, 260, "cab");
      C.deco("chped", 425, 0, 358, 336); C.deco("chfr", 473, 35, 97, 180); C.deco("chfr", 648, 35, 97, 180);
      C.tx("L", 521, 22, "chl"); C.tx("R", 697, 22, "chl"); C.tx("DELAY", 609, 47, "chl"); C.tx("DEPTH", 609, 205, "chl");
      for (const [s, x] of [["l", 521], ["r", 697]]){ C.knob("dly" + s, x, 78, 54, "black"); C.tx("5", x - 18, 111, "chs"); C.tx("ms", x, 114, "chs"); C.tx("50", x + 20, 111, "chs");
        C.knob("dep" + s, x, 165, 54, "black"); C.tx("MIN", x - 20, 207, "chs"); C.tx("%", x, 210, "chs"); C.tx("MAX", x + 22, 207, "chs"); }
      C.deco("chmix", 588, 70, 42, 14, "<span>MIX</span>"); C.knob("mix", 609, 117, 50, "black"); C.tx("DRY", 583, 158, "chs"); C.tx("WET", 635, 158, "chs");
      C.tx("CHORUS", 609, 247, "chlogo"); pdFoot(C, 609, 290, "BYPASS", "d"); C.tx("CV IN", 442, 62, "pdvert d"); C.tx("IN", 762, 250, "pdvert d");
      pdCable(C, 790, 120, 100, 120, "cab");
      pdFilter(C, 893, "FILTER WING", ["20", "400"], ["20", "20K"]);
    });
  }

  /* FLANGER: pedala FEEDBACK (FEED LC / HC, FEEDBACK), STEREO Flanger (DELAY, DEPTH L / R, SPEED, PHASE, DRY / WET), TWIN FILTER */
  function flanger(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxpdl", 1096, 336, (C)=>{
      C.deco("pdwood", 0, 0, 1096, 336);
      C.deco("flgrn", 55, 0, 203, 336); C.deco("flgrnb", 55, 268, 203, 68);
      C.tx("FEED LC", 110, 40, "pdfl"); C.knob("flc", 105, 90, 60, "black"); C.tx("20", 82, 136, "pdfl"); C.tx("Hz", 105, 142, "pdfl"); C.tx("400", 130, 136, "pdfl");
      C.tx("FEED HC", 207, 40, "pdfl"); C.knob("fhc", 205, 90, 60, "black"); C.tx("200", 180, 136, "pdfl"); C.tx("Hz", 205, 142, "pdfl"); C.tx("20k", 230, 136, "pdfl");
      C.tx("FEEDBACK", 162, 162, "pdfl"); C.knob("feed", 160, 210, 62, "black"); C.tx("-90", 136, 255, "pdfl"); C.tx("%", 160, 260, "pdfl"); C.tx("90", 184, 255, "pdfl");
      pdFoot(C, 155, 297); C.tx("RESET", 215, 296, "pdfl dim");
      C.deco("flplug", 258, 66, 70, 34); C.deco("flplug", 258, 194, 70, 34);
      C.deco("flped", 333, 0, 450, 336); C.deco("flfr", 380, 20, 350, 125); C.deco("flfr", 380, 195, 350, 125);
      C.tx("FEED IN", 350, 90, "pdvert d"); C.tx("OUT", 350, 222, "pdvert d"); C.tx("IN", 764, 60, "pdvert d");
      const kk = (k, x, y, lo, u, hi, lbl)=>{ C.knob(k, x, y, 62, "white"); C.tx(lo, x - 24, y + 41, "chs"); C.tx(u, x, y + 44, "chs"); C.tx(hi, x + 24, y + 41, "chs"); C.tx(lbl, x, y + 60, "fll"); };
      kk("dlyl", 433, 70, "0.5", "ms", "20", "DELAY L"); kk("depl", 551, 70, "0", "%", "100", "DEPTH L"); kk("spd", 672, 70, "0.05", "Hz", "5", "SPEED");
      kk("dlyr", 433, 243, "0.5", "ms", "20", "DELAY R"); kk("depr", 551, 243, "0", "%", "100", "DEPTH R"); kk("phase", 672, 243, "0", "", "180", "PHASE");
      C.knob("mix", 485, 170, 54, "black"); C.tx("DRY", 443, 183, "fll"); C.tx("WET", 533, 183, "fll");
      C.tx("STEREO", 676, 156, "flst"); C.tx("Flanger", 636, 176, "fllogo");
      pdCable(C, 793, 40, 40, 240, "cab");
      pdFilter(C, 826, "TWIN FILTER", ["20", "400"], ["200", "20k"]);
    });
  }
  /* etichete pe care se poate da clic (pozitiile unui selector: FACTOR, MODE) */
  const clickLbl = (C, k, items, cls)=>{ const out = []; let Pc = C.P;
    for (const [v, t, x, y] of items){ const e = C.tx(t, x, y, "abclk " + (cls || "")); e.dataset.v = String(v); e.addEventListener("click", ()=>C.setPk(k, v)); out.push(e); }
    const f = (Q)=>{ Pc = Q; const cur = String(Q[k] ?? C.par(k).def); out.forEach(e=>e.classList.toggle("on", e.dataset.v === cur)); }; f(C.P); C.refs.push(f); return out; };

  /* WING TAPE-ECHO (TAPE-DL): TIME, SUSTAIN, cele doua VU-uri, bobinele, POWER, DRIVE, FLUTTER */
  function tapedl(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxted", 1096, 336, (C)=>{
      C.deco("tedframe", 22, 22, 1053, 300); C.tx("WING TAPE-ECHO", 205, 42, "tedtitle"); C.deco("tedgreen", 55, 78, 987, 222);
      const kk = (k, x, lbl, lo, u, hi)=>{ C.tx(lbl, x, 130, "tedl"); C.knob(k, x, 193, 96, "silverb"); C.tx(lo, x - 32, 266, "teds"); C.tx(u, x, 270, "teds"); C.tx(hi, x + 34, 266, "teds dim"); };
      kk("time", 143, "TIME", "60", "MS", "650"); kk("sust", 303, "SUSTAIN", "MIN", "%", "MAX"); kk("drv", 793, "DRIVE", "MIN", "%", "MAX"); kk("wf", 952, "FLUTTER", "MIN", "%", "MAX");
      C.deco("tedmod", 398, 95, 300, 195);
      const vus = [vuArc(C, 402, 100, 139, 68), vuArc(C, 556, 100, 139, 68)];
      C.mets.push((m)=>{ vus[0](m.inp); vus[1](m.out); });
      C.deco("tedled", 425, 224, 16, 16);
      const reels = [C.deco("tedreel", 470, 187, 70, 70, "<i></i>"), C.deco("tedreel", 548, 187, 70, 70, "<i></i>")]; let rr = 0;
      C.mets.push((m)=>{ rr += 4 + (C.cur ? 0 : 0); reels.forEach(r=>{ r.querySelector("i").style.transform = "rotate(" + rr + "deg)"; }); });
      C.tx("POWER", 655, 204, "tedl s"); C.deco("tedpwr", 645, 220, 20, 34, "<i></i>").title = "POWER: FX-ul e pornit (se oprește din INSERT)";
    });
  }
  /* VU mic cu arc verde / rosu (TAPE-ECHO) */
  function vuArc(C, x, y, w, h){
    const d = C.deco("vuarc", x, y, w, h, "<canvas></canvas>"), cv = d.querySelector("canvas"); let lvl = -30;
    const draw = ()=>{ if (!cv.isConnected || !cv.clientWidth) return; const {g, W, H} = WM.prepCanvas(cv, cv.clientHeight); g.clearRect(0, 0, W, H);
      const cx = W * 0.32, cy = H * 1.35, r = H * 1.05, a = (db)=> (-12 + 70 * Math.min(1, Math.max(0, (db + 20) / 23))) * Math.PI / 180;
      g.lineWidth = 7; g.strokeStyle = "#2ab88a"; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2 + a(-20), -Math.PI / 2 + a(0)); g.stroke();
      g.strokeStyle = "#e84a5a"; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2 + a(0), -Math.PI / 2 + a(3)); g.stroke();
      g.fillStyle = "#2ab88a"; g.font = "bold 9px system-ui"; g.textAlign = "center"; g.fillText("VU", W * 0.45, H * 0.85);
      const t = a(lvl); g.strokeStyle = "#ddd"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r * 1.08 * Math.sin(t), cy - r * 1.08 * Math.cos(t)); g.stroke(); };
    requestAnimationFrame(draw);
    return (db)=>{ lvl = lvl * 0.7 + Math.max(-25, (db ?? -120) + 18) * 0.3; draw(); };
  }

  /* OIL CAN: TIME, SUSTAIN, WOBBLE, TONE */
  function oilcan(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxoil", 1096, 336, (C)=>{
      C.deco("oilframe", 0, 0, 1096, 336); C.deco("oilplate", 50, 12, 1000, 310); C.deco("oilband", 50, 88, 1000, 182);
      C.deco("oillogo", 412, 26, 292, 56, "<span>OIL</span><i></i><span>CAN</span>");
      for (const [k, t, x] of [["time", "TIME", 196], ["sust", "SUSTAIN", 448], ["wb", "WOBBLE", 652], ["tone", "TONE", 903]]){
        C.tx(t, x, 101, "oill"); C.knob(k, x, 183, 128, "silverb"); C.tx("MIN.", x - 40, 263, "oils"); C.tx("MAX.", x + 38, 263, "oils"); }
      C.deco("oilbadge", 873, 274, 110, 34, "<span>Wing - echo</span>");
    });
  }

  /* BBD DELAY: cablurile IN / OUT, FEEDBACK, DELAY */
  function bbd(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxpdl sk-fxbbd", 1096, 336, (C)=>{
      C.deco("pdwood", 0, 0, 470, 336);
      for (const y of [48, 248]){ C.deco("bbdcab", 0, y - 9, 200, 18); C.deco("bbdplug", 190, y - 21, 240, 42); C.deco("bbdjack", 430, y - 14, 46, 28); }
      C.deco("bbdped", 470, 0, 626, 336); C.deco("bbdrim", 515, 12, 485, 308);
      C.tx("IN", 495, 72, "pdvert w"); C.tx("OUT", 495, 262, "pdvert w");
      C.tx("FEEDBACK", 607, 110, "bbdl"); C.knob("fb", 607, 165, 84, "black"); C.tx("MIN", 580, 227, "bbds"); C.tx("MAX", 633, 227, "bbds");
      C.tx("DELAY", 767, 110, "bbdl"); C.knob("dly", 767, 165, 84, "black"); C.tx("MIN", 740, 227, "bbds"); C.tx("MAX", 793, 227, "bbds");
      C.tx("BBD", 866, 170, "pdvert bbd1"); C.tx("DELAY", 896, 170, "pdvert bbd2");
      C.deco("bbdled", 931, 161, 14, 14); pdFoot(C, 990, 168);
      for (const y of [72, 272]) C.deco("plscr", 1046, y - 9, 18, 18);
    });
  }

  /* ULTRATAP (TAP-DL): STEREO, FILTER, DELAY (TIME pe afisaj, FACTOR, PRE DELAY), TRIM / BALANCE cu repetitiile */
  function ultratap(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxutp", 1096, 336, (C)=>{
      C.setPk = (k, v)=>setP(k, v, null);
      for (const [x, y] of [[18, 18], [1078, 18], [18, 318], [1078, 318]]) C.deco("dqscr", x - 8, y - 8, 16, 16);
      C.deco("utstrip", 52, 82, 26, 76); C.tx("ULTRATAP", 64, 222, "pdvert utv"); C.deco("utbox", 16, 148, 98, 22, "<span>DELAY</span>");
      const fr = (x, y, w, h, t)=>{ C.deco("utfr", x, y, w, h); if (t) C.tx(t, x + w / 2, y, "utft"); };
      fr(137, 18, 208, 130, "STEREO"); fr(355, 18, 210, 130, "FILTER"); fr(137, 160, 431, 160, "DELAY"); fr(582, 18, 475, 302, "TRIM / BALANCE");
      const kk = (k, x, y, D, kn, lbl, lo, u, hi)=>{ if (lbl) C.tx(lbl, x, y - D / 2 - 14, "utl"); C.knob(k, x, y, D, kn); if (lo) C.tx(lo, x - D / 2 + 4, y + D / 2 + 8, "uts"); if (u) C.tx(u, x, y + D / 2 + 14, "uts"); if (hi) C.tx(hi, x + D / 2 - 4, y + D / 2 + 8, "uts"); };
      kk("wid", 185, 88, 60, "orange", "WIDTH", "-100", "", "100"); kk("diff", 292, 88, 60, "orange", "DIFFUSION", "0", "", "100");
      kk("lc", 408, 88, 60, "yellow", "LO CUT", "20", "Hz", "400"); kk("hc", 512, 88, 60, "yellow", "HI CUT", "200", "Hz", "20k");
      C.tx("TIME", 168, 186, "utl"); const td = C.deco("utdisp", 186, 172, 68, 28, '<i class="gh">8888</i><b></b>'); C.tx("ms", 266, 186, "uts");
      let Pc = C.P; const ft = (Q)=>{ Pc = Q; const v = Math.round(+(Q.time ?? 300)); td.querySelector("b").textContent = String(v); td.title = "TIME: " + v + " ms"; }; ft(C.P); C.refs.push(ft);
      bindDyn(td, ()=>C.par("time"), ()=>Pc.time ?? C.par("time").def, (v)=>setP("time", v, null));
      kk("time", 207, 252, 80, "black", "", "1", "", "2000");
      C.tx("FACTOR", 358, 186, "utl"); C.knob("fact", 358, 247, 76, "black");
      clickLbl(C, "fact", [["1", "1", 358, 201], ["3/4", "3/4", 322, 213], ["5/4", "5/4", 396, 213], ["2/3", "2/3", 304, 240], ["4/3", "4/3", 413, 240], ["1/2", "1/2", 306, 270], ["3/2", "3/2", 411, 270], ["1/3", "1/3", 332, 298], ["2", "2", 384, 298]], "uts");
      kk("pdel", 494, 250, 66, "black", "PRE DELAY", "0", "ms", "500");
      const gr = C.deco("utgraph", 605, 38, 432, 122, "<canvas></canvas>"), cv = gr.querySelector("canvas");
      const draw = ()=>{ if (!cv.isConnected || !cv.clientWidth) return; const {g, W, H} = WM.prepCanvas(cv, cv.clientHeight); g.clearRect(0, 0, W, H);
        g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 1; for (let i = 1; i < 8; i++){ g.beginPath(); g.moveTo(i * W / 8, 0); g.lineTo(i * W / 8, H); g.stroke(); } for (let i = 1; i < 4; i++){ g.beginPath(); g.moveTo(0, i * H / 4); g.lineTo(W, i * H / 4); g.stroke(); }
        const n = Math.round(+(Pc.rep ?? 4)), sl = +(Pc.slp ?? -3), mode = String(Pc.mode ?? "MOVE"), base = H * 0.5;
        g.strokeStyle = "#9a9a9a"; g.beginPath(); g.moveTo(6, base); g.lineTo(W - 6, base); g.stroke(); g.beginPath(); g.moveTo(6, base - 8); g.lineTo(6, base + 8); g.stroke();
        for (let i = 0; i < n; i++){ const x = 6 + (i + 1) * (W - 12) / n, db = sl * (n > 1 ? (i / (n - 1) - 0.5) * 2 : 0), off = mode === "SPREAD" ? (i % 2 ? 1 : -1) * 0.2 : mode === "FOCUS" ? -0.15 : mode === "JUMP" ? (i % 3 === 1 ? 0.25 : 0) : 0;
          const y = base - (db / 6) * H * 0.38 - off * H * 0.4; g.strokeStyle = "#9a9a9a"; g.beginPath(); g.moveTo(x, base); g.lineTo(x, y); g.stroke(); g.fillStyle = "#e8d81a"; g.fillRect(x - 4, y - 4, 8, 8); } };
      C.refs.push(()=>requestAnimationFrame(draw)); requestAnimationFrame(draw);
      C.tx("REPEATS", 676, 180, "utl"); C.knob("rep", 676, 250, 76, "black");
      for (let i = 1; i <= 16; i++){ const a = (-140 + 280 * (i - 1) / 15) * Math.PI / 180; const e = C.tx(String(i), 676 + 56 * Math.sin(a), 250 - 56 * Math.cos(a), "uts abclk"); e.addEventListener("click", ()=>setP("rep", i, null)); }
      C.knob("mode", 837, 250, 70, "black");
      clickLbl(C, "mode", [["JUMP", "JUMP", 797, 207], ["FOCUS", "FOCUS", 883, 207], ["MOVE", "MOVE", 797, 290], ["SPREAD", "SPREAD", 887, 290]], "utl");
      kk("slp", 985, 250, 66, "black", "SLOPE", "-6", "dB", "6");
    });
  }
  /* modulele comune ale PHASER / TREMOLO: sina albastra, LFO (SPEED, PHASE L/R, SHAPE), ENVELOPE (ATTACK, HOLD, RELEASE + graficul) */
  const mdRail = (C, x, w)=>{ C.deco("mdrail", x, 0, w, 336); C.deco("mdrailin", x + (w - 40) / 2, 40, 40, 260, "<i></i>"); };
  function mdLfo(C, x0, phLbl){
    C.deco("mdlfo", x0, 0, 179, 336); C.tx("LFO", x0 + 152, 25, "mdlfot");
    C.knob("spd", x0 + 52, 72, 52, "black"); C.tx("SPEED", x0 + 118, 72, "mdl"); C.tx("0.05", x0 + 30, 108, "mds"); C.tx("Hz", x0 + 52, 114, "mds"); C.tx("5", x0 + 74, 108, "mds");
    C.tx("PHASE", x0 + 42, 168, "mdl"); C.tx("L/R", x0 + 34, 182, "mdl"); C.knob("phase", x0 + 118, 170, 62, "black"); C.tx(phLbl, x0 + 98, 213, "mds"); C.tx("180°", x0 + 142, 213, "mds");
    C.tx("∿", x0 + 52, 218, "mds"); C.knob("wave", x0 + 52, 262, 52, "black"); C.tx("SHAPE", x0 + 120, 262, "mdl"); C.tx("⋀⋀", x0 + 30, 298, "mds"); C.tx("⊓⊔", x0 + 76, 298, "mds");
  }
  function mdEnv(C, x0, hmax){
    C.deco("mdenv", x0, 0, 273, 336); C.tx("ENVELOPE", x0 + 125, 65, "mdenvt");
    const gd = C.deco("mdenvg", x0 + 37, 85, 178, 100, "<canvas></canvas>"), cv = gd.querySelector("canvas"); let Pc = C.P;
    const draw = ()=>{ if (!cv.isConnected || !cv.clientWidth) return; const {g, W, H} = WM.prepCanvas(cv, cv.clientHeight); g.clearRect(0, 0, W, H);
      const lu = (v, a, b)=> Math.log(v / a) / Math.log(b / a), a = lu(+(Pc.att ?? 20), 10, 1000), h = lu(+(Pc.hld ?? 50), 10, hmax), r = lu(+(Pc.rel ?? 200), 10, 1000);
      const x1 = 6 + a * W * 0.22, x2 = x1 + 4 + h * W * 0.25, x3 = Math.min(W - 4, x2 + 10 + r * W * 0.45), top = H * 0.25, bot = H - 6;
      g.strokeStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.moveTo(x1, 4); g.lineTo(x1, bot); g.moveTo(x2, 4); g.lineTo(x2, bot); g.stroke();
      g.beginPath(); g.moveTo(4, bot); g.lineTo(x1, top); g.lineTo(x2, top); g.lineTo(x3, bot); g.closePath(); g.fillStyle = "rgba(30,120,40,.55)"; g.fill();
      g.strokeStyle = "#2aff2a"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(4, bot); g.lineTo(x1, top); g.lineTo(x2, top); g.lineTo(x3, bot); g.stroke(); };
    C.refs.push((Q)=>{ Pc = Q; requestAnimationFrame(draw); }); requestAnimationFrame(draw);
    for (const [k, t, x, hi] of [["att", "ATTACK", x0 + 37, "1000"], ["hld", "HOLD", x0 + 125, String(hmax)], ["rel", "RELEASE", x0 + 210, "1000"]]){
      C.tx(t, x, 213, "mdl"); C.knob(k, x, 262, 52, "black"); C.tx("10", x - 16, 300, "mds"); C.tx("ms", x, 312, "mds"); C.tx(hi, x + 20, 300, "mds"); }
  }

  /* MULTI PHASER (PHASER): MIX, RESONANCE, STAGES pe glisor, RANGE, DEPTH, ENV.MOD, LFO, ENVELOPE */
  function phaser(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxmod", 1096, 336, (C)=>{
      C.deco("mdbg", 0, 0, 1096, 336); mdRail(C, 35, 62);
      C.deco("mdphs", 97, 0, 413, 336);
      C.deco("mdmix", 140, 26, 40, 13, "<span>MIX</span>"); C.knob("mix", 155, 73, 50, "black"); C.tx("DRY", 140, 118, "mdl s"); C.tx("WET", 182, 118, "mdl s");
      C.tx("MULTI", 270, 62, "mdphl"); C.tx("PHASER", 296, 102, "mdphl");
      C.tx("RESONANCE", 420, 18, "mdl"); C.knob("reso", 420, 62, 70, "silverb"); C.tx("MIN", 398, 118, "mdl s"); C.tx("MAX", 444, 118, "mdl s");
      // STAGES: glisor
      const p = C.par("stg"), sl = C.deco("mdsl", 165, 153, 245, 38, "<i></i><b></b>"), cap = sl.querySelector("b"); sl.dataset.key = "stg"; sl.tabIndex = 0;
      for (let i = 0; i <= 10; i++) C.deco("mdslt", 186 + i * 19.9, 150, 1, i % 5 ? 5 : 8);
      C.tx("2", 186, 140, "mdl s"); C.tx("12", 385, 140, "mdl s"); C.tx("STAGES", 441, 172, "mdl");
      let v = C.P.stg ?? p.def; const show = ()=>{ cap.style.left = (21 + WP.uOf(p, v) * 199 - 22).toFixed(1) + "px"; sl.title = "STAGES: " + v; };
      WP.bindValue(sl, p, ()=>v, (nv)=>{ v = nv; show(); setP("stg", nv, sl); WP.bubble(sl, "STAGES  " + v); }, {onDrag:(x)=>{ if (!x) WP.bubble(null); }});
      sl.setValue = (nv)=>{ v = nv; show(); }; reg("stg", sl); show();
      for (const [k, t, x] of [["range", "RANGE", 175], ["depth", "DEPTH", 298], ["emod", "ENV. MOD", 420]]){ C.tx(t, x, 212, "mdl"); C.knob(k, x, 262, 76, "silverb"); C.tx("MIN", x - 22, 316, "mdl s"); C.tx("MAX", x + 24, 316, "mdl s"); }
      mdRail(C, 510, 58); mdLfo(C, 568, "0°"); mdRail(C, 747, 28); mdEnv(C, 775, 2000); mdRail(C, 1048, 48);
    });
  }

  /* TREMOLO / PANNER: ENVELOPE MODULATION (DEPTH, SPEED), TREMOLO DEPTH, acul L / R, LFO, ENVELOPE */
  function panner(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxmod", 1096, 336, (C)=>{
      C.deco("mdbg", 0, 0, 1096, 336); mdRail(C, 35, 82);
      C.deco("mdgal", 117, 0, 388, 336); C.deco("mdemfr", 130, 15, 125, 303);
      C.tx("ENVELOPE", 190, 30, "mdl b"); C.tx("MODULATION", 190, 44, "mdl b");
      C.tx("DEPTH", 190, 67, "mdl b"); C.knob("edep", 190, 125, 74, "silverb"); C.tx("MIN", 160, 170, "mdl b s"); C.tx("MAX", 215, 170, "mdl b s");
      C.tx("SPEED", 190, 192, "mdl b"); C.knob("espd", 190, 248, 74, "silverb"); C.tx("MIN", 165, 300, "mdl b s"); C.tx("MAX", 220, 300, "mdl b s");
      C.tx("TREMOLO", 323, 100, "mdtrl"); C.tx("DEPTH", 316, 137, "mdl b"); C.knob("depth", 316, 195, 74, "silverb"); C.tx("MIN", 292, 250, "mdl b s"); C.tx("MAX", 343, 250, "mdl b s");
      const pm = C.deco("mdpan", 392, 42, 96, 250, "<i></i><b><span>L</span><span>R</span></b>"), nd = pm.querySelector("i"); let ph = 0, Pc = C.P;
      C.refs.push((Q)=>{ Pc = Q; });
      C.mets.push(()=>{ ph += 2 * Math.PI * (+(Pc.spd ?? 1)) / 30; const a = Math.sin(ph) * 32 * (+(Pc.depth ?? 100)) / 100; nd.style.transform = "rotate(" + a.toFixed(1) + "deg)"; });
      mdRail(C, 505, 63); mdLfo(C, 568, "-180°"); mdRail(C, 747, 28); mdEnv(C, 775, 2000); mdRail(C, 1048, 48);
    });
  }
  /* butoanele hk ocupa ~70% din --ks: fetele de aici dau diametrul vizibil */
  const kscale = (C)=>{ const k0 = C.knob; C.knob = (k, x, y, D, kn, o)=>k0(k, x, y, D * 1.4, kn, o); };
  /* comutator cu maneta (ON sus / OFF jos) si LED-ul lui, pentru amplificatoare */
  function ampSw(C, k, x, ly, sy, lblX, cls){
    const p = C.par(k), b = el("button", "abb amsw " + (cls || "")); b.dataset.key = k; b.innerHTML = "<i></i>"; let v = !!(C.P[k] ?? p.def);
    const led = ly ? C.deco("amled", x - 5, ly - 5, 10, 10) : null;
    const s = ()=>{ b.classList.toggle("on", v); b.title = p.label + ": " + (v ? "ON" : "OFF"); if (led) led.classList.toggle("on", v); };
    b.addEventListener("click", ()=>{ v = !v; s(); setPk(C, k, v, b); }); b.setValue = (nv)=>{ v = !!nv; s(); }; s(); C.reg(k, b); C.put(b, x, sy, {w:18, h:40});
    if (lblX !== null && lblX !== undefined){ C.tx("ON", lblX, sy - 11, "aml"); C.tx("OFF", lblX, sy + 11, "aml"); }
  }
  const setPk = (C, k, v, from)=> C.setP(k, v, from);
  const ampPower = (C, x, y)=> C.deco("ampwr", x - 20, y - 20, 40, 40, "<i>⏻</i>").title = "POWER: FX-ul e pornit (se oprește din INSERT)";
  const ampFace = (model, def, P, setP, reg, skin, make)=> abFace(model, def, P, setP, reg, skin, 1096, 336, (C)=>{ kscale(C); C.setP = setP; C.reg = reg; make(C); });

  /* ANGEL: grila cu sigla, OUTPUT GAIN … PRESENCE, MID Boost, Bright, Bottom, Cabinet, Power */
  function angel(model, def, P, setP, reg){
    return ampFace(model, def, P, setP, reg, "sk-fxamps sk-fxang", (C)=>{
      C.deco("amtolex", 0, 0, 1096, 336); C.deco("angrill", 37, 28, 1023, 162); C.tx("ANGEL", 548, 108, "anglogo"); C.deco("angstrip", 30, 198, 1035, 117);
      for (const [k, t, x] of [["out", "Output Gain", 77], ["sag", "SAG", 153], ["gain", "Clean Gain", 237], ["bass", "Bass", 316], ["mid", "Middle", 395], ["treb", "Treble", 472], ["mstr", "Master", 548], ["pres", "Presence", 627]]){
        C.tx(t, x, 221, "angl"); C.deco("angtk", x - 30, 240, 60, 60, wdrTicks(60)); C.knob(k, x, 270, 42, "black"); }
      for (const [k, t, x] of [["midb", "MID Boost", 713], ["bri", "Bright", 790], ["bot", "Bottom", 863], ["cab", "Cabinet", 936]]){ C.tx(t, x, 221, "angl"); ampSw(C, k, x + 14, 246, 279, x - 16, "ang"); }
      C.tx("Power", 1016, 221, "angl"); ampPower(C, 1016, 274);
    });
  }

  /* JAZZ CLEAN: INPUT, CABINET, BRI, VOLUME, TREBLE, MIDDLE, BASS, OUTPUT GAIN, POWER, grila */
  function jazzc(model, def, P, setP, reg){
    return ampFace(model, def, P, setP, reg, "sk-fxamps sk-fxjaz", (C)=>{
      C.deco("jzframe", 0, 0, 1096, 336);
      for (const x of [80, 240, 400, 560, 720, 880, 1040]) C.deco("jzbolt", x - 7, 6, 14, 14);
      C.deco("jzpanel", 55, 47, 985, 121); C.deco("jzin", 57, 49, 118, 117); C.tx("INPUT", 116, 72, "jzw"); C.tx("L/MONO", 80, 95, "jzw s"); C.tx("R", 148, 95, "jzw s");
      for (const x of [88, 148]) C.deco("jzjack", x - 16, 112, 32, 32);
      C.deco("jzctl", 180, 52, 510, 113); C.deco("jzgold", 692, 52, 118, 113);
      C.tx("CABINET", 213, 70, "jzw"); ampSw(C, "cab", 213, 90, 128, 251, "jz"); C.tx("BRI", 285, 70, "jzw"); ampSw(C, "bri", 285, 90, 128, null, "jz");
      for (const [k, t, x] of [["vol", "VOLUME", 360], ["treb", "TREBLE", 454], ["mid", "MIDDLE", 546], ["bass", "BASS", 637], ["out", "OUTPUT GAIN", 750]]){
        C.tx(t, x, 70, "jzw"); C.deco("jzarc", x - 42, 80, 84, 84, '<svg viewBox="0 0 84 84"><path d="' + WM.arcPath(42, 42, 38, -2.4, 2.4) + '"/></svg>'); C.knob(k, x, 122, 60, "black");
        C.tx("5", x, 86, "jzw s"); C.tx("0", x - 35, 156, "jzw s"); C.tx("10", x + 37, 156, "jzw s"); }
      C.deco("jzbadge", 822, 52, 162, 40, "<span>JAZZ CLEAN</span>"); C.deco("jzled", 833, 120, 20, 20);
      C.deco("jzpwbox", 868, 92, 117, 73); C.tx("POWER", 920, 103, "jzw"); C.tx("ON", 898, 127, "jzw s"); C.tx("OFF", 898, 150, "jzw s"); C.deco("jzrock", 930, 122, 28, 36, "<i></i>").title = "POWER: FX-ul e pornit";
      C.deco("jzstripes", 35, 176, 1027, 16); C.deco("jzgrill", 35, 196, 1027, 111);
    });
  }

  /* DELUXE AMPLIFIER: CABINET, OUTPUT GAIN, SAG, NORMAL, VOLUME, TREBLE, BASS, sigla, becul, grila */
  function deluxe(model, def, P, setP, reg){
    return ampFace(model, def, P, setP, reg, "sk-fxamps sk-fxdlx", (C)=>{
      C.deco("amtolex", 0, 0, 1096, 336); C.deco("dxpanel", 30, 28, 322, 132); C.deco("dxpanel", 358, 28, 710, 132);
      C.tx("CABINET", 85, 150, "dxl"); ampSw(C, "cab", 98, 65, 96, 70, "dx");
      const nums = (x)=>{ let s = ""; for (let i = 1; i <= 10; i++){ const d = 150 - 300 * (i - 1) / 9, a = d * Math.PI / 180, tx = (44 + 36 * Math.sin(a)).toFixed(1), ty = (48 - 36 * Math.cos(a)).toFixed(1); s += `<text x="${tx}" y="${ty}" transform="rotate(${d.toFixed(0)} ${tx} ${ty})">${i}</text>`; }
        C.deco("dxnum", x - 44, 44, 88, 88, `<svg viewBox="0 0 88 88">${s}</svg>`); };
      for (const [k, t, x] of [["out", "OUTPUT GAIN", 185], ["sag", "SAG", 293], ["vol", "VOLUME", 483], ["treb", "TREBLE", 592], ["bass", "BASS", 698]]){ C.deco("dxsk", x - 44, 44, 88, 88); nums(x); C.knob(k, x, 88, 40, "silver"); C.tx(t, x, 150, "dxl"); }
      C.deco("jzjack", 383, 76, 32, 32); C.tx("NORMAL", 399, 131, "dxl b");
      C.tx("Deluxe", 830, 66, "dxlogo"); C.tx("Amplifier", 903, 100, "dxlogo"); C.tx("FOR MUSICAL INSTRUMENTS", 870, 150, "dxl"); C.deco("dxjewel", 996, 47, 40, 40);
      C.deco("dxgrill", 25, 170, 1047, 137);
    });
  }

  /* MUSICHALL UK ROCK: sigla, POWER, CABINET, OUTPUT GAIN, SAG, GAIN … MASTER pe panoul auriu */
  function ukrock(model, def, P, setP, reg){
    return ampFace(model, def, P, setP, reg, "sk-fxamps sk-fxuk", (C)=>{
      C.deco("amtolex", 0, 0, 1096, 336); C.deco("ukhead", 35, 25, 1028, 285); C.deco("uktop", 42, 32, 1014, 158); C.tx("Musichall", 553, 100, "uklogo"); C.deco("ukgold", 42, 190, 1014, 118);
      for (const [x, y] of [[14, 12], [1082, 12], [14, 322], [1082, 322]]) C.deco("plscr", x - 9, y - 9, 18, 18);
      ampPower(C, 93, 252); C.tx("POWER", 93, 296, "ukl s");
      C.tx("CABINET", 163, 203, "ukl"); ampSw(C, "cab", 180, 226, 258, 152, "uk");
      const kn = (k, t, x)=>{ C.tx(t, x, 203, "ukl"); C.knob(k, x, 253, 40, "gold");
        for (const [s, dx, dy] of [["2", -30, 0], ["4", -16, -26], ["6", 16, -26], ["8", 30, 0], ["0", -16, 28], ["10", 18, 28]]) C.tx(s, x + dx, 253 + dy, "ukl n"); };
      kn("out", "OUTPUT GAIN", 253); kn("sag", "SAG", 335);
      C.tx("UK ROCK", 437, 243, "ukname b"); C.tx("GUITAR AMP", 455, 272, "ukname");
      for (const [k, t, x] of [["gain", "GAIN", 570], ["bass", "BASS", 650], ["mid", "MIDDLE", 729], ["treb", "TREBLE", 808], ["pres", "PRESENCE", 889], ["mstr", "MASTER", 970]]) kn(k, t, x);
      C.deco("ukbr", 570, 274, 400, 18);
    });
  }
  /* fader vertical legat de un parametru (PIA, SUB Monster): trage, rotita, sageti, dublu clic = valoarea implicita */
  function abFader(C, k, x, y0, h, cls, capH){
    const p = C.par(k), d = el("div", "abfad " + (cls || "")); d.dataset.key = k; d.tabIndex = 0; d.innerHTML = "<i class=\"tr\"></i><b class=\"cap\"></b>";
    let v = C.P[k] ?? p.def; const cap = d.querySelector(".cap"), ch = capH || 30;
    const show = ()=>{ cap.style.top = ((1 - WP.uOf(p, v)) * (h - ch)).toFixed(1) + "px"; d.title = p.label + " " + k + ": " + WP.vtxt(p, v); };
    WP.bindValue(d, p, ()=>v, (nv)=>{ v = nv; show(); C.setP(k, nv, d); WP.bubble(d, p.label + "  " + WP.vtxt(p, v)); }, {onDrag:(x)=>{ if (!x) WP.bubble(null); }});
    d.setValue = (nv)=>{ v = nv; show(); }; C.reg(k, d); show();
    d.style.left = (x - 20) + "px"; d.style.top = y0 + "px"; d.style.width = "40px"; d.style.height = h + "px"; d.style.position = "absolute"; C.box.appendChild(d); return d;
  }

  /* PIA 560 GRAPHIC EQ: cele 10 fadere, GAIN, MIX, IN */
  function pia(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxpia", 1096, 336, (C)=>{ kscale(C);
      C.setP = setP; C.reg = reg;
      for (const [x, y] of [[22, 80], [1073, 80], [22, 272], [1073, 272]]) C.deco("dqscr", x - 9, y - 9, 18, 18);
      C.deco("pialogo", 62, 14, 62, 76, '<svg viewBox="0 0 62 76"><path d="M4 4L58 38L4 72Z"/></svg><span>pia</span>');
      C.tx("560", 1017, 23, "pia560"); C.tx("GRAPHIC EQ", 1017, 45, "piasub");
      for (const y of [87, 127, 167, 207, 247]) for (let i = 0; i < 9; i++) C.deco("pialn", 209 + i * 79.8, y - 1, 46, 2);
      C.tx("+12", 163, 87, "pias"); C.tx("0", 170, 167, "pias"); C.tx("-12", 165, 247, "pias");
      const ks = ["31", "63", "125", "250", "500", "1k", "2k", "4k", "8k", "16k"], ls = ["31", "63", "125", "250", "500", "1K", "2K", "4K", "8K", "16K"];
      ks.forEach((k, i)=>{ const x = 193 + i * 79.8; abFader(C, k, x, 68, 198, "piaf", 34); C.tx(ls[i], x, 283, "pias b"); });
      for (const [k, t, y, kn] of [["gain", "GAIN", 88, "black"], ["mix", "MIX", 168, "cyan"]]){ C.deco("sptdots", 990, y - 27, 54, 54, sptDots(54)); C.knob(k, 1017, y, 36, kn); C.tx(t, 1017, y + 35, "pias b"); }
      C.deco("piain", 976, 231, 32, 32).title = "IN: FX-ul e pornit (se oprește din INSERT)"; C.deco("piled", 1034, 240, 14, 14); C.tx("IN", 992, 283, "pias b");
    });
  }

  /* PSYCHO BASS (P-BASS): doua VU-uri albastre, INTENSITY, BASS GAIN, X/O FREQUENCY, SOLO */
  function pbass(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxpb", 1096, 336, (C)=>{ kscale(C);
      for (const [x, y] of [[22, 20], [1073, 20], [22, 314], [1073, 314]]) C.deco("dqscr", x - 8, y - 8, 16, 16);
      C.deco("pbwin", 95, 32, 900, 160);
      const vu = (x, pick)=>{ const d = C.deco("pbvu", x, 52, 270, 120, "<canvas></canvas>"), cv = d.querySelector("canvas"); let lvl = -40;
        const draw = ()=>{ if (!cv.isConnected || !cv.clientWidth) return; const {g, W, H} = WM.prepCanvas(cv, cv.clientHeight); g.clearRect(0, 0, W, H);
          const cx = W / 2, cy = H * 1.25, r = H * 1.0, ang = (u)=> (-55 + 110 * u) * Math.PI / 180;
          g.strokeStyle = "#3a5aff"; g.fillStyle = "#4a6aff"; g.font = "bold 8px system-ui"; g.textAlign = "center";
          [["0", 0], ["0.01", 0.1], ["0.1", 0.3], ["1", 0.5], ["10", 0.68], ["100", 0.88], ["200", 0.97]].forEach(([t, u])=>g.fillText(t, cx + (r + 8) * Math.sin(ang(u)), cy - (r + 8) * Math.cos(ang(u))));
          for (let i = 0; i <= 24; i++){ const a = ang(i / 24), l = i % 4 ? 10 : 22; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx + (r - l) * Math.sin(a), cy - (r - l) * Math.cos(a)); g.lineTo(cx + r * Math.sin(a), cy - r * Math.cos(a)); g.stroke(); }
          [["-60", 0.08], ["-40", 0.2], ["-30", 0.34], ["-20", 0.5], ["-10", 0.64], ["0", 0.8], ["+3", 0.88]].forEach(([t, u])=>g.fillText(t, cx + (r - 34) * Math.sin(ang(u)), cy - (r - 34) * Math.cos(ang(u))));
          g.fillText("dB", cx, H - 8);
          const a = ang(Math.max(0, Math.min(1, (lvl + 60) / 63))); g.strokeStyle = "#f2f2f2"; g.lineWidth = 1.8; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r * 1.02 * Math.sin(a), cy - r * 1.02 * Math.cos(a)); g.stroke(); };
        C.mets.push((m)=>{ lvl = lvl * 0.7 + Math.max(-60, (pick(m) ?? -120)) * 0.3; draw(); }); requestAnimationFrame(draw); };
      vu(145, (m)=>m.inp); vu(675, (m)=>m.out);
      C.tx("P S Y C H O", 548, 97, "pbl1"); C.tx("BASS", 544, 124, "pbl2"); C.deco("pbbar", 460, 124, 32, 6); C.deco("pbbar w", 596, 124, 32, 6);
      for (const [k, t, x, lo, u, hi] of [["int", "INTENSITY", 137, "-24", "dB", "6"], ["bass", "BASS GAIN", 282, "-60", "dB", "0"], ["xf", "X/O FREQUENCY", 424, "32", "Hz", "200"]]){
        C.tx(t, x, 210, "pbl"); C.knob(k, x, 266, 64, "silverb"); C.tx(lo, x - 22, 307, "pbs"); C.tx(u, x, 310, "pbs"); C.tx(hi, x + 24, 307, "pbs"); }
      C.tx("SOLO", 548, 210, "pbl"); C.tog("solo", "", 548, 262, 52, 52, "ensolo pbsolo");
    });
  }

  /* SUB MONSTER (SUB-M): 5 fadere Band 1-5 (cu frecventa fiecareia), Tune, Mix */
  function subm(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxsubm", 1096, 336, (C)=>{ kscale(C);
      C.setP = setP; C.reg = reg;
      for (const [x, y] of [[34, 32], [1064, 32], [34, 300], [1064, 300]]) C.deco("dqscr", x - 7, y - 7, 14, 14);
      const mult = [4 / 9, 2 / 3, 1, 1.5, 2.25], boxes = [];
      for (let i = 0; i < 5; i++){ const x = 140 + i * 125; C.tx("Band " + (i + 1), x, 40, "sml"); C.deco("smfr", x - 47, 52, 94, 250); C.deco("smtr", x - 35, 65, 70, 205);
        for (let j = 0; j < 8; j++) C.deco("smtk", x - 24, 88 + j * 23.5, 48, 2);
        abFader(C, "bd" + (i + 1), x, 66, 204, "smf", 30); boxes.push(C.deco("smval", x - 34, 286, 68, 20, "<span></span>")); }
      const fv = (Q)=>{ const f = +(Q.freq ?? 50); boxes.forEach((b, i)=>{ b.querySelector("span").textContent = (f * mult[i]).toFixed(1) + " Hz"; }); }; fv(C.P); C.refs.push(fv);
      C.tx("SUB Monster", 885, 65, "smlogo"); C.tx("MIDAS", 952, 110, "smmidas");
      for (const [k, t, x] of [["freq", "Tune", 812], ["mix", "Mix", 952]]){ C.tx(t, x, 170, "sml"); C.knob(k, x, 228, 64, "white"); C.val(k, x, 296, "smv"); }
    });
  }
  /* coloana de LED-uri (V-IMG): n segmente, aprinse de jos pana la nivel */
  function ledCol(C, x, y, w, h, n, cls){ const d = C.deco("ledcol " + (cls || ""), x, y, w, h); const s = []; for (let i = 0; i < n; i++){ const e = el("i"); d.appendChild(e); s.push(e); }
    return (db)=>{ const lit = Math.round(Math.max(0, Math.min(1, ((db ?? -120) + 48) / 54)) * n); s.forEach((e, i)=>e.classList.toggle("on", n - 1 - i < lit)); }; }

  /* VELVET IMAGER (V-IMG): INPUT, MS-WIDTH, STEREOIZE, LF VECTOR SCOPE, GAIN, MODE, DEEP, OUTPUT, CORRELATION */
  function vimg(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxvimg", 1096, 336, (C)=>{ kscale(C);
      for (const [x, y] of [[22, 22], [1075, 22], [22, 312], [1075, 312]]) C.deco("dqscr", x - 9, y - 9, 18, 18);
      C.tx("velvet", 548, 28, "vilogo"); C.tx("IMAGER", 548, 55, "visub");
      C.tx("INPUT", 83, 80, "vil b"); const iL = ledCol(C, 57, 95, 24, 163, 14, "vi"), iR = ledCol(C, 85, 95, 24, 163, 14, "vi"); C.tx("LEFT  RIGHT", 83, 270, "vil s");
      C.tx("OUTPUT", 980, 80, "vil b"); const oL = ledCol(C, 924, 95, 24, 163, 14, "vi"), oR = ledCol(C, 952, 95, 24, 163, 14, "vi"); C.tx("LEFT  RIGHT", 950, 270, "vil s");
      const oM = ledCol(C, 988, 95, 24, 163, 14, "vi"), oS = ledCol(C, 1016, 95, 24, 163, 14, "vi"); C.tx("MID  SIDE", 1013, 270, "vil s");
      C.mets.push((m)=>{ iL(m.inp); iR(m.inp); oL(m.out); oR(m.out); oM(m.out); oS((m.out ?? -120) - 12); });
      for (const [k, t, x, top, lo, hi] of [["wid", "MS-WIDTH", 238, "0", "-1", "1"], ["st", "STEREOIZE", 370, "50", "0", "100"], ["g", "GAIN", 718, "0", "-6", "6"]]){
        C.tx(top, x, 100, "vin"); C.deco("vitk", x - 38, 112, 76, 76); C.knob(k, x, 150, 58, "grey"); C.tx(lo, x - 22, 200, "vin"); C.tx(hi, x + 22, 200, "vin"); C.tx(t, x, 227, "vilab"); }
      const sc = C.deco("viscope", 473, 85, 150, 150, "<canvas></canvas>"), cv = sc.querySelector("canvas"); C.tx("LF VECTOR SCOPE", 548, 245, "vil s");
      let ph = 0; C.mets.push((m)=>{ if (!cv.isConnected || !cv.clientWidth) return; const {g, W, H} = WM.prepCanvas(cv, cv.clientHeight); g.clearRect(0, 0, W, H);
        const a = Math.max(0, Math.min(1, ((m.out ?? -120) + 60) / 60)); ph += 0.4; g.strokeStyle = "rgba(255,160,20,.9)"; g.beginPath();
        for (let i = 0; i < 40; i++){ const t = ph + i * 0.3, x = W / 2 + Math.sin(t * 1.3) * a * W * 0.12, y = H / 2 - Math.cos(t) * a * H * 0.4; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); });
      C.tx("MODE", 838, 80, "vil b"); const [k1, k2] = C.bset("mode", [["K-STEREO", "K-Stereo", 838, 104, 54, 28], ["VELVET", "Velvet", 838, 136, 54, 28]], "vibt");
      C.tx("DEEP", 838, 192, "vil b"); const dp = C.tog("deep", "Off", 838, 218, 54, 28, "vibt"); const fd = (Q)=>{ dp.textContent = Q.deep ? "On" : "Off"; }; fd(C.P); C.refs.push(fd); void k1; void k2;
      C.tx("CORRELATION", 548, 272, "vil b"); C.tx("-1", 267, 300, "vin"); C.tx("+1", 830, 300, "vin");
      const cr = C.deco("vicorr", 285, 290, 527, 24); const segs = []; for (let i = 0; i < 41; i++){ const e = el("i"); cr.appendChild(e); segs.push(e); }
      C.mets.push((m)=>{ const c = (m.out ?? -120) > -90 ? 0.6 : 0, at = Math.round((c + 1) / 2 * 40); segs.forEach((e, i)=>{ e.classList.toggle("on", i === at); e.classList.toggle("mid", i === 20); }); });
    });
  }

  /* TAPE MACHINE: bobinele (se invart cu semnalul), OUT GAIN, LOW BUMP, HIGH SHELV, VU, DRIVE, SPEED */
  function tape(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxamps sk-fxtape", 1096, 336, (C)=>{ kscale(C);
      C.setP = setP; C.reg = reg;
      C.deco("tpwood", 0, 0, 1096, 336); C.deco("tpdeck", 38, 70, 1020, 130);
      const reels = [C.deco("tpreel", 148, -48, 220, 220, "<i></i>"), C.deco("tpreel", 626, -48, 220, 220, "<i></i>")]; let rr = 0, Pc = C.P;
      C.refs.push((Q)=>{ Pc = Q; });
      C.mets.push((m)=>{ if ((m.out ?? -120) > -90){ rr += 1.5 * (+(Pc.spd ?? 15)) / 15; reels.forEach(r=>{ r.querySelector("i").style.transform = "rotate(" + rr.toFixed(1) + "deg)"; }); } });
      for (const x of [255, 345, 745, 838]) C.deco("tproll", x - 26, 70, 52, 90);
      C.deco("tphead", 420, 72, 244, 96);
      C.deco("tppanel", 38, 190, 1020, 140);
      for (const x of [215, 425, 690, 878]) C.deco("tpdiv", x, 190, 2, 135);
      const kn = (k, x, lbl, lo, hi)=>{ C.tx("0dB", x - 2, 204, "tpl"); C.knob(k, x, 240, 44, "silverb"); C.tx(lo, x - 45, 268, "tpl"); C.tx(hi, x + 46, 268, "tpl"); C.tx(lbl, x, 285, "tpl b"); };
      kn("out", 145, "OUT GAIN", "-12dB", "12dB"); kn("drv", 765, "DRIVE", "-12dB", "12dB");
      C.tx("7.5 ips", 925, 268, "tpl"); C.knob("spd", 965, 240, 44, "silverb"); C.tx("30 ips", 1015, 268, "tpl"); C.tx("SPEED", 965, 285, "tpl b");
      ampSw(C, "low", 283, 205, 242, 255, "tp"); C.tx("LOW BUMP", 280, 285, "tpl b");
      ampSw(C, "hi", 385, 205, 242, 357, "tp"); C.tx("HIGH SHELV", 383, 285, "tpl b");
      const vu = C.deco("tpvu", 433, 198, 225, 80, "<canvas></canvas>"), cv = vu.querySelector("canvas"); let lvl = -30;
      const draw = ()=>{ if (!cv.isConnected || !cv.clientWidth) return; const {g, W, H} = WM.prepCanvas(cv, cv.clientHeight); g.clearRect(0, 0, W, H);
        const cx = W * 0.45, cy = H * 1.6, r = H * 1.25, a = (db)=> (-38 + 76 * Math.min(1, Math.max(0, (db + 20) / 23))) * Math.PI / 180;
        g.fillStyle = "rgba(255,80,60,.55)"; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2 + a(0), -Math.PI / 2 + a(3)); g.arc(cx, cy, r - 12, -Math.PI / 2 + a(3), -Math.PI / 2 + a(0), true); g.fill();
        g.font = "bold 10px system-ui"; g.textAlign = "center";
        for (const v of [-20, -10, -7, -5, -3, -1, 0, 1, 2, 3]){ const t = a(v); g.fillStyle = v > 0 ? "#e01818" : "#2a2a2a"; g.fillText((v > 0 ? "+" : "") + v, cx + (r + 9) * Math.sin(t), cy - (r + 9) * Math.cos(t));
          g.strokeStyle = g.fillStyle; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx + (r - 10) * Math.sin(t), cy - (r - 10) * Math.cos(t)); g.lineTo(cx + r * Math.sin(t), cy - r * Math.cos(t)); g.stroke(); }
        g.fillStyle = "#2a2a2a"; g.fillText("VU", 10, 12); g.fillStyle = "#e01818"; g.fillText("VU", W - 12, 12);
        const t = a(lvl); g.strokeStyle = "#111"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r * 1.02 * Math.sin(t), cy - r * 1.02 * Math.cos(t)); g.stroke(); };
      C.mets.push((m)=>{ lvl = lvl * 0.7 + Math.max(-25, (m.out ?? -120) + 18) * 0.3; draw(); }); requestAnimationFrame(draw);
    });
  }
  /* MOOD MULTIMODE FILTER: ENVELOPE, FILTER (BASE FREQ, TYPE, SLOPE, RESONANCE), DRIVE, MIX, LFO */
  function mood(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxmood", 1096, 336, (C)=>{ kscale(C);
      C.setPk = (k, v)=>setP(k, v, null);
      C.deco("mdwood", 6, 4, 34, 328); C.deco("mdwood", 1056, 4, 34, 328);
      for (const [x, y] of [[47, 105], [47, 240], [1048, 105], [1048, 240]]) C.deco("mdscr", x - 8, y - 8, 16, 16);
      C.deco("mdpan", 70, 22, 236, 298, "<b>ENVELOPE</b>"); C.deco("mdpan", 306, 22, 230, 298, "<b>FILTER</b>"); C.deco("mdpan", 786, 22, 240, 298, "<b>LFO</b>");
      const kn = (k, t, x, y, lo, hi)=>{ C.tx(t, x, y - 58, "mdl"); C.deco("mddots", x - 36, y - 36, 72, 72, sptDots(72)); C.knob(k, x, y, 54, "silverb");
        if (lo !== null) C.tx(lo, x - 30, y + 37, "mds"); if (hi !== null) C.tx(hi, x + 32, y + 37, "mds"); };
      kn("env", "DEPTH", 130, 118, "-100 %", "100 %"); kn("att", "ATTACK", 245, 118, "10 ms", "250 ms");
      kn("hld", "HOLD", 133, 265, "1 ms", "500 ms"); kn("rel", "RELEASE", 245, 265, "10 ms", "500 ms");
      kn("fbase", "BASE FREQ", 365, 118, "20Hz", "15KHz");
      kn("filt", "TYPE", 470, 118, null, null); clickLbl(C, "filt", [["HP", "HP", 437, 82], ["BP", "BP", 503, 82], ["LP", "LP", 440, 155], ["NOTCH", "NOTCH", 505, 155]], "mds");
      C.tx("SLOPE", 360, 207, "mdl");
      const rk = el("button", "abb mdrock"); rk.dataset.key = "slope"; rk.innerHTML = "<i></i>"; const l12 = C.deco("mdled", 330, 260, 10, 10), l24 = C.deco("mdled", 381, 260, 10, 10);
      let sv = String(C.P.slope ?? C.par("slope").def);
      const ss = ()=>{ rk.classList.toggle("on", sv === "24"); l12.classList.toggle("on", sv === "12"); l24.classList.toggle("on", sv === "24"); rk.title = "SLOPE: " + sv + " dB/Oct"; };
      rk.addEventListener("click", ()=>{ sv = sv === "24" ? "12" : "24"; ss(); setP("slope", sv, rk); }); rk.setValue = (v)=>{ sv = String(v); ss(); }; ss(); reg("slope", rk); C.put(rk, 360, 246, {w:50, h:22});
      C.tx("12 dB", 335, 285, "mds"); C.tx("Oct", 335, 302, "mds"); C.tx("24 dB", 391, 285, "mds"); C.tx("Oct", 391, 302, "mds");
      kn("reso", "RESONANCE", 472, 265, "0.0", "10.0");
      C.tx("mood", 655, 78, "mdlogo"); C.tx("MULTIMODE FILTER", 655, 110, "mdsub");
      kn("drv", "DRIVE", 595, 220, "0.0", "10.0"); kn("mix", "MIX", 727, 220, "0 %", "100 %");
      kn("lfo", "DEPTH", 848, 118, "0 %", "100 %"); kn("spd", "SPEED", 963, 118, "0.05 Hz", "20 Hz");
      kn("phase", "PHASE", 848, 265, "0 deg", "180 deg");
      C.tx("WAVE", 952, 207, "mdl"); C.knob("wave", 952, 262, 50, "silverb");
      clickLbl(C, "wave", [["SAW+", "SAW+", 916, 240], ["SAW-", "SAW-", 958, 226], ["RMP", "RAMP", 997, 237], ["SIN", "SIN", 909, 275], ["SQU", "SQUARE", 1001, 283], ["TRI", "TRI", 930, 304], ["RND", "RANDOM", 996, 304]], "mds");
    });
  }

  /* ROTARY (WING Rotary): SPEED CONTROL (SLOW RATE, FAST / SLOW / STOP, FAST RATE), ACCELERATION, BALANCE, DISTANCE, MIX */
  function rotary(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxrot", 1096, 336, (C)=>{ kscale(C);
      C.setPk = (k, v)=>setP(k, v, null);
      C.deco("rtwood", 0, 0, 1096, 336); C.deco("rttop", 64, 12, 962, 158);
      for (const [x, y] of [[78, 25], [1013, 25], [76, 152], [1013, 152]]) C.deco("rtscr", x - 5, y - 5, 10, 10);
      C.tx("SPEED CONTROL", 228, 33, "rth"); C.tx("ACCELERATION", 512, 33, "rth"); C.deco("rtdiv", 385, 42, 1, 108); C.deco("rtdiv", 640, 42, 1, 108);
      const kn = (k, t, x, y, lo, hi, mid, ty)=>{ C.tx(t, x, ty ?? (y - 47), ty ? "rth" : "rtl"); C.knob(k, x, y, 60, "silver"); C.tx(lo, x - 25, y + 48, "rts"); C.tx(hi, x + 27, y + 48, "rts dim"); if (mid) C.tx(mid, x, y + 52, "rts"); };
      kn("lo", "SLOW RATE", 143, 102, "0.1", "4", "Hz"); kn("hi", "FAST RATE", 310, 102, "4", "10", "Hz");
      kn("dac", "BASS", 455, 102, "MIN", "MAX"); kn("hac", "HORN", 567, 102, "MIN", "MAX");
      kn("bal", "BALANCE", 711, 86, "BASS", "HORN", null, 33); kn("dist", "DISTANCE", 823, 86, "MIN", "MAX", null, 33); kn("mix", "MIX", 935, 86, "MIN", "MAX", null, 33);
      const slot = C.deco("rtslot", 199, 62, 12, 84), hd = C.deco("rthand", 197, 92, 16, 22); slot.dataset.key = "sw";
      clickLbl(C, "sw", [["FAST", "• FAST", 238, 74], ["SLOW", "• SLOW", 239, 102], ["STOP", "• STOP", 238, 131]], "rtl");
      const pos = {FAST:63, SLOW:92, STOP:121}; const fs = (Q)=>{ const v = String(Q.sw ?? "SLOW"); hd.style.top = (pos[v] ?? 92) + "px"; slot.title = "SPD CTL: " + v; }; fs(C.P); C.refs.push(fs);
      slot.addEventListener("click", ()=>{ const o = ["FAST", "SLOW", "STOP"], cur = o.indexOf(String(C.P.sw ?? "SLOW")); C.setPk("sw", o[(cur + 1) % 3]); });
      C.deco("rtledge", 60, 170, 976, 24);
      for (const x0 of [168, 755]) for (let i = 0; i < 7; i++) C.deco("rtslit", x0 + i * 27, 206, 12, 86);
      C.tx("Rotary", 604, 242, "rtlogo s"); C.tx("WING", 540, 275, "rtlogo");
      for (const x of [110, 985]) C.deco("rtfoot", x - 22, 283, 44, 44);
    });
  }
  /* BODYREZ (BODY): pedala neagra pe lemn, inelele aurii, butonul mare BODY, LED-ul */
  function bodyrez(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxbody", 1096, 336, (C)=>{ kscale(C);
      C.deco("bdwood", 0, 0, 1096, 336); C.deco("bdjack l", 133, 116, 42, 104); C.deco("bdjack r", 912, 116, 42, 104);
      C.deco("bdbox", 172, 0, 742, 336); C.deco("bdrings", 268, 52, 230, 230, (()=>{ let s = ""; for (let r = 30; r <= 112; r += 9) s += `<circle cx="115" cy="115" r="${r}"/>`; return `<svg viewBox="0 0 230 230">${s}</svg>`; })());
      C.tx("BODYREZ", 395, 168, "bdlogo"); C.tx("acoustic pickup enhancer", 397, 222, "bdsub");
      C.deco("bdskirt", 603, 92, 152, 152); C.knob("body", 679, 168, 112, "black");
      C.deco("bdled", 803, 55, 46, 46); C.tx("tc electronic", 682, 291, "bdtc");
      C.mets.push((m)=>{ void m; });
    });
  }

  /* EXTERNAL EFFECT (EXT): SEND (indicatoare), FX MODE, RETURN (sursa EXT GRP / EXT IN), LATENCY, TRIM */
  function extfx(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxext", 1096, 336, (C)=>{ kscale(C);
      C.setP = setP; C.tx("EXTERNAL EFFECT", 548, 33, "exh");
      const sec = (t, x0, x1)=>{ C.deco("excor l", x0, 78, 20, 22); C.deco("excor r", x1 - 20, 78, 20, 22); C.tx(t, (x0 + x1) / 2, 80, "exs"); };
      sec("SEND", 40, 360); sec("FX MODE", 448, 648); sec("RETURN", 736, 1056);
      const scale = (x)=>[["CLIP", 124], ["-6", 151], ["-12", 178], ["-24", 205], ["-36", 232], ["-48", 259], ["-60", 286]].forEach(([t, y])=>C.tx(t, x, y, "exn"));
      scale(53); scale(973);
      const bar = (x)=>{ const d = C.deco("exbar", x, 118, 8, 174, "<i></i>"), i = d.querySelector("i"); return (db)=>{ i.style.height = (Math.max(0, Math.min(1, ((db ?? -120) + 60) / 60)) * 100).toFixed(1) + "%"; }; };
      const sL = bar(72), sR = bar(84), rL = bar(992), rR = bar(1004);
      C.mets.push((m)=>{ sL(m.inp); sR(m.inp); rL(m.out); rR(m.out); });
      const st = C.tx("NOT ASSIGNED", 248, 127, "exs b");
      C.deco("exxlr", 186, 156, 44, 44); C.deco("exxlr", 266, 156, 44, 44);
      C.bset("emode", [["M", "MONO", 548, 130, 110, 30], ["ST", "STEREO", 548, 168, 110, 30], ["M/S", "M/S", 548, 206, 110, 30]], "exbt");
      const disp = (k, x, y, w, suf)=>{ const p = C.par(k), d = C.deco("exdisp", x - w / 2, y - 14, w, 28, "<b></b>"); let Pc = C.P;
        const f = (Q)=>{ Pc = Q; d.querySelector("b").textContent = WP.vtxt(p, Q[k] ?? p.def) + suf; d.title = p.label + ": " + WP.vtxt(p, Q[k] ?? p.def) + " (trage sau rotița)"; }; f(C.P); C.refs.push(f);
        bindDyn(d, ()=>p, ()=>Pc[k] ?? p.def, (v)=>C.setP(k, v, null)); d.dataset.key = k; return d; };
      C.tx("LATENCY", 498, 252, "exn b"); disp("lat", 498, 280, 80, " smp");
      C.tx("TRIM", 600, 252, "exn b"); C.knob("trim", 600, 286, 40, "grey");
      C.deco("exret", 768, 120, 168, 168);
      C.tx("EXT GRP", 852, 140, "exn b"); C.sel("egrp", 852, 168, 130, 26, null, "exsel");
      C.tx("EXT IN", 852, 210, "exn b"); disp("ein", 852, 240, 90, "");
      const fs = (Q)=>{ const g = String(Q.egrp ?? "OFF"); st.textContent = g === "OFF" ? "NOT ASSIGNED" : (g + " " + (Q.ein ?? 1) + (String(Q.emode) === "M" ? "" : "/" + ((+Q.ein || 1) + 1))); }; fs(C.P); C.refs.push(fs);
    });
  }
  /* etichete statice in jurul unui buton: [[text, x, y]] */
  const lbls = (C, items, cls)=> items.forEach(([t, x, y, ex])=>C.tx(t, x, y, cls + (ex ? " " + ex : "")));
  /* inel de gradatii (linii) pentru butoanele mari */
  const tickRing = (C, x, y, D, cls)=> C.deco("tkring " + (cls || ""), x - D / 2, y - D / 2, D, D, wdrTicks(D));
  const dotRing = (C, x, y, D, cls)=> C.deco("dtring " + (cls || ""), x - D / 2, y - D / 2, D, D, sptDots(D));
  /* LED-buton (un parametru bool): cerc aprins cand e pornit */
  const ledBtn = (C, k, x, y, D, cls)=> C.tog(k, "", x, y, D, D, "ledbt " + (cls || ""));

  /* FORTISSIMO 110 (F110): PEQ (LM / HM cu x3), SHEQ (LF / HF), MIX, GAIN */
  function f110(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxf110", 1096, 336, (C)=>{ kscale(C);
      C.setPk = (k, v)=>setP(k, v, null);
      for (const [x, y] of [[22, 18], [1074, 18], [22, 318], [1074, 318]]) C.deco("dqscr", x - 8, y - 8, 16, 16);
      C.deco("f1pan", 17, 52, 510, 231); C.deco("f1pan f1r", 537, 52, 550, 231); C.deco("f1pan", 888, 188, 92, 95); C.deco("f1pan", 992, 188, 95, 95);
      C.deco("f1title", 276, 52, 110, 52, "<span>FORTISSIMO</span><b>110</b>");
      C.tx("PEQ In", 57, 72, "f1l"); ledBtn(C, "peq", 57, 103, 30, "red"); C.tx("x3", 138, 72, "f1l"); ledBtn(C, "lmf3", 138, 103, 30, "olive");
      C.tx("x3", 392, 72, "f1l"); ledBtn(C, "hmf3", 392, 103, 30, "olive");
      C.tx("SHEQ In", 585, 72, "f1l"); ledBtn(C, "shv", 578, 103, 30, "red"); C.tx("All Eq", 1040, 72, "f1l"); C.deco("f1all", 1025, 90, 30, 30).title = "All Eq: FX-ul e pornit (se oprește din INSERT)";
      C.deco("f1arc", 172, 60, 96, 96, '<svg viewBox="0 0 96 96"><path d="' + WM.arcPath(48, 48, 44, -2.4, 2.4) + '"/><path d="' + WM.arcPath(48, 48, 38, -2.4, 2.4) + '"/></svg>');
      C.knob("lmf", 220, 108, 50, "yellow");
      lbls(C, [["330", 195, 72, "y"], ["110", 211, 84], ["600", 256, 86, "y"], ["200", 243, 97], ["40", 197, 142], ["120", 190, 154, "y"], ["400", 243, 142], ["1200", 238, 154, "y"]], "f1n");
      C.deco("f1arc", 417, 57, 96, 96, '<svg viewBox="0 0 96 96"><path d="' + WM.arcPath(48, 48, 44, -2.4, 2.4) + '"/><path d="' + WM.arcPath(48, 48, 38, -2.4, 2.4) + '"/></svg>');
      C.knob("hmf", 465, 105, 50, "yellow");
      lbls(C, [["4.5", 447, 71, "y"], ["1.5", 452, 83], ["3", 488, 92], ["9", 507, 92, "y"], [".6", 437, 141], ["1.8", 437, 154, "y"], ["6", 490, 141], ["18", 507, 154, "y"]], "f1n");
      const big = (k, x, y)=>{ tickRing(C, x, y, 92, "f1"); C.knob(k, x, y, 62, "white"); C.tx("0", x, y - 39, "f1n"); C.tx("–", x - 30, y + 62, "f1n"); C.tx("+", x + 30, y + 62, "f1n"); C.deco("f1bell", x - 15, y + 54, 30, 14, '<svg viewBox="0 0 30 14"><path d="M0 7H9M21 7H30M9 7a6 6 0 0 1 12 0a6 6 0 0 1-12 0"/></svg>'); };
      big("lmg", 97, 205); big("hmg", 352, 205);
      const qk = (k, x, y)=>{ tickRing(C, x, y, 66, "f1"); C.knob(k, x, y, 44, "yellow"); C.deco("f1q", x - 36, y + 34, 72, 14, '<svg viewBox="0 0 72 14"><path d="M0 12H6Q12 2 18 12H24M48 12H52L56 2H64L68 12H72"/></svg>'); };
      qk("lmq", 215, 232); qk("hmq", 465, 232);
      const shv = (k, x, y, icon)=>{ tickRing(C, x, y, 92, "f1"); C.knob(k, x, y, 62, "white"); C.tx("0", x, y - 47, "f1n"); C.tx("–", x - 30, y + 52, "f1n"); C.tx("+", x + 30, y + 52, "f1n");
        C.deco("f1bell", x - 15, y + 44, 30, 14, '<svg viewBox="0 0 30 14"><path d="M0 7H9M21 7H30M9 7a6 6 0 0 1 12 0a6 6 0 0 1-12 0"/></svg>'); C.deco("f1shf", x - 52, y - 54, 22, 14, '<svg viewBox="0 0 22 14"><path d="' + icon + '"/></svg>'); };
      shv("lg", 719, 110, "M0 2H6Q11 2 11 7T16 12H22"); shv("hg", 896, 110, "M0 12H6Q11 12 11 7T16 2H22");
      C.knob("lf", 605, 232, 44, "yellow"); clickLbl(C, "lf", [["33", "33", 567, 233], ["56", "56", 574, 212], ["95", "95", 591, 196], ["160", "160", 616, 190], ["270", "270", 645, 196], ["460", "460", 657, 213]], "f1n");
      C.knob("hf", 790, 232, 44, "yellow"); clickLbl(C, "hf", [["3k3", "3.3", 766, 233], ["4k7", "4.7", 768, 212], ["6k8", "6.8", 784, 196], ["10k", "10", 807, 190], ["15k", "15", 829, 196], ["18k", "18", 831, 213]], "f1n");
      for (const [k, t, x] of [["mix", "MIX", 935], ["g", "GAIN", 1040]]){ tickRing(C, x, 230, 62, "f1"); C.knob(k, x, 230, 42, "yellow"); C.tx(t, x, 270, "f1l g"); }
    });
  }

  /* PULSAR EQ P1a / M5: sectiunea MID EQ5 (LO-MID, MID DIP, HI-MID) si HI-LO EQ1 (LO BOOST / ATT, HI BOOST / WIDTH / ATT) */
  function pulsar(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxpuls", 1096, 336, (C)=>{ kscale(C);
      C.setPk = (k, v)=>setP(k, v, null);
      for (const [x, y] of [[22, 18], [1074, 18], [22, 318], [1074, 318]]) C.deco("plscr", x - 9, y - 9, 18, 18);
      C.tx("PULSAR EQ", 74, 51, "pul t"); C.tx("P1a/M5", 61, 77, "pul t");
      const chick = (k, x, y, items)=>{ C.knob(k, x, y, 40, "black").classList.add("chick"); clickLbl(C, k, items, "pun"); };
      chick("5lf", 205, 90, [["200", "200", 167, 76], ["300", "300", 182, 62], ["500", "500", 210, 55], ["700", "700", 237, 62], ["1k", "1000", 252, 76]]);
      chick("5mf", 320, 95, [["200", "200", 282, 116], ["300", "300", 277, 101], ["500", "500", 279, 85], ["700", "700", 282, 66], ["1k", "1", 303, 56], ["1k5", "1.5", 320, 56], ["2k", "2", 338, 56], ["3k", "3", 352, 66], ["4k", "4", 357, 84], ["5k", "5", 357, 101], ["7k", "7", 352, 116]]);
      chick("5hf", 432, 90, [["1k5", "1.5", 395, 76], ["2k", "2", 410, 62], ["3k", "3", 432, 55], ["4k", "4", 455, 62], ["5k", "5", 469, 76]]);
      chick("1lf", 690, 95, [["20", "20", 656, 66], ["30", "30", 676, 58], ["60", "60", 705, 58], ["100", "100", 725, 66]]);
      chick("1hf", 915, 95, [["3k", "3", 873, 95], ["4k", "4", 876, 76], ["5k", "5", 890, 62], ["8k", "8", 913, 56], ["10k", "10", 936, 62], ["12k", "12", 950, 76], ["16k", "16", 952, 95]]);
      chick("1hattf", 1025, 240, [["5k", "5", 990, 220], ["10k", "10", 1025, 200], ["20k", "20", 1062, 220]]);
      const big = (k, x, y)=>{ dotRing(C, x, y, 88, "pu"); C.knob(k, x, y, 62, "black"); C.tx("0", x - 35, y + 38, "pun"); C.tx("10", x + 37, y + 38, "pun"); };
      big("1latt", 575, 95); big("1hw", 800, 95); big("1hatt", 1025, 95); big("5lb", 205, 240); big("5md", 320, 240); big("5hb", 432, 240); big("1lb", 687, 240); big("1hb", 855, 240);
      const wave = '<svg viewBox="0 0 70 12"><path d="M0 9H22Q35 -3 48 9H70"/></svg>';
      for (const [t, x] of [["LO-MID FREQ", 205], ["MID FREQ", 320], ["HI-MID FREQ", 432], ["LO ATT", 575], ["LO FREQ", 690], ["HI WIDTH", 800], ["HI FREQ", 915], ["HI ATT", 1025]]){ C.tx(t, x, 152, "pul"); C.deco("puwave", x - 35, 162, 70, 12, wave); }
      for (const [t, x] of [["LO-MID BOOST", 205], ["MID DIP", 320], ["HI-MID BOOST", 432], ["LO BOOST", 687], ["HI BOOST", 855], ["HI-ATT FREQ", 1025]]) C.tx(t, x, 296, "pul");
      const sect = (k, t, x)=>{ C.tx(t, x, 212, "pul"); ledBtn(C, k, x, 242, 38, "amber"); C.tx("IN", x + 55, 212, "pul");
        const sw = C.deco("putog", x + 44, 226, 22, 32, "<i></i>"); const f = (Q)=>sw.classList.toggle("on", !!(Q[k] ?? true)); f(C.P); C.refs.push(f);
        sw.addEventListener("click", ()=>C.setPk(k, !(C.P[k] ?? true))); sw.title = C.par(k).label; };
      sect("eq5", "MID EQ5", 66); sect("eq1", "HI-LO EQ1", 545);
      dotRing(C, 771, 240, 52, "pu"); C.knob("mix", 771, 240, 34, "black"); C.tx("MIX", 771, 280, "pul");
    });
  }

  /* mach EQ4 (MACH4): SUB, 40 Hz, 160 Hz, 650 Hz, 2.5 kHz, AIR GAIN, AIR FREQ, IN/OUT, AUTO */
  function mach4(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxmach", 1096, 336, (C)=>{ kscale(C);
      C.setPk = (k, v)=>setP(k, v, null);
      C.tx("E", 42, 36, "mclogo e"); C.tx("Q4", 72, 46, "mclogo"); C.tx("mach", 1030, 38, "mcmach");
      for (const [x, y] of [[350, 52], [605, 52], [485, 275], [740, 275]]) C.deco("mcphil", x - 17, y - 17, 34, 34);
      for (const [x, y] of [[33, 165], [1068, 165]]) C.deco("mcscr", x - 8, y - 8, 16, 16);
      const band = (k, kn, x, y, lab, lx, ly, icon)=>{ tickRing(C, x, y, 110, "mc"); C.knob(k, x, y, 68, kn);
        lbls(C, [["0", x, y - 57], ["-3", x - 58, y + 3], ["+3", x + 60, y + 3], ["-5", x - 36, y + 54], ["+5", x + 38, y + 54]], "mcn");
        C.tx(lab, lx, ly, "mcl"); C.deco("mcicon", lx - 14, ly + 12, 28, 12, '<svg viewBox="0 0 28 12"><path d="' + icon + '"/></svg>'); };
      const bell = "M0 6H8M20 6H28M8 6a6 5 0 0 1 12 0a6 5 0 0 1-12 0", shelf = "M0 10H8Q14 10 14 6T20 2H28", lo = "M0 2H8Q14 2 14 6T20 10H28";
      band("sub", "black", 168, 100, "SUB", 248, 46, lo); band("160", "green", 425, 100, "160 Hz", 505, 46, bell); band("2k5", "orange", 680, 100, "2.5 kHz", 760, 46, shelf);
      band("40", "blue", 297, 235, "40 Hz", 378, 258, bell); band("650", "red", 552, 235, "650 Hz", 632, 258, bell);
      tickRing(C, 810, 235, 110, "mc"); C.knob("air", 810, 235, 68, "yellow");
      lbls(C, [["0", 790, 298], ["2", 752, 235], ["4", 781, 185], ["6", 838, 185], ["8", 862, 235], ["10", 832, 298]], "mcn"); C.tx("AIR", 880, 252, "mcl"); C.tx("GAIN", 880, 268, "mcl");
      tickRing(C, 935, 100, 96, "mc"); C.knob("airm", 935, 100, 66, "blue");
      clickLbl(C, "airm", [["OFF", "off", 878, 104], ["2k5", "2.5", 881, 77], ["5k", "5.0", 905, 58], ["10k", "10", 935, 48], ["20k", "20", 964, 58], ["40k", "40", 988, 77]], "mcn");
      C.tx("kHz", 1030, 90, "mcl"); C.deco("mcicon", 1016, 102, 28, 12, '<svg viewBox="0 0 28 12"><path d="' + shelf + '"/></svg>'); C.tx("AIR", 1020, 129, "mcl"); C.tx("FREQ", 1020, 145, "mcl");
      tickRing(C, 70, 128, 54, "mc"); C.knob("mix", 70, 128, 34, "grey"); C.tx("MIX", 70, 165, "mcl");
      C.deco("mcbtn", 88, 231, 34, 34).title = "IN/OUT: FX-ul e pornit (se oprește din INSERT)"; C.deco("mcled on", 143, 241, 14, 14); C.tx("IN/OUT", 105, 282, "mcl");
      const au = C.tog("again", "", 1000, 248, 34, 34, "mcauto"); const al = C.deco("mcled", 943, 241, 14, 14); C.tx("AUTO", 1000, 282, "mcl");
      const fa = (Q)=>al.classList.toggle("on", !!Q.again); fa(C.P); C.refs.push(fa); void au;
    });
  }

  /* SOUL Analog (SOUL): MIX, LF, LMF (÷3), HMF (x3), HF, EQ IN */
  function soul(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxsoul", 1096, 336, (C)=>{ kscale(C);
      C.setPk = (k, v)=>setP(k, v, null);
      for (const [x, y] of [[22, 18], [1074, 18], [22, 318], [1074, 318]]) C.deco("dqscr", x - 8, y - 8, 16, 16);
      C.tx("SOUL Analog", 548, 23, "sotitle"); C.tx("EQ", 548, 318, "sotitle s");
      C.deco("solines", 0, 0, 1096, 336, '<svg viewBox="0 0 1096 336"><path d="M162 34V122L104 182V300M320 34V122L258 186V300M552 40V300M780 34V122L840 182V300M945 34V122L1005 182V300"/></svg>');
      const gk = (k, kn, x, y, lab, lx)=>{ dotRing(C, x, y, 96, "so"); C.knob(k, x, y, 62, kn); if (lab) C.tx(lab, lx, 46, "sol"); };
      gk("mix", "grey", 75, 90, "MIX", 128); C.tx("%", 78, 146, "son");
      for (const [k, kn, x, lab, lx] of [["lg", "grey", 240, "LF", 293], ["lmg", "blue", 400, "LMF", 452], ["hmg", "green", 705, "HMF", 650], ["hg", "purple", 865, "HF", 805]]){ gk(k, kn, x, 90, lab, lx); C.tx("–", x - 30, 140, "son"); C.tx("dB", x, 146, "son"); C.tx("+", x + 30, 140, "son"); }
      const sw = (k, x, t)=>{ const b = C.tog(k, "", x, 95, 38, 52, "sobt"); b.innerHTML = t; const l = C.deco("soled", x - 7, 135, 14, 14); const f = (Q)=>l.classList.toggle("on", !!(Q[k] ?? C.par(k).def)); f(C.P); C.refs.push(f); return b; };
      sw("lmf3", 505, "÷<br>3"); sw("hmf3", 598, "x<br>3");
      C.deco("sobt sostatic", 971, 69, 38, 52, "EQ<br>IN").title = "EQ IN: FX-ul e pornit (se oprește din INSERT)"; C.deco("soled on", 983, 135, 14, 14);
      const fk = (k, kn, x, ls)=>{ dotRing(C, x, 240, 96, "so"); C.knob(k, x, 240, 62, kn); lbls(C, ls, "son"); };
      fk("lf", "grey", 165, [["100", 128, 190], ["200", 165, 182], ["300", 205, 190], ["50", 108, 240], ["30", 130, 288], ["Hz", 165, 291], ["450", 205, 288]]);
      const qls = (x)=>[["0.8", x, 182], ["1.5", x - 47, 212], ["0.3", x + 48, 212], ["3.5", x - 47, 266], ["0.1", x + 48, 266], ["Q", x, 291]];
      fk("lmq", "blue", 325, qls(325)); fk("hmq", "green", 630, qls(630));
      fk("lmf", "blue", 480, [["1", 480, 182], ["0.8", 440, 190], ["1.5", 520, 190], ["0.3", 433, 240], ["2", 527, 240], ["0.2", 440, 288], ["kHz", 480, 291], ["2.5", 520, 288]]);
      fk("hmf", "green", 775, [["3", 775, 182], ["1.5", 740, 190], ["4.5", 812, 190], ["0.8", 727, 240], ["6", 823, 240], ["0.6", 740, 288], ["kHz", 775, 291], ["7", 812, 288]]);
      fk("hf", "purple", 935, [["8", 935, 182], ["5", 898, 190], ["10", 975, 190], ["2", 885, 240], ["14", 990, 240], ["1.5", 898, 288], ["kHz", 935, 291], ["16", 975, 288]]);
      for (const x of [325, 630]) C.deco("soq", x - 40, 280, 80, 14, '<svg viewBox="0 0 80 14"><path d="M0 12L6 2L12 12M68 12V4Q68 2 70 2H76Q78 2 78 4V12"/></svg>');
    });
  }
  /* strip-urile de canal (*EVEN*, *SOUL*, *VINTAGE*, *BUS*, *MASTER*): fiecare modul are fata aparatului lui
     (poarta / compresorul ca pe canal; EQ-ul, TAPE, ENHANCER, LIMITER ca FX-urile). Taburile de sus aleg modulul,
     iar LED-ul din tab il porneste / opreste. Comenzile pe care strip-ul nu le are raman stinse. */
  const STRIPM = {
    "*EVEN*":[["GATE", "ch", "gate", "E88", "g_", "g_on"], ["EQ", "fx", "e88", "E88", "", "eq_on"], ["COMP / LIMITER", "ch", "dyn", "ECL33", "d_", null]],
    "*SOUL*":[["GATE", "ch", "gate", "9000G", "g_", "g_on"], ["EQ", "fx", "soul", "SOUL", "", "eq_on"], ["COMP", "ch", "dyn", "9000C", "d_", "d_on"]],
    "*VINTAGE*":[["76 LIMITER", "ch", "dyn", "76LA", "d_", "d_on"], ["EQ", "fx", "pulsar", "PULSAR", "", null], ["LEVELER", "ch", "dyn", "LA", "l_", "l_on"]],
    "*BUS*":[["WARMTH", "ch", "gate", "WARM", "w_", "w_on"], ["EQ", "fx", "e84", "E84", "", "eq_on"], ["BUS COMP", "ch", "dyn", "SBUS", "d_", "d_on"]],
    "*MASTER*":[["TAPE", "fx", "tape", "TAPE", "t_", "t_on"], ["EQ", "fx", "mach4", "MACH4", "", "eq_on"], ["ENHANCER", "fx", "enh", "ENHANCE", "e_", "e_on"], ["LIMITER", "fx", "plim", "LIMITER", "l_", "l_on"]]
  };
  const stripTab = {};
  function stripx(model, def, P, setP, reg){
    const cfg = STRIPM[model], all = def.sections.flatMap(s=>s[1]), spar = (k)=> all.find(p=>p.key === k);
    const pres = cfg.map(c=>c[4]).filter(Boolean), ons = cfg.map(c=>c[5]).filter(Boolean);
    const own = (c, k)=> !ons.includes(k) && (c[4] ? k.startsWith(c[4]) : !pres.some(pr=>k.startsWith(pr)));
    const wrap = el("div", "facewrap stwrap"), tabs = el("div", "sttabs"), host = el("div", "sthost"); wrap.append(tabs, host);
    const onOf = (c)=> c[5] ? !!(P[c[5]] ?? (spar(c[5]) || {}).def) : true;
    const mods = cfg.map((c, i)=>{
      const [title, kind, face, id, pre, onk] = c, sp = (k)=> pre + k, keys = all.filter(p=>own(c, p.key));
      let sub = null, subP = null;
      if (kind === "ch"){
        const m = {id, name:title, noOn:!onk, params:keys.map(p=>Object.assign({}, p, {key:p.key.slice(pre.length)}))};
        const d = {on:onOf(c)}; for (const p of m.params) d[p.key] = P[sp(p.key)] ?? p.def;
        sub = WF.build(face, m, d, (k, v, from)=>setP(sp(k), v, from), (k, c2)=>reg(sp(k), c2));
        sub.el.querySelectorAll("[data-key]").forEach(e=>{ if (spar(sp(e.dataset.key))) e.dataset.key = sp(e.dataset.key); });
      } else {
        const fd = WFX.DEFS[id], local = {};
        const map = (p)=>{ const s = spar(sp(p.key)); return s && own(c, s.key) ? Object.assign({}, s, {key:p.key, _s:s.key}) : Object.assign({}, p, {_na:true}); };
        const def2 = {name:title, sections:fd.sections.map(([t, ps])=>[t, ps.map(map)])}, ps2 = def2.sections.flatMap(s=>s[1]), pk = (k)=> ps2.find(q=>q.key === k);
        subP = ()=>{ const o = {}; for (const p of ps2) o[p.key] = p._s ? (P[p._s] ?? p.def) : (local[p.key] ?? p.def); return o; };
        sub = CUSTOM[face](id, def2, subP(), (k, v, from)=>{ const p = pk(k); if (p && p._s) setP(p._s, v, from); else local[k] = v; }, (k, c2)=>{ const p = pk(k); if (p && p._s) reg(p._s, c2); });
        for (const p of ps2) if (p._na) sub.el.querySelectorAll('[data-key="' + p.key + '"]').forEach(e=>{ e.classList.add("stna"); e.title = p.label + ": strip-ul " + model + " nu are comanda asta"; });
        sub.el.querySelectorAll("[data-key]").forEach(e=>{ const p = pk(e.dataset.key); if (p && p._s) e.dataset.key = p._s; }); // cheile strip-ului, ca in randul de parametri
      }
      sub.el.classList.add("stmod"); host.appendChild(sub.el);
      const b = el("button", "sttab"); b.innerHTML = "<i></i><span></span>"; b.querySelector("span").textContent = title; b.dataset.mod = String(i);
      const led = b.querySelector("i"); if (!onk) led.style.display = "none"; else { led.dataset.key = onk; led.title = title + " ON / OFF"; }
      led.addEventListener("click", (e)=>{ if (!onk) return; e.stopPropagation(); setP(onk, !onOf(c), null); });
      b.addEventListener("click", ()=>pick(i)); tabs.appendChild(b);
      return {c, sub, subP, b, led};
    });
    let cur = -1;
    const pick = (i)=>{ cur = i; stripTab[model] = i; mods.forEach((m, j)=>{ m.sub.el.style.display = j === i ? "" : "none"; m.b.classList.toggle("on", j === i); }); requestAnimationFrame(()=>mods[i].sub.fit && mods[i].sub.fit()); };
    const paint = ()=> mods.forEach((m)=>{ const on = onOf(m.c); m.led.classList.toggle("lit", on); m.b.classList.toggle("off", !on); m.sub.el.classList.toggle("stoff", !on); });
    pick(Math.min(stripTab[model] ?? 0, mods.length - 1)); paint();
    return {el:wrap, fit:()=>{ const m = mods[cur]; if (m && m.sub.fit) m.sub.fit(); },
      refresh(Q){ P = Q || P; paint(); for (const m of mods){ if (m.subP) m.sub.refresh(m.subP()); else if (m.sub.redraw) m.sub.redraw({on:onOf(m.c)}); } },
      slot:()=>null,
      meter(x){ const m = mods[cur]; if (!m) return; const on = onOf(m.c); if (m.subP) m.sub.meter(x || {}); else if (m.sub.meter) m.sub.meter({on, gr:on ? +((x || {}).gr || 0) : 0, grB:null, inp:(x || {}).inp, out:(x || {}).out}); }};
  }
  /* VSS3 REVERB: pagina TC ICON REMOTE SYSTEM (6 fadere, roata cu presetele, Load); sageata de sus (VIEW) arata
     pagina cu toate comenzile: EARLY REFLECTIONS, REVERB, DECAY, FILTER / MOD */
  /* ordinea faderelor dedusa din imaginea WING Edit (pozitiile la valorile de pornire): DIFFUSE, REV PDLY, DECAY, HI CUT, ER LVL, REV LVL */
  const VSS_FAD = [["diff", "DIFFUSE"], ["rvpdly", "REV PDLY"], ["dcy", "DECAY"], ["hcut", "HI CUT"], ["erlvl", "ER LVL"], ["rvlvl", "REV LVL"]];
  function vss3(model, def, P, setP, reg){
    return abFace(model, def, P, setP, reg, "sk-fxvss", 1096, 336, (C)=>{ kscale(C);
      C.setP = setP; C.reg = reg; C.setPk = (k, v)=>setP(k, v, null);
      C.tx("tc electronic", 148, 30, "vslogo"); C.deco("vsbar", 214, 16, 2, 28); C.tx("TC ICON", 252, 24, "vsicon b"); C.tx("REMOTE SYSTEM", 272, 38, "vsicon");
      const vw = el("button", "abb vsview"); vw.dataset.key = "view"; vw.innerHTML = "<i></i>"; let vv = !!(C.P.view ?? false);
      vw.addEventListener("click", ()=>{ vv = !vv; setP("view", vv, vw); show(); }); vw.setValue = (v)=>{ vv = !!v; show(); }; reg("view", vw); C.put(vw, 1048, 22, {w:64, h:34});
      const simple = C.deco("vspage", 0, 52, 1096, 284), adv = C.deco("vspage vsadv", 0, 52, 1096, 284);
      const into = (pg, f)=>{ const n0 = C.box.childNodes.length; f(); [...C.box.childNodes].slice(n0).forEach(n=>{ if (n !== pg){ n.style.top = (parseFloat(n.style.top) - 52) + "px"; pg.appendChild(n); } }); };
      into(simple, ()=>{
        for (const [x, side] of [[52, "l"], [703, "r"]]) for (let v = 0; v <= 100; v += 10) C.tx(String(v), x, 283 - v * 1.98, "vsn");
        VSS_FAD.forEach(([k, lbl], i)=>{ const x = 111 + i * 107;
          for (let j = 0; j <= 20; j++){ const y = 85 + j * 9.9; C.deco("vstk" + (j % 2 ? " s" : ""), x - 40, y, 80, 1); }
          abFader(C, k, x, 60, 248, "vsf", 50); });
        const wh = C.deco("vswheel", 756, 48, 280, 280, "<div></div>"), list = wh.querySelector("div"); C.deco("vsarrow", 768, 178, 0, 0);
        const p = C.par("preset"), opts = p.opts;
        const paint = (Q)=>{ const cur = Math.max(0, opts.indexOf(String(Q.preset ?? p.def))); list.innerHTML = "";
          for (let d = -3; d <= 3; d++){ const i = cur + d; const r = el("span", "d" + Math.abs(d)); if (i >= 0 && i < opts.length){ r.textContent = opts[i]; r.addEventListener("click", ()=>C.setPk("preset", opts[i])); } list.appendChild(r); }
          wh.title = "PRESET: " + opts[cur] + " (rotița sau clic pe nume; Load îl încarcă pe WING)"; };
        paint(C.P); C.refs.push(paint); wh.dataset.key = "preset";
        let Pc = C.P; C.refs.push((Q)=>{ Pc = Q; });
        wh.addEventListener("wheel", (e)=>{ e.preventDefault(); const cur = Math.max(0, opts.indexOf(String(Pc.preset ?? p.def))), n = Math.min(opts.length - 1, Math.max(0, cur + (e.deltaY > 0 ? 1 : -1))); if (n !== cur) C.setPk("preset", opts[n]); }, {passive:false});
        C.tog("load", "Load", 1046, 304, 60, 30, "vsload");
      });
      into(adv, ()=>{
        const grp = (t, x, w)=>{ C.deco("vsgrp", x, 62, w, 270); C.tx(t, x + w / 2, 74, "vsg"); };
        grp("EARLY REFLECTIONS", 14, 300); grp("REVERB", 322, 300); grp("DECAY", 630, 250); grp("FILTER / MOD", 888, 194);
        const kn = (k, t, x, y)=>{ C.knob(k, x, y, 40, "silver"); C.tx(t, x, y + 26, "vsl"); C.val(k, x, y + 38, "vsv"); };
        const sl = (k, t, x, y, w)=>{ C.tx(t, x, y - 16, "vsl"); C.sel(k, x, y, w, 22, null, "vssel"); };
        sl("ertype", "ER TYPE", 74, 110, 104); sl("ersize", "ER SIZE", 164, 110, 64); sl("erpos", "ER POS", 254, 110, 74);
        kn("erpdly", "ER PDLY", 54, 168); kn("erbal", "ER BAL", 124, 168); kn("erlc", "ER LCUT", 194, 168); kn("ercol", "ER COL", 264, 168); kn("erlvl", "ER LVL", 164, 262);
        sl("rvtype", "REV TYPE", 392, 110, 104); sl("rvwid", "REV WID", 532, 110, 90);
        kn("rvpdly", "REV PDLY", 362, 168); kn("dcy", "DECAY", 432, 168); kn("diff", "DIFFUSE", 502, 168); kn("rvbal", "REV BAL", 572, 168); kn("rvlvl", "REV LVL", 472, 262);
        kn("ldcy", "LO DCY", 660, 120); kn("lmdcy", "LOMID", 722, 120); kn("hmdcy", "HIMID", 784, 120); kn("hdcy", "HI DCY", 846, 120);
        kn("lxo", "LO X/O", 660, 200); kn("mxo", "MID X/O", 722, 200); kn("hxo", "HI X/O", 784, 200); kn("hsoft", "HI SOFT", 846, 200);
        kn("lshv", "LO SHV", 918, 120); kn("lsdmp", "LO DAMP", 988, 120); kn("hcut", "HI CUT", 1052, 120);
        sl("mtype", "MOD TYPE", 918, 212, 52); kn("mrate", "MOD RATE", 988, 200); kn("mwid", "MOD WID", 1052, 200);
      });
      const show = ()=>{ simple.style.display = vv ? "none" : ""; adv.style.display = vv ? "" : "none"; vw.classList.toggle("on", vv); vw.title = vv ? "VIEW: înapoi la pagina cu fadere" : "VIEW: toate comenzile VSS3"; };
      show();
    });
  }
  /* ===== fetele modelelor de canal (GATE / DYNAMICS), desenate dupa imaginile lor din WING Edit =====
     panoul, scalele (puncte, raze, spite, cifre) si scrisul sunt un SVG; butoanele rotative sunt hk-urile obisnuite,
     rotite pe unghiul scalei aparatului; liniutele albe din WING Edit sunt LED-urile butoanelor (butonul e in stanga lor) */
  const RAD = Math.PI / 180;
  const pol = (cx, cy, r, a)=> [+(cx + r * Math.sin(a * RAD)).toFixed(1), +(cy - r * Math.cos(a * RAD)).toFixed(1)];
  const lin = (a0, a1, n)=> Array.from({length:n}, (_, i)=> n > 1 ? a0 + (a1 - a0) * i / (n - 1) : a0);
  const esc = (s)=> String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const sv = {
    dots:(cx, cy, r, angs, rr, cls)=> angs.map(a=>{ const [x, y] = pol(cx, cy, r, a); return `<circle cx="${x}" cy="${y}" r="${rr || 2.2}" class="${cls || "sd"}"/>`; }).join(""),
    rays:(cx, cy, r0, r1, angs, cls)=> angs.map(a=>{ const [x0, y0] = pol(cx, cy, r0, a), [x1, y1] = pol(cx, cy, r1, a); return `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" class="${cls || "sr"}"/>`; }).join(""),
    arc:(cx, cy, r, a0, a1, cls)=> `<path d="${WM.arcPath(cx, cy, r, a0 * RAD, a1 * RAD)}" class="${cls || "sa"}" fill="none"/>`,
    circ:(cx, cy, r, cls)=> `<circle cx="${cx}" cy="${cy}" r="${r}" class="${cls || "sa"}" fill="none"/>`,
    t:(s, x, y, cls, rot)=> `<text x="${x}" y="${y}" class="${cls || "st"}"${rot ? ` transform="rotate(${rot.toFixed(1)} ${x} ${y})"` : ""}>${esc(s)}</text>`,
    ts:(items, cls)=> items.map(([s, x, y, c2])=> sv.t(s, x, y, c2 || cls)).join(""),
    labs:(cx, cy, r, items, cls, rotf)=> items.map(([s, a])=>{ const [x, y] = pol(cx, cy, r, a); return sv.t(s, x, y, cls, rotf ? rotf(a) : 0); }).join(""),
    line:(pts, cls)=> `<polyline points="${pts.map(p=>p.join(",")).join(" ")}" class="${cls || "sl"}" fill="none"/>`,
    rect:(x, y, w, h, cls, rx)=> `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx || 0}" class="${cls || "sa"}"/>`
  };
  const chSvg = (C, inner)=> C.deco("chsvg", 0, 0, 1096, 336, '<svg viewBox="0 0 1096 336">' + inner + "</svg>");
  const chScrews = (C, pts, cls)=> pts.forEach(([x, y])=> C.deco("chscrew " + (cls || ""), x - 8, y - 8, 16, 16));
  // buton cu LED: k = parametrul (sau "on"); onV = valoarea cand e apasat; led = [x, y] (liniuta din WING Edit)
  function chBtn(C, k, text, x, y, w, h, onV, led, cls){
    const p = k === "on" ? {label:"ON", t:"bool", def:true} : C.par(k); if (!p || (k === "on" && C.m.noOn)) return null;
    if (onV === undefined) onV = true;
    const offV = p.t === "bool" ? !onV : p.opts.find(o=>String(o) !== String(onV));
    const b = el("button", "abb chb " + (cls || ""), text), L = led ? C.deco("chlamp " + (cls || ""), led[0] - 5, led[1] - 5, 10, 10) : null;
    let v = C.P[k] ?? p.def;
    const lit = ()=> p.t === "bool" ? !!v === !!onV : String(v) === String(onV);
    const show = ()=>{ b.classList.toggle("on", lit()); if (L) L.classList.toggle("lit", lit()); b.title = p.label + ": " + (p.t === "bool" ? (v ? "ON" : "OFF") : String(v)); };
    b.addEventListener("click", ()=>{ v = lit() ? offV : onV; show(); C.setP(k, v, b); });
    b.setValue = (nv)=>{ v = nv; show(); };
    C.refs.push((Q)=>{ v = Q[k] ?? p.def; show(); });
    if (k !== "on"){ b.dataset.key = k; C.reg(k, b); }
    show(); return C.put(b, x, y, {w, h});
  }
  // comutator cu maner (LIMIT / COMPRESS, ON / POWER): sus = upV
  function chTog(C, k, x, y, upV, cls){
    const p = k === "on" ? {label:"POWER", t:"bool", def:true} : C.par(k); if (!p || (k === "on" && C.m.noOn)) return null;
    const downV = p.t === "bool" ? false : p.opts.find(o=>String(o) !== String(upV));
    const b = el("button", "abb chtog " + (cls || "")); b.innerHTML = "<i></i><b></b>";
    let v = C.P[k] ?? p.def;
    const up = ()=> p.t === "bool" ? !!v : String(v) === String(upV);
    const show = ()=>{ b.classList.toggle("up", up()); b.title = p.label + ": " + (p.t === "bool" ? (v ? "ON" : "OFF") : String(v)); };
    b.addEventListener("click", ()=>{ v = up() ? downV : upV; show(); C.setP(k, v, b); });
    b.setValue = (nv)=>{ v = nv; show(); };
    C.refs.push((Q)=>{ v = Q[k] ?? p.def; show(); });
    if (k !== "on"){ b.dataset.key = k; C.reg(k, b); }
    show(); return C.put(b, x, y, {w:30, h:48});
  }
  // LED-urile reducerii (GR / atenuarea portii): marks de sus in jos; "0" = poarta lucreaza
  function chLeds(C, x, ys, marks, w, h, cls){
    const L = marks.map((mk, i)=> C.deco("chled " + (cls || "") + (cls === "round" && i < 2 ? " red" : ""), x - w / 2, ys[i] - h / 2, w, h));
    C.mets.push((m)=>{ const on = m.on !== false, r = on ? -(m.gr || 0) : 0; marks.forEach((mk, i)=> L[i].classList.toggle("lit", on && (mk > 0 ? r >= mk : r > 0.3))); });
  }
  // VU-ul aparatului (canvas.vu): ac pe pivot sub fereastra, scala cu cifre; marks = [[text, valoare, unghi]]
  function chVU(C, o){
    if (o.frame) C.deco("chvuf " + (o.fcls || o.cls || ""), o.frame[0], o.frame[1], o.frame[2], o.frame[3]);
    const d = C.deco("chvu " + (o.cls || ""), o.x, o.y, o.w, o.h, '<canvas class="vu"></canvas>'), cv = d.querySelector("canvas");
    const M = o.marks; let v = o.rest, fam = null;
    const angOf = (x)=>{
      if (x <= M[0][1]) return M[0][2] - Math.min(4, (M[0][1] - x) * 0.5);
      for (let i = 1; i < M.length; i++) if (x <= M[i][1]) return M[i - 1][2] + (M[i][2] - M[i - 1][2]) * (x - M[i - 1][1]) / (M[i][1] - M[i - 1][1]);
      return M[M.length - 1][2] + Math.min(5, (x - M[M.length - 1][1]) * 0.5);
    };
    const draw = ()=>{
      if (!cv.isConnected || !cv.clientWidth) return;
      const {g, W, H} = WM.prepCanvas(cv, o.h); g.clearRect(0, 0, W, H);
      const px = o.px - o.x, py = o.py - o.y, P = (r, a)=>[px + r * Math.sin(a * RAD), py - r * Math.cos(a * RAD)];
      g.strokeStyle = g.fillStyle = o.ink; g.lineWidth = o.lw || 1.4; g.lineCap = "round";
      if (o.arc !== false){ g.beginPath(); g.arc(px, py, o.r0, (M[0][2] - 90) * RAD, (M[M.length - 1][2] - 90) * RAD); g.stroke(); }
      const tick = (a, r0, r1)=>{ const [x0, y0] = P(r0, a), [x1, y1] = P(r1, a); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
      if (o.red !== undefined){ g.save(); g.strokeStyle = o.redc || "#d2452c"; g.lineWidth = o.redw || 5; g.beginPath(); g.arc(px, py, o.r0 + (o.redw || 5) / 2, (angOf(o.red) - 90) * RAD, (M[M.length - 1][2] - 90) * RAD); g.stroke(); g.restore(); }
      for (let i = 0; i < M.length; i++){
        g.strokeStyle = o.red !== undefined && M[i][1] >= o.red ? (o.redc || "#d2452c") : o.ink;
        tick(M[i][2], o.t0 ?? o.r0, o.r1);
        if (o.minor && i < M.length - 1) tick((M[i][2] + M[i + 1][2]) / 2, o.r0, o.r0 + (o.r1 - o.r0) * 0.55);
      }
      fam = fam || getComputedStyle(cv).fontFamily; g.font = o.font || "700 11px " + fam; g.textAlign = "center"; g.textBaseline = "middle";
      for (const [s, val, a] of M){ const [x, y] = P(o.rl, a); g.fillStyle = o.red !== undefined && val >= o.red ? (o.redc || "#d2452c") : o.ink; g.fillText(s, x, y); }
      g.fillStyle = o.ink;
      if (o.sub){ const f0 = g.font; g.font = o.subf || "700 9px " + fam; for (const [s, a] of o.sub){ const [x, y] = P(o.rs, a); g.fillText(s, x, y); const [x0, y0] = P(o.rs + 9, a), [x1, y1] = P(o.rs + 14, a); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } g.font = f0; }
      for (const [s, x, y, f, c] of o.texts || []){ g.font = f || g.font; g.fillStyle = c || o.ink; g.fillText(s, x - o.x, y - o.y); }
      const a = angOf(v), [x0, y0] = P(o.n0 || 0, a), [x1, y1] = P(o.r1 + (o.nx ?? 4), a);
      g.strokeStyle = o.needle || o.ink; g.lineWidth = o.nw || 1.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    };
    requestAnimationFrame(draw);
    C.mets.push((m)=>{ const t = m.on === false ? o.rest : o.pick(m); v += (t - v) * 0.4; draw(); });
  }
  // grila VU de reducere: auriu "DECIBELS" -20..0 (acul sta la 0 si pleaca spre stanga) si negru "dB COMPRESSION" 0..20
  const grOf = (m)=> Math.max(-24, Math.min(0, m.gr || 0)), compOf = (m)=> Math.min(24, -(m.gr || 0));
  const LAVU = [["-20", -20, -42.6], ["-10", -10, -30.3], ["-7", -7, -18.7], ["-5", -5, -6.7], ["-3", -3, 5.9], ["-2", -2, 18.3], ["-1", -1, 29.9], ["0", 0, 42.9]];
  const SGVU = [["0", 0, -37.6], ["4", 4, -22.5], ["8", 8, -6.5], ["12", 12, 6.5], ["16", 16, 22.5], ["20", 20, 37.6]];
  // scala LA-2A: 101 raze, cifrele 0..100 rotite pe cerc
  const laScale = (cx, cy, r0, r1, rl)=>{
    const A = lin(-130, 130, 101);
    return sv.rays(cx, cy, r0, r1, A.filter((a, i)=> i % 10), "lrm") + sv.rays(cx, cy, r0 - 4, r1 + 5, A.filter((a, i)=> !(i % 10)), "lrM")
      + sv.labs(cx, cy, rl, lin(-130, 130, 11).map((a, i)=>[String(i * 10), a]), "lnum", (a)=> Math.abs(a) <= 105 ? a : a - Math.sign(a) * 90);
  };
  // scala PSE-545: 11 bete groase pe un arc
  const pseRing = (cx, cy, r)=> sv.arc(cx, cy, r + 9, -135, 135, "pa") + sv.rays(cx, cy, r, r + 9, lin(-135, 135, 11), "pr");
  // evantaiul / roata cu spite a aparatelor Neve (ECL33, 88)
  const fan = (cx, cy, r, angs, cls)=> sv.arc(cx, cy, r, angs[0], angs[angs.length - 1], cls || "fa") + sv.rays(cx, cy, 0, r, angs, cls || "fa");
  const wheel = (cx, cy, r, angs, hub, open)=> (open ? sv.arc(cx, cy, r, angs[0], angs[angs.length - 1], "fa") : sv.circ(cx, cy, r, "fa")) + sv.rays(cx, cy, hub || 0, r, angs, "fa") + (hub ? sv.circ(cx, cy, hub, "fa") : "");

  const CHF = {}; // modelul -> {skin, make(C)}; fata are 1096 x 336, ca imaginea din WING Edit

  /* LA LEVELER (Teletronix LA-2A): LIMIT / COMPRESS, GAIN, VU-ul DECIBELS, PEAK REDUCTION, ON / POWER */
  CHF.LA = {skin:"sk-chla", make(C){
    chSvg(C, sv.line([[49, 84], [218, 84], [248, 35], [385, 35]], "lr") + sv.line([[49, 91], [222, 91], [252, 42], [385, 42]], "lr")
      + sv.t("LEVELING AMPLIFIER", 129, 56, "lred") + sv.t("MODEL 2A", 316, 72, "lmod")
      + sv.ts([["LIMIT", 96, 168], ["COMPRESS", 96, 232], ["ON", 968, 168], ["POWER", 968, 232], ["GAIN", 297, 296], ["PEAK REDUCTION", 811, 296]], "lbl")
      + laScale(297, 200, 40, 76, 92) + laScale(811, 200, 40, 76, 92));
    chScrews(C, [[38, 22], [1066, 22], [373, 314], [737, 314], [1077, 314]], "lt");
    chVU(C, {cls:"gold", frame:[420, 68, 265, 177], x:440, y:86, w:226, h:136, px:557, py:260, r0:110, r1:121, rl:137, minor:true, marks:LAVU, ink:"#1c1408",
      texts:[["DECIBELS", 557, 204, "800 11px system-ui"]], pick:grOf, rest:0});
    C.knob("ingain", 297, 200, 96, "black", {arc:[-130, 130]}).classList.add("la2a"); C.knob("peak", 811, 200, 96, "black", {arc:[-130, 130]}).classList.add("la2a");
    chTog(C, "mode", 96, 200, "LIM"); chTog(C, "on", 968, 200, true);
  }};

  /* SOURCE EXTRACTOR (Rupert Neve PSE-545): POWER, ACTIVE, THRESHOLD, DEPTH, FAST, PEAK */
  CHF.PSE = {skin:"sk-chpse", make(C){
    chSvg(C, sv.t("PSE-545", 168, 165, "ptitle") + sv.rect(278, 166, 70, 5, "pline", 2) + sv.t("Source Extractor", 210, 214, "psub")
      + sv.ts([["POWER", 93, 100], ["ACTIVE", 154, 100], ["THRESHOLD", 517, 93], ["DEPTH", 723, 93], ["FAST", 922, 140], ["PEAK", 922, 216]], "plbl")
      + pseRing(517, 195, 52) + pseRing(723, 195, 52)
      + sv.ts([["-12", 517, 120], ["-36", 474, 266], ["+12", 558, 266], ["10", 723, 120], ["0", 681, 266], ["20", 765, 266]], "pnum"));
    chScrews(C, [[34, 36], [1060, 36], [34, 300], [1060, 300]], "lt");
    C.deco("chlamp red pwr", 88, 116, 10, 10); C.deco("chlamp grn act", 149, 116, 10, 10);
    C.refs.push((Q)=>{ const on = Q.on !== false; C.box.querySelector(".pwr").classList.toggle("lit", on); });
    C.mets.push((m)=>{ C.box.querySelector(".act").classList.toggle("lit", m.on !== false && (m.gr || 0) < -0.5); });
    C.box.querySelector(".pwr").classList.toggle("lit", C.P.on !== false);
    C.knob("thr", 517, 195, 92, "black"); C.knob("depth", 723, 195, 92, "black");
    chBtn(C, "fast", "", 862, 140, 40, 40, true, null, "round yel"); chBtn(C, "peak", "", 862, 216, 40, 40, true, null, "round cyn");
  }};

  /* PSE/LA COMBO: PSE-545 urmat de LA-2A, pe acelasi panou */
  CHF.CMB = {skin:"sk-chcmb", make(C){
    C.deco("cmbl", 0, 0, 480, 336); C.deco("cmbr", 480, 0, 616, 336);
    chSvg(C, sv.t("PSE-545", 110, 40, "ptitle sm") + sv.rect(176, 40, 42, 4, "pline", 2) + sv.t("Source Extractor", 134, 71, "psub sm")
      + sv.ts([["ACTIVE", 306, 68], ["FAST", 206, 174], ["PEAK", 206, 249], ["THRESHOLD", 104, 293], ["DEPTH", 306, 293]], "plbl")
      + pseRing(104, 180, 50) + pseRing(306, 180, 50)
      + sv.ts([["-12", 103, 108], ["-36", 62, 256], ["+12", 146, 256], ["-10", 306, 108], ["0", 265, 256], ["-20", 349, 256]], "pnum")
      + sv.line([[512, 180], [478, 336]], "lr") + sv.line([[506, 180], [472, 336]], "lr")
      + sv.line([[660, 79], [872, 79], [913, 30], [1050, 30]], "lr") + sv.line([[660, 86], [876, 86], [917, 37], [1050, 37]], "lr")
      + sv.t("LEVELING AMPLIFIER", 793, 49, "lred") + sv.t("MODEL 2A", 981, 67, "lmod")
      + sv.ts([["LIMIT", 607, 229], ["COMPRESS", 607, 293], ["GAIN", 771, 293], ["PEAK REDUCTION", 971, 293]], "lbl")
      + laScale(770, 192, 44, 76, 92) + laScale(971, 192, 44, 76, 92));
    chScrews(C, [[26, 30], [26, 305], [1068, 28], [1068, 305]], "lt");
    C.deco("chlamp grn act", 301, 82, 10, 10);
    C.mets.push((m)=>{ C.box.querySelector(".act").classList.toggle("lit", m.on !== false && (m.gr || 0) < -0.5); });
    chVU(C, {cls:"gold", frame:[398, 5, 262, 175], x:416, y:22, w:226, h:138, px:530, py:194, r0:108, r1:119, rl:134, minor:true, ink:"#1c1408",
      marks:[["-20", -20, -43.5], ["-10", -10, -30.6], ["-7", -7, -17.9], ["-5", -5, -5.6], ["-3", -3, 7.3], ["-2", -2, 19.5], ["-1", -1, 31.3], ["0", 0, 43.8]],
      texts:[["DECIBELS", 530, 141, "800 11px system-ui"]], pick:grOf, rest:0});
    C.knob("thr", 104, 180, 90, "black"); C.knob("depth", 306, 180, 90, "white");
    chBtn(C, "fast", "", 206, 141, 42, 42, true, null, "round yel"); chBtn(C, "peak", "", 206, 216, 42, 42, true, null, "round cyn");
    C.knob("ingain", 770, 192, 92, "black", {arc:[-130, 130]}).classList.add("la2a"); C.knob("cpeak", 971, 192, 92, "black", {arc:[-130, 130]}).classList.add("la2a");
    chTog(C, "cmode", 605, 262, "LIM");
  }};

  /* 76 LIMITER AMP (UREI 1176): INPUT, OUTPUT, ATTACK, RELEASE, RATIO 20 / 12 / 8 / 4 / ALL, VU-ul dB */
  CHF["76LA"] = {skin:"sk-ch76", make(C){
    const big = (cx, cy)=> sv.dots(cx, cy, 64, lin(-157, 157, 17), 2.2, "sd")
      + sv.labs(cx, cy, 78, [["-48", -157], ["-42", -118], ["-36", -79], ["-30", -39], ["-24", 0], ["-18", 39], ["-12", 79], ["-6", 118], ["0", 157]], "wnum");
    const sm = (cx, cy)=> sv.dots(cx, cy, 45, lin(-135, 135, 7), 2.2, "sd") + sv.labs(cx, cy, 55, [["1", -135], ["3", -45], ["5", 45], ["7", 135]], "wnum");
    chSvg(C, big(145, 165) + big(368, 165) + sm(575, 103) + sm(575, 230)
      + sv.ts([["INPUT", 143, 263], ["OUTPUT", 368, 263], ["ATTACK", 576, 159], ["RELEASE", 576, 286], ["RATIO", 722, 56]], "wlbl")
      + sv.ts([["20", 683, 97], ["12", 683, 145], ["8", 685, 192], ["4", 685, 240]], "wnum b")
      + sv.t("76  LIMITING  AMPLIFIER", 887, 262, "w76"));
    chScrews(C, [[24, 32], [1058, 32], [24, 303], [1058, 303]], "dk");
    chVU(C, {cls:"gold", fcls:"blk", frame:[765, 62, 250, 160], x:778, y:75, w:222, h:96, px:885, py:300, r0:162, r1:176, rl:199, minor:true, ink:"#1c1408",
      marks:[["-20", -20, -26.3], ["-10", -10, -16.8], ["-7", -7, -8.4], ["-5", -5, 0.6], ["-3", -3, 8.1], ["-1", -1, 17.3], ["0", 0, 26]],
      texts:[["dB", 887, 155, "800 10px system-ui"]], pick:grOf, rest:0});
    C.knob("in", 145, 165, 82, "silver", {arc:[-157, 157]}); C.knob("out", 368, 165, 82, "silver", {arc:[-157, 157]});
    C.knob("att", 575, 103, 62, "black"); C.knob("rel", 575, 230, 62, "black");
    C.bset("ratio", [["20", "", 722, 97, 30, 22], ["12", "", 722, 145, 30, 22], ["8", "", 722, 192, 30, 22], ["4", "", 722, 240, 30, 22], ["ALL", "ALL", 722, 287, 40, 22]], "ch76r");
  }};

  /* SOUL 9000 (SSL 9000, compresorul de canal) */
  const ssl9k = (cx, cy, lo, hi)=> sv.dots(cx, cy, 44, lin(-150, 150, 11), 2.4, "sd") + sv.t(lo, cx - 36, cy + 48, "snum") + sv.t(hi, cx + 32, cy + 48, "snum");
  CHF["9000C"] = {skin:"sk-ch9k", make(C){
    chSvg(C, sv.t("SOUL 9000", 552, 22, "stitle") + sv.t("Channel Compressor", 557, 309, "ssub")
      + sv.ts([["20", 167, 152], ["14", 167, 184], ["10", 167, 216], ["6", 167, 248], ["3", 167, 280]], "snum")
      + ssl9k(432, 215, "-30", "18") + ssl9k(672, 123, "0.1", "4") + ssl9k(912, 215, "1.1", "100")
      + sv.ts([["THRESHOLD", 432, 280], ["RELEASE", 672, 184], ["ATTACK", 672, 280], ["RATIO", 912, 280]], "slbl"));
    chScrews(C, [[24, 24], [1066, 24], [24, 312], [1066, 312]], "dk");
    chLeds(C, 194, [152, 184, 216, 248, 280], [20, 14, 10, 6, 3], 12, 12, "round");
    chBtn(C, "on", "ON", 172, 95, 56, 28, true, [230, 95], "ssl");
    chBtn(C, "fast", "FAST", 652, 240, 56, 28, true, [710, 240], "ssl");
    chBtn(C, "peak", "PEAK", 893, 95, 56, 28, true, [951, 95], "ssl");
    C.knob("thr", 432, 215, 62, "black", {arc:[-150, 150]}); C.knob("rel", 672, 123, 62, "black", {arc:[-150, 150]}); C.knob("ratio", 912, 215, 62, "black", {arc:[-150, 150]});
  }};
  /* SOUL 9000 GATE (SSL 9000, poarta / expanderul de canal) */
  CHF["9000G"] = {skin:"sk-ch9k g", make(C){
    chSvg(C, sv.t("SOUL 9000", 552, 22, "stitle") + sv.t("Gate/Expander", 552, 312, "ssub")
      + sv.ts([["20", 126, 152], ["14", 126, 184], ["10", 126, 216], ["6", 126, 248], ["3", 126, 280]], "snum")
      + ssl9k(352, 215, "0.1", "4") + ssl9k(552, 123, "-40", "0") + ssl9k(752, 215, "0", "40") + ssl9k(952, 123, "0", "4")
      + sv.ts([["RELEASE", 352, 280], ["THRESHOLD", 552, 184], ["EXPAND", 552, 280], ["RANGE", 752, 280], ["HOLD", 952, 184], ["ATTACK", 952, 280]], "slbl"));
    chScrews(C, [[24, 24], [1066, 24], [24, 312], [1066, 312]], "dk");
    chLeds(C, 153, [152, 184, 216, 248, 280], [20, 14, 10, 6, 3], 12, 12, "round");
    chBtn(C, "on", "ON", 145, 95, 56, 28, true, [203, 95], "ssl");
    chBtn(C, "mode", "EXP", 534, 240, 56, 28, "EXP", [592, 240], "ssl");
    chBtn(C, "fast", "FAST", 935, 240, 56, 28, true, [993, 240], "ssl");
    C.knob("rel", 352, 215, 62, "black", {arc:[-150, 150]}); C.knob("thr", 552, 123, 62, "black", {arc:[-150, 150]});
    C.knob("range", 752, 215, 62, "black", {arc:[-150, 150]}); C.knob("hld", 952, 123, 62, "black", {arc:[-150, 150]});
  }};

  /* SOUL BUS COMP (SSL G-Bus): VU-ul dB COMPRESSION, ATTACK, RELEASE, RATIO, THRESHOLD, MAKEUP, IN */
  CHF.SBUS = {skin:"sk-chsg", make(C){
    const six = lin(-76, 76, 6);
    const step = (cx, cy, items)=> sv.dots(cx, cy, 44, six, 2.4, "sd") + sv.labs(cx, cy, 58, items.map((s, i)=>[s, six[i]]), "gnum");
    const ring = (cx, cy, lo, hi)=> sv.dots(cx, cy, 44, lin(-135, 135, 11), 2.4, "sd") + sv.t(lo, cx - 35, cy + 50, "gnum") + sv.t(hi, cx + 31, cy + 50, "gnum") + sv.t("dB", cx, cy + 54, "gnum sm");
    chSvg(C, sv.rect(130, 38, 250, 258, "sgbox", 3) + sv.rect(143, 195, 225, 95, "sgpl", 2)
      + sv.t("SOUL G", 255, 243, "sgt") + sv.t("Bus Compressor", 255, 270, "sgs")
      + step(552, 103, ["0.1", "0.3", "1", "3", "10", "30"]) + step(751, 103, ["0.1", "0.2", "0.4", "0.8", "1.6", "auto"]) + step(938, 103, ["1.5", "2", "3", "4", "5", "10"])
      + ring(552, 230, "-40", "0") + ring(751, 230, "-6", "+12")
      + sv.ts([["mS", 551, 156, "glbl sm"], ["ATTACK", 551, 170], ["S", 751, 156, "glbl sm"], ["RELEASE", 751, 170], ["RATIO", 938, 170], ["THRESHOLD", 551, 298], ["MAKEUP", 751, 298]], "glbl")
      + sv.rect(910, 208, 83, 48, "sgin", 1));
    chScrews(C, [[24, 24], [1066, 24], [24, 312], [1066, 312], [258, 209]], "dk");
    chVU(C, {cls:"blk", x:143, y:50, w:225, h:135, px:254, py:248, r0:126, t0:126, r1:143, rl:155, arc:false, marks:SGVU, ink:"#eceae4", needle:"#f2f2f2",
      texts:[["dB", 255, 152, "700 10px system-ui"], ["COMPRESSION", 255, 166, "800 10px system-ui"]], pick:compOf, rest:0, n0:60});
    C.knob("att", 552, 103, 70, "black", {arc:[-76, 76]}); C.knob("rel", 751, 103, 70, "black", {arc:[-76, 76]}); C.knob("ratio", 938, 103, 70, "black", {arc:[-76, 76]});
    C.knob("thr", 552, 230, 70, "black"); C.knob("gain", 751, 230, 70, "black");
    chBtn(C, "on", "IN", 951, 232, 60, 34, true, null, "sgin");
  }};

  /* SOUL WARMTH PRE (preamplificatorul SSL): IN, HARMONICS, DRIVE, TRIM, COLOR, MIX */
  CHF.WARM = {skin:"sk-chsw", make(C){
    const ring = (cx, cy, lo, hi, u)=> sv.dots(cx, cy, 44, lin(-135, 135, 11), 2.4, "sd") + sv.t(lo, cx - 36, cy + 50, "gnum") + sv.t(hi, cx + 36, cy + 50, "gnum") + (u ? sv.t(u, cx - 3, cy + 53, "gnum sm") : "");
    chSvg(C, sv.t("SOUL Warmth", 552, 32, "swt") + sv.t("Preamp", 552, 310, "sws")
      + ring(192, 215, "2nd", "3rd") + ring(371, 118, "10%", "125%") + ring(552, 215, "-18", "+6", "dB") + ring(727, 118, "−", "+") + ring(906, 215, "0%", "100%")
      + sv.ts([["HARMONICS", 192, 281], ["DRIVE", 371, 184], ["TRIM", 552, 281], ["COLOR", 727, 184], ["MIX", 906, 281]], "glbl"));
    C.deco("chjack", 24, 140, 40, 40); C.deco("chjack lit", 1032, 140, 40, 40);
    chBtn(C, "on", "IN", 192, 95, 54, 28, true, [233, 95], "ssl gold");
    C.knob("hrm", 192, 215, 70, "black"); C.knob("drv", 371, 118, 70, "black"); C.knob("trim", 552, 215, 70, "black");
    C.knob("col", 727, 118, 70, "black"); C.knob(C.par("wmix") ? "wmix" : "mix", 906, 215, 70, "black"); // in strip-ul *BUS* MIX-ul e w_mix
  }};

  /* EVEN COMP/LIM (Neve 33609): COMPRESS (RECOVERY, GAIN, THRESHOLD, RATIO, in, fast / slow), LIMIT, VU-ul dB COMPRESSION */
  CHF.ECL33 = {skin:"sk-chev", make(C){
    const six = lin(-75, 75, 6), five = lin(-76, 76, 5), sev = lin(-72, 72, 7), whl = lin(-150, 150, 11);
    chSvg(C, sv.line([[472, 20], [472, 312]], "evdiv") + sv.line([[712, 20], [712, 312]], "evdiv")
      + sv.ts([["COMPRESS", 240, 28], ["LIMIT", 625, 28]], "evh")
      + fan(152, 98, 38, [-90, ...six, 90]) + sv.labs(152, 98, 54, ["100", "400", "800", "1500", "auto 1", "auto 2"].map((s, i)=>[s, six[i]]), "evn")
      + fan(300, 98, 34, [-90, ...sev, 90]) + sv.labs(300, 98, 50, ["-6", "-3", "0", "+3", "+6", "+9", "+12"].map((s, i)=>[s, sev[i]]), "evn")
      + wheel(152, 240, 40, whl) + sv.ts([["-35", 118, 283], ["-5", 183, 283], ["dB", 151, 293]], "evn")
      + fan(311, 238, 38, [-90, ...five, 90]) + sv.labs(311, 238, 52, ["1.5", "2", "3", "4", "6"].map((s, i)=>[s, five[i]]), "evn")
      + fan(550, 98, 38, [-90, ...six, 90]) + sv.labs(550, 98, 54, ["50", "100", "200", "800", "auto 1", "auto 2"].map((s, i)=>[s, six[i]]), "evn")
      + wheel(550, 240, 40, whl) + sv.ts([["-12", 520, 283], ["0", 578, 283], ["dB", 550, 272]], "evn")
      + sv.ts([["mS", 151, 149, "evn"], ["RECOVERY", 151, 160], ["GAIN", 300, 160], ["COMPRESS", 415, 160], ["THRESHOLD", 151, 304], ["RATIO", 311, 304], ["ATTACK", 415, 304],
        ["mS", 550, 149, "evn"], ["RECOVERY", 550, 160], ["LIMIT", 655, 160], ["THRESHOLD", 551, 304], ["ATTACK", 655, 304]], "evl")
      + sv.ts([["in", 415, 64], ["fast", 415, 205], ["slow", 415, 275], ["in", 655, 64], ["fast", 655, 205], ["slow", 655, 275]], "evn b")
      + sv.t("Even", 792, 299, "evlogo") + sv.t("COMPRESSOR/LIMITER", 946, 302, "evsub"));
    chScrews(C, [[18, 30], [18, 306], [1076, 30], [1076, 306]], "dk");
    chVU(C, {cls:"blk", frame:[772, 22, 250, 163], x:785, y:38, w:223, h:102, px:897, py:208, r0:126, t0:126, r1:143, rl:155, arc:false, marks:SGVU, ink:"#eceae4", needle:"#f2f2f2",
      texts:[["dB", 897, 113, "700 10px system-ui"], ["COMPRESSION", 897, 126, "800 10px system-ui"]], pick:compOf, rest:0, n0:60});
    C.knob("crec", 152, 98, 56, "black", {arc:[-75, 75]}); C.knob("gain", 300, 98, 56, "black", {arc:[-72, 72]});
    C.knob("cthr", 152, 240, 50, "black", {arc:[-150, 150]}); C.knob("ratio", 311, 238, 56, "black", {arc:[-76, 76]});
    C.knob("lrec", 550, 98, 56, "black", {arc:[-75, 75]}); C.knob("lthr", 550, 240, 50, "black", {arc:[-150, 150]});
    chBtn(C, "con", "", 415, 110, 34, 34, true, null, "evsq"); chTog(C, "cfast", 415, 240, true, "ev");
    chBtn(C, "lon", "", 655, 110, 34, 34, true, null, "evsq"); chTog(C, "lfast", 655, 240, true, "ev");
    chBtn(C, "on", "POWER", 897, 205, 70, 22, true, null, "evpw");
  }};

  /* EVEN 88 GATE / EVEN 88 COMP (Neve 88RS): ON, LED-urile, roti cu spite si cifre, FAST, -40 / -20, KNEE */
  const n88leds = (C, marks)=>{ chLeds(C, 128, [137, 169, 201, 233, 265], marks, 30, 9, "bar"); chBtn(C, "on", "ON", 125, 80, 56, 28, true, [168, 80], "neve"); };
  CHF.E88 = {skin:"sk-ch88", make(C){
    const hy = lin(-145, 150, 6), th = lin(-150, 150, 11), rg = [-148, -90, -30, 30, 90, 148], rl = [-148, 0, 148];
    chSvg(C, sv.ts([["50", 98, 137], ["25", 98, 169], ["12", 98, 201], ["6", 98, 233], ["0", 98, 265]], "nnum")
      + wheel(352, 150, 48, hy, 10, true) + sv.labs(352, 150, 54, [["5", hy[1]], ["10", hy[2]], ["15", hy[3]], ["20", hy[4]], ["25", hy[5]]], "nnum") + sv.rect(299, 182, 32, 16, "nbox", 1) + sv.t("EXP", 315, 190, "nnum sm")
      + wheel(553, 148, 48, th, 10) + sv.ts([["-40", 526, 191], ["0", 580, 191], ["dB", 553, 174]], "nnum") + sv.line([[497, 150], [491, 150], [491, 212]], "nbr")
      + wheel(755, 150, 48, rg, 10, true) + sv.labs(755, 150, 54, [["10", -90], ["25", -30], ["35", 30], ["50", 90]], "nnum") + sv.ts([["0", 727, 193], ["60", 783, 193], ["dB", 755, 174]], "nnum")
      + wheel(953, 150, 48, lin(-148, 148, 5), 10, true) + sv.ts([["0.5", 955, 101], ["0.1", 928, 193], ["3", 980, 193], ["S", 955, 203]], "nnum")
      + sv.ts([["ATTACK", 217, 214], ["HYSTERESIS", 354, 214], ["THRESHOLD", 555, 214], ["RANGE", 755, 214], ["RELEASE", 955, 214]], "nlbl")
      + sv.t("Even", 851, 297, "evlogo") + sv.t("88-GATE", 946, 302, "evsub"));
    chScrews(C, [[42, 22], [1054, 22], [42, 306], [1054, 306]], "dk");
    n88leds(C, [50, 25, 12, 6, 0]);
    chBtn(C, "fast", "FAST", 220, 246, 60, 28, true, [266, 246], "neve");
    chBtn(C, "m40", "-40", 487, 246, 50, 28, true, [532, 246], "neve");
    C.knob("hyst", 352, 150, 56, "black", {arc:[-145, 150]}); C.knob("thr", 553, 148, 56, "black", {arc:[-150, 150]});
    C.knob("range", 755, 150, 56, "black", {angf:(v)=>{ const X = [0, 10, 25, 35, 50, 60]; v = Math.max(0, Math.min(60, +v)); let i = 1; while (i < 5 && v > X[i]) i++; return rg[i - 1] + (rg[i] - rg[i - 1]) * (v - X[i - 1]) / (X[i] - X[i - 1]); }});
    C.knob("rel", 953, 150, 56, "black", {arc:[-148, 148]});
  }};
  CHF.E88C = {skin:"sk-ch88 c", make(C){
    const th = lin(-150, 150, 11), ra = lin(-148, 148, 7), re = lin(-148, 148, 7);
    chSvg(C, sv.ts([["20", 97, 137], ["15", 97, 169], ["10", 97, 201], ["5", 97, 233], ["0", 97, 265]], "nnum")
      + wheel(305, 148, 48, th, 10) + sv.ts([["20", 281, 191], ["-10", 329, 191], ["dB", 305, 201]], "nnum") + sv.line([[241, 150], [235, 150], [235, 212]], "nbr")
      + wheel(605, 148, 48, ra, 10, true) + sv.ts([["3", 605, 101], ["1", 580, 191]], "nnum") + sv.rect(621, 183, 30, 16, "nbox", 1) + sv.t("LIM", 636, 191, "nnum sm")
      + wheel(905, 148, 48, re, 10, true) + sv.ts([["0.2", 905, 101], ["0.01", 878, 191], ["s", 905, 201]], "nnum") + sv.rect(921, 183, 42, 16, "nbox", 1) + sv.t("AUTO", 942, 191, "nnum sm")
      + sv.ts([["THRESHOLD", 305, 214], ["KNEE", 455, 214], ["RATIO", 605, 214], ["ATTACK", 755, 214], ["RELEASE", 905, 214]], "nlbl")
      + sv.t("Even", 851, 297, "evlogo") + sv.t("88-COMP", 948, 302, "evsub"));
    chScrews(C, [[42, 22], [1054, 22], [42, 306], [1054, 306]], "dk");
    n88leds(C, [20, 15, 10, 5, 0]);
    chBtn(C, "thrpull", "-20", 231, 244, 50, 28, true, [276, 244], "neve");
    chBtn(C, "knee", "HARD", 451, 244, 60, 28, "HARD", [498, 244], "neve");
    chBtn(C, "att", "FAST", 751, 244, 60, 28, "FAST", [798, 244], "neve");
    C.knob("thr", 305, 148, 56, "black", {arc:[-150, 150]}); C.knob("ratio", 605, 148, 56, "black", {arc:[-148, 148]}); C.knob("rel", 905, 148, 56, "black", {arc:[-148, 148]});
  }};

  /* ---- lotul 2 ---- */
  // unghiul dupa un tabel [valoare, grade] (lg: interpolare logaritmica); idxTab: pentru o lista (enum), dupa pozitia in lista
  const tabAng = (T, lg)=> (v)=>{ v = +v; const f = (x)=> lg ? Math.log(Math.max(x, 1e-9)) : x;
    if (v <= T[0][0]) return T[0][1];
    for (let i = 1; i < T.length; i++) if (v <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (f(v) - f(T[i - 1][0])) / (f(T[i][0]) - f(T[i - 1][0]));
    return T[T.length - 1][1]; };
  const idxTab = (p, known)=>{ // known: [[valoare, grade]] pentru cateva optiuni; restul se intercaleaza dupa pozitie
    const K = known.map(([v, a])=>[p.opts.findIndex(o=>String(o) === String(v)), a]).filter(k=>k[0] >= 0).sort((a, b)=>a[0] - b[0]);
    const A = p.opts.map((o, i)=>{ if (i <= K[0][0]) return K[0][1]; for (let j = 1; j < K.length; j++) if (i <= K[j][0]) return K[j - 1][1] + (K[j][1] - K[j - 1][1]) * (i - K[j - 1][0]) / (K[j][0] - K[j - 1][0]); return K[K.length - 1][1]; });
    return (v)=> A[Math.max(0, p.opts.findIndex(o=>String(o) === String(v)))];
  };
  const idxAng = (p, angs)=> (v)=> angs[Math.max(0, p.opts.findIndex(o=>String(o) === String(v)))];
  // rand de LED-uri; val(m) = cat arata; lit(mk, x) = aprins
  function chLedRow(C, pts, marks, w, h, cls, val, lit){
    const L = pts.map(([x, y])=> C.deco("chled " + (cls || ""), x - w / 2, y - h / 2, w, h));
    C.mets.push((m)=>{ const on = m.on !== false, x = on ? val(m) : null; marks.forEach((mk, i)=> L[i].classList.toggle("lit", on && x !== null && lit(mk, x, i))); });
    return L;
  }
  // buton care apasa KEY SOLO din antetul paginii (SOLO la de-esser)
  function chSolo(C, x, y, w, h, cls){
    const b = el("button", "abb chb " + (cls || "")); b.title = "SOLO: asculți doar ce prinde de-esser-ul (KEY SOLO)";
    const ks = ()=> [...((b.closest(".wpg") || {}).querySelectorAll ? b.closest(".wpg").querySelectorAll(".whdr button") : [])].find(x=>/KEY SOLO/.test(x.textContent));
    b.addEventListener("click", ()=>{ const k = ks(); if (k){ k.click(); b.classList.toggle("on", k.classList.contains("on")); } });
    const sync = ()=>{ const k = ks(); if (k) b.classList.toggle("on", k.classList.contains("on")); else b.disabled = true; };
    requestAnimationFrame(sync); C.refs.push(sync); C.mets.push(()=>{ if (!b.disabled) sync(); });
    return C.put(b, x, y, {w, h});
  }
  const bdxLogo = (x, y, num, sub)=> `<text x="${x}" y="${y}" class="bdxl"><tspan class="r">bdx</tspan> ${num}</text>` + sv.t(sub, x, y + 30, "bdxs");

  /* BDX 160 COMP (dbx 160): THRESHOLD (BELOW / ABOVE), COMPRESSION, OUTPUT GAIN, VU-ul DECIBELS, POWER */
  CHF.B160 = {skin:"sk-chb16", make(C){
    const ta = [-110, -66.5, -24, 25, 63, 113], ga = lin(-152, 152, 7);
    chSvg(C, sv.rect(0, 0, 46, 336, "wood") + sv.rect(1050, 0, 46, 336, "wood") + sv.rect(46, 0, 1004, 22, "rail") + sv.rect(46, 314, 1004, 22, "rail")
      + sv.ts([["THRESHOLD", 168, 62], ["COMPRESSION", 368, 62], ["OUTPUT GAIN", 568, 62]], "bh")
      + sv.ts([["BELOW", 100, 96], ["ABOVE", 236, 96], ["POWER", 168, 248]], "bl")
      + sv.rays(168, 170, 42, 50, ta, "bt") + sv.ts([["0.01", 106, 193], ["0.05", 106, 143], ["0.1", 141, 110], ["0.5", 196, 110], ["1", 222, 143], ["5", 222, 193]], "bn")
      + sv.rays(368, 160, 54, 63, lin(-150, 150, 11), "bt") + sv.ts([["1:1.1", 332, 228], ["1:50", 414, 228]], "bn")
      + sv.rays(568, 165, 40, 47, ga, "bt") + sv.labs(568, 165, 60, ["-6", "-3", "0", "+3", "+6", "+9", "+12"].map((s, i)=>[s, ga[i]]), "bn")
      + bdxLogo(852, 260, "160", "Compressor/Limiter"));
    chVU(C, {cls:"orng", fcls:"blk", frame:[722, 55, 263, 175], x:742, y:76, w:222, h:134, px:852, py:235, r0:104, r1:115, rl:131, minor:true, ink:"#1a1008",
      marks:[["-20", -20, -44.9], ["-15", -15, -30.3], ["-10", -10, -15.7], ["-5", -5, -0.4], ["0", 0, 15.3], ["+5", 5, 30.6], ["+10", 10, 44.6]],
      texts:[["DECIBELS", 852, 190, "800 11px system-ui"]], pick:grOf, rest:0});
    C.deco("chlamp red pwr", 163, 222, 10, 10); C.refs.push((Q)=> C.box.querySelector(".pwr").classList.toggle("lit", Q.on !== false)); C.box.querySelector(".pwr").classList.toggle("lit", C.P.on !== false);
    chLedRow(C, [[100, 114]], [0], 10, 10, "round grn2", (m)=> m.gr || 0, (mk, x)=> x >= -0.3);
    chLedRow(C, [[236, 114]], [1], 10, 10, "round grn2 r", (m)=> m.gr || 0, (mk, x)=> x < -0.3);
    C.knob("thr", 168, 170, 76, "black", {angf:tabAng([[0.01, -110], [0.05, -66.5], [0.1, -24], [0.5, 25], [1, 63], [5, 113]], true)});
    C.knob("comp", 368, 160, 90, "black", {arc:[-150, 150]}); C.knob("gain", 568, 165, 72, "black", {arc:[-152, 152]});
  }};

  /* BDX 560 EASY (dbx 560A): BYPASS, LED-urile, BELOW / ABOVE, EASY, THRESHOLD, COMPRESSION RATIO, OUTPUT GAIN */
  CHF.B560 = {skin:"sk-chbdx", make(C){
    const xs = [367, 399, 431, 463, 495, 527, 559, 591, 623, 655, 687, 719, 751, 783, 815, 847, 879, 911, 941], vals = [40, 30, 20, 15, 10, 8, 6, 5, 4, 3, 2, 1, 0, 1, 2, 4, 6, 10, 20];
    const RA = [-140, -120, -100, -79, -64, -46, -28.5, 2, 33.5, 49, 64, 79.5, 98.6, 116, 138];
    chSvg(C, sv.ts(vals.map((v, i)=>[i === 18 ? "+20" : String(v), xs[i], 66]), "bn") + sv.line([[735, 97], [775, 97]], "bw") + sv.t("GAIN REDUCTION", 840, 97, "bl")
      + sv.ts([["BYPASS", 134, 70], ["BELOW", 102, 201], ["ABOVE", 167, 201], ["EASY", 134, 264]], "bl") + sv.line([[134, 183], [134, 225]], "bw")
      + sv.arc(327, 235, 47, -140, 140, "bw") + sv.dots(327, 235, 52, lin(-150, 150, 7), 2, "sd")
      + sv.ts([["-40", 287, 280], ["-30", 264, 240], ["-20", 276, 193], ["-10", 327, 172], ["0", 373, 193], ["10", 388, 240], ["20", 366, 280], ["dB", 327, 284]], "bn")
      + sv.arc(624, 235, 47, -140, 140, "bw") + sv.dots(624, 235, 52, RA, 2, "sd")
      + sv.ts([["1:1", 587, 280], ["2:1", 560, 223], ["3:1", 563, 205], ["4:1", 575, 188], ["5:1", 592, 176], ["10:1", 661, 179], ["∞:1", 684, 206], ["-5:1", 689, 223], ["-3:1", 690, 245], ["-2:1", 684, 264], ["-1:1", 664, 280]], "bn")
      + sv.arc(920, 235, 47, -140, 140, "bw") + sv.ts([["-6", 884, 280], ["dB", 920, 284], ["+12", 960, 280]], "bn")
      + sv.ts([["THRESHOLD", 327, 297], ["COMPRESSION", 624, 296], ["RATIO", 624, 310], ["OUTPUT GAIN", 920, 297]], "bl")
      + bdxLogo(1023, 60, "560", "EasyCompressor"));
    chScrews(C, [[42, 15], [1052, 15], [42, 320], [1052, 320]], "dk");
    // stanga: reducerea (1..40 dB); dreapta: cat e intrarea peste prag (1..+20 dB)
    chLedRow(C, xs.map(x=>[x, 84]), vals, 9, 7, "bdx", (m)=>[-(m.gr || 0), (m.inp ?? -120) + 18 - (+C.P.thr || 0)],
      (mk, x, i)=> i < 12 ? x[0] >= mk : i === 12 ? x[0] > 0.3 : x[1] >= mk);
    C.refs.push((Q)=>{ C.P = Q; });
    chLedRow(C, [[70, 201]], [0], 10, 10, "round grn2", (m)=> (m.inp ?? -120) + 18 - (+C.P.thr || 0), (mk, x)=> x <= 0);
    chLedRow(C, [[199, 201]], [1], 10, 10, "round grn2 r", (m)=> (m.inp ?? -120) + 18 - (+C.P.thr || 0), (mk, x)=> x > 0);
    chBtn(C, "on", "", 134, 98, 34, 20, false, null, "bdxs");
    chBtn(C, "easy", "", 134, 240, 34, 20, true, null, "bdxs");
    C.knob("thr", 327, 235, 78, "black", {arc:[-150, 150]}); C.knob("ratio", 624, 235, 78, "black", {angf:idxAng(C.par("ratio"), RA)}); C.knob("gain", 920, 235, 78, "black", {arc:[-140, 140]});
  }};

  /* BDX902 DEESSER (dbx 902): LED-urile GAIN REDUCTION, IN, SOLO, HF ONLY, FREQUENCY, RANGE */
  CHF.DS902 = {skin:"sk-chbdx", make(C){
    const xs = [336, 368, 400, 432, 464, 496, 528, 560, 592, 624], vals = [20, 15, 10, 8, 6, 5, 4, 3, 2, 1];
    chSvg(C, sv.ts(vals.map((v, i)=>[String(v), xs[i], 62]), "bn") + sv.line([[640, 95], [680, 95]], "bw") + sv.t("GAIN REDUCTION", 742, 95, "bl")
      + sv.ts([["IN", 135, 264], ["SOLO", 271, 264], ["HF ONLY", 406, 264]], "bl")
      + sv.arc(623, 240, 47, -140, 140, "bw") + sv.dots(623, 240, 52, [-65, 0, 65], 2, "sd")
      + sv.ts([["800", 581, 280], ["1.4k", 558, 210], ["2.6k", 622, 170], ["4.4k", 690, 210], ["8k", 661, 280], ["Hz", 623, 282]], "bn")
      + sv.arc(920, 240, 47, -140, 140, "bw") + sv.arc(920, 240, 54, -100, -62, "bthk") + sv.dots(920, 240, 52, [0], 2, "sd")
      + sv.ts([["NORM", 860, 185], ["0", 885, 280], ["6", 920, 168], ["12", 955, 280], ["dB", 920, 284]], "bn")
      + sv.ts([["FREQUENCY", 623, 297], ["RANGE", 920, 297]], "bl") + bdxLogo(1023, 60, "902", "De - Esser"));
    chScrews(C, [[42, 15], [1052, 15], [42, 320], [1052, 320]], "dk");
    chLedRow(C, xs.map(x=>[x, 80]), vals, 9, 7, "bdx", (m)=> -(m.gr || 0), (mk, x)=> x >= mk);
    chBtn(C, "on", "", 135, 233, 36, 36, true, null, "round bdxr"); chSolo(C, 271, 233, 36, 36, "round bdxr"); chBtn(C, "mode", "", 406, 233, 36, 36, "HF", null, "round bdxr");
    C.knob("f", 623, 240, 78, "black"); C.knob("range", 920, 240, 78, "black", {angf:(v)=> -135 + 270 * Math.max(0, Math.min(12, +v)) / 12});
  }};

  /* ETERNAL BLISS (Elysia mpressor): LED-urile GR, Threshold, Attack, Release, Ratio, Gr Limit, Gain, Auto Fast, Anti Log, On, Active */
  CHF.BLISS = {skin:"sk-chbl", make(C){
    const A12 = lin(-150, 150, 12), D11 = lin(-150, 150, 11), grl = [1.5, 3, 4.5, 6, 7.5, 9, 10.5, 12, 13.5, 15, 16.5, 18, 19.5];
    chSvg(C, `<defs><linearGradient id="chblg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0c1430"/><stop offset=".6" stop-color="#1c2e58"/><stop offset="1" stop-color="#0c1430"/></linearGradient></defs>`
      + `<path d="M118 88Q118 28 178 28H1003Q1035 28 1035 60V196L1000 286Q996 297 984 297H130Q118 297 118 285Z" class="blp"/>`);
    C.deco("bllogo", 272, 150, 126, 126, "<i></i><b>eternal</b><u>bliss</u>");
    chSvg(C, sv.ts([...grl.map((v, i)=>[v.toFixed(1), 72, 38 + i * 20]), ["GRL", 68, 298]], "bln dk")
      + sv.dots(215, 103, 45, D11, 2.4, "sd") + sv.dots(455, 103, 45, A12, 2.4, "sd") + sv.dots(695, 103, 45, A12, 2.4, "sd") + sv.dots(935, 103, 45, A12, 2.4, "sd")
      + sv.dots(695, 230, 45, A12, 2.4, "sd") + sv.dots(935, 230, 45, D11, 2.4, "sd")
      + sv.ts([["Threshold", 283, 60], ["Attack", 510, 60], ["Release", 755, 60], ["Ratio", 885, 60], ["Gr Limit", 755, 187], ["Gain", 978, 187]], "blh")
      + sv.ts([["-35", 186, 153], ["dB", 215, 155], ["0", 237, 153],
        ["0.6", 406, 136], ["1.1", 399, 110], ["1.9", 399, 85], ["3.4", 417, 62], ["6.0", 442, 48], ["10", 467, 48], ["30", 507, 85], ["50", 512, 110], ["100", 505, 136], ["0.4", 428, 155], ["ms", 456, 157], ["150", 483, 155],
        ["8", 652, 136], ["13", 642, 110], ["21", 643, 85], ["36", 659, 62], ["60", 684, 48], ["100", 711, 48], ["280", 753, 85], ["450", 756, 110], ["780", 746, 136], ["5", 674, 155], ["ms", 697, 157], ["1k2", 724, 155],
        ["1.2", 909, 155], ["1.3", 890, 136], ["1.6", 881, 110], ["2.0", 882, 85], ["5.0", 922, 48], ["10", 948, 48], ["-0.3", 1005, 62], ["-1.0", 1013, 85], ["-2.0", 1012, 110], ["-3.0", 1006, 136], ["-4.0", 968, 155], ["1:X", 937, 157],
        ["13", 660, 192], ["11", 685, 180], ["9", 709, 180], ["5", 743, 212], ["3", 747, 239], ["1.5", 741, 265], ["-0", 720, 283], ["dB", 695, 285], ["21", 672, 283], ["19", 651, 265], ["17", 643, 240], ["15", 645, 213],
        ["-6", 910, 283], ["dB", 935, 285], ["+12", 962, 283]], "bln")
      + sv.ts([["Auto Fast", 559, 153], ["Anti Log", 800, 153], ["On", 799, 280], ["Active", 229, 256]], "blh sm"));
    chScrews(C, [[25, 98], [25, 240], [1070, 98], [1070, 240]], "lt");
    chLedRow(C, [...grl.map((v, i)=>[101, 38 + i * 20]), [101, 298]], [...grl, -1], 12, 8, "bl", (m)=>[-(m.gr || 0), C.P.glon ? -(+C.P.glim || 0) : 99],
      (mk, x)=> mk < 0 ? x[0] >= x[1] - 0.5 : x[0] >= mk);
    C.refs.push((Q)=>{ C.P = Q; });
    C.deco("chlamp grn act", 224, 232, 10, 10); C.mets.push((m)=> C.box.querySelector(".act").classList.toggle("lit", m.on !== false && (m.gr || 0) < -0.5));
    chBtn(C, "afast", "", 559, 128, 22, 22, true, null, "round blb"); chBtn(C, "alog", "", 800, 128, 22, 22, true, null, "round blb"); chBtn(C, "glon", "", 799, 256, 22, 22, true, null, "round blb");
    const RW = {"1.2":0, "1.3":1, "1.6":2, "2":3, "3":4, "-1":8, "-2":9, "-3":10, "-4":11};
    C.knob("thr", 215, 103, 70, "black", {arc:[-150, 150]}); C.knob("att", 455, 103, 70, "black", {angf:(v)=> -150 + 300 * Math.log(Math.max(0.4, +v) / 0.4) / Math.log(375)});
    C.knob("rel", 695, 103, 70, "black", {arc:[-150, 150]}); C.knob("ratio", 935, 103, 70, "black", {angf:(v)=> A12[RW[String(v)] ?? 0]});
    C.knob("glim", 695, 230, 70, "black", {arc:[-150, 150]}); C.knob("gain", 935, 230, 70, "black", {arc:[-150, 150]});
  }};

  /* DRAW MORE 241 (Drawmer DL241): compresorul (COMPRESSOR + PEAK) sau poarta (EXP/GATE), dupa slot */
  const dmFrame = (x0, y0, x1, y1, top, bot)=> sv.rect(x0, y0, x1 - x0, y1 - y0, "dmf", 12)
    + top.map(([s, x])=> sv.rect(x - s.length * 5.2 - 8, y0 - 8, s.length * 10.4 + 16, 16, "dmk") + sv.t(s, x, y0, "dmh")).join("")
    + bot.map(([s, x])=> sv.rect(x - s.length * 5.2 - 8, y1 - 8, s.length * 10.4 + 16, 16, "dmk") + sv.t(s, x, y1, "dmh")).join("");
  function d241c(C){
    const g = lin(-151, 151, 7), xs = [56, 88, 120, 152, 184, 216, 248, 280], vals = [30, 20, 15, 10, 6, 4, 2, 1];
    const relT = tabAng([[50, -151], [200, -67], [500, 0], [1000, 49], [5000, 151]], true);
    const tick = (cx, cy, angs)=> sv.rays(cx, cy, 38, 45, angs, "dmt");
    chSvg(C, dmFrame(28, 32, 795, 303, [["COMPRESSOR", 384]], [["THRESHOLD", 96], ["RATIO", 240], ["ATTACK", 384], ["RELEASE", 528], ["GAIN", 672]])
      + dmFrame(797, 32, 1080, 303, [["PEAK", 937]], [["THRESHOLD", 884], ["RELEASE", 1006]])
      + sv.line([[385, 290], [385, 260], [528, 260], [528, 290]], "dmf") + sv.rect(436, 252, 40, 16, "dmk") + sv.t("AUTO", 456, 253, "dms") + sv.t("BYPASS", 744, 253, "dms")
      + sv.t("GAIN REDUCTION", 168, 46, "dms") + sv.ts(vals.map((v, i)=>[String(v), xs[i], 64]), "dmn") + sv.ts(vals.map((v, i)=>[String(v), 824 + i * 32, 64]), "dmn")
      + sv.t("DRAW MORE", 600, 48, "dmlogo") + sv.t("D241", 600, 72, "dms")
      + tick(96, 165, [-140, -93, -47, 0, 47, 93, 140]) + sv.ts([["0", 68, 217], ["-10", 40, 180], ["-20", 48, 131], ["-30", 96, 111], ["-40", 146, 131], ["-50", 155, 180], ["-60", 124, 217], ["dB", 96, 218]], "dmn")
      + tick(240, 165, [-151, -96, -63.4, -20, 35.7, 77, 114.8, 150]) + sv.ts([["1.1", 211, 217], ["1.5", 183, 171], ["2", 196, 143], ["3", 221, 113], ["5", 268, 126], ["8", 292, 153], ["20", 294, 190], ["100", 270, 217]], "dmn")
      + tick(384, 165, [-151, -72, 0, 65, 151]) + sv.ts([[".5", 355, 217], ["2", 338, 150], ["7", 384, 111], ["20", 435, 141], ["100", 412, 217], ["mS", 384, 224]], "dmn")
      + tick(528, 165, [-151, -67, 0, 49, 151]) + sv.ts([[".05", 499, 217], [".2", 480, 145], [".5", 528, 111], ["1", 567, 131], ["5", 556, 217], ["Sec", 528, 224]], "dmn")
      + tick(672, 165, g) + sv.ts([["-6", 643, 217], ["-3", 614, 176], ["0", 628, 138], ["3", 672, 111], ["6", 718, 138], ["9", 726, 174], ["12", 700, 217], ["dB", 672, 224]], "dmn")
      + tick(864, 165, [-151, -100, 0, 92, 151]) + sv.ts([["-20", 834, 217], ["-15", 808, 155], ["-10", 864, 111], ["-4", 921, 167], ["0", 893, 217], ["dB", 864, 224]], "dmn")
      + tick(1008, 165, [-151, -67, 0, 49, 151]) + sv.ts([[".05", 979, 217], [".2", 962, 145], [".5", 1008, 111], ["1", 1047, 131], ["5", 1036, 217], ["Sec", 1008, 224]], "dmn"));
    chScrews(C, [[1080, 14], [1080, 322]], "dk");
    chLedRow(C, xs.map(x=>[x, 82]), vals, 10, 6, "dm", (m)=> -(m.gr || 0), (mk, x)=> x >= mk);
    chLedRow(C, vals.map((v, i)=>[824 + i * 32, 82]), vals, 10, 6, "dm red", (m)=> (m.out ?? -120) + 18 - (+C.P.lim || 0), (mk, x)=> x >= mk);
    C.refs.push((Q)=>{ C.P = Q; });
    chBtn(C, "auto", "", 456, 278, 30, 18, true, null, "dmb"); chBtn(C, "on", "", 744, 278, 30, 18, false, null, "dmb red");
    C.knob("thr", 96, 165, 68, "black", {angf:(v)=> 140 - 280 * (+v + 60) / 60});
    C.knob("ratio", 240, 165, 68, "black", {angf:idxTab(C.par("ratio"), [[1.1, -151], [1.5, -96], [2, -63.4], [3, -20], [5, 35.7], [8, 77], [20, 114.8], [100, 150]])});
    C.knob("att", 384, 165, 68, "black", {angf:tabAng([[0.5, -151], [2, -72], [7, 0], [20, 65], [100, 151]], true)});
    C.knob("rel", 528, 165, 68, "black", {angf:relT}); C.knob("gain", 672, 165, 68, "black", {arc:[-151, 151]});
    C.knob("lim", 864, 165, 68, "black", {arc:[-151, 151]}); C.knob("lrel", 1008, 165, 68, "black", {angf:relT});
  }
  function d241g(C){
    chSvg(C, dmFrame(208, 30, 895, 303, [["EXP/GATE", 551]], [["THRESHOLD", 551]]) + sv.line([[408, 100], [408, 86], [551, 86], [551, 100]], "dmf")
      + sv.t("DRAW MORE", 336, 167, "dmlogo") + sv.t("EXPANDER/GATE 241", 336, 190, "dms")
      + sv.rays(551, 170, 38, 45, lin(-142.5, 142.5, 11), "dmt")
      + sv.labs(551, 170, 58, ["-80", "-72", "-64", "-56", "-48", "-40", "-32", "-24", "-16", "-8", "0"].map((s, i)=>[s, lin(-142.5, 142.5, 11)[i]]), "dmn") + sv.t("dB", 551, 224, "dmn")
      + sv.ts([["SLOW", 696, 143], ["RELEASE", 696, 195], ["BYPASS", 839, 195]], "dms"));
    C.deco("chjack", 24, 142, 40, 40); C.deco("chjack", 1028, 142, 40, 40);
    chBtn(C, "slow", "", 696, 169, 30, 18, true, null, "dmb"); chBtn(C, "on", "", 839, 169, 30, 18, false, null, "dmb red");
    C.knob("thr", 551, 170, 68, "black", {arc:[-142.5, 142.5]});
  }
  CHF.D241 = {skin:"sk-chdm", make(C){ if (C.m.params.some(p=>p.key === "ratio")) d241c(C); else d241g(C); }};

  /* DYNAMIC EQ / DUAL DYNAMIC EQ: Attack, Release, Above / Below, Gain, Freq, Q, Threshold, Filter Types, Ratio si ecranul cu curba */
  function deqFace(C, two){
    const ray = (cx, cy, r0, r1, n)=> sv.rays(cx, cy, r0, r1, lin(-145, 145, n), "dqr");
    C.deco("dqpanel", 38, 50, 557, 238); C.deco("dqscr", 640, 52, 416, 232, '<canvas class="dqcv"></canvas>');
    chSvg(C, sv.t(two ? "Dual Dynamic EQ" : "Dynamic Equalizer", 52, two ? 22 : 27, "dqt l")
      + sv.ts([["Attack", 95, 73], ["Release", 183, 73], ["Above", 272, 73], ["Gain", 360, 73], ["Freq", 447, 73], ["Q", 535, 73], ["Below", 272, 150], ["Threshold", 140, 180], ["Filter Types", 316, 180], ["Ratio", 492, 180]], "dql")
      + [95, 183, 360, 447, 535].map(x=>ray(x, 113, 15, 26, 31)).join("") + ray(140, 232, 24, 40, 41)
      + sv.ts([["1.2", 474, 264], ["1.3", 455, 238], ["1.5", 463, 208], ["2.0", 492, 195], ["3.0", 521, 208], ["5.0", 529, 238], ["10", 510, 264]], "dqn")
      + (two ? sv.t("BAND", 568, 205, "dqn") : ""));
    chScrews(C, [[18, 18], [1080, 18], [18, 318], [1080, 318]], "plus");
    const bands = two ? ["1", "2"] : [""], grp = {};
    const F = ["LP6", "OFF", "HP6", "LP12", "BP", "HP12"], FL = {LP6:"LP 6dB", OFF:"Flat", HP6:"HP 6dB", LP12:"LP 12dB", BP:"BP", HP12:"HP 12dB"};
    for (const b of bands){
      const k = (s)=> b ? b + "-" + s : s, G = grp[b] = [];
      G.push(C.knob(k("att"), 95, 113, 30, "keyhole", {arc:[-145, 145]}), C.knob(k("rel"), 183, 113, 30, "keyhole", {arc:[-145, 145]}),
        C.knob(k("g"), 360, 113, 30, "keyhole", {arc:[-145, 145]}), C.knob(k("f"), 447, 113, 30, "keyhole", {arc:[-145, 145]}), C.knob(k("q"), 535, 113, 30, "keyhole", {arc:[-145, 145]}),
        C.knob(k("thr"), 140, 232, 46, "keyhole", {arc:[-145, 145]}), C.knob(k("ratio"), 492, 238, 52, "black", {arc:[-145, 145]}), chTog(C, k("mode"), 272, 113, "high", "hex"));
      G.push(...C.bset(k("filt"), F.map((f, i)=>[f, FL[f], 270 + (i % 3) * 46, 214 + Math.floor(i / 3) * 28, 44, 24]), "dqb"));
    }
    let cur = bands[0];
    const showB = ()=> bands.forEach(b=> grp[b].forEach(e=>{ if (e) e.style.display = b === cur ? "" : "none"; }));
    // BAND 1 / 2: aceeasi banda ca DEQ PAGE de pe randul de jos al paginii
    let bb = [];
    const seg = ()=>{ const pg = bb[0] && bb[0].closest(".wpg"); return pg ? [...pg.querySelectorAll(".bandpg .wsgb button")] : []; };
    const pick = (b)=>{ cur = b; showB(); bb.forEach((y)=>y.classList.toggle("on", y.textContent === b)); draw(); };
    if (two){
      bb = ["1", "2"].map((b, i)=>{ const x = el("button", "abb dqb dqband", b); x.title = "Banda " + b;
        x.addEventListener("click", ()=>{ const s2 = seg(); if (s2[i] && !s2[i].classList.contains("on")) s2[i].click(); pick(b); }); return C.put(x, 556 + i * 26, 228, {w:24, h:22}); });
      const sync = ()=>{ const s2 = seg(), i = s2.findIndex(x=>x.classList.contains("on")); if (i >= 0 && String(i + 1) !== cur) pick(String(i + 1)); };
      requestAnimationFrame(sync); C.mets.push(sync); C.refs.push(sync);
    }
    showB(); bb.forEach((y)=>y.classList.toggle("on", y.textContent === cur));
    // ecranul: curba EQ-ului (gri punctat = cat poate, portocaliu = cat lucreaza acum)
    const cv = C.box.querySelector(".dqcv"); let Q = C.P, dyn = null;
    const draw = ()=>{
      if (!cv.isConnected || !cv.clientWidth) return;
      const {g, W, H} = WM.prepCanvas(cv, 232); g.clearRect(0, 0, W, H);
      g.strokeStyle = "#161616"; g.lineWidth = 1;
      for (let i = 1; i < 10; i++){ const x = Math.round(i / 10 * W) + 0.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let i = 1; i < 6; i++){ const y = Math.round(i / 6 * H) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      const fx = (x)=> 20 * Math.pow(1000, x / W), fy = (db)=> H / 2 - db / 18 * (H / 2 - 6);
      const bq = (b, gain)=> WM.mkBQ(["peak", +Q[b ? b + "-f" : "f"] || 1000, +Q[b ? b + "-q" : "q"] || 1, gain]);
      const line = (gains, col, dash)=>{ const B = bands.map((b, i)=>bq(b, gains[i])); g.strokeStyle = col; g.setLineDash(dash || []); g.lineWidth = 1.8; g.beginPath();
        for (let x = 0; x <= W; x += 2){ const y = fy(WM.respDb(B, fx(x))); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.setLineDash([]); };
      line(bands.map(b=> +Q[b ? b + "-g" : "g"] || 0), "#6c6c6c", [4, 4]);
      line(bands.map((b, i)=> dyn ? (two ? (dyn[i] || 0) : dyn[0] || 0) : 0), "#f0a030");
    };
    requestAnimationFrame(draw);
    C.refs.push((P2)=>{ Q = P2; draw(); });
    C.mets.push((m)=>{ dyn = m.on === false ? null : two ? (m.grB || [0, 0]) : [m.gr || 0]; draw(); });
  }
  CHF.DEQ = {skin:"sk-chdq", make(C){ deqFace(C, false); }};
  CHF.DEQ2 = {skin:"sk-chdq b", make(C){ deqFace(C, true); }};

  /* FAIR KID (Fairchild 670): ON, VU-ul DECIBELS, OUT GAIN, INPUT GAIN, THRESHOLD, TIME CONSTANT, DC BIAS */
  CHF.F670 = {skin:"sk-chfk", make(C){
    const og = lin(-145, 145, 7), ig = lin(-150, 150, 11), th = lin(-148, 148, 11), tc = lin(-58, 58, 6), rt = (a)=> a;
    chSvg(C, sv.ts([["ON", 63, 42], ["OUT GAIN", 488, 78], ["INPUT GAIN", 655, 78], ["THRESHOLD", 823, 78], ["TIME CONSTANT", 991, 78], ["DC BIAS", 505, 291]], "fkh")
      + sv.dots(487, 167, 52, lin(-145, 145, 37), 1.8, "sd") + sv.labs(487, 167, 64, ["-6", "-3", "0", "+3", "+6", "+9", "+12"].map((s, i)=>[s, og[i]]), "fkn", rt)
      + sv.dots(655, 167, 50, lin(-150, 150, 31), 1.8, "sd") + sv.labs(655, 167, 64, ["20", "18", "16", "14", "12", "10", "8", "6", "4", "2", "0"].map((s, i)=>[s, ig[i]]), "fkn", rt)
      + sv.labs(823, 167, 64, Array.from({length:11}, (_, i)=>[String(i), th[i]]), "fkn b", rt)
      + sv.labs(990, 170, 46, Array.from({length:6}, (_, i)=>[String(i + 1), tc[i]]), "fkn", rt)
      + sv.t("Factory", 618, 290, "fkn l") + sv.t("Cal", 618, 304, "fkn l") + sv.line([[586, 286], [600, 296]], "fkl")
      + `<text x="993" y="262" class="fklogo">FAIRKID</text>` + sv.t("MODEL 670", 993, 297, "fksub"));
    chScrews(C, [[20, 20], [1076, 20], [20, 316], [1076, 316]], "dk");
    C.deco("fkvu", 122, 40, 250, 258, "<i></i>");
    chVU(C, {cls:"gold dome", x:148, y:52, w:197, h:130, px:247, py:238, r0:112, r1:122, rl:138, minor:true, ink:"#1a1208",
      marks:[["-20", -20, -42.1], ["-10", -10, -29.4], ["-7", -7, -17.9], ["-5", -5, -6.2], ["-3", -3, 6.6], ["-2", -2, 18.1], ["-1", -1, 29.6], ["0", 0, 43]],
      texts:[["DECIBELS", 247, 163, "800 11px system-ui"]], pick:grOf, rest:0});
    chBtn(C, "on", "", 63, 68, 24, 24, true, null, "round fkon");
    C.knob("gain", 487, 167, 74, "black", {arc:[-145, 145]}); C.knob("in", 655, 167, 74, "black", {arc:[-150, 150]});
    C.knob("thr", 823, 167, 74, "black", {arc:[-148, 148]}); C.knob("time", 990, 170, 62, "black", {arc:[-58, 58]});
    C.knob("bias", 571, 272, 32, "black");
  }};

  /* LMT COMPRESSOR (Listen Mic Toolkit): SPEED, TRANSIENTS, GAIN, SHAPER, COMPRESSION, GAIN, COMP */
  CHF.LMT = {skin:"sk-chlm", make(C){
    const ring = (cx, cy, lo, hi, u)=> sv.dots(cx, cy, 44, lin(-150, 150, 11), 2.6, "sd") + sv.t(lo, cx - 32, cy + 46, "lmn") + sv.t(hi, cx + 32, cy + 46, "lmn") + (u ? sv.t(u, cx, cy + 48, "lmn sm") : "");
    chSvg(C, `<text x="102" y="40" class="lmt l"><tspan class="c">L</tspan>isten</text><text x="102" y="62" class="lmt l"><tspan class="c">M</tspan>ic</text><text x="102" y="84" class="lmt l"><tspan class="c">T</tspan>oolkit</text>`
      + ring(148, 225, "0", "1") + ring(348, 225, "-10", "10") + ring(548, 123, "-12", "12", "dB") + ring(748, 225, "0", "100") + ring(948, 123, "-12", "12", "dB")
      + sv.ts([["SPEED", 148, 286], ["TRANSIENTS", 348, 286], ["GAIN", 548, 186], ["SHAPER", 548, 231], ["COMPRESSION", 748, 286], ["GAIN", 948, 186], ["COMP", 948, 231]], "lml"));
    C.deco("chjack", 24, 142, 40, 40); C.deco("chjack lit", 1028, 142, 40, 40);
    chBtn(C, "ton", "IN", 538, 260, 50, 26, true, [588, 260], "ssl"); chBtn(C, "con", "IN", 938, 260, 50, 26, true, [988, 260], "ssl");
    C.knob("tspd", 148, 225, 62, "black", {arc:[-150, 150]}); C.knob("trans", 348, 225, 62, "black", {arc:[-150, 150]}); C.knob("tgain", 548, 123, 62, "black", {arc:[-150, 150]});
    C.knob("comp", 748, 225, 62, "black", {arc:[-150, 150]}); C.knob("cgain", 948, 123, 62, "black", {arc:[-150, 150]});
  }};

  /* LTA100 LEVELER (Summit TLA-100A): ATTACK, RELEASE, GAIN, VU-ul, GAIN REDUCTION, ACTIVE, DRY / WET */
  CHF.L100 = {skin:"sk-chl1", make(C){
    const sel = (cx, cy, y0)=> sv.ts([["MEDIUM", cx, y0], ["FAST", cx - 56, y0 + 25], ["SLOW", cx + 56, y0 + 25]], "l1l");
    const disc = (cx, cy)=> sv.labs(cx, cy, 72, Array.from({length:11}, (_, i)=>[String(i), lin(-150, 150, 11)[i]]), "l1n");
    chSvg(C, sel(129, 98, 45) + sel(129, 242, 190) + sv.ts([["ATTACK", 129, 145], ["RELEASE", 129, 290], ["GAIN", 323, 269], ["GAIN REDUCTION", 832, 269], ["ACTIVE", 999, 45], ["DRY", 968, 293], ["WET", 1031, 293]], "l1h")
      + disc(322, 178) + disc(832, 178) + sv.t("LTA100Be", 580, 243, "l1t") + sv.t("Leveling Tube Amplifier", 578, 270, "l1t b"));
    chScrews(C, [[18, 22], [1078, 22], [18, 314], [1078, 314]], "lt");
    chVU(C, {cls:"ivory", frame:[425, 50, 305, 140], x:440, y:62, w:278, h:116, px:580, py:709, r0:593, r1:605, rl:614, minor:true, ink:"#2a1c10", red:0, redw:6,
      marks:[["-20", -20, -11.1], ["-10", -10, -7.7], ["-7", -7, -4.6], ["-5", -5, -2.5], ["-3", -3, 0.3], ["-1", -1, 3.8], ["0", 0, 5.8], ["+1", 1, 7.5], ["+2", 2, 9.4], ["+3", 3, 11.3]],
      sub:[["0", -9.3], ["20", -7.8], ["40", -4.5], ["60", -1], ["80", 2.1], ["100", 4.9]], rs:572, font:"700 13px system-ui",
      texts:[["VU", 458, 78, "800 13px system-ui", "#6a3a1a"], ["VU", 699, 78, "800 13px system-ui", "#d2452c"]], pick:(m)=> Math.max(-22, Math.min(4, (m.out ?? -120) + 18)), rest:-22, n0:560});
    C.deco("chlamp red act", 994, 66, 10, 10); C.mets.push((m)=> C.box.querySelector(".act").classList.toggle("lit", m.on !== false && (m.gr || 0) < -0.5));
    const tri = idxAng(C.par("att"), [-63, 0, 63]);
    C.knob("att", 129, 98, 44, "black", {angf:tri}); C.knob("rel", 129, 242, 44, "black", {angf:idxAng(C.par("rel"), [-63, 0, 63])});
    C.knob("ingain", 322, 178, 116, "navy", {arc:[-150, 150]}); C.knob("gr", 832, 178, 116, "navy", {arc:[-150, 150]});
    if (C.par("mix")) C.knob("mix", 999, 237, 44, "black", {arc:[-135, 135]});
    C.deco("chsvg top", 0, 0, 1096, 336, '<svg viewBox="0 0 1096 336">' + sv.rays(322, 178, 50, 57, lin(-150, 150, 51), "l1r") + sv.rays(832, 178, 50, 57, lin(-150, 150, 51), "l1r") + "</svg>");
  }};

  /* NO-STRESSOR (Distressor): LED-urile GAIN REDUCTION, INPUT, ATTACK, RELEASE, OUTPUT, RATIO, BYPASS */
  CHF.NSTR = {skin:"sk-chns", make(C){
    const vals = [26, 23, 20, 17, 14, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], xs = vals.map((v, i)=> 57 + i * 32);
    const rx = [106, 153, 201, 249, 297, 345, 393, 440], rl = ["1:1.5", "2:1", "3:1", "4:1", "6:1", "10:1", "20:1", "NUKE"];
    chSvg(C, sv.ts(vals.map((v, i)=>[String(v), xs[i], 79]), "nsn")
      + sv.ts([["INPUT", 625, 79], ["ATTACK", 753, 79], ["RELEASE", 881, 79], ["OUTPUT", 1008, 79]], "nsh")
      + `<path d="M40 79H32Q22 79 22 89V243Q22 253 32 253H65M553 79H597M653 79H721M785 79H846M916 79H976M1040 79H1073Q1083 79 1083 89V243Q1083 253 1073 253H562" class="nsf" fill="none"/>`
      + `<path d="M90 208H84Q74 208 74 218V245Q74 255 84 255H258M312 255H542Q552 255 552 245V218Q552 208 542 208H535" class="nsf" fill="none"/>`
      + [625, 753, 881, 1008].map(x=> sv.line([[x, 90], [x, 101]], "nsf")).join("")
      + sv.ts(rl.map((s, i)=>[s, rx[i], 208, i === 7 ? "nsn i" : "nsn"])) + sv.ts([["RATIO", 285, 256], ["RATIO", 505, 240], ["GAIN REDUCTION", 297, 127], ["BYPASS", 305, 167]], "nsh")
      + sv.t("NoStressor", 123, 165, "nslogo"));
    chScrews(C, [[14, 24], [1080, 24], [14, 312], [1080, 312]], "dk");
    chLedRow(C, xs.map(x=>[x, 100]), vals, 10, 6, "ns", (m)=> -(m.gr || 0), (mk, x)=> x >= mk);
    C.bset("ratio", C.par("ratio").opts.map((o, i)=>[o, "", rx[i], 230, 14, 14]), "nsr");
    const rb = el("button", "abb chb nsstep"); rb.title = "RATIO: trece la următorul"; rb.addEventListener("click", ()=>{ const p = C.par("ratio"), i = p.opts.findIndex(o=>String(o) === String(C.P.ratio ?? p.def)); C.setP("ratio", p.opts[(i + 1) % p.opts.length], null); });
    C.put(rb, 505, 218, {w:44, h:18}); C.refs.push((Q)=>{ C.P = Q; });
    chBtn(C, "on", "", 305, 190, 40, 18, false, null, "nsb");
    for (const [k, x] of [["in", 625], ["att", 753], ["rel", 881], ["out", 1008]]) C.knob(k, x, 172, 84, "black", {arc:[-150, 150]});
  }};

  /* ONE KNOB COMP: modul de 500 intr-un rack, GAIN REDUCTION si AUTO GAIN */
  const rack500 = (C, mods, blue)=>{
    let s = sv.rect(0, 0, 1096, 336, "rkbg") + sv.rect(0, 0, 56, 336, "rkside") + sv.rect(1050, 0, 46, 336, blue ? "rkside b" : "rkside") + sv.rect(56, 0, 994, 14, "rkrail") + sv.rect(56, 322, 994, 14, "rkrail");
    for (const x of mods) s += sv.rect(x - 10, 62, 20, 203, blue ? "rkcon b" : "rkcon", 2) + Array.from({length:18}, (_, i)=> sv.rect(x - 4, 72 + i * 10.5, 8, 4, "rkpin")).join("");
    return s;
  };
  CHF.ONEC = {skin:"sk-ch500", make(C){
    chSvg(C, rack500(C, [77, 174, 271, 368, 465, 660, 757, 854, 951]));
    C.deco("rkmod", 537, 0, 100, 336);
    chSvg(C, sv.ts([["One Knob", 586, 28], ["Compressor", 586, 44]], "onl") + sv.rays(586, 116, 12, 38, lin(-140, 140, 29), "onr")
      + sv.ts([["0", 564, 155], ["10", 609, 155], ["GAIN", 590, 172], ["REDUCTION", 590, 186], ["AUTO", 586, 288], ["GAIN", 586, 300]], "onl b"));
    chScrews(C, [[1078, 8], [1078, 328]], "dk");
    C.knob("gr", 586, 116, 22, "silverb", {arc:[-140, 140]});
    chBtn(C, "dag", "", 586, 248, 44, 44, true, null, "round onb");
  }};

  /* PIA2250 RACK (API 2500): GAIN REDUCTION, TRESH, RATIO, ATTACK, RELEASE, KNEE, TYPE */
  CHF["2250"] = {skin:"sk-ch500 b", make(C){
    chSvg(C, rack500(C, [77, 174, 920, 1003], true));
    C.deco("rkmod2", 256, 0, 582, 336);
    const tr = [-151.6, -90, -59, -29.6, 29.6, 59, 90, 151.6], ra = [-150, -90, -29.6, 29.6, 60.6, 90, 150], re = [-150, -86, -32, 48, 99, 150];
    chSvg(C, sv.t("GAIN REDUCTION", 548, 35, "pih") + sv.ts([["12", 510, 70], ["6", 528, 70], ["3", 548, 70], ["2", 567, 70], ["1", 586, 70]], "pin") + `<text x="762" y="52" class="pilogo">Pia 2250</text>`
      + sv.dots(331, 160, 42, tr, 2.6, "pid") + sv.ts([["+10", 302, 208], ["+8", 275, 160], ["+4", 281, 136], ["0", 302, 116], ["-4", 362, 116], ["-8", 381, 136], ["-12", 389, 160], ["-20", 362, 208]], "pin")
      + sv.dots(463, 160, 42, ra, 2.6, "pid") + sv.ts([["1", 441, 208], ["2", 412, 160], ["3", 436, 116], ["5", 490, 116], ["10", 511, 137], ["20", 519, 160], ["∞", 490, 208]], "pin")
      + sv.dots(612, 160, 37, [180, -90, 0], 2.6, "pid") + sv.ts([["FAST", 593, 208], ["MED", 577, 160], ["SLOW", 590, 116]], "pin")
      + sv.dots(762, 160, 42, re, 2.6, "pid") + sv.ts([[".05s", 729, 208], [".12s", 700, 160], [".25s", 723, 116], [".75s", 806, 125], ["1.5s", 822, 160], ["3s", 790, 208]], "pin")
      + sv.ts([["TRESH", 331, 226], ["RATIO", 463, 226], ["ATTACK", 633, 226], ["RELEASE", 762, 226]], "pih")
      + sv.ts([["HARD", 432, 276], ["SOFT", 508, 276], ["OLD", 590, 276], ["NEW", 663, 276]], "pin") + sv.ts([["KNEE", 472, 302], ["TYPE", 626, 302]], "pih b"));
    chScrews(C, [[272, 10], [820, 10], [272, 322], [820, 322], [1078, 8], [1078, 328]], "dk");
    chLedRow(C, [[510, 84], [528, 84], [548, 84], [567, 84], [586, 84]], [12, 6, 3, 2, 1], 8, 6, "pi", (m)=> -(m.gr || 0), (mk, x)=> x >= mk);
    C.knob("thr", 331, 160, 54, "black", {arc:[-151.6, 151.6]}); C.knob("ratio", 463, 160, 54, "black", {arc:[-150, 150]});
    C.knob("att", 612, 160, 50, "black", {angf:idxAng(C.par("att"), [-180, -90, 0])}); C.knob("rel", 762, 160, 54, "black", {arc:[-150, 150]});
    C.knob("knee", 466, 276, 26, "black", {angf:idxAng(C.par("knee"), [-90, 90])}); C.knob("type", 626, 276, 26, "black", {angf:idxAng(C.par("type"), [-90, 90])});
  }};

  /* RED3 COMPRESSOR (Focusrite Red 3): RATIO, THRESHOLD, MAKE UP GAIN, ATTACK, RELEASE, AUTO, VU-ul rotund GAIN REDUCTION, IN */
  CHF.RED3 = {skin:"sk-chred", make(C){
    const ring = (cx, cy, n, a)=> sv.circ(cx, cy, 42, "rdg") + sv.rays(cx, cy, 34, 42, lin(-a, a, n), "rdg");
    chSvg(C, `<defs><linearGradient id="chredgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd4cc"/><stop offset=".3" stop-color="#ff3a2a"/><stop offset=".7" stop-color="#d6140c"/><stop offset="1" stop-color="#7a0604"/></linearGradient></defs>`
      + `<text x="152" y="95" class="rdlogo">RED</text>` + sv.t("Compressor", 152, 157, "rdsub")
      + ring(360, 98, 13, 138) + ring(567, 98, 11, 145) + ring(152, 240, 11, 145) + ring(360, 240, 11, 145) + ring(567, 240, 11, 140)
      + sv.ts([["3", 360, 45], ["1.5", 307, 72], ["5", 410, 80], ["1.1", 325, 137], ["10", 391, 137], ["-48", 539, 140], ["dB", 567, 148], ["0", 595, 140],
        ["-6", 125, 282], ["dB", 152, 285], ["+12", 181, 282], ["1", 336, 282], ["mS", 360, 288], ["50", 389, 282], ["0.6", 568, 190], ["0.25", 515, 225], ["1.5", 619, 225], ["0.1", 533, 282], ["4", 598, 282]], "rdn")
      + sv.ts([["RATIO", 360, 160], ["THRESHOLD", 567, 160], ["MAKE UP GAIN", 152, 302], ["ATTACK", 360, 302], ["RELEASE", 567, 302], ["AUTO", 685, 305], ["GAIN REDUCTION", 842, 317], ["IN", 976, 305]], "rdh"));
    chScrews(C, [[22, 15], [1072, 15], [22, 320], [1072, 320]], "dk");
    C.deco("rdvu", 710, 35, 250, 250, "<i></i>");
    chVU(C, {cls:"gold", x:716, y:52, w:238, h:122, px:833, py:209, r0:104, r1:114, rl:131, minor:true, ink:"#1a1208",
      marks:[["-20", -20, -44.3], ["-15", -15, -30.3], ["-10", -10, -15.8], ["-5", -5, -0.4], ["0", 0, 15.8], ["+5", 5, 30.3], ["+10", 10, 44.6]],
      texts:[["dB", 833, 132, "800 11px system-ui"], ["VU", 913, 157, "800 11px system-ui"]], pick:grOf, rest:0});
    chBtn(C, "auto", "", 685, 282, 28, 16, true, null, "rdb"); chBtn(C, "on", "", 976, 282, 28, 16, true, null, "rdb");
    C.knob("ratio", 360, 98, 76, "red", {arc:[-138, 138]}); C.knob("thr", 567, 98, 76, "red", {arc:[-145, 145]});
    C.knob("gain", 152, 240, 76, "red", {arc:[-145, 145]}); C.knob("att", 360, 240, 76, "red", {arc:[-145, 145]}); C.knob("rel", 567, 240, 76, "red", {arc:[-140, 140]});
  }};

  /* AUTO RIDER: THRESHOLD, TARGET, SPEED, RATIO, HOLD, RANGE, ON, scala RIDE (-15..+15), IN / OUT */
  CHF.RIDE = {skin:"sk-chrd", make(C){
    const sc = [15, 10, 5, 0, -5, -10, -15], db = [0, -6, -12, -18, -24, -30, -36, -42, -48, -54];
    let S = sv.rect(40, 12, 518, 310, "rdbx") + sv.rect(570, 12, 165, 310, "rdbx") + sv.rect(747, 12, 309, 310, "rdbx")
      + sv.ts([["THRESHOLD", 168, 30], ["TARGET", 304, 30], ["SPEED", 440, 30], ["RATIO", 168, 158], ["HOLD", 304, 158], ["RANGE", 440, 158]], "rih")
      + sv.t("ON", 110, 296, "ril") + sv.t("AUTO RIDER", 305, 295, "rit") + sv.rect(653, 40, 6, 222, "ribar")
      + sv.ts(sc.map((v, i)=>[(v > 0 ? "+" : "") + v, 608, 47 + i * 35]), "rin") + sv.ts(sc.map((v, i)=>[(v > 0 ? "+" : "") + v, 704, 47 + i * 35]), "rin")
      + sv.ts([["IN", 820, 55], ["OUT", 976, 55]], "rih") + sv.ts([["THRESHOLD", 823, 296], ["TARGET", 978, 296]], "ril") + sv.ts(db.map((v, i)=>[String(v), 899, 80 + i * 19.6]), "rin");
    for (let i = 0; i <= 30; i++){ const y = 47 + i * 7, w = i % 5 ? 10 : 18; S += sv.line([[652 - w, y], [646, y]], "ritk") + sv.line([[666, y], [666 + w - 6, y]], "ritk"); }
    for (let i = 0; i < 10; i++){ const y = 80 + i * 19.6; S += sv.line([[856, y], [866, y]], "ritk") + sv.line([[934, y], [944, y]], "ritk"); }
    chSvg(C, S);
    chScrews(C, [[18, 22], [1076, 22], [18, 308], [1076, 308]], "lt");
    const bar = (x, k)=>{ const d = C.deco("ribarm", x - 17, 70, 34, 198, "<i></i><b></b>"); return d; };
    const bi = bar(825), bo = bar(979), mk = C.deco("rimark", 636, 149, 40, 6);
    const yOf = (v)=> 80 + Math.min(54, Math.max(0, -v)) * (176.4 / 54) - 70; // in bara (0 sus, -54 jos)
    const pos = (Q)=>{ bi.querySelector("b").style.top = yOf(+Q.thr || 0) + "px"; bo.querySelector("b").style.top = yOf(+Q.tgt || 0) + "px"; };
    pos(C.P); C.refs.push(pos);
    C.mets.push((m)=>{ const on = m.on !== false, h = (db)=> Math.max(0, Math.min(1, ((db ?? -120) + 60) / 60)) * 198;
      bi.querySelector("i").style.height = h(m.inp) + "px"; bo.querySelector("i").style.height = h(m.out) + "px";
      mk.style.top = (152 - 3 - Math.max(-15, Math.min(15, on ? m.gr || 0 : 0)) * 7) + "px"; });
    chBtn(C, "on", "", 73, 295, 26, 26, true, null, "rion");
    for (const [k, x, y] of [["thr", 168, 80], ["tgt", 304, 80], ["spd", 440, 80], ["ratio", 168, 208], ["hld", 304, 208], ["range", 440, 208]]) C.knob(k, x, y, 68, "black");
  }};

  /* WAVE DESIGNER (SPL Transient Designer): ATTACK (OVL / SIG), SUSTAIN, ON, OUTPUT GAIN */
  CHF.WAVE = {skin:"sk-chwd", make(C){
    const ab = lin(-148, 148, 11), gb = lin(-140, 145, 10), rot = (a)=> a;
    C.deco("wdpill", 100, 52, 900, 230); C.deco("wdscr", 34, 138, 40, 40); C.deco("wdscr", 1022, 138, 40, 40);
    chSvg(C, sv.dots(213, 170, 58, lin(-148, 148, 31), 1.6, "sd") + sv.labs(213, 170, 70, ["-15", "-13", "-10", "-6", "-3", "0", "+3", "+6", "+10", "+13", "+15"].map((s, i)=>[s, ab[i]]), "wdn", rot)
      + sv.dots(430, 170, 58, lin(-148, 148, 31), 1.6, "sd") + sv.labs(430, 170, 70, ["-24", "-18", "-12", "-6", "", "0", "", "+6", "+12", "+18", "+24"].map((s, i)=>[s, ab[i]]), "wdn", rot)
      + sv.dots(868, 170, 66, lin(-140, 145, 37), 1.6, "sd") + sv.labs(868, 170, 80, ["-18", "-15", "-12", "-9", "-6", "-3", "+0", "+3", "+6", "+9"].map((s, i)=>[s, gb[i]]), "wdn", rot)
      + sv.ts([["dB", 213, 233], ["dB", 430, 233], ["dB", 870, 255]], "wdn") + sv.ts([["ATTACK", 213, 92], ["SUSTAIN", 430, 92]], "wdh")
      + sv.t("OVL", 155, 100, "wdn", -32) + sv.t("SIG.", 156, 238, "wdn", 212) + sv.t("WAVE DESIGNER", 648, 120, "wdt") + sv.t("ON", 648, 165, "wdh")
      + sv.t("OUTPUT GAIN", 983, 165, "wdh", 90));
    chLedRow(C, [[170, 116]], [-3], 8, 8, "round wd r", (m)=> m.inp ?? -120, (mk, x)=> x > mk);
    chLedRow(C, [[171, 224]], [-50], 8, 8, "round wd", (m)=> m.inp ?? -120, (mk, x)=> x > mk);
    chBtn(C, "on", "", 648, 192, 26, 14, true, null, "wdon");
    C.knob("att", 213, 170, 96, "black", {arc:[-148, 148]}); C.knob("sust", 430, 170, 96, "black", {arc:[-148, 148]}); C.knob("g", 868, 170, 108, "black", {arc:[-140, 145]});
  }};

  function chBuild(slot, m, d, setP, reg){
    const f = CHF[m.id], D = Object.assign({}, d);
    const face = abFace(m.id, {name:m.name, sections:[["", m.params]]}, D, setP, reg, "sk-chf " + f.skin, 1096, 336, (C)=>{ kscale(C); C.setP = setP; C.reg = reg; C.m = m; C.slot = slot; f.make(C); });
    return {el:face.el, fit:face.fit, redraw(n){ if (n) Object.assign(D, n); face.refresh(D); }, meter(msg){ face.meter(msg || {}); }};
  }
  const chHas = (slot, id)=> (slot === "gate" || slot === "dyn") && !!CHF[id];

  const CUSTOM = {c5, vrev, stdl, spk, pcorr, geq, ramp, sub, exc, wrev, bplate, vplate, plim, des2, deq3, enh, wdrev, delrev, spitch, dpitch, dimcrs, dbl, e84, e88, vroom, spring, shimmer, chorus, flanger, tapedl, oilcan, bbd, ultratap, phaser, panner, angel, jazzc, deluxe, ukrock, pia, pbass, subm, vimg, tape, mood, rotary, bodyrez, extfx, f110, pulsar, mach4, soul, stripx, vss3};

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
  return {has, build, SPEC, chHas, chBuild, CHF};
})();
