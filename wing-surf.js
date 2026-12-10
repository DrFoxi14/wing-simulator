"use strict";
/* SURFACE, ca pe WING (ce_data/cfg din scena): SOLO EXCLUSIVE (soloexcl),
   SELECT FOLLOWS SOLO (selfsolo), SOLO FOLLOWS SELECT (solofsel) si DCA SPILL
   (dcaspill): SPILL pe un DCA ii intinde membrii pe fadere, ca pe consola. */
const SURF_KEYS = [
  ["soloexcl", "EXCL SOLO", "un SOLO nou le stinge pe celelalte"], // etichetele parametrilor de consola din WING Edit
  ["selfsolo", "SOLO->SEL", "SOLO pe o fâșie o și selectează"],
  ["solofsel", "SEL->SOLO", "cu un SOLO aprins, fâșia aleasă ia SOLO-ul"],
  ["dcaspill", "DCA SPILL", "clic pe numele unui DCA îi întinde membrii pe fadere"],
  ["sfdr2solo", "SENDFDR->SOLO", "pe pagina SENDS a canalului, busul / matricea al cărei send îl miști intră pe SOLO"],
  ["sof2solo", "BUSSOF->SOLO", "în SENDS, busul țintă intră pe SOLO: auzi mixul pe care îl faci"],
  ["muteovr", "MUTEGROUP/SIP OVERRIDE", "MUTE-ul fâșiei trece peste mute group: o lași să cânte"]];
function parseSurf(raw){
  const c = ((raw && raw.ce_data) || {}).cfg || {};
  return {soloexcl:!!c.soloexcl, selfsolo:!!c.selfsolo, solofsel:!!c.solofsel, dcaspill:c.dcaspill !== false, sof2solo:!!c.sof2solo, sfdr2solo:!!c.sfdr2solo, muteovr:!!c.muteovr};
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
    b.addEventListener("click", ()=>{ surfCfg[k] = !surfCfg[k]; b.classList.toggle("on", surfCfg[k]); if (k === "sof2solo") sofSync(); if (k === "sfdr2solo" && !surfCfg[k]) sfdrSolo(null); });
    box.appendChild(b);
  }
  if (typeof mainLinkUI === "function") box.appendChild(mainLinkUI()); // MAIN LINK (cfg/mainlink)
}
/* SENDFDR->SOLO (sfdr2solo): miști sendul unui canal spre un bus / o matrice (pagina SENDS) si
   tinta intra pe SOLO; alt send ii muta SOLO-ul acolo; optiunea oprita il stinge */
let sfdrCur = null;
function sfdrSolo(kind, id){
  if (kind && (!surfCfg.sfdr2solo || kind === "main")) return;
  if (sfdrCur && sfdrCur !== id){ const o = anyById(sfdrCur); if (o && isRoute(o) && o.solo) setSolo(o, false); }
  sfdrCur = null; if (!kind) return;
  const r = anyById(id); if (!r || !isRoute(r)) return;
  if (!r.solo) setSolo(r, true); sfdrCur = id;
}
/* BUS SOF -> SOLO (sof2solo): cat stai in SENDS (sends on fader), busul /
   matricea tinta e pe SOLO; iesi din SENDS sau schimbi tinta: SOLO-ul pleaca */
let sofSolo = null;
function sofSync(){
  const view = document.querySelector('.view[data-view="mixview"]');
  const want = surfCfg.sof2solo && view && view.classList.contains("on") && (typeof MV === "undefined" || MV.tab === "sends") ? sendTarget : null;
  if (sofSolo === want) return;
  if (sofSolo){ const r = anyById(sofSolo); if (r && isRoute(r) && r.solo) setSolo(r, false); }
  sofSolo = null;
  if (want){ const r = anyById(want); if (r && isRoute(r) && r.kind !== "main"){ if (!r.solo) setSolo(r, true); sofSolo = want; } }
}
