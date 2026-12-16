"use strict";
/* USB RECORDER, ca pe WING (rec + io/out/REC): ● REC inregistreaza porturile
   REC 1-2 (sau 1-4, rec/channels) intr-un WAV PCM de 16 sau 24 de biti
   (rec/resolution), la rata AudioContext-ului. Ce intra pe fiecare port se
   alege in ROUTING -> OUTPUTS -> REC (la Multumirii: MAIN4 L / R + A26 + A24).
   Bucatile se fac PCM pe loc (24 bit: 288 KB/s pe stereo); fisierul se
   descarca cu ⇩ WAV. */
const REC_DEF = {channels:2, resolution:24};
function parseRecCfg(ae){
  const r = (ae && ae.rec) || {};
  return {channels:+r.channels === 4 ? 4 : 2, resolution:+r.resolution === 16 ? 16 : 24, path:r.path || ""};
}
let recCfg = parseRecCfg(null);
const USBREC = {node:null, links:[], parts:[], bytes:0, frames:0, on:false, url:null, name:"", t0:0, bits:24, nch:2};
/* sursa unui port REC: un semnal intern (MAIN / BUS / MTX / MON / OSC / USR) sau o intrare fizica (A26) */
function recPortSrc(k){
  const src = ((ioState.out || {}).REC || {})[k] || "OFF", p = srcParts(src);
  if (!p) return null;
  if (p.grp === "MON"){ const m = nodes.mon && nodes.mon[String(Math.ceil(p.n / 2))]; return m ? {node:m.lvl, ch:(p.n % 2) ? 0 : 1, src} : null; }
  const s = typeof outListenSide === "function" ? outListenSide(src) : null;
  if (s) return {node:s.n.out, ch:s.ch, src};
  const hit = srcListenCh(patchSrc ? patchSrc(src) || src : src); if (!hit) return null;
  const c = strips.find(x=>x.id === hit.id), cs = srcParts(srcOf(c));
  const side = (hit.chain.nch === 2 && cs && cs.grp === p.grp && p.n === cs.n + 1) ? 1 : 0; // a doua jumatate a perechii ST
  return {node:hit.chain.srcOut || hit.chain.rawIn, ch:side, src}; // dupa preamp (GAIN virtual), ca pe WING
}
function recStart(){
  if (!actx || !nodes){ $("status").textContent = "pornește întâi audio-ul (▶ Ascultă mixul)."; return false; }
  recStopQuiet();
  const nch = recCfg.channels, node = new AudioWorkletNode(actx, "wing-rec", {numberOfInputs:1, numberOfOutputs:1, outputChannelCount:[1], processorOptions:{nch}});
  node.channelCount = nch; node.channelCountMode = "explicit"; node.channelInterpretation = "discrete";
  const mg = actx.createChannelMerger(nch), z = actx.createGain(); z.gain.value = 0;
  mg.connect(node); node.connect(z); z.connect(actx.destination);
  const links = [mg, z], used = [];
  for (let k = 1; k <= nch; k++){
    const s = recPortSrc(k); if (!s || !s.node) continue;
    const sp = actx.createChannelSplitter(2); s.node.connect(sp); sp.connect(mg, s.ch, k - 1);
    links.push({from:s.node, sp}); used.push("REC" + k + "=" + s.src);
  }
  Object.assign(USBREC, {node, links, parts:[], bytes:0, frames:0, on:true, bits:recCfg.resolution, nch, t0:performance.now()});
  const d = new Date(), z2 = (n)=>String(n).padStart(2, "0");
  USBREC.name = "R_" + d.getFullYear() + z2(d.getMonth() + 1) + z2(d.getDate()) + "-" + z2(d.getHours()) + z2(d.getMinutes()) + z2(d.getSeconds()) + ".wav";
  node.port.onmessage = (e)=>{ const m = e.data || {}; if (m.ch) recPush(m.ch, m.frames); if (m.done) recFinish(); };
  node.port.postMessage({on:true});
  $("status").textContent = "USB RECORDER: înregistrez " + nch + " canale, " + recCfg.resolution + " bit (" + (used.join(" · ") || "porturile REC sunt OFF") + ").";
  return true;
}
function recPush(ch, frames){
  const nch = USBREC.nch, bps = USBREC.bits / 8, out = new Uint8Array(frames * nch * bps);
  let o = 0;
  for (let i = 0; i < frames; i++) for (let c = 0; c < nch; c++){
    const v = Math.max(-1, Math.min(1, (ch[c] || [])[i] || 0));
    if (bps === 2){ const x = Math.round(v < 0 ? v * 32768 : v * 32767); out[o++] = x & 255; out[o++] = (x >> 8) & 255; }
    else { const x = Math.round(v < 0 ? v * 8388608 : v * 8388607); out[o++] = x & 255; out[o++] = (x >> 8) & 255; out[o++] = (x >> 16) & 255; }
  }
  USBREC.parts.push(out); USBREC.bytes += out.length; USBREC.frames += frames;
}
function wavHeader(bytes, nch, rate, bits){
  const h = new DataView(new ArrayBuffer(44)), w = (o, s)=>{ for (let i = 0; i < 4; i++) h.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); h.setUint32(4, 36 + bytes, true); w(8, "WAVE"); w(12, "fmt "); h.setUint32(16, 16, true);
  h.setUint16(20, 1, true); h.setUint16(22, nch, true); h.setUint32(24, rate, true);
  h.setUint32(28, rate * nch * bits / 8, true); h.setUint16(32, nch * bits / 8, true); h.setUint16(34, bits, true);
  w(36, "data"); h.setUint32(40, bytes, true);
  return h.buffer;
}
function recFinish(){
  for (const l of USBREC.links){ try{ if (l.from) l.from.disconnect(l.sp); else l.disconnect(); }catch(_){} try{ if (l.sp) l.sp.disconnect(); }catch(_){} }
  try{ USBREC.node.disconnect(); }catch(_){}
  const blob = new Blob([wavHeader(USBREC.bytes, USBREC.nch, actx.sampleRate, USBREC.bits), ...USBREC.parts], {type:"audio/wav"});
  if (USBREC.url) URL.revokeObjectURL(USBREC.url);
  USBREC.url = URL.createObjectURL(blob); USBREC.blob = blob; USBREC.parts = []; USBREC.node = null; USBREC.links = [];
  $("dlBtn").disabled = false; $("dlBtn").title = "Descarcă " + USBREC.name;
  $("status").textContent = "USB RECORDER: " + USBREC.name + " · " + (USBREC.frames / actx.sampleRate).toFixed(1) + " s · " + USBREC.nch + " canale · " + USBREC.bits + " bit · "
    + (blob.size / 1048576).toFixed(1) + " MB — apasă ⇩ WAV.";
  recBtnSync();
}
function recStop(){ if (!USBREC.on || !USBREC.node) return; USBREC.on = false; USBREC.node.port.postMessage({on:false}); recBtnSync(); }
function recStopQuiet(){ if (USBREC.node){ USBREC.on = false; try{ USBREC.node.port.postMessage({on:false}); }catch(_){} } }
function recBtnSync(){
  const b = $("recBtn"); if (!b) return;
  b.textContent = USBREC.on ? "■ STOP REC" : "● REC"; b.classList.toggle("rec", USBREC.on);
  b.title = "USB RECORDER: " + recCfg.channels + " canale (REC 1–" + recCfg.channels + ", vezi ROUTING → OUTPUTS → REC), " + recCfg.resolution + " bit WAV";
}
function recDownload(){
  if (!USBREC.url) return;
  const a = document.createElement("a"); a.href = USBREC.url; a.download = USBREC.name || "wing-rec.wav";
  document.body.appendChild(a); a.click(); a.remove();
}
/* REC TIME: in timpul inregistrarii cat a trecut; dupa STOP lungimea fisierului */
function recTimeTxt(){
  const s = USBREC.on ? Math.floor((performance.now() - USBREC.t0) / 1000) : (USBREC.frames && actx ? Math.floor(USBREC.frames / actx.sampleRate) : 0);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
function recTimeTick(){
  if (USBREC.on && $("recBtn")) $("recBtn").textContent = "■ STOP REC " + recTimeTxt();
  const t = document.querySelector("#recSetup .rectime b"); if (t) t.textContent = recTimeTxt();
}
setInterval(recTimeTick, 500);
function buildRecSetup(){
  const box = $("recSetup"); if (!box) return;
  box.innerHTML = "";
  box.appendChild(WP.wseg("CHANNELS", ["2", "4"], String(recCfg.channels), (v)=>{ recCfg.channels = +v; recBtnSync(); buildRecSetup(); }));
  box.appendChild(WP.wseg("RESOLUTION", ["16", "24"], String(recCfg.resolution), (v)=>{ recCfg.resolution = +v; recBtnSync(); }, ["16 bit", "24 bit"]));
  // REC PATH (rec/path): folderul de pe stick-ul USB; se scrie la EXPORT
  const pf = WP.hfield("REC PATH", recCfg.path || "/", {cls:"recpath"}); pf.title = "REC PATH: folderul în care scrie consola pe stick-ul USB (clic: schimbă)";
  pf.addEventListener("click", async ()=>{
    const v = typeof weAskName === "function" ? await weAskName("REC PATH", "USB RECORDER", recCfg.path || "") : null;
    if (v == null) return; recCfg.path = String(v).trim().slice(0, 64); buildRecSetup();
  });
  box.appendChild(pf);
  const tf = WP.hfield("REC TIME", recTimeTxt(), {cls:"rectime"}); tf.title = "REC TIME: cât a înregistrat (rec/$time)"; box.appendChild(tf);
  const L = document.createElement("div"); L.className = "recports";
  for (let k = 1; k <= recCfg.channels; k++){
    const src = ((ioState.out || {}).REC || {})[k] || "OFF", e = document.createElement("div");
    e.innerHTML = "<small>REC " + k + "</small><b></b>"; e.querySelector("b").textContent = src === "OFF" ? "OFF" : (typeof rtSrcLabel === "function" ? rtSrcLabel(src) : src);
    L.appendChild(e);
  }
  box.appendChild(L);
  const n = document.createElement("p"); n.className = "note";
  n.textContent = "Ce intră pe fiecare port se alege în ROUTING → OUTPUTS → REC. ● REC (sus) scrie un WAV ca stick-ul USB al consolei; ⇩ WAV îl descarcă.";
  box.appendChild(n);
}
