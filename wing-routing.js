/* wing-routing.js — ROUTING ca in WING Edit + pagina INPUT a canalului.

   ROUTING are trei pagini:
   - INPUTS: sursele consolei pe grupuri (LOCAL, AES50 A / B / C, CARD, USB...)
     cu nume, mod M / ST, gain, 48V, mute, polaritate si cine le foloseste;
   - OUTPUTS: fiecare port de iesire si ce semnal pleaca pe el (BUS1 L,
     MAIN3, A26...). OUTPUTS -> CARD decide ce se inregistreaza pe fiecare
     pista de card, deci si ce pista canta fiecare canal la redare;
   - CANALE: sursa MAIN si ALT a fiecarui canal / AUX, ca pe pagina INPUT.
   Pagina INPUT a canalului: SOURCE / ALT SOURCE / ALT, GAIN / 48V / MODE ale
   sursei, TRIM, polaritate (Ø), BAL (stereo) si DELAY de intrare.

   Foloseste globalele paginii (ioState, strips, cardMap, setWing...). */

// numele grupurilor ca in WING Edit (LOCAL IN, ST CONNECT, USB PLAYER, AES/EBU IN, USER SIGNAL, OSCILLATOR ...)
const RT_IN_GROUPS = [["LCL", "LOCAL IN"], ["AUX", "AUX IN"], ["A", "AES50 A"], ["B", "AES50 B"], ["C", "AES50 C"],
  ["SC", "ST CONNECT"], ["USB", "USB"], ["CRD", "WLIVE PLAY"], ["MOD", "MODULE"], ["PLAY", "USB PLAYER"], // cu placa WING-LIVE, ca in WING Edit ["AES", "AES/EBU IN"],
  ["USR", "USER SIGNAL"], ["OSC", "OSCILLATOR"]];
const RT_OUT_GROUPS = [["LCL", "LOCAL OUT"], ["AUX", "AUX OUT"], ["A", "AES50 A"], ["B", "AES50 B"], ["C", "AES50 C"],
  ["SC", "ST CONNECT"], ["USB", "USB"], ["CRD", "WLIVE REC"], ["MOD", "MODULE"], ["REC", "REC"], ["AES", "AES/EBU OUT"]];
/* semnalele interne care pot pleca pe o iesire (perechi L / R) */
const RT_INT_GROUPS = [["BUS", "BUS", 32], ["MAIN", "MAIN", 8], ["MTX", "MATRIX", 16], ["SEND", "FX SEND", 32], ["MON", "MONITOR", 4]]; // SEND = intrarea FX1..16 (L / R)
const RT_PRE = ["LCL", "A", "B", "C"]; // grupurile cu preamp (GAIN, 48V)
const RT_DEF_IN = {LCL:24, AUX:8, A:48, B:48, C:48, SC:32, USB:48, CRD:64, MOD:64, PLAY:4, AES:2, USR:48, OSC:2};
const RT_DEF_OUT = {LCL:8, AUX:8, A:48, B:48, C:48, SC:32, USB:48, CRD:64, MOD:64, REC:4, AES:2};

let rtTab = "in", rtGrp = {in:"A", out:"CRD"}, rtSel = {in:0, out:0};
/* SOURCES, ca pe WING 3.1: mai multe surse selectate deodata (SHIFT / CMD-clic sau tras peste ele);
   culoarea, iconita, MODE, MUTE, Ø, GAIN, 48V ... se schimba pe toate. rtMulti = numerele din grupul curent. */
let rtMulti = [], rtDragFrom = 0, rtDragged = false;
const rtMultiOn = ()=> rtTab === "in" && rtMulti.length > 1;
const rtRange = (a, b)=>{ const o = []; for (let k = Math.min(a, b); k <= Math.max(a, b); k++) o.push(k); return o; };
/* ca setSrcField, dar pe toate sursele selectate (cand sunt mai multe si src e una din ele) */
function rtSrcSet(src, key, v){
  const p = srcParts(src);
  if (!p || !rtMultiOn() || p.grp !== rtGrp.in || !rtMulti.includes(p.n)) return setSrcField(src, key, v);
  for (const k of rtMulti) setSrcField(p.grp + k, key, v);
}

const rtEsc = (t)=> String(t ?? "").replace(/[&<>"]/g, (c)=>({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"})[c]);
const rtGrpName = (g)=> (RT_IN_GROUPS.find(x=>x[0] === g) || RT_OUT_GROUPS.find(x=>x[0] === g) || RT_INT_GROUPS.find(x=>x[0] === g) || [g, g])[1];
/* USB AUDIO (usbacfg) si SC CONFIG (sccfg) din SETUP: cate porturi USB / StageConnect
   are consola. USB "intrari/iesiri" (8/8, 16/16 ...); SC "iesiri/intrari", cum il arata
   WING Edit ("0/32" = "0 OUT / 32 IN"). AUTO = toate. i: 1 = intrari, 2 = iesiri */
