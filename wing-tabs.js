/* wing-tabs.js — SETUP pe tab-uri, ca in WING Edit (GENERAL, MONITOR, METERS, SURFACE,
   CUSTOM CONTROLS, USB). Cardurile raman aceleasi; tab-ul arata doar cardurile lui. */
const SETUP_TABS = [["GENERAL", ["setupCard", "consCard"]], ["MONITOR", ["monCard", "talkCard"]], ["METERS", ["mtrCard"]],
  ["SURFACE", ["surfCard"]], ["CUSTOM CONTROLS", ["ccCard"]], ["USB / 2TRK", ["usbRecCard", "playerCard"]]];
let setupTab = "GENERAL";
function setupShowTab(t){
  if (!SETUP_TABS.some(x=>x[0] === t)) t = "GENERAL";
  setupTab = t;
  const mine = new Set((SETUP_TABS.find(x=>x[0] === t) || [, []])[1]);
  for (const [, ids] of SETUP_TABS) for (const id of ids){ const c = document.getElementById(id); if (c) c.style.display = mine.has(id) ? "" : "none"; }
  document.querySelectorAll("#setupTabs [data-st]").forEach(b=>b.classList.toggle("on", b.dataset.st === t));
  if (t === "CUSTOM CONTROLS" && typeof buildCCSetup === "function") buildCCSetup();
  if (t === "GENERAL" && typeof buildConsole === "function" && document.getElementById("consBox")) buildConsole();
}
/* deschide tab-ul in care sta cardul (pentru CUSTOM CONTROLS -> PAGE ...) */
function setupShowCard(id){ const t = SETUP_TABS.find(([, ids])=>ids.includes(id)); if (t && t[0] !== setupTab) setupShowTab(t[0]); }
function initSetupTabs(){
  const view = document.querySelector('.view[data-view="setup"]'); if (!view || document.getElementById("setupTabs")) return;
  const bar = document.createElement("div"); bar.className = "mvtabs setuptabs"; bar.id = "setupTabs";
  for (const [t] of SETUP_TABS){
    const b = document.createElement("button"); b.className = "wob"; b.dataset.st = t; b.textContent = t;
    b.addEventListener("click", ()=>setupShowTab(t)); bar.appendChild(b);
  }
  view.insertBefore(bar, view.firstChild);
  setupShowTab(setupTab);
}
