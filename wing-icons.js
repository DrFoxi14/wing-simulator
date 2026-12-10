"use strict";
/* wing-icons.js — ICONITELE WING (ch/N/icon, aux, bus, main, mtx, dca si
   sursele io/in/../icon). Numerele sunt cele din Remote Protocols (anexa WING
   Icons), pe categorii. Desenele consolei nu sunt publice, asa ca aici fiecare
   categorie are semnul ei, iar numarul spune exact ce iconita e pe consola.
   Se alege in HOME -> ICON / COLOR si se scrie la EXPORT. */
const ICON_CATS = [["GENERAL", 0, 14, "gen"], ["VOCI / MICROFOANE", 100, 114, "mic"], ["TOBE / PERCUȚIE", 200, 224, "drum"],
  ["CORZI / SUFLĂTORI", 300, 319, "str"], ["CLAPE", 400, 409, "keys"], ["BOXE", 500, 524, "spk"], ["SPECIALE", 600, 614, "spec"]];
const iconCat = (n)=>{ n = +n || 0; return ICON_CATS.find(c=>n >= c[1] && n <= c[2]) || ICON_CATS[0]; };
const ICON_SVG = {
  gen:'<circle cx="12" cy="12" r="6"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>',
  drum:'<ellipse cx="12" cy="9" rx="8" ry="3"/><path d="M4 9v7c0 1.7 3.6 3 8 3s8-1.3 8-3V9M7 3l3 6M17 3l-3 6"/>',
  str:'<circle cx="9" cy="15" r="5"/><circle cx="9" cy="15" r="1.2"/><path d="M12.5 11.5L20 4M18 2.5l3.5 3.5"/>',
  keys:'<rect x="3" y="6" width="18" height="12" rx="1"/><path d="M7.5 6v7M12 6v7M16.5 6v7"/>',
  spk:'<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="14" r="3.5"/><circle cx="12" cy="7.5" r="1.5"/>',
  spec:'<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4l-5.3 3 1.2-6-4.5-4.1 6-.7z"/>'
};
function iconSvg(n, cls){
  return '<svg class="wicon' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
    + ICON_SVG[iconCat(n)[3]] + '</svg>';
}
const iconName = (n)=>{ n = +n || 0; const c = iconCat(n); return c[0] + " · " + (n - c[1] + 1) + " (icon " + n + ")"; };
/* alegatorul: cate un rand pe categorie, fiecare iconita cu semnul si numarul ei */
function buildIconPick(box, val, onPick){
  if (!box) return;
  box.innerHTML = ""; val = +val || 0;
  const cap = document.createElement("div"); cap.className = "wicap"; cap.textContent = "ICONIȚA: " + iconName(val); box.appendChild(cap);
  for (const [nm, a, b] of ICON_CATS){
    const row = document.createElement("div"); row.className = "wirow";
    const h = document.createElement("small"); h.textContent = nm; row.appendChild(h);
    const g = document.createElement("div"); g.className = "wigrid";
    for (let n = a; n <= b; n++){
      const t = document.createElement("button"); t.className = "witile" + (n === val ? " on" : ""); t.title = iconName(n);
      t.innerHTML = iconSvg(n) + "<i>" + n + "</i>";
      t.addEventListener("click", ()=>{ onPick(n); buildIconPick(box, n, onPick); });
      g.appendChild(t);
    }
    row.appendChild(g); box.appendChild(row);
  }
}
