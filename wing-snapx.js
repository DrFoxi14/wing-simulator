/* wing-snapx.js — EXPORT .snap: scena incarcata + tot ce ai schimbat in
   simulator, intr-un FISIER NOU (originalul nu se atinge niciodata).

   Regula: se scrie doar ce s-a schimbat fata de cum a fost citita scena.
   O cheie neschimbata ramane exact cum era in fisier (aceeasi valoare,
   acelasi tip), deci un export fara editari e identic cu originalul.
   Se schimba: fadere, mute, pan, culori, nume, FILTER / GATE / EQ / DYNAMICS
   (si modelul), ordinea procesarii, inserturile, INPUT (trim, Ø, BAL, delay,
   sursa MAIN / ALT), sendurile, DCA-urile (tag-urile #Dn), busurile /
   matricele / mainurile, rack-ul FX, ROUTING-ul (io.in / io.out / ALT SW). */

let sceneRaw = null;    // JSON-ul .snap-ului incarcat (null la scena incorporata)
let sceneBase = null;   // ce a citit simulatorul din el la LOAD (pentru comparatie)

function snapKeep(text, parsed, routes){
  sceneRaw = JSON.parse(text);
  const ae = sceneRaw.ae_data || {};
  sceneBase = {strips:JSON.parse(JSON.stringify(parsed)), routes:JSON.parse(JSON.stringify(routes)),
    io:parseIo(ae), dcas:parseDcas(sceneRaw), mgrps:parseMgrps(sceneRaw), mon:parseMonCfg(ae), talk:parseTalk(ae), rta:parseRta(ae), mtr:parseMtr(ae), scope:parseScope(ae), mainlink:parseMainLink(ae), cons:parseCons(sceneRaw), rec:parseRecCfg(ae), play:parsePlayCfg(ae), surf:parseSurf(sceneRaw), safes:parseSafes(sceneRaw), wlive:parseWlive(ae), rtav:parseRtav(sceneRaw), dcamgrp:!(ae.cfg && ae.cfg.dcamgrp === false), layers:parseLayers(sceneRaw) || defaultLayers()};
}
/* straturile WING Edit (wedit_layer): 96 locuri pe strat; AUX n = CH 40+n,
   MAIN n = BUS 16+n, MTX n = BUS 20+n; locurile goale sunt OFF */
function sxLayerEntry(id){
  const m = /^(CH|AUX|BUS|MAIN|MTX|DCA)(\d+)$/.exec(id || ""); if (!m) return {type:"OFF", i:0, dst:1};
  const n = +m[2];
  if (m[1] === "AUX") return {type:"CH", i:40 + n, dst:1};
  if (m[1] === "MAIN") return {type:"BUS", i:16 + n, dst:1};
  if (m[1] === "MTX") return {type:"BUS", i:20 + n, dst:1};
  return {type:m[1], i:n, dst:1};
}
function sxLayers(d){
  if (sxEq(layers, sceneBase.layers)) return;
  const old = (d.wedit_layer && typeof d.wedit_layer === "object") ? d.wedit_layer : {sel:1};
  const w = {};
  for (const k of Object.keys(old)) if (!/^\d+$/.test(k)) w[k] = old[k];
  layers.forEach((L, i)=>{
    const prev = old[String(i + 1)] || {}, o = {};
    for (const k of Object.keys(prev)) if (!/^\d+$/.test(k)) o[k] = prev[k];
    if (!("ofs" in o)) o.ofs = 0;
    o.name = L.name;
    for (let j = 1; j <= 96; j++) o[String(j)] = sxLayerEntry(L.items[j - 1]);
    w[String(i + 1)] = o;
  });
  if (+w.sel > layers.length) w.sel = 1;
  d.wedit_layer = w;
}
function snapForget(){ sceneRaw = null; sceneBase = null; }

const sxEq = (a, b)=> JSON.stringify(a) === JSON.stringify(b);
/* valoarea noua cu tipul din fisier ("24" ramane text, 24 ramane numar) */
function sxTyped(old, v){
  if (typeof old === "number" && typeof v === "string" && v.trim() !== "" && Number.isFinite(+v)) return +v;
  if (typeof old === "string" && typeof v === "number") return String(v);
  if (typeof old === "boolean" && typeof v !== "boolean") return !!v;
  return v;
}
/* scrie in dst cheile din cur care difera de base (ce citise simulatorul) */
function sxMerge(dst, cur, base){
  if (!cur || typeof cur !== "object") return dst;
  base = base || {};
  for (const [k, v] of Object.entries(cur)){
    if (sxEq(v, base[k])) continue;
    if (v && typeof v === "object" && !Array.isArray(v)){
      if (!dst[k] || typeof dst[k] !== "object") dst[k] = {};
      sxMerge(dst[k], v, base[k] || {});
    } else dst[k] = sxTyped(dst[k], v);
  }
  return dst;
}
/* un nod de procesare (eq, dyn...): acelasi model -> doar cheile schimbate;
   alt model -> nodul nou intreg (parametrii modelului nou) */
