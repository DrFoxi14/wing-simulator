"use strict";
/* FISIERELE DIN LIBRARY, ca in WING Edit (folderul de lucru: global/ch_presets, global/fx_presets,
   global/routing_presets, global/snapshots):
   - preset de canal: .chn (CH), .aux, .bus, .main, .mtx — "chpreset.11": source_channel, ch_data (nodul fasiei,
     ca in .snap), preins_data / postins_data (FX-ul din fiecare insert, ca nodul ae_data/fx/N);
   - preset de FX: .fx — "fxpreset.11": source_fx_engine, info_text, fx_data (mdl + parametrii);
   - .snap si .snip intra in lista SCENES; un preset vechi de ROUTING (.rout) se incarca doar pe partea
     de rutare (I/O si sursele canalelor), ca pe WING ("Old ROUTING Presets can be loaded as Snapshots").
   Fisierele scrise de aici au si cheia "wingsim" (preset-ul intreg, cu FEED); la citire, fara ea,
   preset-ul se reface din ch_data cu acelasi parser ca la .snap. */
const LF_EXT = {ch:"chn", aux:"aux", bus:"bus", main:"main", mtx:"mtx"};
const LF_KIND = {chn:"ch", ch:"ch", aux:"aux", bus:"bus", main:"main", mtx:"mtx"};
const LF_SEC = {CH:"ch", AUX:"aux", BUS:"bus", MAIN:"main", MTX:"mtx"};
const LF_BAD = new Set(["__proto__", "constructor", "prototype"]);
const lfClone = (v)=> v == null ? v : JSON.parse(JSON.stringify(v));
const lfExtOf = (fn)=>{ const m = /\.([a-z0-9]+)$/i.exec(String(fn || "")); return m ? m[1].toLowerCase() : ""; };
const lfBase = (fn)=> String(fn || "").replace(/^.*[\\/]/, "").replace(/\.[^.]*$/, "").trim();
/* cheile din fisier nu pot atinge prototipurile (un fisier e date, nu cod) */
function lfSafe(v){
  if (Array.isArray(v)) return v.map(lfSafe);
  if (!v || typeof v !== "object") return v;
  const o = {}; for (const [k, x] of Object.entries(v)) if (!LF_BAD.has(k)) o[k] = lfSafe(x);
  return o;
}
function lfCreator(type){
  const r = (typeof sceneRaw !== "undefined" && sceneRaw) || {}, d = new Date(), z = (n)=>String(n).padStart(2, "0");
  return {type, creator_fw:r.creator_fw || "VERSION_FULL", creator_sn:r.creator_sn || "NO_SERIAL", creator_model:"WING-EDIT",
    creator_version:r.creator_version || "3.1", creator_name:r.creator_name || "WING-SIM",
    created:d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + " " + z(d.getHours()) + ":" + z(d.getMinutes()) + ":" + z(d.getSeconds())};
}
async function lfDownload(obj, name){
  if (typeof lfdWrite === "function" && await lfdWrite(name, JSON.stringify(obj, null, 1))) return; // LIBRARY -> WORKING FOLDER
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], {type:"application/json"}));
  a.download = String(name || "preset").replace(/[\\/:*?"<>|]+/g, "_"); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 3000);
}
const lfSecOf = (o)=> o.kind === "aux" ? "aux" : (typeof isRoute === "function" && isRoute(o)) ? o.kind : "ch";
/* nodul fasiei si FX-urile din inserturi, din scena de acum (ca la EXPORT .snap) */
function libRawOf(o){
  if (!o || typeof buildSnapExport !== "function") return null;
  let snap = null; try{ snap = buildSnapExport(); }catch(_){ snap = null; }
  const ae = snap && snap.ae_data; if (!ae) return null;
  const sec = lfSecOf(o), n = String(o.id).replace(/\D/g, ""), node = (ae[sec] || {})[n]; if (!node) return null;
  const fxOf = (x)=>{ const k = /^FX(\d+)$/.exec((x && x.ins) || ""), f = k && (ae.fx || {})[k[1]]; return f && f.mdl && f.mdl !== "NONE" ? lfClone(f) : {}; };
  return {sec, n:+n, ch_data:lfClone(node), preins_data:fxOf(node.preins), postins_data:fxOf(node.postins)};
}
function lfChFile(name, raw, P){
  const id = (raw.sec === "ch" ? "CH" : raw.sec.toUpperCase()) + "." + raw.n;
  const f = Object.assign(lfCreator("chpreset.11"), {source_channel:id, ch_data:raw.ch_data, preins_data:raw.preins_data || {}, postins_data:raw.postins_data || {}});
  if (P) f.wingsim = {name, data:P};
  return f;
}
function lfFxFile(name, model, p, k){
  const fx = {mdl:model}; for (const [key, v] of Object.entries(p || {})) fx[key] = v;
  return Object.assign(lfCreator("fxpreset.11"), {source_fx_engine:+k || 1, info_text:"", fx_data:fx, wingsim:{name}});
}
/* SAVE FILE: fasia aleasa intr-un fisier .chn / .aux / .bus / .main / .mtx */
function libSaveChFile(name){
  if (!cur) return libStatus("LIBRARY: alege întâi o fâșie.");
  const raw = libRawOf(cur); if (!raw) return libStatus("LIBRARY: încarcă întâi un .snap — fișierul de preset ia fâșia din scenă.");
  const nm = String(name || "").trim() || cur.name || cur.id;
  lfDownload(lfChFile(nm, raw, chSnapshot(cur)), nm + "." + LF_EXT[raw.sec]);
  libStatus("LIBRARY: " + libLabel(cur) + " → „" + nm + "." + LF_EXT[raw.sec] + "” (preset de canal, ca în WING Edit).");
}
function libDownCh(i){
  const x = libRead().ch[i]; if (!x) return;
  if (!x.raw) return libStatus("LIBRARY: „" + x.name + "” e salvat dinainte de fișierele .chn; LOAD-ul pe fâșie, apoi SAVE FILE.");
  lfDownload(lfChFile(x.name, x.raw, x.data), x.name + "." + LF_EXT[x.raw.sec]);
}
function libSaveFxFile(k){
  const s = fxRack[k]; if (!s || s.model === "NONE") return libStatus("FX" + k + " e gol (NONE).");
  const nm = s.model + " FX" + k; lfDownload(lfFxFile(nm, s.model, s.p, k), nm + ".fx");
  libStatus("LIBRARY: FX" + k + " → „" + nm + ".fx”.");
}
function libDownFx(i){ const x = libRead().fx[i]; if (x) lfDownload(lfFxFile(x.name, x.model, x.p, x.slot), x.name + ".fx"); }
/* ch_data din fisier -> preset-ul nostru (ce ar fi dat chSnapshot pe o fasie cu nodul asta) */
function lfTagIds(tags, re, pre){ return String(tags || "").split(",").map(t=>re.exec(t.trim())).filter(Boolean).map(m=>pre + m[1]); }
function lfFx(d){
  if (!d || !d.mdl || d.mdl === "NONE") return null;
  const p = {}; for (const [k, v] of Object.entries(d)) if (k !== "mdl") p[k] = typeof v === "number" ? +v.toFixed(4) : v;
  return {model:String(d.mdl), p};
}
function libPFromRaw(kind, node, pre, post, from){
  node = lfSafe(node || {});
  const tags = {utags:userTagsOf(node.tags), dcaIds:lfTagIds(node.tags, /^#D(\d+)$/, "DCA"), mgIds:lfTagIds(node.tags, /^#M(\d+)$/, "MG")};
  const insFx = {}; [["1", pre], ["2", post]].forEach(([n, d])=>{ const f = lfFx(lfSafe(d)); if (f) insFx[n] = f; });
  if (kind === "ch" || kind === "aux"){
    const c = parseSnap(JSON.stringify({ae_data:{[kind]:{"1":node}}}))[0]; if (!c) return null;
    const W = c.wing || {}, P = {v:1, from:from || (kind === "aux" ? "AUX" : "CH"), kind:"ch"};
    for (const k of ["inp", "flt", "gate", "gatesc", "eq", "dyn", "dynsc", "dynxo", "ins", "peq"]) if (W[k] != null) P[k] = lfClone(W[k]);
    for (const k of ["proc", "ptap", "tapwid"]) if (W[k] != null) P[k] = W[k];
    P.insFx = insFx; P.sends = {};
    for (const [sk, defs] of [["bus", BUS_DEFS], ["mtx", MTX_DEFS], ["main", MAIN_DEFS]]){
      P.sends[sk] = {}; for (const d of defs) P.sends[sk][d.id] = lfClone((c.sends[sk] || {})[d.id]) || {lvl:"-inf", tap:sk === "main" ? "POST" : "PRE"};
    }
    // CUST: numele, culoarea si iconita proprii ale canalului; cu LINK, fasia le ia de la sursa ei (ca pe WING)
    Object.assign(P, {name:c.oname || "", col:c.ocol, icon:+c.oicon || 0, led:c.led !== false, clink:!!c.clink, tags, pan:+c.pan || 0, fdr:c.fader_db, muted:!!c.muted});
    if (W.wid != null) P.wid = W.wid;
    return P;
  }
  const R = parseRoutes({[kind]:{"1":node}}), d = R && R[kind] && R[kind][0]; if (!d) return null;
  const W = d.wing || {}, P = {v:1, from:from || kind.toUpperCase(), kind};
  for (const k of ["inp", "flt", "gate", "gatesc", "eq", "dyn", "dynsc", "dynxo", "ins", "peq"]) if (W[k] != null) P[k] = lfClone(W[k]);
  P.insFx = insFx;
  const bus = kind === "bus";
  P.sends = {mtx:kind === "mtx" ? null : lfClone(d.mtxSends || {}), mtxPre:lfClone(d.mtxPre || []), main:bus ? lfClone(d.mainSends || {}) : null,
    mainPre:lfClone(d.mainPre || []), bus:bus ? lfClone(d.busSends || {}) : null, busPre:lfClone(d.busPre || []), off:lfClone(d.sndOff || {})};
  Object.assign(P, {name:String(node.name || "").trim(), col:node.col || 1, icon:+node.icon || 0, led:node.led !== false, tags,
    pan:+d.pan || 0, fdr:d.fader_db, muted:!!d.muted, rin:{trim_db:d.trim_db ?? null, pol:!!d.pol, bal_db:+d.bal_db || 0, dly:lfClone(d.dly || null)}});
  if (W.wid != null) P.wid = W.wid;
  return P;
}
/* LOAD FILE (preset de canal): fisierul intra in lista LIBRARY; LOAD il pune pe fasie, cu SCOPE si inserturi */
async function libChFromFile(file){
  const nm = lfBase(file.name), ext = lfExtOf(file.name);
  let j = null; try{ j = JSON.parse(await file.text()); }catch(_){ j = null; }
  const bad = async (why)=>{ libStatus("LIBRARY: „" + file.name + "”: " + why + "."); await weAsk("PRESET LOAD ERROR", [file.name, {t:"INVALID FILE", cls:"warn"}, {t:why, cls:"dim"}], [["ok", "OK"]]); };
  if (!j || typeof j !== "object") return bad("nu e un fișier JSON de preset");
  if (j.fx_data && !j.ch_data) return libFxFromFile(file, j);
  if (!j.ch_data || typeof j.ch_data !== "object") return bad("n-are ch_data (nodul canalului)");
  const sc = /^([A-Z]+)\.(\d+)$/i.exec(String(j.source_channel || "")), kind = LF_KIND[ext] || (sc && LF_SEC[sc[1].toUpperCase()]) || "ch";
  const from = sc ? sc[1].toUpperCase() + sc[2] : kind.toUpperCase();
  let P = j.wingsim && j.wingsim.data && j.wingsim.data.kind ? lfSafe(j.wingsim.data) : null;
  if (P && libGroup(P.kind) !== libGroup(kind === "aux" ? "ch" : kind)) P = null;
  if (!P) try{ P = libPFromRaw(kind, j.ch_data, j.preins_data, j.postins_data, from); }catch(err){ return bad("nu-l pot citi (" + err.message + ")"); }
  if (!P) return bad("nodul canalului e gol");
  const raw = {sec:kind, n:sc ? +sc[2] : 1, ch_data:lfSafe(j.ch_data), preins_data:lfSafe(j.preins_data || {}), postins_data:lfSafe(j.postins_data || {})};
  const L = libRead(), name = String((j.wingsim && j.wingsim.name) || nm).slice(0, 32), i = L.ch.findIndex(x=>x && x.data && x.name === name && libGroup(x.data.kind) === libGroup(P.kind));
  const e = {name, date:libNow(), data:P, raw, file:file.name};
  if (i >= 0) L.ch[i] = e; else L.ch.push(e);
  libWrite(L); libSync();
  const fx = Object.values(P.insFx || {}).map(x=>x.model);
  libStatus("LIBRARY: „" + file.name + "” (" + from + (fx.length ? ", inserturi: " + fx.join(" + ") : "") + ") e în listă" + (i >= 0 ? " (l-a înlocuit pe cel cu același nume)" : "")
    + ". LOAD îl pune pe " + (libGroup(P.kind) === "ch" ? "canalul / AUX-ul ales" : "busul / matricea / main-ul ales") + ".");
}
async function libFxFromFile(file, j){
  const bad = async (why)=>{ libStatus("LIBRARY: „" + file.name + "”: " + why + "."); await weAsk("FX PRESET LOAD ERROR", [file.name, {t:"INVALID FILE", cls:"warn"}, {t:why, cls:"dim"}], [["ok", "OK"]]); };
  if (!j){ try{ j = JSON.parse(await file.text()); }catch(_){ return bad("nu e un fișier JSON de preset"); } }
  if (j && j.ch_data) return libChFromFile(file);
  const f = lfFx(lfSafe((j || {}).fx_data)); if (!f) return bad("n-are fx_data cu un model (mdl)");
  if (typeof WFXSPEC !== "undefined" && WFXSPEC.p && !WFXSPEC.p[f.model]) return bad("modelul „" + f.model + "” nu e în WING");
  const L = libRead(), name = String((j.wingsim && j.wingsim.name) || lfBase(file.name)).slice(0, 32), i = L.fx.findIndex(x=>x && x.name === name);
  const e = {name, date:libNow(), model:f.model, p:f.p, slot:+j.source_fx_engine || undefined, file:file.name};
  if (i >= 0) L.fx[i] = e; else L.fx.push(e);
  libWrite(L); libSync();
  libStatus("LIBRARY: „" + file.name + "” (" + f.model + (j.source_fx_engine ? ", din FX" + j.source_fx_engine : "") + ") e în listă. LOAD îl pune pe slotul ales.");
}
function lfPick(accept, fn){
  const f = document.createElement("input"); f.type = "file"; f.accept = accept; f.multiple = true; f.style.display = "none";
  f.addEventListener("change", async ()=>{ for (const x of [...f.files]) await fn(x); f.remove(); });
  document.body.appendChild(f); f.click();
}
/* randurile SAVE FILE / LOAD FILE din LIBRARY */
function libFileRowCh(nmInput){
  const r = libEl("div", "librow libfiles"), sec = cur ? lfSecOf(cur) : "ch", ext = "." + LF_EXT[sec];
  const sv = libEl("button", "libbtn", "SAVE FILE (" + ext + ")"); sv.title = "Save Channel Preset: fâșia aleasă într-un fișier " + ext + " (chpreset, ca în WING Edit)";
  sv.addEventListener("click", ()=>libSaveChFile(nmInput ? nmInput.value : ""));
  const lo = libEl("button", "libbtn", "LOAD FILE"); lo.title = "un preset de canal din WING / WING Edit (.chn, .aux, .bus, .main, .mtx) intră în listă";
  lo.addEventListener("click", ()=>lfPick(".chn,.aux,.bus,.main,.mtx,.fx,.json", (x)=>/\.fx$/i.test(x.name) ? libFxFromFile(x) : libChFromFile(x)));
  r.append(sv, lo, libEl("span", "note", "Fișierele de preset ale WING: CH → .chn, AUX → .aux, BUS → .bus, MAIN → .main, MTX → .mtx; cu FX-urile din inserturi."));
  return r;
}
function libFileRowFx(){
  const r = libEl("div", "librow libfiles");
  const sv = libEl("button", "libbtn", "SAVE FILE (.fx)"); sv.title = "Save FX Preset: FX" + libFxSlot + " într-un fișier .fx (fxpreset, ca în WING Edit)";
  sv.addEventListener("click", ()=>libSaveFxFile(libFxSlot));
  const lo = libEl("button", "libbtn", "LOAD FILE"); lo.title = "un preset de FX din WING / WING Edit (.fx) intră în listă";
  lo.addEventListener("click", ()=>lfPick(".fx,.json", (x)=>libFxFromFile(x)));
  r.append(sv, lo, libEl("span", "note", "Preset-urile de FX ale WING sunt fișiere .fx."));
  return r;
}
/* SCENES: IMPORT FILE — .snap (scena), .snip (snippet), .rout (preset vechi de ROUTING) */
function lfLeaves(v, p, out){
  if (v && typeof v === "object" && !Array.isArray(v)){ for (const [k, x] of Object.entries(v)) if (!LF_BAD.has(k)) lfLeaves(x, [...p, k], out); }
  else if (v !== undefined) out.push([p, lfClone(v)]);
  return out;
}
const lfItemsOk = (items)=> (Array.isArray(items) ? items : []).filter((x)=>Array.isArray(x) && Array.isArray(x[0]) && x[0].length && x[0].every(k=>typeof k === "string" && !LF_BAD.has(k)))
  .map(([p, v])=>[p.slice(), lfSafe(v)]);
async function showImportFile(file){
  const ext = lfExtOf(file.name), nm = lfBase(file.name).slice(0, 32);
  const bad = async (t, why)=>{ $("status").textContent = "SCENES: „" + file.name + "”: " + why + "."; await weAsk(t, [file.name, {t:"INVALID FILE", cls:"warn"}, {t:why, cls:"dim"}], [["ok", "OK"]]); };
  let text = "", j = null; try{ text = await file.text(); j = JSON.parse(text); }catch(_){ j = null; }
  if (!j || typeof j !== "object") return bad("SCENE LOAD ERROR", "nu e un fișier JSON");
  const date = new Date().toLocaleString("ro-RO"); let rec = null, what = "";
  if (ext === "rout" || (j.routing_data && !j.ae_data)){ // ROUTING: doar I/O si sursele canalelor
    const ae = lfSafe(j.ae_data || {}), rd = lfSafe(j.routing_data || {}), io = ae.io || rd.io || (rd.in || rd.out ? rd : null), items = [];
    if (io) lfLeaves(io, ["ae_data", "io"], items);
    for (const sec of ["ch", "aux"]) for (const [n, o] of Object.entries(ae[sec] || {})) if (o && o.in && o.in.conn) lfLeaves(o.in.conn, ["ae_data", sec, n, "in", "conn"], items);
    if (!items.length) return bad("ROUTING LOAD ERROR", "n-am găsit rutare (ae_data/io) în fișier");
    rec = {type:"snip", name:("ROUT " + nm).slice(0, 32), date, from:file.name, items, rout:true};
    what = "preset de ROUTING · " + items.length + " parametri (I/O și sursele canalelor)";
  } else if (ext === "snip" || j.type === "snip" || /^snippet/i.test(String(j.type || ""))){
    let items = lfItemsOk(j.items);
    if (!items.length){ const src = {}; for (const k of ["ae_data", "ce_data"]) if (j[k]) src[k] = lfSafe(j[k]); items = lfLeaves(src, [], []); }
    if (!items.length) return bad("SNIPPET LOAD ERROR", "snippet-ul e gol");
    rec = {type:"snip", name:String(j.name || nm).slice(0, 32), date, from:file.name, items};
    what = "snippet · " + items.length + " parametri";
  } else {
    let ok = false; try{ ok = parseSnap(text).length > 0; }catch(_){ ok = false; }
    if (!ok) return bad("SNAPSHOT LOAD ERROR", "n-am găsit canale în fișier");
    rec = {name:nm, date, from:file.name, text:JSON.stringify(lfSafe(j))};
    what = "scenă";
  }
  await showTx("readwrite", (st)=>showReq(st.put(rec)));
  await showRefresh();
  $("status").textContent = "SCENES: „" + file.name + "” e în listă (" + what + "). LOAD / GO îl pune" + (rec.type === "snip" ? " peste mixul de acum." : ".");
}
(function lfInit(){
  const b = document.getElementById("showImport");
  if (b) b.addEventListener("click", ()=>lfPick(".snap,.snip,.rout,.json", showImportFile));
})();
