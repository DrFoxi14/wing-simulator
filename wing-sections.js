"use strict";
/* SECTIUNILE CONSOLEI (ce_data/layer), ca pe WING: LEFT (12 fadere),
   CENTER (8), RIGHT (4), plus COMPACT, RACK, EXTERN si VIRTUAL. Fiecare
   sectiune are straturile ei (nume, ofs = de unde incep faderele, sloturi),
   stratul aprins (sel) si spidx. In banca de jos le alegi cu tab-urile
   L / C / R; ce alegi, editezi in LAYER EDIT si se scrie la EXPORT.
   Straturile WING Edit (wedit_layer) raman tab-ul WE. */
const SECT_DEF = [["L", "LEFT", 12], ["C", "CENTER", 8], ["R", "RIGHT", 4], ["CMPCT", "COMPACT", 12], ["RCK", "RACK", 8], ["EXT", "EXTERN", 8], ["VRT", "VIRTUAL", 8]];
const sectDef = (k)=> SECT_DEF.find(x=>x[0] === k);
function parseSections(raw){
  const src = ((raw && raw.ce_data) || {}).layer || {}, R = {};
  const nums = (o)=> Object.keys(o || {}).filter(x=>/^\d+$/.test(x)).sort((a, b)=>a - b);
  for (const [k] of SECT_DEF){
    const s = src[k]; if (!s || typeof s !== "object") continue;
    R[k] = {sel:+s.sel || 1, spidx:+s.spidx || 0, layers:nums(s).map(n=>{
      const L = s[n] || {}, sl = nums(L);
      return {name:String(L.name || "").trim(), ofs:+L.ofs || 0, n:sl.length, items:sl.map(j=>layerItemId(L[j])).filter(Boolean)};
    })};
  }
  return R;
}
let SECT = {}, SECT_BASE = {}, consLy = null, lyCol = "WE"; // consLy = {sec, i}: banca arata un strat de consola
function sectLoad(raw){ SECT = parseSections(raw); SECT_BASE = JSON.parse(JSON.stringify(SECT)); consLy = null; lyCol = "WE"; }
const sectName = (k, i)=>{ const L = ((SECT[k] || {}).layers || [])[i]; return (L && L.name) || ("LAYER " + (i + 1)); }; // fara nume: LAYER n, ca in WING Edit
/* stratul de consola ca strat al bancii: {name, items} (acelasi obiect, deci LAYER EDIT il editeaza direct) */
function consLayerObj(){
  if (!consLy) return null;
  const L = ((SECT[consLy.sec] || {}).layers || [])[consLy.i]; if (!L) { consLy = null; return null; }
  if (!L.name) L.name = "";
  return L;
}
/* LAYER LINK L/C si C/R (ce_data/cfg/layerlinkl, layerlinkr), ca pe WING: cand schimbi stratul
   unei sectiuni, sectiunea legata trece pe acelasi strat (L -> C -> R daca sunt legate amandoua) */
