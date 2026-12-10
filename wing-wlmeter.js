"use strict";
/* WING-LIVE: metrele pistelor de pe card, ca in panoul WING-LIVE din WING Edit
   (1 — 8 … 57 — 64: cardul 1 = pistele 1–32, cardul 2 = 33–64).
   Varfurile se iau din blocurile citite oricum de pe card (un bloc are toate
   pistele), pe ferestre de 50 ms, deci se vad si pistele care nu sunt pe niciun canal. */
const WLM = {lvl:new Float32Array(64).fill(-90), hold:new Float32Array(64).fill(-90), holdT:new Float64Array(64),
  clipT:new Float64Array(64), t:0, raf:0, vis:false, bars:null};
const WLM_MIN = -60, WLM_FALL = 26, WLM_HOLD = 1500; // dBFS jos, dB/s cadere, ms tinerea varfului
const wlmWin = ()=>Math.max(1, Math.round(0.05 * (REC.rate || 48000)));
/* varful fiecarei piste pe ferestre de 50 ms, din octetii unui bloc citit de pe card (g = primul cadru al blocului) */
function cardPeaks(card, g, bytes, info, k){
  const W = wlmWin(), ch = info.ch;
  if (!card.pk || card.pkW !== W){ card.pk = new Map(); card.pkW = W; }
  const u8 = info.bits === 24 ? new Uint8Array(bytes) : null;
  const a = u8 ? null : info.tag === 3 ? new Float32Array(bytes, 0, k * ch) : info.bits === 32 ? new Int32Array(bytes, 0, k * ch) : new Int16Array(bytes, 0, k * ch);
  const sc = u8 ? 1 / 8388608 : info.tag === 3 ? 1 : info.bits === 32 ? 1 / 2147483648 : 1 / 32768;
  let i = 0;
  while (i < k){
    const key = Math.floor((g + i) / W), end = Math.min(k, (key + 1) * W - g);
    let p = card.pk.get(key); if (!p){ p = new Float32Array(ch); card.pk.set(key, p); }
    for (let f = i; f < end; f += 2){ // un cadru din doua: destul pentru un metru
      const r = f * ch;
      for (let t = 0; t < ch; t++){
        let v;
        if (u8){ const b = (r + t) * 3; v = u8[b] | (u8[b + 1] << 8) | (u8[b + 2] << 16); if (v & 0x800000) v -= 0x1000000; }
        else v = a[r + t];
        v = (v < 0 ? -v : v) * sc; if (v > p[t]) p[t] = v;
      }
    }
    i = end;
  }
  if (card.pk.size > 1600){ // ~80 s: arunca ce e departe de pozitia de acum
    const off = REC.cards && REC.cards[2] === card ? Math.round((REC.offset2Ms || 0) / 1000 * (REC.rate || 48000)) : 0;
    const cur = Math.floor(((REC.pos || 0) - off) / W); // pozitia in cardul asta (cardul 2 poate fi decalat)
    for (const key of card.pk.keys()) if (key < cur - 40 || key > cur + 1200) card.pk.delete(key);
  }
}
/* pista i (0..63) -> {cn, tr} */
const wlmTrack = (i)=>({cn:i < 32 ? 1 : 2, tr:i % 32});
function wlmTitle(i){
  const {cn, tr} = wlmTrack(i), c = REC.cards && REC.cards[cn];
  if (!c) return "SD CARD " + cn + ": niciun card";
  if (tr >= c.ch) return "SD CARD " + cn + ": sesiunea are " + c.ch + " piste";
  const who = (typeof strips !== "undefined" ? strips : []).filter((s)=>{ const m = cardMap[patchSrc(srcOf(s))]; return m && m.card === cn && m.track === tr + 1; })
    .map((s)=>s.id + (s.name ? " " + s.name : ""));
  return "SD CARD " + cn + " · pista " + (tr + 1) + (who.length ? " → " + who.join(", ") : " (pe niciun canal)");
}
function wlmBuild(){
  const box = document.getElementById("wlMeters"); if (!box) return;
  if (!WLM.bars){
    box.innerHTML = "";
    const half = [1, 2].map((cn)=>{ const h = document.createElement("div"); h.className = "wlmhalf"; h.dataset.cn = cn;
      const t = document.createElement("div"); t.className = "wlmcard"; t.textContent = "[" + cn + "]"; h.appendChild(t);
      const g = document.createElement("div"); g.className = "wlmgroups"; h.appendChild(g); box.appendChild(h); return g; });
    WLM.bars = [];
    for (let gi = 0; gi < 8; gi++){
      const grp = document.createElement("div"); grp.className = "wlmgrp";
      const row = document.createElement("div"); row.className = "wlmrow";
      for (let j = 0; j < 8; j++){
        const i = gi * 8 + j, b = document.createElement("div"); b.className = "wlmb"; b.dataset.i = i;
        b.innerHTML = "<i class=\"f\"></i><i class=\"h\"></i><i class=\"c\"></i>";
        row.appendChild(b); WLM.bars.push({el:b, f:b.children[0], h:b.children[1], c:b.children[2]});
      }
      const lab = document.createElement("div"); lab.className = "wlmlab";
      lab.innerHTML = "<span></span><b></b><span></span>";
      lab.children[0].textContent = gi * 8 + 1; lab.children[2].textContent = gi * 8 + 8;
      grp.appendChild(row); grp.appendChild(lab); half[gi < 4 ? 0 : 1].appendChild(grp);
    }
    box.addEventListener("mouseover", (e)=>{ const b = e.target.closest(".wlmb"); if (b) b.title = wlmTitle(+b.dataset.i); });
  }
  for (let i = 0; i < 64; i++){
    const {cn, tr} = wlmTrack(i), c = REC.cards && REC.cards[cn];
    WLM.bars[i].el.classList.toggle("off", !c || tr >= c.ch);
  }
  box.querySelectorAll(".wlmhalf").forEach((h)=>h.classList.toggle("off", !(REC.cards && REC.cards[+h.dataset.cn])));
  wlmStart();
}
function wlmStart(){ if (!WLM.raf) WLM.raf = requestAnimationFrame(wlmLoop); }
/* WING-LIVE deschis din mers: un card fara nicio pista pe canale nu s-a citit pentru ce e deja
   trimis la player (pana la REC_AHEAD_S inainte); il citim acum, doar pentru metre */
