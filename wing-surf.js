"use strict";
/* SURFACE, ca pe WING (ce_data/cfg din scena): SOLO EXCLUSIVE (soloexcl),
   SELECT FOLLOWS SOLO (selfsolo), SOLO FOLLOWS SELECT (solofsel) si DCA SPILL
   (dcaspill): SPILL pe un DCA ii intinde membrii pe fadere, ca pe consola. */
const SURF_KEYS = [
  ["soloexcl", "SOLO EXCLUSIVE", "un SOLO nou le stinge pe celelalte"],
  ["selfsolo", "SELECT FOLLOWS SOLO", "SOLO pe o fâșie o și selectează"],
  ["solofsel", "SOLO FOLLOWS SELECT", "cu un SOLO aprins, fâșia aleasă ia SOLO-ul"],
  ["dcaspill", "DCA SPILL", "clic pe numele unui DCA îi întinde membrii pe fadere"]];
function parseSurf(raw){
  const c = ((raw && raw.ce_data) || {}).cfg || {};
  return {soloexcl:!!c.soloexcl, selfsolo:!!c.selfsolo, solofsel:!!c.solofsel, dcaspill:c.dcaspill !== false};
}
let surfCfg = parseSurf(null), dcaSpill = null, surfBusy = false;
/* stratul de SPILL: membrii DCA-ului, apoi DCA-ul */
function spillLayer(){
  const d = dcaSpill && dcas.find(x=>x.id === dcaSpill);
  if (!d){ dcaSpill = null; return null; }
  return {name:"SPILL " + (d.name || d.id), items:[...dcaMembers(d).map(x=>x.id), d.id], spill:true};
}
function setSpill(id){
  dcaSpill = id || null;
  buildLayerButtons(); buildSurface();
  if (dcaSpill){ const L = spillLayer(); $("status").textContent = L ? L.name + ": " + (L.items.length - 1) + " fâșii pe fadere (✕ sau un strat le strânge)." : ""; }
}
const soloOnAny = ()=> strips.some(c=>workFor(c).solo) || [...busState, ...mtxState, ...mainState].some(r=>r.solo);
const soloIsExcl = ()=> SOLO_CFG.mode === "STUDIO" || surfCfg.soloexcl;
/* alegerea unei fasii de catre om (clic): SOLO FOLLOWS SELECT */
function surfOnSelect(id){
  if (!surfCfg.solofsel || surfBusy || !soloOnAny()) return;
  const o = anyById(id); if (!o) return;
  if (isRoute(o) ? o.solo : workFor(o).solo) return;
  surfBusy = true;
  try{ soloExclusive(id); setSolo(o, true); } finally { surfBusy = false; }
}
/* dupa un SOLO aprins: SELECT FOLLOWS SOLO */
function surfOnSolo(o, v){
  if (!v || !surfCfg.selfsolo || surfBusy || !o) return;
  if (cur && cur.id === o.id) return;
  surfBusy = true;
  try{ if (isRoute(o)) loadRoute(o.kind, o.id); else { loadChannel(o.id); $("chSel").value = o.id; } } finally { surfBusy = false; }
}
function buildSurfSetup(){
  const box = $("surfSetup"); if (!box) return;
  box.innerHTML = "";
  for (const [k, lab, help] of SURF_KEYS){
    const b = document.createElement("button"); b.className = "surft" + (surfCfg[k] ? " on" : ""); b.dataset.k = k;
    b.innerHTML = "<b></b><small></small>"; b.querySelector("b").textContent = lab; b.querySelector("small").textContent = help;
    b.addEventListener("click", ()=>{ surfCfg[k] = !surfCfg[k]; b.classList.toggle("on", surfCfg[k]); });
    box.appendChild(b);
  }
}
