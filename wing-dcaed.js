/* wing-dcaed.js — DCA / MUTE GROUPS ca pe WING: alegi grupul, ii dai nume, culoare,
   iconita, LED, MUTE si bifezi membrii (CH, AUX, BUS, MAIN, MTX) dintr-un singur ecran.
   Membrii se scriu in fasii (dcaIds / mgIds), deci intra in SAVE ca tag-uri #D / #M. */
const GRP = {kind:"dca", sel:"DCA1"};
const GRP_MEM = [["CH 1–40", "CH", 40], ["AUX 1–8", "AUX", 8], ["BUS 1–16", "BUS", 16], ["MAIN 1–4", "MAIN", 4], ["MTX 1–8", "MTX", 8]];
function grpObj(){ return GRP.kind === "dca" ? dcas.find(d=>d.id === GRP.sel) : mgrps.find(m=>m.id === GRP.sel); }
function grpField(){ return GRP.kind === "dca" ? "dcaIds" : "mgIds"; }
function grpIdsOf(o){
  const w = isRoute(o) ? o : workFor(o), f = grpField();
  return Array.isArray(w[f]) ? w[f] : [];
}
function grpIsMember(o){ return grpIdsOf(o).includes(GRP.sel); }
function grpSetMember(o, on){
  const f = grpField(), pre = GRP.kind === "dca" ? 3 : 2;
  const ids = grpIdsOf(o).filter(x=>x !== GRP.sel); if (on) ids.push(GRP.sel);
  ids.sort((a, b)=>a.slice(pre) - b.slice(pre));
  if (isRoute(o)){ o[f] = ids; applyRoute(o.kind, o); }
  else { setChField(o, f, ids); applyChannel(o); }
}
function grpRefreshAll(){
  if (typeof buildSurface === "function") buildSurface();
  if (typeof buildRouteBank === "function") buildRouteBank("main");
  if (cur){ buildDcaGrid(); buildMgGrid(); }
  buildMgrpPanel(); if (typeof updateSummary === "function" && cur) updateSummary();
  if (typeof syncMuteSoloUI === "function") syncMuteSoloUI();
}
function openGroupEdit(id){
  if (id){ GRP.kind = /^MG/.test(id) ? "mg" : "dca"; GRP.sel = id; }
  showView("groups"); buildGroupEdit();
}
function buildGroupEdit(){
  const box = $("grpBox"); if (!box) return;
  box.innerHTML = "";
  if (!grpObj()) GRP.sel = GRP.kind === "dca" ? "DCA1" : "MG1";
  const g = grpObj(); if (!g) return;
  // tab-uri DCA / MUTE GROUPS
  const tabs = document.createElement("div"); tabs.className = "mvtabs";
  for (const [k, t] of [["dca", "DCA 1–16"], ["mg", "MUTE GROUPS 1–8"]]){
    const b = document.createElement("button"); b.className = "wob" + (GRP.kind === k ? " on" : ""); b.textContent = t; b.dataset.gk = k;
    b.addEventListener("click", ()=>{ if (GRP.kind !== k){ GRP.kind = k; GRP.sel = k === "dca" ? "DCA1" : "MG1"; } buildGroupEdit(); });
    tabs.appendChild(b);
  }
  box.appendChild(tabs);
  // grupurile, ca fasii cu scribble
  const row = document.createElement("div"); row.className = "grpsel";
  for (const x of (GRP.kind === "dca" ? dcas : mgrps)){
    const b = document.createElement("button"); b.className = "grpb" + (x.id === GRP.sel ? " on" : "") + (x.muted ? " mut" : ""); b.dataset.id = x.id;
    const n = GRP.kind === "dca" ? dcaMembers(x).length : [...strips.filter(c=>mgIdsOf(workFor(c)).includes(x.id)), ...allRoutes().filter(r=>mgIdsOf(r).includes(x.id))].length;
    b.innerHTML = GRP.kind === "dca" ? scribHTML(wingColor(x.col), x.name || x.id, x.id, x.led, x.icon) : '<div class="scrib mg"><div class="nm">' + esc(x.name) + '</div><div class="id">' + esc(x.id.replace("MG", "MGRP ")) + "</div></div>";
    const c = document.createElement("small"); c.textContent = n ? n + " fășii" : "—"; b.appendChild(c);
    b.addEventListener("click", ()=>{ GRP.sel = x.id; buildGroupEdit(); });
    row.appendChild(b);
  }
  box.appendChild(row);
  // setarile grupului selectat
  const ed = document.createElement("div"); ed.className = "grped";
  const hd = document.createElement("div"); hd.className = "grphd";
  const t = document.createElement("b"); t.textContent = GRP.kind === "dca" ? g.id : g.id.replace("MG", "MUTE GROUP ");
  const nm = document.createElement("label"); nm.className = "lyname"; nm.innerHTML = "<small>NAME</small>";
  const ni = document.createElement("input"); ni.id = "grpName"; ni.maxLength = 16; ni.spellcheck = false; ni.value = g.name || ""; nm.appendChild(ni);
  ni.addEventListener("input", ()=>{ g.name = ni.value; });
  ni.addEventListener("change", ()=>{ g.name = ni.value.trim(); grpRefreshAll(); buildGroupEdit(); $("status").textContent = g.id + " · NAME: " + (g.name || "—"); });
  const mute = document.createElement("button"); mute.className = "wob grpmute" + (g.muted ? " on" : ""); mute.textContent = "MUTE";
  mute.addEventListener("click", ()=>{
    if (GRP.kind === "dca"){ g.muted = !g.muted; applyDcas(); } else setMgrpMute(g.id, !g.muted);
    grpRefreshAll(); buildGroupEdit();
  });
  hd.append(t, nm);
  if (GRP.kind === "dca"){
    const led = document.createElement("button"); led.className = "wob" + (g.led !== false ? " on" : ""); led.textContent = "LED";
    led.title = "scribble light aprins / stins"; led.addEventListener("click", ()=>{ g.led = g.led === false; grpRefreshAll(); buildGroupEdit(); });
    const sp = document.createElement("button"); sp.className = "wob" + (typeof dcaSpill !== "undefined" && dcaSpill === g.id ? " on" : ""); sp.textContent = "SPILL";
    sp.addEventListener("click", ()=>{ setSpill(dcaSpill === g.id ? null : g.id); buildGroupEdit(); });
    hd.append(led, sp);
  }
  hd.appendChild(mute);
  const sp2 = document.createElement("span"); sp2.className = "sp"; hd.appendChild(sp2);
  const clr = document.createElement("button"); clr.className = "wob"; clr.textContent = "UNASSIGN"; clr.title = "UNASSIGN: scoate toți membrii grupului (Remove all selected channels?)";
  clr.addEventListener("click", async ()=>{ // ca in WING Edit: UNASSIGN GROUP? / Remove all selected channels?
    const mem = grpAll().filter(grpIsMember); if (!mem.length) return;
    if (typeof weAsk === "function" && await weAsk(GRP.kind === "dca" ? "UNASSIGN GROUP?" : "UNASSIGN MUTE GROUP?", ["Remove all selected channels?",
      {t:g.id + (g.name ? " · " + g.name : "") + ": " + mem.map(o=>o.id).join(", "), cls:"dim"}], [[null, "CANCEL"], ["yes", "YES"]]) !== "yes") return;
    for (const o of mem) grpSetMember(o, false); grpRefreshAll(); buildGroupEdit();
    $("status").textContent = g.id + ": " + mem.length + " membri scoși.";
  });
  hd.appendChild(clr);
  ed.appendChild(hd);
  if (GRP.kind === "dca"){
    const cp = document.createElement("div"); cp.className = "wcols grpcol";
    WING_COLORS.forEach((hex, i)=>{
      const b = document.createElement("button"); b.textContent = String(i + 1);
      b.style.background = hex; b.style.color = inkOn(hex); b.classList.toggle("on", (g.col || 1) === i + 1);
      b.addEventListener("click", ()=>{ g.col = i + 1; grpRefreshAll(); buildGroupEdit(); });
      cp.appendChild(b);
    });
    ed.appendChild(cp);
    const det = document.createElement("details"); det.className = "grpicon"; det.open = !!GRP.iconOpen;
    det.addEventListener("toggle", ()=>{ GRP.iconOpen = det.open; });
    const sm = document.createElement("summary"); sm.textContent = "ICON" + (+g.icon ? " · " + (typeof iconName === "function" ? iconName(+g.icon) : g.icon) : ""); det.appendChild(sm);
    const ip = document.createElement("div"); ip.className = "wicons"; det.appendChild(ip); ed.appendChild(det);
    if (typeof buildIconPick === "function") buildIconPick(ip, g.icon || 0, (n)=>{ g.icon = n; grpRefreshAll(); buildGroupEdit(); });
  }
  box.appendChild(ed);
  // membrii
  const mem = document.createElement("div"); mem.className = "grpmem";
  for (const [lab, pfx, n] of GRP_MEM){
    const sec = document.createElement("div"); sec.className = "grpsec";
    const h = document.createElement("small"); h.textContent = lab; sec.appendChild(h);
    const gr = document.createElement("div"); gr.className = "grpgrid";
    for (let i = 1; i <= n; i++){
      const o = anyById(pfx + i); if (!o) continue;
      const on = grpIsMember(o), b = document.createElement("button");
      b.className = "grpm" + (on ? " on" : ""); b.dataset.id = o.id;
      const nmx = (isRoute(o) ? o.name : workFor(o).name ?? o.name) || "";
      b.innerHTML = "<b></b><span></span>"; b.querySelector("b").textContent = o.id; b.querySelector("span").textContent = nmx;
      if (on && GRP.kind === "dca"){ const hex = wingColor(g.col); b.style.background = hex; b.style.color = inkOn(hex); }
      b.addEventListener("click", ()=>{ grpSetMember(o, !grpIsMember(o)); grpRefreshAll(); buildGroupEdit(); });
      gr.appendChild(b);
    }
    sec.appendChild(gr); mem.appendChild(sec);
  }
  box.appendChild(mem);
  const note = document.createElement("p"); note.className = "note";
  note.textContent = GRP.kind === "dca"
    ? "Clic pe o fășie o pune în DCA sau o scoate. Faderul DCA mută nivelul membrilor, MUTE îi taie. Se salvează în scenă (SAVE) ca tag-urile #D ale fășiilor."
    : "Clic pe o fășie o pune în mute group sau o scoate. MUTE taie toți membrii. Se salvează în scenă (SAVE) ca tag-urile #M ale fășiilor.";
  box.appendChild(note);
}
function grpAll(){
  const out = [];
  for (const [, pfx, n] of GRP_MEM) for (let i = 1; i <= n; i++){ const o = anyById(pfx + i); if (o) out.push(o); }
  return out;
}
