"use strict";
/* BUS / MATRIX FEED CONFIGURATION, ca in WING Edit ("BUS 3 FEED CONFIGURATION"):
   alegi canalele (CH 1-40, AUX 1-8, ALL CH) si ce se face cu sendul lor spre
   busul / matricea asta, toate odata:
   - ON: KEEP / SET OFF / SET ON
   - LEVEL: KEEP / -oo dB / -10 dB / 0 dB / FROM CH FDR (nivelul faderului canalului)
   - TAP: KEEP / PRE / POST / GRP
   - IGNORE CHANNEL MUTE (TAP ONLY): sendul PRE trece si cand canalul e pe MUTE
   - PAN LINK (doar pe busuri / matrice stereo): KEEP / LINK / CH PAN / REVERSED / OFF
   APPLY pune totul; CANCEL nu schimba nimic. Scena .snap se schimba doar la EXPORT. */
const FEED_ROWS = [
  ["on", "ON", [["KEEP", "KEEP"], ["OFF", "SET OFF"], ["ON", "SET ON"], ["CHM", "FROM CH MUTE"]]],
  ["lvl", "LEVEL", [["KEEP", "KEEP"], ["-inf", "-oo dB"], ["-10", "-10 dB"], ["0", "0 dB"], ["FDR", "FROM CH FDR"]]],
  ["tap", "TAP/PRE", [["KEEP", "KEEP"], ["PRE", "PRE"], ["POST", "POST"], ["GRP", "GROUP"]]],
  ["pon", "IGNORE CHANNEL MUTE (TAP ONLY)", [["KEEP", "KEEP"], ["OFF", "SET OFF"], ["ON", "SET ON"]]],
  ["pan", "PAN LINK", [["KEEP", "KEEP"], ["LINK", "LINK"], ["CHPAN", "TO CH PAN"], ["REV", "REVERSED"], ["OFF", "OFF"]]]];
