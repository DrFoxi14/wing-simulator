"use strict";
/* CONSOLA: restul setarilor din scena, ca in SETUP pe WING / WING Edit (v10.9: TOUCH FADER SELECT,
   LAYER LINK si AUTO SELECT au si efect pe simulator, vezi wing-sections.js / bankFader):
   suprafata, SOF, Compact / Rack, lumini, ecranul (ce_globals), MIDI, DAW,
   OSC si sistemul (ae_globals: ceas, USB, SC). Se citesc, se editeaza si se
   scriu la EXPORT (doar cheile care exista in scena). Cateva schimba si
   simulatorul: CONFIRM LOAD / UPDATE (scenele din LIBRARY), SOURCE ON
   SCRIBBLE (fasiile) si MOUSE SPEED (butoanele rotative). */
const CONS_PATHS = {cfg:["ce_data", "cfg"], lights:["ce_data", "cfg", "lights"], midi:["ce_data", "midi"], daw:["ce_data", "daw"],
  osc:["ce_data", "osc"], ceg:["ce_globals"], aeg:["ae_globals"], harmt:["ae_globals", "harmt"], csync:["ae_globals", "custsync"]};
const B_ = (p, k, lab, d)=>[p, k, "b", null, lab, !!d], E_ = (p, k, lab, o, d)=>[p, k, "e", o, lab, d], N_ = (p, k, lab, r, d)=>[p, k, "n", r, lab, d];
const MIDI_O = ["OFF", "DIN", "USB"], P100 = [0, 100, 1], P5 = [5, 100, 1];
const CONS_SPEC = [
  ["SCREEN", [B_("ceg", "cf_load", "CONFIRM LIBRARY LOAD", true), B_("ceg", "cf_upd", "CONFIRM LIBRARY UPDATE", true), B_("ceg", "srcdisp", "SRC DISPLAY", true),
    B_("ceg", "showscene", "ALWAYS SHOW ACTIVE SCENE", true), B_("ceg", "lockmtr", "SHOW METER PAGE WHEN LOCKED", true), B_("ceg", "fdrsel", "TOUCH FADER SELECT", false),
    E_("ceg", "fdrres", "TOUCH FADER RES", ["NORM", "FINE", "AUTO"], "AUTO"), E_("ceg", "fdrspd", "FADER SPEED", ["SLOW", "MED", "FAST"], "MED"),
    B_("ceg", "mousetchdis", "MOUSE DISABLES TOUCH", false), N_("ceg", "mousespd", "MOUSE SPEED", [0.1, 2, 0.01], 1),
    E_("ceg", "tapflash", "TAP FLASH", ["OFF", "8X", "ON"], "ON"), E_("ceg", "filesort", "FILE ORDER", ["NAME", "TYPE", "0->9", "9->0"], "0->9")]],
  ["SURFACE", [E_("cfg", "seldblclick", "SEL DOUBLE CLICK", ["OFF", "HOME", "BUSFX"], "HOME"), B_("cfg", "autoview", "AUTO VIEW"),
    B_("cfg", "csctouch", "CSC TOUCH SEL"), B_("cfg", "fdrbanking", "FADER PAGING"), B_("cfg", "fdrscrnlink", "FADER/SCREEN LAYER LINK"), B_("cfg", "layerlinkl", "LAYERLINK_L"),
    B_("cfg", "layerlinkr", "LAYERLINK_R"), B_("cfg", "autosel_L", "AUTO SELECT L"), B_("cfg", "autosel_C", "AUTO SELECT C"),
    B_("cfg", "autosel_R", "AUTO SELECT R"), B_("cfg", "showfdr", "SHOW FADER VAL", true)]],
  ["SENDS ON FADER", [E_("cfg", "soffdr", "SOF FADERS", ["L/C", "ALL"], "L/C"), E_("cfg", "sofbutton", "SOF BUTTON", ["AUTO", "ON", "FLASH"], "FLASH"),
    B_("cfg", "sofframe", "SOF FRAME"), B_("cfg", "sofmode", "SOF MODE")]],
  ["COMPACT / RACK", [B_("cfg", "busspill", "BUS SPILL"), B_("cfg", "mainspill", "MAIN SPILL"), B_("cfg", "mtxspill", "MATRIX SPILL"), B_("cfg", "dcacc", "DCA AS CC"),
    E_("cfg", "usrmode", "USER BTN MODE", ["BUS", "CC"], "BUS"), E_("cfg", "cscmode", "CSC MODE", ["BUS", "DCA", "MAIN", "USER"], "BUS"),
    E_("cfg", "rackmode", "RACK MODE", ["CH", "MGRP", "CC", "USB", "SD-A", "SD-B"], "CH"),
    E_("cfg", "mfdr", "MAIN FADER", ["OFF", "MAIN.1", "MAIN.2", "MAIN.3", "MAIN.4", ...[1, 2, 3, 4, 5, 6, 7, 8].map(n=>"MTX." + n), ...Array.from({length:16}, (_, i)=>"DCA." + (i + 1))], "MAIN.1"),
    B_("cfg", "mfdrkeep", "KEEP MAIN FADER"),
    B_("cfg", "autosel_CMPCT", "AUTO SEL COMPACT"), B_("cfg", "autosel_RCK", "AUTO SEL RACK"), B_("cfg", "autosel_EXT", "AUTO SEL EXT"), B_("cfg", "autosel_VRT", "AUTO SEL VIRTUAL")]],
  ["LIGHTS", [N_("lights", "btns", "BACKLIGHT", P100, 100), N_("lights", "leds", "BTNS/LEDS", P5, 100), N_("lights", "meters", "METERS", P100, 100),
    N_("lights", "rgbleds", "COLOR LED", P100, 80), N_("lights", "chlcds", "SCRIBBLE", P5, 75), N_("lights", "chlcdctr", "SCR CONT", P100, 56),
    N_("lights", "chedit", "CH STRIP", P5, 98), N_("lights", "main", "MAIN LCD", P5, 80), N_("lights", "glow", "GLOW", P100, 100),
    N_("lights", "patch", "PATCH", P100, 100), N_("lights", "lamp", "LAMP", P100, 62)]],
  ["MIDI CONTROL", [E_("midi", "enchctl", "CH CONTROL (FDR/MUTE/PAN)", MIDI_O, "OFF"), E_("midi", "enfxctl", "FX PARAMETER CONTROL", MIDI_O, "OFF"),
    E_("midi", "encustctl", "CUSTOM CONTROLS (RX ONLY)", MIDI_O, "OFF"), E_("midi", "ensysex", "SYSEX CONTROL", MIDI_O, "OFF"),
    E_("midi", "enmidicc", "EXTERNAL MIDI CONTROL", MIDI_O, "OFF"), E_("midi", "enscenes", "SCENE CHANGE", MIDI_O, "OFF"),
    E_("midi", "enshowctl", "SHOW CONTROL", MIDI_O, "OFF"), E_("midi", "enscenetx", "SCENE MIDI TX", MIDI_O, "OFF")]],
  ["DAW CONTROL", [B_("daw", "on", "DAW ENABLE"), E_("daw", "conn", "CONNECTION", ["DIN", "USB"], "USB"), E_("daw", "emul", "EMULATION", ["MCU", "HUI"], "MCU"),
    E_("daw", "config", "CONFIG", ["CC", "MSTR", "MSTR1EXT", "MSTR2EXT"], "MSTR"), B_("daw", "ccup", "USE UPPER CC FOR DAW"), B_("daw", "disjog", "DISABLE WHEEL DURING PLAY", true),
    E_("daw", "preset", "LAST LOADED PRESET", ["-", "cubase", "live", "logicx", "nuendo", "protools", "reaper", "studioone"], "-")]],
  ["OPEN SOUND CONTROL", [B_("osc", "ronly", "READ ONLY")]],
  ["SYSTEM", [E_("aeg", "clkrate", "CLOCK RATE", ["48000", "44100"], "48000"), E_("aeg", "clksrc", "SYNC SOURCE", ["INT", "A", "B", "C", "AES", "CARD", "MOD"], "INT"),
    B_("aeg", "startmute", "STARTUP MAIN MUTE"), E_("aeg", "usbacfg", "USB CONFIG", ["2/2", "8/8", "16/16", "32/32", "48/48"], "48/48"),
    E_("aeg", "sccfg", "SC CONFIG", ["AUTO", ...Array.from({length:33}, (_, i)=>i + "/" + (32 - i))], "AUTO"),
    B_("harmt", "a", "HA REMOTE AES50 A"), B_("harmt", "b", "HA REMOTE AES50 B"), B_("harmt", "c", "HA REMOTE AES50 C"),
    B_("csync", "a", "AES50 A CUST"), B_("csync", "b", "AES50 B CUST"), B_("csync", "c", "AES50 C CUST")]]];
