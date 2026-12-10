/* wing-keys.js — SHORTCUT KEYS, ca in WING Edit (SETUP → GENERAL → OPERATION → SHORTCUT KEYS).
   Comenzile si categoriile sunt cele din WING Edit: GENERAL, FADER LAYER, CHANNEL (SELECTED),
   SHOW CONTROL, SD1 / SD2 / USB RECORDER CONTROL. Fiecare comanda poate avea una sau mai multe
   taste: "+" adauga una (New key-mapping), clic pe o tasta o schimba sau o scoate, iar
   "reset to defaults" revine la cele implicite. Ca wing_edit.keys in WING Edit, tastele tin de
   calculatorul asta (localStorage wingsim.keys), nu de scena. */
const KEYS_STORE = "wingsim.keys", KEYS_SCALE = "wingsim.scale";
const KEYS_MAC = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || "");
const KEY_CATS = ["GENERAL", "FADER LAYER", "CHANNEL (SELECTED)", "SHOW CONTROL", "SD1 RECORDER CONTROL", "SD2 RECORDER CONTROL", "USB RECORDER CONTROL"];
const KEY_CMDS = [];
let KEYS = {}, keyRec = null;
const keysOpen = new Set(["GENERAL"]);
function kc(cat, id, label, def, run, rep){ KEY_CMDS.push({cat, id, label, def:def ? [].concat(def) : [], run, rep:!!rep}); }
const kSt = (t)=>{ const s = document.getElementById("status"); if (s) s.textContent = t; };
const kMod = KEYS_MAC ? "Cmd+" : "Ctrl+";

