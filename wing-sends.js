/* wing-sends.js — pagina MAIN a canalului, ca in WING Edit: PAN, WIDTH (pe
   stereo), MAIN 1–4 (ON + nivel) si toate sendurile: 16 busuri si 8 matrice,
   fiecare cu ON, nivel, PRE / POST si PAN (pe busurile / matricele stereo,
   cu LINK la pan-ul canalului). Totul se aude pe loc.
   Foloseste globalele paginii (chSend, setChSend, setChSendField...). */

function buildChMain(){
  const box = $("chMainBox");
  if (!box || !cur || isRoute(cur)) return;
  box.innerHTML = "";
  const c = cur, w = workFor(c), W = wingOf(w), stereo = isStereoCh(c);
  const L = WM.L;
  const P_PAN = L("pan", "PAN", -100, 100, 201, "", 0);
  const P_WID = L("wid", "WIDTH", -150, 150, 61, "%", 100); // ca pe WING: -150..150 % (negativ = L / R inversate)
  const P_LVL = L("lvl", "LEVEL", -60, 10, 701, "dB", 0);
  const row = (title, cls)=>{ const r = WP.el("div", "wparams wfxrow " + (cls || "")); r.appendChild(WP.el("div", "whst", title)); box.appendChild(r); return r; };
  const lvlOf = (sd)=> (sd.lvl === "-inf" || sd.lvl == null) ? -60 : +sd.lvl;
  const setLvl = (kind, id, v)=>{ const sd = chSend(workFor(c), kind, id); setChSend(c, kind, id, v <= -60 ? "-inf" : v, sd.tap || (kind === "main" ? "POST" : "PRE")); };
  // PAN + WIDTH
  const r1 = row("PAN");
  const pPan = WP.wpar(P_PAN, +(w.pan || 0), (v)=>{
    setChField(c, "pan", v); if (cur && cur.id === c.id) cur.pan = v;
    const pr = $("panRange"); if (pr){ pr.value = v; }
    applyChannel(c); if (typeof updateLabels === "function") updateLabels(); if (typeof refreshChain === "function") refreshChain();
  }, {label:stereo ? "BAL" : "PAN"});
  r1.appendChild(pPan);
  const pWid = WP.wpar(P_WID, +((W.wid ?? 100)), (v)=>{ setWing(c, "wid", null, v); applyChannel(c); });
  if (!stereo){ pWid.classList.add("ns"); pWid.title = "WIDTH e doar pe canale stereo"; }
  r1.appendChild(pWid);
  /* PRE TAP + PRE-SEND EQ + TAP WIDTH (ch/N/ptap, peq, tapwid), ca pe WING:
     de unde pleaca sendurile PRE si cum sunt egalizate */
  if (c.kind !== "aux"){
    const blk = {G:"GATE", E:"EQ", D:"DYN", I:"INS 1"}, ord = String(W.proc || "GEDI").split("");
    const taps = ["IN", "FILT", "3", "4", "5", "PFL", "AFL", "POST"];
    const tapLab = {IN:"IN · intrare", FILT:"FILT · după filtru", 3:"TAP 3 · după " + blk[ord[0]], 4:"TAP 4 · după " + blk[ord[1]], 5:"TAP 5 · după " + blk[ord[2]],
      PFL:"PFL · după procesare", AFL:"AFL · după fader", POST:"POST · după pan"};
    const rT = row("TAP POINT");
    const pt = String(W.ptap || "PFL").toUpperCase();
    const ptf = WP.hfield("TAP POINT", tapLab[pt] || pt, {options:taps.map(x=>[x, tapLab[x]]), value:pt, cls:"ptap",
      onSelect:(v)=>{ setWing(c, "ptap", null, v); ptf.setText(tapLab[v]); if (chRun[c.id] && chRun[c.id].chain) buildChannelChain(c); updateSummary(); }});
    ptf.title = "TAP POINT (ptap): de unde pleacă sendurile PRE (busuri, matrice și mainurile trimise PRE)";
    rT.appendChild(ptf);
    const pTw = WP.wpar(L("tapwid", "TAP WIDTH", -150, 150, 61, "%", 100), +(W.tapwid ?? 100), (v)=>{ setWing(c, "tapwid", null, v); applyChannel(c); });
    if (!stereo){ pTw.classList.add("ns"); pTw.title = "TAP WIDTH e doar pe canale stereo"; }
    rT.appendChild(pTw);
    const q = W.peq || {}, D = [[100], [1000], [10000]];
    const rQ = row("TAP EQ");
    const setQ = (k, v)=>{ const cur2 = Object.assign({on:false, "1g":0, "1f":100, "1q":1, "2g":0, "2f":1000, "2q":1, "3g":0, "3f":10000, "3q":1}, wingOf(workFor(c)).peq || {}); cur2[k] = v; setWing(c, "peq", null, cur2); applyChannel(c); updateSummary(); };
    rQ.appendChild(WP.obtn("ON", !!q.on, (v)=>setQ("on", v)));
    for (const i of [1, 2, 3]){
      rQ.appendChild(WP.wpar(L(i + "g", "GAIN " + i, -15, 15, 301, "dB", 0), +(q[i + "g"] ?? 0), (v)=>setQ(i + "g", v)));
      rQ.appendChild(WP.wpar(WM.G(i + "f", "FREQ " + i, 20, 20000, 960, "Hz", D[i - 1][0]), +(q[i + "f"] ?? D[i - 1][0]), (v)=>setQ(i + "f", v)));
      rQ.appendChild(WP.wpar(WM.G(i + "q", "Q " + i, 0.442, 10, 181, "", 1), +(q[i + "q"] ?? 1), (v)=>setQ(i + "q", v)));
    }
  }
  // MAIN 1-4
  const r2 = row("MAIN");
  for (const m of MAIN_DEFS){
    const sd = chSend(w, "main", m.id), cell = WP.el("div", "wsnd");
    const t = WP.el("div", "wsndt"); t.innerHTML = "<b></b><small></small>";
    t.querySelector("b").textContent = m.id.replace("MAIN", "M"); t.querySelector("small").textContent = m.name || "";
    const on = WP.obtn("ON", sd.on !== false && lvlOf(sd) > -60, (v)=>{ setChSendField(c, "main", m.id, "on", v); if (v && lvlOf(chSend(workFor(c), "main", m.id)) <= -60) setLvl("main", m.id, 0); buildChMain(); });
    const lv = WP.wpar(P_LVL, lvlOf(sd), (v)=>setLvl("main", m.id, v), {label:"LEVEL"});
    const pre = WP.obtn("PRE", !!sd.pre, (v)=>setChSendField(c, "main", m.id, "pre", v));
    pre.title = "trimis înainte de fader (din priza PRE TAP)";
    cell.append(t, on, pre, lv); r2.appendChild(cell);
  }
  // 16 busuri + 8 matrice
  for (const [kind, defs, title] of [["bus", BUS_DEFS, "BUS SENDS"], ["mtx", MTX_DEFS, "MATRIX SENDS"]]){
    const grid = WP.el("div", "wsndgrid");
    const h = WP.el("div", "whst wsndh", title); box.appendChild(h); box.appendChild(grid);
    for (const b of defs){
      const sd = chSend(w, kind, b.id), rn = routeNode(kind, b.id), st = rn ? rn.nch === 2 : !b.mono;
      const live = sd.on !== false && lvlOf(sd) > -60;
      const cell = WP.el("div", "wsnd" + (live ? " live" : ""));
      const t = WP.el("div", "wsndt"); t.innerHTML = "<b></b><small></small>";
      t.querySelector("b").textContent = b.id.replace("BUS", "B").replace("MTX", "MX"); t.querySelector("small").textContent = (b.name || "") + (st ? " · ST" : "");
      t.title = "deschide " + b.id;
      t.addEventListener("click", ()=>{ loadRoute(kind, b.id); showHome(); });
      const on = WP.obtn("ON", sd.on !== false, (v)=>{ setChSendField(c, kind, b.id, "on", v); cell.classList.toggle("live", v && lvlOf(chSend(workFor(c), kind, b.id)) > -60); });
      // PRE -> POST -> GRP (subgrup: dupa fader, cu pan-ul canalului, la 0 dB)
      const tap = WP.obtn(sd.tap || "PRE", (sd.tap || "PRE") === "PRE", ()=>{
        const cur2 = chSend(workFor(c), kind, b.id), nv = {PRE:"POST", POST:"GRP", GRP:"PRE"}[cur2.tap || "PRE"] || "PRE";
        setChSend(c, kind, b.id, cur2.lvl, nv); buildChMain(); });
      tap.classList.add("wtap");
      tap.title = "PRE / POST / GRP (GRP = subgrup: după fader, cu pan-ul canalului, nivel fix 0 dB)";
      const pon = WP.obtn("PRE ON", !!sd.pon, (v)=>setChSendField(c, kind, b.id, "pon", v));
      pon.classList.add("wpon"); pon.title = "IGNORE CHANNEL MUTE (PRE ALWAYS ON): sendul PRE nu se oprește când canalul e pe mute";
      if ((sd.tap || "PRE") !== "PRE") pon.classList.add("ns");
      const lv = WP.wpar(P_LVL, lvlOf(sd), (v)=>{ setLvl(kind, b.id, v); if (typeof sfdrSolo === "function") sfdrSolo(kind, b.id); cell.classList.toggle("live", chSend(workFor(c), kind, b.id).on !== false && v > -60); }, {label:"LEVEL"});
      const btns = WP.el("div", "wsndb"); btns.append(on, tap, pon);
      if (sd.tap === "GRP") lv.classList.add("ns");
      cell.append(t, btns, lv);
      if (st){
        const pr = WP.el("div", "wsndp");
        const pp = WP.wpar(P_PAN, sd.plink ? +(w.pan || 0) : +(sd.pan || 0), (v)=>setChSendField(c, kind, b.id, "pan", v), {label:"PAN"});
        if (sd.plink) pp.classList.add("ns");
        const lk = WP.obtn("LINK", !!sd.plink, (v)=>{ setChSendField(c, kind, b.id, "plink", v); buildChMain(); });
        lk.title = "LINK PAN TO CHANNEL: pan-ul sendului urmează pan-ul canalului";
        pr.append(pp, lk); cell.appendChild(pr);
      }
      grid.appendChild(cell);
    }
  }
  const note = WP.el("p", "note wfxnote", "Ca pe WING: ON e separat de nivel (un send oprit își păstrează nivelul). PRE ia semnalul din priza PRE TAP (implicit PFL: după procesare și inserturi), prin PRE-SEND EQ, apoi prin mute; PRE ON (IGNORE CHANNEL MUTE) îl lasă să treacă și cu canalul pe mute. POST e după fader; GRP e subgrup: după fader, cu pan-ul canalului, la 0 dB. PAN pe send există doar pe busurile / matricele stereo; LINK = urmează pan-ul canalului.");
  box.appendChild(note);
}

