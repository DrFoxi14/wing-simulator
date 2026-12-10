"use strict";
/* USB PLAYER, ca pe WING (play + io/in/PLAY 1-4): un fisier (WAV / MP3 /
   FLAC, ce stie browserul sa decodeze) canta pe sursele PLAY 1-4: un fisier
   stereo pe PLAY 1 / 2 (L / R), unul cu 4 canale pe PLAY 1-4, unul mono pe
   PLAY 1 (si 2). PLAY, PAUSE, STOP, REPEAT (play/repeat, din scena). Sursele
   PLAY se pun pe un canal (ROUTING -> CANALE) sau pe un port de iesire. */
const PLAYER = {buf:null, name:"", src:null, out:null, sp:null, outs:[], state:"STOP", pos:0, t0:0, repeat:true,
  list:[], idx:-1, meta:{}}; // PLAYLIST ($songs / $actidx), ca pe WING: NEXT / PREV, la sfarsit trece la urmatoarea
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
/* ---------- PLAYLIST: $song / $artist / $album si $format / $rate / $channels / $resolution ---------- */
const plTxt = (u8, a, b)=>{ let s = ""; for (let i = a; i < b && u8[i]; i++) s += String.fromCharCode(u8[i]); return s.trim(); };
const plUtf = (u8, a, b, enc)=>{
  try{
    if (enc === 1 || enc === 2) return new TextDecoder(enc === 2 || (u8[a] === 0xFE && u8[a + 1] === 0xFF) ? "utf-16be" : "utf-16le").decode(u8.subarray(a, b)).replace(/\u0000+$/g, "").trim();
    return new TextDecoder(enc === 3 ? "utf-8" : "latin1").decode(u8.subarray(a, b)).replace(/\u0000+$/g, "").trim();
  }catch(_){ return ""; }
};
async function plInfo(file){
  const meta = {song:"", artist:"", album:"", format:"", rate:"", channels:"", resolution:""};
  const head = new Uint8Array(await file.slice(0, 262144).arrayBuffer()), dv = new DataView(head.buffer);
  const id4 = (o)=>String.fromCharCode(head[o], head[o + 1], head[o + 2], head[o + 3]);
  try{
    if (head.length >= 12 && id4(0) === "RIFF" && id4(8) === "WAVE"){
      meta.format = "WAV";
      let off = 12;
      for (let n = 0; n < 64 && off + 8 <= file.size; n++){ // bucatile RIFF (LIST INFO sta de obicei dupa data)
        const h = new DataView(await file.slice(off, off + 8).arrayBuffer()); if (h.byteLength < 8) break;
        const id = String.fromCharCode(h.getUint8(0), h.getUint8(1), h.getUint8(2), h.getUint8(3)), sz = h.getUint32(4, true);
        if (id === "fmt "){ const f = new DataView(await file.slice(off + 8, off + 8 + 16).arrayBuffer());
          meta.channels = String(f.getUint16(2, true)); meta.rate = String(f.getUint32(4, true) / 1000); meta.resolution = String(f.getUint16(14, true));
          meta.bps = f.getUint32(8, true); }
        if (id === "data" && meta.bps) meta.dur = Math.min(sz, file.size - off - 8) / meta.bps; // durata din antet
        if (id === "LIST" && sz < 65536){
          const u = new Uint8Array(await file.slice(off + 8, off + 8 + sz).arrayBuffer());
          if (plTxt(u, 0, 4) === "INFO") for (let p = 4; p + 8 <= u.length;){
            const k = plTxt(u, p, p + 4), l = (u[p + 4] | (u[p + 5] << 8) | (u[p + 6] << 16) | (u[p + 7] << 24)) >>> 0;
            if (l > u.length - p - 8) break; // bucata stricata: ne oprim, nu ne invartim
            const v = plUtf(u, p + 8, p + 8 + l, 3);
            if (k === "INAM") meta.song = v; else if (k === "IART") meta.artist = v; else if (k === "IPRD") meta.album = v;
            p += 8 + l + (l & 1);
          }
        }
        off += 8 + sz + (sz & 1);
      }
    } else if (head.length >= 4 && id4(0) === "fLaC"){
      meta.format = "FLAC";
      for (let p = 4; p + 4 <= head.length;){
        const last = head[p] & 0x80, type = head[p] & 0x7F, len = (head[p + 1] << 16) | (head[p + 2] << 8) | head[p + 3], b = p + 4;
        if (type === 0 && b + 18 <= head.length){ const x = (head[b + 10] << 12) | (head[b + 11] << 4) | (head[b + 12] >> 4);
          meta.rate = String(x / 1000); meta.channels = String(((head[b + 12] >> 1) & 7) + 1); meta.resolution = String((((head[b + 12] & 1) << 4) | (head[b + 13] >> 4)) + 1); }
        if (type === 4 && b + len <= head.length){ // VORBIS_COMMENT: TITLE= ARTIST= ALBUM=
          let q = b; const vl = dv.getUint32(q, true); q += 4 + vl; const n = dv.getUint32(q, true); q += 4;
          for (let i = 0; i < n && q + 4 <= b + len; i++){ const l = dv.getUint32(q, true), s = plUtf(head, q + 4, q + 4 + l, 3), e = s.indexOf("="); q += 4 + l;
            const k = s.slice(0, e).toUpperCase(), v = s.slice(e + 1); if (k === "TITLE") meta.song = v; else if (k === "ARTIST") meta.artist = v; else if (k === "ALBUM") meta.album = v; }
        }
        if (last) break; p = b + len;
      }
    } else if (head.length >= 10 && plTxt(head, 0, 3) === "ID3" || /\.mp3$/i.test(file.name)){
      meta.format = "MP3";
      if (plTxt(head, 0, 3) === "ID3"){ // ID3v2.3 / 2.4: TIT2 TPE1 TALB
        const ver = head[3], end = 10 + ((head[6] & 0x7F) << 21 | (head[7] & 0x7F) << 14 | (head[8] & 0x7F) << 7 | (head[9] & 0x7F));
        for (let p = 10; p + 10 <= Math.min(end, head.length);){
          const k = plTxt(head, p, p + 4); if (!/^[A-Z0-9]{4}$/.test(k)) break;
          const l = ver >= 4 ? ((head[p + 4] & 0x7F) << 21 | (head[p + 5] & 0x7F) << 14 | (head[p + 6] & 0x7F) << 7 | (head[p + 7] & 0x7F)) : dv.getUint32(p + 4);
          if (k === "TIT2" || k === "TPE1" || k === "TALB"){ const v = plUtf(head, p + 11, p + 10 + l, head[p + 10]);
            if (k === "TIT2") meta.song = v; else if (k === "TPE1") meta.artist = v; else meta.album = v; }
          p += 10 + l;
        }
      }
    }
  }catch(_){}
  return meta;
}
async function playerAdd(files){
  const add = [...files].filter((f)=>f && /\.(wav|mp3|flac|ogg|m4a|aac)$/i.test(f.name) || (f && /^audio\//.test(f.type)));
  for (const f of add){
    if (PLAYER.list.some((x)=>x.file === f || (x.name === f.name && x.file.size === f.size))) continue;
    const meta = await plInfo(f); PLAYER.list.push({file:f, name:f.name, meta, dur:meta.dur || 0});
  }
  if (PLAYER.idx < 0 && PLAYER.list.length) await playerLoadIdx(0);
  else playerSync();
  return add.length;
}
/* un fisier: intra in playlist (daca nu e deja) si devine activ */
async function playerLoad(file){
  await ensureAudio();
  let i = PLAYER.list.findIndex((x)=>x.file === file || (x.name === file.name && x.file.size === file.size));
  if (i < 0){ const meta = await plInfo(file); PLAYER.list.push({file, name:file.name, meta, dur:meta.dur || 0}); i = PLAYER.list.length - 1; }
  return playerLoadIdx(i);
}
/* PLAYER.ltok: doar ultimul LOAD castiga (NEXT apasat repede, dublu-clic, CLEAR cat se citeste);
   PLAYER.want: PLAY cerut cat piesa inca se citeste */
async function playerLoadIdx(i, keepPlaying){
  const e = PLAYER.list[i]; if (!e) return false;
  const tok = PLAYER.ltok = (PLAYER.ltok || 0) + 1;
  playerStop(); PLAYER.idx = i; PLAYER.buf = null; PLAYER.name = e.name; PLAYER.meta = e.meta || {}; PLAYER.want = !!keepPlaying; PLAYER.loading = true; playerSync();
  try{
    await ensureAudio();
    const buf = await actx.decodeAudioData(await e.file.arrayBuffer());
    if (tok !== PLAYER.ltok) return false; // intre timp s-a ales alta piesa (sau CLEAR)
    PLAYER.loading = false; PLAYER.buf = buf;
    PLAYER.name = e.name; PLAYER.meta = e.meta || {}; PLAYER.pos = 0; e.dur = PLAYER.buf.duration;
    $("status").textContent = "USB PLAYER: " + (i + 1) + "/" + PLAYER.list.length + " · " + (PLAYER.meta.song || e.name) + " · " + PLAYER.buf.numberOfChannels + " canale · " + fmtPlay(PLAYER.buf.duration) + ".";
  }catch(err){
    if (tok !== PLAYER.ltok) return false;
    PLAYER.loading = false; PLAYER.want = false; PLAYER.buf = null; PLAYER.name = ""; PLAYER.meta = {};
    $("status").textContent = "USB PLAYER: nu pot citi " + e.name + " (" + err.message + ")."; playerSync(); return false;
  }
  const go = PLAYER.want; PLAYER.want = false;
  if (go) playerPlay(); else playerSync();
  return true;
}
/* NEXT / PREV, ca pe WING: canta mai departe daca mergea; PREV dupa 3 s o ia de la inceputul piesei */
async function playerNext(dir){
  const n = PLAYER.list.length; if (!n) return false;
  const was = PLAYER.state === "PLAY" || !!PLAYER.want; // si cand piesa ceruta inca se citeste
  if (dir < 0 && PLAYER.buf && playPos() > 3){ playerHalt(); PLAYER.pos = 0; PLAYER.state = "STOP"; if (was) playerPlay(); else playerSync(); return true; }
  let i = PLAYER.idx + (dir < 0 ? -1 : 1);
  if (i >= n) i = PLAYER.repeat ? 0 : n - 1; if (i < 0) i = PLAYER.repeat ? n - 1 : 0;
  return playerLoadIdx(i, was);
}
function playerClear(){ PLAYER.ltok = (PLAYER.ltok || 0) + 1; PLAYER.loading = false; playerStop(); PLAYER.list = []; PLAYER.idx = -1; PLAYER.buf = null; PLAYER.name = ""; PLAYER.meta = {}; playerSync(); }
function playerPlay(){
  if (!PLAYER.buf && PLAYER.loading){ PLAYER.want = true; return; } // porneste imediat ce s-a citit piesa
  if (!PLAYER.buf || !actx) return;
  if (PLAYER.state === "PLAY") return;
  const P = playerOuts(), s = actx.createBufferSource();
  s.buffer = PLAYER.buf; s.loop = !!PLAYER.repeat && PLAYER.list.length <= 1; // o singura piesa: REPEAT o reia; mai multe: trece la urmatoarea
  const up = actx.createGain(); up.channelCount = 4; up.channelCountMode = "explicit"; up.channelInterpretation = "discrete";
  if (PLAYER.buf.numberOfChannels === 1){ // mono: acelasi semnal pe PLAY 1 si 2
    const mg = actx.createChannelMerger(4); s.connect(mg, 0, 0); s.connect(mg, 0, 1); mg.connect(P.out); PLAYER.glue = [mg];
  } else { s.connect(up); up.connect(P.out); PLAYER.glue = [up]; }
  if (PLAYER.pos >= PLAYER.buf.duration) PLAYER.pos = 0;
  s.onended = ()=>{
    if (PLAYER.src !== s) return;
    PLAYER.src = null; PLAYER.state = "STOP"; PLAYER.pos = 0;
    const n = PLAYER.list.length, nx = PLAYER.idx + 1;
    if (n > 1 && (nx < n || PLAYER.repeat)){ playerLoadIdx(nx < n ? nx : 0, true); return; } // PLAYLIST: urmatoarea piesa
    playerSync();
  };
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
  PLAYER.want = false;
  if (PLAYER.state !== "PLAY") return;
  const p = playPos(); playerHalt();
  PLAYER.pos = PLAYER.buf ? (PLAYER.repeat ? p % PLAYER.buf.duration : Math.min(p, PLAYER.buf.duration)) : 0;
  PLAYER.state = "PAUSE"; playerSync();
}
function playerStop(){ PLAYER.want = false; playerHalt(); PLAYER.state = "STOP"; PLAYER.pos = 0; playerSync(); }
function setPlayerRepeat(v){ PLAYER.repeat = !!v; if (PLAYER.src) PLAYER.src.loop = PLAYER.repeat && PLAYER.list.length <= 1; playerSync(); }
const fmtPlay = (s)=>{ s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
function playerSync(){
  if (PLAYER.src) PLAYER.src.loop = !!PLAYER.repeat && PLAYER.list.length <= 1; // mai multe piese: trece la urmatoarea
  const box = $("playerBox"); if (!box) return;
  const st = box.querySelector(".plstate"); if (!st) return buildPlayer();
  const d = PLAYER.buf ? PLAYER.buf.duration : 0, p = PLAYER.buf ? (PLAYER.repeat ? playPos() % d : Math.min(playPos(), d)) : 0;
  const M = PLAYER.meta || {};
  st.textContent = PLAYER.state + (PLAYER.name ? " · " + (M.song || PLAYER.name) : " · niciun fișier") + " · " + fmtPlay(p) + " / " + fmtPlay(d);
  const inf = box.querySelector(".plinfo");
  if (inf){
    const fmt = [M.format, M.rate && M.rate + " kHz", M.channels && M.channels + " CH", M.resolution && M.resolution + " BIT"].filter(Boolean).join(" · ");
    inf.textContent = PLAYER.name ? [M.artist && "ARTIST: " + M.artist, M.album && "ALBUM: " + M.album, fmt, PLAYER.name].filter(Boolean).join("   ") : "";
  }
  const ls = box.querySelector(".pllist");
  if (ls && (ls.dataset.n !== String(PLAYER.list.length) || ls.dataset.i !== String(PLAYER.idx))){
    ls.dataset.n = PLAYER.list.length; ls.dataset.i = PLAYER.idx; ls.innerHTML = "";
    PLAYER.list.forEach((e, i)=>{
      const r = document.createElement("div"); r.className = "plitem" + (i === PLAYER.idx ? " on" : ""); r.dataset.i = i;
      r.innerHTML = "<b></b><span></span><i></i>";
      r.children[0].textContent = i + 1; r.children[1].textContent = (e.meta && e.meta.song ? e.meta.song + (e.meta.artist ? " · " + e.meta.artist : "") : e.name);
      r.children[2].textContent = e.dur ? fmtPlay(e.dur) : "";
      r.title = e.name + " · clic: o alegi · dublu-clic: cântă";
      r.addEventListener("click", ()=>{ if (i !== PLAYER.idx) playerLoadIdx(i, PLAYER.state === "PLAY"); });
      r.addEventListener("dblclick", ()=>{ if (i === PLAYER.idx){ if (PLAYER.state !== "PLAY") playerPlay(); } else playerLoadIdx(i, true); });
      ls.appendChild(r);
    });
    if (!PLAYER.list.length) ls.innerHTML = '<p class="note">PLAYLIST gol: LOAD adaugă unul sau mai multe fișiere.</p>';
  }
  box.querySelectorAll("[data-pa]").forEach(b=>b.classList.toggle("on", b.dataset.pa === PLAYER.state));
  const rp = box.querySelector(".plrep"); if (rp) rp.classList.toggle("on", !!PLAYER.repeat);
  const bar = box.querySelector(".plbar i"); if (bar) bar.style.width = (d ? p / d * 100 : 0) + "%";
}
function buildPlayer(){
  const box = $("playerBox"); if (!box) return;
  box.innerHTML = "";
  const row = document.createElement("div"); row.className = "plrow";
  const f = document.createElement("input"); f.type = "file"; f.accept = "audio/*,.wav,.mp3,.flac"; f.multiple = true; f.style.display = "none";
  f.addEventListener("change", ()=>{ if (f.files.length) playerAdd([...f.files]); f.value = ""; });
  const b = (t, fn, cls)=>{ const x = document.createElement("button"); x.textContent = t; if (cls) x.className = cls; x.addEventListener("click", fn); return x; };
  const ld = b("LOAD", ()=>f.click());
  const pl = b("▶ PLAY", playerPlay); pl.dataset.pa = "PLAY";
  const pa = b("❚❚ PAUSE", playerPause); pa.dataset.pa = "PAUSE";
  const so = b("■ STOP", playerStop); so.dataset.pa = "STOP";
  const rp = b("REPEAT", ()=>setPlayerRepeat(!PLAYER.repeat), "plrep");
  const pv = b("◀◀ PREV", ()=>playerNext(-1)), nx = b("NEXT ▶▶", ()=>playerNext(1)), cl = b("CLEAR", ()=>playerClear(), "plclr");
  pv.title = "piesa de dinainte (după 3 s: începutul piesei)"; nx.title = "piesa următoare"; cl.title = "golește PLAYLIST-ul";
  row.append(ld, f, pv, pl, pa, so, nx, rp, cl); box.appendChild(row);
  const bar = document.createElement("div"); bar.className = "plbar"; bar.innerHTML = "<i></i>";
  bar.addEventListener("click", (e)=>{ // sari la pozitie
    if (!PLAYER.buf) return; const r = bar.getBoundingClientRect(), t = (e.clientX - r.left) / r.width * PLAYER.buf.duration;
    const was = PLAYER.state === "PLAY"; playerHalt(); PLAYER.pos = Math.max(0, t); PLAYER.state = "PAUSE"; if (was) playerPlay(); else playerSync(); });
  box.appendChild(bar);
  const st = document.createElement("div"); st.className = "plstate"; box.appendChild(st);
  const inf = document.createElement("div"); inf.className = "plinfo"; box.appendChild(inf);
  const ls = document.createElement("div"); ls.className = "pllist"; box.appendChild(ls);
  const n = document.createElement("p"); n.className = "note";
  n.textContent = "Fișierul cântă pe sursele PLAY 1–4 (stereo = PLAY 1 / 2). Pune PLAY 1 pe un canal (ROUTING → CANALE) sau pe un port de ieșire. PLAYLIST, ca pe WING: LOAD adaugă unul sau mai multe fișiere, NEXT / PREV trec între ele, la sfârșitul unei piese urmează următoarea (cu REPEAT, după ultima vine prima).";
  box.appendChild(n);
  playerSync();
}
setInterval(()=>{ if (PLAYER.state === "PLAY") playerSync(); }, 500);
