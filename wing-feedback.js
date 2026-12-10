"use strict";
/* LAB → MICROFONIE: feedback acustic simulat, pentru antrenament (nu e in scena, nu e in WING Edit).
   Fiecare microfon ales "aude" difuzoarele din sala: PA-ul (un MAIN) si un monitor de scena (un bus),
   fiecare cu distanta (intarzierea sunetului prin aer), cuplaj (cat de tare ajunge inapoi in microfon)
   si rezonantele camerei. Bucla e cea din sala: canal -> mix -> MAIN / bus -> aer -> acelasi canal.
   Cand castigul buclei trece de 0 dB la o frecventa, ea creste si tiuie. O opresti ca pe scena:
   tai frecventa cu EQ-ul canalului (sau al monitorului), cobori faderul / sendul, muti microfonul
   (cuplaj mai mic). Microfonia e plafonata (limitator moale la intrarea microfonului), ca sa nu-ti
   sparga castile; PANIC opreste tot. Pornita, simularea pune si un zgomot mic de sala in microfoane. */
const FB_KEY = "wingsim.feedback";
const FB_ROOMS = { // rezonante: [frecventa, castig dB, Q]
  BISERICA:{name:"BISERICĂ MARE", res:[[175, 5, 4], [430, 6, 6], [1260, 8, 9], [2550, 7, 10], [4200, 5, 12]]},
  SALA:{name:"SALĂ MICĂ", res:[[240, 5, 5], [780, 7, 8], [1850, 8, 10], [3350, 6, 12]]},
  NEUTRA:{name:"NEUTRĂ", res:[]}};
