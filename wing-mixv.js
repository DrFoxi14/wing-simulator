/* wing-mixv.js — MIX VIEW, ca pe WING: privirea de ansamblu a fasiilor din grupa aleasa.
   Pe fiecare coloana: numele, INPUT (sursa, gain, 48V), FILTER, GATE, EQ, DYNAMICS
   (cu graficele mici), INSERT 1 / 2, SENDS, PAN si FADER cu MUTE / SOLO.
   Clic pe un bloc deschide canalul pe pagina lui (ca atingerea blocului pe consola).
   Tab-ul SENDS e vederea "sends on faders" de dinainte. */
const MV = {tab:"mix", grp:"CH1", sig:{}};
const MV_GROUPS = [["CH1", "CH 1–16"], ["CH17", "CH 17–32"], ["CH33", "CH 33–40"], ["AUX", "AUX"], ["BUS1", "BUS 1–8"], ["BUS9", "BUS 9–16"], ["MAINMTX", "MAIN | MTX"]];
function mvItems(){
  const g = MV.grp, chN = (o)=> +o.id.replace(/^\D+/, "");
  if (g === "CH1" || g === "CH17" || g === "CH33"){ const a = +g.slice(2); return strips.filter(c=>c.kind !== "aux" && chN(c) >= a && chN(c) < a + 16); }
  if (g === "AUX") return strips.filter(c=>c.kind === "aux");
  if (g === "BUS1") return busState.slice(0, 8);
  if (g === "BUS9") return busState.slice(8, 16);
  return [...mainState, ...mtxState];
}
function mvTab(t){
  MV.tab = t === "sends" ? "sends" : "mix";
  document.querySelectorAll("#mvTabs [data-mv]").forEach(b=>b.classList.toggle("on", b.dataset.mv === MV.tab));
  const mc = $("mixvCard"), sc = $("sendsCard");
  if (mc) mc.style.display = MV.tab === "mix" ? "" : "none";
  if (sc) sc.style.display = MV.tab === "sends" ? "" : "none";
  if (MV.tab === "mix") buildMixView();
  if (typeof sofSync === "function") sofSync(); // BUS SOF -> SOLO doar in SENDS
}
function mvOpen(o, tab){
  if (isRoute(o)) loadRoute(o.kind, o.id); else { loadChannel(o.id); if (typeof surfOnSelect === "function") surfOnSelect(o.id); }
  showHome(); showChTab(tab || "home");
}
function buildMixView(){
  const box = $("mixvBox"); if (!box) return;
  const gb = $("mvGroups");
  if (gb && !gb.childElementCount) for (const [k, t] of MV_GROUPS){
    const b = document.createElement("button"); b.className = "wob"; b.dataset.g = k; b.textContent = t;
    b.addEventListener("click", ()=>{ MV.grp = k; buildMixView(); }); gb.appendChild(b);
  }
  if (gb) gb.querySelectorAll("[data-g]").forEach(b=>b.classList.toggle("on", b.dataset.g === MV.grp));
  box.innerHTML = ""; MV.sig = {};
  const items = mvItems();
  if (!items.length){ box.innerHTML = '<p class="note">Nicio fâșie în grupa asta.</p>'; return; }
  for (const o of items){
    const route = isRoute(o), col = document.createElement("div"); col.className = "mvcol"; col.dataset.id = o.id;
    const blk = (k, tab, title)=>{ const d = document.createElement("div"); d.className = "mvb mv-" + k; d.dataset.k = k; d.title = title;
      d.addEventListener("click", ()=>mvOpen(o, tab)); col.appendChild(d); return d; };
    blk("name", "home", "HOME");
    blk("input", route ? "home" : "input", "INPUT");
    // AUX si rutele n-au FILTER / GATE: loc gol, ca randurile sa ramana aliniate
    const gap = (k)=>{ const d = document.createElement("div"); d.className = "mvb mv-" + k + " none"; col.appendChild(d); };
    if (!route && o.kind !== "aux") blk("flt", "filter", "FILTER"); else gap("flt");
    if (!route && o.kind !== "aux"){ const g = blk("gate", "gate", "GATE"); g.innerHTML = "<b></b><canvas width=\"76\" height=\"30\"></canvas>"; } else gap("gate");
    const e = blk("eq", "eq", "EQ"); e.innerHTML = "<b></b><canvas width=\"76\" height=\"30\"></canvas>";
    const dy = blk("dyn", "dyn", "DYNAMICS"); dy.innerHTML = "<b></b><canvas width=\"76\" height=\"30\"></canvas>";
    blk("ins", "insert", "INSERT");
    blk("snd", "main", "SENDS");
    blk("main", "main", "MAIN · PAN · FADER");
    box.appendChild(col);
  }
  refreshMixView();
}
function mvSig(id, k, v){ const s = JSON.stringify(v); if (MV.sig[id + k] === s) return false; MV.sig[id + k] = s; return true; }
function refreshMixView(){
  const box = $("mixvBox"); if (!box || !box.offsetParent || MV.tab !== "mix") return;
  for (const col of box.querySelectorAll(".mvcol")){
    const id = col.dataset.id, o = anyById(id); if (!o) continue;
    const route = isRoute(o), w = route ? o : workFor(o), W = route ? (o.wing || {}) : wingOf(w);
    const q = (k)=> col.querySelector('[data-k="' + k + '"]');
    const set = (k, html, on)=>{ const d = q(k); if (!d) return; if (html != null && d._h !== html){ d.innerHTML = html; d._h = html; } d.classList.toggle("off", on === false); };
    const c = wingColor(o.col);
    const nm = q("name"); if (nm){ nm.style.background = c; nm.style.color = inkOn(c);
      const h = "<b>" + esc(o.name || o.id) + "</b><small>" + esc(o.id) + "</small>"; if (nm._h !== h){ nm.innerHTML = h; nm._h = h; }
      nm.classList.toggle("sel", !!(cur && cur.id === id)); }
    // INPUT
    if (route) set("input", "<i>IN</i><b>TRIM " + ((+o.trim_db || 0) > 0 ? "+" : "") + (+o.trim_db || 0) + "</b>" + (o.pol ? "<em>Ø</em>" : ""), true);
    else { const src = srcOf(o), se = ioIn(src) || {}, ip = (W && W.inp) || {};
      set("input", "<i>" + esc(src || "—") + (src !== o.source ? " ALT" : "") + "</i><b>" + (se.g == null ? "—" : (se.g > 0 ? "+" : "") + se.g + " dB") + "</b>"
        + (se.vph ? "<em class=\"p48\">48V</em>" : "") + (ip.inv ? "<em>Ø</em>" : "") + (ip.trim ? "<em>T" + (ip.trim > 0 ? "+" : "") + ip.trim + "</em>" : ""), true); }
    // FILTER
    if (q("flt")){ const f = W.flt || {}, on = !!(f.lc || f.hc || f.tf);
      set("flt", "<i>FILTER</i>" + (f.lc ? "<em class=\"on\">LC " + fmtHz(numv(f.lcf, 100)) + "</em>" : "") + (f.hc ? "<em class=\"on\">HC " + fmtHz(numv(f.hcf, 10000)) + "</em>" : "")
        + (f.tf ? "<em class=\"on\">" + esc(WM.TOOL_NAMES[f.mdl || "TILT"] || "TILT") + "</em>" : "") + (on ? "" : "<b>—</b>"), on); }
    // GATE / DYN cu grafic
    for (const [k, slot] of [["gate", "gate"], ["dyn", "dyn"]]){
      const d = q(k), n = W[slot]; if (!d) continue;
      if (!n){ d.querySelector("b").textContent = "—"; d.classList.add("off"); continue; }
      d.querySelector("b").textContent = slotShort(slot, n); d.classList.toggle("off", !n.on);
      if (mvSig(id, k, n)) WM.drawSlotMini(d.querySelector("canvas"), slot, n.mdl, n, !!n.on);
    }
    // EQ cu grafic
    { const d = q("eq"); if (d && W.eq){ const on = WM.eqActive(W.eq);
      d.querySelector("b").textContent = "EQ " + (W.eq.mdl && W.eq.mdl !== "STD" ? W.eq.mdl : ""); d.classList.toggle("off", !on);
      if (mvSig(id, "eq", W.eq)) WP.drawEqW(d.querySelector("canvas"), {flt:{}, eq:W.eq}, {mini:true, on}); } }
    // INSERT 1 / 2
    { const cfg = insCfgOf(id) || {}, parts = [];
      for (const n of Object.keys(cfg).sort()){ const x = cfg[n], k = slotNum(x.fx), am = n === "2" && !route && amixModeOf(x);
        const lab = insShort(o, n), m = am ? "AUTO " + am : k ? x.fx + " " + ((fxRack[k] || {}).model || "") : "—";
        parts.push("<em class=\"" + ((am || k) && x.on ? "on" : "") + "\">" + esc(lab) + " " + esc(m) + "</em>"); }
      set("ins", parts.join(""), parts.some(p=>p.includes('class="on"'))); }
    // SENDS
    { let n = 0;
      if (route){ for (const v of [...Object.values(o.mtxSends || {}), ...Object.values(o.mainSends || {}), ...Object.values(o.busSends || {})]) if (v != null && v !== "-inf" && v > -60) n++; }
      else { const es = effChSends(w); for (const kind of ["bus", "mtx"]) for (const s of Object.values(es[kind])) if (!(s.lvl === "-inf" || s.lvl <= -60) && s.on !== false) n++; }
      set("snd", "<i>SENDS</i><b>" + (n ? n + " active" : "—") + "</b>", n > 0); }
    // MAIN
    { const f = (w.fader_db === "-inf") ? -60 : +(w.fader_db ?? 0), p = +(w.pan ?? 0);
      const pan = p === 0 ? "C" : (p < 0 ? "L" : "R") + Math.abs(p);
      set("main", "<i>PAN " + pan + "</i><b>" + (f <= -60 ? "−oo" : (f > 0 ? "+" : "") + f.toFixed(1)) + " dB</b>"
        + "<span><em class=\"" + (w.muted ? "mute" : "") + "\">MUTE</em><em class=\"" + (w.solo ? "solo" : "") + "\">SOLO</em></span>", !w.muted); }
  }
}
setInterval(refreshMixView, 600);
function initMixView(){
  const t = $("mvTabs"); if (!t || t._w) return; t._w = 1;
  t.querySelectorAll("[data-mv]").forEach(b=>b.addEventListener("click", ()=>mvTab(b.dataset.mv)));
  mvTab(MV.tab);
}