/* ---------- ce fac comenzile ---------- */
const keyViewOn = (v)=> !!document.querySelector('.view[data-view="' + v + '"].on');
function keyView(v){ if (typeof showView === "function") showView(v); }
function keySetup(t, toggle){
  if (toggle && keyViewOn("setup") && typeof setupTab !== "undefined" && setupTab === t){ keyView("home"); return; }
  keyView("setup"); if (typeof setupShowTab === "function") setupShowTab(t);
}
function keyToggleView(v){ keyView(keyViewOn(v) ? "home" : v); }
function keyChPage(d){ // channel-strip PAGES UP / DOWN: HOME si blocurile canalului, in ordinea din lant
  if (!cur || typeof showChTab !== "function") return;
  const tabs = [...new Set(["home", ...[...document.querySelectorAll("#chChain .cb")].map(b=>b.dataset.tab)])];
  const i = Math.max(0, tabs.indexOf(chTab));
  if (!keyViewOn("home")) keyView("home");
  showChTab(tabs[(i + d + tabs.length) % tabs.length]);
}
function keyStripIds(){
  const ch = [...((document.getElementById("chSel") || {}).options || [])].map(o=>o.value).filter(Boolean);
  const rt = (typeof BUS_DEFS !== "undefined") ? [...BUS_DEFS, ...MAIN_DEFS, ...MTX_DEFS].map(d=>d.id) : [];
  return [...ch, ...rt.filter(id=>!ch.includes(id))];
}
function keySelStrip(id){
  const r = id && anyById(id); if (!r) return;
  if (isRoute(r)) loadRoute(r.kind, r.id);
  else { loadChannel(r.id); if (typeof surfOnSelect === "function") surfOnSelect(r.id); }
  kSt("SELECT: " + r.id + (r.name ? " · " + r.name : ""));
}
function keyStrip(how){
  const L = keyStripIds(); if (!L.length) return;
  const i = cur ? L.indexOf(cur.id) : -1;
  const j = how === "first" ? 0 : how === "last" ? L.length - 1 : i < 0 ? 0 : Math.max(0, Math.min(L.length - 1, i + how));
  keySelStrip(L[j]);
}
function keyLayer(d){
  if (typeof layers === "undefined" || !layers.length) return;
  setBank((layerSel + d + layers.length) % layers.length);
  const L = layers[layerSel]; kSt("FADER LAYER: " + ((L && L.name) || "LAYER " + (layerSel + 1)));
}
function keyUserLayer(n){
  const i = (typeof layers !== "undefined" ? layers : []).findIndex(L=>String(L.name || "").trim().toUpperCase() === "USER " + n);
  if (i < 0){ kSt("FADER LAYER: nu e niciun strat USER " + n + " (✎ EDIT → INIT → USER " + n + ")."); return; }
  setBank(i); kSt("FADER LAYER: USER " + n);
}
function keySurface(sec){ // LEFT / CENTER / RIGHT / COMPACT / RACK / EXTERN / VIRTUAL SURFACE: straturile acelei sectiuni
  if (typeof SECT === "undefined" || !SECT[sec] || !SECT[sec].layers.length){ kSt("SURFACE " + sec + ": scena n-are straturi pentru secțiunea asta."); return; }
  if (consLy && consLy.sec === sec){ consLy = null; lyCol = "WE"; buildLayerButtons(); buildSurface(); kSt("FADER LAYER: straturile WING Edit"); return; }
  setConsLayer(sec, Math.max(0, (SECT[sec].sel || 1) - 1));
}
function keyFx(k){ // Toggle FX n window: fereastra POP OUT a FX-ului
  if (typeof fxPopOut === "function"){ if (fxPops[k]) fxPopClose(k); else fxPopOut(k); return; }
  if (keyViewOn("effects") && fxSel === k){ keyView("home"); return; }
  keyView("effects"); fxSel = k; if (typeof buildFxRack === "function") buildFxRack();
}
function keyCh(){ if (!cur){ kSt("Selectează întâi un canal."); return null; } return cur; }
function keyRefresh(){ if (!cur) return; if (isRoute(cur)) loadRoute(cur.kind, cur.id); else loadChannel(cur.id); }
function keyBlk(node, label){
  const c = keyCh(); if (!c) return;
  if (node === "gate" && (isRoute(c) || c.kind === "aux")){ kSt(c.id + ": n-are GATE."); return; }
  const W = wingOf(c); if (!W || !W[node]) return;
  const v = !W[node].on; chEdit(node, "on", v); keyRefresh();
  kSt(c.id + " · " + label + " " + (v ? "ON" : "OFF"));
}
function keyIns(n){
  const c = keyCh(); if (!c) return;
  const cfg = insCfgOf(c.id); if (!cfg || !cfg[n]){ kSt(c.id + ": n-are " + (n === "1" ? "PRE" : "POST") + " INSERT."); return; }
  const v = !cfg[n].on; setInsOn(c, n, v); kSt(c.id + " · " + insLabel(c, n) + " " + (v ? "ON" : "OFF"));
}
function keyFdr(d){
  const c = keyCh(); if (!c) return;
  const r = document.getElementById("faderRange"); if (!r) return;
  const st = (typeof OPS !== "undefined" && OPS.fdrfine) ? 0.1 : 1, v0 = +r.value;
  const nv = v0 <= -60 && d > 0 ? -59 : Math.max(-60, Math.min(10, Math.round((v0 + d * st) * 10) / 10));
  r.value = nv; r.dispatchEvent(new Event("input"));
  kSt(c.id + " · FADER " + (nv <= -60 ? "−oo" : (nv > 0 ? "+" : "") + nv.toFixed(1) + " dB"));
}
function keyName(){
  const c = keyCh(); if (!c) return;
  keyView("home"); if (typeof showChTab === "function") showChTab("home");
  const b = document.querySelector('#homeTabs button[data-h="name"]'); if (b) b.click();
  const i = document.getElementById("chNameIn"); if (i){ i.focus(); i.select(); }
}
function keyTalk(k){ setTalk(k, !talkOn[k]); if (typeof syncTalkUI === "function") syncTalkUI(); kSt("TALKBACK " + k + ": " + (talkOn[k] ? "ON" : "OFF")); }
function keyScaleSet(s){ // Increase / Decrease / Reset global size, ca guiscale in WING Edit
  const v = Math.max(0.6, Math.min(1.6, Math.round((+s || 1) * 100) / 100));
  const de = document.documentElement;
  de.style.zoom = v === 1 ? "" : String(v); de.style.setProperty("--gz", String(v));
  try{ if (v === 1) localStorage.removeItem(KEYS_SCALE); else localStorage.setItem(KEYS_SCALE, String(v)); }catch(_){}
  return v;
}
const keyScale = ()=> +(document.documentElement.style.getPropertyValue("--gz") || 1) || 1;
function keySize(d){ const v = keyScaleSet(d === 0 ? 1 : keyScale() + d * 0.1); kSt("GLOBAL SIZE: " + Math.round(v * 100) + "%" + (v === 1 ? " (Standard)" : "")); }
/* SD1 / SD2: cardul WING-LIVE (amandoua canta impreuna, deci transportul e acelasi) */
function keySd(){ if (typeof REC === "undefined" || REC.mode !== "card"){ kSt("WING-LIVE: încarcă întâi cardul (pagina WING-LIVE)."); return false; } return true; }
function keySdPlay(){ if (typeof REC !== "undefined" && REC.mode === "card") recToggle(); else if (typeof togglePlay === "function") togglePlay(); }
function keySdStop(){ if (!keySd()) return; recPause(); recSeek(0); kSt("WING-LIVE: STOP"); }
function keySdSkip(d){ if (!keySd()) return; recSeek(Math.max(0, REC.pos + d * 10 * REC.rate)); }
function keySdMark(d){ if (!keySd()) return; markJump(d); }
function keySdSession(n, d){
  const s = document.getElementById("card" + n + "Session");
  if (!s || !s.options.length){ kSt("SD" + n + ": nicio sesiune încărcată."); return; }
  const i = Math.max(0, Math.min(s.options.length - 1, s.selectedIndex + d)); if (i === s.selectedIndex) return;
  s.selectedIndex = i; s.dispatchEvent(new Event("change")); kSt("SD" + n + " SESSION: " + s.value);
}
/* USB: PLAYER-ul (2TRK) si USB RECORDER-ul */
function keyUsbPlay(){ if (typeof PLAYER === "undefined") return; if (PLAYER.state === "PLAY") playerPause(); else playerPlay(); }
function keyUsbStop(){ if (typeof PLAYER !== "undefined") playerStop(); if (typeof USBREC !== "undefined" && USBREC.on) recStop(); }
function keyUsbRec(){ const b = document.getElementById("recBtn"); if (b) b.click(); }

