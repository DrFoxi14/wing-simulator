"use strict";
/* USB PLAYER, ca pe WING (play + io/in/PLAY 1-4): un fisier (WAV / MP3 /
   FLAC, ce stie browserul sa decodeze) canta pe sursele PLAY 1-4: un fisier
   stereo pe PLAY 1 / 2 (L / R), unul cu 4 canale pe PLAY 1-4, unul mono pe
   PLAY 1 (si 2). PLAY, PAUSE, STOP, REPEAT (play/repeat, din scena). Sursele
   PLAY se pun pe un canal (ROUTING -> CANALE) sau pe un port de iesire. */
const PLAYER = {buf:null, name:"", src:null, out:null, sp:null, outs:[], state:"STOP", pos:0, t0:0, repeat:true};
function parsePlayCfg(ae){ const p = (ae && ae.play) || {}; return {repeat:p.repeat !== false}; }
function playerOuts(){
  if (!actx) return null;
  if (!PLAYER.out){
    PLAYER.out = actx.createGain(); PLAYER.out.channelCount = 4; PLAYER.out.channelCountMode = "explicit"; PLAYER.out.channelInterpretation = "discrete";
    PLAYER.sp = actx.createChannelSplitter(4); PLAYER.out.connect(PLAYER.sp);
    // PLAY n = canalul n al fisierului; PLAY1+2 ca pereche ST = merger L / R
    PLAYER.outs = [1, 2, 3, 4].map((n)=>{ const g = actx.createGain(); g.channelCount = 1; g.channelCountMode = "explicit"; PLAYER.sp.connect(g, n - 1); return g; });
    PLAYER.pairs = [0, 2].map((i)=>{ const m = actx.createChannelMerger(2); PLAYER.outs[i].connect(m, 0, 0); PLAYER.outs[i + 1].connect(m, 0, 1); return m; });
    applyPlayMute();
  }
  return PLAYER;
}
/* sursa PLAYn ca nod: pe ST (perechea 1-2 / 3-4) nodul stereo, altfel canalul n */
function playNode(n){
  const P = playerOuts(); if (!P) return null;
  const st = ((((ioState.in || {}).PLAY || {})[n] || {}).mode === "ST");
  if (st){ const i = Math.floor((n - 1) / 2); return {out:P.pairs[i], nch:2, side:(n - 1) % 2}; }
  return {out:P.outs[n - 1], nch:1, side:0};
}
function applyPlayMute(){
  if (!PLAYER.outs || !actx) return;
  PLAYER.outs.forEach((g, i)=>{ const e = (((ioState.in || {}).PLAY || {})[i + 1] || {}); g.gain.setTargetAtTime(e.mute ? 0 : (e.pol ? -1 : 1), actx.currentTime, 0.01); });
}
const playPos = ()=> PLAYER.state === "PLAY" ? PLAYER.pos + (actx.currentTime - PLAYER.t0) : PLAYER.pos;
async function playerLoad(file){
  if (!actx) await ensureAudio();
  playerStop();
  try{
    PLAYER.buf = await actx.decodeAudioData(await file.arrayBuffer());
    PLAYER.name = file.name; PLAYER.pos = 0;
    $("status").textContent = "USB PLAYER: " + file.name + " · " + PLAYER.buf.numberOfChannels + " canale · " + fmtPlay(PLAYER.buf.duration) + ".";
  }catch(err){ PLAYER.buf = null; PLAYER.name = ""; $("status").textContent = "USB PLAYER: nu pot citi " + file.name + " (" + err.message + ")."; }
  playerSync();
}
function playerPlay(){
  if (!PLAYER.buf || !actx) return;
  if (PLAYER.state === "PLAY") return;
  const P = playerOuts(), s = actx.createBufferSource();
  s.buffer = PLAYER.buf; s.loop = !!PLAYER.repeat;
  const up = actx.createGain(); up.channelCount = 4; up.channelCountMode = "explicit"; up.channelInterpretation = "discrete";
  if (PLAYER.buf.numberOfChannels === 1){ // mono: acelasi semnal pe PLAY 1 si 2
    const mg = actx.createChannelMerger(4); s.connect(mg, 0, 0); s.connect(mg, 0, 1); mg.connect(P.out); PLAYER.glue = [mg];
  } else { s.connect(up); up.connect(P.out); PLAYER.glue = [up]; }
  if (PLAYER.pos >= PLAYER.buf.duration) PLAYER.pos = 0;
  s.onended = ()=>{ if (PLAYER.src === s){ PLAYER.src = null; PLAYER.state = "STOP"; PLAYER.pos = 0; playerSync(); } };
  s.start(0, PLAYER.pos % PLAYER.buf.duration);
  PLAYER.src = s; PLAYER.t0 = actx.currentTime; PLAYER.state = "PLAY";
  playerSync();
}
function playerHalt(){
  const s = PLAYER.src; PLAYER.src = null;
  if (s){ try{ s.stop(); }catch(_){} try{ s.disconnect(); }catch(_){} }
  for (const g of PLAYER.glue || []){ try{ g.disconnect(); }catch(_){} }
  PLAYER.glue = [];
}
function playerPause(){
  if (PLAYER.state !== "PLAY") return;
  const p = playPos(); playerHalt();
  PLAYER.pos = PLAYER.buf ? (PLAYER.repeat ? p % PLAYER.buf.duration : Math.min(p, PLAYER.buf.duration)) : 0;
  PLAYER.state = "PAUSE"; playerSync();
}
function playerStop(){ playerHalt(); PLAYER.state = "STOP"; PLAYER.pos = 0; playerSync(); }
function setPlayerRepeat(v){ PLAYER.repeat = !!v; if (PLAYER.src) PLAYER.src.loop = PLAYER.repeat; playerSync(); }
const fmtPlay = (s)=>{ s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
function playerSync(){
  const box = $("playerBox"); if (!box) return;
  const st = box.querySelector(".plstate"); if (!st) return buildPlayer();
  const d = PLAYER.buf ? PLAYER.buf.duration : 0, p = PLAYER.buf ? (PLAYER.repeat ? playPos() % d : Math.min(playPos(), d)) : 0;
  st.textContent = PLAYER.state + (PLAYER.name ? " · " + PLAYER.name : " · niciun fișier") + " · " + fmtPlay(p) + " / " + fmtPlay(d);
  box.querySelectorAll("[data-pa]").forEach(b=>b.classList.toggle("on", b.dataset.pa === PLAYER.state));
  const rp = box.querySelector(".plrep"); if (rp) rp.classList.toggle("on", !!PLAYER.repeat);
  const bar = box.querySelector(".plbar i"); if (bar) bar.style.width = (d ? p / d * 100 : 0) + "%";
}
function buildPlayer(){
  const box = $("playerBox"); if (!box) return;
  box.innerHTML = "";
  const row = document.createElement("div"); row.className = "plrow";
  const f = document.createElement("input"); f.type = "file"; f.accept = "audio/*,.wav,.mp3,.flac"; f.style.display = "none";
  f.addEventListener("change", ()=>{ if (f.files[0]) playerLoad(f.files[0]); f.value = ""; });
  const b = (t, fn, cls)=>{ const x = document.createElement("button"); x.textContent = t; if (cls) x.className = cls; x.addEventListener("click", fn); return x; };
  const ld = b("LOAD", ()=>f.click());
  const pl = b("▶ PLAY", playerPlay); pl.dataset.pa = "PLAY";
  const pa = b("❚❚ PAUSE", playerPause); pa.dataset.pa = "PAUSE";
  const so = b("■ STOP", playerStop); so.dataset.pa = "STOP";
  const rp = b("REPEAT", ()=>setPlayerRepeat(!PLAYER.repeat), "plrep");
  row.append(ld, f, pl, pa, so, rp); box.appendChild(row);
  const bar = document.createElement("div"); bar.className = "plbar"; bar.innerHTML = "<i></i>";
  bar.addEventListener("click", (e)=>{ // sari la pozitie
    if (!PLAYER.buf) return; const r = bar.getBoundingClientRect(), t = (e.clientX - r.left) / r.width * PLAYER.buf.duration;
    const was = PLAYER.state === "PLAY"; playerHalt(); PLAYER.pos = Math.max(0, t); PLAYER.state = "PAUSE"; if (was) playerPlay(); else playerSync(); });
  box.appendChild(bar);
  const st = document.createElement("div"); st.className = "plstate"; box.appendChild(st);
  const n = document.createElement("p"); n.className = "note";
  n.textContent = "Fișierul cântă pe sursele PLAY 1–4 (stereo = PLAY 1 / 2). Pune PLAY 1 pe un canal (ROUTING → CANALE) sau pe un port de ieșire.";
  box.appendChild(n);
  playerSync();
}
setInterval(()=>{ if (PLAYER.state === "PLAY") playerSync(); }, 500);