function rtCfgLim(g, i){
  if (typeof CONS === "undefined" || (g !== "USB" && g !== "SC")) return Infinity;
  const m = /^(\d+)\/(\d+)$/.exec(String(CONS[g === "USB" ? "aeg.usbacfg" : "aeg.sccfg"] || ""));
  return m ? +m[g === "SC" ? 3 - i : i] : Infinity;
}
function rtNin(g){ return Math.min((ioState.nin && ioState.nin[g]) || RT_DEF_IN[g] || 0, rtCfgLim(g, 1)); }
function rtNout(g){ return Math.min((ioState.nout && ioState.nout[g]) || RT_DEF_OUT[g] || 0, rtCfgLim(g, 2)); }
/* INITIALIZE SOURCE: valorile unei surse noi de pe WING (ca porturile nefolosite din scena) */
function rtSrcInit(src){
  const p = srcParts(src); if (!p) return;
  const e = rtInEntry(p.grp, p.n) || {};
  if (e.mode === "ST" || e.mode === "M/S") setSrcField(p.grp + (p.n % 2 ? p.n + 1 : p.n - 1), "mode", "M"); // perechea stereo se desface
  for (const [k, v] of [["name", ""], ["col", 1], ["icon", 0], ["tags", ""], ["mode", "M"], ["mute", false], ["pol", false], ["vph", false], ["rcvc", false], ["rmt", ""]]) setSrcField(src, k, v);
  if (RT_PRE.includes(p.grp)) setSrcField(src, "g", 0);
}
function rtInEntry(g, n, make){
  if (!ioState.in) ioState.in = {};
  if (!ioState.in[g]) ioState.in[g] = {};
  if (make && !ioState.in[g][n]) ioState.in[g][n] = {};
  return ioState.in[g][n] || {};
}
/* eticheta unei surse: "A11 · Amvon", "BUS1 L · Monitor COR", "MTX7 L · Reverb" */
function rtSrcLabel(src, short){
  const p = srcParts(src); if (!p) return "OFF";
  const kind = {MTX:"mtx", BUS:"bus", MAIN:"main"}[p.grp];
  if (kind){
    const id = p.grp + Math.ceil(p.n / 2), r = routeEntry(kind, id), side = (p.n % 2) ? "L" : "R";
    return id + " " + side + (!short && r && r.name ? " · " + r.name : "");
  }
  if (p.grp === "MON") return "MON" + Math.ceil(p.n / 2) + " " + ((p.n % 2) ? "L" : "R");
  if (p.grp === "SEND"){ const k = Math.ceil(p.n / 2), fx = typeof fxRack !== "undefined" && fxRack[k] ? fxRack[k].model : ""; // FX SEND: ce intra in FX k
    return "FX" + k + " " + ((p.n % 2) ? "L" : "R") + (!short && fx && fx !== "NONE" ? " · " + fx : ""); }
  const e = ioIn(src), nm = (e.name || e.tags || "").trim();
  if (p.grp === "USR" && typeof usrCfg === "function"){ // USER SIGNAL: ce semnal ia
    const u = usrCfg(p.n), sig = p.n <= USR_SIG;
    const what = u.grp === "OFF" ? "OFF" : u.grp + u.in + (sig ? " " + u.tap + (u.lr !== "L+R" ? " " + u.lr : "") : "");
    return "USR" + p.n + (!short ? " · " + (nm ? nm + " · " : "") + (sig ? "" : "PATCH ") + what : "");
  }
  return p.grp + p.n + (!short && nm ? " · " + nm : "");
}
/* canalele care asculta o sursa (si a doua jumatate a unei perechi ST) */
function rtUsers(src){
  const p = srcParts(src); if (!p) return [];
  return strips.filter(c=>{
    const s = srcParts(srcOf(c)); if (!s || s.grp !== p.grp) return false;
    return s.n === p.n || (isStereoCh(c) && s.n + 1 === p.n);
  }).map(c=>c.id);
}
/* lista de surse pentru un dropdown: grupuri de intrare (+ interne la iesiri) */
function rtSrcOptions(withInternal, withOff){
  const opts = [];
  if (withOff) opts.push(["OFF", "OFF"]);
  for (const [g, name] of RT_IN_GROUPS){
    const n = rtNin(g); if (!n) continue;
    const items = [];
    for (let i = 1; i <= n; i++) items.push([g + i, rtSrcLabel(g + i)]);
    opts.push({group:name, items});
  }
  if (withInternal) for (const [g, name, n] of RT_INT_GROUPS){
    const items = [];
    for (let i = 1; i <= n; i++) items.push([g + i, rtSrcLabel(g + i)]);
    opts.push({group:name, items});
  }
  return opts;
}

/* ---------- schimbari (se aud pe loc) ------------------------------------ */
/* canalele isi refac legaturile: pe card se reface player-ul (alte piste) */
function rtRewire(ids){
  if (!actx || !nodes) return;
  if (REC.mode === "card"){ setupPlayer(); return; }
  for (const c of strips) if (!ids || ids.includes(c.id)) buildChannelChain(c);
  // un canal mutat de pe o sursa interna pe o intrare n-are take pornit: mixul reporneste
  if (playing && strips.some(c=>(!ids || ids.includes(c.id)) && !internalSrc(c) && chRun[c.id] && !chRun[c.id].src)){ stopMix(); startMix(); }
}
function rtAfter(){
  if (typeof refreshChain === "function" && cur) refreshChain();
  if (typeof refreshFlow === "function" && cur) refreshFlow();
  if (typeof updateSummary === "function" && cur) updateSummary();
  if (typeof updateCardInfo === "function") updateCardInfo();
  if ($("routingCard") && $("routingCard").offsetParent !== null) buildRouting();
  if (typeof buildRecSetup === "function") buildRecSetup(); // porturile REC ale USB RECORDER-ului
}
/* sursa MAIN sau ALT a unui canal */
function setChSource(c, which, src){
  src = (!src || src === "OFF") ? null : src;
  if (which === "alt") setWing(c, "inp", "alt", src);
  else setChField(c, "source", src);
  if (cur && cur.id === c.id && which !== "alt") cur.source = src;
  const relabel = which !== "alt" && c.clink && typeof syncLink === "function" && syncLink(c); // LINK: numele noii surse
  rtRewire([c.id]); applyChannel(c); rtAfter();
  if (relabel) nameRefreshUI();
  if (cur && cur.id === c.id) buildChInput();
}
function setChAlt(c, on){ setWing(c, "inp", "altsrc", !!on); rtRewire([c.id]); applyChannel(c); rtAfter(); if (cur && cur.id === c.id) buildChInput(); }
function setAltSw(on){ ioState.altsw = !!on; rtRewire(); for (const c of strips) applyChannel(c); rtAfter(); if (cur && !isRoute(cur)) buildChInput(); }
function setAltOvr(on){ ioState.altovr = !!on; setAltSw(ioState.altsw); if (typeof buildRouting === "function") buildRouting(); }
function setChAuto(c, on){ setWing(c, "inp", "srcauto", !!on); rtRewire([c.id]); applyChannel(c); rtAfter(); if (cur && cur.id === c.id) buildChInput(); }
function setChInp(c, key, v){
  setWing(c, "inp", key, v); applyChannel(c);
  if (typeof refreshChain === "function") refreshChain();
  if (typeof refreshFlow === "function") refreshFlow();
  if (typeof updateSummary === "function") updateSummary();
}
/* modul sursei (M / ST): canalele pe ea devin mono / stereo */
function setSrcField(src, key, v){
  const p = srcParts(src); if (!p) return;
  const e = rtInEntry(p.grp, p.n, true);
  if (v === "" || v === false || v == null || (key === "mode" && v === "M")) delete e[key]; else e[key] = v;
  const near = (x)=>{ const s = srcParts(x); return s && s.grp === p.grp && Math.abs(s.n - p.n) <= 1; };
  const users = strips.filter(c=> near(srcOf(c)) || (typeof patchSrc === "function" && near(patchSrc(srcOf(c))))).map(c=>c.id); // si canalele pe USER PATCH
  if (key === "mode") rtRewire(users);
  if (p.grp === "OSC" && typeof applyOsc === "function") applyOsc(p.n); // MUTE pe oscilator
  if (p.grp === "USR" && typeof applyUsr === "function") applyUsr(p.n); // MUTE / Ø / ST pe user signal
  if (p.grp === "PLAY" && typeof applyPlayMute === "function") applyPlayMute(); // MUTE / Ø pe USB PLAYER
  if ((key === "name" || key === "col" || key === "icon") && typeof relinkSrc === "function" && relinkSrc(p.grp + p.n)) nameRefreshUI(); // LINK
  for (const id of users){ const c = strips.find(x=>x.id === id); if (c) applyChannel(c); }
  rtAfter();
}
/* COPY CUSTOMIZATION, ca in WING Edit: SRC->CH da numele, culoarea si iconita sursei canalelor
   care o folosesc; CH->SRC le ia de la canal (primul, daca sunt mai multe) si le pune pe sursa */