/* ---------- comenzile, in ordinea din WING Edit ---------- */
const PG = [["HOME", "home"], ["MIXVIEW", "mixview"], ["EFFECTX", "effects"], ["METERS", "meters"], ["ROUTING", "routing"], ["SETUP", "setup"]];
PG.forEach(([t, v], i)=>kc("GENERAL", "pg." + v, "Show " + t + " page", "Alt+Digit" + (i + 1), ()=>keyView(v)));
kc("GENERAL", "pg.monitor", "Show MONITOR page", "Alt+Digit7", ()=>keySetup("MONITOR"));
kc("GENERAL", "pg.library", "Show LIBRARY page", "Alt+Digit8", ()=>keyView("library"));
kc("GENERAL", "pg.assign", "Show ASSIGN page", null, ()=>keyView("groups"));
kc("GENERAL", "pg.cc", "Show CC EDIT page", "Alt+Digit9", ()=>keySetup("CUSTOM CONTROLS"));
kc("GENERAL", "chpg.up", "Toggle through channel-strip PAGES UP", "PageUp", ()=>keyChPage(-1));
kc("GENERAL", "chpg.dn", "Toggle through channel-strip PAGES DOWN", "PageDown", ()=>keyChPage(1));
for (const [t, k] of [["LEFT", "L"], ["CENTER", "C"], ["RIGHT", "R"], ["COMPACT", "CMPCT"], ["RACK", "RCK"], ["EXTERN", "EXT"], ["VIRTUAL", "VRT"]])
  kc("GENERAL", "surf." + k, "Toggle " + t + " SURFACE window", null, ()=>keySurface(k));
