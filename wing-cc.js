"use strict";
/* wing-cc.js — CUSTOM CONTROLS, ca pe WING si in WING Edit (ce_data.user).
   Consola are 16 pagini de cate 4 encodere si 8 butoane (sus / jos), plus
   butoanele USER LAYER, cele 4 GPIO si seturile DAW 1-4. Panoul din dreapta
   arata ce arata consola deasupra rotii (user/mode):
   - USER: pagina aleasa (user/sel);
   - 2TRK: USB player / recorder;
   - WLIVE: cardul SD;
   - MGRP: mute group-urile 1-8;
   - SHOW: PREV / GO / NEXT prin scenele din LIBRARY.
   Fiecare encoder / buton face ce face pe consola: fader, pan, DCA, send,
   parametru FX (TAP pe timpul unui delay), mute, solo, insert, mute group,
   SPILL, pagini, straturi, monitor, talkback, transport SD si USB. Ce nu
   exista offline (DAW, MIDI, GPIO) se aprinde si se tine, dar nu pleaca
   nicaieri. SETUP -> Custom Controls schimba totul; se scrie la EXPORT. */

const CC_R = (a, b, pre, post)=> Array.from({length:b - a + 1}, (_, i)=> (pre || "") + (a + i) + (post || ""));
const CC_ENC = ["OFF", "FDR", "PAN", "DCA", "SSND", "FSND", "FX", "DAWMCU", "MON", "OTHER", "MIDICC", "SD A", "SD B"];
const CC_BTN = ["OFF", "MUTE", "SOLO", "INS1", "INS2", "MGRP", "DCAMUTE", "SOF", "SPILL", "FXPAR", "DAWBTN", "DAWENC", "CHPAGE",
  "PAGE", "FDRPAGE", "VIEWPAGE", "OTHER", "GPIO", "FSTART", "SHOWCTL", "SCENES", "MIDICCT", "MIDICCP", "MIDINT", "MIDINP", "MIDIPGM",
  "USBPR", "SDRECA", "SESSIONA", "MARKERA", "SDRECB", "SESSIONB", "MARKERB"];
const CC_SENDS = [...CC_R(1, 16, "BUS"), ...CC_R(1, 4, "MAIN"), ...CC_R(1, 8, "MTX")];
const CC_AREAS = ["L", "C", "R", "CMPCT", "RCK", "EXT", "VRT"];
const CC_OTHER_B = ["TBA", "TBB", "ALTSRC", "DAWSW", "MONA", "MONB", "MONAB", "MONDIM", "MONMONO", "MONSWAP", "MONMUTE", "FDROFF",
  "FDR-10DB", "FDR0DB", "AUTOX", "AUTOY", "CHPREV", "CHNEXT", "CHSOLO", "BUSSOLO", "MAINSOLO", "MTXSOLO", "CHMTR", "BUSMTR",
  "MAINMTR", "MTXMTR", "DCAMTR", "CCBANK"];
const CC_SDREC = ["STOP", "PLAY", "REC", "PAUSE", "PLAYSTOP", "PLAYPAUSE", "ADD", "PREV", "NEXT", "PLAYMARKER", "GOMARKER",
  "SELSESSION", "PREV_S", "NEXT_S"];
const CC_PG_CH = ["HOME", "INPUT", "FILT", "GATE", "DYN", "EQ", "INS1", "INS2", "MAIN", "SEND", "SND.EQ"];
const CC_PG = ["FX", "MTRS", "CHINS", "SRC", "OUTS", "SETUP", "LIB", "CUSTCTL", "MON", "2TRK", "WLIVE", "MIXV", "FDRV", "SENDV", "MGRP", "LAYER"];
// OTHER: numele lungi din lista de funcții a WING Edit (în aceeași ordine ca CC_OTHER_B)
const CC_OTHER_LAB = {TBA:"TALKBACK A", TBB:"TALKBACK B", ALTSRC:"GLOBAL MAIN/ALT", DAWSW:"DAW LAYER", MONA:"MONITOR PHONES", MONB:"MONITOR SPEAKERS",
  MONAB:"MONITOR PH+SPK", MONDIM:"MONITOR DIM", MONMONO:"MONITOR MONO", MONSWAP:"MONITOR SWAP", MONMUTE:"MONITOR MUTE", FDROFF:"FADER -oo",
  "FDR-10DB":"FADER -10 dB", FDR0DB:"FADER 0 dB", AUTOX:"AUTOMIX X", AUTOY:"AUTOMIX Y", CHPREV:"CHANNEL PREV", CHNEXT:"CHANNEL NEXT",
  CHSOLO:"CH SOLO TAP", BUSSOLO:"BUS SOLO TAP", MAINSOLO:"MAIN SOLO TAP", MTXSOLO:"MTX SOLO TAP", CHMTR:"CH METER TAP", BUSMTR:"BUS METER TAP",
  MAINMTR:"MAIN METER TAP", MTXMTR:"MTX METER TAP", DCAMTR:"DCA METER TAP"};
const CC_USB_LAB = {PSTOP:"STOP (PLAYER)", PLAY:"PLAY (PLAYER)", PPAUSE:"PAUSE (PLAYER)", PPLST:"TOGGLE PLAY/STOP", PPLPS:"TOOGLE PLAY/PAUSE",
  PNEXT:"NEXT (PLAYER)", PPREV:"PREV (PLAYER)", RSTOP:"REC STOP", RPAUSE:"REC PAUSE", RNEW:"REC NEW FILE"}; // ca în WING Edit (inclusiv „TOOGLE”)
const CC_SD_LAB = {STOP:"SD STOP", PLAY:"SD PLAY", REC:"SD RECORD", PAUSE:"SD PAUSE", PLAYSTOP:"SD PLAY/STOP", PLAYPAUSE:"SD PLAY/PAUSE",
  ADD:"ADD MARKER", PREV:"PREV MARKER", NEXT:"NEXT MARKER", PLAYMARKER:"PLAY MARKER", GOMARKER:"GOTO MARKER", SELSESSION:"SELECT SESSION",
  PREV_S:"PREV SESSION", NEXT_S:"NEXT SESSION"}; // SD-1 / SD-2 RECORDER, ca în WING Edit
function ccOptLab(k, x){ // eticheta din lista WING Edit pentru o valoare a unui câmp CC
  if (k === "sdrec") return CC_SD_LAB[x] || x;
  if (k === "sdarec" || k === "sdbrec") return {POS:"MARKER POSITION", MARKER:"MARKER LIST", SESSION:"SESSION LIST"}[x] || x;
  if (k === "mcuenc") return /^M\d+$/.test(x) ? "V-POT " + x : /^E\d+$/.test(x) ? "V-POT EXT" + x.slice(1) : x === "JOG" ? "JOG WHEEL" : x;
  if (k === "other" && /^BRI/.test(x)) return {BRILAMP:"LAMP BRIGHTNESS", BRIGLOW:"GLOW BRIGHTNESS", BRIPATCH:"PATCH BRIGHTNESS"}[x] || x;
  if (k === "action") return {GO:"SCENE GO", PREV:"PREV SCENE", NEXT:"NEXT SCENE", GOPREV:"GO PREV SCENE", GONEXT:"GO NEXT SCENE"}[x] || x;
  if (k === "session" && /^S\d+$/.test(x)) return "SESSION " + x.slice(1);
  if (k === "marker" && /^M\d+$/.test(x)) return "MARKER " + x.slice(1);
  return CC_PG_LAB[x] || CC_OTHER_LAB[x] || CC_USB_LAB[x] || x;
}
const CC_PG_LAB = {CHINS:"CHANNEL INPUTS", SRC:"SOURCE SETUP", OUTS:"OUTPUT ROUTING", CUSTCTL:"CUSTOM CONTROLS", MIXV:"MIXER VIEW", FDRV:"FADER VIEW", SENDV:"SENDS VIEW"}; // numele din WING Edit
const CC_DAWBTN = [...CC_R(1, 20, "T"), ...CC_R(1, 9, "N"), ...CC_R(1, 16, "A"), ...CC_R(1, 8, "F"), ...CC_R(1, 15, "V"),
  ...CC_R(1, 12, "AU"), ...CC_R(1, 10, "SY"), ...CC_R(1, 12, "OT"), ...CC_R(1, 10, "E"), ...CC_R(1, 6, "SP")];
