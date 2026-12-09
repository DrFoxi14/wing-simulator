#!/usr/bin/env node
/* Regenereaza datele scenei incorporate (BUS_DEFS, MTX_DEFS, MAIN_DEFS,
   CH_SENDS, FX_DEFS, CH_WING, AUX_STRIPS, DCA_DEFS, IO_DEFS) direct dintr-un .snap, cu ACELASI cod pe care
   il foloseste pagina cand incarci o scena (parseRoutes + parseSnap din
   index.html).
     node gen-route-data.js ~/Documents/Multumirii.snap          -> afiseaza
     node gen-route-data.js ~/Documents/Multumirii.snap --write  -> le pune in index.html */
const fs = require("fs"), path = require("path");
const snapPath = process.argv[2];
if (!snapPath){ console.error("folosire: node gen-route-data.js <scena.snap> [--write]"); process.exit(1); }
const htmlPath = path.join(__dirname, "index.html");
const html = fs.readFileSync(htmlPath, "utf8");
const cut = (a, b)=>{ const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error("nu gasesc " + a); return html.slice(i, j); };
const code = cut("function parseSnap(text){", "/* @parse-routes */") + cut("/* @parse-routes */", "/* @parse-routes-end */");
const { parseSnap, parseRoutes, parseDcas, parseIo } = new Function(code + "\nreturn {parseSnap, parseRoutes, parseDcas, parseIo};")();

const text = fs.readFileSync(snapPath, "utf8");
const R = parseRoutes(JSON.parse(text).ae_data || {});
const sends = {};
for (const c of parseSnap(text)) sends[c.id] = c.sends;
const line = (name, v)=>"let " + name + " = " + JSON.stringify(v) + ";";
/* CH_WING: FILTER / GATE / EQ / DYNAMICS / ordinea din .snap (prin wingFromRaw,
   ca la LOAD), pentru canalele din BUILTIN_STRIPS */
const ids = JSON.parse(html.match(/^const BUILTIN_STRIPS = (.*);$/m)[1]).map(c=>c.id);
const chw = {};
for (const c of parseSnap(text)) if (ids.includes(c.id)) chw[c.id] = c.wing;
/* AUX_STRIPS: AUX 1-8 intregi (nume, fader, mute, EQ, dinamica, trimiteri) */
const aux = parseSnap(text).filter(c=>c.kind === "aux");
const lines = {
  BUS_DEFS: line("BUS_DEFS", R.bus), MTX_DEFS: line("MTX_DEFS", R.mtx),
  MAIN_DEFS: line("MAIN_DEFS", R.main), FX_DEFS: line("FX_DEFS", R.fx),
  CH_SENDS: line("CH_SENDS", sends).replace(/^let /, "const "),
  CH_WING: line("CH_WING", chw).replace(/^let /, "const "),
  AUX_STRIPS: line("AUX_STRIPS", aux).replace(/^let /, "const "),
  DCA_DEFS: line("DCA_DEFS", parseDcas(JSON.parse(text))),
  IO_DEFS: line("IO_DEFS", parseIo(JSON.parse(text).ae_data || {}))
};
if (process.argv.includes("--write")){
  let out = html;
  for (const [name, l] of Object.entries(lines)){
    const re = new RegExp("^(?:const|let) " + name + " = .*;$", "m");
    if (!re.test(out)) throw new Error("nu gasesc linia " + name + " in index.html");
    out = out.replace(re, ()=>l);
  }
  fs.writeFileSync(htmlPath, out);
  console.error("index.html: BUS_DEFS/MTX_DEFS/MAIN_DEFS/FX_DEFS/CH_SENDS/CH_WING/AUX_STRIPS/DCA_DEFS/IO_DEFS din " + path.basename(snapPath));
} else {
  console.log(Object.values(lines).join("\n"));
}