kc("GENERAL", "win.usb", "Toggle USB RECORDER window", null, ()=>keySetup("USB / 2TRK", true));
kc("GENERAL", "win.sd", "Toggle SD RECORDER window", null, ()=>keyToggleView("cards"));
for (let k = 1; k <= 16; k++) kc("GENERAL", "fx." + k, "Toggle FX " + k + " window", null, ()=>keyFx(k));
kc("GENERAL", "mswide", "Toggle MASTER SECTION Width", "Alt+KeyM", ()=>{ const a = document.getElementById("app"); if (a){ a.classList.toggle("mswide"); kSt("MASTER SECTION: " + (a.classList.contains("mswide") ? "lată" : "normală")); } });
kc("GENERAL", "dlg.save", "Open the SAVE dialog", kMod + "KeyS", ()=>{ const b = document.getElementById("saveBtn"); if (b) b.click(); });
kc("GENERAL", "dlg.load", "Open the LOAD dialog", kMod + "KeyO", ()=>{ const b = document.getElementById("loadBtn"); if (b) b.click(); });
kc("GENERAL", "size.up", "Increase global size", "Alt+Equal", ()=>keySize(1));
kc("GENERAL", "size.dn", "Decrease global size", "Alt+Minus", ()=>keySize(-1));
kc("GENERAL", "size.std", "Reset global size to 'Standard'", "Alt+Digit0", ()=>keySize(0));
kc("GENERAL", "talk.a", "Toggle TALKBACK A (latching mode)", "KeyT", ()=>keyTalk("A"));
kc("GENERAL", "talk.b", "Toggle TALKBACK B (latching mode)", "Shift+KeyT", ()=>keyTalk("B"));

kc("FADER LAYER", "strip.next", "Select next channel-strip", "ArrowRight", ()=>keyStrip(1));
kc("FADER LAYER", "strip.prev", "Select previous channel-strip", "ArrowLeft", ()=>keyStrip(-1));
kc("FADER LAYER", "strip.first", "Select first channel-strip", "Home", ()=>keyStrip("first"));
kc("FADER LAYER", "strip.last", "Select last channel-strip", "End", ()=>keyStrip("last"));
kc("FADER LAYER", "layer.next", "Select next fader layer", "Shift+ArrowRight", ()=>keyLayer(1));
kc("FADER LAYER", "layer.prev", "Select previous fader layer", "Shift+ArrowLeft", ()=>keyLayer(-1));
kc("FADER LAYER", "layer.u1", "Select USER 1 fader layer", null, ()=>keyUserLayer(1));
kc("FADER LAYER", "layer.u2", "Select USER 2 fader layer", null, ()=>keyUserLayer(2));

kc("CHANNEL (SELECTED)", "ch.name", "Edit CHANNEL NAME and COLOR", "KeyN", keyName);
kc("CHANNEL (SELECTED)", "ch.mute", "Toggle MUTE", "KeyM", ()=>{ const c = keyCh(); if (c){ setMute(c, !c.muted); kSt(c.id + " · MUTE " + (c.muted ? "ON" : "OFF")); } });
kc("CHANNEL (SELECTED)", "ch.solo", "Toggle SOLO", "KeyS", ()=>{ const c = keyCh(); if (c){ setSolo(c, !c.solo); kSt(c.id + " · SOLO " + (c.solo ? "ON" : "OFF")); } });
kc("CHANNEL (SELECTED)", "ch.eq", "Toggle EQ on/off", "KeyE", ()=>keyBlk("eq", "EQ"));
kc("CHANNEL (SELECTED)", "ch.gate", "Toggle GATE on/off", "KeyG", ()=>keyBlk("gate", "GATE"));
kc("CHANNEL (SELECTED)", "ch.comp", "Toggle COMP on/off", "KeyC", ()=>keyBlk("dyn", "COMP"));
kc("CHANNEL (SELECTED)", "ch.ins1", "Toggle INS1 on/off", "KeyI", ()=>keyIns("1"));
kc("CHANNEL (SELECTED)", "ch.ins2", "Toggle INS2 on/off", "Shift+KeyI", ()=>keyIns("2"));
kc("CHANNEL (SELECTED)", "ch.up", "Move fader UP", "ArrowUp", ()=>keyFdr(1), true);
kc("CHANNEL (SELECTED)", "ch.dn", "Move fader DOWN", "ArrowDown", ()=>keyFdr(-1), true);