/* pagina MAIN a unui bus / main / matrice, ca in WING Edit: PAN (BAL pe stereo),
   WIDTH, apoi sendurile rutei: bus -> MAIN 1–4, bus / main -> MATRIX 1–8 si
   bus -> BUS 1–16. Fiecare cu ON (separat de nivel), PRE / POST si LEVEL. */
function buildRtMain(){
  const box = $("rtMainBox");
  if (!box || !cur || !isRoute(cur)) return;
  box.innerHTML = "";
  const r = cur, kind = r.kind, L = WM.L, rn = routeNode(kind, r.id), stereo = rn ? rn.nch === 2 : !r.mono;
  const P_PAN = L("pan", "PAN", -100, 100, 201, "", 0), P_WID = L("wid", "WIDTH", -150, 150, 61, "%", 100), P_LVL = L("lvl", "LEVEL", -60, 10, 701, "dB", 0);
  const row = (title)=>{ const x = WP.el("div", "wparams wfxrow"); x.appendChild(WP.el("div", "whst", title)); box.appendChild(x); return x; };
  if (kind === "bus" || kind === "mtx"){ // ca in WING Edit: toate canalele care trimit aici, setate odata
    const fr = WP.el("div", "feedbar"), fb = WP.el("button", "libbtn feedbtn", "FEED CONFIGURATION");
    fb.title = "alege canalele și setează-le sendul spre " + r.id + " odată (ON, LEVEL, TAP, PAN LINK)";
    fb.addEventListener("click", ()=>{ if (typeof feedOpen === "function") feedOpen(r); });
    fr.append(fb, WP.el("small", "", (kind === "bus" ? "BUS " : "MATRIX ") + r.id.replace(/^\D+/, "") + ": " + strips.filter(c=>feedLive(chSend(workFor(c), kind, r.id))).length + " canale trimit aici"));
    box.appendChild(fr);
  }
  { // CONFIG, ca in WING Edit: MONO (busmono) si MODE (busmode, din scena)
    const rc = row("CONFIG"), mb = WP.obtn("MONO", !!r.mono, (v)=>{ if (typeof setRouteMono === "function") setRouteMono(r, v); });
    mb.classList.add("rtmono"); mb.title = "MONO: ruta e mono (un singur canal); oprit = stereo, cu BAL și WIDTH";
    rc.appendChild(mb);
    if (kind !== "main") rc.appendChild(WP.el("div", "whst rtmode", "MODE " + (r.mode || "PRE")));
  }
  const r1 = row("PAN");
  r1.appendChild(WP.wpar(P_PAN, +(r.pan || 0), (v)=>{ r.pan = v; const pr = $("panRange"); if (pr) pr.value = v;
    applyRoute(kind, r); if (typeof updateLabels === "function") updateLabels(); if (typeof refreshChain === "function") refreshChain(); }, {label:stereo ? "BAL" : "PAN"}));
  const pw = WP.wpar(P_WID, +(((r.wing || {}).wid) ?? 100), (v)=>{ if (!r.wing) r.wing = {}; r.wing.wid = v; applyRoute(kind, r); });
  if (!stereo){ pw.classList.add("ns"); pw.title = "WIDTH e doar pe rute stereo"; }
  r1.appendChild(pw);
  if (kind === "mtx"){
    box.appendChild(WP.el("p", "note wfxnote", "Matricea e o ieșire: nu trimite mai departe. DIRECT IN e pe pagina INPUT."));
    return;
  }
  const lvlOf = (s)=> s.lvl <= -60 ? -60 : s.lvl;
  const cell = (id, label, sub)=>{
    const s = rsndGet(r, id), live = s.on && s.lvl > -60;
    const c = WP.el("div", "wsnd" + (live ? " live" : "")); c.dataset.id = id;
    const t = WP.el("div", "wsndt"); t.innerHTML = "<b></b><small></small>"; t.querySelector("b").textContent = label; t.querySelector("small").textContent = sub || "";
    const on = WP.obtn("ON", s.on, (v)=>{ rsndSet(r, id, "on", v); buildRtMain(); updateSummary(); });
    const pre = WP.obtn(s.pre ? "PRE" : "POST", s.pre, ()=>{ rsndSet(r, id, "pre", !rsndGet(r, id).pre); buildRtMain(); updateSummary(); });
    pre.classList.add("wtap"); pre.title = "PRE: după procesare și inserturi, înainte de fader · POST: după fader";
    const lv = WP.wpar(P_LVL, lvlOf(s), (v)=>{ rsndSet(r, id, "lvl", v <= -60 ? -144 : v); const z = rsndGet(r, id); c.classList.toggle("live", z.on && z.lvl > -60); updateSummary(); }, {label:"LEVEL"});
    if (!s.on) lv.classList.add("ns");
    const btns = WP.el("div", "wsndb"); btns.append(on, pre);
    c.append(t, btns, lv); return c;
  };
  if (kind === "bus"){
    const r2 = row("MAIN");
    for (const m of MAIN_DEFS) r2.appendChild(cell(m.id, m.id.replace("MAIN", "M"), m.name));
  }
  const grids = [["MATRIX SENDS", MTX_DEFS, (d)=>d.id.replace("MTX", "MX")]];
  if (kind === "bus") grids.push(["BUS -> BUS SENDS", BUS_DEFS.filter(d=>d.id !== r.id), (d)=>d.id.replace("BUS", "B")]);
  for (const [title, defs, lab] of grids){
    box.appendChild(WP.el("div", "whst wsndh", title));
    const grid = WP.el("div", "wsndgrid"); box.appendChild(grid);
    for (const d of defs) grid.appendChild(cell(d.id, lab(d), d.name));
  }
  box.appendChild(WP.el("p", "note wfxnote", "Ca pe WING: ON e separat de nivel (un send oprit își păstrează nivelul). PRE pleacă după procesare și inserturi, înainte de fader; POST după fader și delay."
    + (kind === "bus" ? " Un bus poate trimite în alt bus (nu în el însuși)." : "")));
}