const CC_DAWENC = [...CC_R(1, 8, "M", "P"), ...CC_R(1, 16, "E", "P"), ...CC_R(1, 8, "M"), ...CC_R(1, 16, "E"), "JOG"];
const CC_MIDI3 = (k)=>[["ch", "midich"], [k, "midi"], ["val", "midi"]];
/* parametrii fiecarui mod (WING Remote Protocols, anexa Buttons) */
const CC_F = {
  enc:{FDR:[["ch", "ch"]], PAN:[["ch", "ch"]], DCA:[["dca", "dca"]], SSND:[["send", CC_SENDS]], FSND:[["ch", "ch48"], ["send", CC_SENDS]],
    FX:[["fx", "fx"], ["par", "par"]], DAWMCU:[["mcuenc", [...CC_R(1, 8, "M"), ...CC_R(1, 16, "E"), "JOG"]]], MON:[["mon", ["A", "B"]]],
    OTHER:[["other", ["BRILAMP", "BRIGLOW", "BRIPATCH"]]], MIDICC:CC_MIDI3("cc"),
    "SD A":[["sdarec", ["POS", "MARKER", "SESSION"]]], "SD B":[["sdbrec", ["POS", "MARKER", "SESSION"]]]},
  btn:{MUTE:[["ch", "ch"]], SOLO:[["ch", "ch"]], INS1:[["ch", "ch"]], INS2:[["ch", "ch"]], MGRP:[["mgrp", "mgrp"]], DCAMUTE:[["dca", "dca"]],
    SOF:[["ch", "ch"]], SPILL:[["area", ["L", "C", "R"]], ["tgt", [...CC_R(1, 16, "DCA"), ...CC_R(1, 16, "FX"), ...CC_R(1, 16, "BUS"),
      ...CC_R(1, 4, "MAIN"), ...CC_R(1, 8, "MTX"), "AUTOX", "AUTOY"]]],
    FXPAR:[["fx", "fx"], ["par", "par"]], DAWBTN:[["btn", CC_DAWBTN]], DAWENC:[["enc", CC_DAWENC]], CHPAGE:[["ch", "ch"], ["pg", CC_PG_CH]],
    PAGE:[["pg", CC_PG]], FDRPAGE:[["area", CC_AREAS], ["bank", "bank"]], VIEWPAGE:[["area", CC_AREAS], ["bank", "bank"]],
    OTHER:[["other", CC_OTHER_B], ["CCBK", [...CC_R(1, 16), "-1", "+1"]]],
    GPIO:[["GPIO", ["A", "B", "C", "D", "A-P", "B-P", "C-P", "D-P", "2S", "5S", "10S", "15S", "20S", "25S", "30S"]]], FSTART:[["ch", "ch"]],
    SHOWCTL:[["action", ["GO", "PREV", "NEXT", "GOPREV", "GONEXT"]]], // SHOW CONTROL: ACTION, ca in WING Edit
    MIDICCT:CC_MIDI3("cc"), MIDICCP:CC_MIDI3("cc"), MIDINT:CC_MIDI3("note"), MIDINP:CC_MIDI3("note"), MIDIPGM:[["ch", "midich"], ["note", "pgm"]],
    USBPR:[["usbpr", ["PSTOP", "PLAY", "PPAUSE", "PPLST", "PPLPS", "PNEXT", "PPREV", "RSTOP", "RECORD", "RPAUSE", "RNEW"]]], // + PPLST / PPLPS din WING Edit 3.3
    SDRECA:[["sdrec", CC_SDREC]], SESSIONA:[["session", CC_R(1, 20, "S")]], MARKERA:[["marker", CC_R(1, 20, "M")]],
    SDRECB:[["sdrec", CC_SDREC]], SESSIONB:[["session", CC_R(1, 20, "S")]], MARKERB:[["marker", CC_R(1, 20, "M")]]}
};
/* numele modurilor, asa cum le arata WING Edit in lista (valoarea din scena ramane codul) */
const CC_ENC_NAMES = {OFF:"NOT ASSIGNED", FDR:"FADER", PAN:"PAN", DCA:"DCA FADER", SSND:"SEL BUS SEND", FSND:"FIXED BUS SEND", FX:"FX PARAMETER",
  DAWMCU:"DAW V-POTS", MON:"MONITORING", OTHER:"OTHER", MIDICC:"MIDI CC", "SD A":"SD-1 RECORDER", "SD B":"SD-2 RECORDER"};
const CC_BTN_NAMES = {OFF:"NOT ASSIGNED", MUTE:"CH MUTE", SOLO:"CH SOLO", INS1:"CH INSERT PRE ON/OFF", INS2:"CH INSERT POST ON/OFF", MGRP:"MUTE GROUP",
  DCAMUTE:"DCA MUTE", SOF:"SENDS ON FDR", SPILL:"FADER SPILL", FXPAR:"FX PAR", DAWBTN:"DAW BUTTONS", DAWENC:"DAW V-POTS", CHPAGE:"CH PAGE",
  PAGE:"GLOBAL PAGE", FDRPAGE:"FADER PAGE", VIEWPAGE:"OVERVIEW PAGE", OTHER:"OTHER", GPIO:"GPIO", FSTART:"FADER START", SHOWCTL:"SHOW CONTROL",
  SCENES:"SCENE RECALL", MIDICCT:"MIDI CC (TOGGLE)", MIDICCP:"MIDI CC (PUSH)", MIDINT:"MIDI NOTE (TOGGLE)", MIDINP:"MIDI NOTE (PUSH)",
  MIDIPGM:"MIDI PGM CHANGE", USBPR:"USB PLAY/REC", SDRECA:"SD-1 RECORDER", SESSIONA:"SD-1 SESSION", MARKERA:"SD-1 MARKER",
  SDRECB:"SD-2 RECORDER", SESSIONB:"SD-2 SESSION", MARKERB:"SD-2 MARKER"};
const CC_FIELD_NAMES = {fx:"EFFECT PROCESSOR", mcuenc:"DAW V-POT", val:"MIDI CC VALUE", area:"AREA", GPIO:"GPIO FLAG", btn:"DAW BUTTON",
  note:"MIDI NOTE", pgm:"MIDI PROGRAM", CCBK:"CC BANK", cc:"MIDI CC", ch:"CHANNEL", send:"SEND TO", dca:"DCA", mgrp:"MUTE GROUP", par:"PARAMETER",
  other:"OTHER", pg:"PAGE", bank:"BANK", mon:"MONITOR", sdrec:"ACTION", sdarec:"ACTION", sdbrec:"ACTION", session:"SESSION", marker:"MARKER", usbpr:"ACTION", tgt:"TARGET", action:"ACTION"};
const CC_MODES = ["USER", "2TRK", "WLIVE", "MGRP", "SHOW"];
const CC_CMODES = ["HA", "GATE", "COMP", "FLT", "U1", "U2", "U3", "PAN"];
const CC_NUM = {ch:[1, 76], ch48:[1, 48], par:[1, 41], midich:[1, 16], midi:[0, 127], bank:[1, 21], pgm:[1, 128]};

/* numerotarea WING 1..76: CH 1-40, AUX 41-48, BUS 49-64, MAIN 65-68, MTX 69-76 */
const ccChId = (n)=>{ n = Math.round(+n || 1); return n <= 40 ? "CH" + n : n <= 48 ? "AUX" + (n - 40) : n <= 64 ? "BUS" + (n - 48) : n <= 68 ? "MAIN" + (n - 64) : "MTX" + (n - 68); };
const ccObj = (n)=> (typeof anyById === "function") ? anyById(ccChId(n)) : null;
function ccDca(v){
  v = String(v ?? "").trim(); if (typeof dcas === "undefined") return null;
  const m = /^DCA[ .]?(\d+)$/i.exec(v); if (m) return dcas.find(d=>d.id === "DCA" + m[1]) || null;
  return dcas.find(d=>(d.name || "").trim() === v) || null;
}
const ccDcaVal = (d)=> ((d.name || "").trim()) || "DCA." + d.id.slice(3); // ca in scena: numele DCA-ului (ex. "FX")
function ccMg(v){
  v = String(v ?? "").trim(); if (typeof mgrps === "undefined") return null;
  const m = /^MGRP[ .]?(\d+)$/i.exec(v); if (m) return mgrps.find(x=>x.id === "MG" + m[1]) || null;
  return mgrps.find(x=>x.name === v) || null;
}
const ccMgVal = (m)=> m.name || "MGRP." + m.id.slice(2);
const ccClone = (o)=> JSON.parse(JSON.stringify(o));

function parseCC(raw){
  const ce = (raw && raw.ce_data) || {}, u = ce.user || {};
  const node = (o)=> (o && typeof o === "object") ? ccClone(o) : {mode:"OFF", name:""};
  const pages = {};
  for (let p = 1; p <= 16; p++){
    const pg = u[p] || {}; pages[p] = {};
    for (let c = 1; c <= 4; c++){ const o = pg[c] || {}; pages[p][c] = {col:+o.col || 1, led:o.led !== false, enc:node(o.enc), bu:node(o.bu), bd:node(o.bd)}; }
  }
  const set = (k, rows)=>{ const s = u[k] || {}, out = {}; for (let c = 1; c <= 4; c++){ out[c] = {}; for (const r of rows) out[c][r] = node((s[c] || {})[r]); } return out; };
  return {sel:Math.min(16, Math.max(1, Math.round(+u.sel || 1))), mode:u.mode || "USER", cmode:u.cmode || "PAN", pages, user:set("user", ["bu", "bd"]), gpio:set("gpio", ["bu"]),
    daw:{1:set("daw1", ["bu", "bd"]), 2:set("daw2", ["bu", "bd"]), 3:set("daw3", ["bu", "bd"]), 4:set("daw4", ["bu", "bd"])},
    cuser:{1:+(u.cuser || {})[1] || 1, 2:+(u.cuser || {})[2] || 1, 3:+(u.cuser || {})[3] || 1},
    gpio_hw:[1, 2, 3, 4].map(i=>{ const g = (ce.gpio || {})[i] || {}; return {mode:g.mode || "TGLNO", gpstate:!!g.gpstate}; })};
}
let CC = parseCC(null), CC_BASE = ccClone(CC);
/* SET CUST (pagina FX, ca in WING Edit): cele 4 encodere ale paginii USER de acum iau
   primii parametri ai FX-ului (mode FX, fx, par 1-4); FX cu mai putini parametri: apoi FX MIX */
function ccSetCustFx(k){
  const s = fxRack[k]; if (!s || s.model === "NONE") return "";
  const sp = (typeof WFXSPEC !== "undefined" && WFXSPEC.p[s.model]) || [], pg = CC.pages[CC.sel], labs = [];
  for (let c = 1; c <= 4; c++){
    const par = c <= sp.length ? c : c === sp.length + 1 ? 41 : 0;
    pg[c].enc = par ? {mode:"FX", name:"", fx:"FX" + k, par} : {mode:"OFF", name:""};
    const P = par && ccFxPar("FX" + k, par); labs.push(P ? P.label : "—");
  }
  CC.mode = "USER"; if (typeof buildCC === "function") buildCC();
  return "USER " + CC.sel + ": " + labs.join(" / ");
}
const CCRT = {gpio:{}, midi:{}, tog:{}, edit:"P1", flash:{}}; // ce tine doar simulatorul (GPIO, MIDI) + editorul
function ccLoad(raw){ CC = parseCC(raw); CC_BASE = ccClone(CC); CCRT.gpio = {}; CCRT.midi = {}; CCRT.tog = {}; CCRT.edit = "P" + CC.sel; }