function rtCopyCust(src, users, toCh){
  const p = srcParts(src); if (!p || !users.length) return;
  const e = rtInEntry(p.grp, p.n) || {};
  if (toCh){
    for (const id of users){
      const c = stripById(id); if (!c) continue; const t = (cur && cur.id === id) ? cur : c;
      setChLook(t, "name", e.name || ""); setChLook(t, "col", +e.col || 1); setChLook(t, "icon", +e.icon || 0);
    }
    if (typeof nameRefreshUI === "function") nameRefreshUI();
    $("status").textContent = "COPY CUSTOMIZATION SRC->CH: " + users.join(", ") + " iau numele, culoarea și iconița lui " + src + (e.name ? " („" + e.name + "”)" : "") + ".";
  } else {
    const c = stripById(users[0]), w = c ? workFor(c) : null; if (!w) return;
    setSrcField(src, "name", String(w.name || "").trim()); setSrcField(src, "col", +w.col > 1 ? +w.col : ""); setSrcField(src, "icon", +w.icon || "");
    $("status").textContent = "COPY CUSTOMIZATION CH->SRC: " + src + " ia numele, culoarea și iconița lui " + users[0] + (w.name ? " („" + w.name + "”)" : "") + ".";
  }
  buildRouting();
}
/* SOURCES: culoarea (12 WING), iconita si tag-urile sursei; canalele legate (LINK) le iau */
function rtSrcLook(box, src, e){
  const cr = WP.el("div", "rtcols");
  WING_COLORS.forEach((hex, k)=>{
    const b = WP.el("button", "rtc" + ((e.col || 1) === k + 1 ? " on" : ""), String(k + 1)); b.style.background = hex; b.style.color = inkOn(hex);
    b.addEventListener("click", ()=>{ rtSrcSet(src, "col", k === 0 ? "" : k + 1); buildRouting(); });
    cr.appendChild(b);
  });
  const lc = WP.el("label", "rtlab", "COLOR"); lc.appendChild(cr); box.appendChild(lc);
  if (typeof buildIconPick === "function"){
    const ib = WP.el("button", "rticon", ""); ib.innerHTML = iconSvg(e.icon || 0) + "<span>" + esc(iconName(e.icon || 0)) + "</span>";
    const ip = WP.el("div", "wicons rtipick"); ip.hidden = true;
    ib.addEventListener("click", ()=>{ ip.hidden = !ip.hidden; if (!ip.hidden) buildIconPick(ip, e.icon || 0, (n)=>{ rtSrcSet(src, "icon", n || ""); ib.innerHTML = iconSvg(n) + "<span>" + esc(iconName(n)) + "</span>"; }); });
    const li = WP.el("label", "rtlab", "ICON"); li.appendChild(ib); box.appendChild(li); box.appendChild(ip);
  }
  if (rtMultiOn()) return; // TAGS si NUMELE sunt ale fiecarei surse
  const tg = document.createElement("input"); tg.type = "text"; tg.value = e.tags || ""; tg.maxLength = 80; tg.placeholder = "ex. Cor,Voce"; tg.className = "rtname";
  tg.addEventListener("change", ()=>setSrcField(src, "tags", tg.value.trim()));
  const lt = WP.el("label", "rtlab", "TAGS"); lt.appendChild(tg); box.appendChild(lt);
  tagChips(tg);
}
/* TAGS ca in WING Edit: fiecare tag e o eticheta cu x, plus ADD TAG si CLEAR. Lucreaza peste
   campul de text (care ramane): schimbarile trec prin "change"-ul lui, deci si prin regulile lui. */
function tagChips(input, holder){
  const box = holder || WP.el("div", "tagchips"); if (!holder) input.insertAdjacentElement("afterend", box);
  const list = ()=> String(input.value || "").split(",").map(t=>t.trim()).filter(Boolean);
  const put = (L)=>{ input.value = L.join(","); input.dispatchEvent(new Event("change")); render(); };
  function render(){
    box.innerHTML = "";
    for (const t of list()){
      const c = WP.el("span", "tagchip"); c.appendChild(WP.el("b", "", t));
      const x = WP.el("button", "tagx", "×"); x.title = "scoate tag-ul " + t;
      x.addEventListener("click", ()=>put(list().filter(q=>q !== t))); c.appendChild(x); box.appendChild(c);
    }
    const add = WP.el("button", "tagadd", "ADD TAG");
    add.addEventListener("click", async ()=>{
      const v = typeof weAskName === "function" ? await weAskName("ADD TAG", "Tag nou (fără virgulă)", "") : prompt("ADD TAG");
      if (v == null) return; const t = String(v).replace(/,/g, " ").trim(); if (!t) return;
      if (!list().includes(t)) put([...list(), t]);
    });
    const clr = WP.el("button", "tagclr", "CLEAR"); clr.disabled = !list().length;
    clr.addEventListener("click", ()=>put([]));
    box.append(add, clr);
  }
  input.addEventListener("change", ()=>setTimeout(render, 0));
  input._chips = render; render(); return box;
}
/* USER SIGNAL (1-24): SOURCE + numar, TAP, TAKE; USER PATCH (25-48): intrarea fizica */
function rtUsrEdit(box, i){
  const u = usrCfg(i), sig = i <= USR_SIG;
  const grps = sig ? ["OFF", "CH", "AUX", "BUS", "MAIN", "MTX"] : ["OFF", "LCL", "AUX", "A", "B", "C", "SC", "USB", "CRD", "MOD", "PLAY", "AES"];
  const nOf = (g)=> sig ? ({CH:40, AUX:8, BUS:16, MAIN:4, MTX:8}[g] || 0) : rtNin(g);
  const nameOf = (g, n)=>{
    if (sig){
      const kind = {BUS:"bus", MAIN:"main", MTX:"mtx"}[g];
      const o = kind ? routeEntry(kind, g + n) : strips.find(c=>c.id === g + n);
      return g + n + (o && o.name ? " · " + o.name : "");
    }
    const e = rtInEntry(g, n), nm = (e.name || e.tags || "").trim(); return g + n + (nm ? " · " + nm : "");
  };
  const wrap = WP.el("div", "rtusr");
  const mk = (label, opts, val, fn)=>{
    const l = WP.el("label", "rtlab", label), sl = document.createElement("select");
    for (const [v, t] of opts){ const o = document.createElement("option"); o.value = v; o.textContent = t; sl.appendChild(o); }
    sl.value = String(val); sl.addEventListener("change", ()=>fn(sl.value)); l.appendChild(sl); return l;
  };
  wrap.appendChild(mk(sig ? "SOURCE" : "PATCH", grps.map(g=>[g, g === "OFF" ? "OFF" : sig && g === "AUX" ? "AUX CH" : rtGrpName(g)]), u.grp, (v)=>{ setUsrField(i, "grp", v); setUsrField(i, "in", 1); }));
  if (u.grp !== "OFF"){
    const n = nOf(u.grp), opts = [];
    for (let k = 1; k <= n; k++) opts.push([k, nameOf(u.grp, k)]);
    wrap.appendChild(mk("NR.", opts, Math.min(u.in, n || 1), (v)=>setUsrField(i, "in", +v)));
  }
  box.appendChild(wrap);
  if (sig){
    box.appendChild(WP.wseg("TAP", ["PRE", "POST"], u.tap, (v)=>setUsrField(i, "tap", v), ["PRE FADER", "POST PROCESSING"])); // ca in WING Edit
    box.appendChild(WP.wseg("TAKE", ["L+R", "L", "R"], u.lr, (v)=>setUsrField(i, "lr", v), ["L+R MONO", "L", "R"]));
    box.appendChild(WP.el("p", "note", "USER SIGNAL: ia semnalul de pe un canal / AUX / bus / main / matrice (PRE FADER = după procesare, înainte de fader; POST PROCESSING = după fader și pan) și îl dă ca sursă: pune USR " + i + " pe un canal (ROUTING → CANALE) sau pe un port de ieșire."));
  } else box.appendChild(WP.el("p", "note", "USER PATCH: USR " + i + " trimite la o intrare fizică. Un canal cu sursa USR " + i + " cântă pista de pe card a intrării alese."));
}
/* ce pleaca pe un port de iesire; pe CARD asta muta pistele */
/* OUTPUTS cu mai multe porturi selectate: sursele merg in bloc (SRC, SRC+1, ...), ca in WING Edit */
function rtGroupLen(grp){
  const e = RT_INT_GROUPS.find(x=>x[0] === grp); if (e) return e[2];
  return rtNin(grp);
}
function rtSeqSrc(src, k){
  if (!src || src === "OFF") return "OFF";
  const p = srcParts(src); if (!p) return src;
  const n = p.n + k; return n <= rtGroupLen(p.grp) ? p.grp + n : "OFF";
}
function rtSeqHint(src, len){ const a = rtSeqSrc(src, 0), b = rtSeqSrc(src, len - 1); return a === "OFF" ? "alege prima sursă" : a + "…" + b; }
function rtOutSeq(g, list, src){
  if (!ioState.out) ioState.out = {};
  if (!ioState.out[g]) ioState.out[g] = {};
  list.forEach((n, k)=>{ const s = rtSeqSrc(src, k); if (s === "OFF") delete ioState.out[g][n]; else ioState.out[g][n] = s; });
  if (g === "CRD"){ cardMap = cardMapFromIo(ioState); if (REC.mode === "card") setupPlayer(); }
  rtAfter();
  $("status").textContent = "ROUTING: " + g + " " + list[0] + (list.length > 1 ? "–" + list[list.length - 1] : "") + " ← " + (src === "OFF" ? "OFF" : rtSeqHint(src, list.length)) + ".";
}
async function rtUnassignOut(g, list){
  const used = list.filter(n=>((ioState.out || {})[g] || {})[n]);
  if (typeof weAsk === "function" && await weAsk("UNASSIGN", ["Remove all selected sources?",
      {t:g + " " + list.join(", ") + (used.length ? " · " + used.length + " legate" : " · niciunul nu e legat"), cls:"dim"}], [[null, "CANCEL"], ["ok", "OK"]]) !== "ok") return 0;
  rtOutSeq(g, list, "OFF"); buildRouting(); return used.length;
}
function setOutSrc(g, n, src){
  if (!ioState.out) ioState.out = {};
  if (!ioState.out[g]) ioState.out[g] = {};
  if (!src || src === "OFF") delete ioState.out[g][n]; else ioState.out[g][n] = src;
  if (g === "CRD"){ cardMap = cardMapFromIo(ioState); if (REC.mode === "card") setupPlayer(); }
  rtAfter();
}