kc("SHOW CONTROL", "sc.next", "Select SCENE NEXT", "BracketRight", ()=>showSelMove(1));
kc("SHOW CONTROL", "sc.prev", "Select SCENE PREV", "BracketLeft", ()=>showSelMove(-1));
kc("SHOW CONTROL", "sc.go", "Select SCENE GO", "Shift+Enter", ()=>showGoSel());
kc("SHOW CONTROL", "sc.gonext", "Select GO SCENE NEXT", null, ()=>showGoStep(1));
kc("SHOW CONTROL", "sc.goprev", "Select GO SCENE PREV", null, ()=>showGoStep(-1));

for (const n of [1, 2]){
  const c = "SD" + n + " RECORDER CONTROL", p = "sd" + n + ".";
  kc(c, p + "stop", "Select STOP", n === 1 ? "Shift+Space" : null, keySdStop);
  kc(c, p + "play", "Select PLAY/PAUSE", null, ()=>{ if (keySd()) recToggle(); });
  kc(c, p + "prev", "Select PREV", null, ()=>keySdSkip(-1));
  kc(c, p + "next", "Select NEXT", null, ()=>keySdSkip(1));
  kc(c, p + "psess", "Select PREV SESSION", null, ()=>keySdSession(n, -1));
  kc(c, p + "toggle", "Toggle PLAY/PAUSE", n === 1 ? "Space" : null, keySdPlay);
  kc(c, p + "nsess", "Select NEXT SESSION", null, ()=>keySdSession(n, 1));
  kc(c, p + "nmark", "Select NEXT MARKER", n === 1 ? "Period" : null, ()=>keySdMark(1));
  kc(c, p + "pmark", "Select PREV MARKER", n === 1 ? "Comma" : null, ()=>keySdMark(-1));
}
kc("USB RECORDER CONTROL", "usb.stop", "Select STOP", null, keyUsbStop);
kc("USB RECORDER CONTROL", "usb.play", "Select PLAY/PAUSE", null, keyUsbPlay);
kc("USB RECORDER CONTROL", "usb.rec", "Select REC", null, keyUsbRec);
kc("USB RECORDER CONTROL", "usb.toggle", "Toggle PLAY/PAUSE", null, keyUsbPlay);

/* ---------- tastele: ce e apasat, cum se scrie (ca in JUCE: "ctrl + shift + cursor right") ---------- */
function keyCombo(e){
  const c = e.code; if (!c || /^(Shift|Control|Alt|Meta|OS)(Left|Right)?$/.test(c) || c === "CapsLock" || c === "Fn" || c === "Unidentified") return null;
  return (e.ctrlKey ? "Ctrl+" : "") + (e.altKey ? "Alt+" : "") + (e.shiftKey ? "Shift+" : "") + (e.metaKey ? "Cmd+" : "") + c;
}
const KEY_NAMES = {Space:"spacebar", Enter:"return", NumpadEnter:"return", Escape:"escape", Backspace:"backspace", Tab:"tab", Delete:"delete", Insert:"insert",
  Home:"home", End:"end", PageUp:"page up", PageDown:"page down", ArrowLeft:"cursor left", ArrowRight:"cursor right", ArrowUp:"cursor up", ArrowDown:"cursor down",
  Comma:",", Period:".", Slash:"/", Semicolon:";", Quote:"'", BracketLeft:"[", BracketRight:"]", Backslash:"\\", Minus:"-", Equal:"=", Backquote:"`"};
