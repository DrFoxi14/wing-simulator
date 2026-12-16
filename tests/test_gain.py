"""Test headless: GAIN virtual + clipping A/D in wing-simulator.
Ruleaza: python3 test_gain.py <director-repo>"""
import sys, json, subprocess, time, socket
from playwright.sync_api import sync_playwright

REPO = sys.argv[1]
port = 8765
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "-d", REPO],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for _ in range(50):
    try:
        socket.create_connection(("127.0.0.1", port), 0.2).close(); break
    except OSError:
        time.sleep(0.1)

JS = r"""
async () => {
  const R = {errors: []};
  const sleep = (ms)=>new Promise(r=>setTimeout(r, ms));
  // in headless, ceasul audio merge mai incet decat cel real (multe canale pe 2 nuclee): asteptam timp AUDIO
  const waitA = async (sec)=>{ const t0 = actx.currentTime; while (actx.currentTime - t0 < sec) await sleep(20); };
  await togglePlay(); await sleep(800);
  if (!playing) { R.errors.push("nu porneste audio"); return R; }
  // linisteste toate canalele: oprim take-urile
  for (const id in chRun){ const r = chRun[id]; if (r && r.src){ try{ r.src.stop(); }catch(_){} } }
  const c = strips.find(x=>x.id === "CH14");
  const run = chRun[c.id], ch = run.chain, src = srcOf(c);
  R.src = src; R.ref = IO_GREF[src]; R.hasPre = srcHasPre(src);
  // sinus 1 kHz la -12 dBFS (amplitudine 0.25), deterministic
  const n = actx.sampleRate, buf = actx.createBuffer(ch.nch, n, n);
  for (let k = 0; k < ch.nch; k++){ const d = buf.getChannelData(k); for (let i = 0; i < n; i++) d[i] = 0.25 * Math.sin(2*Math.PI*1000*i/n); }
  const s = actx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(ch.rawIn); s.start(); await waitA(0.2);
  const mk = (node)=>{ const a = actx.createAnalyser(); a.fftSize = 2048; node.connect(a); return a; };
  const aSrc = mk(ch.adClip), aIn = mk(ch.inHead);
  const peak = async (a)=>{ const b = new Float32Array(a.fftSize); let p = 0;
    for (let k = 0; k < 6; k++){ a.getFloatTimeDomainData(b); for (const v of b) p = Math.max(p, Math.abs(v)); await waitA(0.05); }
    return +(20*Math.log10(p || 1e-9)).toFixed(2); };
  const setG = async (g)=>{ setSrcField(src, "g", g); await waitA(0.2); };
  R.d0 = await peak(aSrc);
  await setG(R.ref + 6);  R.p6 = await peak(aSrc); R.delta6 = srcGainDelta(src);
  await setG(R.ref - 10); R.m10 = await peak(aSrc);
  await setG(R.ref + 20); R.clip = await peak(aSrc);
  // forma de unda taiata: multe esantioane exact la 1.0
  { const b = new Float32Array(2048); aSrc.getFloatTimeDomainData(b); R.flatFrac = +(b.filter(v=>Math.abs(v) >= 0.9999).length / b.length).toFixed(2); }
  // TRIM se aplica dupa clipping (TRIM e digital, dupa convertor)
  const trim0 = ((workFor(c).wing || {}).inp || {}).trim || 0;
  setChInp(c, "trim", trim0 - 6); await waitA(0.2); R.trimAfterClip = await peak(aIn); R.trim0 = trim0;
  setChInp(c, "trim", trim0); await waitA(0.2);
  await setG(R.ref); R.back = await peak(aSrc);
  // surse fara preamp: niciun gain virtual, niciun clipping
  R.noPre = {CRD1: srcHasPre("CRD1"), USB1: srcHasPre("USB1"), AUX1: srcHasPre("AUX1"), CRD1d: srcGainDelta("CRD1")};
  // BUS: un send PRE al canalului; gain +6 => +6 dB si in bus
  const sends = (workFor(c).sends || sceneSends[c.id] || {}).bus || {};
  const bus = Object.entries(sends).find(([b, sd])=> sd.on !== false && sd.lvl !== "-inf" && sd.tap === "PRE" && nodes.busNodes[b]);
  if (bus){
    R.bus = bus[0];
    const bn = nodes.busNodes[bus[0]];
    R.busKeys = Object.keys(bn).slice(0, 30);
    const tapNode = bn.sum || bn.inp || bn.in;
    if (tapNode){
      const aBus = mk(tapNode), aPre = mk(ch.pre); // PRE = dupa procesare (compresorul canalului), inainte de fader
      await waitA(0.3); R.busA = await peak(aBus); R.preA = await peak(aPre);
      await setG(R.ref + 6); await waitA(0.3); R.busB = await peak(aBus); R.preB = await peak(aPre); await setG(R.ref);
    }
  }
  // SOURCE SOLO asculta dupa preamp
  if (typeof startSrcListen === "function"){ startSrcListen(src); R.srcSoloFromClip = !!(outListen && outListen.from === ch.adClip); stopOutListen(); }
  // scena incarcata din nou => referinta = gain-ul nou
  R.refAfterSet = (setSrcField(src, "g", R.ref + 3), IO_GREF[src]);
  setSrcField(src, "g", R.ref);
  return R;
}
"""

ok = True
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=["--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"http://127.0.0.1:{port}/index.html", wait_until="load")
    pg.wait_for_timeout(1500)
    R = pg.evaluate(JS)
    R["pageerrors"] = errs
    print(json.dumps(R, indent=1))
    b.close()
srv.terminate()

def check(name, cond):
    global ok
    print(("PASS " if cond else "FAIL ") + name); ok = ok and cond

near = lambda a, b, tol=0.3: a is not None and abs(a - b) <= tol
check("fara erori in pagina", not R["pageerrors"] and not R["errors"])
check("sursa CH14 are preamp", R["hasPre"])
check("delta 0 => -12 dBFS", near(R["d0"], -12))
check("+6 dB gain => -6 dBFS", near(R["p6"], -6) and near(R["delta6"], 6, 0.01))
check("-10 dB gain => -22 dBFS", near(R["m10"], -22))
check("+20 dB gain => taiat la 0 dBFS", near(R["clip"], 0, 0.05))
check("forma de unda taiata (plata)", R["flatFrac"] > 0.3)
check("TRIM -6 dupa clipping: nivelul scade cu 6 dB (TRIM e dupa convertor)", near(R["trimAfterClip"], R["trim0"] - 6, 0.1))
check("revenire la gain-ul de referinta => -12", near(R["back"], -12))
check("sursele fara preamp: fara gain virtual", R["noPre"] == {"CRD1": False, "USB1": False, "AUX1": False, "CRD1d": 0})
if "busA" in R:
    check("bus PRE " + R["bus"] + ": schimbarea de gain ajunge in bus cat ajunge si in canal (dupa compresor)", R["busB"] - R["busA"] > 2 and near(R["busB"] - R["busA"], R["preB"] - R["preA"], 0.5))
else:
    check("bus PRE testat", False)
check("SOURCE SOLO asculta dupa preamp", R.get("srcSoloFromClip") is True)
check("referinta nu se schimba cand rasucesti GAIN", near(R["refAfterSet"], R["ref"], 0.01))
sys.exit(0 if ok else 1)
