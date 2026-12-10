"use strict";
/* WING-LIVE SETUP, ca pe consola (cards/wlive din scena): PARALLEL MODE (IND / PAR),
   AUTO INPUT SELECT (OFF / 1 / 2), [ STOP ] / [ PLAY ] / [ RECORD ] INPUT (KEEP / MAIN / ALT), si pe
   fiecare card REC TRACKS (32 / 16 / 8) si PLAY MODE (PLAY / A->B / LOOP).
   PLAY MODE-ul cardului 1 conduce transportul: LOOP o ia de la capat la
   sfarsit, A->B canta in bucla intre punctele A si B. */
function parseWlive(ae){
  const w = ((ae && ae.cards) || {}).wlive || {}, one = (v, ok, d)=> ok.includes(String(v)) ? String(v) : d;
  const cfg = (n)=> ((w[String(n)] || {}).cfg) || {};
  return {sdlink:one(w.sdlink, ["IND", "PAR"], "IND"), autoin:one(w.autoin, ["OFF", "1", "2"], "OFF"), meters:w.meters !== false,
    auto_stop:one(w.auto_stop, ["KEEP", "MAIN", "ALT"], "KEEP"), auto_play:one(w.auto_play, ["KEEP", "MAIN", "ALT"], "KEEP"),
    auto_rec:one(w.auto_rec, ["KEEP", "MAIN", "ALT"], "KEEP"),
    rectracks:[1, 2].map(n=>one(cfg(n).rectracks, ["32", "16", "8"], "32")),
    playmode:[1, 2].map(n=>one(cfg(n).playmode, ["PLAY", "A->B", "LOOP"], "PLAY"))};
}
let WLIVE = Object.assign(parseWlive(null), {a:null, b:null});
/* AUTO INPUT SELECT (cards/wlive/autoin), ca pe WING: cand transportul cardului ales porneste
   ([ PLAY ] INPUT) sau se opreste ([ STOP ] INPUT), ALT SW trece pe MAIN sau pe ALT; KEEP lasa cum e.
   [ RECORD ] INPUT se pastreaza in scena (simulatorul nu scrie pe card). */