/* ---------- valorile si setarile pe care le misca un encoder ---------- */
function ccSetFdr(o, db){
  if (!o) return;
  const v = db <= -60 ? -60 : Math.round(Math.min(10, db) * 10) / 10;
  if (isRoute(o)){
    const old = fdrNum(o.fader_db); o.fader_db = v <= -60 ? "-inf" : v;
    applyRoute(o.kind, o); syncRouteFaderUI(o.kind, o); if (typeof mainLinkFollow === "function") mainLinkFollow(o, "fdr", old);
    if (cur === o){ $("faderRange").value = fdrNum(o.fader_db); updateLabels(); }
    return;
  }
  if (cur && cur.id === o.id){ $("faderRange").value = v; $("faderRange").dispatchEvent(new Event("input")); }
  else { setChField(o, "fader_db", v <= -60 ? "-inf" : v); applyChannel(o); }
  syncStrip(o);
}
const ccFdrOf = (o)=> o ? fdrNum(isRoute(o) ? o.fader_db : workFor(o).fader_db) : -60;
const ccPanOf = (o)=> o ? (+(isRoute(o) ? o.pan : workFor(o).pan) || 0) : 0;
function ccSetPan(o, v){
  if (!o) return; v = Math.round(Math.max(-100, Math.min(100, v)));
  if (isRoute(o)){
    if (cur === o){ $("panRange").value = v; $("panRange").dispatchEvent(new Event("input")); }
    else { o.pan = v; applyRoute(o.kind, o); }
    return;
  }
  setStripPan(o, v);
}
const ccPanTxt = (v)=> v === 0 ? "C" : (v < 0 ? "L" : "R") + Math.abs(v);
function ccSendObj(o, tgt){ // un send al unei fasii (canal / AUX) sau al unui bus spre matrice / main
  if (!o || !tgt) return null;
  const kind = tgt.startsWith("BUS") ? "bus" : tgt.startsWith("MTX") ? "mtx" : "main";
  if (!isRoute(o)) return {get:()=>fdrNum(chSend(workFor(o), kind, tgt).lvl), set:(db)=>{
    const s = chSend(workFor(o), kind, tgt); setChSend(o, kind, tgt, db <= -60 ? "-inf" : Math.round(db * 10) / 10, s.tap || (kind === "main" ? "POST" : "PRE")); }};
  if ((o.kind === "bus" || (o.kind === "main" && kind === "mtx")) && tgt !== o.id && typeof rsndGet === "function"){ // bus -> bus / matrice / main
    return {get:()=>{ const s = rsndGet(o, tgt); return s.on ? fdrNum(s.lvl) : -60; }, set:(db)=>{
      const s = rsndGet(o, tgt); if (!s.on) rsndSet(o, tgt, "on", true); rsndSet(o, tgt, "lvl", db <= -60 ? -144 : Math.round(db * 10) / 10); }};
  }
  return null;
}
/* parametrul N al unui FX, in ordinea din protocol (41 = MIX) */
function ccFxPar(fx, par){
  const k = slotNum(fx), s = k && fxRack[k]; if (!s || s.model === "NONE") return null;
  par = Math.round(+par || 1);
  if (par === 41) return {k, key:"fxmix", t:"l", a:0, b:100, n:101, unit:"%", label:"FX MIX", def:100};
  const e = ((typeof WFXSPEC !== "undefined" && WFXSPEC.p[s.model]) || [])[par - 1]; if (!e) return null;
  const [key, t] = e;
  if (t === "e") return {k, key, t, opts:e[2], label:e[3], def:e[4]};
  if (t === "b") return {k, key, t, label:e[2], def:e[3]};
  if (t === "f") return {k, key, t, label:e[2], def:e[3], unit:"dB"}; // nivel (fader WING, -144 = -oo)
  return {k, key, t, a:+e[2], b:+e[3], n:+e[4] || 101, unit:e[5] || "", label:e[6] || key, def:e[7]};
}
function ccParPos(P, v){
  if (P.t === "b") return v ? 1 : 0;
  if (P.t === "e"){ const i = P.opts.map(String).indexOf(String(v)); return P.opts.length > 1 ? Math.max(0, i) / (P.opts.length - 1) : 0; }
  if (P.t === "f") return WP.fdb2pos(+v);
  v = +v; if (!isFinite(v)) v = P.a;
  if (P.t === "g" && P.a > 0) return Math.log(Math.max(P.a, v) / P.a) / Math.log(P.b / P.a);
  return (v - P.a) / ((P.b - P.a) || 1);
}
function ccParVal(P, p){
  p = Math.max(0, Math.min(1, p));
  if (P.t === "b") return p >= 0.5;
  if (P.t === "e") return P.opts[Math.round(p * (P.opts.length - 1))];
  if (P.t === "f"){ const d = WP.fpos2db(p); return d <= -60 ? -144 : Math.round(Math.min(10, d) * 10) / 10; }
  const q = Math.round(p * (P.n - 1)) / Math.max(1, P.n - 1);
  const v = (P.t === "g" && P.a > 0) ? P.a * Math.pow(P.b / P.a, q) : P.a + q * (P.b - P.a);
  return P.t === "i" ? Math.round(v) : +v.toPrecision(6);
}
function ccParTxt(P, v){
  if (P.t === "b") return v ? "ON" : "OFF";
  if (P.t === "e") return String(v);
  if (P.t === "f") return fdrTxt(+v);
  v = +v; const a = Math.abs(v);
  const s = a >= 1000 && P.unit === "Hz" ? (v / 1000).toFixed(a >= 10000 ? 1 : 2) + "k" : a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : v.toFixed(2);
  return s + (P.unit && P.unit !== "Hz" ? " " + P.unit : P.unit === "Hz" ? "Hz" : "");
}
function ccSetFxPar(P, v){
  setFxParam(P.k, P.key, v);
  if (document.querySelector('.wscreen .view.on[data-view="effects"]') && typeof buildFxRack === "function") buildFxRack();
}
const CC_LIGHT = {BRILAMP:"lights.lamp", BRIGLOW:"lights.glow", BRIPATCH:"lights.patch"};

/* adaptorul unui encoder: {name, pos() 0..1, set(p), txt(), reset()} */
function ccEnc(n){
  const m = (n && n.mode) || "OFF", dbPos = (d)=>WP.fdb2pos(d), posDb = (p)=>WP.fpos2db(p);
  const fd = (get, set, nm)=>({name:nm, pos:()=>dbPos(get()), set:(p)=>set(posDb(p)), txt:()=>fdrTxt(get()), reset:()=>set(0)});
  if (m === "FDR"){ const o = ccObj(n.ch); return o && fd(()=>ccFdrOf(o), (d)=>ccSetFdr(o, d), o.name || o.id); }
  if (m === "PAN"){ const o = ccObj(n.ch); return o && {name:"PAN " + (o.name || o.id), pos:()=>(ccPanOf(o) + 100) / 200, set:(p)=>ccSetPan(o, p * 200 - 100), txt:()=>ccPanTxt(ccPanOf(o)), reset:()=>ccSetPan(o, 0)}; }
  if (m === "DCA"){ const d = ccDca(n.dca); return d && fd(()=>fdrNum(d.gain_db), (db)=>{ d.gain_db = db <= -60 ? -60 : Math.round(db * 10) / 10; applyDcas(); syncDcaFaders(d); }, d.name || d.id); }
  if (m === "SSND"){ // sendul fasiei selectate (se schimba cand alegi alta fasie)
    const S = ()=> ccSendObj(cur, n.send);
    return {name:"SEND " + (n.send || ""), pos:()=>{ const s = S(); return s ? dbPos(s.get()) : 0; }, set:(p)=>{ const s = S(); if (s) s.set(posDb(p)); },
      txt:()=>{ const s = S(); return s ? fdrTxt(s.get()) : "—"; }, reset:()=>{ const s = S(); if (s) s.set(0); }};
  }
  if (m === "FSND"){
    const o = ccObj(Math.min(48, +n.ch || 1)), s = ccSendObj(o, n.send);
    return s && fd(s.get, s.set, (o.name || o.id) + "→" + n.send);
  }
  if (m === "FX"){
    const P = ccFxPar(n.fx, n.par); if (!P) return null;
    const get = ()=> (fxRack[P.k].p[P.key] ?? P.def);
    return {name:n.fx + " " + P.label, pos:()=>ccParPos(P, get()), set:(p)=>ccSetFxPar(P, ccParVal(P, p)), txt:()=>ccParTxt(P, get()), reset:()=>{ if (P.def != null) ccSetFxPar(P, P.def); }};
  }
  if (m === "MON"){
    const k = n.mon === "B" ? "2" : "1", get = ()=> Math.max(-60, +monCfg[k].lvl);
    const set = (db)=>{ monCfg[k].lvl = db <= -60 ? -144 : Math.round(Math.min(10, db) * 2) / 2; syncMonUI(); applyMonitor(); };
    return {name:k === "1" ? "PHONES LVL" : "SPEAKER LVL", pos:()=>(get() + 60) / 70, set:(p)=>set(p * 70 - 60), txt:()=>fdrTxt(get()), reset:()=>set(0)};
  }
  if (m === "OTHER"){
    const id = CC_LIGHT[n.other]; if (!id) return null;
    const get = ()=> +(CONS[id] ?? 100), set = (v)=>{ consSet(id, Math.round(Math.max(0, Math.min(100, v)))); if (typeof buildConsole === "function" && $("consBox") && $("consBox").offsetParent) buildConsole(); };
    return {name:n.other.replace("BRI", ""), pos:()=>get() / 100, set:(p)=>set(p * 100), txt:()=>get() + " %", reset:()=>set(100)};
  }
  if (m === "MIDICC"){
    const key = "e" + (n.ch || 1) + ":" + (n.cc || 0), get = ()=> CCRT.midi[key] ?? (+n.val || 0);
    return {name:"CC" + (n.cc || 0), pos:()=>get() / 127, set:(p)=>{ CCRT.midi[key] = Math.round(p * 127); }, txt:()=>String(get()), reset:()=>{ CCRT.midi[key] = 0; }};
  }
  if (m === "SD A" || m === "SD B"){
    const f = n.sdarec || n.sdbrec || "POS";
    if (f === "POS") return {name:"SD POS", pos:()=>REC.len ? REC.pos / REC.len : 0, set:(p)=>{ if (REC.len) recSeek(p * REC.len); }, txt:()=>REC.len ? fmtTime(REC.pos) : "—", reset:()=>{ if (REC.len) recSeek(0); }};
    if (f === "MARKER"){
      const L = ()=> (typeof MARK !== "undefined" && MARK.list) || [], idx = ()=>{ const l = L(); let i = -1; l.forEach((x, j)=>{ if (x.t <= REC.pos + 1) i = j; }); return i; };
      return {name:"MARKER", pos:()=>{ const l = L(); return l.length > 1 ? Math.max(0, idx()) / (l.length - 1) : 0; },
        set:(p)=>{ const l = L(); if (!l.length || !REC.len) return; const x = l[Math.round(p * (l.length - 1))]; if (x) recSeek(x.t); },
        txt:()=>{ const i = idx(); return i >= 0 ? "M" + (i + 1) : "—"; }, reset:()=>{}};
    }
    return {name:"SESSION", pos:()=>0, set:()=>{}, txt:()=>(typeof REC !== "undefined" && REC.name) ? String(REC.name).slice(0, 8) : "—", reset:()=>{}};
  }
  if (m === "DAWMCU") return {name:"DAW " + (n.mcuenc || ""), pos:()=>0.5, set:()=>{ ccSay("DAW " + (n.mcuenc || "") + ": nu e niciun DAW legat (offline)."); }, txt:()=>"DAW", reset:()=>{}};
  return null;
}