function keyText(k){
  const p = String(k).split("+"), code = p.pop();
  const mods = [["Ctrl", "ctrl"], ["Shift", "shift"], ["Alt", KEYS_MAC ? "option" : "alt"], ["Cmd", "command"]].filter(([m])=>p.includes(m)).map(x=>x[1]);
  const n = KEY_NAMES[code] || (/^Key([A-Z])$/.exec(code) || [])[1] || (/^Digit(\d)$/.exec(code) || [])[1]
    || (/^Numpad(.+)$/.test(code) ? "numpad " + code.slice(6).toLowerCase() : code);
  return [...mods, n].join(" + ");
}
function keysLoad(){
  let st = {}; try{ st = JSON.parse(localStorage.getItem(KEYS_STORE) || "{}") || {}; }catch(_){}
  KEYS = {}; for (const c of KEY_CMDS) KEYS[c.id] = Array.isArray(st[c.id]) ? st[c.id].filter(x=>typeof x === "string") : c.def.slice();
}
function keysSave(){
  const st = {}; for (const c of KEY_CMDS){ const a = KEYS[c.id] || []; if (a.join() !== c.def.join()) st[c.id] = a; }
  try{ if (Object.keys(st).length) localStorage.setItem(KEYS_STORE, JSON.stringify(st)); else localStorage.removeItem(KEYS_STORE); }catch(_){}
}
const keyFind = (k)=> KEY_CMDS.find(c=>(KEYS[c.id] || []).includes(k)) || null;
function keyRun(id){ const c = KEY_CMDS.find(x=>x.id === id); if (c) c.run(); }
document.addEventListener("keydown", (e)=>{
  if (keyRec || e.defaultPrevented || e.isComposing || document.querySelector(".wedlg")) return;
  const t = e.target, tag = t && t.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
  const k = keyCombo(e); if (!k) return;
  // un fader / buton rotativ cu focus isi tine sagetile; un buton apasat ramane pe SPACE / RETURN
  if (t && tag !== "BUTTON" && t !== document.body && t.hasAttribute && t.hasAttribute("tabindex") && /^(Shift\+)?(Arrow|Page|Home$|End$)/.test(k)) return;
  if (tag === "BUTTON" && /^(Space|Enter|NumpadEnter)$/.test(k)) return;
  const c = keyFind(k); if (!c) return;
  e.preventDefault(); e.stopPropagation();
  if (e.repeat && !c.rep) return;
  try{ c.run(); }catch(err){ console.error("SHORTCUT KEYS " + c.id, err); }
});