const sectLinked = (sec)=>{
  const on = (k)=> typeof CONS !== "undefined" && !!CONS["cfg." + k], o = [];
  if (sec === "L" && on("layerlinkl")){ o.push("C"); if (on("layerlinkr")) o.push("R"); }
  if (sec === "C"){ if (on("layerlinkl")) o.push("L"); if (on("layerlinkr")) o.push("R"); }
  if (sec === "R" && on("layerlinkr")){ o.push("C"); if (on("layerlinkl")) o.push("L"); }
  return o;
};
/* AUTO SELECT L / C / R (cfg/autosel_*): stratul nou selecteaza prima fasie care se vede */
function sectAutoSel(sec, L){
  if (typeof CONS === "undefined" || !CONS["cfg.autosel_" + sec] || !L) return "";
  const id = L.items[L.ofs || 0] || L.items[0]; if (!id) return "";
  const k = itemKind(id);
  if (k === "ch" || k === "aux"){ if (stripOf(id)){ loadChannel(id); return id; } }
  else if (k === "bus" || k === "mtx" || k === "main"){ if (routeEntry(k, id)){ loadRoute(k, id); return id; } }
  return "";
}
function setConsLayer(sec, i){
  if (typeof dcaSpill !== "undefined" && dcaSpill) dcaSpill = null;
  const s = SECT[sec]; if (!s || !s.layers[i]) return;
  consLy = {sec, i}; lyCol = sec; s.sel = i + 1;
  const linked = sectLinked(sec).filter(k=>SECT[k] && SECT[k].layers[i]);
  for (const k of linked) SECT[k].sel = i + 1;
  buildLayerButtons(); buildSurface();
  if (typeof layerEditOn === "function" && layerEditOn()) buildLayerEdit();
  const d = sectDef(sec), L = s.layers[i], w = d ? d[2] : 0;
  const asel = sectAutoSel(sec, L);
  $("status").textContent = (d ? d[1] : sec) + " · " + sectName(sec, i) + ": " + L.items.length + " fășii"
    + (w && L.items.length > w ? " · pe consolă se văd " + (L.ofs + 1) + "–" + Math.min(L.items.length, L.ofs + w) + " (" + w + " fadere)" : "")
    + (linked.length ? " · LAYER LINK: și " + linked.map(k=>sectDef(k)[1] + " → " + sectName(k, i)).join(", ") : "")
    + (asel ? " · AUTO SELECT: " + asel : "");
}
/* coloana de straturi: tab-urile WE / L / C / R (+ sectiunile cu ceva in ele) */
function sectTabs(box){
  const keys = SECT_DEF.filter(([k])=>SECT[k] && (["L", "C", "R"].includes(k) || SECT[k].layers.some(L=>L.items.length))).map(x=>x[0]);
  if (!keys.length) return false;
  const row = document.createElement("div"); row.className = "sectabs";
  for (const k of ["WE", ...keys]){
    const b = document.createElement("button"); b.textContent = k === "WE" ? "WE" : k; b.className = lyCol === k ? "on" : "";
    b.title = k === "WE" ? "straturile WING Edit (wedit_layer)" : "secțiunea " + sectDef(k)[1] + " a consolei (ce_data/layer/" + k + ")";
    b.addEventListener("click", ()=>{ lyCol = k; if (k === "WE"){ if (consLy){ consLy = null; buildSurface(); } } buildLayerButtons(); });
    row.appendChild(b);
  }
  box.appendChild(row);
  if (lyCol === "WE") return false;
  const s = SECT[lyCol];
  s.layers.forEach((L, i)=>{
    const b = document.createElement("button"); b.dataset.cl = String(i);
    b.textContent = sectName(lyCol, i); b.title = sectDef(lyCol)[1] + " " + (i + 1) + " · " + L.items.length + " fășii" + (L.ofs ? " · ofs " + L.ofs : "");
    b.classList.toggle("on", !!consLy && consLy.sec === lyCol && consLy.i === i);
    b.classList.toggle("csel", s.sel === i + 1);
    b.addEventListener("click", ()=>setConsLayer(lyCol, i));
    box.appendChild(b);
  });
  return true;
}
/* faderele care se vad pe consola (ofs .. ofs+latimea sectiunii) */
function sectVisible(idx){
  if (!consLy) return true;
  const d = sectDef(consLy.sec), L = consLayerObj(); if (!d || !L) return true;
  return idx >= L.ofs && idx < L.ofs + d[2];
}
/* EXPORT: sel / spidx si straturile schimbate (sloturile 1..n, OFF la sfarsit) */
function sectExport(d){
  const box = d && d.ce_data && d.ce_data.layer; if (!box) return;
  for (const [k, s] of Object.entries(SECT)){
    const o = box[k], b = SECT_BASE[k]; if (!o || !b) continue;
    sxSet(o, "sel", s.sel, b.sel); sxSet(o, "spidx", s.spidx, b.spidx);
    s.layers.forEach((L, i)=>{
      const B = b.layers[i], dst = o[String(i + 1)]; if (!B || !dst) return;
      if ((L.name || "") !== (B.name || "")) dst.name = L.name || "";
      sxSet(dst, "ofs", L.ofs, B.ofs);
      if (!sxEq(L.items, B.items)) for (let j = 1; j <= L.n; j++) dst[String(j)] = sxLayerEntry(L.items[j - 1]);
    });
  }
}