/* OPERATION (WING Edit): preferintele aplicatiei, nu ale scenei; se tin in browser (wingsim.ops) */
const OPS_KEY = "wingsim.ops", OPS_DEF = {ccflash:true, wheel:true, restore:true, mtr50:false, fdrfine:false, busnames:false, touchhold:false, fmch:true, fmbus:true, fmdca:true, fmmain:true, fmmtx:true, monlrtap:false};
const OPS = (()=>{ try{ return Object.assign({}, OPS_DEF, JSON.parse(localStorage.getItem(OPS_KEY) || "{}")); }catch(_){ return Object.assign({}, OPS_DEF); } })();
const OPS_SPEC = [["ccflash", "CC TAP TEMPO FLASH"], ["wheel", "ENABLE MOUSE WHEEL"], ["touchhold", "TOUCH AND HOLD EDIT"], ["restore", "RESTORE WINDOWS AT STARTUP"], ["monlrtap", "MONITOR/LR METER TAP"], // ordinea din WING Edit
  ["fmch", "CHANNEL FADER-METERS"], ["fmbus", "BUS FADER-METERS"], ["fmdca", "DCA FADER-METERS"], ["fmmain", "MAIN FADER-METERS"], ["fmmtx", "MATRIX FADER-METERS"],
  ["mtr50", "REDUCED METER UPDATE RATE (50%)"], ["fdrfine", "FADER MODE FINE"], ["busnames", "SHOW BUS SENDS BUTTON NAMES"]];
