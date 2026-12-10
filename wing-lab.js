"use strict";
/* LAB: antrenamentul de pe simulator (nu e o pagina din WING Edit).
   AI MIX (asistentul de mixat), SITUATII DE TEST (take-uri repetabile) si MICROFONIE
   (feedback acustic simulat). Fiecare modul isi pune tab-ul cu labTab(id, eticheta, build). */
const LAB = {tabs:[], cur:"fb"};
function labTab(id, label, build){ LAB.tabs.push({id, label, build}); }
const labEl = (tag, cls, txt)=>{ const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
function labBtn(txt, fn, cls, title){ const b = labEl("button", "labb" + (cls ? " " + cls : ""), txt); if (title) b.title = title; b.addEventListener("click", fn); return b; }
/* un rand cu eticheta, un slider si valoarea lui */
function labRange(label, min, max, step, val, fmt, on){
  const l = labEl("label", "labrng"), s = document.createElement("input"), o = labEl("b", "", "");
  l.appendChild(labEl("span", "", label)); s.type = "range"; s.min = min; s.max = max; s.step = step; s.value = val;
  const show = ()=>{ o.textContent = fmt(+s.value); };
  s.addEventListener("input", ()=>{ show(); on(+s.value); }); show(); l.append(s, o); return l;
}
function labBuild(){
  const box = document.getElementById("labBox"); if (!box) return;
  box.innerHTML = "";
  const bar = labEl("div", "labtabs"), body = labEl("div", "labbody");
  for (const t of LAB.tabs){
    const b = labEl("button", t.id === LAB.cur ? "on" : "", t.label);
    b.dataset.lab = t.id; b.addEventListener("click", ()=>{ LAB.cur = t.id; labBuild(); }); bar.appendChild(b);
  }
  box.append(bar, body);
  const t = LAB.tabs.find((x)=>x.id === LAB.cur) || LAB.tabs[0]; if (t) t.build(body);
}
function labShow(id){ if (id) LAB.cur = id; if (typeof showView === "function") showView("lab"); }