async function wlmFill(from, end){
  if (typeof REC === "undefined" || !REC.cards || typeof readCard !== "function" || !(end > from)) return;
  for (const cn of [1, 2]){
    const card = REC.cards[cn]; if (!card || (REC.outs || []).some((o)=>o.card === cn)) continue; // cardul cu piste pe canale e citit deja
    const off = cn === 2 ? Math.round((REC.offset2Ms || 0) / 1000 * (REC.rate || 48000)) : 0;
    try{ await readCard(card, Math.floor(from) - off, Math.ceil(end - from), [], true); }catch(_){}
  }
}
function wlmLoop(now){
  WLM.raf = 0;
  const box = document.getElementById("wlMeters");
  const was = WLM.vis; WLM.vis = !!(box && box.offsetParent);
  if (WLM.vis && !was && REC.playing) wlmFill(REC.pos, REC.pumpFrame);
  if (!WLM.vis) return; // pornesc din nou cand se deschide WING-LIVE
  const dt = WLM.t ? Math.min(0.2, (now - WLM.t) / 1000) : 0; WLM.t = now;
  const W = wlmWin(), off2 = Math.round((REC.offset2Ms || 0) / 1000 * (REC.rate || 48000));
  const P = [1, 2].map((cn)=>{
    const c = REC.cards && REC.cards[cn]; if (!c || !c.pk || !REC.playing) return null;
    return c.pk.get(Math.floor((REC.pos - (cn === 2 ? off2 : 0)) / W)) || null;
  });
  for (let i = 0; i < 64; i++){
    const {cn, tr} = wlmTrack(i), p = P[cn - 1], v = p && tr < p.length ? p[tr] : 0;
    const db = v > 1e-6 ? 20 * Math.log10(v) : -120;
    WLM.lvl[i] = Math.max(db, WLM.lvl[i] - WLM_FALL * dt);
    if (db >= WLM.hold[i] || now - WLM.holdT[i] > WLM_HOLD){ WLM.hold[i] = Math.max(db, WLM.lvl[i]); WLM.holdT[i] = now; }
    if (v >= 0.999) WLM.clipT[i] = now;
    const B = WLM.bars[i], pc = (x)=>Math.max(0, Math.min(100, (x - WLM_MIN) / -WLM_MIN * 100));
    B.f.style.height = pc(WLM.lvl[i]) + "%";
    const hp = pc(WLM.hold[i]); B.h.style.bottom = hp + "%"; B.h.style.opacity = hp > 0 ? 1 : 0;
    B.c.classList.toggle("on", WLM.clipT[i] > 0 && now - WLM.clipT[i] < 2000);
  }
  WLM.raf = requestAnimationFrame(wlmLoop);
}