/* RESTORE WINDOWS AT STARTUP: pagina, canalul (sau busul / mainul / matricea) si tab-ul
   la care ai ramas se redeschid cand pornesti din nou simulatorul */
const OPS_UI_KEY = "wingsim.ui";
let opsUiLock = false;
function opsUiSave(){
  if (opsUiLock || OPS.restore === false) return;
  const v = document.querySelector(".wscreen .view.on"), c = (typeof cur !== "undefined" && cur) || null;
  const s = {view:v ? v.dataset.view : "home", tab:typeof chTab !== "undefined" ? chTab : "home"};
  if (c && c.id){ s.ch = c.id; if (typeof isRoute === "function" && isRoute(c)) s.kind = c.kind; }
  try{ localStorage.setItem(OPS_UI_KEY, JSON.stringify(s)); }catch(_){}
}
function opsRestoreUi(){
  for (const fn of ["showView", "showChTab", "loadChannel", "loadRoute"]){
    const f = window[fn]; if (typeof f !== "function" || f.opsWrap) continue;
    const w = function(){ const r = f.apply(this, arguments); opsUiSave(); return r; }; w.opsWrap = true; window[fn] = w;
  }
  if (OPS.restore === false) return false;
  let s = null; try{ s = JSON.parse(localStorage.getItem(OPS_UI_KEY) || "null"); }catch(_){}
  if (!s || typeof s !== "object") return false;
  opsUiLock = true;
  try{
    if (s.kind && typeof routeEntry === "function" && routeEntry(s.kind, s.ch)) loadRoute(s.kind, s.ch);
    else if (s.ch && typeof stripById === "function" && stripById(s.ch)){ loadChannel(s.ch); if (typeof $ === "function" && $("chSel")) $("chSel").value = s.ch; }
    if (s.tab && document.querySelector('#chTabs [data-tab="' + s.tab + '"]')) showChTab(s.tab);
    if (s.view && document.querySelector('.wscreen .view[data-view="' + s.view + '"]')) showView(s.view);
  }catch(_){}
  opsUiLock = false; return true;
}
function weWheelOn(){ return OPS.wheel !== false; } // rotita mouse-ului pe butoane, fadere si grafice
function opsApply(){
  const b = document.body; if (!b) return;
  b.classList.toggle("nofm-ch", !OPS.fmch); b.classList.toggle("nofm-bus", !OPS.fmbus); b.classList.toggle("nofm-dca", !OPS.fmdca); b.classList.toggle("nofm-main", !OPS.fmmain); b.classList.toggle("nofm-mtx", !OPS.fmmtx);
}
function opsSet(k, v){ OPS[k] = !!v; try{ localStorage.setItem(OPS_KEY, JSON.stringify(OPS)); }catch(_){} opsApply();
  if (k === "busnames" && typeof buildSendsSurface === "function") buildSendsSurface(); }