const feedLive = (s)=> s.on !== false && (s.tap === "GRP" || fdrNum(s.lvl) > -60);
const feedLab = (c)=> c.kind === "aux" ? "A" + c.id.slice(3) : c.id.replace("CH", "");
/* pune setarile st pe sendurile canalelor alese; intoarce cate canale s-au schimbat */
function feedApply(r, st){
  const kind = r.kind, id = r.id; let n = 0;
  for (const c of strips){
    if (!st.sel.has(c.id)) continue;
    const s0 = chSend(workFor(c), kind, id), tap = st.tap !== "KEEP" ? st.tap : (s0.tap || "PRE");
    if (st.lvl !== "KEEP" || st.tap !== "KEEP"){
      const w = workFor(c), lvl = st.lvl === "KEEP" ? s0.lvl : st.lvl === "FDR" ? (fdrNum(w.fader_db) <= -60 ? "-inf" : +fdrNum(w.fader_db)) : st.lvl === "-inf" ? "-inf" : +st.lvl;
      setChSend(c, kind, id, lvl, tap);
    }
    if (st.on !== "KEEP") setChSendField(c, kind, id, "on", st.on === "CHM" ? !workFor(c).muted : st.on === "ON"); // FROM CH MUTE: ON doar daca canalul nu e pe mute
    if (st.pon !== "KEEP") setChSendField(c, kind, id, "pon", st.pon === "ON");
    if (st.pan !== "KEEP" && st.stereo){
      if (st.pan === "LINK") setChSendField(c, kind, id, "plink", true);
      else if (st.pan === "OFF") setChSendField(c, kind, id, "plink", false);
      else { const pp = +(workFor(c).pan || 0); setChSendField(c, kind, id, "plink", false); setChSendField(c, kind, id, "pan", st.pan === "REV" ? (pp ? -pp : 0) : pp); } // TO CH PAN / REVERSED
    }
    n++;
  }
  if (typeof updateSummary === "function") updateSummary();
  if (typeof buildRtMain === "function" && cur && cur.id === id) try{ buildRtMain(); }catch(_){}
  if (typeof mixvRefresh === "function") try{ mixvRefresh(); }catch(_){}
  return n;
}
function feedOpen(r){
  if (!r || (r.kind !== "bus" && r.kind !== "mtx")) return;
  const kind = r.kind, id = r.id, rn = typeof routeNode === "function" ? routeNode(kind, id) : null;
  const st = {sel:new Set(), on:"KEEP", lvl:"KEEP", tap:"KEEP", pon:"KEEP", pan:"KEEP", stereo:rn ? rn.nch === 2 : !r.mono};
  const E = (t, c, x)=>{ const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const ov = E("div", "wedlg"), box = E("div", "wedlg-box feedbox"), body = E("div", "wedlg-b"), row = E("div", "wedlg-r");
  const num = id.replace(/^\D+/, "");
  box.appendChild(E("div", "wedlg-t", (kind === "bus" ? "BUS" : "MATRIX") + " " + num + " FEED CONFIGURATION" + (r.name ? " · " + r.name : "")));
  // canalele
  const grid = E("div", "feedgrid"), btn = {};
  const paint = ()=>{ for (const [cid, b] of Object.entries(btn)) b.classList.toggle("sel", st.sel.has(cid)); all.classList.toggle("on", st.sel.size === strips.length); cnt.textContent = st.sel.size + " canale alese"; };
  for (const c of strips){
    const b = E("button", "feedch"), col = CH_COLOR(c), s = chSend(workFor(c), kind, id);
    b.innerHTML = "<span></span><i></i>"; b.firstChild.textContent = feedLab(c);
    b.style.setProperty("--fc", col); if (feedLive(s)) b.classList.add("live");
    b.title = c.id + (c.name ? " · " + c.name : "") + " → " + id + ": " + (s.on === false ? "OFF" : s.tap === "GRP" ? "GRP" : fdrNum(s.lvl) <= -60 ? "-oo" : (+s.lvl).toFixed(1) + " dB") + " · " + (s.tap || "PRE");
    b.addEventListener("click", ()=>{ if (st.sel.has(c.id)) st.sel.delete(c.id); else st.sel.add(c.id); paint(); });
    btn[c.id] = b; grid.appendChild(b);
  }
  const top = E("div", "feedtop"), all = E("button", "libsc", "ALL CH"), live = E("button", "libsc", "WITH SEND"), none = E("button", "libsc", "CLEAR"), cnt = E("small", "", "");
  all.addEventListener("click", ()=>{ if (st.sel.size === strips.length) st.sel.clear(); else for (const c of strips) st.sel.add(c.id); paint(); });
  live.title = "alege canalele care trimit deja aici"; live.addEventListener("click", ()=>{ st.sel = new Set(strips.filter(c=>feedLive(chSend(workFor(c), kind, id))).map(c=>c.id)); paint(); });
  none.addEventListener("click", ()=>{ st.sel.clear(); paint(); });
  top.append(all, live, none, cnt);
  body.append(top, grid);
  // ce se face
  for (const [k, lab, opts] of FEED_ROWS){
    if (k === "pan" && !st.stereo) continue;
    const rw = E("div", "feedrow"); rw.appendChild(E("b", "", lab));
    const bs = opts.map(([v, t])=>{ const b = E("button", "libsc" + (st[k] === v ? " on" : ""), t); b.dataset.k = k; b.dataset.v = v;
      b.addEventListener("click", ()=>{ st[k] = v; bs.forEach(x=>x.classList.toggle("on", x === b)); }); return b; });
    rw.append(...bs); body.appendChild(rw);
  }
  body.appendChild(E("p", "dim", "KEEP lasă setarea cum e. FROM CH FDR pune nivelul sendului egal cu faderul canalului; FROM CH MUTE pornește sendul doar la canalele care nu sunt pe mute. REVERSED pune panul invers față de canal. IGNORE CHANNEL MUTE merge doar pe sendurile PRE."));
  const done = (apply)=>{
    document.removeEventListener("keydown", key, true); ov.remove();
    if (!apply) return;
    const n = feedApply(r, st), s = document.getElementById("status");
    if (s) s.textContent = "FEED CONFIGURATION " + id + ": " + (n ? n + " canale schimbate." : "niciun canal ales.");
  };
  const key = (e)=>{ if (e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); done(false); } };
  const ca = E("button", "libbtn", "CANCEL"), ap = E("button", "libbtn go", "APPLY");
  ca.dataset.v = ""; ap.dataset.v = "apply";
  ca.addEventListener("click", ()=>done(false)); ap.addEventListener("click", ()=>done(true));
  row.append(ca, ap); box.append(body, row); ov.appendChild(box);
  ov.addEventListener("mousedown", (e)=>{ if (e.target === ov) done(false); });
  document.addEventListener("keydown", key, true);
  document.body.appendChild(ov); paint(); ap.focus();
  return ov;
}
