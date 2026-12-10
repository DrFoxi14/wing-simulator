"use strict";
/* CHANNEL COPY / INIT, ca in WING Edit: setarile fasiei selectate (COPY CHANNEL)
   sau valorile de pornire (INIT CHANNEL) puse pe mai multe fasii odata, doar pe
   partile din SCOPE (CUST TAGS CONN IN FILTER DELAY GATE DYN PRE POST EQ PAN MAIN SEND FDR MUTE CONFIG, ca LIBRARY in WING Edit).
   Tintele: CH 1-16, CH 17-32, CH 33-A8, BUSES, MAIN, MTX sau ALL. COPY merge
   doar pe fasii de acelasi fel (canal / AUX pe canale, bus / main / matrice pe
   rute); INIT merge pe toate. Fara tinta: "PLEASE SELECT AT LEAST ONE TARGET". */
const CCI_ROUTES = ()=> [...busState, ...mainState, ...mtxState];
const cciLab = (o)=> isRoute(o) ? ({bus:"B", main:"M", mtx:"MX"})[o.kind] + o.id.replace(/^\D+/, "")
  : o.kind === "aux" ? "A" + o.id.slice(3) : o.id.replace("CH", "");
const cciColor = (o)=> CH_COLOR(o);
/* fasia o cum ar fi dupa INIT CHANNEL (ce nu se poate reseta ramane cum e) */
function cciInitSnap(o){
  const route = isRoute(o), W = libWingOf(o), P = {v:1, from:"INIT", kind:route ? o.kind : "ch"};
  const md = (slot, m)=> Object.assign({on:false}, WM.defaults(slot, m), {mdl:m});
  P.eq = Object.assign({on:true, mdl:"STD", mix:100}, eqModelDefaults("STD", route));
  P.dyn = md("dyn", "COMP"); P.dynsc = libClone(W.dynsc || {}); P.dynxo = libClone(W.dynxo || {});
  P.ins = {}; for (const n of Object.keys(W.ins || {"1":1})) P.ins[n] = {fx:"NONE", on:false};
  P.insFx = {};
  P.name = ""; P.col = 1; P.icon = 0; P.led = true; // ca fasiile neatinse din scene
  P.tags = {utags:"", dcaIds:[], mgIds:[]}; P.pan = 0; P.wid = 100; P.fdr = "-inf"; P.muted = false;
  if (route){ P.rin = {trim_db:0, pol:false, bal_db:0, dly:{on:false, mode:"M", v:0.1}}; return P; }
  const F = WM.FLT;
  P.inp = {trim:0, inv:false, bal:0, dlyon:false, dly:0, dlymode:"M", srcauto:false};
  P.flt = {lc:false, lcf:F.lcf.def, lcs:"24", hc:false, hcf:F.hcf.def, hcs:"12", tf:false, mdl:"TILT", tilt:0};
  P.gate = md("gate", "GATE"); P.gatesc = libClone(W.gatesc || {});
  P.proc = "GEDI";
  const w = workFor(o); P.sends = {};
  for (const [kind, defs] of [["bus", BUS_DEFS], ["mtx", MTX_DEFS], ["main", MAIN_DEFS]]){
    P.sends[kind] = {};
    for (const d of defs){ const s = libClone(chSend(w, kind, d.id));
      s.on = kind === "main" && d.id === "MAIN1"; s.lvl = s.on ? 0 : "-inf"; if ("pan" in s) s.pan = 0;
      P.sends[kind][d.id] = s; }
  }
  if (W.peq) P.peq = Object.assign(libClone(W.peq), {on:false});
  P.tapwid = 100;
  return P;
}
/* pune COPY / INIT pe tinte; intoarce cate fasii s-au schimbat */
function cciApply(mode, src, targets, scope){
  const P0 = mode === "copy" && src ? chSnapshot(src) : null; let n = 0, insInit = false;
  for (const t of targets){
    if (mode === "copy" && (!src || t.id === src.id || isRoute(t) !== isRoute(src))) continue;
    const o = isRoute(t) ? t : workFor(t), r = chApply(o, mode === "copy" ? P0 : cciInitSnap(o), scope);
    if (Array.isArray(r)) n++;
    const S = libScopeOf(scope);
    if (mode === "init" && (S.pre || S.post)){ // INIT: niciun insert, oricum ar fi fost (si oprit, si AUTOMIX)
      const W = libWingOf(o); for (const k of Object.keys(W.ins || {})) if (k === "1" ? S.pre : S.post) setWing(o, "ins", k, {fx:"NONE", on:false});
      if (isRoute(o)){ pushRouteWing(o.kind, o); applyRoute(o.kind, o); } else applyChannel(o);
      insInit = true;
    }
  }
  if (insInit){ resolveInserts(); applyRoutingAll(); if (typeof afterInsChange === "function") afterInsChange(); }
  if (typeof libSync === "function") libSync();
  if (typeof buildSurface === "function") buildSurface();
  if (typeof updateSummary === "function" && cur) updateSummary();
  return n;
}
function cciOpen(mode0){
  if (!cur) return null;
  const src = cur, route = isRoute(src), all = [...strips, ...CCI_ROUTES()];
  const st = {mode:mode0 === "init" ? "init" : "copy", sel:new Set(), scope:libScopeOf(libScope)};
  const E = (t, c, x)=>{ const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const ov = E("div", "wedlg"), box = E("div", "wedlg-box feedbox cci"), body = E("div", "wedlg-b"), row = E("div", "wedlg-r");
  const ttl = E("div", "wedlg-t"); box.appendChild(ttl);
  const ok = (o)=> st.mode === "init" || (o.id !== src.id && isRoute(o) === route);
  // COPY CHANNEL / INIT CHANNEL
  const mrow = E("div", "feedtop"), mb = {};
  for (const [k, t] of [["copy", "COPY CHANNEL"], ["init", "INIT CHANNEL"]]){
    const b = E("button", "libsc", t); b.dataset.mode = k; mb[k] = b;
    b.addEventListener("click", ()=>{ st.mode = k; for (const o of all) if (!ok(o)) st.sel.delete(o.id); paint(); });
    mrow.appendChild(b);
  }
  const from = E("small", "", ""); mrow.appendChild(from);
  // tintele
  const grid = E("div", "feedgrid"), btn = {};
  for (const o of all){
    const b = E("button", "feedch"); b.innerHTML = "<span></span><i></i>"; b.firstChild.textContent = cciLab(o);
    b.style.setProperty("--fc", cciColor(o)); b.title = o.id + (o.name ? " · " + o.name : ""); b.dataset.id = o.id;
    b.addEventListener("click", ()=>{ if (!ok(o)) return; if (st.sel.has(o.id)) st.sel.delete(o.id); else st.sel.add(o.id); paint(); });
    btn[o.id] = b; grid.appendChild(b);
  }
  const grp = (re)=> all.filter(o=>re.test(o.id));
  const QUICK = [["CH 1-16", grp(/^CH([1-9]|1[0-6])$/)], ["CH 17-32", grp(/^CH(1[7-9]|2\d|3[0-2])$/)], ["CH 33-A8", grp(/^(CH3[3-9]|CH40|AUX\d)$/)],
    ["CH 1-40", grp(/^CH\d+$/)], ["BUSES", grp(/^BUS/)], ["MAIN", grp(/^MAIN/)], ["MTX", grp(/^MTX/)], ["ALL", all], ["CLEAR", []]];
  const qrow = E("div", "feedtop"), cnt = E("small", "", "");
  for (const [t, L] of QUICK){
    const b = E("button", "libsc", t); b.dataset.q = t;
    b.addEventListener("click", ()=>{
      if (!L.length){ st.sel.clear(); return paint(); }
      const can = L.filter(ok), on = can.length && can.every(o=>st.sel.has(o.id));
      for (const o of can) if (on) st.sel.delete(o.id); else st.sel.add(o.id);
      paint();
    });
    qrow.appendChild(b);
  }
  qrow.appendChild(cnt);
  // SCOPE
  const srow = E("div", "feedrow"); srow.appendChild(E("b", "", "SCOPE"));
  for (const [k, t] of LIB_SCOPES){
    const b = E("button", "libsc" + (st.scope[k] ? " on" : ""), t); b.dataset.k = k;
    b.title = t + ": " + (LIB_SCOPE_TIP[k] || "");
    b.addEventListener("click", ()=>{ st.scope[k] = !st.scope[k]; b.classList.toggle("on", st.scope[k]); });
    srow.appendChild(b);
  }
  const note = E("p", "dim", "");
  body.append(mrow, qrow, grid, srow, note);
  const ca = E("button", "libbtn", "CANCEL"), ap = E("button", "libbtn go", "COPY");
  ca.dataset.v = ""; ap.dataset.v = "apply";
  function paint(){
    ttl.textContent = "CHANNEL COPY/INIT"; // titlul din WING Edit; modul il arata COPY CHANNEL / INIT CHANNEL
    for (const [k, b] of Object.entries(mb)) b.classList.toggle("on", k === st.mode);
    from.textContent = st.mode === "copy" ? "de pe " + libLabel(src) : "valorile de pornire";
    for (const o of all){ const b = btn[o.id]; b.classList.toggle("sel", st.sel.has(o.id)); b.disabled = !ok(o); b.classList.toggle("src", st.mode === "copy" && o.id === src.id); }
    cnt.textContent = st.sel.size + " ținte";
    ap.textContent = st.mode === "copy" ? "COPY" : "INIT";
    note.textContent = st.mode === "copy"
      ? "COPY CHANNEL pune setările lui " + src.id + " (doar ce e aprins în SCOPE) pe țintele alese. Merge doar pe fâșii de același fel: " + (route ? "busuri, mainuri, matrice." : "canale și AUX.")
      : "INIT CHANNEL pune țintele pe valorile de pornire (filtru, gate și dinamică oprite, EQ drept, fără inserturi, senduri oprite în afară de MAIN 1, fader −oo, pan 0, fără nume, tag-uri și DCA), doar pe ce e aprins în SCOPE.";
  }
  const done = async (apply)=>{
    if (apply && !st.sel.size){
      if (typeof weAsk === "function") await weAsk("WARNING", ["PLEASE SELECT AT LEAST ONE TARGET"], [["ok", "OK"]]);
      return;
    }
    document.removeEventListener("keydown", key, true); ov.remove();
    if (!apply) return;
    const n = cciApply(st.mode, src, all.filter(o=>st.sel.has(o.id)), st.scope), s = document.getElementById("status");
    if (s) s.textContent = (st.mode === "copy" ? "CHANNEL COPY de pe " + src.id : "CHANNEL INIT") + ": " + n + " fâșii ("
      + libScopeTxt(st.scope) + ").";
  };
  const key = (e)=>{ if (e.key === "Escape" && !document.querySelectorAll(".wedlg")[1]){ e.preventDefault(); e.stopPropagation(); done(false); } };
  ca.addEventListener("click", ()=>done(false)); ap.addEventListener("click", ()=>done(true));
  row.append(ca, ap); box.append(body, row); ov.appendChild(box);
  ov.addEventListener("mousedown", (e)=>{ if (e.target === ov) done(false); });
  document.addEventListener("keydown", key, true);
  document.body.appendChild(ov); paint();
  return ov;
}