/* ---------- butoanele ---------- */
const CC_TAB = {HOME:"home", INPUT:"input", FILT:"filter", GATE:"gate", DYN:"dyn", EQ:"eq", INS1:"insert", INS2:"insert", MAIN:"main", SEND:"main", "SND.EQ":"main"};
const CC_VIEW = {FX:"effects", MTRS:"meters", SRC:"routing", OUTS:"routing", SETUP:"setup", LIB:"library", CUSTCTL:"setup", MON:"setup",
  "2TRK":"setup", WLIVE:"cards", MIXV:"mixview", FDRV:"mixview", SENDV:"mixview", MGRP:"groups", LAYER:"layers"};
const CC_SCROLL = {CUSTCTL:"ccCard", MON:"monCard", "2TRK":"playerCard"};
function ccSay(t){ const s = $("status"); if (s) s.textContent = t; }
function ccSel(o){ if (!o) return; if (isRoute(o)) loadRoute(o.kind, o.id); else loadChannel(o.id); }
const ccView = ()=>{ const v = document.querySelector(".wscreen .view.on"); return v ? v.dataset.view : ""; };
function ccGoView(pg){
  const v = CC_VIEW[pg]; if (!v) return;
  if (pg === "CHINS"){ if (cur){ showHome(); showChTab("insert"); } return; }
  showView(v);
  if (v === "mixview" && typeof mvTab === "function") mvTab(pg === "SENDV" ? "sends" : "mix"); // MIX VIEW / SEND VIEW
  const id = CC_SCROLL[pg]; if (id && $(id)){ if (typeof setupShowCard === "function") setupShowCard(id); $(id).scrollIntoView({block:"start"}); }
}
function ccDcaMute(d){
  d.muted = !d.muted; applyDcas();
  document.querySelectorAll('.dcastrip[data-id="' + d.id + '"] .mute').forEach(b=>b.classList.toggle("on", d.muted));
}
function ccSoloOf(o){ return o ? !!(isRoute(o) ? o.solo : workFor(o).solo) : false; }
function ccMutedOf(o){ return o ? !!(isRoute(o) ? o.muted : workFor(o).muted) : false; }
function ccInsOf(o, n){
  if (!o) return null; if (!isRoute(o) && o.kind === "aux" && n === "2") return null;
  const c = insCfgOf(o.id); return c && c[n] ? c[n] : null;
}
function ccStep(dir){ // CHPREV / CHNEXT: fasia de dinainte / de dupa, in ordinea consolei
  const L = [...strips, ...busState, ...mainState, ...mtxState], i = cur ? L.findIndex(x=>x.id === cur.id) : -1;
  const o = L[(i + dir + L.length) % L.length]; ccSel(o);
}
function ccTap(P){
  const ms = WFX.tapTempo("cc" + P.k); if (ms == null){ ccSay("TAP " + P.label + ": mai apasă o dată în ritm."); return; }
  const v = Math.round(Math.min(P.b, Math.max(P.a, ms))); ccSetFxPar(P, v); CCRT.flash["fx" + P.k] = performance.now(); // de aici clipeste in ritm
  ccSay("TAP FX" + P.k + " " + P.label + " = " + v + " ms (" + Math.round(60000 / v) + " BPM).");
}
/* adaptorul unui buton: {name, lit(), press(), up?()} */
function ccBtn(n, key){
  const m = (n && n.mode) || "OFF";
  const ch = (pre)=>{ const o = ccObj(n.ch); return o ? pre + " " + (o.name || o.id) : pre; };
  if (m === "MUTE"){ const o = ccObj(n.ch); return o && {name:ch("MUTE"), lit:()=>ccMutedOf(o), press:()=>muteToggle(o), cls:"mute"}; }
  if (m === "SOLO"){ const o = ccObj(n.ch); return o && {name:ch("SOLO"), lit:()=>ccSoloOf(o), press:()=>setSolo(o, !ccSoloOf(o)), cls:"solo"}; }
  if (m === "INS1" || m === "INS2"){
    const o = ccObj(n.ch), k = m === "INS1" ? "1" : "2"; if (!o) return null;
    return {name:ch(o.kind === "aux" ? "INS" : isRoute(o) ? (k === "1" ? "PRE" : "POST") : m), lit:()=>{ const c = ccInsOf(o, k); return !!(c && c.on); },
      press:()=>{ const c = ccInsOf(o, k); if (!c || !slotNum(c.fx)){ ccSay((o.name || o.id) + ": " + m + " nu are FX."); return; } setInsOn(o, k, !c.on); }};
  }
  if (m === "MGRP"){ const g = ccMg(n.mgrp); return g && {name:g.name, lit:()=>g.muted, press:()=>setMgrpMute(g.id, !g.muted), cls:"mute"}; }
  if (m === "DCAMUTE"){ const d = ccDca(n.dca); return d && {name:"MUTE " + (d.name || d.id), lit:()=>!!d.muted, press:()=>ccDcaMute(d), cls:"mute"}; }
  if (m === "SOF"){ const o = ccObj(n.ch); return o && {name:ch("SOF"), lit:()=>!!cur && cur.id === o.id && typeof chTab !== "undefined" && chTab === "main",
    press:()=>{ ccSel(o); showHome(); showChTab("main"); }}; }
  if (m === "SPILL"){
    const t = n.tgt || "DCA1";
    if (/^DCA\d+$/.test(t)) return {name:"SPILL " + ((ccDca(t) || {}).name || t), lit:()=>dcaSpill === t, press:()=>setSpill(dcaSpill === t ? null : t)};
    return {name:"SPILL " + t, lit:()=>false, press:()=>ccSay("SPILL " + t + ": în simulator merge pe DCA-uri (strat SPILL).")};
  }
  if (m === "FXPAR"){
    const P = ccFxPar(n.fx, n.par); if (!P) return null;
    const get = ()=> fxRack[P.k].p[P.key] ?? P.def, tap = WFX.TAP_KEY[fxRack[P.k].model] === P.key || (P.unit === "ms" && /TIME/i.test(P.label));
    if (P.t === "b") return {name:n.fx + " " + P.label, lit:()=>!!get(), press:()=>ccSetFxPar(P, !get())};
    if (P.t === "e") return {name:n.fx + " " + P.label, lit:()=>false, press:()=>{ const i = P.opts.map(String).indexOf(String(get())); ccSetFxPar(P, P.opts[(i + 1) % P.opts.length]); ccSay("FX" + P.k + " " + P.label + " = " + get()); }};
    if (tap) return {name:"TAP " + n.fx, lit:()=>false, press:()=>ccTap(P), flash:true, period:()=>+get(), tapKey:"fx" + P.k};
    return {name:n.fx + " " + P.label, lit:()=>+get() !== +P.def, press:()=>{ // apasat: valoarea implicita, inca o data: inapoi
      const k = "fx" + P.k + P.key; if (+get() !== +P.def){ CCRT.tog[k] = get(); ccSetFxPar(P, P.def); } else if (CCRT.tog[k] != null) ccSetFxPar(P, CCRT.tog[k]); }};
  }
  if (m === "CHPAGE"){ const o = ccObj(n.ch), t = CC_TAB[n.pg] || "home"; return o && {name:ch(n.pg || "HOME"),
    lit:()=>!!cur && cur.id === o.id && ccView() === "home" && chTab === t, press:()=>{ ccSel(o); showHome(); showChTab(t); }}; }
  if (m === "PAGE") return {name:n.pg || "", lit:()=>!!CC_VIEW[n.pg] && ccView() === CC_VIEW[n.pg], press:()=>ccGoView(n.pg)};
  if (m === "FDRPAGE" || m === "VIEWPAGE"){ const b = Math.max(1, +n.bank || 1) - 1;
    return {name:(layers[b] && layers[b].name) || "BANK " + (b + 1), lit:()=>!dcaSpill && layerSel === b, press:()=>setBank(b)}; }
  if (m === "OTHER") return ccOther(n);
  if (m === "GPIO"){ const g = String(n.GPIO || "A"), L = g[0], push = /-P$/.test(g);
    if (/S$/.test(g)) return {name:"GPIO " + g, lit:()=>false, press:()=>ccSay("GPIO: întârzierea de pornire " + g + " (doar pe consolă).")};
    const G = CC.gpio_hw["ABCD".indexOf(L)] || {};
    return {name:"GPIO " + L, lit:()=>!!G.gpstate, press:()=>{ G.gpstate = push ? true : !G.gpstate; ccSay("GPIO " + L + (G.gpstate ? " ON" : " OFF") + " (ieșirea GPIO e pe consolă)."); }, up:push ? ()=>{ G.gpstate = false; } : null}; }
  if (m === "FSTART"){ const o = ccObj(n.ch); return o && {name:ch("FSTART"), lit:()=>false, press:()=>ccSay("FADER START " + (o.name || o.id) + ": pornește playerul când urci fader-ul (pe consolă).")}; }
  if (m === "SCENES"){ // SCENE RECALL: numele butonului "#3" (sau "#3 Predica") cheama scena cu tag-ul #3
    const tg = /#(\d{1,5})/.exec(n.name || ""), t = tg ? +tg[1] : 0;
    if (!t) return {name:"SCENES", lit:()=>ccView() === "library", press:()=>showView("library")};
    const rec = ()=> (typeof SHOW !== "undefined" ? SHOW.list : []).find(y=>showTagNum(y.tag) === t);
    return {name:n.name || "#" + t, lit:()=>{ const r = rec(); return !!(r && SHOW.cur === r.id); }, press:()=>showRecallTag(t)};
  }
  if (m === "SHOWCTL"){ // SHOW CONTROL: ACTION (GO, PREV, NEXT, GOPREV, GONEXT), ca in WING Edit; fara ACTION, numele butonului (si UNDO)
    const c = String(n.action || n.name || "").toUpperCase().replace(/\s+/g, "");
    const A = {GO:()=>showGoSel(), NEXT:()=>{ showSelMove(1); buildCC(); }, PREV:()=>{ showSelMove(-1); buildCC(); },
      GONEXT:()=>showGoStep(1), GOPREV:()=>showGoStep(-1), UNDO:()=>{ if (SHOW.undo) showUndo(); }};
    if (!A[c]) return {name:"SHOW", lit:()=>ccView() === "library", press:()=>showView("library")};
    return {name:n.action && n.name ? n.name : ({GOPREV:"GO PREV", GONEXT:"GO NEXT"}[c] || c), lit:()=>c === "UNDO" ? !!SHOW.undo : false, press:A[c]};
  }
  if (/^MIDI/.test(m)){
    const tog = m === "MIDICCT" || m === "MIDINT", k = key + ":" + m;
    const txt = m === "MIDIPGM" ? "PGM " + (n.note || 1) : (m.startsWith("MIDICC") ? "CC" + (n.cc || 0) : "NOTE " + (n.note || 0));
    return {name:txt, lit:()=>!!CCRT.midi[k], press:()=>{ CCRT.midi[k] = tog ? !CCRT.midi[k] : true; ccSay("MIDI " + txt + " ch" + (n.ch || 1) + (n.val != null ? " = " + n.val : "") + ": nu e nicio ieșire MIDI (offline)."); },
      up:tog ? null : ()=>{ CCRT.midi[k] = false; }};
  }
  if (m === "USBPR") return ccUsb(n.usbpr || "PLAY");
  if (m === "SDRECA" || m === "SDRECB") return ccSd(n.sdrec || "PLAY");
  if (m === "MARKERA" || m === "MARKERB"){ const i = Math.max(1, parseInt(String(n.marker || "M1").slice(1)) || 1);
    return {name:"M" + i, lit:()=>false, press:()=>{ const x = (MARK.list || [])[i - 1]; if (x && REC.len){ recSeek(x.t); ccSay("marker " + i + " · " + fmtTime(x.t)); } else ccSay("nu există markerul " + i + "."); }}; }
  if (m === "SESSIONA" || m === "SESSIONB") return {name:n.session || "S1", lit:()=>false, press:()=>ccSay("Sesiunea " + (n.session || "S1") + ": alegi cardul / sesiunea din pagina CARD.")};
  if (m === "DAWBTN" || m === "DAWENC") return {name:"DAW " + (n.btn || n.enc || ""), lit:()=>false, press:()=>ccSay("DAW " + (n.btn || n.enc || "") + ": nu e niciun DAW legat (offline).")};
  return null;
}
function ccOther(n){
  const o = n.other || "TBA", M = (k, nm)=>({name:nm, lit:()=>!!monState[k], press:()=>{ monState[k] = !monState[k]; syncMonUI(); applyMonitor(); }});
  const solo = (kinds, nm)=>({name:nm, lit:()=>!!cur && kinds.includes(cur.kind || "ch") && ccSoloOf(cur), press:()=>{ if (cur && kinds.includes(cur.kind || "ch")) setSolo(cur, !ccSoloOf(cur)); }});
  const fdr = (db, nm)=>({name:nm, lit:()=>!!cur && Math.abs(ccFdrOf(cur) - db) < 0.05, press:()=>{ if (cur) ccSetFdr(isRoute(cur) ? cur : stripById(cur.id), db); }});
  const mtr = (nm)=>({name:nm, lit:()=>ccView() === "meters", press:()=>showView("meters")});
  switch (o){
    case "TBA": case "TBB": { const k = o.slice(2); return {name:"TALK " + k, lit:()=>!!talkOn[k], press:()=>{ setTalk(k, !talkOn[k]); if (typeof syncTalkUI === "function") syncTalkUI(); }}; }
    case "ALTSRC": return {name:"MAIN ALT", lit:()=>!!ioState.altsw, press:()=>setAltSw(!ioState.altsw)};
    case "MONA": return {name:"MON PH", lit:()=>monState.phones, press:()=>$("monPhones").click()};
    case "MONB": return {name:"MON SPK", lit:()=>!monState.phones, press:()=>$("monSpk").click()};
    case "MONAB": return {name:"MON PH+SPK", lit:()=>false, press:()=>(monState.phones ? $("monSpk") : $("monPhones")).click()};
    case "MONDIM": return M("dim", "MON DIM");
    case "MONMONO": return M("mono", "MON MONO");
    case "MONSWAP": return M("flip", "MON SWAP");
    case "MONMUTE": return M("mute", "MON MUTE");
    case "FDROFF": return fdr(-60, "FDR -oo");
    case "FDR-10DB": return fdr(-10, "FDR -10 dB");
    case "FDR0DB": return fdr(0, "FDR 0 dB");
    case "CHPREV": return {name:"CH -1", lit:()=>false, press:()=>ccStep(-1)};
    case "CHNEXT": return {name:"CH +1", lit:()=>false, press:()=>ccStep(1)};
    case "CHSOLO": return solo(["ch", "aux"], "CH SOLO");
    case "BUSSOLO": return solo(["bus"], "BUS SOLO");
    case "MAINSOLO": return solo(["main"], "MAIN SOLO");
    case "MTXSOLO": return solo(["mtx"], "MTX SOLO");
    case "CHMTR": case "BUSMTR": case "MAINMTR": case "MTXMTR": case "DCAMTR": return mtr(o.replace("MTR", " MTR"));
    case "CCBANK": { const k = String(n.CCBK || "+1"); return {name:"CC BK " + k, lit:()=>/^\d+$/.test(k) && CC.sel === +k,
      press:()=>{ CC.sel = /^\d+$/.test(k) ? +k : ((CC.sel - 1 + (k === "-1" ? -1 : 1) + 16) % 16) + 1; CC.mode = "USER"; buildCC(); }}; }
    default: return {name:{AUTOX:"AUTO X", AUTOY:"AUTO Y", DAWSW:"DAW"}[o] || o, lit:()=>false, press:()=>ccSay(o + ": doar pe consolă (" + (o === "DAWSW" ? "DAW" : "AUTOMIX") + ").")};
  }
}
function ccUsb(f){
  const N = {PSTOP:"■ STOP", PLAY:"▶ PLAY", PPAUSE:"❚❚ PAUSE", PPLST:"▶ / ■", PPLPS:"▶ / ❚❚", PNEXT:"▶▶ NEXT", PPREV:"◀◀ PREV", RSTOP:"■ REC", RECORD:"● REC", RPAUSE:"❚❚ REC", RNEW:"NEW REC"};
  const P = {PSTOP:()=>playerStop(), PLAY:()=>playerPlay(), PPAUSE:()=>playerPause(),
    PPLST:()=>{ if (PLAYER.state === "PLAY") playerStop(); else playerPlay(); }, PPLPS:()=>{ if (PLAYER.state === "PLAY") playerPause(); else playerPlay(); }, PNEXT:()=>{ playerStop(); playerPlay(); }, PPREV:()=>{ playerStop(); playerPlay(); },
    RSTOP:()=>recStop(), RECORD:()=>{ if (!USBREC.on) recStart(); }, RPAUSE:()=>recStop(), RNEW:()=>{ recStop(); setTimeout(()=>recStart(), 300); }};
  const L = {PLAY:()=>PLAYER.state === "PLAY", PPLST:()=>PLAYER.state === "PLAY", PPLPS:()=>PLAYER.state === "PLAY", PPAUSE:()=>PLAYER.state === "PAUSE", PSTOP:()=>PLAYER.state === "STOP", RECORD:()=>!!USBREC.on};
  return {name:N[f] || f, lit:L[f] || (()=>false), press:()=>{ if (f.startsWith("P") && !PLAYER.buf){ ccSay("USB PLAYER: alege întâi un fișier (SETUP → USB Player)."); return; } (P[f] || (()=>{}))(); }, cls:f === "RECORD" ? "rec" : ""};
}
function ccSd(f){
  const has = ()=> typeof REC !== "undefined" && REC.len > 0, need = (fn)=>()=>{ if (!has()){ ccSay("SD: încarcă întâi o sesiune de pe card (CARD)."); return; } fn(); };
  const N = {STOP:"■ STOP", PLAY:"▶ PLAY", REC:"● REC", PAUSE:"❚❚ PAUSE", PLAYSTOP:"▶/■", PLAYPAUSE:"▶/❚❚", ADD:"+ MARK", PREV:"◀ M", NEXT:"M ▶",
    PLAYMARKER:"▶ M", GOMARKER:"→ M", SELSESSION:"SESSION", PREV_S:"◀ SESS", NEXT_S:"SESS ▶"};
  const A = {STOP:need(()=>{ recPause(); recSeek(0); }), PLAY:need(()=>recPlay()), PAUSE:need(()=>recPause()), PLAYSTOP:need(()=>{ if (REC.playing){ recPause(); recSeek(0); } else recPlay(); }),
    PLAYPAUSE:need(()=>recToggle()), ADD:need(()=>markAdd()), PREV:need(()=>markJump(-1)), NEXT:need(()=>markJump(1)),
    PLAYMARKER:need(()=>{ markJump(1); recPlay(); }), GOMARKER:need(()=>markJump(1)),
    REC:()=>ccSay("SD REC: înregistrarea pe card se face pe consolă; aici se ascultă."),
    SELSESSION:()=>showView("cards"), PREV_S:()=>showView("cards"), NEXT_S:()=>showView("cards")};
  const L = {PLAY:()=>has() && !!REC.playing, PAUSE:()=>has() && !REC.playing && REC.pos > 0, STOP:()=>has() && !REC.playing && REC.pos === 0, PLAYPAUSE:()=>has() && !!REC.playing, PLAYSTOP:()=>has() && !!REC.playing};
  return {name:N[f] || f, lit:L[f] || (()=>false), press:A[f] || (()=>{}), cls:f === "REC" ? "rec" : ""};
}