function wliveAutoIn(ev){
  const n = WLIVE.autoin; if (n !== "1" && n !== "2") return false;
  if (typeof REC === "undefined" || !REC.cards || !REC.cards[+n]) return false;
  const v = WLIVE[{play:"auto_play", stop:"auto_stop", rec:"auto_rec"}[ev]];
  if (v !== "MAIN" && v !== "ALT") return false;
  const on = v === "ALT"; if (!!ioState.altsw === on || typeof setAltSw !== "function") return false;
  setAltSw(on);
  const st = $("status"), msg = "AUTO INPUT SELECT: " + (ev === "play" ? "PLAY" : "STOP") + " → " + v + " (ALT SW " + (on ? "ON" : "OFF") + ")";
  st.textContent = ev === "play" && st.textContent ? st.textContent + " · " + msg : msg;
  return true;
}
const wliveMode = ()=> WLIVE.playmode[0];
/* din onPlayerMsg: true daca a sarit (bucla) */
function wliveLoop(){
  if (!REC.playing || !REC.len) return false;
  const m = wliveMode();
  if (m === "A->B" && WLIVE.a != null && WLIVE.b != null && WLIVE.b > WLIVE.a && REC.pos >= WLIVE.b){ recSeek(WLIVE.a); return true; }
  if (m === "LOOP" && REC.pos >= REC.len){ recSeek(0); return true; }
  return false;
}
function setWliveAB(which){
  if (which === "clear"){ WLIVE.a = WLIVE.b = null; }
  else {
    WLIVE[which] = REC.pos;
    if (WLIVE.a != null && WLIVE.b != null && WLIVE.a > WLIVE.b){ const t = WLIVE.a; WLIVE.a = WLIVE.b; WLIVE.b = t; }
    if (which === "b" && wliveMode() !== "A->B" && WLIVE.a != null){ WLIVE.playmode[0] = "A->B"; } // A si B puse: bucla A->B
  }
  buildWlive(); if (typeof markUI === "function") markUI();
}
function buildWlive(){
  const box = $("wliveBox"); if (!box) return;
  box.innerHTML = "";
  const row = (cls)=>{ const r = document.createElement("div"); r.className = "wlrow " + (cls || ""); box.appendChild(r); return r; };
  const r1 = row();
  // etichetele din WING Edit: sdlink = PARALLEL MODE, autoin = AUTO INPUT SELECT, meters = SHOW METERS
  r1.appendChild(WP.wseg("PARALLEL MODE", ["IND", "PAR"], WLIVE.sdlink, (v)=>{ WLIVE.sdlink = v; }, ["OFF", "ON"]));
  r1.appendChild(WP.wseg("SHOW METERS", ["0", "1"], WLIVE.meters ? "1" : "0", (v)=>{ WLIVE.meters = v === "1"; }, ["OFF", "ON"]));
  r1.appendChild(WP.wseg("AUTO INPUT SELECT", ["OFF", "1", "2"], WLIVE.autoin, (v)=>{ WLIVE.autoin = v; }, ["OFF", "SD CARD 1", "SD CARD 2"]));
  for (const [k, lab] of [["auto_stop", "[ STOP ]  INPUT"], ["auto_play", "[ PLAY ]  INPUT"], ["auto_rec", "[ RECORD ]  INPUT"]])
    r1.appendChild(WP.wseg(lab, ["KEEP", "MAIN", "ALT"], WLIVE[k], (v)=>{ WLIVE[k] = v; }));
  for (const n of [0, 1]){
    const r = row("card");
    const h = document.createElement("b"); h.className = "wlcard"; h.textContent = "SD CARD " + (n + 1); r.appendChild(h);
    r.appendChild(WP.wseg("REC TRACKS", ["32", "16", "8"], WLIVE.rectracks[n], (v)=>{ WLIVE.rectracks[n] = v; }, ["32-CH", "16-CH", "8-CH"]));
    r.appendChild(WP.wseg("PLAY MODE", ["PLAY", "A->B", "LOOP"], WLIVE.playmode[n], (v)=>{ WLIVE.playmode[n] = v; buildWlive(); }, ["PLAY", "A → B", "LOOP"]));
    if (n === 0){
      const ab = document.createElement("div"); ab.className = "wlab";
      const fmt = (v)=> v == null ? "—" : fmtTime(v);
      const b = (txt, fn, title)=>{ const e = document.createElement("button"); e.className = "libhb"; e.textContent = txt; e.title = title; e.addEventListener("click", fn); return e; };
      ab.append(b("A · " + fmt(WLIVE.a), ()=>setWliveAB("a"), "pune A unde e acum transportul"),
        b("B · " + fmt(WLIVE.b), ()=>setWliveAB("b"), "pune B unde e acum transportul (pornește A → B)"),
        b("✕", ()=>setWliveAB("clear"), "șterge A și B"));
      r.appendChild(ab);
    }
  }
  const n = document.createElement("p"); n.className = "note";
  n.textContent = "PLAY MODE-ul cardului 1 conduce transportul de sus: LOOP o ia de la capăt, A → B cântă în buclă între A și B (le pui cu transportul oprit sau din mers). "
    + "AUTO INPUT SELECT: când pornește / se oprește transportul cardului ales, ALT SW trece pe MAIN sau ALT după [ PLAY ] INPUT / [ STOP ] INPUT (KEEP = rămâne cum e; pauza contează ca STOP). "
    + "Restul (PARALLEL MODE, SHOW METERS, [ RECORD ] INPUT, REC TRACKS) sunt setările consolei: se citesc din scenă și se scriu la EXPORT.";
  box.appendChild(n);
}
