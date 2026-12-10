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
  const WREV = (n)=>F("wrev", {logo:"WING", lcls:"lg-wing", sub:n, fad:[0], lcd:{sec:0, st:"amber", title:n}, disp:{k:"dcy"}, kn:"black", ksz:"S"});
  const SPEC = {
    HALL:WREV("HALL REVERB"), ROOM:WREV("ROOM REVERB"), CHAMBER:WREV("CHAMBER REVERB"), PLATE:WREV("PLATE REVERB"),
    CONCERT:WREV("CONCERT REVERB"), AMBI:WREV("AMBIENCE"),
    VSS3:F("vss3", {logo:"tc electronic", lcls:"lg-tc", sub:"VSS3 REVERB", kn:"grey", ksz:"S", maxb:4, rowMax:16}),
    "V-ROOM":F("vroom", {logo:"VINTAGE ROOM", lcls:"lg-wide", lcd:{sec:0, st:"red"}, kn:"silver", ksz:"S"}),
    "V-REV":F("vrev", {logo:"VINTAGE REVERB", lcls:"lg-wide", lcd:{keys:["pdel", "dcy"], st:"red"}, kn:"silver", ksz:"S"}),
    "V-PLATE":F("lex", {logo:"Plate", sub:"REVERB", lcls:"lg-lex", lcd:{keys:["dcy", "pdel"], st:"seg"}, kn:"black"}),
    BPLATE:F("bplate", {logo:"BLUE PLATE", lcls:"lg-wide", kn:"yellow", ksz:"S", pdall:"pd-steel"}),
    GATED:F("wdark", {logo:"WING", lcls:"lg-wing", lcd:{keys:["dcy"], st:"seg", title:"GATED REVERB"}, kn:"black"}),
    REVERSE:F("wdark", {logo:"WING", lcls:"lg-wing", lcd:{keys:["rise"], st:"seg", title:"REVERSE REVERB"}, kn:"black"}),
    "DEL/REV":F("lex", {logo:"Dual", sub:"FX", lcls:"lg-lex", lcd:{keys:["time", "dcy"], st:"seg"}, kn:"black", ksz:"S"}),
    SHIMMER:F("pedal", {pd:{"SHIMMER REVERB":"pd-mag", "FILTRE":"pd-purple"}, logo:"Shimmer", lcls:"lg-script", kn:"black"}),
    SPRING:F("spring", {logo:"SPRING REVERB", lcls:"lg-wide", disp:{k:"dcy", st:"green"}, kn:"black", ksz:"L"}),
    DIMCRS:F("dim", {logo:"DIMENSION", sub:"CHORUS", lcls:"lg-wide", kn:"black"}),
    CHORUS:F("pedal", {pd:{"STEREO CHORUS":"pd-cyan", "FILTRE":"pd-purple"}, logo:"CHORUS", lcls:"lg-ped", kn:"black", ksz:"S"}),
    FLANGER:F("pedal", {pd:{"STEREO FLANGER":"pd-yellow", "FILTRE":"pd-purple"}, logo:"Flanger", lcls:"lg-script", kn:"black", ksz:"S"}),
    "ST-DL":F("wdl", {logo:"Wing", sub:"Delay", lcls:"lg-script", kn:"silver", big:["time", "feed"]}),
    "TAP-DL":F("tapdl", {logo:"ULTRATAP", sub:"DELAY", lcls:"lg-wide", lcd:{keys:["time", "rep"], st:"amber"}, kn:"black"}),
    "TAPE-DL":F("echo", {logo:"TAPE-ECHO", lcls:"lg-wide", kn:"silver", big:["time"], vu:"cream", vulvl:true}),
    OILCAN:F("oil", {logo:"OIL CAN", lcls:"lg-plate", kn:"black", ksz:"L"}),
    "BBD-DL":F("pedal", {pd:{"BBD DELAY":"pd-purple"}, logo:"BBD DELAY", lcls:"lg-ped", kn:"black", ksz:"L"}),
    PITCH:F("lex", {logo:"Stereo", sub:"Pitch", lcls:"lg-lex", lcd:{keys:["semi", "cent", "dly"], st:"seg"}, kn:"black"}),
    "D-PITCH":F("dp", {logo:"DUAL PITCH", lcls:"lg-wide", lcd:{keys:["semi1", "cent1", "semi2", "cent2"], st:"red"}, kn:"grey", ksz:"S"}),
    EXT:F("ext", {logo:"EXTERNAL EFFECT", lcls:"lg-thin", kn:"black"}),
    GEQ:F("geq", {logo:"GEQ", lcls:"lg-wide", slot:"geq"}),
    PIA:F("pia", {logo:"pia", sub:"560", lcls:"lg-pia", klab:(p)=>/^\d/.test(p.key) ? p.key : null, fadk:["31", "63", "125", "250", "500", "1k", "2k", "4k", "8k", "16k"], kn:"black", flat:true, rowMax:14}),
    SPKMAN:F("spk", {logo:"Speaker Manager", lcls:"lg-thin", graph:{w:320, h:120}, kn:"grey", ksz:"S", rowMax:12}),
    DEQ3:F("deq", {logo:"TRIPLE DYNAMIC EQ", lcls:"lg-thin", graph:{w:320, h:120}, kn:"black", ksz:"S", rowMax:10}),
    "C5-CMB":F("cmb", {logo:"C5-COMBINATOR", lcls:"lg-thin", graph:{w:320, h:120}, kn:"silver", ksz:"S", rowMax:12}),
    LIMITER:F("lim", {logo:"PRECISION LIMITER", lcls:"lg-thin", kn:"silver", vu:"white"}),
    "DE-S2":F("des", {logo:"Dual", sub:"DeEsser", lcls:"lg-des", kn:"black", big:["lo", "hi"]}),
    ENHANCE:F("enh", {logo:"ULTRA ENHANCER", lcls:"lg-wide", kn:"cream", ksz:"S"}),
    EXCITER:F("exc", {logo:"EXCITER", lcls:"lg-wide", kn:"green"}),
    "P-BASS":F("pb", {logo:"PSYCHO", sub:"BASS", lcls:"lg-wide", kn:"navy", ksz:"L"}),
    SUB:F("pedal", {pd:{"SUB":"pd-brown"}, logo:"SUBOCTAVER", lcls:"lg-ped", kn:"black", ksz:"L"}),
    "SUB-M":F("subm", {logo:"SUB Monster", lcls:"lg-script", fadk:["bd1", "bd2", "bd3", "bd4", "bd5"], kn:"grey", flat:true}),
    "V-IMG":F("vimg", {logo:"velvet", sub:"IMAGER", lcls:"lg-thin", kn:"black", ksz:"L"}),
    DOUBLE:F("dbl", {logo:"DOUBLE VOCAL", lcls:"lg-flat", kn:"orange", ksz:"L"}),
    PCORR:F("pfix", {logo:"PITCH FIX", lcls:"lg-wide", kn:"navy", ksz:"L", slot:"notes", hideRe:/^sw_/}),
    ROTARY:F("rot", {logo:"Rotary", lcls:"lg-script", kn:"black"}),
    PHASER:F("phs", {logo:"MULTI PHASER", lcls:"lg-wide", kn:"silver", ksz:"S", pdall:"pd-blue"}),
    PANNER:F("trem", {logo:"TREMOLO", sub:"PANNER", lcls:"lg-wide", kn:"black", ksz:"S"}),
    TAPE:F("tape", {logo:"TAPE MACHINE", lcls:"lg-thin", kn:"black", ksz:"L", vu:"cream", vulvl:true}),
    MOOD:F("mood", {logo:"mood", sub:"MULTIMODE FILTER", lcls:"lg-thin", kn:"black", ksz:"S", rowMax:10}),
    BODY:F("pedal", {pd:{"BODYREZ":"pd-black"}, logo:"BODYREZ", sub:"acoustic pickup enhancer", lcls:"lg-ped", kn:"black", ksz:"XL"}),
    RACKAMP:F("ramp", {pd:{"AMP":"pd-dark", "TONE":"pd-green"}, logo:"wing amp", lcls:"lg-script", kn:"black", ksz:"S"}),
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

  /* ---------- fata ---------- */
  function build(model, def, P, setP, reg){
    const spec = SPEC[model]; if (!spec || typeof WF === "undefined") return null;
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