/* ---------- ce arata panoul in fiecare mod ---------- */
function ccLayout(){
  const B = (o)=>Object.assign({name:""}, o);
  if (CC.mode === "USER" || !CC_MODES.includes(CC.mode)){
    const pg = CC.pages[CC.sel];
    return {cols:[1, 2, 3, 4].map(c=>({col:pg[c].col, led:pg[c].led, enc:pg[c].enc, bu:pg[c].bu, bd:pg[c].bd, key:CC.sel + ":" + c}))};
  }
  if (CC.mode === "2TRK"){
    const up = ["PPREV", "PLAY", "PPAUSE", "PSTOP"], dn = ["RECORD", "RPAUSE", "RSTOP", "RNEW"];
    return {cols:[0, 1, 2, 3].map(i=>({col:7, led:true, enc:B({mode:"OFF"}), bu:B({mode:"USBPR", usbpr:up[i]}), bd:B({mode:"USBPR", usbpr:dn[i]}), key:"2t" + i}))};
  }
  if (CC.mode === "WLIVE"){
    const up = ["PREV", "PLAYPAUSE", "STOP", "NEXT"], dn = ["ADD", "PLAYMARKER", "REC", "SELSESSION"];
    const en = [B({mode:"SD A", sdarec:"POS"}), B({mode:"SD A", sdarec:"MARKER"}), B({mode:"OFF"}), B({mode:"OFF"})];
    return {cols:[0, 1, 2, 3].map(i=>({col:5, led:true, enc:en[i], bu:B({mode:"SDRECA", sdrec:up[i]}), bd:B({mode:"SDRECA", sdrec:dn[i]}), key:"wl" + i}))};
  }
  if (CC.mode === "MGRP"){
    return {cols:[0, 1, 2, 3].map(i=>({col:9, led:true, enc:B({mode:"OFF"}), bu:B({mode:"MGRP", mgrp:ccMgVal(mgrps[i])}), bd:B({mode:"MGRP", mgrp:ccMgVal(mgrps[i + 4])}), key:"mg" + i}))};
  }
  return {show:true}; // SHOW
}
const ccKnob = (p)=> "conic-gradient(from 225deg, var(--cc) 0deg " + Math.round(Math.max(0, Math.min(1, p)) * 270) + "deg, #2c2c2c 0deg 270deg, transparent 0deg)";
let ccLive = []; // functiile care reimprospateaza panoul
/* TAP FLASH (ce_globals/tapflash: OFF / 8X / ON), ca pe WING: butonul TAP clipeste in ritmul
   delay-ului; 8X = de 8 ori dupa ultimul TAP. OPERATION (WING Edit) -> CC TAP TEMPO FLASH il opreste. */
