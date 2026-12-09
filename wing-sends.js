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
  const P_WID = L("wid", "WIDTH", 0, 150, 151, "%", 100);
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
  // MAIN 1-4
  const r2 = row("MAIN");
  for (const m of MAIN_DEFS){
    const sd = chSend(w, "main", m.id), cell = WP.el("div", "wsnd");
    const t = WP.el("div", "wsndt"); t.innerHTML = "<b></b><small></small>";
    t.querySelector("b").textContent = m.id.replace("MAIN", "M"); t.querySelector("small").textContent = m.name || "";
    const on = WP.obtn("ON", sd.on !== false && lvlOf(sd) > -60, (v)=>{ setChSendField(c, "main", m.id, "on", v); if (v && lvlOf(chSend(workFor(c), "main", m.id)) <= -60) setLvl("main", m.id, 0); buildChMain(); });
    const lv = WP.wpar(P_LVL, lvlOf(sd), (v)=>setLvl("main", m.id, v), {label:"LEVEL"});
    cell.append(t, on, lv); r2.appendChild(cell);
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
      const tap = WP.obtn(sd.tap || "PRE", (sd.tap || "PRE") === "PRE", ()=>{
        const cur2 = chSend(workFor(c), kind, b.id), nv = (cur2.tap || "PRE") === "PRE" ? "POST" : "PRE";
        setChSend(c, kind, b.id, cur2.lvl, nv); tap.textContent = nv; tap.setOn(nv === "PRE"); });
      tap.classList.add("wtap");
      const lv = WP.wpar(P_LVL, lvlOf(sd), (v)=>{ setLvl(kind, b.id, v); cell.classList.toggle("live", chSend(workFor(c), kind, b.id).on !== false && v > -60); }, {label:"LEVEL"});
      const btns = WP.el("div", "wsndb"); btns.append(on, tap);
      cell.append(t, btns, lv);
      if (st){
        const pr = WP.el("div", "wsndp");
        const pp = WP.wpar(P_PAN, sd.plink ? +(w.pan || 0) : +(sd.pan || 0), (v)=>setChSendField(c, kind, b.id, "pan", v), {label:"PAN"});
        if (sd.plink) pp.classList.add("ns");
        const lk = WP.obtn("LINK", !!sd.plink, (v)=>{ setChSendField(c, kind, b.id, "plink", v); buildChMain(); });
        lk.title = "pan-ul sendului urmează pan-ul canalului";
        pr.append(pp, lk); cell.appendChild(pr);
      }
      grid.appendChild(cell);
    }
  }
  const note = WP.el("p", "note wfxnote", "Ca pe WING: ON e separat de nivel (un send oprit își păstrează nivelul). PRE ia semnalul după procesare și inserturi, înainte de mute și fader; POST după fader. PAN pe send există doar spre busurile / matricele stereo (ST); LINK îl leagă de pan-ul canalului. Clic pe numele busului îl deschide.");
  box.appendChild(note);
}