/* ---------- pagina INPUT a canalului (si AUX) ------------------------------ */
function buildChInput(){
  const hdr = $("chInHdr"), box = $("chInBox");
  if (!hdr || !box || !cur || isRoute(cur)) return;
  hdr.innerHTML = ""; box.innerHTML = "";
  const W = wingOf(cur);
  if (!W.inp) W.inp = {trim:0, inv:false, bal:0, dlyon:false, dly:0, dlymode:"M", altsrc:false, alt:null};
  const ip = W.inp, src = srcOf(cur), se = ioIn(src), stereo = isStereoCh(cur);
  const fSrc = WP.hfield("MAIN IN", rtSrcLabel(cur.source, true), {options:rtSrcOptions(true, true), value:cur.source || "OFF",
    onSelect:(v)=>setChSource(cur, "main", v), cls:"model"});
  fSrc.title = "SELECT MAIN INPUT: sursa principală a canalului (MAIN GROUP / MAIN IN)";
  const fAlt = WP.hfield("ALT IN", ip.alt ? rtSrcLabel(ip.alt, true) : "OFF", {options:rtSrcOptions(true, true), value:ip.alt || "OFF",
    onSelect:(v)=>setChSource(cur, "alt", v)});
  const bAlt = WP.obtn("ALT", !!ip.altsrc, (v)=>setChAlt(cur, v));
  bAlt.title = "Canalul ascultă sursa ALT (ex. pista de pe card, pentru virtual soundcheck)";
  fAlt.title = "sursa ALT a canalului (ALT GROUP / ALT IN)";
  const bAuto = WP.obtn("ALT AUTOSW", !!ip.srcauto, (v)=>setChAuto(cur, v));
  bAuto.title = "ALT AUTOSW (in/set/srcauto): canalul trece pe ALT odată cu comutatorul global ALT INPUT";
  const hasPre = RT_PRE.includes((srcParts(src) || {}).grp);
  const fG = WP.hfield("GAIN", hasPre && se.g != null ? (se.g > 0 ? "+" : "") + (+se.g).toFixed(1) + " dB" : "—");
  const f48 = WP.hfield("PHANTOM", hasPre ? (se.vph ? "ON" : "OFF") : "—"); f48.title = "PHANTOM (48V) pe sursa canalului";
  const fMode = WP.hfield("MODE", se.mode === "M/S" ? "M/S" : stereo ? "ST" : "M", {options:[["M", "M · mono"], ["ST", "ST · stereo (perechea " + rtSrcLabel(src, true) + " + următoarea)"],
    ["M/S", "M/S · mid / side (perechea: MID + SIDE → L / R)"]],
    value:se.mode === "ST" || se.mode === "M/S" ? se.mode : "M", onSelect:(v)=>{ setSrcField(src, "mode", v); buildChInput(); }});
  if (!srcParts(src) || /^(BUS|MTX|MAIN|MON)$/.test(srcParts(src).grp)) fMode.querySelector("select") && (fMode.querySelector("select").disabled = true);
  const P_TRIM = WM.L("trim", "TRIM", -18, 18, 361, "dB", 0); // ca pe WING: pasi de 0,1 dB
  const rTrim = WP.hring(P_TRIM, +ip.trim || 0, (v)=>setChInp(cur, "trim", v), {label:"TRIM"});
  const bPol = WP.obtn("POLARITY", !!ip.inv, (v)=>setChInp(cur, "inv", v)); bPol.title = "POLARITY: polaritate inversată (Ø)";
  const bMute = WP.obtn("MUTE", !!cur.muted, (v)=>setMute(cur, v));
  hdr.append(fSrc, fAlt, bAlt, bAuto, fG, f48, fMode, rTrim, WP.el("span", "sp"), bPol, bMute);
  if (ioState.altsw || ioState.altovr){ const n = WP.el("div", "whf"); n.innerHTML = "<small>" + (ioState.altovr ? "GLOBAL INPUT SELECT OVERRIDE · " : "") + "ALT INPUT</small><b style=\"color:#f5a623\">"
    + (ioState.altovr ? (ioState.altsw ? "ALT" : "MAIN") : "ON") + "</b>"; hdr.insertBefore(n, rTrim); }
  if (ioState.altovr){ bAlt.classList.add("dim"); bAuto.classList.add("dim"); }
  // randurile de parametri
  const row = (title, items)=>{ const r = WP.el("div", "wparams wfxrow"); r.appendChild(WP.el("div", "whst", title)); for (const x of items) r.appendChild(x); box.appendChild(r); return r; };
  const pTrim = WP.wpar(P_TRIM, +ip.trim || 0, (v)=>{ setChInp(cur, "trim", v); rTrim.setValue(v); });
  const P_BAL = WM.L("bal", "BAL", -9, 9, 181, "dB", 0);
  const pBal = WP.wpar(P_BAL, +ip.bal || 0, (v)=>setChInp(cur, "bal", v));
  if (!stereo){ pBal.classList.add("ns"); pBal.title = "BAL e doar pe canale stereo"; }
  row("TRIM & BALANCE", [pTrim, pBal]);
  const dmode = ip.dlymode || "M";
  const DLPS = {M:WM.L("dly", "DELAY", 0, 150, 1501, "m", 0), FT:WM.L("dly", "DELAY", 0.5, 500, 1000, "ft", 0.5), // ca pe WING: 0..150 m, 0,5..500 ft,
    MS:WM.L("dly", "DELAY", 0.5, 500, 4996, "ms", 0.5), SMP:WM.L("dly", "DELAY", 16, 500, 485, "smp", 16)} /* 0,5..500 ms, 16..500 smp */, DLP = DLPS[dmode] || DLPS.M;
  const bDly = WP.obtn(ip.dlyon ? "DELAY ON" : "DELAY OFF", !!ip.dlyon, (v)=>{ setChInp(cur, "dlyon", v); bDly.textContent = v ? "DELAY ON" : "DELAY OFF"; showMs(); });
  const pDly = WP.wpar(DLP, +ip.dly || 0, (v)=>{ setChInp(cur, "dly", v); showMs(); });
  const sMode = WP.wseg("DLY MODE", ["M", "FT", "MS", "SMP"], dmode, (v)=>{
    const ms = wingDelayMs({on:true, dly:W.inp.dly, mode:W.inp.dlymode}), P = DLPS[v] || DLPS.M; // aceeasi intarziere, alta unitate
    setChInp(cur, "dlymode", v); setChInp(cur, "dly", +Math.min(P.b, Math.max(P.a, dlyFromMs(ms, v))).toFixed(3)); buildChInput(); }, ["METERS", "FEET", "MS", "SAMPLES"]);
  const ms = WP.el("div", "whf"); ms.innerHTML = "<small>DELAY</small><b></b>";
  const showMs = ()=>{ const v = wingDelayMs({on:W.inp.dlyon, dly:W.inp.dly, mode:W.inp.dlymode}); ms.querySelector("b").textContent = v ? v.toFixed(2) + " ms" : "—"; };
  showMs();
  const r2 = row("DELAY", [bDly, pDly, sMode, ms]); r2.classList.add("wdlyrow");
  const info = WP.el("p", "note wfxnote");
  const users = rtUsers(src).filter(id=>id !== cur.id);
  const card = cardMap[src];
  info.textContent = "Sursa ascultată: " + rtSrcLabel(src) + (src !== cur.source ? " (ALT)" : "")
    + (stereo ? " — stereo (L + R)" : "")
    + (card ? " · pe card: cardul " + card.card + ", pista " + card.track : (internalSrc(cur) ? " · semnal intern" : " · nu e pe card"))
    + (users.length ? " · o mai folosesc: " + users.join(", ") : "")
    + ". Sursa și cardul se schimbă și din ROUTING.";
  box.appendChild(info);
}