const ccFlashers = [];
function ccTapFlashOn(X, now){
  if (typeof OPS !== "undefined" && OPS.ccflash === false) return false;
  const m = (typeof CONS !== "undefined" && CONS["ceg.tapflash"]) || "ON"; if (m === "OFF") return false;
  const T = +X.period(); if (!(T > 20)) return false;
  const t0 = CCRT.flash[X.tapKey] || 0;
  if (m === "8X" && (!t0 || now - t0 > 8 * T)) return false;
  return ((now - t0) % T) < Math.min(80, T / 2);
}
setInterval(()=>{ if (!ccFlashers.length) return; const now = performance.now();
  for (const f of ccFlashers) if (f.b.isConnected) f.b.classList.toggle("tapfl", ccTapFlashOn(f.X, now)); }, 30);
function buildCC(){
  const box = $("ccBox"); if (!box) return;
  box.innerHTML = ""; ccLive = []; ccFlashers.length = 0;
  const el = (t, c, x)=>{ const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const modes = el("div", "ccmodes");
  for (const m of CC_MODES){ const b = el("button", m === CC.mode ? "on" : "", m); b.addEventListener("click", ()=>{ CC.mode = m; buildCC(); }); modes.appendChild(b); }
  box.appendChild(modes);
  const hdr = el("div", "cchdr");
  if (CC.mode === "USER" || !CC_MODES.includes(CC.mode)){
    const prev = el("button", "", "◀"), next = el("button", "", "▶"), num = el("b", "", "USER " + CC.sel);
    prev.addEventListener("click", ()=>{ CC.sel = CC.sel === 1 ? 16 : CC.sel - 1; buildCC(); });
    next.addEventListener("click", ()=>{ CC.sel = CC.sel === 16 ? 1 : CC.sel + 1; buildCC(); });
    hdr.append(prev, num, next);
  } else hdr.appendChild(el("b", "", CC.mode === "2TRK" ? "USB PLAYER / REC" : CC.mode === "WLIVE" ? "SD CARD" : CC.mode === "MGRP" ? "MUTE GROUPS" : "SHOW CONTROL"));
  const ed = el("button", "ccedit", "✎"); ed.title = "SETUP → Custom Controls: ce face fiecare encoder și buton";
  ed.addEventListener("click", ()=>{ CCRT.edit = "P" + CC.sel; showView("setup"); if (typeof setupShowCard === "function") setupShowCard("ccCard"); buildCCSetup(); if ($("ccCard")) $("ccCard").scrollIntoView({block:"start"}); });
  hdr.appendChild(ed); box.appendChild(hdr);
  // MGRP: mute group-urile 1-8 (panoul cu nume si membri), ca pe consola cand apesi MGRP
  const mg = document.querySelector(".ccpanel .mgrps"); if (mg) mg.style.display = CC.mode === "MGRP" ? "" : "none";
  if (CC.mode === "MGRP") return;
  const L = ccLayout();
  if (L.show){ ccShowPanel(box, el); return; }
  const encs = el("div", "ccencs"), b1 = el("div", "ccbtns"), b2 = el("div", "ccbtns");
  for (const c of L.cols){
    const color = c.led ? wingColor(c.col) : "#555";
    const e = el("div", "ccenc"); e.style.setProperty("--cc", color);
    const k = el("div", "ccknob"), nm = el("div", "ccnm"), vv = el("div", "ccv");
    e.append(k, nm, vv); encs.appendChild(e);
    const A = ccEnc(c.enc);
    const label = (n, a)=> (n && n.name) || (a && a.name) || "";
    nm.textContent = A ? label(c.enc, A) : ""; e.title = A ? (label(c.enc, A) + " · " + c.enc.mode) : "—";
    if (A){
      const show = ()=>{ k.style.background = ccKnob(A.pos()); vv.textContent = A.txt(); };
      show(); ccLive.push(show);
      let drag = null;
      k.addEventListener("pointerdown", (ev)=>{ ev.preventDefault(); try{ k.setPointerCapture(ev.pointerId); }catch(_){} drag = {y:ev.clientY, p:A.pos()}; });
      k.addEventListener("pointermove", (ev)=>{ if (!drag) return; const sp = (typeof consMouse === "function" ? consMouse() : 1) * (ev.shiftKey ? 0.25 : 1);
        A.set(drag.p + (drag.y - ev.clientY) / 160 * sp); show(); });
      const end = ()=>{ drag = null; }; k.addEventListener("pointerup", end); k.addEventListener("pointercancel", end);
      k.addEventListener("wheel", (ev)=>{ if (typeof weWheelOn === "function" && !weWheelOn()) return; ev.preventDefault(); A.set(A.pos() + (ev.deltaY < 0 ? 1 : -1) / 100); show(); }, {passive:false});
      k.addEventListener("dblclick", ()=>{ A.reset(); show(); });
    } else { k.classList.add("off"); vv.textContent = ""; }
    for (const [row, host] of [["bu", b1], ["bd", b2]]){
      const n = c[row], X = ccBtn(n, c.key + ":" + row), b = el("button", "ccb" + (X && X.cls ? " " + X.cls : ""));
      b.style.setProperty("--cc", color);
      b.appendChild(el("span", "", X ? ((n && n.name) || X.name) : "")); b.title = X ? (X.name + " · " + n.mode) : "—";
      if (X){
        const show = ()=> b.classList.toggle("on", !!X.lit());
        show(); ccLive.push(show); if (X.period) ccFlashers.push({b, X});
        b.addEventListener("pointerdown", (ev)=>{ ev.preventDefault(); X.press(); show(); if (X.flash){ b.classList.add("hit"); setTimeout(()=>b.classList.remove("hit"), 90); } ccRefresh(); });
        if (X.up){ const up = ()=>{ X.up(); show(); }; b.addEventListener("pointerup", up); b.addEventListener("pointerleave", up); }
      } else b.disabled = true;
      host.appendChild(b);
    }
  }
  box.append(encs, b1, b2);
  box.appendChild(ccCmodeRow(el));
}
/* cele 8 butoane din dreapta-sus a consolei: ce face encoderul de deasupra fiecarei fasii */
const CC_CMODE_TXT = {HA:"GAIN", GATE:"GATE", COMP:"COMP", FLT:"FILT", U1:"F1", U2:"F2", U3:"F3", PAN:"PAN"};
function ccCmodeRow(el){
  const r = el("div", "cccm"); r.title = "ENCODERUL FĂȘIEI (user/cmode): ce schimbă bara de sub numele fiecărei fâșii";
  for (const m of CC_CMODES){
    const b = el("button", m === CC.cmode ? "on" : "", CC_CMODE_TXT[m]);
    if (/^U/.test(m)) b.title = "F" + m[1] + ": send spre " + ccCuserTgt(+m[1]);
    b.addEventListener("click", ()=>{ CC.cmode = m; buildCC(); if (typeof buildSurface === "function") buildSurface(); if ($("ccSetup") && $("ccSetup").offsetParent) buildCCSetup(); });
    r.appendChild(b);
  }
  return r;
}
/* F1-F3 (cuser): 1..16 = SEND BUS 1..16, 17..24 = SEND MTX 1..8 */
const ccCuserTgt = (k)=>{ const v = Math.round(+CC.cuser[k] || 1); return v <= 16 ? "BUS" + v : "MTX" + (v - 16); };
/* encoderul de deasupra fasiei (bara de sub nume), dupa user/cmode */
function stripKnob(c){
  if (!c || isRoute(c)) return null;
  const m = CC.cmode, W = ()=> wingOf(workFor(c)), T = ()=> (cur && cur.id === c.id) ? cur : c;
  const edit = (node, key, v)=>{ const t = T(); setWing(t, node, key, v); pushWing(t, node); if (cur && cur.id === c.id && typeof redrawChannelPages === "function") redrawChannelPages(); };
  const lin = (a, b, get, set, txt, def)=>({pos:()=>(get() - a) / (b - a), set:(p)=>set(a + Math.max(0, Math.min(1, p)) * (b - a)), txt, reset:()=>{ if (def != null) set(def); }});
  if (m === "HA"){
    const src = srcOf(c), p = srcParts(src), e = p && rtInEntry(p.grp, p.n, false);
    if (!e || e.g == null) return {mode:"HA", none:true, txt:()=>"GAIN — (sursa " + (src || "—") + " nu are preamp)"};
    const get = ()=> +(rtInEntry(p.grp, p.n, false) || {}).g || 0;
    return Object.assign({mode:"HA"}, lin(-3, 45.5, get, (v)=>{ setSrcField(src, "g", Math.round(v * 2) / 2); if (cur && cur.id === c.id && typeof buildChInput === "function") buildChInput(); },
      ()=>"GAIN " + src + " " + (get() > 0 ? "+" : "") + get().toFixed(1) + " dB", null));
  }
  if (m === "GATE"){
    if (W().gate == null || W().gate.thr == null) return {mode:"GATE", none:true, txt:()=>"GATE —"};
    const get = ()=> +W().gate.thr;
    return Object.assign({mode:"GATE", on:()=>!!W().gate.on}, lin(-80, 0, get, (v)=>edit("gate", "thr", Math.round(v * 2) / 2), ()=>"GATE THR " + get().toFixed(1) + " dB" + (W().gate.on ? "" : " (oprit)"), -40));
  }
  if (m === "COMP"){
    const d = W().dyn || {}, k = d.thr != null ? "thr" : d.peak != null ? "peak" : null;
    if (!k) return {mode:"COMP", none:true, txt:()=>"COMP —"};
    const get = ()=> +W().dyn[k], a = k === "thr" ? -60 : 0, b = k === "thr" ? 0 : 100;
    return Object.assign({mode:"COMP", on:()=>!!W().dyn.on}, lin(a, b, get, (v)=>edit("dyn", k, k === "thr" ? Math.round(v * 2) / 2 : Math.round(v)),
      ()=>(k === "thr" ? "COMP THR " + get().toFixed(1) + " dB" : "PEAK RED. " + get()) + (W().dyn.on ? "" : " (oprit)"), k === "thr" ? 0 : null));
  }
  if (m === "FLT"){
    if (!W().flt) return {mode:"FLT", none:true, txt:()=>"LOW CUT —"};
    const get = ()=> Math.max(20, +W().flt.lcf || 100);
    return {mode:"FLT", on:()=>!!W().flt.lc, pos:()=>Math.log(get() / 20) / Math.log(100), set:(p)=>edit("flt", "lcf", Math.round(20 * Math.pow(100, Math.max(0, Math.min(1, p))))),
      txt:()=>"LOW CUT " + Math.round(get()) + " Hz" + (W().flt.lc ? "" : " (oprit)"), reset:()=>edit("flt", "lcf", 100)};
  }
  if (/^U[123]$/.test(m)){
    const tgt = ccCuserTgt(+m[1]), s = ccSendObj(c, tgt);
    if (!s) return {mode:m, none:true, txt:()=>"F" + m[1] + " —"};
    return {mode:"U", pos:()=>WP.fdb2pos(s.get()), set:(p)=>s.set(WP.fpos2db(p)), txt:()=>"F" + m[1] + " SEND " + tgt + " " + fdrTxt(s.get()), reset:()=>s.set(0)};
  }
  return null; // PAN: bara de pan obisnuita
}
function ccShowPanel(box, el){
  const list = (typeof SHOW !== "undefined" && SHOW.list) || [];
  const i = SHOW.sel ?? -1, x = list[i], cu = list.find(y=>y.id === SHOW.cur);
  if (cu) box.appendChild(el("div", "ccshow cur", "ACUM: " + showSplit(cu.name)[0]));
  box.appendChild(el("div", "ccshow", x ? "GO → " + (i + 1) + " · " + showSplit(x.name)[0] : (list.length ? "alege cu ◀ / ▶" : "nicio scenă în LIBRARY")));
  const g = el("div", "ccbtns");
  const mk = (t, fn, on)=>{ const b = el("button", "ccb" + (on ? " on" : ""), t); b.style.setProperty("--cc", "#e2bf1d"); b.addEventListener("click", fn); g.appendChild(b); };
  mk("◀", ()=>{ showSelMove(-1); buildCC(); });
  mk("GO", ()=>{ showGoSel(); });
  mk("▶", ()=>{ showSelMove(1); buildCC(); });
  mk("UNDO", ()=>{ if (SHOW.undo) showUndo(); }, !!SHOW.undo);
  box.appendChild(g);
}
/* panoul urmareste mixul (fader, mute, solo, transport) */
function ccRefresh(){ for (const f of ccLive) try{ f(); }catch(_){} }
setInterval(()=>{ if (ccLive.length && $("ccBox") && $("ccBox").offsetParent) ccRefresh(); }, 250);

/* ---------- SETUP -> Custom Controls: editorul ---------- */
function ccSetOf(code, from){ // P1..P16, U, G, D1..D4 (from = CC_BASE: ce era in scena)
  const X = from || CC;
  if (code[0] === "P") return {rows:["enc", "bu", "bd"], cols:X.pages[+code.slice(1)], page:true};
  if (code === "U") return {rows:["bu", "bd"], cols:X.user};
  if (code === "G") return {rows:["bu"], cols:X.gpio};
  return {rows:["bu", "bd"], cols:X.daw[+code.slice(1)]};
}
const ccSetName = (code)=> code[0] === "P" ? "USER " + code.slice(1) : code === "U" ? "USER LAYER" : code === "G" ? "GPIO 1–4" : "DAW " + code.slice(1);
/* CLR ALL: toate controalele setului pe OFF, fara nume; RESET ALL CONTROLS: cum erau in scena */
async function ccClearSet(reset){
  const code = CCRT.edit, S = ccSetOf(code), B = reset && typeof CC_BASE !== "undefined" && CC_BASE ? ccSetOf(code, CC_BASE) : null;
  if (reset && !B) return;
  if (typeof weAsk === "function" && await weAsk(reset ? "RESET ALL CONTROLS" : "CLR ALL", [ccSetName(code) + ": " + (reset ? "controalele revin la cele din scenă" : "toate controalele pe OFF, fără nume") + "?"],
    [[null, "CANCEL"], ["yes", reset ? "RESET" : "CLR ALL"]]) !== "yes") return;
  for (let c = 1; c <= 4; c++) for (const r of S.rows){
    const n = S.cols[c] && S.cols[c][r]; if (!n) continue;
    if (B){ const b = B.cols[c] && B.cols[c][r]; if (b){ for (const k of Object.keys(n)) delete n[k]; Object.assign(n, ccClone(b)); } }
    else { n.name = ""; ccSetMode(n, r, "OFF"); }
  }
  buildCC(); buildCCSetup();
  $("status").textContent = (reset ? "RESET ALL CONTROLS: " : "CLR ALL: ") + ccSetName(code) + (reset ? " e cum era în scenă." : " are toate controalele pe OFF.");
}
function ccDefault(kind, k){
  if (kind === "ch" || kind === "ch48" || kind === "midich" || kind === "bank" || kind === "pgm" || kind === "par") return 1;
  if (kind === "midi") return 0;
  if (kind === "dca") return ccDcaVal(dcas[0]);
  if (kind === "mgrp") return ccMgVal(mgrps[0]);
  if (kind === "fx") return "FX1";
  return Array.isArray(kind) ? kind[0] : "";
}
function ccSetMode(n, row, mode){
  const name = n.name || "";
  for (const k of Object.keys(n)) delete n[k];
  n.mode = mode; n.name = name;
  for (const [k, kind] of (CC_F[row === "enc" ? "enc" : "btn"][mode] || [])) if (k !== "CCBK") n[k] = ccDefault(kind, k);
  if (mode === "OTHER" && row !== "enc" && n.other === "CCBANK") n.CCBK = "+1";
}
function ccChOpts(max){
  const out = [];
  for (let i = 1; i <= max; i++){ const o = ccObj(i), id = ccChId(i); out.push([i, i + " · " + id + (o && o.name && o.name !== id ? " " + o.name : "")]); }
  return out;
}
function ccField(n, row, k, kind, onCh){
  const sel = document.createElement("select"); sel.className = "ccf"; sel.title = (k === "ch" && kind === "midich" ? "MIDI CH" : CC_FIELD_NAMES[k] || k);
  let opts;
  if (kind === "ch" || kind === "ch48") opts = ccChOpts(kind === "ch" ? 76 : 48);
  else if (kind === "dca") opts = dcas.map(d=>[ccDcaVal(d), d.id + (d.name ? " · " + d.name : "")]);
  else if (kind === "mgrp") opts = mgrps.map(m=>[ccMgVal(m), m.id.replace("MG", "MGRP ") + (m.name && !/^MGRP\./.test(m.name) ? " · " + m.name : "")]);
  else if (kind === "fx") opts = CC_R(1, 16, "FX").map((f, i)=>[f, f + " · " + ((fxRack[i + 1] || {}).model || "NONE")]);
  else if (kind === "par"){
    const k2 = slotNum(n.fx), m = k2 && fxRack[k2] ? fxRack[k2].model : "NONE", sp = (typeof WFXSPEC !== "undefined" && WFXSPEC.p[m]) || [];
    opts = []; for (let i = 1; i <= 41; i++){ const e = i === 41 ? ["MIX"] : sp[i - 1]; if (i === 41 || e) opts.push([i, i + " · " + (i === 41 ? "FX MIX" : (e[1] === "e" ? e[3] : e[1] === "b" || e[1] === "f" ? e[2] : e[6]) || e[0])]); }
  }
  else if (Array.isArray(kind)) opts = kind.map(x=>[x, ccOptLab(k, x)]);
  else { const [a, b] = CC_NUM[kind] || [0, 127]; opts = []; for (let i = a; i <= b; i++) opts.push([i, String(i)]); }
  const val = n[k] ?? ccDefault(kind, k);
  if (!opts.some(o=>String(o[0]) === String(val))) opts.unshift([val, String(val)]);
  for (const [v, t] of opts){ const o = document.createElement("option"); o.value = v; o.textContent = t; sel.appendChild(o); }
  sel.value = String(val);
  sel.addEventListener("change", ()=>{ n[k] = CC_NUM[kind] ? +sel.value : sel.value; onCh(k === "fx" || k === "other"); });
  return sel;
}
function buildCCSetup(){
  const box = $("ccSetup"); if (!box) return;
  box.innerHTML = "";
  const el = (t, c, x)=>{ const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const top = el("div", "cctop");
  const lab = (t, ctl)=>{ const l = el("label", "msel"); l.appendChild(el("span", "", t)); l.appendChild(ctl); return l; };
  const s = document.createElement("select");
  for (let p = 1; p <= 16; p++){ const o = el("option", "", "USER " + p); o.value = "P" + p; s.appendChild(o); }
  for (const [v, t] of [["U", "USER LAYER (butoanele de jos)"], ["G", "GPIO 1–4"], ["D1", "DAW 1"], ["D2", "DAW 2"], ["D3", "DAW 3"], ["D4", "DAW 4"]]){ const o = el("option", "", t); o.value = v; s.appendChild(o); }
  s.value = CCRT.edit; s.addEventListener("change", ()=>{ CCRT.edit = s.value; if (s.value[0] === "P"){ CC.sel = +s.value.slice(1); buildCC(); } buildCCSetup(); });
  const md = document.createElement("select"); for (const m of (CC_MODES.includes(CC.mode) ? CC_MODES : [CC.mode, ...CC_MODES])){ const o = el("option", "", m); o.value = m; md.appendChild(o); }
  md.value = CC.mode; md.addEventListener("change", ()=>{ CC.mode = md.value; buildCC(); });
  const cm = document.createElement("select"); for (const m of (CC_CMODES.includes(CC.cmode) ? CC_CMODES : [CC.cmode, ...CC_CMODES])){ const o = el("option", "", m); o.value = m; cm.appendChild(o); }
  cm.value = CC.cmode; cm.addEventListener("change", ()=>{ CC.cmode = cm.value; if (typeof buildSurface === "function") buildSurface(); });
  top.append(lab("SEL LAYER", s), lab("BUTTON MODE", md), lab("CHANNEL MODE", cm)); // etichetele din WING Edit (user/sel, mode, cmode)
  { const clr = el("button", "mchk ccclr", "CLR ALL"), rst = el("button", "mchk ccrst", "RESET ALL CONTROLS");
    clr.title = "toate controalele setului ales pe OFF, fără nume"; rst.title = "controalele setului ales revin la cele din scenă";
    clr.addEventListener("click", ()=>ccClearSet(false)); rst.addEventListener("click", ()=>ccClearSet(true)); top.append(clr, rst); }
  for (const k of [1, 2, 3]){ // F1-F3: spre ce send merg encoderele fasiilor
    const f = document.createElement("select");
    for (let v = 1; v <= 24; v++){ const o = el("option", "", v <= 16 ? "BUS " + v : "MTX " + (v - 16)); o.value = v; f.appendChild(o); }
    f.value = CC.cuser[k]; f.addEventListener("change", ()=>{ CC.cuser[k] = +f.value; buildCC(); if (CC.cmode === "U" + k && typeof buildSurface === "function") buildSurface(); });
    top.appendChild(lab("F" + k, f));
  }
  box.appendChild(top);
  const S = ccSetOf(CCRT.edit), grid = el("div", "ccgrid");
  const RN = {enc:"ENCODER", bu:"UPPER BUTTON", bd:"LOWER BUTTON"};
  for (let c = 1; c <= 4; c++){
    const C = S.cols[c], col = el("div", "cccolx");
    if (S.page) col.style.setProperty("--cc", C.led ? wingColor(C.col) : "#555");
    const h = el("div", "ccch"); h.appendChild(el("b", "", (CCRT.edit === "G" ? "GPIO " : "") + c));
    if (S.page){
      const cs = document.createElement("select"); cs.className = "ccf";
      WING_COLORS.forEach((hex, i)=>{ const o = el("option", "", "■ " + (i + 1)); o.value = i + 1; o.style.color = hex; cs.appendChild(o); });
      cs.value = C.col; cs.addEventListener("change", ()=>{ C.col = +cs.value; buildCC(); buildCCSetup(); });
      const lb = el("button", "mchk" + (C.led ? " on" : ""), "LED"); lb.addEventListener("click", ()=>{ C.led = !C.led; buildCC(); buildCCSetup(); });
      h.append(cs, lb);
    }
    col.appendChild(h);
    if (CCRT.edit === "G"){ // GPIO-ul de pe spate: cum e legat si starea lui
      const G = CC.gpio_hw[c - 1], gm = document.createElement("select"); gm.className = "ccf";
      for (const v of ["TGLNO", "TGLNC", "INNO", "INNC", "OUTNO", "OUTNC"]){ const o = el("option", "", v); o.value = v; gm.appendChild(o); }
      gm.value = G.mode; gm.addEventListener("change", ()=>{ G.mode = gm.value; });
      const st = el("button", "mchk" + (G.gpstate ? " on" : ""), "STATE"); st.addEventListener("click", ()=>{ G.gpstate = !G.gpstate; st.classList.toggle("on", G.gpstate); buildCC(); });
      const r = el("div", "ccrow"); r.append(el("small", "", "GPIO " + c + " (MOD / STARE)"), gm, st); col.appendChild(r);
    }
    for (const row of S.rows){
      const n = C[row], r = el("div", "ccrow");
      r.appendChild(el("small", "", RN[row]));
      const nm = document.createElement("input"); nm.type = "text"; nm.maxLength = 16; nm.value = n.name || ""; nm.placeholder = "CONTROL NAME"; nm.title = "CONTROL NAME (16 caractere)"; nm.className = "ccname";
      nm.addEventListener("change", ()=>{ n.name = nm.value.slice(0, 16); buildCC(); });
      const ms = document.createElement("select"); ms.className = "ccf ccmode";
      for (const m of (row === "enc" ? CC_ENC : CC_BTN)){ const o = el("option", "", (row === "enc" ? CC_ENC_NAMES : CC_BTN_NAMES)[m] || m); o.value = m; ms.appendChild(o); }
      if (![...ms.options].some(o=>o.value === n.mode)){ const o = el("option", "", n.mode); o.value = n.mode; ms.prepend(o); }
      ms.value = n.mode || "OFF"; ms.addEventListener("change", ()=>{ ccSetMode(n, row, ms.value); buildCC(); buildCCSetup(); });
      r.append(nm, ms);
      for (const [k, kind] of (CC_F[row === "enc" ? "enc" : "btn"][n.mode] || [])){
        if (k === "CCBK" && n.other !== "CCBANK") continue;
        r.appendChild(ccField(n, row, k, kind, (re)=>{ if (k === "other" && n.other === "CCBANK" && n.CCBK == null) n.CCBK = "+1"; buildCC(); if (re) buildCCSetup(); }));
      }
      const A = row === "enc" ? ccEnc(n) : ccBtn(n, "ed");
      r.appendChild(el("i", "ccwhat", n.mode === "OFF" ? "—" : A ? "→ " + A.name : "→ (nimic în scenă)"));
      col.appendChild(r);
    }
    grid.appendChild(col);
  }
  box.appendChild(grid);
}

/* EXPORT: doar ce s-a schimbat; un control schimbat se scrie intreg (cheile depind de mod) */
function ccExport(d){
  const u = d && d.ce_data && d.ce_data.user; if (!u || !CC_BASE) return;
  sxSet(u, "sel", CC.sel, CC_BASE.sel); sxSet(u, "mode", CC.mode, CC_BASE.mode); sxSet(u, "cmode", CC.cmode, CC_BASE.cmode);
  if (u.cuser) for (const k of [1, 2, 3]) sxSet(u.cuser, String(k), CC.cuser[k], CC_BASE.cuser[k]);
  const gh = d.ce_data.gpio; if (gh) for (let i = 0; i < 4; i++){ const o = gh[i + 1]; if (!o) continue;
    sxSet(o, "mode", CC.gpio_hw[i].mode, CC_BASE.gpio_hw[i].mode); sxSet(o, "gpstate", CC.gpio_hw[i].gpstate, CC_BASE.gpio_hw[i].gpstate); }
  const J = (o)=>JSON.stringify(o);
  const nodes = (dst, cur, base, rows)=>{ for (const r of rows) if (J(cur[r]) !== J(base[r])) dst[r] = ccClone(cur[r]); };
  for (let p = 1; p <= 16; p++) for (let c = 1; c <= 4; c++){
    const C = CC.pages[p][c], B = CC_BASE.pages[p][c];
    if (J(C) === J(B)) continue;
    const pg = u[p] || (u[p] = {}), o = pg[c] || (pg[c] = {});
    sxSet(o, "col", C.col, B.col); sxSet(o, "led", C.led, B.led);
    nodes(o, C, B, ["enc", "bu", "bd"]);
  }
  const sets = [["user", CC.user, CC_BASE.user, ["bu", "bd"]], ["gpio", CC.gpio, CC_BASE.gpio, ["bu"]],
    ...[1, 2, 3, 4].map(i=>["daw" + i, CC.daw[i], CC_BASE.daw[i], ["bu", "bd"]])];
  for (const [k, cur, base, rows] of sets) for (let c = 1; c <= 4; c++){
    if (J(cur[c]) === J(base[c])) continue;
    const s = u[k] || (u[k] = {}), o = s[c] || (s[c] = {}); nodes(o, cur[c], base[c], rows);
  }
}