const FB_DEF = {on:false, room:"BISERICA", mics:["CH14", "CH15", "CH16"], pa:{src:"MAIN1", dist:8, cpl:-18}, mon:{src:"BUS1", dist:1.5, cpl:-14}, ceil:-24, noise:-60};
const FB = (()=>{
  const d = JSON.parse(JSON.stringify(FB_DEF));
  try{ const s = JSON.parse(localStorage.getItem(FB_KEY) || "null"); if (s && typeof s === "object") Object.assign(d, s, {pa:Object.assign(d.pa, s.pa), mon:Object.assign(d.mon, s.mon)}); }catch(_){}
  d.on = false; // niciodata pornita singura, la deschiderea paginii
  return d;
})();
const FBR = {mic:{}, noise:null, noiseG:null, tm:0, st:{}, events:[]};
function fbSave(){ try{ const s = Object.assign({}, FB); delete s.on; localStorage.setItem(FB_KEY, JSON.stringify(s)); }catch(_){} }
const fbDb = (db)=> Math.pow(10, db / 20);
const FB_AMP = {pa:24, mon:20}; // amplificarea dintre mixer si difuzor (endstage), adunata la CUPLAJ
function fbSrc(sel){
  const m = /^(MAIN|BUS|MTX)(\d+)$/.exec(String(sel || "")); if (!m || typeof routeNode !== "function") return null;
  const r = routeNode({MAIN:"main", BUS:"bus", MTX:"mtx"}[m[1]], sel); return r ? r.out : null;
}
function fbCurve(){ // limitator moale: liniar la nivel mic, plafonat la FB.ceil
  const C = fbDb(FB.ceil), n = 8192, c = new Float32Array(n);
  for (let i = 0; i < n; i++){ const x = i * 2 / (n - 1) - 1; c[i] = C * Math.tanh(x / C); }
  return c;
}
const fbMono = (n)=>{ n.channelCount = 1; n.channelCountMode = "explicit"; n.channelInterpretation = "speakers"; return n; };
function fbPath(m, k){
  const P = FB[k], src = fbSrc(P.src); if (!src) return;
  const dm = fbMono(actx.createGain()), dl = actx.createDelay(0.25), hp = actx.createBiquadFilter(), lp = actx.createBiquadFilter(), g = actx.createGain();
  dl.delayTime.value = Math.max(0.003, (+P.dist || 1) / 343); // sunetul prin aer: ~2,9 ms pe metru
  hp.type = "highpass"; hp.frequency.value = 110; hp.Q.value = 0.7; lp.type = "lowpass"; lp.frequency.value = 8500; lp.Q.value = 0.7;
  g.gain.value = fbDb((+P.cpl || -60) + FB_AMP[k]);
  src.connect(dm); dm.connect(dl); dl.connect(hp); hp.connect(lp);
  let last = lp; const res = [];
  for (const [f, gd, q] of (FB_ROOMS[FB.room] || FB_ROOMS.NEUTRA).res){
    const b = actx.createBiquadFilter(); b.type = "peaking"; b.frequency.value = f * (k === "mon" ? 1.06 : 1); b.gain.value = gd; b.Q.value = q;
    last.connect(b); last = b; res.push(b);
  }
  last.connect(g); g.connect(m.sum);
  m.paths.push({k, sel:P.src, src, dm, dl, g, nodes:[dm, dl, hp, lp, ...res, g]});
}
/* DISTANTA, CUPLAJ si PLAFON se schimba pe loc (fara sa refaca bucla) */
function fbTune(){
  const t = actx ? actx.currentTime : 0;
  for (const m of Object.values(FBR.mic)){
    for (const p of m.paths){ const P = FB[p.k]; p.dl.delayTime.setTargetAtTime(Math.max(0.003, (+P.dist || 1) / 343), t, 0.05); p.g.gain.setTargetAtTime(fbDb((+P.cpl || -60) + FB_AMP[p.k]), t, 0.03); }
    m.clip.curve = fbCurve();
  }
}
function fbMic(id){
  if (typeof actx === "undefined" || !actx || typeof chRun === "undefined") return null;
  if ((!chRun[id] || !chRun[id].chain) && typeof buildChannelChain === "function" && typeof strips !== "undefined"){ // mixul nu e pornit: lantul canalului se face acum
    const c = strips.find((x)=>x.id === id); if (c) buildChannelChain(c);
  }
  const run = chRun[id]; if (!run || !run.chain || !run.chain.rawIn) return null;
  let m = FBR.mic[id];
  if (m && m.raw === run.chain.rawIn && m.paths.every((p)=>fbSrc(p.sel) === p.src)) return m;
  if (m) fbDrop(id);
  m = {raw:run.chain.rawIn, paths:[], nodes:[]};
  m.sum = fbMono(actx.createGain());
  m.clip = fbMono(actx.createWaveShaper()); m.clip.curve = fbCurve();
  m.outG = fbMono(actx.createGain());
  m.an = actx.createAnalyser(); m.an.fftSize = 4096; m.an.smoothingTimeConstant = 0.6;
  m.sum.connect(m.clip); m.clip.connect(m.outG); m.outG.connect(m.raw); m.clip.connect(m.an);
  m.nodes.push(m.sum, m.clip, m.outG, m.an);
  if (FBR.noiseG) FBR.noiseG.connect(m.sum);
  for (const k of ["pa", "mon"]) fbPath(m, k);
  FBR.mic[id] = m; return m;
}
function fbDrop(id){
  const m = FBR.mic[id]; if (!m) return;
  if (FBR.noiseG){ try{ FBR.noiseG.disconnect(m.sum); }catch(_){} }
  for (const p of m.paths){ try{ p.src.disconnect(p.dm); }catch(_){} for (const n of p.nodes){ try{ n.disconnect(); }catch(_){} } }
  for (const n of m.nodes){ try{ n.disconnect(); }catch(_){} }
  delete FBR.mic[id]; delete FBR.st[id];
}
function fbNoise(on){
  if (!on){
    if (FBR.noise){ try{ FBR.noise.stop(); }catch(_){} try{ FBR.noise.disconnect(); }catch(_){} FBR.noise = null; }
    if (FBR.noiseG){ try{ FBR.noiseG.disconnect(); }catch(_){} FBR.noiseG = null; }
    return;
  }
  if (!FBR.noise){
    const n = actx.sampleRate * 2, b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0);
    let s = 12345; for (let i = 0; i < n; i++){ s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x3fffffff - 1; } // acelasi zgomot de fiecare data
    FBR.noise = actx.createBufferSource(); FBR.noise.buffer = b; FBR.noise.loop = true;
    FBR.noiseG = fbMono(actx.createGain()); FBR.noise.connect(FBR.noiseG); FBR.noise.start();
  }
  FBR.noiseG.gain.value = fbDb(+FB.noise || -90);
}
/* porneste / opreste / reface tot din FB */
function fbApply(){
  for (const id of Object.keys(FBR.mic)) fbDrop(id);
  if (!FB.on || typeof actx === "undefined" || !actx){ fbNoise(false); fbTimer(false); return; }
  fbNoise(true);
  for (const id of FB.mics) fbMic(id);
  fbTimer(true);
}
async function fbSet(on){
  if (on && typeof ensureAudio === "function"){ await ensureAudio(); if (actx.state === "suspended") await actx.resume(); }
  FB.on = !!on; FBR.events = []; fbApply(); fbUiSync();
  const st = document.getElementById("status");
  if (st) st.textContent = on ? "MICROFONIE: simularea e pornită pe " + FB.mics.join(", ") + " (PANIC o oprește)." : "MICROFONIE: simularea e oprită.";
}
function fbPanic(){ fbSet(false); }
function fbTimer(on){
  if (on && !FBR.tm) FBR.tm = setInterval(fbTick, 100);
  if (!on && FBR.tm){ clearInterval(FBR.tm); FBR.tm = 0; FBR.st = {}; fbUiSync(); }
}
/* ce se aude in fiecare microfon din bucla: nivelul si, daca tiuie, frecventa */
function fbTick(){
  if (!FB.on) return;
  const now = performance.now();
  for (const id of FB.mics){
    const m = fbMic(id); if (!m) continue; // dupa o reconstruire a canalului se leaga din nou
    const td = m.td || (m.td = new Float32Array(m.an.fftSize)), fd = m.fd || (m.fd = new Float32Array(m.an.frequencyBinCount));
    m.an.getFloatTimeDomainData(td); m.an.getFloatFrequencyData(fd);
    let p = 0; for (let i = 0; i < td.length; i++) p += td[i] * td[i];
    const db = p > 0 ? 10 * Math.log10(p / td.length) : -120;
    const hz = actx.sampleRate / m.an.fftSize, a = Math.floor(150 / hz), b = Math.min(fd.length - 1, Math.ceil(9000 / hz));
    let pk = a; for (let i = a; i <= b; i++) if (fd[i] > fd[pk]) pk = i;
    const sorted = Array.from(fd.subarray(a, b + 1)).sort((x, y)=>x - y), med = sorted[sorted.length >> 1];
    const peaky = fd[pk] - med, f = pk * hz;
    const S = FBR.st[id] || (FBR.st[id] = {ring:false, t:0});
    const ring = db > -55 && peaky > 22;
    if (ring && !S.ring){ S.t = now; FBR.events.push({t:now, id, f:Math.round(f), db:Math.round(db)}); }
    Object.assign(S, {db, f, peaky, ring});
  }
  fbUiSync();
}
const fbFmtHz = (f)=> f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 0 : 1) + " kHz" : Math.round(f) + " Hz";
function fbName(id){ const i = typeof itemInfo === "function" ? itemInfo(id) : null; return id + (i && i.name ? " " + i.name : ""); }
function fbUiSync(){
  const box = document.getElementById("fbLive"); if (!box) return;
  const on = document.getElementById("fbOn"); if (on){ on.classList.toggle("on", FB.on); on.textContent = FB.on ? "SIMULARE PORNITĂ" : "SIMULARE OPRITĂ"; }
  if (!FB.on){ box.innerHTML = ""; box.appendChild(labEl("p", "note", "Simularea e oprită.")); return; }
  if (box.dataset.ids !== FB.mics.join(",")){
    box.innerHTML = ""; box.dataset.ids = FB.mics.join(",");
    for (const id of FB.mics){
      const r = labEl("div", "fbrow"); r.dataset.id = id;
      r.append(labEl("span", "fbn", fbName(id)), labEl("span", "fbbar"), labEl("b", "fbdb", ""), labEl("span", "fbring", ""));
      r.children[1].appendChild(labEl("i")); box.appendChild(r);
    }
  }
  for (const r of box.querySelectorAll(".fbrow")){
    const S = FBR.st[r.dataset.id] || {db:-120};
    r.children[1].firstChild.style.width = Math.max(0, Math.min(100, (S.db + 80) / 80 * 100)) + "%";
    r.children[2].textContent = S.db > -100 ? S.db.toFixed(0) + " dBFS" : "—";
    r.children[3].textContent = S.ring ? "MICROFONIE · " + fbFmtHz(S.f) : "";
    r.classList.toggle("ring", !!S.ring);
  }
}
function fbBuildTab(body){
  const card = labEl("div", "card labcard"); body.appendChild(card);
  card.appendChild(labEl("h2", "", "MICROFONIE — feedback simulat"));
  card.appendChild(labEl("p", "note", "Microfoanele alese aud difuzoarele sălii (PA-ul și un monitor de scenă) cu întârzierea și rezonanțele camerei. "
    + "Când bucla canal → mix → difuzor → microfon trece de 0 dB la o frecvență, aceea începe să țiuie. Oprește-o ca pe scenă: tai frecvența cu EQ-ul canalului "
    + "(sau al monitorului), cobori faderul ori sendul, sau micșorezi CUPLAJUL (microfonul mai departe de difuzor). Nivelul microfoniei e plafonat; PANIC oprește tot."));
  const top = labEl("div", "row labrow");
  const on = labBtn(FB.on ? "SIMULARE PORNITĂ" : "SIMULARE OPRITĂ", ()=>fbSet(!FB.on), "fbon" + (FB.on ? " on" : "")); on.id = "fbOn";
  top.append(on, labBtn("PANIC", fbPanic, "fbpanic", "oprește imediat toată simularea"));
  card.appendChild(top);
  const re = ()=>{ fbSave(); if (FB.on) fbApply(); };
  const rr = labEl("div", "row labrow");
  rr.appendChild(WP.wseg("CAMERA", Object.keys(FB_ROOMS), FB.room, (v)=>{ FB.room = v; re(); }, Object.values(FB_ROOMS).map((r)=>r.name)));
  const tune = ()=>{ fbSave(); if (FB.on) fbTune(); };
  rr.appendChild(labRange("PLAFON MICROFONIE", -40, -12, 1, FB.ceil, (v)=>v + " dBFS", (v)=>{ FB.ceil = v; tune(); }));
  rr.appendChild(labRange("ZGOMOT SALĂ", -80, -40, 1, FB.noise, (v)=>v + " dBFS", (v)=>{ FB.noise = v; fbSave(); if (FBR.noiseG) FBR.noiseG.gain.value = fbDb(v); }));
  card.appendChild(rr);
  const srcOpts = (kinds)=>{
    const o = [["OFF", "OFF"]];
    if (kinds.includes("MAIN")) for (let i = 1; i <= 4; i++) o.push(["MAIN" + i, "MAIN" + i]);
    if (kinds.includes("BUS")) for (let i = 1; i <= 16; i++) o.push(["BUS" + i, "BUS" + i]);
    if (kinds.includes("MTX")) for (let i = 1; i <= 8; i++) o.push(["MTX" + i, "MTX" + i]);
    return o.map(([v, t])=>{ const i = typeof itemInfo === "function" ? itemInfo(v) : null; return [v, t + (i && i.name && i.name !== v ? " · " + i.name : "")]; });
  };
  for (const [k, lab, kinds, dmax] of [["pa", "PA (difuzoarele sălii)", ["MAIN", "MTX"], 30], ["mon", "MONITOR DE SCENĂ", ["BUS", "MAIN", "MTX"], 6]]){
    const P = FB[k], g = labEl("div", "fbpath"); g.appendChild(labEl("h3", "", lab));
    const l = labEl("label", "labsel"), s = document.createElement("select"); l.appendChild(labEl("span", "", "SURSA"));
    for (const [v, t] of srcOpts(kinds)){ const o = document.createElement("option"); o.value = v; o.textContent = t; s.appendChild(o); }
    s.value = P.src; s.dataset.fb = k; s.addEventListener("change", ()=>{ P.src = s.value; re(); }); l.appendChild(s); g.appendChild(l);
    g.appendChild(labRange("DISTANȚĂ", 0.5, dmax, 0.5, P.dist, (v)=>v.toFixed(1) + " m · " + (v / 0.343).toFixed(1) + " ms", (v)=>{ P.dist = v; tune(); }));
    const cp = labRange("CUPLAJ", -40, 15, 0.5, P.cpl, (v)=>v.toFixed(1) + " dB", (v)=>{ P.cpl = v; tune(); }); cp.dataset.fb = k + "cpl"; g.appendChild(cp);
    card.appendChild(g);
  }
  const mh = labEl("h3", "", "MICROFOANE DESCHISE ÎN SALĂ"); card.appendChild(mh);
  const ml = labEl("div", "fbmics");
  for (const c of (typeof strips !== "undefined" ? strips : []).filter((c)=>c.kind !== "aux")){
    const l = labEl("label", "fbmic"), x = document.createElement("input"); x.type = "checkbox"; x.checked = FB.mics.includes(c.id); x.dataset.mic = c.id;
    x.addEventListener("change", ()=>{ FB.mics = x.checked ? [...new Set([...FB.mics, c.id])] : FB.mics.filter((i)=>i !== c.id); re(); fbUiSync(); });
    l.append(x, labEl("span", "", fbName(c.id))); ml.appendChild(l);
  }
  card.appendChild(ml);
  card.appendChild(labEl("h3", "", "CE SE AUDE ÎN BUCLĂ"));
  const live = labEl("div", "fblive"); live.id = "fbLive"; card.appendChild(live);
  card.appendChild(labEl("p", "note", "Pune căștile pe volum mic înainte să pornești. Simularea nu intră în scenă și nu se exportă; se oprește singură la reîncărcarea paginii."));
  fbUiSync();
}
labTab("fb", "MICROFONIE", fbBuildTab);