/* ---------- ecranul ROUTING ------------------------------------------------ */
function buildRouting(){
  const tabs = $("rtTabs"); if (!tabs) return;
  tabs.innerHTML = "";
  for (const [k, t] of [["in", "INPUTS"], ["out", "OUTPUTS"], ["ch", "CHANNELS"], ["card", "CARD"]]){
    const b = WP.el("button", "rttab" + (rtTab === k ? " on" : ""), t);
    b.addEventListener("click", ()=>{ if (rtTab !== k) rtMulti = []; rtTab = k; buildRouting(); });
    tabs.appendChild(b);
  }
  const sw = WP.el("button", "rttab rtalt" + (ioState.altsw ? " on" : ""), "ALT INPUT " + (ioState.altsw ? "ON" : "OFF"));
  sw.title = ioState.altovr ? "ALT INPUT, comutatorul global, cu OVERRIDE: toate canalele trec pe MAIN / ALT odată cu el" : "ALT INPUT, comutatorul global: canalele pe ALT AUTOSW trec pe sursa ALT";
  sw.addEventListener("click", ()=>setAltSw(!ioState.altsw));
  const ov = WP.el("button", "rttab rtalt" + (ioState.altovr ? " on" : ""), "OVERRIDE " + (ioState.altovr ? "ON" : "OFF"));
  ov.title = "GLOBAL INPUT SELECT OVERRIDE (io/autoaltovr): ALT SW decide pentru toate canalele, peste MAIN / ALT-ul fiecăruia";
  ov.addEventListener("click", ()=>setAltOvr(!ioState.altovr));
  tabs.appendChild(WP.el("span", "sp"));
  if (rtTab === "in"){ // CLEAR HA REMOTE, ca in WING Edit
    const hr = WP.el("button", "rttab rtalt rthaclr", "CLEAR HA REMOTE");
    hr.title = "toate comutatoarele HA REMOTE ale surselor pe OFF";
    hr.addEventListener("click", ()=>rtClearHaRemote()); tabs.appendChild(hr);
  }
  tabs.appendChild(ov); tabs.appendChild(sw);
  const wrap = $("rtWrap"), cardBox = $("rtCardBox");
  wrap.style.display = rtTab === "card" ? "none" : "";
  cardBox.style.display = rtTab === "card" ? "" : "none";
  if (rtTab === "card"){ updateCardInfo(); return; }
  if (rtTab === "ch") return rtChannels();
  rtGroupsCol(); rtGridBuild(); rtEditBuild();
}
/* CLEAR HA REMOTE: toate sursele cu HA REMOTE pornit trec pe OFF (se scrie la EXPORT) */
async function rtClearHaRemote(){
  const on = [];
  for (const [g, ports] of Object.entries(ioState.in || {})) for (const [n, e] of Object.entries(ports || {})) if (e && e.rmt && e.rmt !== "OFF") on.push(g + n);
  const info = on.length ? on.length + " surse au HA REMOTE pornit: " + on.slice(0, 12).join(", ") + (on.length > 12 ? "…" : "") : "nicio sursă nu are HA REMOTE pornit";
  if (typeof weAsk === "function" && await weAsk("CLEAR HA REMOTE", ["ALL SOURCE HA REMOTE SWITCHES WILL BE SET TO OFF", {t:info, cls:"dim"}],
    [[null, "CANCEL"], ["ok", "OK"]]) !== "ok") return 0;
  for (const s of on) setSrcField(s, "rmt", "");
  buildRouting(); $("status").textContent = "CLEAR HA REMOTE: " + on.length + " surse pe OFF."; return on.length;
}
function rtGroupsCol(){
  const box = $("rtGroups"); box.innerHTML = ""; box.style.display = "";
  const list = rtTab === "in" ? RT_IN_GROUPS : RT_OUT_GROUPS;
  for (const [g, name] of list){
    const n = rtTab === "in" ? rtNin(g) : rtNout(g); if (!n) continue;
    const used = rtTab === "in" ? strips.filter(c=>(srcParts(srcOf(c)) || {}).grp === g).length : Object.keys((ioState.out || {})[g] || {}).length;
    const b = WP.el("button", "rtg" + (rtGrp[rtTab] === g ? " on" : ""));
    b.innerHTML = "<b>" + rtEsc(name) + "</b><small>" + n + (used ? " · " + used + (rtTab === "in" ? " canale" : " legate") : "") + "</small>";
    b.addEventListener("click", ()=>{ rtGrp[rtTab] = g; rtSel[rtTab] = 0; rtMulti = []; buildRouting(); });
    box.appendChild(b);
  }
}
function rtGridBuild(){
  const box = $("rtGrid"); box.innerHTML = ""; box.className = "rtgrid";
  const g = rtGrp[rtTab], n = rtTab === "in" ? rtNin(g) : rtNout(g);
  for (let i = 1; i <= n; i++){
    const t = WP.el("button", "rtp" + (rtSel[rtTab] === i ? " sel" : ""));
    if (rtTab === "in"){
      const e = rtInEntry(g, i), users = rtUsers(g + i), nm = (e.name || e.tags || "").trim();
      t.classList.toggle("used", users.length > 0);
      t.innerHTML = "<i class=\"rtcol\"></i>" + (+e.icon && typeof iconSvg === "function" ? iconSvg(e.icon, "rtic") : "") + "<small>" + g + i + (e.mode === "ST" ? " <em>ST</em>" : e.mode === "M/S" ? " <em>M/S</em>" : "") + (e.vph ? " <em class=\"p48\">48V</em>" : "") + "</small>"
        + "<b>" + rtEsc(nm || "—") + "</b><span>" + rtEsc(users.join(" ") || (RT_PRE.includes(g) && e.g != null ? (e.g > 0 ? "+" : "") + e.g + " dB" : "")) + "</span>";
      if (e.col) t.querySelector(".rtcol").style.background = wingColor(e.col);
      if (e.mute) t.classList.add("muted");
    } else {
      const src = ((ioState.out || {})[g] || {})[i] || null;
      t.classList.toggle("used", !!src);
      t.innerHTML = "<small>" + g + i + (g === "CRD" ? " · card " + (i <= 32 ? 1 : 2) + " p" + (i <= 32 ? i : i - 32) : "") + "</small><b>" + rtEsc(src ? rtSrcLabel(src, true) : "OFF") + "</b><span>" + rtEsc(src ? (rtSrcLabel(src).split(" · ")[1] || "") : "") + "</span>";
    }
    if (rtMulti.length > 1 && rtMulti.includes(i)) t.classList.add("msel");
    t.dataset.n = i;
    t.addEventListener("click", (ev)=>{
      if (rtDragged){ rtDragged = false; return; }
      const T = rtTab; // INPUTS si OUTPUTS: SHIFT = interval, CMD / CTRL = cate unul, tras = interval
      if (ev.shiftKey && rtSel[T]){ rtMulti = rtRange(rtSel[T], i); }
      else if (ev.metaKey || ev.ctrlKey){
        const cur = rtMulti.length ? rtMulti.slice() : (rtSel[T] ? [rtSel[T]] : []);
        rtMulti = cur.includes(i) ? cur.filter(x=>x !== i) : [...cur, i].sort((a, b)=>a - b);
        if (!rtMulti.includes(rtSel[T])) rtSel[T] = rtMulti[0] || 0;
        if (!rtSel[T]) rtSel[T] = i;
      } else { rtSel[T] = i; rtMulti = []; }
      buildRouting();
    });
    t.addEventListener("pointerdown", (ev)=>{ if (ev.button === 0 && !ev.shiftKey && !ev.metaKey && !ev.ctrlKey){ rtDragFrom = i; rtDragged = false; } });
    box.appendChild(t);
  }
  {
    box.onpointermove = (ev)=>{
      if (!rtDragFrom || !(ev.buttons & 1)) return;
      const hit = document.elementFromPoint(ev.clientX, ev.clientY), tl = hit && hit.closest && hit.closest(".rtp");
      const j = tl && box.contains(tl) ? +tl.dataset.n : 0; if (!j || (j === rtDragFrom && !rtDragged)) return;
      rtDragged = true; rtMulti = rtRange(rtDragFrom, j);
      box.querySelectorAll(".rtp").forEach(x=>x.classList.toggle("msel", rtMulti.includes(+x.dataset.n)));
    };
  }
}
/* sfarsitul tragerii peste surse: prima e cea editata, restul primesc aceleasi schimbari */
document.addEventListener("pointerup", ()=>{
  if (!rtDragFrom) return;
  const from = rtDragFrom; rtDragFrom = 0;
  if (!rtDragged) return;
  if (rtMulti.length < 2) rtMulti = [];
  rtSel[rtTab] = from; buildRouting();
  setTimeout(()=>{ rtDragged = false; }, 0); // clicul de dupa pointerup nu mai reseteaza selectia
});
function rtEditBuild(){
  const box = $("rtEdit"); box.innerHTML = "";
  const g = rtGrp[rtTab], i = rtSel[rtTab];
  if (!i){ box.appendChild(WP.el("p", "note", rtTab === "in"
      ? "Alege o sursă: vezi numele, modul (M / ST), gain-ul și cine o folosește. ST face din ea și următoarea o pereche stereo."
      : "Alege un port: alegi ce semnal pleacă pe el. Pe CARD asta hotărăște ce sursă e pe fiecare pistă — și ce pistă cântă fiecare canal la redare.")); return; }
  const multi = rtMultiOn();
  // 3,4,5,6,7,10 -> "3–7, 10"
  const rng = (L)=>{ const o = []; for (let k = 0; k < L.length; k++){ let e = k; while (e + 1 < L.length && L[e + 1] === L[e] + 1) e++; o.push(e > k ? L[k] + "–" + L[e] : String(L[k])); k = e; } return o.join(", "); };
  const h = WP.el("h3", "", rtGrpName(g) + " " + (multi ? rng(rtMulti) : i)); box.appendChild(h);
  if (multi){
    box.appendChild(WP.el("p", "note", rtMulti.length + " surse selectate, ca pe WING (firmware 3.1): CULOARE, ICONIȚA, MODE, MUTE, Ø, GAIN, 48V și HA REMOTE se schimbă pe toate. Valorile arătate sunt ale lui " + g + i + "."));
    const clr = WP.el("button", "rtgo", "doar " + g + i); clr.addEventListener("click", ()=>{ rtMulti = []; buildRouting(); }); box.appendChild(clr);
  }
  if (rtTab === "in"){
    const src = g + i, e = rtInEntry(g, i);
    if (!multi){
    const name = document.createElement("input"); name.type = "text"; name.value = e.name || ""; name.placeholder = "nume"; name.className = "rtname";
    name.addEventListener("change", ()=>setSrcField(src, "name", name.value.trim()));
    const lab = WP.el("label", "rtlab", "NAME"); lab.appendChild(name); box.appendChild(lab);
    const ren = WP.el("button", "rtgo rtren", "RENAME"); ren.title = "RENAME: numele sursei, ca în WING Edit";
    ren.addEventListener("click", async ()=>{
      const v = typeof weAskName === "function" ? await weAskName("RENAME", rtGrpName(g) + " " + i, e.name || "") : null;
      if (v == null) return; setSrcField(src, "name", v.slice(0, 32)); buildRouting();
    });
    box.appendChild(ren);
    }
    rtSrcLook(box, src, e); // CULOARE, ICONITA, TAGS (ca pe pagina SOURCES din WING Edit)
    { // INITIALIZE SOURCE, ca in WING Edit (pe toate sursele selectate)
      const ini = WP.el("button", "rtgo rtinit", "INITIALIZE");
      ini.title = "INITIALIZE SOURCE: nume, culoare, iconiță, tags, MODE M, GAIN 0 dB, 48V / MUTE / Ø oprite";
      ini.addEventListener("click", async ()=>{
        const list = multi ? rtMulti.map((k)=>g + k) : [src], lab = rtGrpName(g) + " " + (multi ? rng(rtMulti) : i);
        if (typeof weAsk === "function" && await weAsk("INITIALIZE SOURCE", [lab,
          {t:"nume, culoare, iconiță, tags, MODE M" + (RT_PRE.includes(g) ? ", GAIN 0 dB, 48V" : "") + " / MUTE / Ø oprite", cls:"dim"},
          {t:"canalele care o folosesc rămân pe ea", cls:"dim"}], [[null, "CANCEL"], ["init", "INITIALIZE"]]) !== "init") return;
        for (const x of list) rtSrcInit(x);
        buildRouting(); $("status").textContent = "INITIALIZE SOURCE: " + lab + " e pe valorile de pornire.";
      });
      box.appendChild(ini);
    }
    if (!multi){ // COPY CUSTOMIZATION: SRC->CH sau CH->SRC
      const cp = WP.el("button", "rtgo rtcopy", "COPY CUSTOMIZATION");
      cp.title = "SRC->CH: canalele care folosesc sursa iau numele, culoarea și iconița ei · CH->SRC: sursa le ia de la canal";
      cp.addEventListener("click", async ()=>{
        const us = rtUsers(src), lab = rtGrpName(g) + " " + i;
        if (!us.length){ await weAsk("COPY CUSTOMIZATION", [lab, {t:"niciun canal nu folosește sursa asta", cls:"dim"}], [["ok", "OK"]]); return; }
        const a = await weAsk("COPY CUSTOMIZATION", [lab + "  ⇄  " + us.join(", "),
          {t:"SRC->CH: " + us.join(", ") + " iau numele, culoarea și iconița sursei", cls:"dim"},
          {t:"CH->SRC: sursa ia numele, culoarea și iconița lui " + us[0], cls:"dim"}], [[null, "CANCEL"], ["c2s", "CH->SRC"], ["s2c", "SRC->CH"]]);
        if (a === "s2c" || a === "c2s") rtCopyCust(src, us, a === "s2c");
      });
      box.appendChild(cp);
    }
    box.appendChild(WP.wseg("MODE", ["M", "ST", "M/S"], e.mode === "ST" || e.mode === "M/S" ? e.mode : "M", (v)=>{ for (const k of (multi ? rtMulti : [i])){ setSrcField(g + k, "mode", v); setSrcField(g + (k % 2 ? k + 1 : k - 1), "mode", v); } if (multi) buildRouting(); }, ["MONO", "STEREO", "M/S"]));
    const r = WP.el("div", "rtbtns");
    r.append(WP.obtn("MUTE", !!e.mute, (v)=>{ rtSrcSet(src, "mute", v ? 1 : 0); if (multi) buildRouting(); }), WP.obtn("Ø", !!e.pol, (v)=>rtSrcSet(src, "pol", v ? 1 : 0)));
    box.appendChild(r);
    if (g === "OSC"){ // OSCILATORUL: MODE, LEVEL, FREQ (doar la SINE)
      const oc = oscCfg(i);
      box.appendChild(WP.wseg("OSC", ["SINE", "PINK", "WHITE"], oc.mode, (v)=>{ setOscField(i, "mode", v); buildRouting(); }));
      const ob = WP.el("div", "rtosc");
      ob.appendChild(WP.wpar(WM.L("lvl", "LEVEL", -40, 6, 69, "dB", -20), +oc.lvl, (v)=>setOscField(i, "lvl", v)));
      if (oc.mode === "SINE") ob.appendChild(WP.wpar(WM.G("f", "FREQ", 20, 20000, 2323, "Hz", 1000), +oc.f, (v)=>setOscField(i, "f", v)));
      box.appendChild(ob);
      box.appendChild(WP.el("p", "note", "Oscilatorul consolei: pune OSC " + i + " ca sursă pe un canal (ROUTING → CANALE) sau pe un port de ieșire. Pornește audio-ul (▶) ca să-l auzi."));
    }
    if (g === "USR") rtUsrEdit(box, i);
    if (g === "PLAY") box.appendChild(WP.el("p", "note", "USB PLAYER: fișierul se încarcă în SETUP → USB Player (" + (typeof PLAYER !== "undefined" && PLAYER.name ? PLAYER.name + " · " + PLAYER.state : "niciun fișier") + "). Stereo = PLAY 1 / 2."));
    if (RT_PRE.includes(g)){ // PREAMP: GAIN, 48V, HA REMOTE
      const pa = WP.el("div", "rtosc");
      pa.appendChild(WP.wpar(WM.L("g", "GAIN", -3, 45.5, 98, "dB", 0), e.g != null ? +e.g : 0, (v)=>rtSrcSet(src, "g", +(+v).toFixed(1))));
      box.appendChild(pa);
      const rb = WP.el("div", "rtbtns");
      rb.append(WP.obtn("48V", !!e.vph, (v)=>{ rtSrcSet(src, "vph", v ? 1 : 0); if (multi) buildRouting(); }),
        WP.obtn("RCV CUST", !!e.rcvc, (v)=>rtSrcSet(src, "rcvc", v ? 1 : 0)));
      rb.lastChild.title = "REMOTE CUSTOMIZATIONS SYNC (rcvc)";
      box.appendChild(rb);
      box.appendChild(WP.wseg("HA REMOTE", ["OFF", "AES A", "AES B", "AES C"], e.rmt || "OFF", (v)=>rtSrcSet(src, "rmt", v === "OFF" ? "" : v)));
      box.appendChild(WP.el("p", "note", "Preamp-ul consolei. Pista de pe card e înregistrată după el, deci la redare nu schimbă sunetul; se scrie la EXPORT."));
    }
    const users = rtUsers(src), card = cardMap[src];
    box.appendChild(WP.el("p", "note", (users.length ? "Folosită de: " + users.join(", ") : "Niciun canal pe ea.")
      + (card ? " · Se înregistrează pe cardul " + card.card + ", pista " + card.track + "." : (g === "CRD" ? " · Redarea pistei " + i + " de pe card." : " · Nu e pe card."))));
    for (const id of users){ const b = WP.el("button", "rtgo", "→ " + id); b.addEventListener("click", ()=>{ loadChannel(id); showHome(); showChTab("input"); }); box.appendChild(b); }
    // SOURCE SOLO (cfg/solo/srcsolo): asculti sursa bruta, inainte de canal
    const en = (SOLO_CFG.srcsolo || "OFF") !== "OFF", on = !!(outListen && outListen.src && outListen.g === g && outListen.i === i);
    const sb = WP.obtn(on ? "SRC SOLO · ON" : "SRC SOLO", on, (v)=>{
      if (v && !startSrcListen(src)) $("status").textContent = "sursa " + src + " nu cântă acum (niciun canal sau mixul e oprit).";
      if (!v) stopOutListen(); buildRouting(); });
    sb.classList.add("rtlisten");
    if (!en){ sb.disabled = true; sb.title = "SOURCE SOLO e OFF: pornește-l în SETUP → MONITOR / SOLO (CH39 sau AUX7), ca pe WING."; }
    box.appendChild(sb);
    box.appendChild(WP.el("p", "note", en ? "SOLO pe sursă: auzi pista brută în monitor (fără TRIM, EQ, dinamică), prin " + SOLO_CFG.srcsolo + ". CLR SOLO îl oprește."
      : "SOURCE SOLO e OFF în scenă (SETUP → MONITOR / SOLO)."));
  } else {
    const src = ((ioState.out || {})[g] || {})[i] || "OFF", mo = rtTab === "out" && rtMulti.length > 1, list = mo ? rtMulti.slice() : [i];
    if (mo){
      box.appendChild(WP.el("p", "note", list.length + " porturi selectate, ca în WING Edit: sursa aleasă merge pe primul port, următoarele primesc sursele de după ea (" + rtSeqHint(src, list.length) + "). UNASSIGN le scoate pe toate."));
      const clr = WP.el("button", "rtgo", "doar " + g + i); clr.addEventListener("click", ()=>{ rtMulti = []; buildRouting(); }); box.appendChild(clr);
    }
    const f = WP.hfield("SOURCE", rtSrcLabel(src), {options:rtSrcOptions(true, true), value:src, onSelect:(v)=>{ if (mo){ rtOutSeq(g, list, v); buildRouting(); } else setOutSrc(g, i, v); }, cls:"model"});
    box.appendChild(f);
    { // UNASSIGN, ca in WING Edit: "Remove all selected sources?"
      const un = WP.el("button", "rtgo rtunas", "UNASSIGN");
      un.title = "scoate sursa de pe " + (mo ? "toate porturile selectate" : "port");
      un.addEventListener("click", ()=>rtUnassignOut(g, list)); box.appendChild(un);
    }
    if (g === "CRD"){
      const card = i <= 32 ? 1 : 2, tr = i <= 32 ? i : i - 32;
      const users = src !== "OFF" ? strips.filter(c=>{ const m = cardMap[srcOf(c)]; return m && m.card === card && m.track === tr; }).map(c=>c.id) : [];
      box.appendChild(WP.el("p", "note", "Cardul " + card + ", pista " + tr + ". " + (users.length ? "O cântă: " + users.join(", ") + "." : "Niciun canal nu cântă pista asta.")
        + ((ioState.rectracks || [32, 32])[card - 1] < tr ? " Cardul înregistrează doar " + ioState.rectracks[card - 1] + " piste." : "")));
    } else {
      // LISTEN: auzi in monitor ce pleaca pe port (ex. mixul de in-ear de pe A11 / A12)
      const can = !!outListenSide(src), on = !!(outListen && outListen.g === g && outListen.i === i);
      const lb = WP.obtn(on ? "LISTEN · ON" : "LISTEN", on, (v)=>{ if (v) startOutListen(g, i); else stopOutListen(); buildRouting(); });
      lb.classList.add("rtlisten");
      if (!can){ lb.disabled = true; lb.title = "Se poate asculta doar un BUS / MAIN / MATRIX (ieșirile din intrări merg direct, fără mix)."; }
      box.appendChild(lb);
      box.appendChild(WP.el("p", "note", can ? "LISTEN pune în monitor ce pleacă pe acest port (după delay-ul rutei)"
        + (on && outListen.pair ? ", împreună cu portul următor (perechea stereo)" : "") + ". CLR SOLO îl oprește. Routing-ul se păstrează la SAVE."
        : "Portul ia o intrare direct sau e OFF; routing-ul se păstrează la SAVE."));
    }
  }
}
/* CANALE: sursa MAIN / ALT pentru toate canalele si AUX-urile */
function rtChannels(){
  $("rtGroups").style.display = "none"; $("rtEdit").innerHTML = "";
  const box = $("rtGrid"); box.innerHTML = ""; box.className = "rtgrid rtchs";
  const head = WP.el("div", "rtrow rthead");
  head.innerHTML = "<span>CANAL</span><span>SOURCE</span><span>ALT SOURCE</span><span>ALT</span><span>MOD</span><span>CARD</span>";
  box.appendChild(head);
  const opts = rtSrcOptions(true, true);
  for (const c of strips){
    const w = workFor(c), ip = (w.wing && w.wing.inp) || {}, src = srcOf(c), card = cardMap[patchSrc(src)];
    const r = WP.el("div", "rtrow" + (src !== c.source ? " alt" : ""));
    const nm = WP.el("button", "rtgo", c.id + (c.name ? " " + c.name : ""));
    nm.addEventListener("click", ()=>{ loadChannel(c.id); showHome(); showChTab("input"); });
    const mk = (val, fn)=>{ const s = document.createElement("select");
      for (const o of opts){ if (o.group){ const og = document.createElement("optgroup"); og.label = o.group; for (const x of o.items){ const op = document.createElement("option"); op.value = x[0]; op.textContent = x[1]; og.appendChild(op); } s.appendChild(og); }
        else { const op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; s.appendChild(op); } }
      s.value = val || "OFF"; s.addEventListener("change", ()=>fn(s.value)); return s; };
    const sm = mk(c.source, (v)=>setChSource(c, "main", v)), sa = mk(ip.alt, (v)=>setChSource(c, "alt", v));
    const ab = WP.obtn("ALT", !!ip.altsrc, (v)=>setChAlt(c, v)); ab.title = ip.srcauto ? "ALT · AUTO: urmează ALT SW" : "ALT";
    if (ip.srcauto) ab.classList.add("auto");
    const md = WP.el("span", "rtmode", isStereoCh(c) ? (srcMS(srcOf(c)) ? "M/S" : "ST") : "M");
    const cd = WP.el("span", "rtcard", card ? "c" + card.card + " p" + card.track + (isStereoCh(c) ? "+" + (card.track + 1) : "") : (internalSrc(c) ? "intern" : "—"));
    r.append(nm, sm, sa, ab, md, cd);
    box.appendChild(r);
  }
}
