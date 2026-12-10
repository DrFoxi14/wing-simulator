/* wing-pages.js — paginile canalului desenate ca in WING Edit / ecranul WING.

   Ce e aici (dupa capturile din WING Edit si de pe consola):
   - controalele WING: comutatorul OFF/ON patrat, campurile de antet (MODEL,
     KEY SOURCE, XOVER MODE, KEY FILTER), inelele MIX / GAIN, butoanele
     conturate (FREEZE, KEY SOLO, BAND SOLO), randul de parametri de jos
     (eticheta, valoarea colorata, linia cu cursor — ca encoderele consolei);
   - GATE / DYNAMICS: modelele WING (GATE, DUCK, COMP, EXP) cu graficul de
     transfer si ENVELOPE, celelalte cu fata aparatului (wing-faces.js);
   - EQ: graficul negru cu benzile L 1 2 3 4 H, coloana de benzi, BAND SOLO,
     FFT-ul semnalului, claviatura de sub grafic;
   - FILTER SETUP: LC / HC pe grafic, LOCUT / HICUT / TOOL FILTER.
   Formulele (raspuns, transfer) sunt cele din worklet.js, prin WM. */

const SC_FLT_LAB = {LP12:"LOWPASS", HP12:"HIGHPASS", BP:"BANDPASS"}; // KEY FILTER, ca in WING Edit
const WP = (()=>{
  const {L, G, E, B, I, fmt, modelOf, slotModels, unknownModel, MODELS, FLT, EQB, TOOL_NAMES, TOOL_PARAMS, toU, fromU, prepCanvas, mkBQ, respDb} = WM;
  const el = (tag, cls, txt)=>{ const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  const clampN = (v, a, b)=> Math.min(Math.max(v, a), b);

  /* ---------- valori in stil WING ---------- */
  function wingHz(f){
    f = +f;
    if (f < 1000) return f.toFixed(1) + " Hz";
    const c = Math.round(f / 10), k = Math.floor(c / 100), r = c % 100;
    return k + "k" + String(r).padStart(2, "0") + " Hz";
  }
  function vtxt(p, v){
    if (p.disp) return p.disp(v);
    if (p.t === "bool") return v ? "ON" : "OFF";
    if (p.t === "enum"){
      const s = fmt(p, v);
      if (p.key === "ratio" && /^[0-9.]+$/.test(s)) return s; // 1176: butoanele 4 / 8 / 12 / 20
      return s;
    }
    v = +v;
    switch (p.unit){
      case "Hz": return wingHz(v);
      case "ms": return v >= 1000 ? (v / 1000).toFixed(2) + " s" : (v < 10 ? v.toFixed(1) : Math.round(v)) + " ms";
      case "dB": case "dBu": return (v > 0 && p.a < 0 ? "+" : "") + v.toFixed(1) + " " + p.unit;
      case "%": return Math.round(v) + " %";
      case "s": return v.toFixed(v < 1 ? 2 : 1) + " s";
      case "V": return v.toFixed(v < 0.1 ? 3 : 2) + " V";
    }
    return fmt(p, v);
  }
  /* culoarea valorii, ca pe encoderele WING: nivel alb, timp verde, frecventa albastru, ratio/knee portocaliu */
  function pcolor(p){
    if (p.key === "tilt") return "#38d5ff";
    if (p.unit === "Hz") return "#58a6ff";
    if (p.unit === "ms" || p.unit === "s" || /^(att|rel|hld|lrel|time|spd)$/.test(p.key)) return "#4cd964";
    if (p.t === "enum" || p.t === "bool" || /ratio|knee|q$/.test(p.key)) return "#f5a623";
    return "#e8e8e8";
  }
  const isBip = (p)=> p.t !== "enum" && p.t !== "bool" && p.a < 0 && p.b > 0;
  const uOf = (p, v)=>{
    if (p.t === "enum"){ const i = p.opts.findIndex(o=>String(o) === String(v)); return p.opts.length > 1 ? Math.max(i, 0) / (p.opts.length - 1) : 0; }
    if (p.t === "bool") return v ? 1 : 0;
    return clampN(toU(p, v), 0, 1);
  };
  const vOf = (p, u)=>{
    u = clampN(u, 0, 1);
    if (p.t === "enum") return p.opts[Math.round(u * (p.opts.length - 1))];
    if (p.t === "bool") return u >= 0.5;
    return fromU(p, u);
  };
  const steps = (p)=> p.t === "enum" ? p.opts.length : p.t === "bool" ? 2 : (p.n || 101);
  /* TOUCH AND HOLD EDIT (OPERATION, ca in WING Edit): un buton sau un fader se misca doar dupa ce
     il tii apasat HOLD_MS fara sa-l misti; o atingere scapata pe ecran nu schimba nimic */
  const HOLD_MS = 400, holdOn = ()=> typeof OPS !== "undefined" && !!OPS.touchhold;
  const holdArm = (d, node, live)=>{ if (!holdOn()) return false; d.armed = false;
    d.tm = setTimeout(()=>{ if (live() === d){ d.armed = true; node.classList.add("armed"); } }, HOLD_MS); return true; };

  /* trage / rotita / sageti / dublu-clic, comun pentru butoane si cursoare */
  function bindValue(node, p, get, set, o){
    o = o || {};
    let drag = null;
    node.addEventListener("pointerdown", (e)=>{
      if (e.button !== 0) return;
      e.preventDefault(); node.focus && node.focus();
      try{ node.setPointerCapture(e.pointerId); }catch(_){}
      const r = node.getBoundingClientRect();
      drag = {x:e.clientX, y:e.clientY, u:uOf(p, get()), w:r.width, moved:false};
      holdArm(drag, node, ()=>drag);
      node.classList.add("drag"); o.onDrag && o.onDrag(true);
    });
    node.addEventListener("pointermove", (e)=>{
      if (!drag) return;
      if (drag.armed === false){ // TOUCH AND HOLD: miscat inainte de timp = nu e o editare
        if (Math.abs(e.clientX - drag.x) + Math.abs(drag.y - e.clientY) > 6){ clearTimeout(drag.tm); drag = null; node.classList.remove("drag"); o.onDrag && o.onDrag(false); }
        return;
      }
      const dx = e.clientX - drag.x, dy = drag.y - e.clientY;
      if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
      const span = (o.axis === "x" ? Math.max(drag.w, 120) : 180) / (typeof consMouse === "function" ? consMouse() : 1); // MOUSE SPEED (ce_globals)
      const d = (o.axis === "x" ? dx : dy) / (e.shiftKey ? span * 5 : span);
      const nv = vOf(p, drag.u + d);
      if (String(nv) !== String(get())) set(nv);
    });
    const end = ()=>{
      if (!drag) return;
      clearTimeout(drag.tm); node.classList.remove("armed");
      const click = !drag.moved; drag = null; node.classList.remove("drag"); o.onDrag && o.onDrag(false);
      if (click && (p.t === "bool")) set(!get());
    };
    node.addEventListener("pointerup", end); node.addEventListener("pointercancel", end);
    const step = (dir, fine)=>{
      const n = steps(p), du = 1 / Math.max(n - 1, 1) * (fine || n <= 60 ? 1 : Math.round((n - 1) / 60));
      const nv = vOf(p, uOf(p, get()) + dir * du);
      if (String(nv) !== String(get())) set(nv);
    };
    node.addEventListener("wheel", (e)=>{ if (typeof weWheelOn === "function" && !weWheelOn()) return; e.preventDefault(); step(e.deltaY < 0 ? 1 : -1, e.shiftKey); }, {passive:false});
    node.addEventListener("keydown", (e)=>{
      if (e.key === "ArrowUp" || e.key === "ArrowRight"){ e.preventDefault(); step(1, e.shiftKey); }
      if (e.key === "ArrowDown" || e.key === "ArrowLeft"){ e.preventDefault(); step(-1, e.shiftKey); }
    });
    node.addEventListener("dblclick", ()=>{ if (p.def !== undefined) set(WM.snap(p, p.def)); }); // implicit, pe grila WING
  }

  /* bula cu valoarea, cand tragi sau stai cu mouse-ul pe un buton */
  let bub = null;
  function bubble(node, text){
    if (!bub){ bub = el("div", "kbub"); document.body.appendChild(bub); }
    if (!node){ bub.style.display = "none"; return; }
    bub.textContent = text; bub.style.display = "block";
    const r = node.getBoundingClientRect();
    bub.style.left = (r.left + r.width / 2) + "px"; bub.style.top = (r.top - 6) + "px";
  }

  /* ---------- controalele din antet ---------- */
  function wtog(on, onChange){
    const b = el("button", "wtog"); b.innerHTML = "<i></i><span></span>";
    const show = (v)=>{ b.classList.toggle("on", v); b.querySelector("span").textContent = v ? "ON" : "OFF"; };
    let v = !!on; show(v);
    b.addEventListener("click", ()=>{ v = !v; show(v); onChange(v); });
    b.setOn = (nv)=>{ v = !!nv; show(v); };
    return b;
  }
  /* camp de antet: eticheta mica sus, valoarea mare jos; dropdown sau sageata ">" */
  function hfield(label, value, o){
    o = o || {};
    const d = el("div", "whf" + (o.options ? " dd" : "") + (o.onArrow ? " arr" : "") + (o.cls ? " " + o.cls : ""));
    const sm = el("small", "", label); if (o.color) sm.style.color = o.color;
    const b = el("b", "", value);
    d.append(sm, b);
    if (o.options){
      const sel = el("select");
      for (const op of o.options){
        if (op.group){ const g = el("optgroup"); g.label = op.group; for (const x of op.items) g.appendChild(mkOpt(x)); sel.appendChild(g); }
        else sel.appendChild(mkOpt(op));
      }
      if (o.value !== undefined) sel.value = o.value;
      sel.addEventListener("change", ()=>{ o.onSelect && o.onSelect(sel.value); });
      d.appendChild(sel); d.appendChild(el("em", "ddarr"));
      d.sel = sel;
    }
    if (o.onArrow){ const n = el("button", "next", "›"); d.appendChild(n); d.addEventListener("click", (e)=>{ if (e.target.tagName !== "SELECT") o.onArrow(); }); }
    d.setText = (t)=>{ b.textContent = t; };
    return d;
  }
  function mkOpt(x){ const o = el("option", "", x[1]); o.value = x[0]; if (x[2]) o.disabled = true; return o; }
  /* inelul MIX / GAIN din antet */
  function hring(p, value, onChange, o){
    o = o || {};
    const d = el("div", "whr"); d.tabIndex = 0;
    d.innerHTML = '<svg viewBox="0 0 30 30"><path class="t"/><path class="a"/></svg><div><small></small><b></b></div>';
    d.querySelector("small").textContent = o.label || p.label;
    const A0 = -0.75 * Math.PI, A1 = 0.75 * Math.PI;
    d.querySelector(".t").setAttribute("d", WM.arcPath(15, 15, 11, A0, A1));
    let v = value;
    const show = ()=>{
      const u = uOf(p, v), a = A0 + (A1 - A0) * u, z = isBip(p) ? A0 + (A1 - A0) * uOf(p, 0) : A0;
      d.querySelector(".a").setAttribute("d", Math.abs(a - z) < 0.02 ? "" : WM.arcPath(15, 15, 11, Math.min(a, z), Math.max(a, z)));
      d.querySelector("b").textContent = vtxt(p, v);
    };
    const set = (nv)=>{ v = nv; show(); onChange(nv); };
    bindValue(d, p, ()=>v, set);
    d.setValue = (nv)=>{ v = nv; show(); };
    show(); return d;
  }
  function obtn(text, on, onChange){
    const b = el("button", "wob" + (on ? " on" : ""), text);
    b.addEventListener("click", ()=>{ const v = !b.classList.contains("on"); b.classList.toggle("on", v); onChange(v); });
    b.setOn = (v)=> b.classList.toggle("on", !!v);
    return b;
  }
  /* grup de butoane (DETECTOR PEAK | RMS ...), cel ales portocaliu */
  function wseg(title, opts, value, onChange, labels){
    const d = el("div", "wsg"); d.appendChild(el("div", "wsgt", title));
    const row = el("div", "wsgb");
    opts.forEach((o, i)=>{
      const b = el("button", String(o) === String(value) ? "on" : "", labels ? labels[i] : String(o));
      b.addEventListener("click", ()=>{ row.querySelectorAll("button").forEach(x=>x.classList.toggle("on", x === b)); onChange(o); });
      row.appendChild(b);
    });
    d.appendChild(row);
    d.setValue = (v)=> row.querySelectorAll("button").forEach((x, i)=>x.classList.toggle("on", String(opts[i]) === String(v)));
    return d;
  }
  /* un parametru pe randul de jos: ETICHETA  valoare  + linia cu cursor */
  function wpar(p, value, onChange, o){
    o = o || {};
    const d = el("div", "wpar"); d.tabIndex = 0; d.dataset.key = p.key;
    d.style.setProperty("--pc", o.color || pcolor(p));
    d.innerHTML = '<div class="t"><span></span><b></b></div><div class="ln"><s></s><i></i></div>';
    d.querySelector("span").textContent = o.label || p.label;
    let v = value;
    const show = ()=>{
      d.querySelector("b").textContent = vtxt(p, v);
      const u = uOf(p, v);
      d.querySelector("i").style.left = (u * 100) + "%";
      const s = d.querySelector("s");
      if (isBip(p)){ const z = uOf(p, 0); s.style.left = Math.min(u, z) * 100 + "%"; s.style.width = Math.abs(u - z) * 100 + "%"; }
      else s.style.width = "0";
    };
    const set = (nv)=>{ v = nv; show(); onChange(nv); };
    bindValue(d, p, ()=>v, set, {axis:"x"});
    d.setValue = (nv)=>{ v = nv; show(); };
    d.change = set; // ca un gest al utilizatorului: arata si aplica
    show(); return d;
  }

  /* ---------- graficul de transfer, ca pe WING (dB intrare -> dB iesire) ---------- */
  function drawXfer(cv, slot, mdl, n, inDb, on, gr){
    const {g, W, H} = prepCanvas(cv, 260);
    const lo = slot === "gate" ? -80 : -60, pl = 26, pr = 30, pt = 8, pb = 8;
    const pw = W - pl - pr, ph = H - pt - pb;
    const X = (d)=> pl + (d - lo) / -lo * pw, Y = (d)=> pt + (1 - (d - lo) / -lo) * ph;
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#333";
    for (let d = lo; d <= 0; d += 10) for (let e = lo; e <= 0; e += 2.5){ g.fillRect(X(e), Y(d), 1, 1); g.fillRect(X(d), Y(e), 1, 1); }
    g.fillStyle = "#8a8a8a"; g.font = "10px " + FONT; g.textAlign = "left";
    for (let d = 0; d >= lo; d -= 10) g.fillText(String(d), 3, Y(d) + 3);
    g.fillStyle = "#4a4a4a"; for (let d = 0; d >= lo; d -= 10) g.fillRect(W - pr + 6, Y(d), 6, 1);
    // metrul de intrare, pe stanga (ca pe WING)
    g.fillStyle = "#1c1c1c"; g.fillRect(pl - 6, pt, 3, ph);
    if (inDb > lo){ g.fillStyle = inDb > -6 ? "#e5484d" : inDb > -18 ? "#f5c518" : "#4cd964"; const y = Y(Math.min(inDb, 0)); g.fillRect(pl - 6, y, 3, pt + ph - y); }
    const m = prepModel(mdl, n || {});
    const thrP = (modelOf(slot, mdl) || {params:[]}).params.find(x=>x.key === "thr" && (x.unit === "dB"));
    if (thrP){ g.strokeStyle = "#5a5a5a"; g.lineWidth = 1; g.beginPath(); g.moveTo(pl, Y(+n.thr) + 0.5); g.lineTo(W - pr, Y(+n.thr) + 0.5); g.stroke(); }
    g.save(); g.beginPath(); g.rect(pl, pt, pw, ph); g.clip();
    g.strokeStyle = "#2c2c2c"; g.lineWidth = 1; g.beginPath(); g.moveTo(pl, pt + ph); g.lineTo(pl + pw, pt); g.stroke(); // 1:1
    g.strokeStyle = on === false ? "#4a4a4a" : "#d8d8d8"; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= pw; i++){
      const Lx = lo + i / pw * -lo, o = WM.transferOut(mdl, n, Lx, m);
      const y = Y(clampN(o, lo - 20, 6));
      i ? g.lineTo(pl + i, y) : g.moveTo(pl, y);
    }
    g.stroke(); g.restore();
    if (inDb > lo && on !== false){
      const o = WM.transferOut(mdl, n, inDb, m);
      g.fillStyle = "#fff"; g.beginPath(); g.arc(X(Math.min(inDb, 0)), Y(clampN(o, lo, 0)), 4, 0, 7); g.fill();
    }
    // reducerea de castig, bara din dreapta
    if (gr && on !== false){ const h = Math.min(Math.abs(gr) / 30, 1) * ph; g.fillStyle = gr < 0 ? "#f5a623" : "#4cd964"; g.fillRect(W - pr + 14, pt, 5, h); }
    let hy = null;
    if (thrP){ // manerul pragului, cu ≡ (il tragi sus / jos)
      hy = Y(+n.thr); const hx = W - pr + 2;
      g.fillStyle = "#f2f2f2"; g.beginPath(); g.arc(hx, hy, 10, 0, 7); g.fill();
      g.fillStyle = "#111"; for (const k of [-3, 0, 3]) g.fillRect(hx - 5, hy + k - 0.5, 10, 1.6);
    }
    return {Y, lo, pt, ph, hy, hx:W - pr + 2, thrP};
  }
  /* ENVELOPE: attack / hold / release, cu manere */
  function drawEnv(cv, n, slot, on){
    const {g, W, H} = prepCanvas(cv, 150);
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#262626"; for (let x = 12; x < W; x += 24) for (let y = 12; y < H; y += 24) g.fillRect(x, y, 1, 1);
    const top = 16, bot = H - 6, x0 = Math.max(10, W * 0.06);
    const att = +n.att || 0, hld = +n.hld || 0, rel = +n.rel || 100;
    const wa = 8 + Math.sqrt(clampN(att / 120, 0, 1)) * W * 0.26;
    const wh = 2 + Math.sqrt(clampN(hld / 200, 0, 1)) * W * 0.18;
    const wr = 18 + clampN(Math.log(Math.max(rel, 4) / 4) / Math.log(1000), 0, 1) * (W - x0 - wa - wh - 30);
    const P1 = [x0 + wa, top], P2 = [P1[0] + wh, top];
    const rel1 = (t)=> [P2[0] + t * wr, top + (bot - top) * (1 - Math.exp(-4.2 * t)) / (1 - Math.exp(-4.2))];
    const path = ()=>{ g.beginPath(); g.moveTo(x0, bot); g.lineTo(P1[0], P1[1]); g.lineTo(P2[0], P2[1]);
      for (let i = 1; i <= 40; i++){ const q = rel1(i / 40); g.lineTo(q[0], q[1]); } };
    path(); g.lineTo(x0, bot); g.closePath();
    g.fillStyle = slot === "gate" ? (on === false ? "rgba(60,120,60,.3)" : "rgba(60,190,70,.55)") : (on === false ? "rgba(70,110,170,.2)" : "rgba(70,130,220,.35)");
    g.fill();
    path(); g.strokeStyle = on === false ? "#666" : "#d8d8d8"; g.lineWidth = 2; g.stroke();
    g.strokeStyle = "#5a5a5a"; g.lineWidth = 1; g.setLineDash([3, 3]);
    for (const x of [P1[0], P2[0]]){ g.beginPath(); g.moveTo(Math.round(x) + 0.5, top); g.lineTo(Math.round(x) + 0.5, bot); g.stroke(); }
    g.setLineDash([]);
    g.fillStyle = "#8a8a8a"; g.font = "10px " + FONT; g.textAlign = "center";
    g.fillText("ATT", (x0 + P1[0]) / 2, bot - 4); if (wh > 14) g.fillText("HOLD", (P1[0] + P2[0]) / 2, top + 14); g.fillText("REL", P2[0] + wr * 0.45, bot - 4);
    g.textAlign = "left";
    const hA = P1, hH = P2, hR = rel1(0.35);
    g.strokeStyle = "#fff"; g.lineWidth = 2;
    for (const h of [hA, hH, hR]){ g.fillStyle = "#000"; g.beginPath(); g.arc(h[0], h[1], 7, 0, 7); g.fill(); g.stroke(); }
    return {hA, hH, hR, W};
  }

  const FONT = '"Roboto Condensed","Arial Narrow","Helvetica Neue",Arial,sans-serif';
  const NATIVE = {GATE:1, DUCK:1, COMP:1, EXP:1};
  // DEQ PAGE / COMP PAGE ($page): ca în WING Edit, EQ-ul dinamic dublu și compresorul pe trei benzi arată o bandă pe pagină
  const BAND_PGS = {DEQ2:["DEQ PAGE", ["1", "2"]], "3CMP":["COMP PAGE", ["1", "2", "3"]]}, BAND_PG = {};

  /* ---------- pagina GATE / DYNAMICS ---------- */
  /* ctx: {slot, data(), setParam, setModel, setOn, sc(), setSc, xo(), setXo, keySolo(v?), xoSolo(v?)} */
  function renderSlot(box, ctx){
    const d = ctx.data(), slot = ctx.slot, m = modelOf(slot, d.mdl) || (d.mdl && d.mdl !== "NONE" ? unknownModel(d.mdl) : MODELS[slot][0]);
    box.innerHTML = "";
    const pg = el("div", "wpg"); box.appendChild(pg);
    const ctrls = {}; // cheie -> [controale] (fata + randul de jos), ca sa ramana sincronizate
    const reg = (k, c)=>{ (ctrls[k] = ctrls[k] || []).push(c); return c; };
    const setP = (k, v, from)=>{
      if (k === "on"){ ctx.setOn(!!v); tog.setOn(!!v); pg.classList.toggle("off", !v); api.redraw(); return; } // ON / POWER de pe fata aparatului
      ctx.setParam(k, v); for (const c of ctrls[k] || []) if (c !== from && c.setValue) c.setValue(v); api.redraw(); };

    // antetul: [OFF] MODEL | MIX | GAIN ...  KEY SOURCE | BAND SOLO (banda din XOVER) | XOVER MODE | KEY SOLO | KEY FILTER
    const hdr = el("div", "whdr");
    const tog = wtog(!!d.on, (v)=>{ ctx.setOn(v); pg.classList.toggle("off", !v); api.redraw(); });
    // firmware 3.1: lista slotului, apoi modelele celuilalt slot (orice dinamica merge in ambele)
    const models = slotModels(slot).filter(x=>!ctx.models || ctx.models.includes(x.id)).map(x=>[x.id, x.name]);
    if (m.unknown) models.unshift([m.id, m.name]);
    const mf = hfield(slot === "gate" ? "GATE MODEL" : "DYNAMICS MODEL", m.name.toUpperCase(),
      {options:models, value:m.id, onSelect:(id)=>ctx.setModel(id), cls:"model"});
    hdr.append(tog, mf);
    const pMix = m.params.find(p=>p.key === "mix"), pGain = m.params.find(p=>p.key === "gain");
    if (pMix) hdr.appendChild(reg("mix", hring(pMix, d.mix ?? pMix.def, (v)=>setP("mix", v, null))));
    if (pGain) hdr.appendChild(reg("gain", hring(pGain, d.gain ?? pGain.def, (v)=>setP("gain", v, null))));
    hdr.appendChild(el("span", "sp"));
    const sc = ctx.sc() || {}, xo = ctx.xo ? (ctx.xo() || {}) : null;
    // KEY SOURCE: SELF sau alt canal / bus (sidechain extern), ca pe WING
    const kOpts = ctx.keySrcs ? ctx.keySrcs() : [["SELF", "SELF"]], kSrc = String(sc.src || "SELF").toUpperCase().replace("SHELF", "SELF");
    if (!kOpts.some(o=>o[0] === kSrc)) kOpts.push([kSrc, kSrc]);
    const ksrc = hfield("KEY SOURCE", kSrc, {options:kOpts, value:kSrc, cls:"ksrc" + (kSrc !== "SELF" ? " ext" : ""),
      onSelect:(v)=>{ ctx.setSc("src", v); ksrc.setText(v); ksrc.classList.toggle("ext", v !== "SELF"); if (open === "key"){ open = ""; openSub("key"); } api.redraw(); }});
    ksrc.title = "KEY SOURCE (SC SOURCE): cheia gate-ului / compresorului, semnalul propriu (SELF) sau alt canal; priza (SC TAP) e sub KEY FILTER.";
    const sub = el("div", "whsub"); // randul care se deschide sub antet (KEY FILTER / XOVER)
    let open = "";
    const openSub = (what)=>{
      open = open === what ? "" : what; sub.innerHTML = ""; sub.classList.toggle("on", !!open);
      if (open === "key"){
        const s = ctx.sc() || {};
        sub.appendChild(el("div", "whst", (slot === "gate" ? "GATE SIDE CHAIN" : "DYN SIDE CHAIN") + " · KEY FILTER")); // gatesc / dynsc, ca in WING Edit
        sub.appendChild(wpar(Object.assign(E("type", "FILTER TYPE", ["OFF", "LP12", "HP12", "BP"], "OFF"), {vlab:SC_FLT_LAB}), String(s.type || "OFF").toUpperCase(), (v)=>{ ctx.setSc("type", v); kf.setText(fltName(v)); }));
        sub.appendChild(wpar(G("f", "FREQ", 20, 20000, slot === "gate" ? 961 : 901, "Hz", 1000), +(s.f ?? 1000), (v)=>ctx.setSc("f", v)));
        sub.appendChild(wpar(G("q", "Q", 0.442, 10, 181, "", 2), +(s.q ?? 2), (v)=>ctx.setSc("q", v)));
        if (ctx.keyTaps){
          const taps = ctx.keyTaps, t0 = String(s.tap || taps[0]).toUpperCase();
          const tp = wpar(Object.assign(E("tap", "KEY TAP", taps, taps[0]), {vlab:taps.includes("BUS") ? TAP_VLAB_RT : TAP_VLAB}), taps.includes(t0) ? t0 : taps[0], (v)=>ctx.setSc("tap", v));
          if (String(s.src || "SELF").toUpperCase().replace("SHELF", "SELF") === "SELF"){ tp.classList.add("ns"); tp.title = "Priza contează doar când KEY SOURCE e alt canal."; }
          sub.appendChild(tp);
        }
      }
      if (open === "xo"){
        const s = ctx.xo() || {};
        sub.appendChild(el("div", "whst", "DYN XOVER")); // dynxo, ca in WING Edit
        sub.appendChild(wpar(E("type", "MODE", ["OFF", "LO6", "LO12", "HI6", "HI12", "PC"], "OFF"), s.type || "OFF", (v)=>{ ctx.setXo("type", v); xf.setText(v === "OFF" ? "FLAT" : v); }));
        sub.appendChild(wpar(G("f", "FREQ", 20, 20000, 901, "Hz", 1000), +(s.f ?? 1000), (v)=>ctx.setXo("f", v)));
        sub.appendChild(wpar(L("depth", "DEPTH", 0, 20, 41, "dB", 6), +(s.depth ?? 6), (v)=>ctx.setXo("depth", v)));
      }
    };
    const fltName = (t)=> !t || String(t).toUpperCase() === "OFF" ? "FLAT" : SC_FLT_LAB[String(t).toUpperCase()] || String(t).toUpperCase();
    let xf = null, xsb = null;
    hdr.appendChild(ksrc);
    if (xo){
      hdr.appendChild(xsb = obtn("BAND SOLO", ctx.xoSolo(), (v)=>{ ctx.xoSolo(v); api.syncSolo(); })); xsb.title = "BAND SOLO: asculți doar banda aleasă în XOVER (XO SOLO)";
      xf = hfield("XOVER MODE", xo.type && xo.type !== "OFF" ? xo.type : "FLAT", {color:"#58a6ff", onArrow:()=>openSub("xo")});
      hdr.appendChild(xf);
    }
    const ksb = obtn("KEY SOLO", ctx.keySolo(), (v)=>{ ctx.keySolo(v); api.syncSolo(); });
    hdr.appendChild(ksb);
    const kf = hfield("KEY FILTER", fltName(sc.type), {color:"#4cd964", onArrow:()=>openSub("key")});
    hdr.appendChild(kf);
    pg.append(hdr, sub);

    // corpul: grafic + ENVELOPE (modelele WING) sau fata aparatului
    const body = el("div", "wbody");
    let xcv = null, ecv = null, xg = null, eg = null, face = null;
    if (NATIVE[m.id]){
      body.classList.add("native");
      const left = el("div", "wxf"); xcv = el("canvas"); left.appendChild(xcv);
      const right = el("div", "wenv");
      right.appendChild(el("div", "wenvh", "ENVELOPE"));
      ecv = el("canvas"); right.appendChild(ecv);
      const btns = el("div", "wenvb");
      const par = (k)=> m.params.find(p=>p.key === k);
      if (par("det")) btns.appendChild(reg("det", wseg("DETECTOR", ["PEAK", "RMS"], d.det ?? "RMS", (v)=>setP("det", v))));
      if (par("env")) btns.appendChild(reg("env", wseg("ENVELOPE", ["LIN", "LOG"], d.env ?? "LOG", (v)=>setP("env", v))));
      if (par("auto")) btns.appendChild(reg("auto", wseg("AUTO ENV", [false, true], !!d.auto, (v)=>setP("auto", v), ["OFF", "ON"])));
      if (m.id === "GATE") btns.appendChild(reg("ratio", wseg("RATIO", ["1:1.5", "1:2", "1:3", "1:4", "gate"], d.ratio ?? "1:3", (v)=>setP("ratio", v), ["1:1.5", "1:2", "1:3", "1:4", "GATE"])));
      right.appendChild(btns);
      body.append(left, right);
      // pragul: manerul din dreapta graficului
      let tdrag = null;
      xcv.addEventListener("pointerdown", (e)=>{
        if (!xg || !xg.thrP || xg.hy == null) return;
        const r = xcv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        if (Math.hypot(x - xg.hx, y - xg.hy) > 16 && Math.abs(y - xg.hy) > 6) return;
        e.preventDefault(); try{ xcv.setPointerCapture(e.pointerId); }catch(_){} tdrag = true;
      });
      xcv.addEventListener("pointermove", (e)=>{
        if (!tdrag || !xg) return;
        const r = xcv.getBoundingClientRect(), y = e.clientY - r.top;
        const db = xg.lo * (1 - (1 - (y - xg.pt) / xg.ph)) ; // y -> dB
        const tp = xg.thrP, v = fromU(tp, toU(tp, clampN(xg.lo + (1 - (y - xg.pt) / xg.ph) * -xg.lo, tp.a, tp.b)));
        if (v !== +ctx.data().thr) setP("thr", v);
        void db;
      });
      const tend = ()=>{ tdrag = null; };
      xcv.addEventListener("pointerup", tend); xcv.addEventListener("pointercancel", tend);
      // ENVELOPE: manerele attack / hold / release se trag stanga-dreapta
      let edrag = null;
      ecv.addEventListener("pointerdown", (e)=>{
        if (!eg) return;
        const r = ecv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        const near = [["att", eg.hA, 1], ["hld", eg.hH, 1], ["rel", eg.hR, 1]].find(h=>Math.hypot(x - h[1][0], y - h[1][1]) < 14);
        if (!near) return;
        const p = m.params.find(q=>q.key === near[0]); if (!p) return;
        e.preventDefault(); try{ ecv.setPointerCapture(e.pointerId); }catch(_){}
        edrag = {p, dir:near[2], x:e.clientX, u:uOf(p, ctx.data()[p.key] ?? p.def)};
      });
      ecv.addEventListener("pointermove", (e)=>{
        if (!edrag) return;
        const v = vOf(edrag.p, edrag.u + edrag.dir * (e.clientX - edrag.x) / 220);
        if (v !== +ctx.data()[edrag.p.key]) setP(edrag.p.key, v);
      });
      const eend = ()=>{ edrag = null; };
      ecv.addEventListener("pointerup", eend); ecv.addEventListener("pointercancel", eend);
    } else if (m.unknown){
      // model din scena pe care simulatorul nu-l are: trece neprocesat, iar parametrii raman in .snap neschimbati
      body.appendChild(el("p", "note warn", "Modelul " + m.id + " e în scenă, dar simulatorul nu-l are încă (poate e nou în firmware). "
        + "Aici e ocolit: semnalul trece neprocesat. La SAVE rămâne exact cum era în scenă. Alege alt model din listă ca să-l auzi."));
    } else {
      face = WF.build(slot, m, d, (k, v, from)=>setP(k, v, from), reg);
      body.appendChild(face.el);
    }
    pg.appendChild(body);

    // randul de jos: toti parametrii modelului (ca encoderele consolei)
    const prow = el("div", "wparams");
    const rowKeys = NATIVE[m.id]
      ? {GATE:["thr", "range", "att", "hld", "rel", "acc"], DUCK:["thr", "range", "att", "hld", "rel"],
         COMP:["thr", "ratio", "knee", "att", "hld", "rel"], EXP:["thr", "ratio", "knee", "att", "hld", "rel"]}[m.id]
      : m.params.filter(p=>p.key !== "mix" && p.key !== "gain").map(p=>p.key);
    const BPG = BAND_PGS[m.id];
    const fillRow = ()=>{
      prow.innerHTML = "";
      const bp = BPG ? String(BAND_PG[m.id] || "1") : null, n = ctx.data();
      if (BPG){ const s = wseg(BPG[0], BPG[1], bp, (v)=>{ BAND_PG[m.id] = String(v); fillRow(); }); s.classList.add("bandpg"); prow.appendChild(s); }
      for (const k of rowKeys){
        const p = m.params.find(q=>q.key === k); if (!p) continue;
        const bm = BPG && /^(\d)-/.exec(k); if (bm && bm[1] !== bp) continue;
        const c = reg(k, wpar(p, n[k] ?? p.def, (v)=>setP(k, v, c), bm ? {label:p.label.replace(/ \d$/, "")} : undefined));
        prow.appendChild(c);
      }
      prow.classList.toggle("many", prow.children.length > 7);
    };
    fillRow();
    pg.appendChild(prow);
    pg.classList.toggle("off", !d.on);

    let lastIn = -120, lastGr = 0;
    const api = {
      model:m.id,
      redraw(){
        const n = ctx.data();
        if (xcv) xg = drawXfer(xcv, slot, m.id, n, lastIn, n.on, lastGr);
        if (ecv) eg = drawEnv(ecv, n, slot, n.on);
        if (face){ face.redraw(n); face.fit(); }
      },
      meter(msg){
        if (!msg) return;
        lastIn = msg.inp; lastGr = msg.on ? msg.gr : 0;
        if (xcv) xg = drawXfer(xcv, slot, m.id, ctx.data(), lastIn, ctx.data().on, lastGr);
        if (face) face.meter(msg);
      },
      setOn(v){ tog.setOn(v); pg.classList.toggle("off", !v); api.redraw(); },
      syncSolo(){ ksb.setOn(ctx.keySolo()); if (xsb) xsb.setOn(ctx.xoSolo()); }
    };
    requestAnimationFrame(()=>api.redraw());
    return api;
  }

  /* ---------- EQ (graficul WING) ---------- */
  const KEYS_LO = 15, KEYS_HI = 136; // claviatura de sub grafic: notele MIDI intre ~20 Hz si ~20 kHz
  const FLABELS = [[20, "20"], [40, "40"], [60, "60"], [100, "100"], [200, "200"], [300, "300"], [400, "400"], [600, "600"],
    [1000, "1K"], [2000, "2K"], [3000, "3K"], [4000, "4K"], [6000, "6K"], [10000, "10K"], [20000, "20K"]];
  function gridAndKeys(g, W, top, gh, H, mini){
    const fx = (f)=> Math.log10(f / 20) / 3 * W;
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    g.lineWidth = 1;
    for (let dec = 10; dec <= 10000; dec *= 10) for (let k = 1; k <= 9; k++){
      const f = dec * k; if (f < 20 || f > 20000) continue;
      g.strokeStyle = (k === 1 || k === 2 && dec === 10) ? "#3a3a3a" : "#222";
      g.beginPath(); g.moveTo(Math.round(fx(f)) + 0.5, top); g.lineTo(Math.round(fx(f)) + 0.5, gh); g.stroke();
    }
    if (mini) return fx;
    // claviatura
    const kb0 = gh + 1, kb1 = gh + 11;
    g.fillStyle = "#1a1a1a"; g.fillRect(0, kb0, W, kb1 - kb0);
    for (let n = KEYS_LO; n <= KEYS_HI; n++){
      const f = 440 * Math.pow(2, (n - 69) / 12), x0 = fx(f / Math.pow(2, 1 / 24)), x1 = fx(f * Math.pow(2, 1 / 24));
      const black = [1, 3, 6, 8, 10].includes(n % 12);
      g.fillStyle = black ? "#3a3a3a" : "#9a9a9a";
      if (black) g.fillRect(x0, kb0, Math.max(x1 - x0 - 0.5, 0.5), (kb1 - kb0) * 0.6);
      else g.fillRect(x0, kb0, Math.max(x1 - x0 - 0.6, 0.5), kb1 - kb0);
    }
    g.fillStyle = "#9a9a9a"; g.font = "9px " + FONT; g.textAlign = "center";
    for (const [f, t] of FLABELS){ const x = clampN(fx(f), 8, W - 10); g.fillText(t, x, H - 2); }
    g.textAlign = "left";
    return fx;
  }
  function drawEqW(cv, wing, o){
    o = o || {};
    const mini = !!o.mini, {g, W, H} = prepCanvas(cv, mini ? 60 : 300);
    const top = mini || o.noLabels ? 2 : 18, gh = mini ? H - 2 : H - 24, R = o.range || 18;
    const fx = gridAndKeys(g, W, top, gh, H, mini);
    const fy = (db)=> top + (gh - top) / 2 - db / R * ((gh - top) / 2 - 4);
    for (let dB = -R + 6; dB < R; dB += 6){ g.strokeStyle = dB === 0 ? "#3a3a3a" : "#1e1e1e"; g.beginPath(); g.moveTo(0, Math.round(fy(dB)) + 0.5); g.lineTo(W, Math.round(fy(dB)) + 0.5); g.stroke(); }
    drawFftBg(g, o.fft, W, top, gh);
    // benzile: linie verticala + eticheta (L 1 2 3 4 H)
    const eq = wing.eq || {}, bands = WM.eqBands(eq);
    const dots = [];
    if (!mini && o.showBands !== false){
      g.font = "11px " + FONT; g.textAlign = "center";
      bands.forEach((b, i)=>{
        const f = +(eq[b.f.key] ?? b.f.def), x = Math.round(fx(f)) + 0.5;
        g.strokeStyle = o.sel === i ? "#4a86e8" : "#7a7a7a"; g.lineWidth = o.sel === i ? 2 : 1;
        g.beginPath(); g.moveTo(x, 14); g.lineTo(x, gh); g.stroke();
        g.fillStyle = "#e8e8e8"; g.fillText(b.lab, x, 11);
      });
      g.textAlign = "left";
    }
    // curba totala
    const on = o.on !== false, col = on ? (o.color || "#f0b13a") : "#5a5a5a";
    const pre = WM.chanPrep(wing, o.what || "eq"), N = Math.max(2, Math.round(W / (mini ? 2 : 1))), pts = [];
    for (let k = 0; k <= N; k++){ const f = 20 * Math.pow(1000, k / N); pts.push([k / N * W, fy(clampN(WM.chanResp(wing, f, o.what || "eq", pre), -R - 2, R + 2))]); }
    g.globalAlpha = 0.28; g.fillStyle = col; g.beginPath(); g.moveTo(0, fy(0)); pts.forEach(p=>g.lineTo(p[0], p[1])); g.lineTo(W, fy(0)); g.closePath(); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = col; g.lineWidth = mini ? 1.5 : 2; g.beginPath(); pts.forEach((p, k)=> k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
    // manerele: cercuri goale (in miniatura: cruciulite, ca pe ecranul HOME)
    bands.forEach((b, i)=>{
      const f = +(eq[b.f.key] ?? b.f.def), gn = +(eq[b.gk] ?? 0), x = fx(f), y = fy(clampN(WM.isCutType(eq[b.type]) ? 0 : gn, -R, R));
      dots.push({i, x, y, b});
      if (o.dots === false) return;
      if (mini){ g.strokeStyle = "#f2f2f2"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.moveTo(x, y - 3); g.lineTo(x, y + 3); g.stroke(); return; }
      if (o.showBands === false) return;
      g.lineWidth = 2; g.strokeStyle = "#fff"; g.fillStyle = o.sel === i ? "rgba(74,134,232,.55)" : "#000";
      g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.stroke();
    });
    return {fx, fy, W, H, R, gh, top, dots};
  }

  /* EQ vintage (SOUL, E88, E84, F110, PULSAR, MACH4): ca in WING Edit, fara
     puncte de tras: butoanele aparatului pe benzi, iar graficul arata curba */
  /* campul EQ MODEL: modelele pe care le are locul respectiv (canal, AUX, bus...) */
  function eqModelField(ctx){
    const eq = ctx.data(), models = ctx.models || WM.EQ_MODELS.ch, mname = (m)=> WM.EQ_NAMES[m] || m;
    const known = !eq.mdl || models.includes(eq.mdl);
    const mf = hfield("EQ MODEL", known ? mname(eq.mdl || "STD") : eq.mdl + " (NESIMULAT)", {cls:"model",
      options:[...models.map(m=>[m, mname(m)]), ...(known ? [] : [[eq.mdl, eq.mdl + " (nesimulat)", true]])], value:eq.mdl || "STD",
      onSelect:(v)=>{ if (ctx.setModel && v !== (ctx.data().mdl || "STD")) ctx.setModel(v); }});
    if (!known) mf.title = "În scenă e modelul " + eq.mdl + ", pe care simulatorul nu-l are; EQ-ul e ocolit.";
    return mf;
  }
  function renderVeq(box, pg, ctx){
    const M = WM.VEQ[ctx.data().mdl];
    let frozen = null, lastFft = null;
    const h = {tog:wtog(ctx.data().on !== false, (v)=>set("on", v)), mf:eqModelField(ctx),
      mix:hring(WM.EQ_MIX, +(ctx.data().mix ?? 100), (v)=>set("mix", v))};
    const frz = obtn("FREEZE", false, (v)=>{ frozen = v ? (lastFft ? {db:lastFft.db.slice(), binHz:lastFft.binHz} : null) : null; redraw(); });
    const hdr = el("div", "whdr");
    hdr.append(h.tog, h.mf, h.mix, el("span", "sp"), el("div", "whw", M.hw), frz);
    { const rb = eqResetBtn(ctx); if (rb) hdr.append(rb); }
    if (ctx.goFilter) hdr.append(hfield("FILTER", "LC/HC/TILT", {onArrow:()=>ctx.goFilter()}));
    pg.appendChild(hdr);
    const body = el("div", "wbody eqbody veqbody");
    const gwrap = el("div", "weqg"); const cv = el("canvas", "respgraph eqgraph"); gwrap.appendChild(cv);
    body.appendChild(gwrap); pg.appendChild(body);
    pg.classList.toggle("off", ctx.data().on === false);
    const ctl = {};
    function set(k, v){ ctx.set(k, v); if (k === "on") pg.classList.toggle("off", !v); if (ctl[k] && ctl[k].setValue) ctl[k].setValue(v); redraw(); }
    const grid = el("div", "veqgrid"); pg.appendChild(grid);
    for (const [title, ps] of M.groups){
      const g = el("div", "veqg"); g.appendChild(el("div", "veqt", title));
      const row = el("div", "veqr");
      for (const p of ps){
        const v = ctx.data()[p.key] ?? p.def;
        if (p.t === "bool"){ const b = obtn(p.label, v === true || v === 1 || v === "1" || v === "ON", (nv)=>set(p.key, nv)); b.classList.add("veqb"); row.appendChild(b); continue; }
        row.appendChild(ctl[p.key] = wpar(p, v, (nv)=>set(p.key, nv)));
      }
      g.appendChild(row); grid.appendChild(g);
    }
    function redraw(){ drawEqW(cv, {flt:ctx.flt(), eq:ctx.data()}, {color:ctx.color, on:ctx.data().on !== false, fft:frozen || lastFft, dots:false}); }
    redraw();
    return {
      redraw,
      tick(){ if (frozen || !ctx.fft) return; const f = ctx.fft(); if (!f) return; lastFft = f; redraw(); },
      stopSolo(){}, syncSolo(){}
    };
  }
  /* ctx: {data() -> eq, flt(), set(k, v), color, fft() -> {db, binHz}|null, bandSolo(i|-1), goFilter(), models, setModel(m)} */
  /* RESET pe pagina EQ, ca in WING Edit: "RESET EQ SETTINGS?" -> valorile de pornire ale modelului (ON, MODEL si MIX raman) */
  function eqResetBtn(ctx){
    if (!ctx.reset) return null;
    const b = el("button", "wfxtap wfxreset", "RESET"); b.title = "RESET EQ SETTINGS: benzile revin la valorile de pornire ale modelului";
    b.addEventListener("click", async ()=>{
      if (typeof weAsk === "function" && await weAsk("QUESTION", ["RESET EQ SETTINGS?"], [[null, "CANCEL"], ["yes", "YES"]]) !== "yes") return;
      ctx.reset();
    });
    return b;
  }
  function renderEq(box, ctx){
    const eq = ctx.data();
    box.innerHTML = "";
    const pg = el("div", "wpg"); box.appendChild(pg);
    if (WM.VEQ[eq.mdl]) return renderVeq(box, pg, ctx);
    const hdr = el("div", "whdr");
    const tog = wtog(eq.on !== false, (v)=>{ set("on", v); pg.classList.toggle("off", !v); });
    const pia = eq.mdl === "PIA";
    const mf = eqModelField(ctx);
    const mix = hring(WM.EQ_MIX, +(eq.mix ?? 100), (v)=>set("mix", v));
    const extra = [];
    if (pia) extra.push(hring(L("g", "OUTPUT", -12, 12, 49, "dB", 0), +(eq.g ?? 0), (v)=>set("g", v)));
    else if (eq.tilt != null) extra.push(hring(L("tilt", "TILT", -6, 6, 49, "dB", 0), +(eq.tilt ?? 0), (v)=>set("tilt", v)));
    let frozen = null;
    const frz = obtn("FREEZE", false, (v)=>{ frozen = v ? (lastFft ? {db:lastFft.db.slice(), binHz:lastFft.binHz} : null) : null; redraw(); });
    hdr.append(tog, mf, mix, ...extra, el("span", "sp"), frz);
    { const rb = eqResetBtn(ctx); if (rb) hdr.append(rb); }
    if (ctx.goFilter) hdr.append(hfield("FILTER", "LC/HC/TILT", {onArrow:()=>ctx.goFilter()}));
    pg.appendChild(hdr);

    const body = el("div", "wbody eqbody");
    const gwrap = el("div", "weqg"); const cv = el("canvas", "respgraph eqgraph"); gwrap.appendChild(cv);
    const col = el("div", "weqc");
    let sel = 0, geo = null, lastFft = null, solo = -1;
    const bbtn = [], bands = WM.eqBands(eq);
    const edgeTypes = ctx.edgeTypes || ["PEQ", "SHV"];
    const isCut = (b)=> !!b.type && WM.isCutType(ctx.data()[b.type]);
    bands.forEach((b, i)=>{
      const btn = el("button", "wbandb");
      btn.addEventListener("click", ()=>select(i));
      bbtn.push(btn); col.appendChild(btn);
    });
    col.appendChild(el("span", "sp"));
    const bs = obtn("BAND SOLO", false, (v)=>{ solo = v ? sel : -1; ctx.bandSolo && ctx.bandSolo(solo); }); bs.title = "BAND SOLO: asculți doar banda selectată (EQ SOLO / SOLO BAND)";
    col.appendChild(bs);
    body.append(gwrap, col); pg.appendChild(body);
    const prow = el("div", "wparams"); pg.appendChild(prow);
    pg.classList.toggle("off", eq.on === false);

    const bandLabel = (i)=>{
      const b = bands[i], e = ctx.data();
      if (b.pia) return '<em>' + b.lab + '</em><span>' + (+(e[b.gk] ?? 0) > 0 ? "+" : "") + (+(e[b.gk] ?? 0)).toFixed(1) + '</span>';
      if (!b.type) return '<em>' + b.name + '</em><span>PEQ</span>';
      if (isCut(b)) return '<em>' + (b.k === "l" ? "L" : "H") + '</em><span>' + e[b.type] + '</span><span>' + b.name + '</span>';
      const shv = (e[b.type] || "PEQ") === "SHV";
      const icon = b.k === "l" ? '<svg viewBox="0 0 20 12"><path d="M1 3h5l5 6h8"/></svg>' : '<svg viewBox="0 0 20 12"><path d="M1 9h8l5-6h5"/></svg>';
      return (shv ? icon : '<em>' + (b.k === "l" ? "L" : "H") + '</em><span>PEQ</span>') + '<span>' + b.name + '</span>';
    };
    const parCtl = {};
    function fillParams(){
      prow.innerHTML = ""; for (const k in parCtl) delete parCtl[k];
      const b = bands[sel], e = ctx.data(), nm = b.lab;
      if (b.pia){
        const gp = L(b.gk, "GAIN", -12, 12, 49, "dB", 0);
        prow.appendChild(parCtl[b.gk] = wpar(gp, +(e[b.gk] ?? 0), (v)=>set(b.gk, v), {label:"GAIN " + nm + " Hz"}));
        return;
      }
      if (b.type){
        const types = edgeTypes.includes(e[b.type] || "PEQ") ? edgeTypes : [...edgeTypes, e[b.type]];
        // EQ L / EQ H (leq / heq): PARAMETRIC sau SHELVING, ca în WING Edit
        prow.appendChild(parCtl[b.type] = wpar(Object.assign(E(b.type, "EQ " + nm, types, "PEQ"), {vlab:{PEQ:"PARAMETRIC", SHV:"SHELVING"}}), e[b.type] || "PEQ", (v)=>{ set(b.type, v); fillParams(); }));
      }
      if (isCut(b)){ prow.appendChild(parCtl[b.f.key] = wpar(b.f, +(e[b.f.key] ?? b.f.def), (v)=>set(b.f.key, v), {label:"FREQ " + nm})); return; }
      const pg2 = WM.eqG(b.k), pq = WM.eqQ(b.k);
      prow.appendChild(parCtl[pg2.key] = wpar(pg2, +(e[pg2.key] ?? 0), (v)=>set(pg2.key, v), {label:"GAIN " + nm}));
      prow.appendChild(parCtl[b.f.key] = wpar(b.f, +(e[b.f.key] ?? b.f.def), (v)=>set(b.f.key, v), {label:"FREQ " + nm}));
      prow.appendChild(parCtl[pq.key] = wpar(pq, +(e[pq.key] ?? 1), (v)=>set(pq.key, v), {label:"Q " + nm}));
    }
    function select(i){
      sel = i; bbtn.forEach((x, k)=>{ x.classList.toggle("on", k === i); x.innerHTML = bandLabel(k); });
      if (solo >= 0){ solo = i; ctx.bandSolo && ctx.bandSolo(i); }
      fillParams(); redraw();
    }
    function set(k, v){
      ctx.set(k, v);
      if (parCtl[k] && parCtl[k].setValue) parCtl[k].setValue(v);
      if (k === "mix") mix.setValue(v);
      if (k === "on") tog.setOn(v);
      if (k === "leq" || k === "heq" || (bands[sel] && bands[sel].pia)) bbtn.forEach((x, n)=>{ x.innerHTML = bandLabel(n); });
      if (solo >= 0 && ctx.bandSolo) ctx.bandSolo(solo);
      redraw();
    }
    function redraw(){ geo = drawEqW(cv, {flt:ctx.flt(), eq:ctx.data()}, {sel, color:ctx.color, on:ctx.data().on !== false, fft:frozen || lastFft}); }
    // trasul punctelor
    let drag = null;
    const hit = (e)=>{
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = 16;
      for (const d of (geo ? geo.dots : [])){ const dd = Math.hypot(d.x - x, d.y - y); if (dd < bd){ bd = dd; best = d; } }
      if (!best && geo && y < 16) for (const d of geo.dots) if (Math.abs(d.x - x) < 10) best = d; // eticheta de sus
      return best;
    };
    cv.addEventListener("pointerdown", (e)=>{
      const best = hit(e); if (!best) return;
      e.preventDefault(); try{ cv.setPointerCapture(e.pointerId); }catch(_){}
      if (best.i !== sel) select(best.i);
      drag = best;
    });
    cv.addEventListener("pointermove", (e)=>{
      if (!drag || !geo) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const b = drag.b, fp = b.f, gp = b.pia ? L(b.gk, "GAIN", -12, 12, 49, "dB", 0) : WM.eqG(b.k);
      const gdb = fromU(gp, toU(gp, -(y - (geo.top + (geo.gh - geo.top) / 2)) / ((geo.gh - geo.top) / 2 - 4) * geo.R));
      if (fp.key){ const f = fromU(fp, toU(fp, 20 * Math.pow(1000, clampN(x / geo.W, 0, 1)))); if (f !== +ctx.data()[fp.key]) set(fp.key, f); }
      if (!isCut(b) && gdb !== +ctx.data()[gp.key]) set(gp.key, gdb);
    });
    const end = ()=>{ drag = null; };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("wheel", (e)=>{
      if (typeof weWheelOn === "function" && !weWheelOn()) return; 
      const best = hit(e); const i = best ? best.i : sel;
      e.preventDefault(); if (i !== sel) select(i);
      if (bands[i].pia || isCut(bands[i])) return;
      const qp = WM.eqQ(bands[i].k), cur = +(ctx.data()[qp.key] ?? 1);
      set(qp.key, fromU(qp, toU(qp, cur) + (e.deltaY < 0 ? 3 : -3) / 180));
    }, {passive:false});
    cv.addEventListener("dblclick", (e)=>{ const best = hit(e); if (best && !isCut(best.b)) set(best.b.gk, 0); });
    select(0);
    return {
      redraw,
      tick(){ // FFT ~20x/s cand pagina se vede
        if (frozen || !ctx.fft) return;
        const f = ctx.fft(); if (!f) return;
        lastFft = f; redraw();
      },
      stopSolo(){ if (solo >= 0){ solo = -1; bs.setOn(false); ctx.bandSolo && ctx.bandSolo(-1); } },
      syncSolo(){ if (ctx.bandSoloOn && !ctx.bandSoloOn()){ solo = -1; bs.setOn(false); } }
    };
  }

  /* numele prizelor ca in WING Edit: pe canal 3 / 4 / 5 = TAP 3 / 4 / 5; pe bus / main / matrice
     PFL = PRE FDR, AFL = POST FDR, DYN = POST PROC, EQ = POST EQ, INS2 = POST INS2 */
  const TAP_VLAB = {"3":"TAP 3", "4":"TAP 4", "5":"TAP 5"};
  const TAP_VLAB_RT = {PFL:"PRE FDR", AFL:"POST FDR", DYN:"POST PROC", EQ:"POST EQ", INS2:"POST INS2"};
  /* ---------- FILTER SETUP ---------- */
  /* FFT-ul semnalului (in spate), ca pe WING: pe EQ, pe FILTER si pe mini-graficul din HOME */
  function drawFftBg(g, fft, W, top, gh){
    if (!fft || !fft.db) return;
    const a = fft.db, bin = fft.binHz, vw = fft.view || {}, hh = (gh - top) * (vw.h || 1);
    g.fillStyle = vw.col || "rgba(120,120,120,.35)";
    if (vw.bands && typeof RTA_BANDS !== "undefined"){ // benzi de 1/3 de octava (OVL/3, 1/4, 1/3, 1/2)
      const xOf = (f)=> W * Math.log(f / 20) / Math.log(1000), k6 = Math.pow(2, 1 / 6);
      for (const fc of RTA_BANDS){
        const x0 = Math.max(0, xOf(fc / k6)), x1 = Math.min(W, xOf(fc * k6)); if (x1 <= 0 || x0 >= W) continue;
        const i0 = Math.max(1, Math.floor(fc / k6 / bin)), i1 = Math.min(a.length - 1, Math.max(i0, Math.ceil(fc * k6 / bin)));
        let mx = -200; for (let i = i0; i <= i1; i++) if (a[i] > mx) mx = a[i];
        const v = clampN((mx + 100) / 80, 0, 1); g.fillRect(Math.round(x0) + 1, gh - v * hh, Math.max(1, Math.round(x1 - x0) - 2), v * hh);
      }
    } else {
      g.beginPath(); g.moveTo(0, gh);
      for (let x = 0; x <= W; x += 2){
        const f = 20 * Math.pow(1000, x / W), i = Math.min(Math.round(f / bin), a.length - 1);
        const v = clampN((a[i] + 100) / 80, 0, 1); g.lineTo(x, gh - v * hh);
      }
      g.lineTo(W, gh); g.closePath(); g.fill();
    }
  }
  function drawFltW(cv, f, o){
    const {g, W, H} = prepCanvas(cv, 300);
    const top = 18, gh = H - 24, R = 24;
    const fx = gridAndKeys(g, W, top, gh, H, false);
    const fy = (db)=> top + (gh - top) / 2 - db / R * ((gh - top) / 2 - 4);
    for (let dB = -R + 6; dB < R; dB += 6){ g.strokeStyle = dB === 0 ? "#3a3a3a" : "#1e1e1e"; g.beginPath(); g.moveTo(0, Math.round(fy(dB)) + 0.5); g.lineTo(W, Math.round(fy(dB)) + 0.5); g.stroke(); }
    drawFftBg(g, o && o.fft, W, top, gh); // RTA-ul pe FILTER (chflttap)
    const pre = WM.chanPrep({flt:f}, "flt"), pts = [];
    for (let k = 0; k <= W; k++){ const fr = 20 * Math.pow(1000, k / W); pts.push([k, fy(clampN(WM.chanResp({flt:f}, fr, "flt", pre), -R - 2, R + 2))]); }
    const col = "#4a90e2";
    g.fillStyle = "rgba(40,90,160,.45)"; g.beginPath(); g.moveTo(0, fy(0)); pts.forEach(p=>g.lineTo(p[0], p[1])); g.lineTo(W, fy(0)); g.closePath(); g.fill();
    g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); pts.forEach((p, k)=> k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
    const hy = gh - 18, H2 = {};
    g.font = "11px " + FONT; g.textAlign = "center";
    for (const [k, fk, lab] of [["lc", "lcf", "LC"], ["hc", "hcf", "HC"]]){
      const x = Math.round(fx(+(f[fk] ?? FLT[fk].def))) + 0.5;
      g.strokeStyle = f[k] ? "#d0d0d0" : "#555"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 16); g.lineTo(x, gh); g.stroke();
      g.fillStyle = f[k] ? "#e8e8e8" : "#777"; g.fillText(lab, x, 11);
      g.lineWidth = 2; g.strokeStyle = f[k] ? "#fff" : "#777"; g.fillStyle = "#000"; g.beginPath(); g.arc(x, hy, 8, 0, 7); g.fill(); g.stroke();
      H2[k] = {x, y:hy, fk};
    }
    g.textAlign = "left";
    return {W, handles:H2};
  }
  /* ctx: {data() -> flt, set(k, v), done()} */
  function renderFilter(box, ctx){
    box.innerHTML = "";
    const pg = el("div", "wpg"); box.appendChild(pg);
    const hdr = el("div", "whdr wtitle");
    hdr.append(el("span", "sp"), el("div", "wttl", "FILTER SETUP"), el("span", "sp"));
    const done = el("button", "wdone", "DONE"); done.addEventListener("click", ()=>ctx.done && ctx.done());
    hdr.appendChild(done);
    pg.appendChild(hdr);
    const body = el("div", "wbody eqbody");
    const gwrap = el("div", "weqg"); const cv = el("canvas", "respgraph"); gwrap.appendChild(cv);
    const col = el("div", "weqc fltc");
    const tsel = hfield("TOOL FILTER", TOOL_NAMES[ctx.data().mdl || "TILT"], {cls:"tool",
      options:Object.entries(TOOL_NAMES).map(([k, v])=>[k, v]), value:ctx.data().mdl || "TILT",
      onSelect:async (v)=>{ // ca in WING Edit: TOOL FILTER / YOU WILL LOSE CURRENT FILTER SETTINGS!
        const om = ctx.data().mdl || "TILT"; if (v === om) return;
        if (typeof weAsk === "function" && await weAsk("TOOL FILTER", ["YOU WILL LOSE CURRENT FILTER SETTINGS!", {t:TOOL_NAMES[om] + " → " + TOOL_NAMES[v], cls:"dim"}], [[null, "CANCEL"], ["yes", "YES"]]) !== "yes"){ tsel.sel.value = om; return; }
        if (ctx.setTool) ctx.setTool(v); else set("mdl", v);
        tsel.setText(TOOL_NAMES[v]); tb.querySelector("span").textContent = TOOL_NAMES[v]; fillParams(); redraw(); }});
    const ib = (cls, label, svg, key)=>{
      const b = el("button", "wfb " + cls); b.innerHTML = '<i>' + svg + '</i><span>' + label + '</span>';
      b.classList.toggle("on", !!ctx.data()[key]);
      b.addEventListener("click", ()=>{ const v = !ctx.data()[key]; set(key, v); b.classList.toggle("on", v); });
      return b;
    };
    const lb = ib("lc", "LOCUT", '<svg viewBox="0 0 24 20"><path d="M3 17c3-9 6-12 18-12"/></svg>', "lc");
    const hb = ib("hc", "HICUT", '<svg viewBox="0 0 24 20"><path d="M3 5c12 0 15 3 18 12"/></svg>', "hc");
    const tb = ib("tf", TOOL_NAMES[ctx.data().mdl || "TILT"], '<svg viewBox="0 0 24 20"><path d="M3 14L21 6M7 4l10 12"/></svg>', "tf");
    col.append(tsel, el("span", "sp"), lb, hb, el("hr"), tb);
    if (ctx.rtaTap){ const rt = wseg("RTA TAP", ["PRE", "POST"], ctx.rtaTap(), (v)=>{ ctx.rtaTap(v); lastFft = null; redraw(); }, ["PRE FLT", "POST FLT"]); rt.classList.add("fltrta"); rt.title = "RTA TAP pe FILTER (chflttap): PRE = înainte de filtru, POST = după"; col.appendChild(rt); } // PRE FLT / POST FLT: etichetele din WING Edit
    body.append(gwrap, col); pg.appendChild(body);
    const prow = el("div", "wparams"); pg.appendChild(prow);
    const parCtl = {};
    function fillParams(){
      prow.innerHTML = ""; for (const k in parCtl) delete parCtl[k];
      const f = ctx.data(), add = (k, lab)=>{ const p = FLT[k]; prow.appendChild(parCtl[k] = wpar(p, f[k] ?? p.def, (v)=>set(k, v), {label:lab})); };
      add("lcf", "LC FREQ"); add("lcs", "LC SLOPE");
      for (const k of TOOL_PARAMS[f.mdl || "TILT"] || []) add(k, ({tilt:"TILT", low:"LOW CONT", proc:"HIGH PROC", freq:"FREQ", f:"FREQ", q:"Q"})[k]);
      add("hcf", "HC FREQ"); add("hcs", "HC SLOPE");
    }
    let geo = null, lastFft = null;
    function set(k, v){ ctx.set(k, v); if (parCtl[k] && parCtl[k].setValue) parCtl[k].setValue(v); redraw(); }
    function redraw(){ geo = drawFltW(cv, ctx.data(), {fft:lastFft}); }
    let drag = null;
    cv.addEventListener("pointerdown", (e)=>{
      if (!geo) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const h = Object.entries(geo.handles).find(([, q])=>Math.hypot(q.x - x, q.y - y) < 14 || (Math.abs(q.x - x) < 6 && y > 14));
      if (!h) return;
      e.preventDefault(); try{ cv.setPointerCapture(e.pointerId); }catch(_){} drag = h[1];
    });
    cv.addEventListener("pointermove", (e)=>{
      if (!drag || !geo) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, p = FLT[drag.fk];
      const v = fromU(p, toU(p, 20 * Math.pow(1000, clampN(x / geo.W, 0, 1))));
      if (v !== +ctx.data()[drag.fk]) set(drag.fk, v);
    });
    const end = ()=>{ drag = null; };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    fillParams(); requestAnimationFrame(redraw);
    return {redraw, tick(){ if (!ctx.fft) return; const f = ctx.fft(); if (!f) return; lastFft = f; redraw(); }}; // RTA ~20x/s cand pagina se vede
  }

  /* fader-ul WING: 0.5..1 -> -10..+10 dB, 0.25..0.5 -> -30..-10, 0.0625..0.25 -> -60..-30, dedesubt -inf */
  function fpos2db(p){
    p = clampN(p, 0, 1);
    if (p >= 0.5) return 40 * p - 30;
    if (p >= 0.25) return 80 * p - 50;
    if (p >= 0.0625) return 160 * p - 70;
    return -60;
  }
  function fdb2pos(db){
    db = +db; if (!isFinite(db) || db <= -60) return 0;
    if (db >= -10) return clampN((db + 30) / 40, 0, 1);
    if (db >= -30) return (db + 50) / 80;
    return (db + 70) / 160;
  }
  /* fader-ul canalului: get() -> dB (-60 = -inf), set(dB) */
  function fader(box, get, set){
    const sc = box.querySelector(".wfsc"), tr = box.querySelector(".wftr"), fill = tr.querySelector(".fill"), cap = tr.querySelector(".wfcap"), zero = tr.querySelector(".zero");
    sc.innerHTML = "";
    for (const d of [10, 5, 0, -5, -10, -20, -30, -40, -50, -60]){
      const sp = el("span", "", d === -60 ? "−oo" : (d > 0 ? "+" : "") + d); sp.style.top = ((1 - fdb2pos(d === -60 ? -59.9 : d)) * 100) + "%";
      if (d === -60) sp.style.top = "100%";
      sc.appendChild(sp);
    }
    zero.style.bottom = (fdb2pos(0) * 100) + "%";
    const show = ()=>{ const p = fdb2pos(get()); fill.style.height = (p * 100) + "%"; cap.style.bottom = (p * 100) + "%"; };
    const q = (db)=> db <= -60 ? -60 : Math.round(db * 10) / 10;
    let drag = null;
    box.addEventListener("pointerdown", (e)=>{
      if (e.button !== 0) return;
      e.preventDefault(); box.focus(); try{ box.setPointerCapture(e.pointerId); }catch(_){}
      const r = tr.getBoundingClientRect(), y = e.clientY;
      const capY = r.bottom - fdb2pos(get()) * r.height;
      drag = {y, p:Math.abs(y - capY) < 12 ? fdb2pos(get()) : clampN((r.bottom - y) / r.height, 0, 1), h:r.height};
      if (holdArm(drag, box, ()=>drag)){ drag.p = fdb2pos(get()); return; } // TOUCH AND HOLD: nu sare la deget, merge relativ dupa ce se arma
      set(q(fpos2db(drag.p))); show();
    });
    box.addEventListener("pointermove", (e)=>{
      if (!drag) return;
      if (drag.armed === false){ if (Math.abs(drag.y - e.clientY) > 6){ clearTimeout(drag.tm); drag = null; } return; }
      const fine = e.shiftKey || (typeof OPS !== "undefined" && OPS.fdrfine); // FADER MODE FINE (OPERATION)
      const p = clampN(drag.p + (drag.y - e.clientY) / drag.h * (fine ? 0.2 : 1), 0, 1);
      set(q(fpos2db(p))); show();
    });
    const end = ()=>{ if (drag) clearTimeout(drag.tm); drag = null; box.classList.remove("armed"); };
    box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
    const step = (dir, fine)=>{ const cur = +get(); const nd = cur <= -60 && dir > 0 ? -59 : cur + dir * (fine ? 0.1 : 1); set(q(Math.min(nd, 10))); show(); };
    box.addEventListener("wheel", (e)=>{ if (typeof weWheelOn === "function" && !weWheelOn()) return; e.preventDefault(); step(e.deltaY < 0 ? 1 : -1, e.shiftKey || (typeof OPS !== "undefined" && OPS.fdrfine)); }, {passive:false});
    box.addEventListener("keydown", (e)=>{
      if (e.key === "ArrowUp"){ e.preventDefault(); step(1, e.shiftKey); }
      if (e.key === "ArrowDown"){ e.preventDefault(); step(-1, e.shiftKey); }
    });
    box.addEventListener("dblclick", ()=>{ set(0); show(); });
    show();
    return {show};
  }

  return {el, wingHz, fpos2db, fdb2pos, fader, vtxt, pcolor, uOf, vOf, bindValue, bubble, wtog, hfield, hring, obtn, wseg, wpar,
    drawXfer, drawEnv, drawEqW, drawFltW, renderSlot, renderEq, renderFilter, FONT};
})();
