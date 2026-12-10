"use strict";
/* MARKERII WING-LIVE, ca pe card: fiecare sesiune are SE_LOG.BIN (2 KB, little
   endian): 0 id-ul sesiunii (data, ca numele folderului), 4 canale, 8 rata,
   16 take-uri, 20 numarul de markeri, 24 lungimea (probe), 28 lungimile
   take-urilor (256 x u32), 1052 markerii (probe de la inceput, pana la 100),
   1552 numele sesiunii (16 caractere). Markerii pusi la repetitie (butonul
   MARKER de pe consola) apar pe bara de timp; ◂M / M▸ sar la ei, +M pune unul
   nou (tine minte in browser, pe sesiune). */
const MARK_KEY = "wingsim.markers.v1";
const MARK = {list:[], user:{}};
function parseSeLog(buf){
  if (!buf || buf.byteLength < 1568) return null;
  const d = new DataView(buf), u = (o)=>d.getUint32(o, true);
  const id = u(0), nch = u(4), rate = u(8), takes = u(16), nm = u(20), len = u(24);
  if (![44100, 48000, 96000].includes(rate) || nm > 125 || takes < 1 || takes > 256 || nch < 1 || nch > 64) return null;
  const markers = [];
  for (let i = 0; i < nm; i++){ const m = u(1052 + i * 4); if (!len || m <= len) markers.push(m); }
  let name = "";
  for (let i = 0; i < 16; i++){ const c = d.getUint8(1552 + i); if (!c) break; name += String.fromCharCode(c); }
  const z = (n)=>String(n).padStart(2, "0");
  const date = z((id >>> 16) & 31) + "." + z((id >>> 21) & 15) + "." + (((id >>> 25) & 127) + 1980) + " " + z((id >>> 11) & 31) + ":" + z((id >>> 5) & 63);
  return {id:id.toString(16).toUpperCase().padStart(8, "0"), nch, rate, takes, len, markers:markers.sort((a, b)=>a - b), name:name.trim(), date};
}
async function readSeLog(file){
  if (!file) return null;
  try{ return parseSeLog(await file.arrayBuffer()); }catch(_){ return null; }
}
function markLoadUser(){ try{ MARK.user = JSON.parse(localStorage.getItem(MARK_KEY) || "{}") || {}; }catch(_){ MARK.user = {}; } }
function markSaveUser(){ try{ localStorage.setItem(MARK_KEY, JSON.stringify(MARK.user)); }catch(_){} }
/* cheia sesiunii: id-ul din SE_LOG.BIN, altfel folderul + lungimea */
function markSessKey(){
  const c = REC.cards[1] || REC.cards[2]; if (!c) return "";
  return (c.selog ? c.selog.id : c.label) + ":" + c.frames;
}
function markRebuild(){
  const L = [], off2 = Math.round((REC.offset2Ms || 0) / 1000 * REC.rate);
  for (const cn of [1, 2]){
    const c = REC.cards[cn]; if (!c || !c.selog) continue;
    const k = c.rate && c.selog.rate && c.rate !== c.selog.rate ? c.rate / c.selog.rate : 1; // markerii in probele cardului
    c.selog.markers.forEach((m, i)=>L.push({t:Math.round(m * k) + (cn === 2 ? off2 : 0), src:"C" + cn, n:i + 1}));
  }
  (MARK.user[markSessKey()] || []).forEach((t, i)=>L.push({t, src:"USER", n:i + 1}));
  L.sort((a, b)=>a.t - b.t);
  // un marker pe ambele carduri (aceeasi apasare) apare o data
  const near = Math.round(0.05 * (REC.rate || 48000));
  MARK.list = L.filter((m, i)=>!(i && m.src !== "USER" && L[i - 1].src !== "USER" && L[i - 1].src !== m.src && Math.abs(m.t - L[i - 1].t) < near));
  markUI(); wlSdInfo();
}
/* starea cardurilor, ca in panoul WING-LIVE din WING Edit (SD STATE, SESSION COUNT, ...);
   pe simulator ai doar folderul copiat de pe card, asa ca SD SIZE / SD FREE nu se stiu */