function sxNode(o, key, cur, base){
  if (!cur) return;
  if (!o[key] || typeof o[key] !== "object") o[key] = {};
  if (cur.mdl !== undefined && base && cur.mdl !== base.mdl){
    const keep = {}; for (const [k, v] of Object.entries(cur)) keep[k] = sxTyped(o[key][k], v);
    o[key] = keep; return;
  }
  sxMerge(o[key], cur, base);
}
const sxFdr = (v)=> (v === "-inf" || v == null || !Number.isFinite(+v) || +v <= -60) ? -144 : +v; // jos de tot (−oo in simulator) = -inf pe WING
function sxSet(o, k, cur, base){ if (!sxEq(cur, base)) o[k] = sxTyped(o[k], cur); }
function sxConn(src){ const p = srcParts(src); return p ? {grp:p.grp, in:p.n} : {grp:"OFF", in:1}; }
/* tag-urile cu DCA-uri: "#D1,Cor" -> scoate #Dn si pune DCA-urile curente */
function sxTags(tags, dcaIds, mgIds){
  const rest = String(tags || "").split(",").map(t=>t.trim()).filter(t=>t && !/^#D\d+$/.test(t) && !(mgIds && /^#M\d+$/.test(t)));
  const mg = mgIds ? mgIds.map(id=>"#M" + id.replace(/\D/g, "")) : [];
  return [...(dcaIds || []).map(id=>"#D" + id.replace(/\D/g, "")), ...mg, ...rest].join(",");
}
/* etichetele unei fasii: DCA-uri (#Dn) si MUTE GROUPS (#Mn), doar daca s-au schimbat */
function sxTagsFor(o, id, dcC, mgC, utC){
  const dcB = sceneBase.dcas.filter(x=>(x.members || []).includes(id)).map(x=>x.id);
  const mgB = (sceneBase.mgrps || []).filter(x=>(x.members || []).includes(id)).map(x=>x.id);
  const dch = !sxEq([...dcC].sort(), [...dcB].sort()), mch = !sxEq([...mgC].sort(), [...mgB].sort());
  const uch = utC != null && utC !== userTagsOf(o.tags); // TAGS scrise de utilizator
  if (!dch && !mch && !uch) return;
  const src = uch ? [...String(o.tags || "").split(",").map(t=>t.trim()).filter(t=>/^#M\d+$/.test(t)), ...String(utC).split(",")].join(",") : o.tags;
  o.tags = sxTags(src, dch || mch || uch ? dcC : dcB, mch ? mgC : null);
}
function sxSends(o, eff, base){
  /* eff / base: {bus:{BUS1:{lvl, tap, on, pan, plink}}, mtx:{MTX1:...}, main:{MAIN1:{lvl, on}}}
     se scrie fiecare camp doar daca s-a schimbat (ON, nivel, PRE / POST, PAN, LINK) */
  const lvN = (x)=> (x === "-inf" || x == null || +x <= -60) ? -144 : +x;
  // ON se compara asa cum e (nu legat de nivel): un send ON la -oo ridicat si apoi oprit trebuie sa iasa OFF, nu ON la noul nivel
  const norm = (x)=> x ? {on:x.on !== false, lvl:lvN(x.lvl), tap:x.tap || "PRE", pan:+(x.pan || 0), plink:!!x.plink, pon:!!x.pon}
    : {on:false, lvl:-144, tap:"PRE", pan:0, plink:false, pon:false};
  const put = (s, k, a, b, v)=>{ if (!sxEq(a, b)) s[k] = sxTyped(s[k], v); };
  if (!o.send) o.send = {};
  for (const [kind, pre, key] of [["bus", "BUS", (n)=>n], ["mtx", "MTX", (n)=>"MX" + n]]){
    const ids = new Set([...Object.keys(eff[kind] || {}), ...Object.keys((base || {})[kind] || {})]);
    for (const id of ids){
      const a = norm((eff[kind] || {})[id]), b = norm(((base || {})[kind] || {})[id]);
      if (sxEq(a, b)) continue;
      const k = key(id.slice(pre.length)), s = o.send[k] || (o.send[k] = {});
      put(s, "on", a.on, b.on, a.on);
      if (a.lvl > -144) put(s, "lvl", a.lvl, b.lvl, a.lvl);
      put(s, "mode", a.tap, b.tap, a.tap);
      put(s, "pan", a.pan, b.pan, a.pan);
      put(s, "plink", a.plink, b.plink, a.plink);
      put(s, "pon", a.pon, b.pon, a.pon);
    }
  }
  if (!o.main) o.main = {};
  const ids = new Set([...Object.keys(eff.main || {}), ...Object.keys((base || {}).main || {})]);
  for (const id of ids){
    const nm = (x)=> x ? {on:x.on !== false, lvl:lvN(x.lvl), pre:!!x.pre} : {on:false, lvl:-144, pre:false};
    const a = nm((eff.main || {})[id]), b = nm(((base || {}).main || {})[id]);
    if (sxEq(a, b)) continue;
    const k = id.replace(/\D/g, ""), s = o.main[k] || (o.main[k] = {});
    put(s, "on", a.on, b.on, a.on);
    if (a.lvl > -144) put(s, "lvl", a.lvl, b.lvl, a.lvl);
    put(s, "pre", a.pre, b.pre, a.pre);
  }
}
function buildSnapExport(){
  if (!sceneRaw || !sceneBase) return null;
  const d = JSON.parse(JSON.stringify(sceneRaw)), ae = d.ae_data || (d.ae_data = {});
  const baseOf = (id)=> sceneBase.strips.find(x=>x.id === id);
  // AUTOMIX X / Y (cfg/amix)
  if (ae.cfg && ae.cfg.amix && typeof amixCfg !== "undefined"){ ae.cfg.amix.x = sxTyped(ae.cfg.amix.x, !!amixCfg.x); ae.cfg.amix.y = sxTyped(ae.cfg.amix.y, !!amixCfg.y); }
  /* ---- canale si AUX */
  for (const c of strips){
    const isAux = c.kind === "aux", n = c.id.replace(/\D/g, ""), o = (ae[isAux ? "aux" : "ch"] || {})[n];
    const b = baseOf(c.id); if (!o || !b) continue;
    const w = workFor(c), W = wingOf(w), BW = b.wing || {};
    sxSet(o, "fdr", sxFdr(w.fader_db), sxFdr(b.fader_db));
    sxSet(o, "pan", +(w.pan || 0), +(b.pan || 0));
    sxSet(o, "mute", !!w.muted, !!b.muted);
    if ("solosafe" in o) sxSet(o, "solosafe", !!w.solosafe, !!b.solosafe); // SOLO SAFE
    if ("clink" in o) sxSet(o, "clink", !!c.clink, !!b.clink); // LINK
    if ("led" in o) sxSet(o, "led", w.led !== false, b.led !== false); // scribble light
    sxSet(o, "col", c.ocol ?? c.col ?? 1, b.ocol ?? b.col ?? 1);
    sxSet(o, "icon", +(c.oicon ?? c.icon ?? 0), +(b.oicon ?? b.icon ?? 0)); // ICONITA
    { const on = c.oname ?? c.name, bn = b.oname ?? b.name; if ((on || "") !== (bn || "")) o.name = on || ""; }
    if ("wid" in o) sxSet(o, "wid", +(W.wid ?? 100), +(BW.wid ?? 100));
    if (!isAux){
      for (const k of ["flt", "gate", "gatesc", "eq", "dyn", "dynsc", "dynxo"]) sxNode(o, k, W[k], BW[k]);
      sxSet(o, "proc", W.proc || "GEDI", BW.proc || "GEDI");
      // sendurile PRE: priza, PRE-SEND EQ, TAP WIDTH
      if (W.ptap || "ptap" in o) sxSet(o, "ptap", W.ptap || "PFL", BW.ptap || "PFL");
      if (W.peq) sxNode(o, "peq", W.peq, BW.peq);
      if (W.tapwid != null) sxSet(o, "tapwid", +W.tapwid, +(BW.tapwid ?? 100));
    } else {
      sxNode(o, "eq", W.eq, BW.eq);
      const dy = Object.assign({}, W.dyn || {}), bd = Object.assign({}, BW.dyn || {}); delete dy.mdl; delete bd.mdl; // AUX: dinamica fixa
      if (!o.dyn) o.dyn = {}; sxMerge(o.dyn, dy, bd);
    }
    for (const [n2, key] of [["1", "preins"], ["2", "postins"]]){
      const x = (W.ins || {})[n2], y = (BW.ins || {})[n2]; if (!x || sxEq(x, y)) continue;
      if (!o[key]) o[key] = {}; o[key].ins = x.fx || "NONE"; o[key].on = !!x.on;
      if (key === "postins" && (x.mode || (y && y.mode) || "mode" in o[key])) o[key].mode = x.mode || "FX"; // AUTOMIX: AUTO_X / AUTO_Y
      if (key === "postins" && (x.w || (y && y.w) || "w" in o[key])) o[key].w = +x.w || 0;
    }
    // INPUT
    if (!o.in) o.in = {};
    if (W.inp){ if (!o.in.set) o.in.set = {}; const ib = Object.assign({}, BW.inp || {}), ic = Object.assign({}, W.inp);
      delete ib.alt; delete ic.alt; sxMerge(o.in.set, ic, ib); }
    if (!o.in.conn) o.in.conn = {};
    if ((c.source || null) !== (b.source || null)){ const x = sxConn(c.source); o.in.conn.grp = x.grp; o.in.conn.in = x.in; }
    const altC = (W.inp || {}).alt || null, altB = (BW.inp || {}).alt || null;
    if (altC !== altB){ const x = sxConn(altC); o.in.conn.altgrp = x.grp; o.in.conn.altin = x.in; }
    // sendurile si DCA-urile
    sxSends(o, effChSends(w), b.sends || {bus:{}, mtx:{}, main:{}});
    sxTagsFor(o, c.id, (w.dcaIds || []).slice(), mgIdsOf(w).slice(), c.utags ?? w.utags);
  }
  /* ---- busuri, matrice, mainuri */
  for (const [kind, st] of [["bus", busState], ["mtx", mtxState], ["main", mainState]]){
    for (const r of st){
      const n = r.id.replace(/\D/g, ""), o = (ae[kind] || {})[n], b = (sceneBase.routes[kind] || []).find(x=>x.id === r.id);
      if (!o || !b) continue;
      sxSet(o, "fdr", sxFdr(r.fader_db), sxFdr(b.fader_db));
      sxSet(o, "pan", +(r.pan || 0), +(b.pan || 0));
      sxSet(o, "mute", !!r.muted, !!b.muted);
      sxSet(o, "col", r.col || 1, b.col || 1);
      sxSet(o, "icon", +r.icon || 0, +b.icon || 0);
      if ("led" in o) sxSet(o, "led", r.led !== false, b.led !== false);
      if ("busmono" in o || r.mono) sxSet(o, "busmono", !!r.mono, !!b.mono); // MONO
      if ((r.name || r.id) !== (b.name || b.id)) o.name = r.name || "";
      for (const k of ["eq", "dyn", "dynsc", "dynxo"]) sxNode(o, k, (r.wing || {})[k], (b.wing || {})[k]);
      if ("wid" in o) sxSet(o, "wid", +((r.wing || {}).wid ?? 100), +((b.wing || {}).wid ?? 100));
      for (const [n2, key] of [["1", "preins"], ["2", "postins"]]){
        const x = ((r.wing || {}).ins || {})[n2], y = ((b.wing || {}).ins || {})[n2]; if (!x || sxEq(x, y)) continue;
        if (!o[key]) o[key] = {}; o[key].ins = x.fx || "NONE"; o[key].on = !!x.on;
      }
      if (!o.in) o.in = {}; if (!o.in.set) o.in.set = {};
      sxSet(o.in.set, "trim", +(r.trim_db || 0), +(b.trim_db || 0));
      sxSet(o.in.set, "bal", +(r.bal_db || 0), +(b.bal_db || 0));
      sxSet(o.in.set, "inv", !!r.pol, !!b.pol);
      if (r.dly && b.dly && "dly" in o){ // OUT DELAY: ON, MODE si valoarea, ca in scena
        const dl = o.dly, bd = b.dly;
        sxSet(dl, "on", !!r.dly.on, !!bd.on); sxSet(dl, "mode", r.dly.mode, bd.mode);
        sxSet(dl, "dly" in dl || !("m" in dl) ? "dly" : "m", +(+r.dly.v).toFixed(3), +(+bd.v).toFixed(3));
      } else if (+(r.delay_ms || 0) !== +(b.delay_ms || 0)){
        const dl = o.dly || (o.dly = {}), ms = +(r.delay_ms || 0), mode = dl.mode || "MS";
        dl.on = ms > 0;
        const v = mode === "MS" ? ms : mode === "SMP" ? ms * 48 : mode === "FT" ? ms / 1000 * 343 / 0.3048 : ms / 1000 * 343;
        if ("dly" in dl || !("m" in dl)) dl.dly = +v.toFixed(3); else dl.m = +v.toFixed(3);
      }
      if (kind === "mtx" && o.dir && r.dir){ // DIRECT IN
        const bd = b.dir || {on:false, lvl:-144, inv:false, in:"OFF"};
        sxSet(o.dir, "on", !!r.dir.on, !!bd.on); sxSet(o.dir, "inv", !!r.dir.inv, !!bd.inv);
        sxSet(o.dir, "in", r.dir.in || "OFF", bd.in || "OFF"); sxSet(o.dir, "lvl", +r.dir.lvl, +bd.lvl);
      }
      if (kind !== "mtx"){
        if (!o.send) o.send = {};
        // un send: ON, nivel (pastrat si cand e OFF) si PRE, ca pe WING; scris doar daca s-a schimbat
        const put = (o2, k, id, a, bb, pa, pb, offA, offB)=>{
          if (a === bb && pa === pb && offA === offB) return;
          const s = o2[k] || (o2[k] = {});
          if (a == null || a === "-inf" || a <= -144){ s.on = false; if (offA != null) s.lvl = +offA; } else { s.on = true; s.lvl = +a; }
          s.pre = pa;
        };
        const offR = r.sndOff || {}, offB = b.sndOff || {};
        const ms = new Set([...Object.keys(r.mtxSends || {}), ...Object.keys(b.mtxSends || {}), ...(r.mtxPre || []), ...(b.mtxPre || []),
          ...Object.keys(offR).filter(x=>x.startsWith("MTX")), ...Object.keys(offB).filter(x=>x.startsWith("MTX"))]);
        for (const id of ms){
          const num = id.replace(/\D/g, ""), k = Object.keys(o.send).find(x=>x === "MX" + num) || (kind === "main" && Object.keys(o.send).find(x=>x === num)) || ("MX" + num);
          put(o.send, k, id, (r.mtxSends || {})[id], (b.mtxSends || {})[id], (r.mtxPre || []).includes(id), (b.mtxPre || []).includes(id), offR[id], offB[id]);
        }
        if (kind === "bus"){
          if (!o.main) o.main = {};
          const mn = new Set([...Object.keys(r.mainSends || {}), ...Object.keys(b.mainSends || {}), ...(r.mainPre || []), ...(b.mainPre || []),
            ...Object.keys(offR).filter(x=>x.startsWith("MAIN")), ...Object.keys(offB).filter(x=>x.startsWith("MAIN"))]);
          for (const id of mn) put(o.main, id.replace(/\D/g, ""), id, (r.mainSends || {})[id], (b.mainSends || {})[id],
            (r.mainPre || []).includes(id), (b.mainPre || []).includes(id), offR[id], offB[id]);
          const bs = new Set([...Object.keys(r.busSends || {}), ...Object.keys(b.busSends || {}), ...(r.busPre || []), ...(b.busPre || []),
            ...Object.keys(offR).filter(x=>x.startsWith("BUS")), ...Object.keys(offB).filter(x=>x.startsWith("BUS"))]);
          for (const id of bs){ if (id === r.id) continue;
            put(o.send, id.replace(/\D/g, ""), id, (r.busSends || {})[id], (b.busSends || {})[id],
              (r.busPre || []).includes(id), (b.busPre || []).includes(id), offR[id], offB[id]); }
        }
      }
      sxTagsFor(o, r.id, (r.dcaIds || []).slice(), mgIdsOf(r).slice(), r.utags);
    }
  }
  /* ---- DCA */
  for (const x of dcas){
    const n = x.id.replace(/\D/g, ""), o = (ae.dca || {})[n], b = sceneBase.dcas.find(y=>y.id === x.id); if (!o || !b) continue;
    // in simulator faderul DCA tine -inf ca "-inf" / -60; se scrie doar daca l-ai miscat
    if (fdrNum(x.gain_db) !== fdrNum(dcaDb(b.fader_db))) o.fdr = fdrNum(x.gain_db) <= -60 ? -144 : sxTyped(o.fdr, +fdrNum(x.gain_db));
    sxSet(o, "mute", !!x.muted, !!b.muted);
    if ((x.name || "") !== (b.name || "")) o.name = x.name || "";
    sxSet(o, "col", x.col || 1, b.col || 1);
    if ("icon" in o || +x.icon !== (+b.icon || 0)) sxSet(o, "icon", +x.icon || 0, +b.icon || 0);
    if ("led" in o) sxSet(o, "led", x.led !== false, b.led !== false);
  }
  /* ---- MUTE GROUPS + DCA MUTE GROUPS */
  for (const x of mgrps){
    const n = x.id.replace(/\D/g, ""), b = (sceneBase.mgrps || []).find(y=>y.id === x.id); if (!b) continue;
    if (!ae.mgrp) ae.mgrp = {}; const o = ae.mgrp[n] || (ae.mgrp[n] = {});
    sxSet(o, "mute", !!x.muted, !!b.muted);
    if ((x.name || "") !== (b.name || "")) o.name = x.name || "";
  }
  if (ae.cfg && dcaMuteGroups !== sceneBase.dcamgrp) ae.cfg.dcamgrp = sxTyped(ae.cfg.dcamgrp, dcaMuteGroups);
  /* ---- MONITOR 1 / 2 si SOLO (cfg/mon, cfg/solo) */
  if (ae.cfg && sceneBase.mon){
    for (const k of ["1", "2"]){
      const c = monCfg[k], b = sceneBase.mon[k]; if (!c || !b) continue;
      if (!ae.cfg.mon) ae.cfg.mon = {}; const o = ae.cfg.mon[k] || (ae.cfg.mon[k] = {});
      for (const key of ["lvl", "inv", "pan", "wid", "lim", "dim", "pfldim", "eqbdtrim", "srclvl", "srcmix", "src"]) sxSet(o, key, c[key], b[key]);
      for (const g of ["eq", "dly"]){ const oc = o[g] || (o[g] = {}); for (const key of Object.keys(c[g])) sxSet(oc, key, c[g][key], b[g][key]); }
    }
    const so = ae.cfg.solo || (ae.cfg.solo = {}), sb = (sceneBase.routes && sceneBase.routes.solo) || {};
    for (const key of ["mode", "mon", "mute", "chtap", "bustap", "maintap", "mtxtap", "srcsolo"]) sxSet(so, key, SOLO_CFG[key], sb[key]);
  }
  /* ---- RTA VIEW (ce_data/cfg/rta) */
  if (d.ce_data && d.ce_data.cfg && d.ce_data.cfg.rta && sceneBase.rtav)
    for (const k of ["eqdisp", "eqcol", "cheqtap", "chflttap", "homedisp", "homecol", "hometap"]) sxSet(d.ce_data.cfg.rta, k, rtav[k], sceneBase.rtav[k]);
  /* ---- WING-LIVE (cards/wlive) */
  if (ae.cards && ae.cards.wlive && sceneBase.wlive){
    const w = ae.cards.wlive, B = sceneBase.wlive;
    for (const k of ["sdlink", "autoin", "auto_stop", "auto_play", "auto_rec"]) sxSet(w, k, WLIVE[k], B[k]);
    sxSet(w, "meters", !!WLIVE.meters, !!B.meters);
    [0, 1].forEach((i)=>{ const c = w[String(i + 1)] && w[String(i + 1)].cfg; if (c){ sxSet(c, "rectracks", WLIVE.rectracks[i], B.rectracks[i]); sxSet(c, "playmode", WLIVE.playmode[i], B.playmode[i]); } });
  }
  /* ---- SAFES (ce_data/safes): sirurile de "+" / " " */
  if (d.ce_data && d.ce_data.safes && sceneBase.safes){
    const sf = d.ce_data.safes, B = sceneBase.safes;
    for (const [k] of SAFE_GROUPS) if (typeof sf[k] === "string" && safeStr(safesCfg[k]) !== safeStr(B[k])) sf[k] = safeStr(safesCfg[k]).padEnd(sf[k].length, " ");
    for (const io of ["source", "output"]) for (const [g, fl] of Object.entries(safesCfg[io] || {}))
      if (sf[io] && typeof sf[io][g] === "string" && safeStr(fl) !== safeStr((B[io] || {})[g] || [])) sf[io][g] = safeStr(fl);
    for (const [a] of SAFE_AREA){ const fl = (safesCfg.area || {})[a], bf = (B.area || {})[a];
      if (sf.area && typeof sf.area[a] === "string" && fl && safeStr(fl) !== safeStr(bf || [])) sf.area[a] = safeStr(fl).slice(0, Math.max(sf.area[a].length, fl.length)); }
    for (const k of ["custom", "setup"]) if (typeof sf[k] === "string" && safesCfg[k] && safeStr(safesCfg[k]) !== safeStr(B[k] || [])) sf[k] = safeStr(safesCfg[k]).padEnd(sf[k].length, " ");
  }
  /* ---- SURFACE (ce_data/cfg) */
  if (d.ce_data && d.ce_data.cfg && sceneBase.surf) for (const k of ["soloexcl", "selfsolo", "solofsel", "dcaspill", "sof2solo", "sfdr2solo", "muteovr"]) if (k in d.ce_data.cfg || !!surfCfg[k] !== !!sceneBase.surf[k]) sxSet(d.ce_data.cfg, k, !!surfCfg[k], !!sceneBase.surf[k]);
  /* ---- USB PLAYER (play/repeat) */
  if (ae.play && sceneBase.play) sxSet(ae.play, "repeat", !!PLAYER.repeat, !!sceneBase.play.repeat);
  /* ---- USB RECORDER (rec) */
  if (ae.rec && sceneBase.rec){
    sxSet(ae.rec, "channels", String(recCfg.channels), String(sceneBase.rec.channels));
    sxSet(ae.rec, "resolution", String(recCfg.resolution), String(sceneBase.rec.resolution));
    sxSet(ae.rec, "path", String(recCfg.path || ""), String(sceneBase.rec.path || "")); // REC PATH
  }
  /* ---- METERS (cfg/mtr) */
  if (ae.cfg && sceneBase.mtr){
    const mo = ae.cfg.mtr || (ae.cfg.mtr = {}), mb = sceneBase.mtr;
    for (const k of ["mtrsfc", "mtrpage"]){ const o = mo[k] || (mo[k] = {}); for (const t of Object.keys(MTR_TAPS)) sxSet(o, t, mtrCfg[k][t], mb[k][t]); }
    sxSet(mo, "mainmtr", mtrCfg.mainmtr, mb.mainmtr);
    if (mo.mainpos != null) sxSet(mo, "mainpos", mtrCfg.mainpos, mb.mainpos); // MAIN MTR POS (doar daca scena il are)
    if (sceneBase.scope){ sxSet(mo, "scopesrc", scopeCfg.scopesrc, sceneBase.scope.scopesrc); sxSet(mo, "scopetap", scopeCfg.scopetap, sceneBase.scope.scopetap); }
  }
  if (ae.cfg && sceneBase.mainlink) sxSet(ae.cfg, "mainlink", mainLink, sceneBase.mainlink); // MAIN LINK
  /* ---- RTA (cfg/rta) */
  if (ae.cfg && sceneBase.rta){
    const ro = ae.cfg.rta || (ae.cfg.rta = {});
    for (const k of Object.keys(RTA_DEF)) sxSet(ro, k, rtaCfg[k], sceneBase.rta[k]);
  }
  /* ---- TALKBACK (cfg/talk) */
  if (ae.cfg && sceneBase.talk){
    const tb = sceneBase.talk, to = ae.cfg.talk || (ae.cfg.talk = {});
    sxSet(to, "assign", talkCfg.assign, tb.assign);
    for (const k of ["A", "B"]){
      const c = talkCfg[k], b = tb[k], o = to[k] || (to[k] = {});
      for (const key of ["mode", "mondim", "busdim", "indiv"]) sxSet(o, key, c[key], b[key]);
      for (const d of TALK_DESTS) sxSet(o, d, !!c.dest[d], !!b.dest[d]);
    }
  }
  /* ---- rack-ul FX */
  const fb = (sceneBase.routes.fx || {});
  for (let k = 1; k <= 16; k++){
    const cur = fxRack[k], base = fb[k] || fb[String(k)] || {model:"NONE", p:{}};
    if (!cur || sxEq(cur, base)) continue;
    if (!ae.fx) ae.fx = {};
    const o = ae.fx[String(k)] || (ae.fx[String(k)] = {});
    if (cur.model !== base.model){ const n = {mdl:cur.model}; for (const [pk, v] of Object.entries(cur.p || {})) n[pk] = v; ae.fx[String(k)] = n; }
    else sxMerge(o, cur.p, base.p);
  }
  /* ---- ROUTING */
  const io = ae.io || (ae.io = {});
  if (!!ioState.altsw !== !!sceneBase.io.altsw) io.altsw = !!ioState.altsw;
  if (!!ioState.altovr !== !!sceneBase.io.altovr) io.autoaltovr = sxTyped(io.autoaltovr, !!ioState.altovr); // GLOBAL INPUT SELECT OVERRIDE
  for (const [g, ports] of Object.entries(ioState.in || {})){
    for (const [n, e] of Object.entries(ports || {})){
      const b = ((sceneBase.io.in || {})[g] || {})[n] || {}, o = ((io.in || {})[g] || {})[n]; if (!o) continue;
      if ((e.name || "") !== (b.name || "")) o.name = e.name || "";
      if ((e.col || 1) !== (b.col || 1)) o.col = e.col || 1; // culoarea sursei (LINK)
      if ((+e.icon || 0) !== (+b.icon || 0)) o.icon = +e.icon || 0; // iconita sursei (LINK)
      if (!!e.vph !== !!b.vph) o.vph = sxTyped(o.vph, !!e.vph); // 48V
      if ((e.tags || "") !== (b.tags || "")) o.tags = e.tags || "";
      if ((e.rmt || "OFF") !== (b.rmt || "OFF")) o.rmt = e.rmt || "OFF"; // HA REMOTE
      if (!!e.rcvc !== !!b.rcvc) o.rcvc = sxTyped(o.rcvc, !!e.rcvc);
      if ((e.mode || "M") !== (b.mode || "M")) o.mode = e.mode || "M";
      if (!!e.mute !== !!b.mute) o.mute = !!e.mute;
      if (!!e.pol !== !!b.pol) o.pol = !!e.pol;
      if ("g" in o && e.g != null && b.g != null) sxSet(o, "g", +e.g, +b.g); // GAIN (preamp), din encoderul fasiei
      if (e.osc && o.osc){ const bo = b.osc || {}; for (const k of ["lvl", "mode", "f"]) sxSet(o.osc, k, e.osc[k], bo[k]); } // OSCILATORUL
      if (g === "USR" && o.user){ // USER SIGNAL / USER PATCH
        const eu = e.user || {grp:"OFF", in:1}, bu = b.user || {grp:"OFF", in:1};
        sxSet(o.user, "grp", eu.grp || "OFF", bu.grp || "OFF"); sxSet(o.user, "in", +eu.in || 1, +bu.in || 1);
        if (+n <= 24){ sxSet(o.user, "tap", eu.tap || "PRE", bu.tap || "PRE"); sxSet(o.user, "lr", eu.lr || "L+R", bu.lr || "L+R"); }
      }
    }
  }
  const outGroups = new Set([...Object.keys(ioState.out || {}), ...Object.keys(sceneBase.io.out || {})]);
  for (const g of outGroups){
    const cur = (ioState.out || {})[g] || {}, base = (sceneBase.io.out || {})[g] || {};
    for (const n of new Set([...Object.keys(cur), ...Object.keys(base)])){
      if ((cur[n] || null) === (base[n] || null)) continue;
      const o = ((io.out || {})[g] || {})[n]; if (!o) continue;
      const x = sxConn(cur[n]); o.grp = x.grp; o.in = x.in;
    }
  }
  /* ---- LAYERS (straturile de fadere din WING Edit) */
  sxLayers(d);
  consExport(d); // CONSOLA: lumini, MIDI, DAW, ecran, sistem
  if (typeof ccExport === "function") ccExport(d); // CUSTOM CONTROLS
  if (typeof sectExport === "function") sectExport(d); // straturile consolei (ce_data/layer)
  return d;
}
function exportSnap(){
  const d = buildSnapExport();
  if (!d){ $("status").textContent = "EXPORT .snap: încarcă întâi .snap-ul scenei (LOAD) — scena încorporată nu are fișierul original."; return null; }
  const p = (x)=> String(x).padStart(2, "0"), t = new Date();
  const name = (sceneName || "scena") + "-simulator-" + t.getFullYear() + p(t.getMonth() + 1) + p(t.getDate()) + "-" + p(t.getHours()) + p(t.getMinutes()) + ".snap";
  const txt = JSON.stringify(d), sn = sceneName;
  const said = (where, nm)=>{ $("status").textContent = "exportat " + (nm || name) + where + " — fișier NOU; " + sn + ".snap a rămas neatins."
    + (preset === "reteta" ? " Include și rețeta (preset Rețeta); pentru scena fără ea, treci pe Actual și exportă din nou." : "")
    + " Testează-l pe consolă înainte de slujbă."; };
  if (typeof lfdCur === "function" && lfdCur() && !LFD.need){ // LIBRARY -> WORKING FOLDER: fisierul nou merge in dosarul deschis
    lfdWrite(name, txt, {quiet:true, keep:true}).then((r)=>{ if (r === "ok"){ if (typeof markSaved === "function") markSaved(); said(" în " + lfdPathTxt(), LFD.last); } }); // niciun .snap nu se suprascrie
    return name;
  }
  const blob = new Blob([txt], {type:"application/octet-stream"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  if (typeof markSaved === "function") markSaved(); // LOAD nu mai intreaba de UNSAVED CHANGES
  said("");
  return name;
}