/* ---------- fereastra SHORTCUT KEYS ---------- */
const kEl = (t, c, x)=>{ const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
/* New key-mapping / Change key-mapping: asteapta tasta, apoi OK */
function keyAsk(c, old){
  return new Promise((res)=>{
    const ov = kEl("div", "wedlg keyrecdlg"), box = kEl("div", "wedlg-box"), b = kEl("div", "wedlg-b"), r = kEl("div", "wedlg-r");
    box.appendChild(kEl("div", "wedlg-t", old ? "Change key-mapping" : "New key-mapping"));
    const kl = kEl("p", "keycap", "Key: …"), as = kEl("p", "keyas", "");
    b.append(kEl("p", "", c.label), kEl("p", "", "Please press a key combination now..."), kl, as);
    let got = null;
    const cancel = kEl("button", "libbtn", "Cancel"), ok = kEl("button", "libbtn go", "OK"); cancel.dataset.v = ""; ok.dataset.v = "ok"; ok.disabled = true;
    const done = async (yes)=>{
      document.removeEventListener("keydown", cap, true); keyRec = null; ov.remove();
      if (!yes || !got) return res(false);
      const other = KEY_CMDS.find(x=>x !== c && (KEYS[x.id] || []).includes(got));
      if (other){
        const a = await weAsk("Change key-mapping", ['This key is already assigned to the command "' + other.label + '"', "Do you want to re-assign it to this new command instead?",
          {t:other.cat + " → " + c.cat, cls:"dim"}], [[null, "Cancel"], ["yes", "Re-assign"]]);
        if (a !== "yes") return res(false);
        KEYS[other.id] = KEYS[other.id].filter(x=>x !== got);
      }
      const L = (KEYS[c.id] || []).slice(), i = old ? L.indexOf(old) : -1;
      if (i >= 0) L[i] = got; else if (!L.includes(got)) L.push(got);
      KEYS[c.id] = L.filter((x, j)=>L.indexOf(x) === j); keysSave(); res(true);
    };
    const cap = (e)=>{
      const k = keyCombo(e); if (!k) return;
      e.preventDefault(); e.stopPropagation();
      if (k === "Escape" && !got){ done(false); return; }
      got = k; kl.textContent = "Key: " + keyText(k);
      const o = KEY_CMDS.find(x=>x !== c && (KEYS[x.id] || []).includes(k));
      as.textContent = o ? 'Currently assigned to "' + o.label + '"' : ""; ok.disabled = false;
    };
    cancel.addEventListener("click", ()=>done(false)); ok.addEventListener("click", ()=>done(true));
    r.append(cancel, ok); box.append(b, r); ov.appendChild(box);
    keyRec = c; document.addEventListener("keydown", cap, true); document.body.appendChild(ov);
  });
}
function openKeys(){
  const old = document.querySelector(".keysdlg"); if (old) old.remove();
  const ov = kEl("div", "wedlg keysdlg"), box = kEl("div", "wedlg-box keysbox"), body = kEl("div", "keysb"), row = kEl("div", "wedlg-r");
  box.appendChild(kEl("div", "wedlg-t", "SHORTCUT KEYS"));
  const render = ()=>{
    const top = body.scrollTop; body.innerHTML = "";
    for (const cat of KEY_CATS){
      const cmds = KEY_CMDS.filter(c=>c.cat === cat); if (!cmds.length) continue;
      const det = kEl("details", "keycat"); det.open = keysOpen.has(cat); det.dataset.cat = cat;
      det.addEventListener("toggle", ()=>{ if (det.open) keysOpen.add(cat); else keysOpen.delete(cat); });
      det.appendChild(kEl("summary", "", cat));
      for (const c of cmds){
        const r = kEl("div", "keyrow"); r.dataset.id = c.id; r.appendChild(kEl("span", "keyl", c.label));
        const ks = kEl("span", "keyks");
        for (const k of KEYS[c.id] || []){
          const b = kEl("button", "keyk", keyText(k)); b.title = "Click to change this key-mapping"; b.dataset.k = k;
          b.addEventListener("click", async ()=>{
            const a = await weAsk(keyText(k), [c.label], [[null, "Cancel"], ["rm", "Remove this key-mapping"], ["ch", "Change this key-mapping"]]);
            if (a === "rm"){ KEYS[c.id] = (KEYS[c.id] || []).filter(x=>x !== k); keysSave(); render(); }
            else if (a === "ch" && await keyAsk(c, k)) render();
          });
          ks.appendChild(b);
        }
        const add = kEl("button", "keyadd", "+"); add.title = "Adds a new key-mapping";
        add.addEventListener("click", async ()=>{ if (await keyAsk(c, null)) render(); });
        ks.appendChild(add); r.appendChild(ks); det.appendChild(r);
      }
      body.appendChild(det);
    }
    body.scrollTop = top;
  };
  const rst = kEl("button", "libbtn", "reset to defaults"); rst.dataset.v = "reset";
  rst.addEventListener("click", async ()=>{
    const a = await weAsk("Reset to defaults", ["Are you sure you want to reset all the key-mappings to their default state?"], [[null, "Cancel"], ["yes", "Reset"]]);
    if (a === "yes"){ for (const c of KEY_CMDS) KEYS[c.id] = c.def.slice(); keysSave(); render(); }
  });
  const close = ()=>{ document.removeEventListener("keydown", esc, true); ov.remove(); };
  const esc = (e)=>{ if (e.key === "Escape" && !keyRec && ov.isConnected && ov === [...document.querySelectorAll(".wedlg")].pop()){ e.preventDefault(); e.stopPropagation(); close(); } };
  const cl = kEl("button", "libbtn go", "CLOSE"); cl.dataset.v = "close"; cl.addEventListener("click", close);
  row.append(rst, cl); box.append(body, row); ov.appendChild(box);
  ov.addEventListener("mousedown", (e)=>{ if (e.target === ov) close(); });
  document.addEventListener("keydown", esc, true);
  document.body.appendChild(ov); render();
  return ov;
}
keysLoad();
{ const s = +(localStorage.getItem(KEYS_SCALE) || 1); if (s && s !== 1) keyScaleSet(s); }