if (document.body) opsApply(); else document.addEventListener("DOMContentLoaded", opsApply);
const CONS_ITEMS = CONS_SPEC.flatMap(([g, l])=>l.map(x=>[g, ...x]));
const consDig = (raw, path)=> path.reduce((o, k)=> (o && typeof o === "object") ? o[k] : undefined, raw);
function consNorm(v, t, opt, d){
  if (v === undefined || v === null) return d;
  if (t === "b") return !!v;
  if (t === "e"){ const x = /^\d+\.0+$/.test(String(v)) ? String(+v) : String(v); return opt.includes(x) ? x : d; } // 48000.0 -> "48000"
  const n = +v; return Number.isFinite(n) ? Math.min(Math.max(n, opt[0]), opt[1]) : d;
}
function parseCons(raw){
  const o = {};
  for (const [, p, k, t, opt, , d] of CONS_ITEMS){ const box = consDig(raw, CONS_PATHS[p]); o[p + "." + k] = consNorm(box ? box[k] : undefined, t, opt, d); }
  return o;
}
let CONS = parseCons(null);
const consVal = (id)=> CONS[id];
const consMouse = ()=> Math.min(Math.max(+CONS["ceg.mousespd"] || 1, 0.1), 2);
/* a doua linie de pe fasie: cu SOURCE ON SCRIBBLE, si sursa (A1, LCL3, CRD5 ...) */
function scribSub(c){
  if (!c || !CONS["ceg.srcdisp"] || typeof srcOf !== "function") return c ? c.id : "";
  const s = srcOf(c); return s ? c.id + " · " + s : c.id;
}
/* etichetele din WING Edit pentru valorile din scena (DAW CONTROL: CONFIG depinde de EMULATION) */
function consLabels(id){
  if (id === "daw.config") return CONS["daw.emul"] === "HUI"
    ? {CC:"CUSTOM CONTROLS ONLY", MSTR:"SINGLE HUI", MSTR1EXT:"HUI + HUI EXTENDER", MSTR2EXT:"HUI + 2x HUI EXTENDER"}
    : {CC:"CUSTOM CONTROLS ONLY", MSTR:"SINGLE MCU", MSTR1EXT:"MCU + EXTENDER", MSTR2EXT:"MCU + 2x EXTENDER"};
  if (id === "cfg.soffdr") return {"L/C":"LEFT/CNTR", ALL:"ALL"};
  if (id === "aeg.sccfg"){ const o = {AUTO:"AUTO"}; for (let i = 0; i <= 32; i++) o[i + "/" + (32 - i)] = i + " OUT / " + (32 - i) + " IN"; return o; }
  if (id === "daw.preset") return {"-":"-", cubase:"CUBASE", live:"LIVE", logicx:"LOGIC X", nuendo:"NUENDO", protools:"PRO TOOLS", reaper:"REAPER", studioone:"STUDIO ONE"};
  return null;
}
function consSet(id, v){
  CONS[id] = v;
  if (id === "daw.emul"){ const b = document.querySelector('[data-cons="daw.config"]'); if (b) buildConsole(); } // CONFIG: MCU / HUI
  if (id === "ceg.srcdisp" && typeof buildSurface === "function") buildSurface();
  if ((id === "ceg.cf_load" || id === "ceg.cf_upd") && typeof renderShow === "function"){ SHOW.armed = null; SHOW.updArmed = null; renderShow(); }
  if ((id === "aeg.usbacfg" || id === "aeg.sccfg") && typeof buildRouting === "function"){ // cate porturi USB / SC are ROUTING-ul
    buildRouting(); if (typeof buildSurface === "function") buildSurface();
    $("status").textContent = (id === "aeg.usbacfg" ? "USB CONFIG " : "SC CONFIG ") + v + ": ROUTING-ul arată " + rtNin(id === "aeg.usbacfg" ? "USB" : "SC") + " intrări / " + rtNout(id === "aeg.usbacfg" ? "USB" : "SC") + " ieșiri.";
  }
}
/* EXPORT: doar cheile care sunt deja in scena */
function consExport(d){
  if (!sceneBase || !sceneBase.cons) return;
  for (const [, p, k, t] of CONS_ITEMS){
    const box = consDig(d, CONS_PATHS[p]); if (!box || !(k in box)) continue;
    const id = p + "." + k; let cur = CONS[id], base = sceneBase.cons[id];
    if (t === "e" && typeof box[k] === "number"){ cur = +cur; base = +base; }
    sxSet(box, k, cur, base);
  }
}
function buildConsole(){
  const box = document.getElementById("consBox"); if (!box) return;
  box.innerHTML = "";
  { // CONSOLE INFORMATION, ca in WING Edit: din antetul .snap-ului (creator_*), doar de citit
    const R = (typeof sceneRaw !== "undefined" && sceneRaw) || null, sec = WP.el("div", "consgrp consinfo");
    sec.appendChild(WP.el("h3", "consh", "CONSOLE INFORMATION"));
    const rows = R ? [["CONSOLE NAME", R.creator_name], ["MODEL", R.creator_model], ["FIRMWARE", R.creator_version],
        ["FILE", R.type], ["SERIAL", R.creator_sn !== "NO_SERIAL" ? R.creator_sn : ""]].filter(([, v])=>v)
      : [["CONSOLE NAME", "—"], ["MODEL", "scena încorporată (încarcă un .snap)"]];
    const row = WP.el("div", "consrow");
    for (const [k, v] of rows){ const d = WP.el("div", "consinf"); d.append(WP.el("small", "", k), WP.el("b", "", String(v))); row.appendChild(d); }
    sec.appendChild(row); box.appendChild(sec);
  }
  for (const [g, list] of CONS_SPEC){
    const sec = WP.el("div", "consgrp"); sec.appendChild(WP.el("h3", "consh", g));
    const row = WP.el("div", "consrow");
    for (const [p, k, t, opt, lab] of list){
      const id = p + "." + k, v = CONS[id];
      if (t === "b"){ const b = WP.obtn(lab, !!v, (nv)=>consSet(id, !!nv)); b.dataset.cons = id; row.appendChild(b); continue; }
      const LB = consLabels(id);
      if (t === "e" && opt.length <= 4){ const s = WP.wseg(lab, opt, String(v), (nv)=>consSet(id, nv), LB ? opt.map((o)=>LB[o] || o) : undefined); s.dataset.cons = id; row.appendChild(s); continue; }
      if (t === "e"){
        const l = WP.el("label", "rtalab conssel", lab), s = document.createElement("select"); s.dataset.cons = id;
        for (const o of opt){ const x = document.createElement("option"); x.value = o; x.textContent = LB && LB[o] || o; s.appendChild(x); }
        s.value = String(v); s.addEventListener("change", ()=>consSet(id, s.value)); l.appendChild(s); row.appendChild(l); continue;
      }
      const l = WP.el("label", "rtalab consnum", lab), i = document.createElement("input"), o = WP.el("b", "", "");
      i.type = "range"; i.min = opt[0]; i.max = opt[1]; i.step = opt[2]; i.value = v; i.dataset.cons = id;
      const show = ()=>{ o.textContent = opt[2] < 1 ? (+i.value).toFixed(2) : i.value + (opt[1] === 100 ? " %" : ""); };
      i.addEventListener("input", ()=>{ consSet(id, +i.value); show(); }); show(); l.append(i, o); row.appendChild(l);
    }
    sec.appendChild(row); box.appendChild(sec);
  }
  { // OPERATION (WING Edit): ale aplicatiei, nu ale scenei (nu se scriu la EXPORT)
    const sec = WP.el("div", "consgrp consops"); sec.appendChild(WP.el("h3", "consh", "OPERATION (WING Edit)"));
    const row = WP.el("div", "consrow");
    for (const [k, lab] of OPS_SPEC){ const b = WP.obtn(lab, !!OPS[k], (nv)=>opsSet(k, nv)); b.dataset.ops = k; row.appendChild(b); }
    sec.appendChild(row);
    if (typeof openKeys === "function"){ // SHORTCUT KEYS: tastele comenzilor (wing-keys.js)
      const kr = WP.el("div", "consrow"), kb = WP.el("button", "wob conskeys", "SHORTCUT KEYS");
      kb.title = "tastele pentru comenzile WING Edit (pagini, canalul selectat, straturi, scene, recordere)";
      kb.addEventListener("click", ()=>openKeys()); kr.appendChild(kb); sec.appendChild(kr);
    }
    sec.appendChild(WP.el("p", "note", "Ca în WING Edit: țin de aplicație, nu de scenă, și rămân în browser. FADER-METERS ascund metrele de lângă fadere (CHANNEL = canale și AUX). Metrul unui DCA arată cel mai tare membru (METERS → DCA: PRE / POST)."));
    box.appendChild(sec);
  }
  if (typeof xtSection === "function") box.appendChild(xtSection()); // X-TOUCH MACKIE CONTROL (Edit)
  box.appendChild(WP.el("p", "note", "Setările consolei: se citesc din scenă și se scriu la EXPORT. Etichetele sunt cele din WING Edit. Pe simulator contează CONFIRM LIBRARY LOAD / UPDATE (scenele din LIBRARY), SOURCE ON SCRIBBLE (fâșiile), MOUSE SPEED (butoanele rotative), TOUCH FADER SELECT (atingi faderul și fâșia se selectează), LAYERLINK_L / _R (secțiunile legate trec pe același strat) și AUTO SELECT L / C / R (stratul nou selectează prima fâșie); restul sunt pentru consolă (lumini, MIDI, DAW, ceas, USB). SEL DOUBLE CLICK, AUTO VIEW, CSC TOUCH SEL, USER BTN MODE, CSC MODE, RACK MODE și MAIN FADER sunt numele din WING Edit."));
}
