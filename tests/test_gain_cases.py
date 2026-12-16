"""Test headless: GAIN virtual — stereo, USER PATCH, referinta la LOAD / SHOW RECALL / RESET.
Ruleaza: python3 tests/test_gain_cases.py ."""
import sys, json, subprocess, time, socket
from playwright.sync_api import sync_playwright

REPO = sys.argv[1] if len(sys.argv) > 1 else "."
port = 8767
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "-d", REPO],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for _ in range(50):
    try:
        socket.create_connection(("127.0.0.1", port), 0.2).close(); break
    except OSError:
        time.sleep(0.1)

JS = r"""
async () => {
  const R = {};
  const sleep = (ms)=>new Promise(r=>setTimeout(r, ms));
  const waitA = async (sec)=>{ const t0 = actx.currentTime; while (actx.currentTime - t0 < sec) await sleep(20); };
  const db = (x)=> +(20 * Math.log10(x)).toFixed(2);
  await togglePlay(); await sleep(800);
  // 1) stereo: CH pe B9/B10 (ST); fiecare port cu gain-ul lui
  const st = strips.find(x=>srcOf(x) === "B9"), sc = chRun[st.id].chain;
  R.stNch = sc.nch;
  setSrcField("B10", "g", IO_GREF.B10 + 6); await waitA(0.2);
  R.stR6 = {L:db(sc.preGL.gain.value), R:db(sc.preGR.gain.value), both:db(sc.preG.gain.value)};
  setSrcField("B10", "g", IO_GREF.B10); setSrcField("B9", "g", IO_GREF.B9 - 4); await waitA(0.2);
  R.stL4 = {L:db(sc.preGL.gain.value), R:db(sc.preGR.gain.value)};
  setSrcField("B9", "g", IO_GREF.B9); await waitA(0.1);
  // 2) USER PATCH: CH5 pe USR30 -> A16 aude gain-ul lui A16
  const c5 = strips.find(x=>x.id === "CH5");
  ioState.in.USR = ioState.in.USR || {}; ioState.in.USR["30"] = {user:{grp:"A", in:16}};
  setChSource(c5, "main", "USR30"); await waitA(0.1);
  R.usrPatch = patchSrc(srcOf(c5));
  setSrcField("A16", "g", IO_GREF.A16 + 6); await waitA(0.2);
  R.usr = {g:db(chRun.CH5.chain.preG.gain.value), clip:!!chRun.CH5.chain.adClip.curve};
  setSrcField("A16", "g", IO_GREF.A16); await waitA(0.1);
  // 3) SHOW RECALL / UNDO (loadSceneText fara gainRef): referinta ramane, gain-ul nou din scena se aude
  const ref0 = IO_GREF.A16;
  const text = JSON.stringify({ae_data:{io:{in:{A:{"16":{g:ref0 + 6}}}}, ch:{"1":{in:{conn:{grp:"A", in:16}}}}}}); // .snap minimal: un canal + GAIN pe A16
  R.recallOk = await loadSceneText(text, "recall"); await sleep(300);
  R.recall = {ref:IO_GREF.A16, delta:srcGainDelta("A16")};
  // 4) LOAD .snap (gainRef): referinta = gain-ul din fisier (cu el s-a inregistrat)
  R.loadOk = await loadSceneText(text, "load", {gainRef:true}); await sleep(300);
  R.load = {ref:IO_GREF.A16, delta:srcGainDelta("A16")};
  // 5) RESET la scena incorporata: referinta din scena incorporata
  document.getElementById("snapReset").click(); await sleep(600);
  R.reset = {ref:IO_GREF.A16, g:ioState.in.A["16"].g, ref0};
  return R;
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True, args=["--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"http://127.0.0.1:{port}/index.html", wait_until="load"); pg.wait_for_timeout(1500)
    R = pg.evaluate(JS); R["pageerrors"] = errs
    print(json.dumps(R, indent=1)); b.close()
srv.terminate()

ok = True
def check(name, cond):
    global ok
    print(("PASS " if cond else "FAIL ") + name); ok = ok and cond
near = lambda a, b, tol=0.1: a is not None and abs(a - b) <= tol
check("fara erori in pagina", not R["pageerrors"])
check("stereo: canalul pe B9 e stereo", R["stNch"] == 2)
check("stereo: B10 +6 => doar dreapta +6", near(R["stR6"]["R"], 6) and near(R["stR6"]["L"], 0) and near(R["stR6"]["both"], 0))
check("stereo: B9 -4 => doar stanga -4", near(R["stL4"]["L"], -4) and near(R["stL4"]["R"], 0))
check("USER PATCH: USR30 -> A16", R["usrPatch"] == "A16")
check("USER PATCH: canalul aude gain-ul lui A16 (+6) si are clipping", near(R["usr"]["g"], 6) and R["usr"]["clip"])
check("scena minimala se incarca", R["recallOk"] and R["loadOk"])
check("SHOW RECALL: referinta ramane, gain-ul scenei se aude (+6)", near(R["recall"]["ref"], R["reset"]["ref0"]) and near(R["recall"]["delta"], 6))
check("LOAD .snap: referinta = gain-ul din fisier, delta 0", near(R["load"]["ref"], R["reset"]["ref0"] + 6) and near(R["load"]["delta"], 0))
check("RESET: referinta si gain-ul scenei incorporate", near(R["reset"]["ref"], R["reset"]["ref0"]) and near(R["reset"]["g"], R["reset"]["ref0"]))
sys.exit(0 if ok else 1)