function wlSdInfo(){
  const box = document.getElementById("wlSdInfo"); if (!box) return;
  const C = [1, 2].map(cn=>REC.cards[cn]), G = [1, 2].map(cn=>REC.groups[cn]);
  const rows = [
    ["SD STATE", (c)=>c ? "IDLE" : "NO CARD"],
    ["SD SIZE", ()=>"—"], ["SD FREE", ()=>"—"],
    ["SESSION COUNT", (c, i)=>c ? String(G[i] ? Object.keys(G[i]).length : 1) : "—"],
    ["SESSION NAME", (c)=>c ? ((c.selog && c.selog.name) || c.label || "—") : "—"],
    ["SESSIONLEN", (c)=>{ if (!c) return "—"; const S = Math.floor(c.frames / (c.rate || 48000)), h = Math.floor(S / 3600);
      return (h ? h + ":" : "") + String(Math.floor(S / 60) % 60).padStart(2, "0") + ":" + String(S % 60).padStart(2, "0"); }],
    ["TRACKS", (c)=>c ? String(c.ch) : "—"],
    ["SRATE", (c)=>c ? (c.rate / 1000) + " kHz" : "—"],
    ["MARKER COUNT", (c)=>c ? String(c.selog ? c.selog.markers.length : 0) : "—"]];
  const t = document.createElement("table"); t.className = "wlsd";
  const hr = t.insertRow(); for (const x of ["", "SD CARD 1", "SD CARD 2"]){ const th = document.createElement("th"); th.textContent = x; hr.appendChild(th); }
  for (const [lab, f] of rows){ const r = t.insertRow(); r.dataset.k = lab; r.insertCell().textContent = lab; C.forEach((c, i)=>{ r.insertCell().textContent = f(c, i); }); }
  box.innerHTML = ""; box.appendChild(t);
  box.title = "SD SIZE / SD FREE: pe simulator ai doar folderul copiat de pe card, nu cardul";
  if (typeof wlmBuild === "function") wlmBuild();
}
function markJump(dir){
  if (!MARK.list.length || !REC.len) return;
  const back = Math.round(0.75 * REC.rate); // dublu ◂M trece la cel de dinainte, ca pe consola
  let m = null;
  if (dir > 0) m = MARK.list.find(x=>x.t > REC.pos + 1);
  else { const b = MARK.list.filter(x=>x.t < REC.pos - (REC.playing ? back : 1)); m = b[b.length - 1] || null; }
  if (m) recSeek(m.t); else if (dir < 0) recSeek(0);
}
function markAdd(){
  const k = markSessKey(); if (!k) return;
  const a = MARK.user[k] = MARK.user[k] || [];
  if (a.length >= 100) return; // WING-LIVE: pana la 100 de markeri
  a.push(REC.pos); a.sort((x, y)=>x - y); markSaveUser(); markRebuild();
  $("status").textContent = "marker la " + fmtTime(REC.pos) + ".";
}
function markDel(t){
  const k = markSessKey(), a = MARK.user[k] || [], i = a.indexOf(t);
  if (i >= 0){ a.splice(i, 1); if (!a.length) delete MARK.user[k]; markSaveUser(); markRebuild(); }
}
function markUI(){
  const tk = $("markTicks");
  if (tk){
    tk.innerHTML = "";
    if (REC.len) for (const m of MARK.list){
      const i = document.createElement("i"); i.className = m.src === "USER" ? "u" : "";
      i.style.left = (m.t / REC.len * 100) + "%"; i.title = (m.src === "USER" ? "marker al tău" : "marker " + m.n + " (card " + m.src.slice(1) + ")") + " · " + fmtTime(m.t);
      tk.appendChild(i);
    }
    if (REC.len && typeof WLIVE !== "undefined" && WLIVE.a != null){ // A -> B
      const r = document.createElement("b"); r.className = "abr" + (wliveMode() === "A->B" ? " on" : "");
      const b = WLIVE.b != null ? WLIVE.b : WLIVE.a;
      r.style.left = (WLIVE.a / REC.len * 100) + "%"; r.style.width = Math.max(0, (b - WLIVE.a) / REC.len * 100) + "%";
      r.title = "A → B · " + fmtTime(WLIVE.a) + " – " + fmtTime(b); tk.appendChild(r);
    }
  }
  for (const id of ["markPrev", "markNext"]) if ($(id)) $(id).disabled = !MARK.list.length;
  const box = $("markList"); if (!box) return;
  box.innerHTML = "";
  for (const cn of [1, 2]){
    const c = REC.cards[cn]; if (!c) continue;
    const h = document.createElement("div"); h.className = "markhead";
    h.textContent = "Card " + cn + ": " + (c.selog
      ? "sesiunea " + c.selog.id + (c.selog.name ? " „" + c.selog.name + "”" : "") + " · " + c.selog.date + " · " + c.selog.markers.length + " markeri"
        + (c.selog.nch !== c.ch ? " · atenție: SE_LOG.BIN zice " + c.selog.nch + " canale, fișierele au " + c.ch : "")
      : "fără SE_LOG.BIN (alege folderul sesiunii ca să vină și markerii)");
    box.appendChild(h);
  }
  if (!MARK.list.length) return;
  const row = document.createElement("div"); row.className = "markrow";
  MARK.list.forEach((m)=>{
    const b = document.createElement("button"); b.className = "markb" + (m.src === "USER" ? " u" : "");
    b.textContent = (m.src === "USER" ? "+" : "M" + m.n) + " " + fmtTime(m.t);
    b.title = m.src === "USER" ? "marker pus aici (clic dreapta: șterge)" : "markerul " + m.n + " de pe cardul " + m.src.slice(1);
    b.addEventListener("click", ()=>recSeek(m.t));
    if (m.src === "USER") b.addEventListener("contextmenu", (e)=>{ e.preventDefault(); markDel(m.t); });
    row.appendChild(b);
  });
  box.appendChild(row);
}
markLoadUser();
