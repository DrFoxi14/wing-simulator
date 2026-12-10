/* wing-faces.js — fetele aparatelor din sloturile GATE si DYNAMICS, desenate
   ca in WING Edit (LA-2A argintiu cu VU, 1176 negru cu butoanele de ratio,
   dbx 160 cu lemn pe laterale, Red3 rosu, SSL, Neve, API, Distressor ...).
   Fiecare buton e legat de parametrul lui din .snap; VU-urile si sirurile de
   LED-uri arata reducerea de castig venita din worklet (wing-proc). */

const WF = (()=>{
  const el = (tag, cls, txt)=>{ const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  const NS = "http://www.w3.org/2000/svg";
  const clampN = (v, a, b)=> Math.min(Math.max(v, a), b);

  function defs(){
    if (document.getElementById("wfdefs")) return;
    const s = document.createElementNS(NS, "svg"); s.id = "wfdefs";
    s.setAttribute("width", "0"); s.setAttribute("height", "0"); s.style.position = "absolute";
    const rg = (id, a, b, c, cx)=>`<radialGradient id="${id}" cx="${cx || "38%"}" cy="32%" r="75%"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
    s.innerHTML = "<defs>"
      + rg("kgsilver", "#ffffff", "#c9c9c9", "#6a6a6a") + rg("kgblack", "#5b5b5b", "#1d1d1d", "#040404")
      + rg("kgblue", "#8cb8ff", "#2c64d8", "#0d2a6e") + rg("kgred", "#ff8a7a", "#d4231a", "#6e0a06")
      + rg("kggreen", "#9be89b", "#2c9a3c", "#0b4d16") + rg("kgyellow", "#fff7a8", "#e9cf24", "#8a7300")
      + rg("kgwhite", "#ffffff", "#e6e6e6", "#9a9a9a") + rg("kggrey", "#bdbdbd", "#7a7a7a", "#3a3a3a")
      + rg("kgsilverb", "#ffffff", "#d7dbe0", "#7d8590")
      + rg("kgorange", "#ffd6a6", "#f08a1c", "#7a3a00") + rg("kgpurple", "#dcb8ff", "#8a3fd1", "#3a0f66")
      + rg("kggold", "#fff0b8", "#d8aa3a", "#6e4c08") + rg("kgcyan", "#c8fbff", "#27b9cf", "#0a4c58")
      + rg("kgnavy", "#93a7da", "#24346e", "#0a1030") + rg("kgcream", "#fffbea", "#e8dcb8", "#9a8a62")
      + '<linearGradient id="kgskirt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a9a9a"/><stop offset="1" stop-color="#1a1a1a"/></linearGradient>'
      + '<linearGradient id="kgskirtd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#444"/><stop offset="1" stop-color="#050505"/></linearGradient>'
      + "</defs>";
    document.body.appendChild(s);
  }

  /* ---------- butonul rotativ al aparatului ---------- */
  const SZ = {S:40, M:58, L:78, XL:96};
  function hk(p, value, onSet, o){
    o = o || {};
    const d = el("div", "hk sz" + (o.sz || "M") + (o.kn ? " kn-" + o.kn : "")); d.tabIndex = 0; d.dataset.key = p.key;
    const px = SZ[o.sz || "M"]; d.style.setProperty("--ks", px + "px");
    const kn = o.kn || "black";
    const dark = ["black", "blue", "red", "green", "purple", "navy"].includes(kn), ptr = dark ? "#f4f4f4" : "#161616";
    let ticks = "";
    for (let i = 0; i <= 10; i++){
      const a = (-135 + 27 * i) * Math.PI / 180, r1 = 47, r0 = i % 5 === 0 ? 40 : 42.5;
      ticks += `<line x1="${50 + r0 * Math.sin(a)}" y1="${50 - r0 * Math.cos(a)}" x2="${50 + r1 * Math.sin(a)}" y2="${50 - r1 * Math.cos(a)}"/>`;
    }
    let ring = "";
    if (o.ring) ring = `<path d="${WM.arcPath(50, 50, 44, -0.75 * Math.PI, 0.75 * Math.PI)}" fill="none" stroke="${o.ring}" stroke-width="5"/>`;
    const knurl = (kn === "silver" || kn === "silverb") ? '<circle cx="50" cy="50" r="33" fill="none" stroke="#8a8a8a" stroke-width="3" stroke-dasharray="1.3 1.3"/>' : "";
    d.innerHTML = (o.lbl !== "" ? '<div class="hkl"></div>' : "")
      + `<svg viewBox="0 0 100 100">${ring}<g class="tk">${ticks}</g>`
      + (kn === "keyhole" // butonul DEQ din WING Edit: disc inchis, rama gri cu limba (limba e indicatorul)
        ? '<circle cx="52" cy="54" r="33" fill="rgba(0,0,0,.4)"/><g class="rot"><path d="M40 40 L42 4 Q50 -1 58 4 L60 40 Z" fill="url(#kgsilverb)" stroke="#6e6e6e" stroke-width="1.2"/>'
          + '<circle cx="50" cy="50" r="33" fill="url(#kgsilverb)" stroke="#6e6e6e" stroke-width="1.2"/><circle cx="50" cy="50" r="25" fill="url(#kgblack)"/></g></svg>'
        : '<circle cx="51.5" cy="53" r="35" fill="rgba(0,0,0,.45)"/>'
      + `<circle cx="50" cy="50" r="35" fill="url(#${dark ? "kgskirtd" : "kgskirt"})"/>`
      + `<g class="rot"><circle cx="50" cy="50" r="30" fill="url(#kg${kn})"/>${knurl}`
      + `<line x1="50" y1="46" x2="50" y2="${kn === "silver" || kn === "silverb" ? 22 : 21}" stroke="${ptr}" stroke-width="${px < 50 ? 6 : 4.5}" stroke-linecap="round"/></g></svg>`)
      + (o.sub ? '<div class="hks"></div>' : "");
    if (o.lbl !== "") d.querySelector(".hkl").textContent = o.lbl || p.label;
    if (o.sub) d.querySelector(".hks").textContent = o.sub;
    let v = value;
    const rot = d.querySelector(".rot");
    const show = ()=>{
      const u = WP.uOf(p, v);
      const a = o.angf ? o.angf(v, u) : o.arc ? o.arc[0] + (o.arc[1] - o.arc[0]) * u : -135 + 270 * u; // arc / angf: scala aparatului (ex. 6 trepte pe -76..76)
      rot.setAttribute("transform", `rotate(${a.toFixed(1)} 50 50)`);
      d.title = (o.lbl || p.label) + ": " + WP.vtxt(p, v);
      if (o.val) d.querySelector(".hkv").textContent = WP.vtxt(p, v);
    };
    if (o.val){ d.appendChild(el("div", "hkv")); }
    let dragging = false;
    const set = (nv)=>{ v = nv; show(); onSet(nv); if (dragging || hover) WP.bubble(d, (o.lbl || p.label) + "  " + WP.vtxt(p, v)); };
    WP.bindValue(d, p, ()=>v, set, {onDrag:(x)=>{ dragging = x; if (x) WP.bubble(d, (o.lbl || p.label) + "  " + WP.vtxt(p, v)); else if (!hover) WP.bubble(null); }});
    let hover = false;
    d.addEventListener("pointerenter", ()=>{ hover = true; WP.bubble(d, (o.lbl || p.label) + "  " + WP.vtxt(p, v)); });
    d.addEventListener("pointerleave", ()=>{ hover = false; if (!dragging) WP.bubble(null); });
    d.setValue = (nv)=>{ v = nv; show(); };
    show(); return d;
  }
  /* comutator cu maner (LIMIT / COMPRESS, KNEE, TYPE) pentru bool sau enum cu 2 valori */
  function sw(p, value, onSet, o){
    o = o || {};
    const d = el("div", "hsw"); d.dataset.key = p.key;
    const topV = o.topV !== undefined ? o.topV : (p.t === "bool" ? true : p.opts[1]);
    const botV = o.botV !== undefined ? o.botV : (p.t === "bool" ? false : p.opts[0]);
    d.innerHTML = '<span class="t"></span><b><i></i></b><span class="u"></span>' + (o.lbl ? '<div class="hkl"></div>' : "");
    d.querySelector(".t").textContent = o.top ?? String(topV);
    d.querySelector(".u").textContent = o.bot ?? String(botV);
    if (o.lbl) d.querySelector(".hkl").textContent = o.lbl;
    let v = value;
    const show = ()=> d.classList.toggle("up", String(v) === String(topV));
    d.addEventListener("click", ()=>{ v = String(v) === String(topV) ? botV : topV; show(); onSet(v); });
    d.setValue = (nv)=>{ v = nv; show(); };
    show(); return d;
  }
  /* buton cu LED (FAST, PEAK, AUTO, EASY ...); pentru enum: apasat = onVal */
  function push(p, value, onSet, o){
    o = o || {};
    const d = el("div", "hpb" + (o.round ? " round" : "")); if (p) d.dataset.key = p.key;
    d.innerHTML = (o.sub ? '<div class="hkl"></div>' : "") + '<button><i></i></button><div class="hpl"></div>';
    if (o.sub) d.querySelector(".hkl").textContent = o.sub;
    d.querySelector(".hpl").textContent = o.lbl || (p ? p.label : "");
    const onV = o.onVal !== undefined ? o.onVal : true, offV = o.offVal !== undefined ? o.offVal : (p && p.t === "enum" ? p.opts.find(x=>String(x) !== String(onV)) : false);
    let v = value;
    const show = ()=> d.classList.toggle("on", p ? String(v) === String(onV) : !!o.lit);
    if (p) d.querySelector("button").addEventListener("click", ()=>{ v = String(v) === String(onV) ? offV : onV; show(); onSet(v); });
    d.setValue = (nv)=>{ v = nv; show(); };
    show(); return d;
  }
  /* butoane pentru un enum (RATIO pe 1176, pe No-Stressor, tipurile de filtru) */
  function btns(p, value, onSet, o){
    o = o || {};
    const d = el("div", "hbt " + (o.dir === "col" ? "col" : "row") + (o.style ? " " + o.style : "")); d.dataset.key = p.key;
    if (o.lbl) d.appendChild(el("div", "hkl", o.lbl));
    const box = el("div", "hbb"); if (o.grid) box.style.gridTemplateColumns = `repeat(${o.grid}, auto)`;
    const order = o.order || p.opts;
    const bs = order.map((ov)=>{
      const b = el("button", "", o.lbls && o.lbls[String(ov)] !== undefined ? o.lbls[String(ov)] : WP.vtxt(p, ov));
      b.addEventListener("click", ()=>{ v = ov; show(); onSet(ov); });
      box.appendChild(b); return [ov, b];
    });
    d.appendChild(box);
    let v = value;
    const show = ()=> bs.forEach(([ov, b])=>b.classList.toggle("on", String(ov) === String(v)));
    d.setValue = (nv)=>{ v = nv; show(); };
    show(); return d;
  }
  /* sir de LED-uri pentru reducerea de castig */
  function leds(o){
    const n = o.n || 10, d = el("div", "hled " + (o.dir === "col" ? "col" : "row"));
    if (o.lbl) d.appendChild(el("div", "hkl", o.lbl));
    const box = el("div", "hlb"), marks = o.marks || Array.from({length:n}, (_, i)=>[1, 2, 3, 4, 6, 8, 10, 12, 15, 20, 24, 30, 36, 40, 48, 60][i] || (i + 1) * 3);
    const items = marks.slice(0, n).map((mk)=>{ const i = el("i"); i.dataset.db = mk; box.appendChild(i); return [mk, i]; });
    if (o.nums){ const nb = el("div", "hln"); for (const mk of marks.slice(0, n)) nb.appendChild(el("span", "", String(mk))); d.appendChild(nb); }
    d.appendChild(box);
    if (o.color) d.style.setProperty("--lc", o.color);
    d.meter = (gr)=>{ const a = Math.abs(gr || 0); for (const [mk, i] of items) i.classList.toggle("on", a >= mk * 0.8); };
    return d;
  }
  /* VU-ul: acul arata reducerea de castig (ca pe LA-2A, 1176, dbx 160 ...) */
  function drawVuW(cv, gr, style){
    const {g, W, H} = WM.prepCanvas(cv, 90);
    const st = {cream:["#f4e3b2", "#1b1b1b", "#b3261e"], amber:["#f6a24a", "#2a1405", "#7a1a0a"],
      white:["#f3f1ea", "#1b1b1b", "#c0271d"], round:["#efe4c6", "#1b1b1b", "#b3261e"], lta:["#e9dcb2", "#1b1b1b", "#b3261e"]}[style] || ["#f4e3b2", "#1b1b1b", "#b3261e"];
    const grd = g.createRadialGradient(W / 2, H * 0.9, 4, W / 2, H * 0.7, W * 0.7);
    grd.addColorStop(0, st[0]); grd.addColorStop(1, shade(st[0], -18));
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    const r = Math.min(W * 0.62, H * 1.25), cx = W / 2, cy = H * 0.18 + r;
    const angOf = (db)=> -0.8 + Math.pow(10, db / 20) * 0.98;
    g.lineWidth = 1; g.font = Math.max(8, Math.round(H * 0.12)) + "px " + WP.FONT; g.textAlign = "center";
    g.strokeStyle = st[1]; g.beginPath(); g.arc(cx, cy, r * 0.92, angOf(-20) - Math.PI / 2, angOf(0) - Math.PI / 2); g.stroke();
    g.strokeStyle = st[2]; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r * 0.92, angOf(0) - Math.PI / 2, angOf(3) - Math.PI / 2); g.stroke();
    g.lineWidth = 1.2;
    for (const db of [-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3]){
      const a = angOf(db), c = db > 0 ? st[2] : st[1];
      g.strokeStyle = c; g.beginPath(); g.moveTo(cx + Math.sin(a) * r * 0.92, cy - Math.cos(a) * r * 0.92); g.lineTo(cx + Math.sin(a) * r * 0.84, cy - Math.cos(a) * r * 0.84); g.stroke();
      if ([-20, -10, -7, -5, -3, -1, 0, 1, 3].includes(db)){ g.fillStyle = c; g.fillText(String(db).replace("-", ""), cx + Math.sin(a) * r * 1.02, cy - Math.cos(a) * r * 1.02 + 3); }
    }
    g.fillStyle = st[1]; g.font = "bold " + Math.max(8, Math.round(H * 0.13)) + "px " + WP.FONT;
    g.fillText("VU", W * 0.12, H * 0.2); g.fillText("VU", W * 0.88, H * 0.2);
    g.font = Math.max(7, Math.round(H * 0.1)) + "px " + WP.FONT; g.fillText(style === "white" || style === "amber" ? "dB COMPRESSION" : "DECIBELS", cx, H * 0.8);
    const a = angOf(clampN(gr, -22, 3.2));
    g.strokeStyle = "#111"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * r * 1.0, cy - Math.cos(a) * r * 1.0); g.stroke();
    g.textAlign = "left";
    // geamul
    const gl = g.createLinearGradient(0, 0, 0, H); gl.addColorStop(0, "rgba(255,255,255,.22)"); gl.addColorStop(.45, "rgba(255,255,255,0)");
    g.fillStyle = gl; g.fillRect(0, 0, W, H);
  }
  function shade(hex, pct){
    const n = parseInt(hex.slice(1), 16), f = (c)=> clampN(Math.round(c * (100 + pct) / 100), 0, 255);
    return "#" + [n >> 16, (n >> 8) & 255, n & 255].map(f).map(x=>x.toString(16).padStart(2, "0")).join("");
  }

  /* ---------- fetele: ce buton unde (randuri si coloane, alternand) ---------- */
  const K = (k, kn, sz, lbl, o)=>Object.assign({k, kn, sz, lbl}, o || {});
  const LA_FACE = (gk, pk, mk)=>({skin:"la2a", hdr:'<span class="la-t">LEVELING AMPLIFIER</span><span class="la-m">MODEL 2A</span>', rows:[[
    {sw:mk, top:"LIMIT", bot:"COMPRESS", topV:"LIM", botV:"COMP"},
    K(gk, "black", "L", "GAIN"), {vu:"cream", w:150, h:96}, K(pk, "black", "L", "PEAK REDUCTION"),
    {deco:"sw", top:"ON", bot:"POWER"}]]});
  const PSE_FACE = (tk, dk)=>({skin:"pse", rows:[[
    [{lamp:"src", lbl:"SOURCE"}, {lamp:"act", lbl:"ACTIVE"}], {logo:"PSE-545", sub:"Source Extractor", cls:"pse"},
    K(tk, "black", "M", "THRESHOLD"), K(dk, "white", "M", "DEPTH"),
    [{push:"fast", lbl:"FAST", round:true}, {push:"peak", lbl:"PEAK", round:true}]]]});
  const F76 = {skin:"u1176", rows:[[
    K("in", "silver", "L", "INPUT"), K("out", "silver", "L", "OUTPUT"),
    [K("att", "black", "S", "ATTACK"), K("rel", "black", "S", "RELEASE")],
    {btns:"ratio", dir:"col", order:["20", "12", "8", "4", "ALL"], lbl:"RATIO", style:"u76"},
    [{vu:"cream", w:150, h:92}, {logo:"76  LIMITING  AMPLIFIER", cls:"u76"}]]]};
  const WAVEF = {skin:"spl", rows:[[K("att", "silver", "M", "ATTACK"), K("sust", "silver", "M", "SUSTAIN"),
    [{logo:"WAVE DESIGNER", cls:"spl"}, {lamp:"blue", lbl:"ON"}], K("g", "silver", "L", "OUTPUT GAIN")]]};
  const RIDEF = {skin:"rider", rows:[[
    [[K("thr", "black", "S", "THRESHOLD", {val:true}), K("tgt", "black", "S", "TARGET", {val:true}), K("spd", "black", "S", "SPEED", {val:true})],
     [K("ratio", "black", "S", "RATIO", {val:true}), K("hld", "black", "S", "HOLD", {val:true}), K("range", "black", "S", "RANGE", {val:true})],
     {logo:"AUTO RIDER", cls:"ride"}],
    {rfader:true}, {rmeters:true}]]};

  const FACES = {
    gate:{
      E88:{skin:"neve88", rows:[[{leds:"gr", n:6, dir:"col", marks:[2, 4, 8, 12, 20, 30], color:"#3ad15a"},
        [{push:"fast", lbl:"FAST", sub:"ATTACK"}, {push:"m40", lbl:"-40"}],
        K("hyst", "black", "M", "HYSTERESIS"), K("thr", "black", "M", "THRESHOLD"), K("range", "green", "M", "RANGE"), K("rel", "black", "M", "RELEASE"),
        {logo:"Even", sub:"88-GATE", cls:"even"}]]},
      "9000G":{skin:"ssl", title:"SOUL 9000", foot:"Gate/Expander", rows:[[{leds:"gr", n:5, dir:"col", marks:[2, 6, 12, 18, 24], color:"#3ad15a", nums:true},
        K("rel", "black", "M", "RELEASE"), [K("thr", "black", "M", "THRESHOLD"), {push:"mode", onVal:"EXP", offVal:"GATE", lbl:"2:1", sub:"EXPAND"}],
        K("range", "black", "M", "RANGE"), [K("hld", "black", "M", "HOLD"), {push:"fast", lbl:"FAST", sub:"ATTACK"}]]]},
      D241:{skin:"drawmer", rows:[[{logo:"DRAW MORE", sub:"EXPANDER/GATE 241", cls:"dm"}, {panel:"EXP/GATE", items:[K("thr", "yellow", "M", "THRESHOLD"),
        {push:"slow", lbl:"SLOW", sub:"RELEASE"}, {lamp:"byp", lbl:"BYPASS"}]}]]},
      DS902:{skin:"dbx", rows:[[{leds:"gr", n:10, dir:"row", marks:[1, 2, 3, 4, 5, 6, 8, 10, 12, 15], lbl:"GAIN REDUCTION", color:"#ff3b30"}, {logo:"bdx 902", sub:"De-Esser", cls:"dbx"}],
        [{deco:"pb", lbl:"IN", lit:true}, {deco:"pb", lbl:"SOLO"}, {push:"mode", onVal:"HF", offVal:"FULL", lbl:"HF ONLY"},
         K("f", "yellow", "M", "FREQUENCY"), K("range", "black", "M", "RANGE")]]},
      WAVE:WAVEF,
      DEQ:{skin:"deq", title:"Dynamic Equalizer", rows:[[
        [[K("att", "grey", "S", "Attack", {val:true}), K("rel", "grey", "S", "Release", {val:true}),
          {sw:"mode", top:"Above", bot:"Below", topV:"high", botV:"low"},
          K("g", "grey", "S", "Gain", {val:true}), K("f", "grey", "S", "Freq", {val:true}), K("q", "grey", "S", "Q", {val:true})],
         [K("thr", "white", "M", "Threshold", {val:true}), {btns:"filt", lbl:"Filter Types", grid:3, order:["LP6", "OFF", "HP6", "LP12", "BP", "HP12"],
           lbls:{LP6:"LP 6dB", OFF:"Flat", HP6:"HP 6dB", LP12:"LP 12dB", BP:"BP", HP12:"HP 12dB"}, style:"deqb"},
          K("ratio", "grey", "S", "Ratio", {val:true})]],
        {deqgraph:true}]]},
      WARM:{skin:"warm", title:"SOUL Warmth", rows:[[{deco:"pb", lbl:"IN", lit:true}, K("hrm", "black", "M", "HARMONICS"), K("drv", "red", "M", "DRIVE"),
        K("trim", "white", "M", "TRIM", {sub:"Preamp"}), K("col", "black", "M", "COLOR"), K("wmix", "black", "S", "WARMTH MIX"), K("mix", "black", "S", "MIX")]]},
      "76LA":F76,
      LA:LA_FACE("ingain", "peak", "mode"),
      RIDE:RIDEF,
      PSE:PSE_FACE("thr", "depth"),
      CMB:{combo:[PSE_FACE("thr", "depth"), LA_FACE("ingain", "cpeak", "cmode")]},
      DEQ2:{skin:"deq", title:"Dual Dynamic Equalizer", rows:[[
        ...["1", "2"].map(n=>({panel:"BAND " + n, items:[[K(n + "-thr", "white", "S", "Threshold", {val:true}), K(n + "-ratio", "grey", "S", "Ratio", {val:true}),
          K(n + "-att", "grey", "S", "Attack", {val:true}), K(n + "-rel", "grey", "S", "Release", {val:true})],
          [{sw:n + "-mode", top:"Above", bot:"Below", topV:"high", botV:"low"}, K(n + "-g", "grey", "S", "Gain", {val:true}), K(n + "-f", "grey", "S", "Freq", {val:true}),
           K(n + "-q", "grey", "S", "Q", {val:true})],
          [{btns:n + "-filt", lbl:"Filter Types", grid:6, order:["LP6", "LP12", "BP", "OFF", "HP6", "HP12"],
            lbls:{LP6:"LP6", OFF:"Flat", HP6:"HP6", LP12:"LP12", BP:"BP", HP12:"HP12"}, style:"deqb"}]]})),
        {deqgraph:true}]]}
    },
    dyn:{
      B160:{skin:"dbx160", rows:[[
        [K("thr", "black", "M", "THRESHOLD"), {ba:true}], K("comp", "black", "M", "COMPRESSION"), K("gain", "black", "M", "OUTPUT GAIN"),
        [{vu:"amber", w:140, h:84}, {logo:"bdx 160", sub:"Compressor/Limiter", cls:"dbx"}], {deco:"pwr"}]]},
      B560:{skin:"dbx", rows:[[{lamp:"byp", lbl:"BYPASS"}, {leds:"gr", n:16, dir:"row", marks:[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 20, 25, 30], lbl:"GAIN REDUCTION", nums:true, color:"#ff3b30"},
        {logo:"bdx 560", sub:"EasyCompressor", cls:"dbx"}],
        [{ba:true}, {push:"easy", lbl:"EASY"}, K("thr", "red", "M", "THRESHOLD"), K("ratio", "blue", "M", "COMPRESSION RATIO"), K("gain", "green", "M", "OUTPUT GAIN")]]},
      D241:{skin:"drawmer", rows:[[{panel:"COMPRESSOR", items:[{leds:"gr", n:8, dir:"row", lbl:"GAIN REDUCTION", marks:[1, 2, 4, 6, 8, 10, 15, 20], color:"#ff3b30"},
          [K("thr", "black", "M", "THRESHOLD"), K("ratio", "black", "M", "RATIO"), [{push:"auto", lbl:"AUTO"}, K("att", "black", "S", "ATTACK")],
           K("rel", "black", "M", "RELEASE"), [{lamp:"byp", lbl:"BYPASS"}, K("gain", "black", "M", "GAIN")]]]},
        [{panel:"PEAK", items:[{leds:"lim", n:6, dir:"row", marks:[1, 2, 3, 4, 6, 8], color:"#ff3b30"}, [K("lim", "black", "S", "THRESHOLD"), K("lrel", "black", "S", "RELEASE")]]},
         {logo:"DRAW MORE", sub:"DL241", cls:"dm"}]]]},
      ECL33:{skin:"neve33", rows:[[
        {panel:"COMPRESS", items:[[[K("crec", "blue", "S", "RECOVERY"), K("gain", "blue", "S", "GAIN"), {sw:"con", top:"", bot:"", lbl:"COMPRESS"}],
          [K("cthr", "blue", "S", "THRESHOLD"), K("ratio", "blue", "S", "RATIO"), {sw:"cfast", top:"fast", bot:"slow", lbl:"ATTACK"}]]]},
        {panel:"LIMIT", items:[[[K("lrec", "blue", "S", "RECOVERY"), {sw:"lon", top:"", bot:"", lbl:"LIMIT"}],
          [K("lthr", "blue", "S", "THRESHOLD"), {sw:"lfast", top:"fast", bot:"slow", lbl:"ATTACK"}]]]},
        [{vu:"white", w:130, h:78}, {deco:"pwr"}, {logo:"Even", sub:"COMPRESSOR/LIMITER", cls:"even"}]]]},
      "9000C":{skin:"ssl", title:"SOUL 9000", foot:"Channel Compressor", rows:[[[{deco:"pb", lbl:"IN", lit:true}, {leds:"gr", n:5, dir:"col", marks:[2, 4, 8, 12, 20], color:"#3ad15a", nums:true}],
        K("thr", "black", "M", "THRESHOLD"), [K("rel", "black", "M", "RELEASE"), {push:"fast", lbl:"FAST", sub:"ATTACK"}],
        [{push:"peak", lbl:"PEAK"}, K("ratio", "black", "M", "RATIO")]]]},
      SBUS:{skin:"sslg", rows:[[[{vu:"white", w:130, h:84}, {logo:"SOUL G", sub:"Bus Compressor", cls:"sslg"}],
        [K("att", "blue", "M", "ATTACK"), K("thr", "blue", "M", "THRESHOLD")], [K("rel", "blue", "M", "RELEASE"), K("gain", "blue", "M", "MAKEUP")],
        [K("ratio", "blue", "M", "RATIO"), {deco:"pb", lbl:"IN", lit:true, cls:"sslin"}]]]},
      RED3:{skin:"red", rows:[[{logo:"RED", sub:"Compressor", cls:"red"},
        [K("ratio", "silver", "M", "RATIO"), K("gain", "silver", "M", "MAKE UP GAIN")], [K("thr", "silver", "M", "THRESHOLD"), K("att", "silver", "M", "ATTACK")],
        [K("rel", "silver", "M", "RELEASE"), {push:"auto", lbl:"AUTO", round:true}], [{vu:"round", w:120, h:110, round:true}, {deco:"pb", lbl:"IN", lit:true, round:true}]]]},
      "76LA":F76,
      LA:LA_FACE("ingain", "peak", "mode"),
      E88C:{skin:"neve88", rows:[[{leds:"gr", n:6, dir:"col", marks:[2, 4, 8, 12, 20, 30], color:"#f5a623"},
        [{push:"att", onVal:"FAST", offVal:"SLOW", lbl:"FAST", sub:"ATTACK"}, {push:"thrpull", lbl:"-20", sub:"THR"}],
        K("thr", "black", "M", "THRESHOLD"), K("ratio", "black", "M", "RATIO"), K("rel", "black", "M", "RELEASE"),
        [{push:"knee", onVal:"HARD", offVal:"SOFT", lbl:"HARD", sub:"KNEE"}, K("gain", "blue", "S", "GAIN")],
        {logo:"Even", sub:"88-COMP", cls:"even"}]]},
      LMT:{skin:"ssl", title:"LMT", foot:"Listen Mic Compressor", rows:[[{leds:"gr", n:8, dir:"col", marks:[2, 4, 6, 8, 12, 16, 20, 30], color:"#f5a623", nums:true},
        {panel:"COMP", items:[[{push:"con", lbl:"ON"}, K("comp", "red", "M", "COMPRESS")], [K("cgain", "black", "S", "COMP GAIN")]]},
        {panel:"TRANSIENT", items:[[{push:"ton", lbl:"ON"}, K("trans", "blue", "M", "TRANSIENTS")], [K("tspd", "black", "S", "T SPEED"), K("tgain", "black", "S", "T GAIN")]]},
        K("gain", "black", "S", "OUTPUT")]]},
      ONEC:{skin:"generic", title:"One Knob Comp", rows:[[{leds:"gr", n:10, dir:"col", marks:[1, 2, 3, 4, 6, 8, 10, 12, 15, 20], color:"#f5a623", nums:true},
        K("gr", "black", "L", "AMOUNT"), [{push:"dag", lbl:"AUTO GAIN"}, K("gain", "black", "S", "OUTPUT"), K("mix", "black", "S", "MIX")]]]},
      "3CMP":{skin:"deq", title:"Three Band Compressor", rows:[[
        [K("lmf", "grey", "S", "LO/MID F", {val:true}), K("mhf", "grey", "S", "MID/HI F", {val:true}), K("knee", "grey", "S", "Knee", {val:true})],
        ...[["1", "LO"], ["2", "MID"], ["3", "HI"]].map(([n, t])=>({panel:t, items:[{leds:"b" + n, n:8, dir:"row", marks:[1, 2, 3, 4, 6, 8, 12, 20], color:"#f5a623"},
          [K(n + "-thr", "white", "S", "Thr", {val:true}), K(n + "-ratio", "grey", "S", "Ratio", {val:true})],
          [K(n + "-att", "grey", "S", "Attack", {val:true}), K(n + "-rel", "grey", "S", "Release", {val:true})], [K(n + "-g", "grey", "S", "Gain", {val:true})]]}))]]},
      F670:{skin:"fair", rows:[[{vu:"cream", w:120, h:96, cls:"fairvu"}, K("gain", "black", "M", "OUT GAIN"), K("in", "black", "M", "INPUT GAIN"),
        K("thr", "black", "M", "THRESHOLD"), [K("time", "black", "M", "TIME CONSTANT"), {logo:"FAIRKID", sub:"MODEL 670", cls:"fair"}], K("bias", "silver", "S", "DC BIAS")]]},
      BLISS:{skin:"bliss", rows:[[{leds:"gr", n:12, dir:"col", marks:[1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 21], color:"#ff9f0a", nums:true},
        {panel:"", items:[[[K("thr", "silver", "M", "Threshold"), {lamp:"act", lbl:"Active"}], [K("att", "silver", "M", "Attack"), {logo:"eternal", sub:"bliss", cls:"bliss"}],
          [K("rel", "silver", "M", "Release"), [{push:"alog", lbl:"Anti Log"}, {push:"afast", lbl:"Auto Fast"}]],
          [K("ratio", "silver", "M", "Ratio"), [K("glim", "silver", "S", "Gr Limit"), {push:"glon", lbl:"On"}]], K("gain", "silver", "M", "Gain")]]}]]},
      NSTR:{skin:"nstr", rows:[[{leds:"gr", n:16, dir:"row", marks:[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 25], color:"#ff3b30", nums:true}],
        [[{logo:"NoStressor", cls:"ns"}, {btns:"ratio", dir:"row", lbl:"RATIO", style:"nsr"}],
         K("in", "silver", "L", "INPUT"), K("att", "silver", "L", "ATTACK"), K("rel", "silver", "L", "RELEASE"), K("out", "silver", "L", "OUTPUT")]]},
      WAVE:WAVEF,
      RIDE:RIDEF,
      "2250":{skin:"api", rows:[[{deco:"apiside"}, [{leds:"gr", n:10, dir:"row", marks:[1, 2, 3, 4, 6, 8, 10, 12, 15, 20], color:"#ff3b30", lbl:"GAIN REDUCTION"},
        [K("thr", "silverb", "M", "THRESH"), K("ratio", "silverb", "M", "RATIO"), K("att", "silverb", "M", "ATTACK"), K("rel", "silverb", "M", "RELEASE")],
        [{sw:"knee", top:"SOFT", bot:"HARD", topV:"SOFT", botV:"HARD", lbl:"KNEE"}, {sw:"type", top:"NEW", bot:"OLD", topV:"NEW", botV:"OLD", lbl:"TYPE"}, {logo:"Pia 2250", cls:"api"}]],
        {deco:"apiside"}]]},
      L100:{skin:"lta", rows:[[[K("att", "black", "S", "ATTACK"), K("rel", "black", "S", "RELEASE")], K("ingain", "black", "L", "GAIN", {ring:"#2b62b5"}),
        [{vu:"lta", w:150, h:92}, {logo:"LTA100e", sub:"Leveling Tube Amplifier", cls:"lta"}], K("gr", "black", "L", "GAIN REDUCTION", {ring:"#2b62b5"}),
        [{lamp:"act", lbl:"ACTIVE", red:true}, K("mix", "black", "S", "DRY   WET")]]]},
      CMB:{combo:[PSE_FACE("thr", "depth"), LA_FACE("ingain", "cpeak", "cmode")]}
    }
  };

  /* construieste fata unui model: {el, redraw(n), meter(msg)} */
  function build(slot, m, d, setP, reg, sp){
    // fata desenata dupa imaginea modelului din WING Edit (wing-fxfaces.js), daca exista
    if (!sp && typeof WFXF !== "undefined" && WFXF.chHas && WFXF.chHas(slot, m.id)) return WFXF.chBuild(slot, m, d, setP, reg);
    defs();
    // firmware 3.1: un model din celalalt slot (ex. B560 in GATE) isi pastreaza fata; D241 are cate una pe slot.
    // sp: fata data de altcineva (rack-ul FX, wing-fxfaces.js)
    const spec = sp || (FACES[slot] || {})[m.id] || ((slot === "gate" || slot === "dyn") && m.id !== "D241" ? (FACES[slot === "gate" ? "dyn" : "gate"] || {})[m.id] : null);
    const root = el("div", "facewrap");
    const meters = [], vus = [], lamps = [], extras = [];
    const par = (k)=> m.params.find(p=>p.key === k);
    const mk = (spec)=>{
      const f = el("div", "face hw sk-" + spec.skin);
      f.appendChild(el("i", "scr tl")); f.appendChild(el("i", "scr tr")); f.appendChild(el("i", "scr bl")); f.appendChild(el("i", "scr br"));
      if (spec.hdr){ const h = el("div", "fhdr"); h.innerHTML = spec.hdr; f.appendChild(h); }
      if (spec.title) f.appendChild(el("div", "ftitle", spec.title));
      const inner = el("div", "finner");
      for (const row of spec.rows) inner.appendChild(node(row, "r"));
      f.appendChild(inner);
      if (spec.foot) f.appendChild(el("div", "ffoot", spec.foot));
      return f;
    };
    const node = (it, dir)=>{
      if (Array.isArray(it)){
        const box = el("div", dir === "r" ? "frow" : "fcol");
        for (const x of it) box.appendChild(node(x, dir === "r" ? "c" : "r"));
        return box;
      }
      if (typeof it.fn === "function") return it.fn() || el("span"); // element facut de cine a dat fata (afisaj, fader, lista)
      if (it.k){
        const p = par(it.k); if (!p) return el("span");
        const c = hk(p, d[it.k] ?? p.def, (v)=>setP(it.k, v, c), it); reg(it.k, c); return c;
      }
      if (it.sw){
        const p = par(it.sw); if (!p) return el("span");
        const c = sw(p, d[it.sw] ?? p.def, (v)=>setP(it.sw, v, c), it); reg(it.sw, c); return c;
      }
      if (it.push){
        const p = par(it.push); if (!p) return el("span");
        const c = push(p, d[it.push] ?? p.def, (v)=>setP(it.push, v, c), it); reg(it.push, c); return c;
      }
      if (it.btns){
        const p = par(it.btns); if (!p) return el("span");
        const c = btns(p, d[it.btns] ?? p.def, (v)=>setP(it.btns, v, c), it); reg(it.btns, c); return c;
      }
      if (it.leds){ const c = leds(it); meters.push([it.leds, c]); return c; }
      if (it.vu){
        const w = el("div", "fvu " + (it.round ? "round " : "") + (it.cls || "")), cv = el("canvas", "vu");
        w.style.width = it.w + "px"; w.style.height = it.h + "px"; w.appendChild(cv); vus.push([cv, it.vu]); return w;
      }
      if (it.logo){ const l = el("div", "flogo " + (it.cls || "")); l.appendChild(el("b", "", it.logo)); if (it.sub) l.appendChild(el("span", "", it.sub)); return l; }
      if (it.lamp){ const l = el("div", "flamp " + it.lamp + (it.red ? " red" : "")); l.innerHTML = "<i></i>"; if (it.lbl) l.appendChild(el("span", "", it.lbl)); lamps.push([it.lamp, l]); return l; }
      if (it.panel !== undefined){ const p = el("div", "fpanel" + (it.cls ? " " + it.cls : "")); if (it.panel) p.appendChild(el("div", "fpt", it.panel)); for (const x of it.items) p.appendChild(node(x, "r")); return p; }
      if (it.ba){ const b = el("div", "fba"); b.innerHTML = '<span><i class="bl"></i>BELOW</span><span><i class="ab"></i>ABOVE</span>'; extras.push(["ba", b]); return b; }
      if (it.deco === "sw"){ const s = el("div", "hsw up deco"); s.innerHTML = `<span class="t">${it.top}</span><b><i></i></b><span class="u">${it.bot}</span>`; return s; }
      if (it.deco === "pb"){ const s = el("div", "hpb deco" + (it.lit ? " on" : "") + (it.round ? " round" : "") + (it.cls ? " " + it.cls : "")); s.innerHTML = '<button><i></i></button><div class="hpl"></div>'; s.querySelector(".hpl").textContent = it.lbl; return s; }
      if (it.deco === "pwr"){ const s = el("div", "fpwr"); s.innerHTML = "<button></button><span>POWER</span>"; return s; }
      if (it.deco === "apiside"){ return el("div", "fapis"); }
      if (it.deqgraph){ const w = el("div", "fdeq"), cv = el("canvas"); w.appendChild(cv); extras.push(["deq", cv]); return w; }
      if (it.rfader){ const w = el("div", "fride"); w.innerHTML = '<div class="sc"></div><b><i></i></b>'; const sc = w.querySelector(".sc"); for (const t of ["+15", "+10", "+5", "0", "-5", "-10", "-15"]) sc.appendChild(el("span", "", t)); extras.push(["rfader", w]); return w; }
      if (it.rmeters){ const w = el("div", "fridem"); w.innerHTML = '<div><span>IN</span><b><i class="mi"></i></b></div><div><span>OUT</span><b><i class="mo"></i></b></div>'; extras.push(["rmeters", w]); return w; }
      return el("span");
    };
    if (!spec){ // rezerva: butoane generice
      root.appendChild(mk({skin:"generic", title:m.name, rows:[m.params.filter(p=>p.key !== "mix" && p.key !== "gain").map(p=>
        p.t === "enum" ? {btns:p.key} : p.t === "bool" ? {push:p.key} : K(p.key, "black", "M", p.label))]}));
    } else if (spec.combo){ root.classList.add("combo"); for (const s of spec.combo) root.appendChild(mk(s)); }
    else root.appendChild(mk(spec));

    let on = !!d.on, lastGr = 0, lastB = null;
    const api = {
      el:root,
      fit(){ // fata se mareste (sau se micsoreaza) cat incape in pagina, ca in WING Edit
        const faces = [...root.querySelectorAll(".face.hw")]; if (!faces.length || !root.clientWidth) return;
        faces.forEach(f=>{ f.style.zoom = ""; });
        const cs = getComputedStyle(root), aw = root.clientWidth - 16, ah = root.clientHeight - 12 - (faces.length - 1) * 6;
        let w = 0, h = 0; for (const f of faces){ w = Math.max(w, f.offsetWidth); h += f.offsetHeight; }
        if (!w || !h || cs.display === "none") return;
        const z = Math.max(0.45, Math.min(aw / w, ah / h, 1.7));
        faces.forEach(f=>{ f.style.zoom = z.toFixed(3); });
      },
      redraw(n){
        on = !!n.on;
        for (const [cv, st] of vus) drawVuW(cv, on ? lastGr : 0, st);
        for (const [k, l] of lamps){ const lit = k === "byp" ? !on : (k === "src" || k === "act" || k === "blue") ? on : false; l.classList.toggle("on", lit); }
        for (const [k, w] of extras) if (k === "deq") drawDeq(w, n, on ? lastGr : 0);
      },
      meter(msg){
        lastGr = msg.on ? msg.gr : 0;
        lastB = msg.on && msg.grB ? msg.grB : null;
        for (const [k, c] of meters) c.meter(k === "lim" ? Math.min(0, lastGr + 6) : /^b\d$/.test(k) ? (lastB ? lastB[+k[1] - 1] || 0 : 0) : lastGr);
        for (const [cv, st] of vus) drawVuW(cv, lastGr, st);
        for (const [k, w] of extras){
          if (k === "ba"){ w.querySelector(".bl").classList.toggle("on", msg.on && lastGr > -0.3); w.querySelector(".ab").classList.toggle("on", msg.on && lastGr <= -0.3); }
          if (k === "deq") drawDeq(w, null, lastGr);
          if (k === "rfader") w.querySelector("i").style.top = (50 - clampN(lastGr, -15, 15) / 15 * 46) + "%";
          if (k === "rmeters"){ const pc = (db)=> clampN((db + 60) / 60 * 100, 0, 100) + "%"; w.querySelector(".mi").style.height = pc(msg.inp); w.querySelector(".mo").style.height = pc(msg.out); }
        }
      }
    };
    let deqN = d;
    function drawDeq(cv, n, gr){
      if (n) deqN = n;
      const W = WM.prepCanvas(cv, 120), g = W.g;
      g.fillStyle = "#0c0c0c"; g.fillRect(0, 0, W.W, W.H);
      g.strokeStyle = "#2c2c2c"; g.lineWidth = 1;
      for (let i = 1; i < 10; i++){ const x = Math.round(i / 10 * W.W) + 0.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, W.H); g.stroke(); }
      for (let i = 1; i < 6; i++){ const y = Math.round(i / 6 * W.H) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(W.W, y); g.stroke(); }
      const fx = (k)=> 20 * Math.pow(1000, k / W.W), fy = (db)=> W.H / 2 - db / 18 * (W.H / 2 - 4);
      const two = deqN["1-f"] !== undefined, band = (k, gain)=> two
        ? WM.mkBQ(["peak", +deqN[k + "-f"] || (k === "1" ? 200 : 3000), +deqN[k + "-q"] || 1, gain]) : WM.mkBQ(["peak", +deqN.f || 1000, +deqN.q || 2, gain]);
      const draw = (gain, col, dash)=>{
        const b = two ? ["1", "2"].map((k, i)=>band(k, Array.isArray(gain) ? gain[i] || 0 : +deqN[k + "-g"] || 0)) : [band("", gain)];
        g.strokeStyle = col; g.setLineDash(dash || []); g.lineWidth = 1.6; g.beginPath();
        for (let x = 0; x <= W.W; x += 2){ const y = fy(WM.respDb(b, fx(x))); x ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke(); g.setLineDash([]);
      };
      draw(two ? null : +deqN.g || 0, "#6a6a6a", [3, 3]);
      draw(two ? (lastB || [0, 0]) : gr || 0, "#f0a030");
    }
    requestAnimationFrame(()=>api.redraw(d));
    return api;
  }

  return {build, hk, sw, push, btns, leds, drawVuW, FACES};
})();
