# Wing Simulator — virtual Behringer WING, în browser

Un Behringer WING virtual, pe web: încarci scena ta (`.snap`) sau folosești
scena Multumirii, alegi un canal, tragi de butoane și auzi pe loc ce face
fiecare — inclusiv ce se întâmplă dacă faci greșit.

Live: **https://drfoxi14.github.io/wing-simulator/**

## Auto Mix

Butonul **Auto Mix** deschide o filă separată cu un demo de 35 de canale. Apasă
**Pornește scena**, apoi pornește și oprește oricare dintre cei 20 de soliști.
Poți lăsa mai mulți soliști să cânte simultan. Auto Mix urmărește semnalul audio
al fiecărui microfon și mișcă faderele și trimiterile monitor ale scenei.

Selectorul **Ascultă** comută între Main, Bus 5 și Bus 6. Demo-ul pornește cu
low-cut și EQ de soundcheck. Butonul **Auto Mix** din fila demo revine la control
manual și poate relua automatizarea. **Oprește scena** oprește redarea.

Fișierele audio sintetice sunt incluse. Demo-ul rulează dintr-un server static
local, de exemplu `python3 -m http.server 8097 --bind 127.0.0.1`, la adresa
`http://127.0.0.1:8097/?autoMix=1`. Pentru regenerare, folosește Python din
mediul `wing-sim-to-real` și rulează `auto-mix/build-bank.py /cale/către/wing-sim-to-real`
cu FFmpeg disponibil.

### Regie locală cu Muse Glimmer 1.5

Butonul **Conectează Muse** din Auto Mix deschide aprobarea locală. Pe Mac trebuie
să ruleze serverul Muse la `http://127.0.0.1:8000/v1` cu modelul
`glimmer_1_5`, plus conectorul:

```bash
node auto-mix/muse-relay.mjs
```

În Chrome, permite accesul la aplicațiile locale dacă browserul îl cere.
După conectare poți scrie o indicație, inclusiv **Fă ce vrei**, sau porni
**Inițiativă Muse**. Inițiativa verifică scena la 20 s, așteaptă decizia în curs
și ignoră propunerile pentru un solist care a ieșit. Doar comanda și rezumatul de niveluri
ajung la Muse pe Mac. Audio-ul rămâne în simulator.

**Analiză aprofundată** folosește nivelul de raționament `high` al aceluiași
model 30B pentru o comandă manuală. Poate dura mai mult, în timp ce mixajul
audio și protecția continuă. Într-o probă locală, o decizie obișnuită a venit în
aproximativ 42 s.

Muse poate alege grupul în prim-plan și redistribui proeminența prin atenuări de
maximum 3 dB. Poate cere până la 3 dB de atenuare pe un monitor, păstrată pentru
restul sesiunii. Pentru model sunt inaccesibile mute-ul Main, creșterea peste
nivelul calculat de mixer, rutarea și dezactivarea Reflex. Operatorul și Reflex
au prioritate. Un răspuns întârziat, invalid sau lipsă lasă mixajul activ cu
ultima decizie acceptată. Clientul și conectorul validează aceeași schemă.

## Ce face (v17.47 — LAB: simulare de microfonie; planul AI-ului de mixat)

- **LAB** (butonul nou din stânga, nu e o pagină din WING Edit) → **MICROFONIE**: microfoanele bifate „aud” PA-ul (un MAIN sau MTX) și un monitor de scenă (un bus), fiecare cu distanță (întârzierea prin aer), cuplaj și amplificarea dintre mixer și difuzor, plus rezonanțele camerei (BISERICĂ MARE / SALĂ MICĂ / NEUTRĂ).
- Bucla e cea din sală: canal → mix → difuzor → același microfon. Când trece de 0 dB la o frecvență, aceea țiuie, iar LAB arată „MICROFONIE · 4.2 kHz” pe canalul respectiv.
- O oprești ca pe scenă: EQ pe canal sau pe monitor, faderul ori sendul mai jos, sau cuplaj mai mic. Nivelul e plafonat, PANIC oprește tot, iar simularea nu intră în scenă și nu pornește singură.
- **AI-MIX.md**: structura asistentului de mixat (comenzi vocale, solist, echilibrul vocilor), cu limite, moduri ARATĂ / FACE, situații de test și rolurile provizorii din scena Multumirii. Codul vine după.

## Ce face (v17.46 — reparații după o recitire a modulelor noi)

- USB PLAYER: NEXT apăsat de două ori repede, dublu-clic pe altă piesă sau CLEAR cât se citește un fișier nu mai
  amestecă piesele (cânta piesa veche sub numele celei noi). PLAY apăsat cât se citește pornește piesa când e gata.
  O piesă pusă în buclă (REPEAT) trece la următoarea după ce adaugi altele. Un WAV cu eticheta INFO stricată nu
  mai blochează pagina.
- WORKING FOLDER: dublu-clic pe „..” urcă un singur nivel. Lista e mereu a dosarului deschis. DELETE și RENAME
  lucrează în dosarul fișierului. RENAME nu mai suprascrie un fișier care diferă doar prin litere mari / mici.
  audio file preview deosebește două fișiere cu același nume din dosare diferite.
- X-Touch: dacă MASTER și EXTENDER fac schimb de porturi, amândouă rămân legate.
- Pornirea sunetului se reface după o eroare. Metrele WING-LIVE TRACKS ale cardului 2 țin cont de decalaj.
- WING-LIVE deschis din mers: metrele unui card fără nicio pistă pe canale pornesc imediat, nu după câteva secunde.

## Ce face (v17.45 — etichetele WING Edit)

- Pe pagina FILTER, RTA TAP arată **PRE FLT / POST FLT**, iar SOF FADERS din SETUP arată **LEFT/CNTR / ALL**, ca în
  WING Edit. În `.snap` rămân valorile WING (PRE / POST, L/C / ALL).

## Ce face (v17.44 — X-Touch legat, DAW CONTROL și SC CONFIG ca în WING Edit)

- X-Touch: un Extender pus imediat după MASTER, pe același strat (16 fâșii la rând), se mută odată cu el la
  BANK / CHANNEL. Un OFFSET scris de mână mută doar fâșia aleasă.
- SETUP → GENERAL → DAW CONTROL: CONFIG și LAST LOADED PRESET au etichetele din WING Edit
  (CUSTOM CONTROLS ONLY, SINGLE MCU, MCU + EXTENDER, MCU + 2x EXTENDER; la HUI: SINGLE HUI …; CUBASE,
  LOGIC X, PRO TOOLS …). În `.snap` se scriu tot valorile WING (MSTR, MSTR1EXT, logicx …).
- SC CONFIG arată „0 OUT / 32 IN” … „32 OUT / 0 IN”, ca WING Edit. Reparat: primul număr înseamnă ieșirile
  StageConnect, iar ROUTING-ul îl citea invers (la „24/8” arăta 24 de intrări, acum 8 intrări și 24 de ieșiri).

## Ce face (v17.43 — USB PLAYER cu PLAYLIST, ca pe WING)

- SETUP → USB / 2TRK → USB PLAYER: **LOAD** adaugă unul sau mai multe fișiere în **PLAYLIST**; **◀◀ PREV** /
  **NEXT ▶▶** trec între piese (PREV după 3 s o ia de la începutul piesei), iar la sfârșitul unei piese urmează
  următoarea. Cu **REPEAT**, după ultima vine prima; o singură piesă cu REPEAT se reia. **CLEAR** golește lista.
- Clic pe un rând alege piesa, dublu-clic o cântă. Fiecare piesă arată titlul și artistul (dacă fișierul le
  are: WAV INFO, MP3 ID3, FLAC), iar dedesubt apar ARTIST, ALBUM și formatul (WAV / MP3 / FLAC · kHz · CH · BIT).
- Butoanele ◀◀ PREV / ▶▶ NEXT din CUSTOM CONTROLS și LOAD TO USB PLAYER din WORKING FOLDER folosesc același PLAYLIST.

## Ce face (v17.42 — X-TOUCH MACKIE CONTROL, ca în WING Edit)

- SETUP → GENERAL → **X-TOUCH MACKIE CONTROL (Edit)**: un Behringer X-Touch (MASTER) și un X-Touch Extender
  în modul MC, pe USB, controlează simulatorul ca pe WING Edit (Chrome / Edge, prin Web MIDI; browserul cere
  voie la MIDI). **MIDI REMOTE INTERFACE(S)** alege porturile, **CONTROLLED FADER LAYER** alege stratul și
  **OFFSET** prima fâșie (Extenderul pornește implicit de la 9).
- Faderele motorizate urmăresc mixul (nu și cel pe care îl ții cu degetul), iar faderul MASTER e MAIN 1.
  Mai merg: MUTE / SOLO / SELECT cu LED-uri, V-POT = PAN (apăsat: centru, inelul arată pan-ul), ecranele
  (numele și culoarea fâșiei, dedesubt valoarea faderului cu **SHOW X-TOUCH FADER VALUE** sau numele scurt
  fără), metrele, BANK ◂ ▸ (8 fâșii) / CHANNEL ◂ ▸ (1), ◀◀ ▶▶ ■ ▶ și roata JOG pe recorderul cardului,
  iar ceasul arată poziția.
- Un X-Touch scos din priză apare **deactivated!**; când îl bagi înapoi se leagă singur.

## Ce face (v17.41 — WING-LIVE: metrele pistelor)

- În WING-LIVE, sub SD CARD 1/2, **TRACKS** arată metrele tuturor pistelor de pe card, ca în WING Edit:
  `[1]` pistele 1–32, `[2]` pistele 33–64, în grupe de câte 8. Se văd și pistele care nu sunt pe niciun
  canal (cu WING-LIVE deschis se citesc toate). Vârful rămâne 1,5 s, iar o pistă care atinge 0 dBFS aprinde
  roșu sus 2 s. Mouse-ul pe o bară spune pista și canalul ei (de ex. „SD CARD 1 · pista 1 → CH1 Cor 1”).
- Reparat: ▶ apăsat imediat după ce alegeai cardul putea da „wing-player is not defined”
  (pornirea sunetului nu aștepta încărcarea worklet-ului).

## Ce face (v17.40 — SCENES și SHOW în WORKING FOLDER)

- Cu un WORKING FOLDER deschis, ⇩ .snap / ⇩ .snip din SCENES și **SAVE SHOW** scriu direct în dosar
  (SAVE SHOW: „SHOW EXISTS / OVERWRITE EXISTING SHOW?” dacă există).
- Niciun `.snap` din dosar nu se suprascrie: dacă numele e luat (de ex. scena „Multumirii” lângă
  `Multumirii.snap`-ul tău, sau două EXPORT-uri în același minut), fișierul nou se cheamă `Multumirii-2.snap`.

## Ce face (v17.39 — LIBRARY → WORKING FOLDER, ca în WING Edit)

- LIBRARY are acum, sus, **WORKING FOLDER**: **SELECT WORKING FOLDER** alege un dosar de pe calculator (Chrome
  sau Edge), iar lista arată dosarele și fișierele WING din el: `.snap`, `.show(.json)`, `.snip`, `.rout`,
  `.chn` / `.aux` / `.bus` / `.main` / `.mtx`, `.fx`, `.layer`, `.wav`. **LOAD** (sau dublu-clic) le duce unde
  trebuie: scena devine scena simulatorului, show-ul se deschide, snippet-urile și `.rout` intră în SCENES,
  preset-urile în listele lor, `.layer` în fader layer-ul ales, `.wav` în USB PLAYER.
- **SAVE FILE** (preset-uri de canal și FX), **Save fader layer** și **EXPORT .snap** scriu direct în dosarul
  deschis; dacă fișierul există: PRESET EXISTS → OVERWRITE EXISTING PRESET?. EXPORT .snap face tot un fișier
  NOU (cu data în nume), deci `.snap`-ul original rămâne neatins.
- **CREATE FOLDER**, **RENAME**, **DELETE** (dosarul cu tot ce e în el: „ALL FILES AND FOLDERS INSIDE WILL BE
  DELETED!”; se șterg de pe disc, nu ajung în coș) și **RESCAN**, ca în WING Edit.
- Un `.wav` selectat are **audio file preview** pe difuzoarele calculatorului (▶ PLAY, gain) și LOAD TO USB PLAYER.
- Dosarul ales se ține minte; după o reîncărcare a paginii, browserul cere din nou voie (RECONNECT). În alte
  browsere, SAVE FILE descarcă fișierul și LOAD FILE îl alege, ca până acum.

## Ce face (v17.38 — sesiunile de card la 44,1 kHz)

- O sesiune WING-LIVE înregistrată cu consola pe 44,1 kHz cântă acum la viteza ei: simulatorul (48 kHz) o
  resamplează (interpolare liniară), iar timpul, markerii și LOOP / A→B rămân în cadrele cardului. Înainte
  cânta cu ~9 % prea repede, mai sus cu un semiton și jumătate.
- Două carduri cu rate diferite: al doilea e refuzat cu **SAMPLE RATE MISMATCH**, ca în WING Edit (pe WING-LIVE
  amândouă cardurile înregistrează la rata consolei).

## Ce face (v17.37 — panoul MONITOR și talkback-ul ca în WING Edit)

- MONITOR / LR: FLIP se cheamă **LR SWAP**, ca în WING Edit. Sub nivel e butonul **PHONES SETTINGS** /
  **SPEAKERS SETTINGS** (după monitorul ascultat): deschide SETUP → MONITOR la MONITOR A / MONITOR B.
- SETUP → TALKBACK → ASSIGN: la „DO YOU WANT TO SET CH40 CUSTOMIZATION?” → YES, canalul ia ce pune WING-ul
  (ca în scenele Multumirii și Noiembrie): numele TALKBACK, iconița 604, culoarea 9, LIGHT stins, LINK oprit.

## Ce face (v17.36 — sursele în modul M/S, ca pe WING)

- ROUTING → INPUTS → MODE are acum **M / ST / M/S** (MONO, STEREO, M/S), ca `/io/in/<grup>/<n>/mode` de pe WING.
  Pe M/S perechea sursei e MID (n) + SIDE (n+1); canalul o primește stereo, decodată: L = MID + SIDE,
  R = MID − SIDE. E pentru un microfon M/S (de ex. pe ambianță sau pe cor) înregistrat pe două piste ale cardului.
- Modul M/S vine din scenă, se vede pe pagina CHANNELS (M/S) și în INPUT-ul canalului, iese la fel în `.snap`.
  INITIALIZE SOURCE îl desface înapoi în două surse mono.

## Ce face (v17.35 — fișierele din LIBRARY ca în WING Edit: .chn, .fx, .rout)

- LIBRARY → preset-uri de canal: **SAVE FILE** scrie fâșia aleasă într-un fișier de preset WING: CH → `.chn`,
  AUX → `.aux`, BUS → `.bus`, MAIN → `.main`, MTX → `.mtx` (`chpreset.11`: `source_channel`, `ch_data` = nodul
  fâșiei ca în `.snap`, `preins_data` / `postins_data` = FX-urile din cele două inserturi). **LOAD FILE** aduce
  un astfel de fișier în listă; LOAD îl pune pe fâșie cu SCOPE-ul ales și cu ferestrele de inserturi
  (INSERT FXk WILL BE UPDATED, FX ENGINE IN USE …). Un canal cu LINK rămâne legat de sursa lui.
- LIBRARY → preset-uri de FX: **SAVE FILE (.fx)** și **LOAD FILE** (`fxpreset.11`: `source_fx_engine`, `fx_data`).
  Fiecare preset din listă are și butonul ⇩ `.chn` / ⇩ `.fx`.
- SCENES → **IMPORT FILE**: o scenă `.snap`, un snippet `.snip` (și cel de pe WING, cu `ae_data` parțial) sau un
  preset vechi de ROUTING `.rout` intră în listă. `.rout` se încarcă doar pe rutare (I/O și sursele
  canalelor), ca pe WING: „Old ROUTING Presets can be loaded as Snapshots”.
- Structura fișierelor urmează numele de chei din WING Edit; încă n-a fost încercată cu un preset salvat pe
  consolă. Încearcă întâi un preset de pe WING aici, apoi bazează-te pe el.
- Butoanele din Dynamic EQ (DEQ, DEQ2 și Triple DEQ din FX) au forma din WING Edit: disc negru, ramă gri cu limbă.

## Ce face (v17.34 — nivelurile din FX pe legea fader-ului WING)

- Parametrii de nivel din FX (ECHO L / R LVL, REFL LVL, ER LVL, REV LVL, LEVEL 1 / 2 …) merg acum pe legea fader-ului
  WING, ca în WING Edit: jumătatea de sus a cursei e −10…+10 dB, sfertul de sub ea −30…−10, apoi −60…−30 și −∞ jos.
  0 dB stă la trei sferturi din cursă; rotița face pași mărunți sus (0,5 dB) și mai mari jos.

## Ce face (v17.33 — poarta și compresorul de canal cu fața din WING Edit, lotul 2)

- **BDX 160 COMP, BDX 560 EASY, BDX902 DEESSER, ETERNAL BLISS, DRAW MORE 241 (compresor și poartă), DYNAMIC EQ,
  DUAL DYNAMIC EQ, FAIR KID, LMT COMPRESSOR, LTA100 LEVELER, NO-STRESSOR, ONE KNOB COMP, PIA2250 RACK, RED3 COMPRESSOR,
  AUTO RIDER și WAVE DESIGNER** au acum fața desenată după imaginea lor din WING Edit, ca lotul 1.
  - BDX 160: THRESHOLD 0.01–5 cu BELOW / ABOVE, COMPRESSION, OUTPUT GAIN, VU-ul portocaliu DECIBELS și POWER.
  - BDX 560: șirul de LED-uri 40 … 0 … +20 (stânga = cât reduce, dreapta = cât e peste prag), BYPASS, EASY,
    RATIO cu toate cele 15 trepte (1:1 … ∞:1 … −1:1) pe locul lor de pe scală.
  - BDX902: LED-urile GAIN REDUCTION, IN, SOLO (același buton cu KEY SOLO din antet), HF ONLY, FREQUENCY, RANGE cu NORM.
  - ETERNAL BLISS: panoul albastru, LED-urile GR 1.5–19.5 și GRL, Auto Fast, Anti Log, Gr Limit On; RATIO sare
    peste pozițiile 5 / 10 / −0.3 din WING Edit, pe care WING nu le are.
  - DRAW MORE 241: COMPRESSOR + PEAK cu LED-urile lor, AUTO, BYPASS; poarta EXP/GATE cu SLOW și BYPASS.
  - DYNAMIC EQ / DUAL DYNAMIC EQ: Attack, Release, Above / Below, Gain, Freq, Q, Threshold, Filter Types, Ratio și ecranul
    cu curba (gri = cât poate, portocaliu = cât lucrează acum). La DUAL, BAND 1 / 2 de pe față e același cu DEQ PAGE de jos.
  - FAIR KID: VU-ul DECIBELS, OUT GAIN, INPUT GAIN, THRESHOLD, TIME CONSTANT 1–6, DC BIAS.
  - LTA100: ATTACK / RELEASE FAST / MEDIUM / SLOW, discurile GAIN și GAIN REDUCTION, VU-ul ieșirii, ACTIVE, DRY / WET.
  - NO-STRESSOR: 16 LED-uri GAIN REDUCTION, INPUT / ATTACK / RELEASE / OUTPUT, RATIO cu LED-uri (clic pe LED sau pe RATIO
    ca să treci la următorul), BYPASS.
  - ONE KNOB și PIA2250 sunt module de 500 într-un rack, ca în WING Edit; PIA2250 are TRESH, RATIO, ATTACK FAST / MED / SLOW,
    RELEASE, KNEE, TYPE și LED-urile 12 / 6 / 3 / 2 / 1.
  - RED3: RATIO, THRESHOLD, MAKE UP GAIN, ATTACK, RELEASE, AUTO, IN și VU-ul rotund GAIN REDUCTION.
  - AUTO RIDER: cele șase butoane, ON, scala −15…+15 cu reperul roșu care arată cât ridică / coboară, barele IN / OUT
    cu THRESHOLD și TARGET pe ele.
  - WAVE DESIGNER: ATTACK (cu OVL / SIG), SUSTAIN, ON, OUTPUT GAIN.

## Ce face (v17.32 — poarta și compresorul de canal cu fața din WING Edit, lotul 1)

- **LA LEVELER, 76 LIMITER AMP, PSE/LA COMBO, SOURCE EXTRACTOR, SOUL 9000, SOUL 9000 GATE, SOUL BUS COMP,
  SOUL WARMTH PRE, EVEN COMP/LIM, EVEN 88 GATE și EVEN 88 COMP** au acum fața desenată după imaginea lor din WING Edit:
  același panou, aceleași scale (puncte, raze, spițe, cifrele de pe cerc), aceleași etichete și aceleași locuri.
  - LA 2A: panoul gri cu liniile roșii, LIMIT / COMPRESS, GAIN și PEAK REDUCTION cu scala 0–100, VU-ul auriu
    DECIBELS (acul stă la 0 și coboară când compresorul trage), ON / POWER.
  - 76: INPUT și OUTPUT −48…0, ATTACK și RELEASE 1–7, RATIO 20 / 12 / 8 / 4 / ALL, VU-ul auriu dB.
  - SOUL 9000 și SOUL 9000 GATE: panoul gri închis, LED-urile 20 / 14 / 10 / 6 / 3, butoanele ON, FAST, PEAK, EXP
    cu LED-ul lor (liniuța albă din WING Edit e LED-ul butonului).
  - SOUL G: VU-ul negru „dB COMPRESSION” 0–20, ATTACK / RELEASE / RATIO în trepte, THRESHOLD, MAKEUP și IN.
  - EVEN COMP/LIM: COMPRESS și LIMIT cu evantaiele RECOVERY, GAIN, RATIO, roțile THRESHOLD, in, fast / slow și VU-ul.
  - EVEN 88 GATE / COMP: roțile cu spițe, LED-urile, ON, FAST, −40 / −20, KNEE; RANGE urmează scala neliniară
    din WING Edit (10 la stânga, 50 la dreapta).
- Butoanele rotative se rotesc pe unghiul scalei aparatului (de exemplu ATTACK la SOUL G are 6 trepte pe arcul de sus).
- ON / POWER / IN de pe fața aparatului pornește sau oprește modulul la fel ca butonul ON din antet.
- Aceleași fețe apar și în strip-urile *EVEN*, *SOUL*, *VINTAGE* și *BUS*.
- Urmează lotul 2: B160, B560, DS902, BLISS, D241, DEQ, DEQ2, F670, LMT, L100, NSTR, ONEC, 2250, RED3, RIDE, WAVE.

## Ce face (v17.31 — VSS3 REVERB cu fața TC ICON REMOTE SYSTEM)

- **VSS3 REVERB** are fața din WING Edit: tc electronic | TC ICON REMOTE SYSTEM, cu șase fadere, roata cu presetele
  și butonul Load.
  - Ordinea faderelor e dedusă din imaginea WING Edit, după pozițiile la valorile de pornire: DIFFUSE, REV PDLY,
    DECAY, HI CUT, ER LVL, REV LVL. Când ții mouse-ul pe un fader, vezi numele și valoarea lui.
  - Roata arată presetul ales (portocaliu) și vecinii lui. Rotița mouse-ului trece la presetul următor sau la cel
    dinainte; un clic pe un nume îl alege. Presetul și Load se scriu în scenă; pe WING, Load încarcă presetul.
  - Săgeata din dreapta sus (VIEW) deschide pagina cu toate comenzile: EARLY REFLECTIONS (ER TYPE / SIZE / POS,
    PDLY, BAL, LCUT, COL, LVL), REVERB (REV TYPE, WID, PDLY, DECAY, DIFFUSE, BAL, LVL), DECAY (LO / LOMID / HIMID / HI,
    cele trei X/O, HI SOFT) și FILTER / MOD (LO SHV, LO DAMP, HI CUT, MOD TYPE / RATE / WID). Încă un clic te
    întoarce la fadere.

## Ce face (v17.30 — strip-urile de canal cu fața fiecărui modul)

- **EVEN CHANNEL, SOUL CHANNEL, VINTAGE CHANNEL, BUS CHANNEL și MASTERING** (*EVEN*, *SOUL*, *VINTAGE*, *BUS*,
  *MASTER*) nu mai sunt panouri colorate. Sus sunt taburile modulelor, de exemplu GATE / EQ / COMP sau TAPE / EQ /
  ENHANCER / LIMITER. Clic pe un tab arată modulul cu fața aparatului lui:
  - poarta și compresorul ca pe canal (EVEN 88, SOUL 9000, 76, LA, WARMTH, SOUL BUS COMP);
  - EQ-ul, TAPE, ENHANCER și LIMITER ca FX-urile lor (EVEN 88, SOUL Analog, PULSAR, EVEN 84, mach EQ4).
- LED-ul din tab pornește sau oprește modulul (`g_on`, `eq_on`, `d_on`…). Modulul oprit apare mai stins.
- Fiecare comandă scrie în cheia strip-ului (de exemplu ÷3 → `lmf3`, LOW BUMP → `t_low`). Comenzile pe care strip-ul
  nu le are (de exemplu MIX la mach EQ4 din MASTERING) rămân stinse.
- Tabul ales rămâne același când revii la FX.

## Ce face (v17.29 — amplificatoarele, PIA, PSYCHO BASS, SUB MONSTER, VELVET IMAGER, TAPE, MOOD, ROTARY, EQ-urile)

- Încă 17 FX-uri au fața din WING Edit:
  - **Amplificatoarele**: ANGEL, JAZZ CLEAN, DELUXE AMPLIFIER și MUSICHALL UK ROCK. Au butoanele lor, comutatoarele
    ON / OFF cu LED (Cabinet, MID Boost, Bright, Bottom) și grila.
  - **PIA 560 GRAPHIC EQ**: cele 10 fadere (trage, rotița, săgeți; dublu clic = 0), GAIN, MIX și IN.
  - **PSYCHO BASS**: cele două VU-uri albastre, INTENSITY, BASS GAIN, X/O FREQUENCY și SOLO.
  - **SUB MONSTER**: cele 5 fadere Band 1–5, cu frecvența fiecăreia (se schimbă cu Tune), plus Tune și Mix.
  - **VELVET IMAGER**: INPUT / OUTPUT pe LED-uri, MS-WIDTH, STEREOIZE, LF VECTOR SCOPE, GAIN, MODE, DEEP și CORRELATION.
  - **TAPE MACHINE**: bobinele, care se învârt cu semnalul, OUT GAIN, LOW BUMP, HIGH SHELV, VU, DRIVE și SPEED.
  - **MOOD**: ENVELOPE, FILTER (clic pe HP / BP / LP / NOTCH, SLOPE pe comutator), DRIVE, MIX și LFO (clic pe forma de
    undă).
  - **ROTARY**: SPEED CONTROL cu maneta FAST / SLOW / STOP (clic pe etichetă sau pe fantă), ACCELERATION, BALANCE,
    DISTANCE și MIX.
  - **BODYREZ** (pedala) și **EXTERNAL EFFECT** (SEND, FX MODE, RETURN cu EXT GRP / EXT IN, LATENCY, TRIM).
  - **FORTISSIMO 110**, **PULSAR EQ P1a/M5**, **mach EQ4** și **SOUL Analog**. Au LED-urile PEQ / SHEQ / x3 / ÷3 / AUTO,
    iar valorile fixe (LF 33 … 460, MID FREQ, AIR FREQ) se aleg cu clic pe cifra lor.

## Ce face (v17.28 — VINTAGE ROOM, SPRING, pedalele, ULTRATAP, TAPE-ECHO, OIL CAN, BBD, PHASER, TREMOLO)

- Încă 11 FX-uri au fața din WING Edit:
  - **VINTAGE ROOM**: cele 12 afișaje roșii. Clic pe unul îl alege pentru butonul mare; trăgând sau cu rotița pe
    afișaj schimbi direct. Mai are ADD, FREEZE și INPUTS / OUTPUTS.
  - **SPRING REVERB**: fereastra cu arcurile, care se aprind cu ieșirea, plus DECAY, DENSITY, BASS, TREBLE.
  - **SHIMMER, CHORUS, FLANGER**: pedalele pe lemn, cu cabluri. Shimmer are SHIMMER / SHINE; WING REVERB are
    PRE DELAY pe afișaj (trage sau rotița), DECAY, SIZE și DAMPING. MODULATOR are SPEED, WAVE, SPREAD și PHASE;
    CHORUS are DELAY / DEPTH L și R și MIX. Pedala FEEDBACK și STEREO Flanger au toate butoanele lor. Pedala
    TWIN FILTER / FILTER WING are LO CUT și HI CUT.
  - **ULTRATAP**: STEREO, FILTER, DELAY (TIME pe afișaj, FACTOR, PRE DELAY) și TRIM / BALANCE cu repetițiile
    desenate. Clic pe 3/4, 4/3 … la FACTOR, pe JUMP / FOCUS / MOVE / SPREAD sau pe numărul de REPEATS.
  - **WING TAPE-ECHO** (VU-urile, bobinele), **OIL CAN** și **BBD DELAY** (cu cablurile IN / OUT).
  - **MULTI PHASER** (STAGES pe glisor) și **TREMOLO** (acul L / R): plus modulele LFO și ENVELOPE, cu graficul
    ATTACK / HOLD / RELEASE.

## Ce face (v17.27 — DYNAMIC EQ, ENHANCER, GATED / REVERSE, DUAL FX, PITCH, DIMENSION, DOUBLE VOCAL, EVEN 84 / 88)

- Încă zece FX-uri au fața așezată ca în WING Edit:
  - **TRIPLE DYNAMIC EQ**: DEQ 1 / 2 / 3 aleg banda. Fiecare are Attack, Release, comutatorul Above / Below, Gain,
    Freq, Q, Threshold, Filter Types (LP 6dB, Flat, HP 6dB, LP 12dB, BP, HP 12dB) și Ratio. Graficul e în dreapta.
  - **ULTRA ENHANCER**: BASS / MID / HIGH, STEREO și MONO cu VU-ul lor, SOLO cu LED și GAIN.
  - **GATED / REVERSE REVERB**: LED-urile de intrare, numele pe LCD-ul verde și cifrele roșii. Cifrele arată
    DECAY / RISE, apoi ultimul buton mișcat. Mai are LO CUT, HIGH SHELV FREQ / GAIN și rândul de jos.
  - **DUAL FX** (DEL/REV): afișajul DELAY (Time, Feedback, Level; HiCut) și REVERB (Input Delay / Direct, Decay;
    Size, PreDel, Damp, LoCut). Pe afișaj valoarea se schimbă trăgând sau cu rotița.
  - **STEREO PITCH**: SEMI, CENTS și MS pe afișaj (se schimbă și de acolo), Mix, HiCut / LoCut.
  - **DUAL PITCH**: părțile A și B (DELAY, PAN, SEMITONES, CENTS, LEVEL), HI / LO CUT și LED-urile de ieșire.
  - **DIMENSION CHORUS**: MODE (STEREO), OUTPUT dB, MIX (DRY), OFF / 1 / 2 / 3 / 4. OFF le stinge pe toate.
  - **DOUBLE VOCAL**: MODE (Tight / Loose / Group / Detune / Thick; clic pe nume sau trage), MIX și SPREAD cu arcul lor.
  - **EVEN 84**: inelul de frecvență în jurul butonului de câștig la LOW / MID / HIGH (trage sau clic pe valoare),
    HI-Q, GAIN și MIX. **EVEN 88-FORMANT**: LOW, LOW MID, HIGH MID și HIGH cu scalele lor, HI-Q, LF / HF TYPE și MIX.

## Ce face (v17.26 — reverb-urile WING, plăcile, PRECISION LIMITER, DUAL DE-ESSER, culorile strip-urilor)

- Și restul FX-urilor au acum fața așezată ca în WING Edit:
  - **HALL / ROOM / CHAMBER / PLATE / CONCERT / AMBIENCE**: afișajul cu cifre luminoase (numele și valoarea fiecărui
    fader), cele 6 fadere, ecranul roșu cu forma reverb-ului (pre delay, atacul, coada până la −60 dB) și butoanele
    LAYER 1 / 2 / 3. Fiecare strat are alți parametri (de ex. LO CUT, HI CUT … pe LAYER 2). Butonul unui strat gol e stins.
  - **BLUE PLATE**: cele două afișaje cu cifre. Cel din stânga arată ultimul buton mișcat. Cel din dreapta arată
    DAMPING sau ce alegi cu Diff / LoCut / HiCut / Mod / Spd, iar valoarea se schimbă trăgând sau cu rotița pe afișaj.
    Butoanele sunt Predelay, Size, Decay, Damping, BassMult, Xover.
  - **VINTAGE PLATE**: FILTER, DECAY și PRE DELAY pe fadere, cu scala lor și +/- (câte un pas), lampa roșie, COLOUR
    (DARK … BRIGHT) și VU-ul. Înainte, BLUE PLATE și VINTAGE PLATE aveau fețele inversate; acum sunt ca în WING Edit.
  - **PRECISION LIMITER**: IN / OUT GAIN, AUTO GAIN cu LED-ul lui, REDUCTION pe 20 de LED-uri albastre, SQUEEZE,
    KNEE (Hard … Soft), ATTACK, RELEASE.
  - **DUAL DE-ESSER**: LOW / HIGH mari, FEMALE / MALE, M/S MODE, LOW / HIGH (SIDE), cu LED-urile verzi care se aprind
    când lucrează.
  - **Strip-urile de canal** (*MASTER*, *EVEN*, *SOUL* …): panourile au culorile din WING Edit (TAPE roșu, EQ verde,
    ENHANCER galben, LIMITER albastru deschis …).

## Ce face (v17.25 — FX-urile din scene, așezate exact ca în WING Edit)

- FX-urile din scenele noastre au acum fața cu aceeași așezare ca în WING Edit (fiecare comandă în locul ei):
  - **VINTAGE REVERB**: patru manete cu LED-uri. Roșiile arată DECAY, LO / HI MULTI și MODULATE, verzile PREDELAY
    și LO / HI CUT. Clic pe un LED îl alege, iar rotița îl mută. Mai are OUTPUT FRONT / BACK și TRANSFORMER OFF / ON.
  - **WING DELAY**: TIME și FEEDBACK mari, STEREO / CROSS / MONO cu schema lor (Stereo / Cross / Mono Feed Mode),
    VU-ul de ieșire, HIGH / LOW CUT, FACTOR, PATTERN, OFFSET, FB LOCUT / HICUT.
  - **C5-COMBINATOR**: ecranul cu cele 5 benzi colorate, la nivelul lor și cu reducerea de acum. Clic pe o bandă
    (sau pe 1–5) o alege (BAND SELECT), iar panoul ei (Thresh, Gain, Bypass, Width) ia culoarea benzii. Release se
    stinge când e pe Auto.
  - **SPEAKER MANAGER**: tab-urile FILTER / DYN EQ / LIMITER și graficul. Filter Type are în listă numele întregi
    (BUTTERWORTH 6 dB/Oct … LINKWITZ-RILEY 48 dB/Oct).
  - **PITCH FIX**: SPEED, AMOUNT, A4 PITCH cu inelul albastru și clapele C … B pentru notele permise.
  - **GEQ**: cele 31 de fadere pe panou și TRUE CURVE (GEQ TYPE STD / TRU).
  - **WING AMP**: OUT GAIN, DRIVE, PRE AMP, BUZZ, PUNCH, CRUNCH, comutatorul CABINET SIMULATION și pedala Colour
    (HI / LO EQ).
  - **SUBOCTAVER**: OCTAVE 1 / 2 și RANGE.
  - **EXCITER**: TUNE, PEAK, ZERO FILL, TIMBRE, HARMONICS, SOLO și MIX.
- Totul e legat de parametrii din scenă: ce miști pe față se vede în rândurile de jos, în .snap la EXPORT și invers.

## Ce face (v17.24 — fețele aparatelor FX, ca în WING Edit)

- Toate cele 64 de modele din rack-ul FX (FX1–FX16) au fața aparatului, ca în WING Edit: reverb-urile WING crem, cu afișaj
  și fadere (HALL, ROOM, CHAMBER, PLATE, CONCERT, AMBIENCE), VINTAGE REVERB / ROOM cu cifre roșii, PLATE / DUAL FX / STEREO
  PITCH albastre cu afișaj, pedalele (CHORUS, FLANGER, SHIMMER, BBD, SUB OCTAVER, BODYREZ), amplificatoarele (ANGEL, UK ROCK,
  JAZZ CLEAN, DELUXE, RACK AMP), EQ-urile (PIA 560 cu fadere, SOUL, EVEN 88 / 84, FORTISSIMO, PULSAR, MACH EQ4),
  C5-COMBINATOR, DEQ și SPEAKER MANAGER cu graficul în față, PRECISION LIMITER și TAPE MACHINE cu VU, strip-urile de canal
  (*EVEN*, *SOUL*, *VINTAGE*, *BUS*, *MASTER*) cu câte un panou pe modul.
- Fiecare buton, fader sau listă e legat de parametrul lui din scenă. Ce miști pe față se vede și în rândurile de jos
  (și invers), în afișaje și la EXPORT. Fețele sunt desenate în CSS/SVG, nu sunt imaginile Behringer.
- La fel pe pagina INSERT a canalului și în fereastra POP OUT. Lângă față: contoarele IN / OUT ale FX-ului.

## Ce face (v17.23 — INIT CONSOLE cu SCOPE, ca în WING Edit)

- **SETUP → INIT CONSOLE**: alegi fâșiile (CH 1–40, AUX, BUS, MAIN, MTX), DCA-urile, mute group-urile și FX-urile, plus
  CONTENTS (aceleași casete ca la LIBRARY), apoi **ARE YOU SURE?** → INIT.
- Fâșiile trec pe valorile de pornire ca la INIT CHANNEL; DCA-urile ca în scenele neatinse (fără nume, culoarea 1, fader −oo,
  LED stins, fără mute); mute group-urile devin MGRP.n fără mute; FX-urile devin NONE.
- Ce e SAFE (SHOW → SAFES) rămâne cum e. Routing-ul și SETUP-ul nu se ating, iar fișierul .snap original nu se schimbă
  (doar EXPORT scrie unul nou).

## Ce face (v17.22 — SCOPE ca în WING Edit la CHANNEL COPY/INIT și LIBRARY)

- **CHANNEL COPY/INIT** și presetările de canal din **LIBRARY** au aceleași casete de SCOPE ca WING Edit (și ca SCOPE-ul scenelor):
  CUST · TAGS · CONN · IN · FILTER · DELAY · GATE · DYN · PRE · POST · EQ · PAN · MAIN · SEND · FDR · MUTE · CONFIG.
- Noi față de înainte: **TAGS** (tag-uri, DCA, mute groups), **PAN** (și WIDTH), **FDR**, **MUTE**, iconița și LED-ul la CUST;
  PRE și POST se aleg separat (INSERT 1 / INSERT 2), MAIN separat de SEND, DELAY separat de IN.
- **FEED** la busuri / matrice / mainuri: un preset de bus duce și ce trimit canalele în bus („Bus Presets contain Channel feeds”).
- INIT CHANNEL cu FDR / PAN / TAGS / CUST aprinse pune fâșia ca pe una neatinsă din scenă: fader −oo, pan 0, WIDTH 100, fără nume, tag-uri, DCA.

## Ce face (v17.21 — pașii reali ai WING, verificați pe scene)

- Valorile implicite cu scară logaritmică (timpi, frecvențe, Q), la schimbarea modelului și la dublu-clic, se pun pe **grila WING**,
  cum face consola: COMP RELEASE 150 → 152.6 ms, GATE RELEASE 200 → 199.4 ms, C5-CMB RELEASE 500 → 494 ms,
  ST-DL LO CUT 100 → 100.8 Hz, Q 1 → 0.998 (exact valorile din scenele reale).
- **Q** (EQ, sidechain, FX): 0.442…10 în 181 de pași; toate cele 108 valori Q din scenele de test stau pe grila asta.
- EQ banda **HIGH**: 20 Hz…20 kHz în 961 de pași, ca celelalte benzi (era 50 Hz…20 kHz).
- DS902 RANGE în pași de 0,5 dB, EXCITER TUNE în 101 pași (din valorile reale).
- EQ-ul busului de monitor (MONITOR → EQ) merge pe aceiași pași: LS 20…2000 Hz, benzile și HS 20 Hz…20 kHz, Q 0.442…10;
  dublu-clic pe orice buton pune implicitul pe grilă.
- Efectele cu pagină proprie (V-REV, ST-DL, EXCITER, *MASTER*, *EVEN* …) iau pașii WING din protocol: ST-DL TIME în pași de 1 ms,
  FEED / LO / HI CUT în 51 de pași, V-REV DECAY în 83 de pași — valorile exportate sunt cele pe care le-ar ține consola.

## Ce face (v17.20 — USB RECORDER: REC PATH, REC TIME)

- SETUP → USB RECORDER are **REC PATH** (rec/path: folderul de pe stick, clic ca să-l schimbi, se scrie la EXPORT)
  și **REC TIME** (cât înregistrează acum; după STOP, lungimea fișierului), cu numele din WING Edit.

## Ce face (v17.19 — WING-LIVE: AUTO INPUT SELECT)

- WING-LIVE SETUP are etichetele din WING Edit: **PARALLEL MODE**, **SHOW METERS**, **AUTO INPUT SELECT** (OFF / SD CARD 1 / SD CARD 2),
  **[ STOP ]  INPUT**, **[ PLAY ]  INPUT**, **[ RECORD ]  INPUT** (KEEP / MAIN / ALT), REC TRACKS 32-CH / 16-CH / 8-CH.
- AUTO INPUT SELECT merge ca pe WING: cu AUTO INPUT SELECT pe cardul încărcat, la ▶ ALT SW trece pe ce scrie la [ PLAY ] INPUT,
  iar la oprire (pauza contează ca STOP) pe ce scrie la [ STOP ] INPUT. Așa faci virtual soundcheck: canalele au ALT pe card,
  PLAY → ALT cântă înregistrarea, STOP → MAIN te întoarce la intrările live. KEEP nu schimbă nimic (cum sunt scenele tale).

## Ce face (v17.18 — DYN XOVER PC, FX SEND la ieșiri, USER SIGNAL ca în WING Edit)

- DYNAMICS → XOVER MODE are și **PC** (dynxo/type: OFF, LO6, LO12, HI6, HI12, PC, ca în protocol): compresorul lucrează
  doar pe banda din jurul frecvenței XOVER (aproximare cu Q 1), restul trece neatins; DEPTH limitează reducerea.
- ROUTING → OUTPUTS: sursa **FX SEND** (SEND 1–32 = ce intră în FX1–FX16, L / R), ca pe WING: se ascultă și se înregistrează pe REC.
- USER SIGNAL: SOURCE AUX CH, TAP PRE FADER / POST PROCESSING, TAKE L+R MONO / L / R, cu numele din WING Edit.

## Ce face (v17.17 — SHOW CONTROL cu ACTION, GR LIMIT ON)

- CUSTOM CONTROLS → SHOW CONTROL are câmpul **ACTION**: SCENE GO / PREV SCENE / NEXT SCENE / GO PREV SCENE / GO NEXT SCENE
  (action = GO / PREV / NEXT / GOPREV / GONEXT), ca în WING Edit; butoanele vechi, fără ACTION, merg tot după nume.
- DELAY (canal și BUS / MAIN / MTX) cu domeniile WING: 0–150 m, 0,5–500 ft, 0,5–500 ms, 16–500 smp.
- WIDTH și TAP WIDTH: -150…150 % în pași de 5 %, ca pe WING (sub 0 stereo-ul se inversează).
- TRIM și BAL (canal, AUX, BUS, MAIN, MTX) în pași de 0,1 dB, ca pe WING.
- ETERNAL BLISS: butonul glon se numește GR LIMIT ON (glim rămâne GR LIMIT), ca în WING Edit.

## Ce face (v17.16 — DIRECT IN MON.PH / MON.SPK / MON.BUS, VSS3 ca în WING Edit)

- Matrice → DIRECT INPUT → SOURCE: OFF / AES / MON.PH / MON.SPK / MON.BUS, cu numele din WING Edit.
- VSS3: ER SIZE = SMALL / MEDIUM / LARGE, ER POS = NEAR / DISTANT, ER LVL, ca în WING Edit.
- Verificat: valorile implicite ale tuturor celor 33 de modele GATE / DYNAMICS sunt cele din WING Edit
  (la SOUL 9000, RATIO 3 se pune pe treapta 2.8, ca pe consolă).

## Ce face (v17.15 — AUTO - X / AUTO - Y, MAIN LINK 1 > 2, IN-PLACE)

- POST INSERT pe canal, MODE: FX / **AUTO - X** / **AUTO - Y** (postins/mode = AUTO_X / AUTO_Y), cu numele din WING Edit;
  pagina automixului are același titlu.
- KEY FILTER (gate / dynamics): OFF / LOWPASS / HIGHPASS / BANDPASS (LP12 / HP12 / BP), ca în WING Edit.
- MAIN LINK: OFF / 1 > 2 / 1 > 2-3 / 1 > 2-4; SOLO CONFIG → MODE: LIVE / STUDIO / IN-PLACE (SIP), ca în WING Edit.

## Ce face (v17.14 — FADER/SCREEN LAYER LINK și SET CUST)

- SETUP → CONSOLE → SURFACE: **FADER/SCREEN LAYER LINK** (ce_data/cfg/fdrscrnlink), ca în WING Edit. Se citește din
  scenă și se scrie la export doar dacă scena îl are (firmware nou).
- Pagina FX: **SET CUST**, după POP OUT, ca în WING Edit: cele 4 encodere ale paginii USER de acum din CUSTOM CONTROLS
  iau primii parametri ai FX-ului (dacă are mai puțini, urmează FX MIX). Se scrie la export.
- MONITORS / SOLO CONFIG: coloanele se numesc MONITOR A · PHONES, MONITOR B · SPEAKERS și SOLO BUS, ca în WING Edit
  (MON A / MON B, ca în CUSTOM CONTROLS).

## Ce face (v17.13 — REC FOCUS / LOAD FOCUS la snippet-uri, BAND SOLO)

- SNIPPETS, ca în WING Edit: **REC FOCUS** alege ce urmărește REC-ul (canale, AUX, busuri, mainuri, matrice, DCA,
  mute groups, FX, CONFIG, I/O); schimbările din afara focusului nu intră în snippet. Fără focus, REC răspunde ca în
  WING Edit: NO ACTIVE RECORD FOCUS / PLEASE EDIT RECORD FOCUS TO ENABLE RECORDING. **LOAD FOCUS** (pe rândul unui
  snippet) face din parametrii lui noul REC FOCUS. Focusul se ține în browser.
- SURFACE: **SENDFDR->SOLO** (sfdr2solo), ca în WING Edit: pe pagina SENDS a canalului, busul sau matricea al cărei
  send îl miști intră pe SOLO (alt send mută SOLO-ul acolo). Se citește din scenă și se scrie la export.
- Pe pagina EQ, butonul pentru banda ascultată singură e iar BAND SOLO, ca în antetul EQ din WING Edit
  (EQ MODEL / FREEZE / BAND SOLO).

## Ce face (v17.12 — DEQ PAGE / COMP PAGE)

- DUAL DYNAMIC EQ și THREE BAND COMP arată pe rândul de jos o singură bandă, aleasă cu DEQ PAGE (1 / 2) sau COMP PAGE
  (1 / 2 / 3), cu etichetele simple (THR, RATIO, ATTACK…), ca în WING Edit; parametrii comuni (KNEE, LO/MID F…) rămân.
- CUSTOM CONTROLS, encodere: V-POT M1…M8 / V-POT EXT1…16 / JOG WHEEL (DAW), LAMP / GLOW / PATCH BRIGHTNESS (OTHER),
  MARKER POSITION / MARKER LIST / SESSION LIST (SD), cu numele din WING Edit.

## Ce face (v17.11 — ASSGN CH / ASSGN POS)

- În antetul FX, locul FX-ului apare în două câmpuri, ca în WING Edit: ASSGN CH (fășia) și ASSGN POS (PRE INSERT /
  POST INSERT; pe AUX, INSERT).
- Pe pagina INSERT a canalelor, cele două inserturi se numesc PRE INSERT și POST INSERT (preins / postins), ca în WING Edit
  și ca pe busuri; AUX-urile au un singur INSERT.

## Ce face (v17.10 — EQ L / EQ H și EQ SOLO)

- Pe pagina EQ, tipul benzilor de capăt se numește EQ L / EQ H, cu PARAMETRIC / SHELVING (în scenă rămân PEQ / SHV),
  ca în WING Edit. (v17.13: butonul pentru banda ascultată singură rămâne BAND SOLO, ca în antetul EQ din WING Edit.)

## Ce face (v17.9 — MONITOR/LR METER TAP și numele funcțiilor CUSTOM CONTROLS)

- SETUP → CONSOLE → OPERATION (WING Edit) are și MONITOR/LR METER TAP, în ordinea din WING Edit: pornit, cât timp e
  un solo activ, meterul MAIN de lângă monitor arată semnalul din căști (SOLO · PHONES); fără solo revine la sursa aleasă.
- CUSTOM CONTROLS → OTHER: funcțiile au numele lungi din WING Edit (TALKBACK A, GLOBAL MAIN/ALT, MONITOR SWAP, FADER -oo,
  CHANNEL PREV, CH SOLO TAP…), iar butoanele numele scurte (MAIN ALT, MON PH, MON SPK, MON SWAP, FDR -10 dB, CH -1 / CH +1, CC BK).
- USB PLAY REC are și TOGGLE PLAY/STOP și TOOGLE PLAY/PAUSE (scris ca în WING Edit), plus numele lungi: STOP (PLAYER),
  PLAY (PLAYER), REC NEW FILE…
- SD-1 / SD-2 RECORDER, SESSION, MARKER: SD STOP, SD RECORD, SD PLAY/PAUSE, ADD MARKER, GOTO MARKER, SELECT SESSION,
  SESSION 1…20, MARKER 1…20.

## Ce face (v17.8 — etichetele parametrilor FX din WING Edit)

- Am comparat fiecare model FX cu tabelul de etichete din WING Edit și am corectat ce era altfel: DIFFUSION (reverb-uri),
  XFORMER / LO MULT / HI MULT (V-REV), DLY LVL (DEL/REV), IN MODE (DIMCRS), WAVEFORM (CHORUS), FEED LCUT / FEED HCUT
  (ST-DL), FLUTTER (TAPE-DL), SEMITONES (PITCH), BASS / MID / HIGH GAIN (ENHANCE), DRY OFF (EXCITER), SPD CTL (ROTARY),
  LOW BUMP / HIGH SHELV (TAPE), ENV / LFO WAVE (MOOD), CAB SIM, MIDDLE, LM FREQ, HM x3, HF FREQ (E88), HF GAIN (F110),
  EQ1 ON / EQ5 ON / HF ATT F (PULSAR).
- KEY SOURCE / KEY TAP: nota veche („încă nu”) era greșită; cheia din alt canal merge de mult.

## Ce face (v17.7 — ultimele etichete în engleză)

- SENDS: SEND TO; meterul mixului: OUTPUT; LAYER EDIT: IN LAYER și ADD; antetul FX: ASSIGNED; FEED: WITH SEND. Ce ține doar de simulator (take-urile demo,
  WAV-ul tău, rețeta, setările JSON) rămâne în română.

## Ce face (v17.6 — LAYER EDIT și titlurile paginilor în engleză)

- LAYER EDIT: + NEW LAYER, DELETE LAYER, FROM SCENE (în loc de + STRAT NOU, ȘTERGE STRATUL, DIN SCENĂ); sub iconițe scrie ICON.
- Titlurile paginilor sunt ca în WING Edit, cu majuscule și în engleză: SENDS, EFFECTS, METERS, CARD, WING-LIVE,
  LIBRARY, SETUP, USB RECORDER / PLAYER, SURFACE, CONSOLE, CUSTOM CONTROLS, MONITOR / LR, MARKERS; explicația e în title.

## Ce face (v17.5 — etichetele în engleză, ca în WING Edit)

- Etichetele care mai erau în română în interfață sunt acum cele din WING Edit: ROUTING → CHANNELS, NAME, COLOR;
  METERS: CHANNELS / AUX / BUSES / MAINS / MATRICES; lista FX TYPE: OTHER. Explicațiile (titlurile, notele) rămân în română.
- La fel: ICON, SOURCE (la ieșiri), UNASSIGN (DCA / mute group), SOLO MONITOR, CONSOLE, UPPER / LOWER BUTTON
  (CUSTOM CONTROLS), grupurile din SETUP (SURFACE, LIGHTS, SCREEN, SYSTEM), categoriile de iconițe și secțiunile din
  paginile FX (FILTER, OUTPUT, ALIGNMENT, MODULATION, BAND DECAY, REFLECTIONS, ECHO).

## Ce face (v17.4 — FX PROCESSOR și DCA MUTEGROUPS, ca în WING Edit)

- Antetul unui FX (în rack și la INSERT) scrie FX PROCESSOR în loc de SLOT, ca în WING Edit.
- Bifa de la DCA se cheamă DCA MUTEGROUPS, exact ca în WING Edit.
- CUSTOM CONTROLS → PAGE: CHANNEL INPUTS, SOURCE SETUP, OUTPUT ROUTING, CUSTOM CONTROLS, MIXER VIEW,
  FADER VIEW, SENDS VIEW (în scenă rămân codurile WING: CHINS, SRC, OUTS ...); parametrul 41 al unui FX e FX MIX.

## Ce face (v17.3 — numele prizelor ca în WING Edit)

- Prizele 3 / 4 / 5 ale canalului (TAP POINT la senduri și KEY TAP la gate / dinamică) apar ca TAP 3 / TAP 4 / TAP 5.
- KEY TAP pe busuri, mainuri și matrice: BUS, PRE FDR (PFL), POST FDR (AFL), POST PROC (DYN), POST EQ (EQ),
  POST INS2 (INS2). În scenă se scriu tot valorile WING (PFL, AFL, DYN, EQ, INS2).
- Pe pagina EQ bara se cheamă EQ/RTA SETTINGS, cu SIZE/MODE și COLOR, ca fereastra din WING Edit.

## Ce face (v17.2 — RTA pe FILTER și pe HOME, ca în WING Edit)

- Pagina FILTER arată RTA-ul în spatele curbei, cu RTA TAP (chflttap): PRE = înainte de filtru, POST = după.
- HOME → OVERVIEW: RTA DISPLAY (OFF / 1/3 / FULL), RTA COLOR și RTA TAP (IN / EQ / POST), desenat pe
  mini-graficul EQ (homedisp / homecol / hometap din scenă).
- Pe pagina EQ: RTA TAP (PRE / POST EQ).
- Toate se citesc din scenă (ce_data/cfg/rta) și se scriu la EXPORT doar dacă s-au schimbat.

## Ce face (v17.1 — MAIN METER pe SEL_CH)

- MAIN MTR SRC are și SEL_CH, ca în protocolul WING: meterul L / R din dreapta arată fășia selectată
  (canal, AUX, bus, main sau matrice), cu priza din MAIN MTR POS (AUTO = ca în FADER SECTION).

## Ce face (v17.0 — MAIN MTR POS, ca în WING Edit)

- SETUP → Meters → MAIN METER are acum și MAIN MTR POS (cfg/mtr/mainpos): AUTO / PRE / POST.
  PRE citește mainul (sau matricea) după procesare, înainte de fader; POST după fader; AUTO urmează
  MAIN MTR / MTX MTR din FADER SECTION. Se citește din scenă și se scrie la EXPORT.

## Ce face (v16.9 — TAP POINT și TAP EQ la sendurile canalului, ca în WING Edit)

- Pe pagina MAIN / SENDS a canalului, priza sendurilor PRE se cheamă TAP POINT (înainte: PRE TAP), iar
  EQ-ul lor cu 3 benzi TAP EQ (înainte: PRE-SEND EQ), ca în WING Edit. Fac același lucru.

## Ce face (v16.8 — BAND SOLO la DYNAMICS și FX MIX, ca în WING Edit)

- Pe pagina DYNAMICS, butonul care ascultă banda din XOVER se cheamă BAND SOLO (în versiunile
  vechi de aici: XOVER SOLO), ca în WING Edit. Face același lucru: auzi doar banda aleasă.
- În antetul fiecărui FX, MIX-ul procesorului (fxmix) se cheamă FX MIX, ca în WING Edit, ca să nu se
  confunde cu MIX-ul din parametrii unor efecte (EXCITER, ENHANCER...). La fel pe custom controls.

## Ce face (v16.7 — straturile noi se numesc LAYER 1, LAYER 2…; PRE ON la senduri, ca în WING Edit)

- În LAYER EDIT, un strat nou primește numele LAYER n (primul liber), ca în WING Edit. Numele se
  schimbă din NAME.
- La senduri, butonul P.ON se cheamă PRE ON, ca în WING Edit (IGNORE CHANNEL MUTE).

## Ce face (v16.6 — FILTER, FEED CONFIGURATION și KEEP MAIN FADER ca în WING Edit)

- FILTER: LC FREQ / LC SLOPE / HC FREQ / HC SLOPE / TOOL FILT / TOOL TYPE; la MAXER, LOW CONT și HIGH PROC.
- BUS / MATRIX FEED CONFIGURATION: rândul TAP/PRE, cu PRE / POST / GROUP; CLEAR golește alegerea.
- DELAY (canal și OUT DELAY pe bus / main / matrice): DLY MODE cu METERS / FEET / MS / SAMPLES.
- Custom controls pe MONITORING: PHONES LVL / SPEAKER LVL pe scribble.
- SETUP → CONSOLE: KEEP MAIN FADER (cfg.mfdrkeep), lângă MAIN FADER. Se scrie la EXPORT doar
  dacă scena îl are.

## Ce face (v16.5 — pagina NAME ca în WING Edit)

- Pe pagina NAME a canalului: eticheta NAME, butonul LINK CUSTOMIZATION TO SOURCE (sursa legată se
  vede când ții mouse-ul pe el) și LIGHT (lumina scribble-ului), cu textele din WING Edit.

## Ce face (v16.4 — etichetele tuturor FX-urilor ca în WING Edit)

- Reverb-uri și delay-uri: PRE DLY, MOD SPD, FEED, HI FREQ / HI GAIN (GATED, REVERSE),
  DLY->REV / IN->REV / REV LCUT (DEL/REV), ER LEFT / ER RIGHT (VINTAGE ROOM).
- VSS3: ER PDLY, ER LCUT, ER COL, REV WID, REV PDLY, REV LVL, LO DCY / LOMID DCY / HIMID DCY / HI DCY,
  LO X/O / MID X/O / HI X/O, LO SHV, MOD WID.
- TRIPLE DEQ: 1-THR, 1-RATIO, 1-ATT, 1-REL, 1-FILTER, 1-GAIN, 1-FREQ, 1-Q, 1-MODE (la fel 2- și 3-).
- COMBINATOR: 1-WIDTH … 5-WIDTH; SUB OCTAVER: OCTAVE 1 / OCTAVE 2; EXCITER: ZFILL, HARM;
  DIMENSION: SW 1 … SW 4; DUAL PITCH: SEMITONES 1 / 2; DE-ESSER: LOW (S) / HIGH (S);
  ENHANCER: ST LVL, LMF SPRD, MONO LVL; ROTARY: DRUM ACCEL / HORN ACCEL; amplificatoare: CAB SIM.
- Channel strip (EVEN / SOUL / VINTAGE / BUS / MASTERING): G-THR, G-RANGE, G-HOLD, G-REL, G-FAST,
  G-MODE, G-ON, EQ-ON, EQMIX, D-ON, D-THR, D-RATIO, D-FAST, D-REL, D-PEAK, W-TRIM, W-MIX, W-ON,
  LVL-ON, T-ON, ENH-ON, LIM-ON.

## Ce face (v16.3 — parametrii de gate, dinamică și EQ cu etichetele din WING Edit)

- Butoanele modelelor au etichetele scurte din WING Edit:
  - dinamică: THR (nu THRESHOLD), HYST, THR -40, EASY, LIM REL, CMP THR / CMP REC / CMP FAST,
    GAIN RED, T ON / TRANS / C ON / C GAIN, PEAK, HARM;
  - EQ-urile vintage: LO FREQ / LM FREQ / LM /3 / HM x3 / HF GAIN (SOUL), LF Q / LF TYPE
    (EVEN 88), PEQ ON / SHV ON / LM x3 (FORTISSIMO), EQ1 ON / LF BOOST / LF ATT / HF WID /
    HF ATT F / EQ5 ON / MID DIP (PULSAR), AIR MODE (MACH EQ4).
- La FX: PRE DLY, LO MULT / HI MULT, XFORMER (Vintage Reverb), LOW EQ / HIGH EQ / CAB SIM (Rack Amp),
  BAND SELECT / AUTO REL (Combinator), HP FREQ / LP TYPE / TILT F / POS / DYN EQ / LIM THR / LIMRMS
  (Speaker Manager).
- Cheile din scenă nu se schimbă. Desenele aparatelor (fețele) își păstrează inscripțiile lor.

## Ce face (v16.2 — modelele de gate, dinamică și FX cu numele din WING Edit)

- Lista de modele de la GATE și DYNAMICS arată numele exact ca WING Edit, de pildă:
  - WING GATE, WING DUCKER, BDX902 DEESSER, DYNAMIC EQ, DUAL DYNAMIC EQ;
  - BDX 160 COMP, SOUL BUS COMP, FAIR KID, PIA2250 RACK, THREE BAND COMP.
- La FX, DEQ3 se cheamă **TRIPLE DEQ** și C5-CMB se cheamă **COMBINATOR**, ca în WING Edit.
- Codurile din scenă (GATE, DS902, SBUS, F670…) rămân aceleași.

## Ce face (v16.1 — CHANNEL COPY/INIT)

- Dialogul de copiere a canalului are titlul din WING Edit, **CHANNEL COPY/INIT**.
  Ce faci (COPY CHANNEL sau INIT CHANNEL) se vede pe butonul aprins.
- Butonul care golește țintele se cheamă **CLEAR**.

## Ce face (v16.0 — CUSTOM CONTROLS: numele modurilor din WING Edit)

- În **SETUP → Custom Controls**, lista de moduri arată numele din WING Edit, nu codurile:
  - de pildă NOT ASSIGNED, SEL BUS SEND, FIXED BUS SEND, FX PARAMETER, MONITORING;
  - CH INSERT PRE ON/OFF, SENDS ON FDR, OVERVIEW PAGE, SCENE RECALL, MIDI CC (TOGGLE);
  - SD-1 RECORDER, SD-2 MARKER și celelalte.
- Scena păstrează codul (`SSND`, `INS1`…), ca înainte.
- Câmpurile modului își spun numele când ții mouse-ul pe ele: EFFECT PROCESSOR, MIDI CH,
  MIDI CC VALUE, CC BANK, GPIO FLAG…

## Ce face (v15.9 — WING-LIVE: starea cardurilor SD)

- Pagina **WING-LIVE** are acum tabelul **SD CARD 1/2**, ca în panoul WING-LIVE din WING Edit:
  - **SD STATE**: NO CARD sau IDLE;
  - **SESSION COUNT** și **SESSION NAME**;
  - **SESSIONLEN**, **TRACKS** și **SRATE**;
  - **MARKER COUNT**.
- SD SIZE și SD FREE rămân „—”: pe simulator ai doar folderul copiat de pe card, nu cardul.

## Ce face (v15.8 — ROUTING: WLIVE PLAY / WLIVE REC; matrice: DIRECT INPUT)

- În ROUTING, grupul cardului are numele din WING Edit cu placa WING-LIVE:
  - **WLIVE PLAY** la intrări: pistele de pe SD care intră în consolă;
  - **WLIVE REC** la ieșiri: ce se înregistrează pe SD.
- Pe pagina INPUT a unei matrice, DIRECT IN se cheamă acum **DIRECT INPUT**, cu SOURCE, ON,
  **INVERT** și LEVEL, ca în WING Edit.

## Ce face (v15.7 — side-chain și senduri cu numele din WING Edit)

- Sub antetul gate-ului și al compresorului, KEY FILTER se deschide acum cu titlul
  **GATE SIDE CHAIN** sau **DYN SIDE CHAIN**. Tipul filtrului se cheamă **FILTER TYPE**.
- Rândul XOVER al dinamicii se cheamă **DYN XOVER**.
- La senduri, P.ON și LINK își spun în explicație numele din WING Edit:
  **IGNORE CHANNEL MUTE** și **LINK PAN TO CHANNEL**.

## Ce face (v15.6 — pagina INPUT a canalului cu numele din WING Edit)

- Pe pagina **INPUT** a canalului, câmpurile au acum numele din WING Edit:
  - **MAIN IN** (sursa principală) și **ALT IN** (sursa ALT);
  - **ALT AUTOSW** (fostul AUTO): canalul trece pe ALT odată cu comutatorul global;
  - **PHANTOM** (48V) și **POLARITY** (Ø);
  - rândul de parametri **TRIM & BALANCE**.
- Comutatorul global din ROUTING se cheamă **ALT INPUT** (fostul ALT SW). Lângă el e
  GLOBAL INPUT SELECT OVERRIDE.

## Ce face (v15.5 — OPERATION: TOUCH AND HOLD EDIT)

- **SETUP → Consolă → OPERATION (WING Edit)** are acum **TOUCH AND HOLD EDIT**.
  - Butoanele rotative, cursoarele și faderele din paginile canalului se mișcă doar după ce le ții
    apăsate 0,4 s fără să le miști. Atunci se încadrează cu galben și le poți trage.
  - Dacă tragi mai devreme, nu se schimbă nimic. Un deget scăpat pe tabletă sau pe ecranul tactil nu
    strică mixul.
  - Faderul din pagină nu mai sare la deget: se mișcă de unde era.
- Implicit e oprit. Rotița și săgețile merg ca înainte.

## Ce face (v15.4 — MONITOR: SOURCE SOLO GROUP și SOURCE SOLO IN)

- În **SETUP → Monitor**, coloana SOLO arată acum, sub SOURCE SOLO ENABLE, ce sursă asculți cu SRC SOLO:
  - **SOURCE SOLO GROUP** arată grupul (A, B, LCL, CRD…);
  - **SOURCE SOLO IN** arată intrarea, de pildă `A.12` sau `A.5+6` la o pereche.
- Când nu asculți nicio sursă, ambele arată „—”. Câmpurile sunt doar de citit, ca în WING Edit.

## Ce face (v15.3 — FX: POP OUT și FX TYPE)

- Pagina unui FX (în EFFECTS sau pe insertul canalului) are butonul **POP OUT**, ca în WING Edit.
  - FX-ul se deschide într-o fereastră plutitoare.
  - O tragi de bara de sus oriunde pe ecran. Rămâne deschisă când schimbi pagina; ✕ o închide.
  - Poți avea mai multe deodată, câte una pentru fiecare FX.
- Scurtătura **Toggle FX n window** (SHORTCUT KEYS) deschide sau închide fereastra FX-ului n.
- Lista de modele se numește **FX TYPE**, ca în WING Edit.

## Ce face (v15.2 — CUSTOM CONTROLS: CLR ALL și RESET ALL CONTROLS)

- În **SETUP → Custom Controls** sunt două butoane noi din WING Edit:
  - **CLR ALL** pune pe OFF, fără nume, toate controalele setului ales
    (USER 1–16, USER LAYER, GPIO sau DAW 1–4);
  - **RESET ALL CONTROLS** le aduce înapoi cum erau în scenă.
- Ambele întreabă înainte. Câmpul de nume al unui control se cheamă CONTROL NAME.

## Ce face (v15.1 — SHOW: EDIT MIDI TX STRING și SEND)

- Fiecare scenă din **SHOW** are butonul **MIDI** (EDIT MIDI TX STRING, ca în WING Edit).
  - Scrii octeți hex despărțiți prin spațiu, de pildă `C0 05` (PROGRAM CHANGE 6 pe canalul 1).
  - Un șir greșit dă VALUE ERROR. Mai mult de 32 de octeți dă STRING TOO LONG.
- **SEND** trimite șirul acum. La RECALL pleacă singur doar când **CONSOLE → MIDI CONTROL →
  SCENE MIDI TX** nu e OFF.
- Pe simulator, MIDI-ul iese prin Web MIDI pe porturile MIDI OUT ale calculatorului.
  Browserul cere voie prima dată. Fără MIDI OUT conectat nu pleacă nimic și scrie de ce.
- Șirul se ține cu scena și intră în fișierul SHOW (`midi_tx`, ca în WING).
- Câmpul de tag al scenei se cheamă EDIT SCENE TAG.
- Reparat: UPDATE pe o scenă îi păstrează tag-ul, SCOPE-ul și șirul MIDI. Înainte le pierdea.

## Ce face (v15.0 — fader layer: SAVE / LOAD în fișier .layer)

- În **LAYER EDIT** sunt butoanele **SAVE** și **LOAD** din WING Edit:
  - **SAVE** scrie stratul deschis într-un fișier `NUME.layer`: numele și cele 96 de locuri, ca în `wedit_layer`.
  - **LOAD** pune un fișier `.layer` în stratul deschis, după o întrebare.
  - Dacă fișierul nu e bun, apare „Layer: Error parsing the file” și stratul rămâne cum era.
- Așa muți un strat între scene sau între calculatoare.

## Ce face (v14.9 — ROUTING → INPUTS: RENAME, COPY CUSTOMIZATION, SRC SOLO)

- La o sursă (ROUTING → INPUTS) sunt acum butoanele din WING Edit:
  - **RENAME**: numele sursei, prin dialog.
  - **COPY CUSTOMIZATION**:
    - **SRC->CH**: canalele care folosesc sursa iau numele, culoarea și iconița ei;
    - **CH->SRC**: sursa le ia de la canal (de la primul, dacă sunt mai multe).
  - **SRC SOLO**: asculți sursa brută (fostul buton SOLO).
- Butoanele de markere au numele din WING Edit: PREV MARKER, NEXT MARKER, ADD MARKER.
- Straturile de consolă fără nume (COMPACT, RACK, EXTERN, VIRTUAL) apar ca „LAYER 1”, „LAYER 2”…,
  ca în WING Edit.

## Ce face (v14.8 — SHORTCUT KEYS, ca în WING Edit)

- **SETUP → GENERAL → OPERATION → SHORTCUT KEYS** deschide fereastra de taste din
  WING Edit, cu aceleași categorii și comenzi: GENERAL, FADER LAYER,
  CHANNEL (SELECTED), SHOW CONTROL, SD1 / SD2 / USB RECORDER CONTROL.
  - **+** adaugă o tastă („Please press a key combination now...”).
  - Un clic pe o tastă o schimbă sau o scoate.
  - Dacă tasta e deja la altă comandă, întreabă „Re-assign”.
  - **reset to defaults** revine la tastele de pornire.
  - Tastele rămân pe calculatorul ăsta, ca `wing_edit.keys`, nu în scenă.
- Tastele de pornire ale simulatorului (le poți schimba pe toate):

  | Comanda | Tasta |
  | --- | --- |
  | HOME / MIXVIEW / EFFECTS / METERS / ROUTING / SETUP / MONITOR / LIBRARY / CC EDIT | ⌥1 … ⌥9 |
  | paginile canalului (sus / jos) | PAGE UP / PAGE DOWN |
  | fâșia următoare / dinainte / prima / ultima | → / ← / HOME / END |
  | stratul de fadere următor / dinainte | ⇧→ / ⇧← |
  | faderul canalului selectat (sus / jos) | ↑ / ↓ |
  | MUTE, SOLO, EQ, GATE, COMP, INS1, INS2 | M, S, E, G, C, I, ⇧I |
  | numele și culoarea canalului | N |
  | scena următoare / dinainte / GO | ] / [ / ⇧RETURN |
  | WING-LIVE: PLAY / PAUSE, STOP, markerul următor / dinainte | SPACE, ⇧SPACE, . / , |
  | TALKBACK A / B (rămâne apăsat) | T / ⇧T |
  | SAVE / LOAD | ⌘S / ⌘O (Ctrl pe Windows) |
  | mărimea interfeței: mai mare / mai mică / Standard | ⌥= / ⌥- / ⌥0 |
  | MASTER SECTION lată / normală | ⌥M |

- Tastele nu lucrează cât scrii într-un câmp sau cât e deschisă o fereastră.
  Un fader cu focus își păstrează săgețile.
- **SPACE** pornește / oprește cardul WING-LIVE. Fără card, pornește / oprește mixul.

## Ce face (v14.7 — TAGS cu ADD TAG / CLEAR)

- **TAGS** la surse (ROUTING → INPUTS) și la canale (pagina HOME a canalului) arată
  fiecare tag ca o etichetă cu „×”, ca în WING Edit.
  - **ADD TAG** adaugă unul nou prin dialog.
  - **CLEAR** le scoate pe toate.
  - Câmpul de text rămâne, pentru scris rapid (separat prin virgulă).
- Tag-urile se scriu la EXPORT exact ca înainte. DCA-urile și mute group-urile rămân separate.

## Ce face (v14.6 — CUSTOM CONTROLS: SEL LAYER / BUTTON MODE / CHANNEL MODE)

- În **SETUP → Custom Controls**, cele trei liste de sus au numele din WING Edit:
  - **SEL LAYER**: pagina USER (1–16), USER LAYER, GPIO sau DAW 1–4 pe care o editezi;
  - **BUTTON MODE**: ce fac butoanele de jos;
  - **CHANNEL MODE**: ce schimbă encoderul fiecărei fâșii.

## Ce face (v14.5 — BUS SENDS, FADER MODE FINE, CLEAR ALL)

- Vederea **SENDS** are rândul de butoane **BUS SENDS** din WING Edit: BUS 1–16,
  MTX 1–8 și MAIN 1–4, fiecare cu culoarea lui. Un clic face faderele trimiteri
  spre ținta aleasă.
- **OPERATION (WING Edit)** are două opțiuni noi:
  - **SHOW BUS SENDS BUTTON NAMES**: pe butoane apare numele busului
    (ex. „Monitor 1”) în loc de „BUS 1”.
  - **FADER MODE FINE**: faderele se mișcă de 5 ori mai fin la tras și la rotiță,
    ca atunci când ții SHIFT.
- În editorul de straturi, **GOLEȘTE** se numește acum **CLEAR ALL**, ca în
  WING Edit. Întreabă „Remove all channels from fader layer?”.

## Ce face (v14.4 — parametrii FX ca în WING Edit)

- Butoanele FX au acum **intervalele și opțiunile din WING Edit**, ca valorile din
  scenă să nu mai fie tăiate:
  - **ST-DL**: FACTOR (1/4 … 5/4 … 2), PATTERN (1/2:1 … 1:3/2), OFFSET ±50 ms,
    FEED LC / LO CUT 20–400 Hz.
  - **C5-CMB**: THRESHOLD −40…0, RATIO 1.1…100, SLOPE 24 / 48, ATTACK 0–20,
    1–5-THR / GAIN ±10 dB, SELECTED BAND, SBC SPEED 1–10.
  - **SPEAKER MANAGER**: HIGH / LOW 20 Hz–20 kHz cu toate tipurile WING
    (FLAT, BW6, BW12, BS12, LR12, BW18, BW24, BS24, LR24, BW48, LR48),
    TILT GAIN ±6 dB, DISTANCE 0–5 m, RATIO 1.20…10, DEQFILT OFF / BP / LP6 / LP12 / HP6 / HP12,
    QUAL 0.44–10, LIMITER −24…0 dB.
  - **PITCH CORRECTION**: SPEED 1–100, AMOUNT 0–50, A4 PITCH 410–470 Hz, plus cele
    12 note (C … B) de pe WING. Fără nicio notă = toate.
  - **GEQ**: GEQ TYPE STD / TRU.
  - **V-REV**: etichetele MOD SPEED, OUTPUT, TRANSFORMER. HIGH MULT rămâne 0.25–1,
    pentru că implicitul real din WING e 0.7.
- **Sunetul**: FLAT înseamnă fără filtru. BW6 / BW18 sunt filtre de ordin 1 / 3,
  BS12 / BS24 sunt filtre Bessel. PATTERN cu fracții (1/2:1, 1:9/8) împarte corect
  timpul pe stânga / dreapta.

## Ce face (v14.3 — RESTORE WINDOWS AT STARTUP)

- În **SETUP → Consolă → OPERATION (WING Edit)** apare **RESTORE WINDOWS AT STARTUP**,
  pornit implicit. Când redeschizi simulatorul, revii la pagina la care ai rămas
  (HOME, ROUTING, METERS, SETUP…), la canalul, busul, mainul sau matricea
  selectată și la tab-ul ei (EQ, DYN, SENDS…).
- Oprit = simulatorul pornește mereu pe HOME, CH1.
- Ordinea butoanelor e cea din WING Edit.

## Ce face (v14.2 — MIDI / DAW / OSC cu numele din WING Edit)

- **SETUP → Consolă** folosește acum etichetele din WING Edit:
  - **MIDI CONTROL**: CH CONTROL (FDR/MUTE/PAN), FX PARAMETER CONTROL,
    CUSTOM CONTROLS (RX ONLY), SYSEX CONTROL, EXTERNAL MIDI CONTROL, SCENE CHANGE,
    SHOW CONTROL, SCENE MIDI TX.
  - **DAW CONTROL**: DAW ENABLE, CONNECTION, EMULATION, CONFIG, USE UPPER CC FOR DAW,
    DISABLE WHEEL DURING PLAY, LAST LOADED PRESET.
  - **OPEN SOUND CONTROL**: READ ONLY.
  - La SENDS ON FADER: **SOF MODE**.
- Valorile și ce se scrie la EXPORT au rămas la fel.

## Ce face (v14.1 — OUTPUTS: mai multe porturi deodată, UNASSIGN)

- În **ROUTING → OUTPUTS** poți selecta mai multe porturi, ca la INPUTS:
  SHIFT = interval, CMD / CTRL = câte unul, sau tragi peste ele.
- Sursa aleasă merge **în bloc**, ca în WING Edit. Exemplu: A 1–8 ← CH 1 dă
  A1 = CH1, A2 = CH2, …, A8 = CH8. Unde grupul sursei se termină, porturile rămân OFF.
- **UNASSIGN** scoate sursa de pe portul ales sau de pe toate porturile selectate,
  cu întrebarea din WING Edit: `Remove all selected sources?`.
- Pe CARD, asta schimbă ce pistă înregistrează și ce pistă cântă fiecare canal la redare.

## Ce face (v14.0 — CONSOLE INFORMATION)

- **SETUP → Consolă** începe cu **CONSOLE INFORMATION**, ca în WING Edit:
  CONSOLE NAME, MODEL, FIRMWARE și tipul fișierului, din antetul `.snap`-ului.
  - Exemplu: BISERICA-TABOR, WING-EDIT 3.1, snapshot.9.
  - Sunt doar de citit; EXPORT le lasă cum sunt.

## Ce face (v13.9 — TAP FLASH, CC TAP TEMPO FLASH, X / Y ENABLE)

- Butonul **TAP** din CUSTOM CONTROLS (pe timpul unui delay din FX) **clipește în
  ritmul delay-ului**, ca pe WING.
  - Urmează `TAP FLASH` din SETUP → CONSOLE: OFF = nu clipește, 8X = de 8 ori
    după ultimul TAP, ON = mereu.
  - **OPERATION (WING Edit) → CC TAP TEMPO FLASH** îl oprește doar în aplicație.
    Ordinea din OPERATION e acum cea din WING Edit.
- Pe pagina AUTOMIX, butoanele de grup se numesc **X ENABLE** / **Y ENABLE**, ca în
  WING Edit.

## Ce face (v13.8 — SET SOURCE LISTEN / TALKBACK MIC CHANNEL)

- Când alegi **SOURCE SOLO ENABLE** pe CH39 sau AUX7, apare dialogul din WING Edit:
  **SET SOURCE LISTEN CHANNEL** / `DO YOU WANT TO SET CH39 CUSTOMIZATION?`.
  YES numește canalul „SRC SOLO”.
- La **TALKBACK → ASSIGN** pe CH40 sau AUX8 apare **SET TALKBACK MIC CHANNEL** /
  `DO YOU WANT TO SET CH40 CUSTOMIZATION?`. YES numește canalul „TALKBACK”.
- NO lasă numele cum era. Alegerea canalului rămâne oricum.

## Ce face (v13.7 — SAVE CHANNEL / SAVE FX PRESET în LIBRARY)

- **SAVE PRESET** (canal) și **SAVE din FX** deschid dialogul din WING Edit:
  **SAVE CHANNEL** sau **SAVE FX PRESET**.
  - Numele e propus din câmpul de lângă buton și se poate schimba în dialog.
  - Un nume gol dă `INVALID NAME`.
  - Un nume care există deja întreabă `PRESET EXISTS / OVERWRITE EXISTING PRESET?`.

## Ce face (v13.6 — SAVE SNAPSHOT / SAVE SNIPPET, FILE NAME EXISTS)

- **STORE** fără nume scris deschide dialogul **SAVE SNAPSHOT**, ca în WING Edit.
  Numele propus e numele scenei plus numărul.
- **STOP** la snippet, fără nume, deschide **SAVE SNIPPET**.
- Un nume gol dă `INVALID NAME`.
- **RENAME ENTRY** pe un nume care există deja dă **RENAME ERROR / FILE NAME EXISTS**.

## Ce face (v13.5 — CLEAR HA REMOTE, INIT FADER LAYERS)

- **ROUTING → INPUTS → CLEAR HA REMOTE**: pune pe OFF comutatoarele HA REMOTE
  ale tuturor surselor, ca în WING Edit.
  - Dialogul spune `ALL SOURCE HA REMOTE SWITCHES WILL BE SET TO OFF` și câte
    surse sunt pornite.
  - Se scrie la EXPORT.
- **LAYER EDIT → INIT FADER LAYERS** (`INITIALIZE WING EDIT FADER LAYERS`):
  straturile devin cele de pornire (CH 1-16 … USER 2). **DIN SCENĂ** le aduce
  înapoi pe cele din scenă.

## Ce face (v13.4 — etichetele MONITORS / SOLO / METER CONFIG / TALKBACK ca în WING Edit)

- **MONITORS**: `SRC LEVEL` (fost SOURCE LEVEL), `SRC MIX` (fost SOLO MIX),
  `PHASE INV`, `DIST` (distanța pentru DELAY).
- **SOLO CONFIG**: `SOURCE SOLO ENABLE`.
- **METER CONFIG**: `CH MTR`, `BUS MTR`, `MAIN MTR`, `MTX MTR`, `DCA MTR`,
  `MAIN MTR SRC`.
- **SCOPE**: `SCOPE SOURCE`, `SCOPE SRC TAP`.
- **TALKBACK**: `ASSIGN` (canalul microfonului), `INDIVIDUAL TB SEND LEVELS`.
- Cardurile din SETUP se numesc `MONITORS / SOLO CONFIG`, `TALKBACK`, `METER CONFIG`.
- Ce fac a rămas la fel; doar numele sunt acum cele din WING Edit.

## Ce face (v13.3 — metrul DCA, BUS / DCA FADER-METERS)

- **DCA-urile au metru pe fader**, ca pe WING. Metrul arată cel mai tare membru
  (canal, bus, main sau matrice).
  - E PRE sau POST după SETUP → METERS → DCA (în scenă: PRE).
- **OPERATION (WING Edit)** are acum și **BUS FADER-METERS** și
  **DCA FADER-METERS**. CHANNEL FADER-METERS înseamnă canale și AUX.

## Ce face (v13.2 — etichetele din SETUP → CONSOLE ca în WING Edit)

- Setările consolei au acum numele din WING Edit. Cheile și ce fac au rămas aceleași.
  - **SUPRAFAȚĂ**: `SEL DOUBLE CLICK` (fost DOUBLE CLICK SELECT), `AUTO VIEW`,
    `CSC TOUCH SEL`, `FADER PAGING`, `LAYERLINK_L` / `LAYERLINK_R`,
    `SHOW FADER VAL`.
  - **COMPACT / RACK**: `USER BTN MODE` (fost F1-F3), `CSC MODE` (fost
    16 BUTOANE), `RACK MODE`, `MAIN FADER` (fost FADER 13 / MAIN),
    `MATRIX SPILL`, `DCA AS CC`.
  - **LUMINI**: `BACKLIGHT`, `BTNS/LEDS`, `COLOR LED`, `SCRIBBLE`, `SCR CONT`,
    `CH STRIP`, `MAIN LCD`.
  - **SISTEM**: `SYNC SOURCE`, `STARTUP MAIN MUTE`, `USB CONFIG` (fost USB AUDIO),
    `AES50 A/B/C CUST`.

## Ce face (v13.1 — SNAPSHOT LOAD ERROR, SHOW EXISTS, BUS -> BUS SENDS)

- Un `.snap` stricat sau care nu e de la WING dă dialogul **SNAPSHOT LOAD ERROR /
  INVALID FILE**, ca în WING Edit. Scena de acum rămâne neatinsă.
- **NEW SHOW** cu același nume ca show-ul deschis (și cu scene în el) întreabă
  **SHOW EXISTS / OVERWRITE EXISTING SHOW?**.
- Pe pagina SENDS a unui bus, grila de trimiteri spre alte busuri se numește
  **BUS -> BUS SENDS**, ca în WING Edit.

## Ce face (v13.0 — OPERATION (WING Edit), GO PREV / GO NEXT)

- **SETUP → CONSOLE** are acum secțiunea **OPERATION (WING Edit)**, ca în
  preferințele WING Edit. Setările țin de aplicație, nu de scenă: rămân în
  browser și nu se scriu la EXPORT.
  - **ENABLE MOUSE WHEEL**: rotița mouse-ului pe butoane, fadere și graficul EQ.
    Oprită, rotița doar derulează pagina.
  - **REDUCED METER UPDATE RATE (50%)**: metrele se desenează la un cadru din două.
    Ajută pe laptopuri slabe.
  - **CHANNEL / MAIN / MATRIX FADER-METERS**: ascund metrele de lângă fadere.
    CHANNEL înseamnă canale și AUX (busurile au BUS FADER-METERS, din v13.3).
- Bara SHOW CONTROL scrie **GO PREV** / **GO NEXT**, ca în WING Edit. În CUSTOM
  CONTROLS (SHOWCTL) merg și `GONEXT` și `GO NEXT`.
- Până chemi o scenă, bara spune `NO SNAPSHOT LOADED`.

## Ce face (v12.9 — INITIALIZE SOURCE în ROUTING)

- **ROUTING → INPUTS**: butonul **INITIALIZE** pe o sursă (`INITIALIZE SOURCE`), ca
  în WING Edit.
  - Pune sursa pe valorile de pornire: fără nume, culoare, iconiță și tags,
    MODE M (o pereche ST se desface), GAIN 0 dB, 48V / MUTE / Ø oprite.
  - Cu mai multe surse selectate, le face pe toate.
  - Canalele care o folosesc rămân pe ea.
  - **Atenție:** oprește și 48V. Nu-l folosi pe un microfon cu condensator în
    timpul slujbei.

## Ce face (v12.8 — RENAME ENTRY în SHOW)

- **Dublu-clic pe numele unei scene** din SHOW o redenumește (`RENAME ENTRY`), ca
  în WING Edit.
  - Ce scrii după `~` e rândul mic, de exemplu `Laudă~cu orga`.
  - Un nume gol dă `INVALID NAME`, la fel la `CREATE SHOW`.
- **✕** spune acum și `THIS ACTION CANNOT BE UNDONE`.

## Ce face (v12.7 — pagina INPUT a busului ca în WING Edit)

- **BUS / MAIN / MTX → INPUT** are butoane rotative, ca la canal:
  - **TRIM** (−18…+18 dB) și **BAL** (−9…+9 dB, doar pe busuri stereo): rotiță,
    tras cu mausul, dublu-clic = 0;
  - **INVERT** (polaritatea).
- Dedesubt e **OUT DELAY** (v12.5), apoi DIRECT IN la matrice.

## Ce face (v12.6 — SHOW ca fișier: NEW / OPEN / SAVE / CLOSE SHOW)

- În **LIBRARY → Scenes**, deasupra listei: **NEW SHOW**, **OPEN SHOW**,
  **SAVE SHOW**, **CLOSE SHOW**, ca în WING Edit.
  - **SAVE SHOW** scrie toate scenele și snippet-urile într-un fișier
    `Nume.show.json`. Îl poți duce pe alt calculator.
  - **OPEN SHOW** aduce înapoi un show salvat. Scenele de acum sunt înlocuite.
  - **NEW SHOW** întreabă numele (`CREATE SHOW`) și pornește cu lista goală.
  - **CLOSE SHOW** golește lista.
- Lângă **SHOW** e numele show-ului. Cu galben și `*` înseamnă că ai scene
  schimbate de la ultimul SAVE SHOW / OPEN SHOW.
  - Atunci NEW / OPEN / CLOSE întreabă `THERE ARE UNSAVED CHANGES` /
    `THESE WILL BE LOST WHEN YOU OPEN A SHOW NOW`, cu **SAVE SHOW** înainte.
- Fișierul e al simulatorului (JSON), nu un show de pe consolă. Pe WING duci tot
  scena .snap (SAVE, sau ⇩ .snap pe un rând).

## Ce face (v12.5 — OUT DELAY pe busuri și numele din WING Edit în ROUTING / SOLO)

- **ROUTING**: grupurile au numele din WING Edit.
  - Intrări: `LOCAL IN`, `AUX IN`, `AES50 A/B/C`, `ST CONNECT`, `USB`, `CARD`,
    `MODULE`, `USB PLAYER`, `AES/EBU IN`, `USER SIGNAL`, `OSCILLATOR`.
  - Ieșiri: `LOCAL OUT`, `AUX OUT`, …, `AES/EBU OUT`.
- **OUT DELAY** pe BUS / MAIN / MTX (pagina INPUT a busului), ca în WING Edit.
  - Are **DELAY ON**, **DELAY** și **DLY MODE**: `M` (metri), `FT`, `MS`, `SMP`.
  - Înainte delay-ul se doar afișa; acum îl editezi, se aude și se scrie la
    EXPORT.
  - Dacă schimbi MODE, întârzierea rămâne aceeași, doar în altă unitate
    (12 m = 34,99 ms).
- **SETUP → Suprafață**: `EXCL SOLO`, `SOLO->SEL`, `SEL->SOLO`, `BUSSOF->SOLO`,
  `MUTEGROUP/SIP OVERRIDE`. Fac același lucru ca înainte (vezi v7.7 și v8.1).

## Ce face (v12.4 — SHOW cu întrebările din WING Edit)

- Rândurile din **SHOW** au butoanele **LOAD**, **UPDATE**, **RESTORE** și **✕**.
  Fiecare întreabă înainte, ca în WING Edit (nu mai e „apasă de două ori”):
  - **LOAD**: `LOAD SNAPSHOT` / `SELECTED (SCOPE) DATA WILL BE OVERWRITTEN`.
    Ce e SAFE și ce e în afara SCOPE rămân cum sunt acum.
    La snippet: `LOAD SNIPPET` / `SELECTED SETTINGS WILL BE RESTORED`.
  - **UPDATE**: `UPDATE SNAPSHOT` (sau `UPDATE SNIPPET` / `DATA WILL BE
    OVERWRITTEN`). Dacă rândul nu e scena chemată acum, apare și
    `THE SELECTED FILE IS DIFFERENT FROM THE ACTIVE FILE`.
  - **RESTORE** (nou): `RESTORE CONSOLE` / `ALL SETTINGS INCLUDING SAFES WILL BE
    RESTORED`. Aduce toată scena, și ce e SAFE, și ce e în afara SCOPE.
  - **✕**: `DELETE FILE` / `ARE YOU SURE?`.
- **SETUP → Consolă** are acum numele din WING Edit: `CONFIRM LIBRARY LOAD`,
  `CONFIRM LIBRARY UPDATE`, `SRC DISPLAY`, `ALWAYS SHOW ACTIVE SCENE`,
  `SHOW METER PAGE WHEN LOCKED`, `TOUCH FADER RES`, `FILE ORDER`.
- Cu `CONFIRM LIBRARY LOAD` / `UPDATE` oprite, LOAD și UPDATE merg fără
  întrebare. RESTORE și ✕ întreabă mereu.

## Ce face (v12.3 — INIT FADER LAYER în LAYER EDIT)

- **LAYER EDIT** are rândul **INIT**, ca în WING Edit: `CH 1-16`, `CH 17-32`,
  `CH 33-A8`, `CH 1-40`, `BUSES`, `MAIN`, `MTX`, `DCA`.
- Un clic întreabă `Initialize selection and set layer name to: …`.
  **YES** pune exact fâșiile acelea în strat și îi dă numele selecției.
- **DIN SCENĂ** aduce înapoi straturile din scena încărcată.

## Ce face (v12.2 — GATE / DYNAMICS MODEL cu întrebarea din WING Edit)

- Când schimbi modelul de **GATE** sau de **DYNAMICS** din pagină, apare
  `YOU WILL LOSE CURRENT SETTINGS!`, ca la EQ MODEL.
  - **YES**: modelul nou pornește de la valorile lui.
  - **CANCEL**: rămâne modelul vechi, cu setările lui.

## Ce face (v12.1 — CHANNEL COPY / INIT și erorile de LIBRARY din WING Edit)

- **COPY/INIT…** (lângă COPY / PASTE) deschide dialogul din WING Edit.
  - **COPY CHANNEL** pune setările fâșiei selectate pe mai multe fâșii odată.
    Ținte rapide: `CH 1-16`, `CH 17-32`, `CH 33-A8`, `CH 1-40`, `BUSES`, `MAIN`,
    `MTX`, `ALL`.
  - **INIT CHANNEL** pune țintele pe valorile de pornire: filtru, gate și dinamică
    oprite, EQ drept, fără inserturi, senduri oprite în afară de MAIN 1.
  - Amândouă se fac doar pe ce e aprins în **SCOPE**.
  - COPY merge doar pe fâșii de același fel (canale cu AUX, busuri cu mainuri și
    matrice); INIT merge pe toate.
  - Fără țintă: `PLEASE SELECT AT LEAST ONE TARGET`.
- **LIBRARY → LOAD** refuză, ca în WING Edit:
  - `PRESET LOAD FAILED` / `CHANNEL TYPE DOES NOT MATCH`: preset de canal pe un bus
    sau invers;
  - `PRESET LOAD FAILED` / `CHANNEL IS SAFE`: fâșia e SAFE în SHOW → SAFES;
  - `FX PRESET LOAD ERROR` / `FX ENGINE IS SAFE`: FX-ul e SAFE;
  - `FX PRESET LOAD ERROR` / `EFFECT CANNOT BE LOADED INTO SELECTED SLOT`: un FX
    PREMIUM în FX9–16.
- Ca să încarci totuși, oprește SAFES în SHOW.
- **Atenție:** în Multumirii sunt SAFE CH 1–7, 11, 12, 33, BUS 1–4, MAIN 1–4, MTX 6 și
  FX 11, 16.

## Ce face (v12.0 — UNSAVED CHANGES și întrebările la SNIPPETS)

- **LOAD** cu mixul schimbat de la ultimul LOAD sau SAVE: apare
  `THERE ARE UNSAVED CHANGES`, ca în WING Edit.
  - **CANCEL** rămâi pe scena de acum;
  - **SAVE NOW** face întâi `.snap`-ul nou (originalul rămâne), apoi alegi fișierul;
  - **LOAD** renunță la modificări.
- Fără modificări, LOAD deschide direct alegerea fișierului.
- **SNIPPETS**:
  - REC cu numele unui snippet care există deja: `SNIPPET EXISTS` /
    `OVERWRITE EXISTING SNIPPET?` (OVERWRITE sau SAVE AS NEW);
  - **CLEAR** în EDIT: `CLEAR SNIPPET DATA` / `ALL RECORDED PARAMETERS WILL BE REMOVED`.

## Ce face (v11.9 — MONO pe busuri și FEED CONFIGURATION complet)

- Pagina busului, matricei sau mainului are acum rândul **CONFIG**:
  - **MONO** (`busmono` din scenă) trece ruta între mono și stereo, și în sunet.
    Stereo are BAL și WIDTH, iar sendurile canalelor își refac PAN-ul.
  - EXPORT scrie `busmono`.
  - **MODE** arată modul busului din scenă (PRE / POST).
- La INPUT, MODE arată acum `STEREO` sau `MONO` după cum e ruta, nu „MONO (simulator)”.
- **FEED CONFIGURATION** are în plus opțiunile din WING Edit:
  - **FROM CH MUTE** la ON: sendul pornește doar la canalele care nu sunt pe mute;
  - **REVERSED** la PAN LINK: panul sendului e invers față de canal.

## Ce face (v11.8 — întrebările din WING Edit înainte să pierzi ceva)

- **EQ → RESET**: `RESET EQ SETTINGS?`. Benzile revin la valorile de pornire
  ale modelului; ON, modelul și MIX rămân. Merge și pe EQ-urile vintage.
- **EQ MODEL** schimbat din pagină: `YOU WILL LOSE CURRENT SETTINGS!`. Modelul nou
  pornește de la valorile lui, ca pe consolă.
- **FILTER → TOOL FILTER** schimbat: `YOU WILL LOSE CURRENT FILTER SETTINGS!`.
  Parametrii tool-ului vechi se scot din scenă; cel nou pornește de la zero.
- **ICON / COLOR**: când canalul e legat de sursă apare nota din WING Edit
  `* CUSTOMIZATION LINK IS ENABLED, ICON/COLOR SELECT ARE ASSIGNED TO THE SELECTED SOURCE`.
- **LAYERS → GOLEȘTE**: `Remove all channels from fader layer?`.
- **DCA / MUTE GROUP → SCOATE TOȚI**: `UNASSIGN GROUP?` / `UNASSIGN MUTE GROUP?` și
  `Remove all selected channels?`.
- **SHOW → STORE** cu numele unei scene care există deja: `SNAPSHOT EXISTS` /
  `OVERWRITE EXISTING SNAPSHOT?`, cu OVERWRITE sau SAVE AS NEW.
- La toate, **CANCEL** lasă totul cum era.

## Ce face (v11.7 — CUSTOMIZATION: SRC->CH, CH->SRC, LINK ALL)

- Pe pagina NAME a canalului (HOME → NAME), lângă LINK:
  - **SRC->CH**: canalul ia o dată numele, culoarea și iconița sursei, fără LINK.
  - **CH->SRC**: sursa ia o dată numele, culoarea și iconița canalului. Le văd
    toate canalele legate de ea.
  - **LINK ALL…**: ENABLE / DISABLE CUSTOMIZATION LINK `FOR ALL INPUT AND AUX
    CHANNELS`, cu întrebarea din WING Edit (`CUSTOMIZATION WILL BE COPIED FROM
    ACTIVE SOURCE`).

## Ce face (v11.6 — inserturile ca în WING Edit: REASSIGN și RESET)

- Pagina INSERT, fără FX: lista **SELECT FX PROCESSOR**. Fiecare FX arată unde
  e folosit (`CH 11 INSERT PRE`, `BUS 3 INSERT POST`) sau `- FREE -`.
- Dacă alegi un FX care e deja insert în alt loc, apare întrebarea din WING Edit:
  `FX PROCESSOR IN USE! WOULD YOU LIKE TO REASSIGN IT?` /
  `FX WILL BE REMOVED FROM CH 11 INSERT PRE`.
  - **YES** îl mută;
  - **CANCEL** îl lasă unde era (înainte se muta fără să întrebe).
- **RESET** pe pagina FX-ului (`RESET FX PROCESSOR` / `ARE YOU SURE?`):
  parametrii revin la valorile din WING Edit, modelul rămâne.

## Ce face (v11.5 — FEED CONFIGURATION și VECTOR SCOPE, ca în WING Edit)

- **FEED CONFIGURATION** pe busuri și matrice (pagina MAIN a busului): fereastra
  `BUS 5 FEED CONFIGURATION`, ca în WING Edit.
  - Alegi canalele (CH 1–40, AUX 1–8, **ALL CH**, **CU SEND** = cele care
    trimit deja) și le setezi deodată sendul spre bus:
    - **ON**: SET OFF / SET ON;
    - **LEVEL**: -oo / -10 / 0 dB / **FROM CH FDR** (nivelul faderului canalului);
    - **TAP**: PRE / POST / GRP;
    - **IGNORE CHANNEL MUTE**: sendul PRE trece și pe mute;
    - **PAN LINK** (pe busurile stereo).
  - KEEP lasă setarea cum e. **APPLY** pune totul, **CANCEL** nu schimbă nimic.
- **VECTOR SCOPE** pe METERS → SCOPE (goniometru):
  - mono = linie verticală, stânga / dreapta pe diagonale, antifază = linie
    orizontală;
  - dedesubt bara **CORRELATION** (-1 roșu … +1 verde).
- EXPORT: un send salvat în scenă ca ON la -oo, ridicat și apoi oprit, iese
  acum în .snap ca OFF. Înainte ieșea ON, la nivelul nou.

## Ce face (v11.4 — LIBRARY cu inserturi ca în WING Edit)

- **LOAD** pe un preset de canal (HOME → LIBRARY, cu INSERTS în SCOPE) deschide
  fereastra **LOAD CHANNEL**, cu textele din WING Edit:
  - `INSERT FX7 WILL BE UPDATED`: FX-ul din preset (model + parametri) intră în
    slotul insertului. Dacă insertul n-are slot, primește slotul din preset.
  - `FX ENGINE IN USE`: slotul din preset e insert pe alt canal, așa că acel
    insert nu se încarcă și celălalt canal rămâne neatins.
  - `PRE FX 7  GEQ WILL BE REMOVED`: dacă presetul n-are FX pe acel insert, FX-ul
    de pe canal se scoate.
  - **CANCEL** lasă totul cum era. Fără inserturi afectate, LOAD merge direct.
- **SAVE** cu un nume care există deja: `PRESET EXISTS` /
  `OVERWRITE EXISTING PRESET?` (înainte se adăuga un duplicat).
- **LOAD pe FX** (LIBRARY → FX presets) peste un FX folosit ca insert:
  fereastra **LOAD FX PRESET** cu `INSERT FXk WILL BE UPDATED`.
- EQ-urile vintage de canal (Soul Analogue, Even 88, Even 84, Fortissimo 110,
  Pulsar) pornesc cu valorile din WING Edit (ex. Pulsar CPS 30 Hz, KCS 10k,
  ATTEN SEL 20k; Even 84 LF 35 Hz, HF 16k).

## Ce face (v11.3 — FX-urile cu cheile și valorile din WING Edit)

- Am comparat toate cele 64 de modele FX cu WING Edit 3.3.3 (și cu scenele
  tale) și am corectat cheile greșite. Unde erau greșite, butonul nu
  schimba sunetul și nu citea valoarea din scenă:
  - GATED / REVERSE `hsf`, ST-DL `offs`, BBD DELAY `fb`, BLUE PLATE `mspd`,
    VSS3 `rvwid`, VELVET IMAGER `g`, SPEAKER MANAGER `invert` și `deqthr`,
    PITCH FIX `sw_c` … `sw_b`, ANGEL `bot`.
  - butoane care lipseau: **DRIVE** la Rack Amp, **PRESENCE** la UK Rock și
    Angel.
- Când alegi un model FX, valorile de pornire sunt cele din WING Edit (ex.
  Hall: PRE DLY 50 ms, DECAY 1,57 s; Stereo Delay 333 ms, feedback 35 %;
  C5-Combinator THRESHOLD 0, AUTO REL și SBC pornite).
- Domenii lărgite unde WING Edit pornește în afara lor (ex. MOOD FILTER MIX
  și LFO 0–100 %, DEL/REV FEED HC până la 20 kHz).
- BBD / TAPE / OILCAN DELAY: ecoul se stinge la feedback sub 100 %; înainte
  creștea singur de la ~70 % în sus.

## Ce face (v11.2 — modelele noi de dinamică din firmware 3.1 / 3.3)

- Codurile și parametrii lor sunt luați din WING Edit 3.3.3, deci scenele
  care le folosesc se încarcă, se aud și se salvează cu aceleași chei:
  - **WING Dual Dynamic EQ** (`DEQ2`, lista GATE): două benzi de EQ dinamic,
    fiecare cu detector, prag, ratio, attack / release, gain, freq și Q.
  - **Even 88 Comp** (`E88C`): compresorul consolei 88RS, cu THR −20,
    ATTACK FAST / SLOW și KNEE SOFT / HARD.
  - **LMT Compressor** (`LMT`): compresor foarte rapid („Listen Mic”), plus
    modelare de transiente (TRANS ON, TRANSIENTS, T SPEED, T GAIN).
  - **One Knob Comp** (`ONEC`): un singur buton (AMOUNT) și AUTO GAIN.
  - **Three Band Comp** (`3CMP`): trei benzi despărțite la LO/MID F și
    MID/HI F, fiecare cu compresorul și gain-ul ei; LED-uri de reducere pe
    fiecare bandă.
- Fiecare are panoul lui, toți parametrii în rândul de jos și o explicație.
- Sunetul e modelat (ca la celelalte modele), nu DSP-ul exact Behringer.

## Ce face (v11.1 — cheile și valorile implicite ca în WING Edit)

- Am comparat parametrii tuturor modelelor de gate și compresor cu WING Edit
  3.3.3 și am corectat ce era diferit:
  - cheile: No-Stressor `out` (nu `ou`), PIA2250 `type` (nu `Type`),
    BDX 160 `comp` (nu `ratio`). Scenele salvate cu cheile vechi se aud la
    fel ca înainte.
  - parametri care lipseau: **WARMTH MIX** la Soul Warmth Pre și **COMP GAIN**
    la Even Comp/Lim.
  - LIMITER-ul de la Draw More Comp e pe scara WING, 0…+20 dBu.
  - valorile implicite când alegi un model (ex. Ducker prag −20 dB, attack
    100 ms; 76 Limiter Amp INPUT −30, OUTPUT −27, RATIO 8; LA Leveler GAIN 40,
    PEAK 20).
- Un model din celălalt slot (ex. BDX 560 în GATE) își păstrează panoul.

## Ce face (v11.0 — setările de suprafață din scenă au efect)

- Setările de suprafață din SETUP (din scenă, `ce_data/cfg` și `ce_globals`)
  nu mai sunt doar citite și salvate, ci schimbă și simulatorul, ca pe WING:
  - **LAYER LINK L/C și C/R**: când alegi un strat pe o secțiune, secțiunea
    legată trece pe același strat. Cu amândouă pornite, L, C și R se mișcă
    împreună.
  - **AUTO SELECT L / C / R**: stratul nou selectează prima fâșie care se
    vede în el.
  - **TOUCH FADER SELECT**: atingi faderul unei fâșii și fâșia se
    selectează (fără să dai clic pe nume).
- Bara de stare spune ce a făcut LAYER LINK / AUTO SELECT.

## Ce face (v10.9 — mai multe surse deodată în ROUTING, ca în firmware 3.1)

- În **ROUTING → INPUTS** poți selecta mai multe surse deodată:
  - SHIFT-clic: de la sursa aleasă până la cea pe care dai clic;
  - CMD-clic (CTRL pe Windows): adaugi sau scoți o sursă;
  - tragi cu mouse-ul peste ele.
- Ce schimbi se aplică pe toate cele selectate: CULOARE, ICONIȚA, MODE,
  MUTE, Ø, GAIN, 48V, RCV CUST și HA REMOTE.
  - NUMELE și TAGS rămân ale fiecărei surse, deci nu apar la selecția
    multiplă.
  - „doar A3” sau un clic simplu te întoarce la o singură sursă.
- Totul intră în SAVE, ca la o singură sursă.

## Ce face (v10.8 — dinamica în ambele sloturi, ca în firmware 3.1)

- Ca pe WING cu firmware 3.1, **orice model de gate sau compresor merge în
  ambele sloturi**. De exemplu un compresor în slotul GATE (două compresoare
  unul după altul) sau un de-esser în slotul DYNAMICS.
  - Lista de modele a fiecărui slot are întâi modelele lui, apoi pe ale
    celuilalt slot.
  - Scenele salvate așa se aud corect. Elias1 are pe CH28 un BDX 560 în slotul
    GATE; înainte apărea greșit ca WING Gate.
- **AUX 1–8 au toată lista de dinamică**, nu doar PSE/LA COMBO.
- Un model pe care simulatorul nu-l are apare cu numele lui și „necunoscut”,
  nu deghizat în alt model. E ocolit (semnalul trece neprocesat) și la SAVE
  rămâne exact cum era.
  - Modelele noi din 3.1 / 3.3 au venit în v11.2 (vezi mai sus).

## Ce face (v10.7 — fiecare FX are ecranul lui)

- Pe pagina EFFECTS, **fiecare din cele 64 de modele FX are graficul lui**,
  ca în WING Edit. Înainte, unele arătau doar metrele IN / OUT. Acum:
  - **modulațiile** (CHORUS, FLANGER, PHASER, TREMOLO / PANNER, DIMENSION,
    ROTARY): LFO-ul pe L și R (HORN / DRUM la rotary), cu viteza, faza și
    forma undei;
  - **PITCH, DUAL PITCH, DOUBLE VOCAL**: vocile pe axa de semitonuri (sau
    cenți), cu delay, pan și nivel;
  - **amplificatoarele** (UK ROCK, ANGEL, JAZZ CLEAN, DELUXE, RACK AMP):
    fața aparatului, cu butoanele și CABINET;
  - **EXCITER, ENHANCER, PSYCHO BASS, SUB, SUB MONSTER**: curba și banda pe
    care lucrează;
  - **MOOD FILTER**: curba filtrului și cât o mișcă ENV / LFO;
  - **LIMITER**: curba intrare → ieșire, cu plafonul și GR;
  - **DE-ESSER**: benzile de sibilante (FEMALE / MALE) și cât taie acum;
  - **TAPE**: curba de saturație;
  - **VELVET IMAGER**: lățimea câmpului stereo;
  - **EXT**: drumul insertului spre aparatul extern și înapoi.
- Pe pagina INSERT, un slot FX gol scrie doar „gol”; explicația e în tooltip.
  Înainte, eticheta lungă era tăiată.

## Ce face (v10.6 — sendurile busurilor ca pe WING: bus → bus, MAIN cu PRE)

- **Pagina MAIN a unui bus, main sau matrice** arată ca la canale:
  - PAN (BAL pe stereo) și WIDTH;
  - pe un bus: M1–M4, MX1–MX8 și B1–B16 (fără el însuși);
  - pe un main: MX1–MX8.
  - Fiecare send are ON, PRE / POST și LEVEL.
- **Bus → bus** (send/1..16 din scenă) se citește corect și se aude.
  - Înainte, aceste senduri erau citite greșit ca senduri spre matrice.
  - O buclă bus A ↔ bus B nu taie sunetul.
- **ON e separat de nivel**, ca pe WING: un send oprit își păstrează nivelul,
  iar ON îl pornește de unde era.
- Bus → MAIN are și **PRE**.
- Totul intră în SAVE (send / main: on, lvl, pre) și în COPY / PASTE cu
  SENDS. CC SEND merge și pe bus → bus.

## Ce face (v10.5 — BAL pe busuri / mainuri / matrice; graficele FX la mărimea reală)

- **BAL** (in.set/bal, −9…+9 dB) pe intrarea unui bus, main sau matrice
  stereo, ca la canale. O parte scade, cealaltă rămâne.
  - Se citește din scenă și se reglează pe pagina INPUT a rutei.
  - Intră în SAVE și în COPY / PASTE cu INPUT (împreună cu TRIM și Ø).
- Graficul unui FX (de ex. V-REV) se desenează la mărimea reală, chiar dacă
  pagina era ascunsă când s-a deschis. Înainte ieșea întins și neclar.
- Lista „Ce NU face” e la zi: sidechain-ul din alt canal, modelele de EQ,
  straturile L / C / R și toate FX-urile sunt deja făcute.

## Ce face (v10.4 — ecranul DCA / MUTE GROUPS)

- **DCA / MUTE GROUPS** au un ecran al lor, ca pe WING. Îl deschizi așa:
  - clic pe scribble-ul unei fâșii DCA;
  - EDIT lângă DCA sau MUTE GROUP, pe pagina MAIN a canalului;
  - butonul CC PAGE MGRP.
- Ce faci în el:
  - alegi DCA 1–16 sau MUTE GROUP 1–8;
  - schimbi NAME, culoarea (1–12), ICONIȚA, LED, MUTE și SPILL;
  - bifezi membrii: CH 1–40, AUX 1–8, BUS 1–16, MAIN 1–4, MTX 1–8.
    SCOATE TOȚI golește grupul.
- Totul intră în SAVE: numele, culoarea, iconița și LED-ul în `dca` / `mgrp`,
  iar membrii ca tag-uri #D și #M pe fâșii.

## Ce face (v10.3 — SETUP pe tab-uri)

- **SETUP** e împărțit pe tab-uri, ca în WING Edit:
  - GENERAL: simulatorul și setările consolei;
  - MONITOR: Monitor / Solo și Talkback;
  - METERS;
  - SURFACE;
  - CUSTOM CONTROLS;
  - USB / 2TRK: recorderul și playerul.
- Butoanele CC PAGE (CUSTCTL, MON, 2TRK, MGRP) și ✎ de pe panoul CC
  deschid direct tab-ul potrivit.

## Ce face (v10.2 — SNIPPETS: ADD / REMOVE ITEMS)

- Un snippet din LIBRARY → Scenes are acum **EDIT**, ca ADD ITEMS /
  REMOVE ITEMS pe WING.
  - Vezi lista parametrilor din snippet. **✕** scoate un parametru.
  - **+ ADD ITEM** adaugă un parametru al fâșiei selectate (mute, fdr, eq,
    dyn, send, main …) sau toată fâșia, cu valoarea de acum.
- LOAD sau GO pune apoi doar parametrii din listă.

## Ce face (v10.1 — SCOPE pe fiecare scenă)

- **SCOPE** pe fiecare scenă din LIBRARY → Scenes, ca pe WING: alegi ce
  aduce scena la RECALL.
  - **Galben** = se încarcă. **Gri** = rămâne cum e acum, ca un SAFE doar
    pentru scena asta.
  - Pe fâșii: CH, AUX, BUS, MAIN, MTX, DCA, MUTE GRP, FX.
  - Mai sunt SOURCE, OUTPUT, AREA (straturile), CUSTOM (paginile CC) și
    SETUP.
- **CONTENTS** (portocaliu), pentru fâșiile din scope:
  - CUST: nume, culoare, iconiță, LED;
  - TAGS;
  - CONN: sursa MAIN / ALT;
  - IN: TRIM, BAL, Ø;
  - FILTER, DELAY, GATE, DYN;
  - PRE / POST: FX-ul pe insert;
  - EQ, PAN;
  - MAIN (M1–M4) și SEND (B1–B16, X1–X8);
  - FDR, MUTE;
  - CONFIG: ordinea procesării, tap point, busul de solo.
- Butonul SCOPE devine portocaliu când scena nu aduce tot. ALL / NONE
  pornesc sau opresc tot.
- La RECALL se aplică întâi SCOPE-ul scenei, apoi SAFES (care sunt
  globale). Mesajul spune ce a rămas în afara SCOPE.

## Ce face (v10.0 — SHOW: tag-uri, GO / NEXT / PREV, SCENE RECALL pe CC; preset SOURCE)

- **EDIT TAG:** fiecare scenă din LIBRARY → Scenes are un câmp „#”, unde
  pui un tag de la #1 la #16384. Tag-ul apare înaintea numelui.
  - Dacă mai multe scene au același tag, se cheamă prima din listă, ca pe
    WING.
- **Bara SHOW CONTROL** deasupra listei:
  - ◀ PREV / NEXT ▶ mută cursorul;
  - GO cheamă scena de sub cursor;
  - GOPREV / GONEXT cheamă direct scena dinainte / de după cea curentă;
  - bara arată „ACUM: …” și „GO → n · …”.
- **RECALL pe un rând sare la scena aceea.** Ea devine cea curentă, iar
  GO trece la următoarea, ca pe WING.
- **CUSTOM CONTROLS:**
  - un buton **SCENES (SCENE RECALL)** cu numele „#7” (sau „#7 Cântare”)
    cheamă scena cu tag-ul #7 și se aprinde cât e ea cea curentă;
  - un buton **SHOWCTL** cu numele GO, NEXT, PREV, GONEXT, GOPREV sau UNDO
    face comanda aceea;
  - fără un astfel de nume, butoanele doar deschid LIBRARY.
- **LIBRARY → preset / PASTE → SOURCE (GAIN / 48V)** (`conn` pe WING):
  - pune gain-ul și 48V din preset pe sursa canalului;
  - e oprit implicit, pentru că schimbă sursa pentru toate canalele care
    o folosesc.

## Ce face (v9.9 — MIX VIEW)

- **MIXVIEW** are acum două tab-uri, ca pe WING: **MIX VIEW** și
  **SENDS**. SENDS e vederea „sends on faders” de dinainte.
- **MIX VIEW** arată toată procesarea pentru o grupă de fâșii: CH 1–16,
  CH 17–32, CH 33–40, AUX, BUS 1–8, BUS 9–16 sau MAIN | MTX.
- Pe fiecare coloană vezi:
  - numele;
  - INPUT: sursa, gain, 48V, Ø, TRIM;
  - FILTER: LC / HC / TILT;
  - GATE, EQ și DYNAMICS, cu graficele mici;
  - INSERT 1 / 2 (FX sau AUTOMIX);
  - câte senduri sunt active;
  - PAN, FADER, MUTE și SOLO.
- Clic pe un bloc deschide fâșia pe pagina lui, ca atingerea blocului pe
  consolă. Tot ce schimbi se vede imediat.
- CUSTOM CONTROLS: PAGE MIXV și FDRV deschid MIX VIEW, iar SENDV deschide
  SENDS.
- BUS SOF → SOLO lucrează doar în tab-ul SENDS.

## Ce face (v9.8 — METERS: toate fâșiile, cu gain reduction)

- **METERS** arată toate fâșiile, pe grupe, ca pe WING: CANALE, AUX,
  BUSURI, MAIN și MATRICE.
- Fiecare metru folosește tap-ul ales în SETUP → METERS PAGE (PRE / POST).
  Lângă el sunt două benzi de gain reduction:
  - **D** (galben) = dinamica;
  - **G** (albastru) = gate-ul, doar la canale.
- Clic pe un metru deschide fâșia aceea în HOME.

## Ce face (v9.7 — INSERT: lista sloturilor FX, cine ține fiecare FX)

- **INSERT gol:** sub mesaj apar cele 16 sloturi FX, cu modelul și cine
  le ține (ex. „la MTX7 Reverb Send · POST”), ca pe WING.
  - Clic pe un slot îl pune pe insert. Dacă era la alt insert, e mutat
    aici, pentru că un FX stă într-un singur loc.
  - Dacă slotul e gol, alegi modelul după.
- **EFFECTS și INSERT → STATUS** știu de la încărcarea scenei cine ține
  fiecare FX, fără să pornești audio. Înainte arătau „nefolosit” până la
  ▶ Ascultă mixul.

## Ce face (v9.6 — SNIPPETS și STATUS pe inserturi)

- **SNIPPETS (LIBRARY → Scenes → ● REC SNIP):**
  - apeși REC, schimbi ce vrei (un fader, un mute, EQ-ul unei voci …) și
    apeși STOP;
  - snippet-ul ține minte doar parametrii schimbați, ca pe WING;
  - stă în lista de scene cu eticheta SNIP. RECALL sau GO din SHOW pune
    doar acei parametri peste mixul de acum, iar restul rămâne cum e;
  - SAFES se aplică și aici. Mesajul spune câți parametri au fost opriți;
  - **UPDATE** păstrează aceiași parametri, cu valorile de acum;
  - **⇩ .snip** descarcă snippet-ul. UNDO RECALL merge și după un
    snippet.
- **INSERT → STATUS** pe fiecare insert, ca `$stat` pe WING:
  - **OK** = FX-ul e legat (+32 de eșantioane);
  - **N/A** = slotul e la alt insert sau e gol, deci nu se aude;
  - **–** = niciun FX.

## Ce face (v9.5 — TAGS pe canale și busuri)

- **HOME → NAME → TAGS:** tag-urile tale pe canal, AUX, bus, main sau
  matrice (`tags`, până la 80 de caractere, ex. „Cor,Sopran”).
- DCA-urile (`#D…`) și mute group-urile (`#M…`) nu se scriu aici: se pun
  din locurile lor. Dacă scrii unul aici, câmpul îl scoate.
- La EXPORT tag-urile tale se pun lângă DCA-uri și mute groups. Un canal
  neatins rămâne exact cum era în fișier.

## Ce face (v9.4 — SOURCES: toate setările sursei, ca în WING Edit)

- **ROUTING → INPUTS:** clic pe o sursă (LCL, AES50 A / B / C …).
  Pe lângă nume, MODE, MUTE și Ø, acum se editează și:
  - **CULOAREA** și **ICONIȚA** sursei. Canalele legate (LINK) le iau
    imediat, ca pe consolă;
  - **TAGS** (până la 80 de caractere, ex. „Cor,Sopran”);
  - **GAIN** (−3 … +45,5 dB) și **48V** pe intrările cu preamp;
  - **HA REMOTE** (OFF / AES A / B / C) și **RCV CUST** (`rmt`, `rcvc`).
- Iconița sursei apare și în colțul plăcuței din grilă.
- Toate se scriu la EXPORT în `io/in/…`.

## Ce face (v9.3 — MAIN / ALT ca pe WING: OVERRIDE și AUTO)

- **ROUTING → OVERRIDE** (`io/autoaltovr`, GLOBAL INPUT SELECT OVERRIDE):
  - **pornit:** ALT SW mută toate canalele pe MAIN sau pe ALT odată;
  - **oprit:** fiecare canal își păstrează butonul ALT, iar ALT SW mută
    doar canalele puse pe **AUTO**.
- **INPUT pe canal → AUTO** (`in/set/srcauto`): canalul urmează ALT SW.
  - În ROUTING, ALT are o dungă portocalie pe canalele pe AUTO.
  - Cu OVERRIDE pornit, ALT și AUTO sunt estompate, pentru că decide
    comutatorul global.
- **SETUP → Consolă → SISTEM** are și HA REMOTE și CUSTOM SYNC pe
  AES50 A / B / C (`ae_globals/harmt`, `custsync`).
- Toate se scriu la EXPORT.

## Ce face (v9.2 — straturile consolei: LEFT, CENTER, RIGHT)

- Deasupra butoanelor de straturi din stânga jos sunt tab-urile
  **WE / L / C / R**:
  - **WE** = straturile WING Edit (`wedit_layer`), ca până acum;
  - **L / C / R** = straturile secțiunilor de fadere ale consolei
    (`ce_data/layer`): LEFT are 12 fadere, CENTER 8, RIGHT 4.
  - Apar și COMPACT, RACK, EXTERN, VIRTUAL, dacă au ceva în ele.
- Clic pe un strat de consolă îl pune în bancă și îl face stratul aprins al
  secțiunii (`sel`), ca pe consolă. Stratul aprins în scenă are o dungă
  verde.
- Fâșiile care nu încap pe faderele consolei sunt estompate. Contează de
  unde începe stratul (`ofs`), de exemplu CENTER · BUSES cu ofs 4 arată
  BUS 5–12.
- **LAYER EDIT** editează și straturile consolei: le alegi din lista
  „CONSOLĂ · LEFT / CENTER / RIGHT”, le schimbi numele și fâșiile, iar
  DIN SCENĂ le pune înapoi. Numărul de straturi al consolei e fix, așa că
  STRAT NOU și ȘTERGE sunt doar pentru WE.
- **EXPORT** scrie stratul aprins, numele, `ofs` și fâșiile schimbate în
  `ce_data/layer`.

## Ce face (v9.1 — GLOBAL SAFES complete: AREA, CUSTOM, SETUP)

- Pe lângă canale, AUX-uri, busuri, mainuri, matrice, DCA-uri, mute
  groups, FX-uri, surse și ieșiri, SAFES (LIBRARY → Scenes) are și:
  - **AREA:** straturile fiecărei secțiuni de fadere, LEFT 1–7,
    CENTER 1–6, RIGHT 1–7, plus COMPACT, RACK, EXTERN, VIRTUAL
    (`ce_data/layer`);
  - **CUSTOM:** cele 31 de pagini CUSTOM CONTROLS: GPIO, USER, DAW 1–4,
    P1–P16, U1–U4, MM, D1–D4 (`ce_data/user`);
  - **SETUP:** CONFIG (`cfg`), REMOTE (MIDI / DAW / OSC) și GPIO.
- La RECALL sau GO, ce e SAFE rămâne cum e acum, ca pe WING. Mesajul spune
  ce a rămas pe loc.
- **GLOBAL SAFES** din antetul Scenes se face roșu când e pus cel puțin un
  SAFE și arată câte sunt.
- SOURCE și OUTPUT au acum toate grupurile de porturi (LCL, AUX, A, B, C,
  SC, USB …), nu doar cele cu SAFE.
- Totul se scrie la EXPORT în `ce_data/safes`.

## Ce face (v9.0 — USB AUDIO, SC CONFIG și DOUBLE CLICK SELECT)

- **USB AUDIO** (SETUP → Consolă → SISTEM, `usbacfg`): 2/2, 8/8, 16/16,
  32/32 sau 48/48. ROUTING-ul arată câte porturi USB are consola, la
  intrări și la ieșiri, ca pe WING.
- **SC CONFIG** (`sccfg`): împarte cele 32 de canale StageConnect, de
  exemplu 24/8 = 24 de intrări și 8 ieșiri. AUTO = toate.
- **DOUBLE CLICK SELECT** (`cfg/seldblclick`):
  - **HOME:** dublu-clic pe o fâșie deschide pagina HOME a canalului;
  - **BUSFX:** dublu-clic pe un bus, main sau matrice cu FX pe insert
    deschide FX-ul lui în EFFECTS;
  - **OFF:** dublu-clicul nu face nimic în plus.
- Toate se scriu la EXPORT.

## Ce face (v8.9 — iconițele WING și scena exact cum e salvată)

- **Iconițele:** canalele, AUX-urile, busurile, matricele, mainurile și
  DCA-urile își iau iconița din scenă (`icon`, numerele 0–614 din
  Remote Protocols). Iconița apare:
  - pe fâșiile de fadere, lângă numărul canalului;
  - în antetul canalului.
- **Desenul iconițelor:** WING are 125 de iconițe în 7 categorii (general,
  voci, tobe, corzi și suflători, clape, boxe, speciale). Desenele lor nu
  sunt publice, așa că aici fiecare categorie are semnul ei. Numărul arată
  exact ce iconiță e pe consolă.
- **HOME → ICON / COLOR:** alegi iconița sub cele 12 culori.
- **LINK:** pe un canal legat, iconița vine de la sursă, ca numele și
  culoarea. Dacă o schimbi, se schimbă în sursă.
- **EXPORT:** iconița se scrie în `ch/aux/bus/main/mtx/N/icon` sau în
  `io/in/…/icon`, pentru canalele legate.
- **Scena se încarcă exact cum e salvată:** presetul implicit e acum
  **Actual**, ca în WING Edit. **Rețeta** se alege doar cu butonul ei.

## Ce face (v8.8 — latența inserturilor și Show Control)

- **Latența inserturilor:** un FX pus pe insert întârzie semnalul cu 32 de
  eșantioane (0,66 ms la 48 kHz), ca pe WING. Semnalul merge la DSP-ul de FX
  și înapoi, așa că fazele dintre căi paralele se aud ca pe consolă.
- **SHOW (CUSTOM CONTROLS → SHOW):**
  - **GO** cheamă scena aleasă și mută cursorul pe următoarea, deci GO, GO,
    GO trece prin slujbă;
  - scena chemată acum e marcată cu verde în LIBRARY;
  - un clic pe numele unei scene o alege pentru GO.
- **Numele de scenă „Nume~explicație”:** partea de după `~` apare pe un
  rând mic, ca pe consolă.

## Ce face (v8.7 — encoderul fâșiei: GAIN, GATE, COMP, FILT, F1–F3, PAN)

- Bara de sub numele fiecărei fâșii e encoderul de deasupra fader-ului.
  Cele 8 butoane din panoul CUSTOM CONTROLS (`user/cmode`) aleg ce schimbă:
  - **GAIN**: gain-ul preamp-ului sursei; se scrie la EXPORT în io/in;
  - **GATE**: pragul gate-ului;
  - **COMP**: pragul compresorului (PEAK REDUCTION la modelele LA);
  - **FILT**: frecvența LOW CUT;
  - **F1–F3**: sendul spre busul sau matricea din `user/cuser` (se aleg în
    SETUP → Custom Controls);
  - **PAN**: pan-ul, ca până acum.
- Tragi stânga-dreapta; dublu-clic dă valoarea implicită. Bara e
  estompată când blocul e oprit.
- GPIO 1–4 (mod TGL / IN / OUT și starea) se văd în SETUP → Custom
  Controls → GPIO. Butoanele GPIO le schimbă starea. Totul se scrie la
  EXPORT.

## Ce face (v8.6 — CUSTOM CONTROLS: encoderele și butoanele utilizatorului)

- Tot ce e în `ce_data.user` se citește din scenă:
  - cele 16 pagini USER, fiecare cu 4 encodere și 8 butoane, culoare și LED
    pe fiecare coloană;
  - butoanele USER LAYER, GPIO și DAW 1–4;
  - modul panoului și pagina aleasă.
- Un panou nou, **CUSTOM CONTROLS**, stă în dreapta, sub monitor. Arată ce
  arată consola deasupra roții:
  - **USER**: pagina aleasă. În Multumirii: Reverb, Delay, Laptop și Server
    pe encodere, MUTE pe butoanele de sus, TAP pe FX5 și MUTE pe DCA „FX”
    jos;
  - **2TRK**: USB player și recorder;
  - **WLIVE**: cardul SD (play, pauză, stop, markeri, poziție);
  - **MGRP**: mute group-urile (panoul de până acum s-a mutat aici);
  - **SHOW**: ◀ / GO / ▶ prin scenele din LIBRARY.
- Encoderele: tragi în sus sau în jos, sau rotița mouse-ului; dublu-clic dă
  valoarea implicită. Pot controla:
  - FDR, PAN, DCA;
  - SEND de pe fâșia selectată sau de pe un canal anume;
  - orice parametru FX, după numărul din protocol (41 = MIX);
  - PHONES și SPEAKERS;
  - luminile;
  - poziția și markerii de pe card.
- Butoanele fac ce fac pe consolă:
  - MUTE, SOLO, INS1 / INS2, MUTE GROUP, MUTE pe DCA;
  - SPILL pe DCA;
  - FX PAR: comutare, iar pe timpul unui delay e TAP;
  - pagini de canal și ecrane, straturi;
  - talkback, ALT SRC, DIM / MONO / FLIP / MUTE pe monitor;
  - fader la −oo, −10 sau 0 dB; canalul anterior sau următor;
  - CC BANK;
  - transport USB și SD, markeri.
- DAW, MIDI și GPIO se aprind și se țin în scenă, dar offline nu pleacă
  nicăieri.
- **SETUP → Custom Controls** schimbă pentru fiecare control numele, modul și
  ținta (canal 1–76, DCA, bus, FX, parametru …), plus culoarea și LED-ul
  coloanei. Se scrie la EXPORT doar ce ai schimbat.

## Ce face (v8.5 — LED: lumina scribble-ului)

- Lumina scribble-ului (`led`) se citește din scenă pentru canale, AUX,
  busuri, matrice, mainuri și DCA.
- Când e stinsă, fâșia e neagră, cu numele în culoarea ei, ca pe consolă.
  În Multumirii sunt așa CH40 și DCA 5–15.
- Butonul **LED**, lângă LINK, o aprinde sau o stinge. Schimbarea se scrie
  la EXPORT.

## Ce face (v8.4 — SETUP → Consolă: toate setările rămase din scenă)

- Un card nou, **Consolă**, cu 70 de setări citite din scenă și scrise la
  EXPORT (doar cele schimbate, cu tipul din fișier):
  - **ECRAN** (`ce_globals`): CONFIRM LOAD / UPDATE, SOURCE ON SCRIBBLE,
    FADER RES / SPEED, MOUSE SPEED, TAP FLASH, FILE SORT …;
  - **SUPRAFAȚĂ**: DOUBLE CLICK SELECT, SCREEN FOLLOWS STRIP, LAYER LINK,
    AUTO SELECT …;
  - **SENDS ON FADER**, **COMPACT / RACK**;
  - **LUMINI**: toate intensitățile;
  - **MIDI**, **DAW**, **OSC**;
  - **SISTEM** (`ae_globals`): CLOCK RATE / SRC, MUTE AT STARTUP, USB
    AUDIO, SC CONFIG.
- Câteva schimbă și simulatorul:
  - **CONFIRM LIBRARY LOAD**: oprit, LOAD cheamă scena fără întrebare;
  - **CONFIRM LIBRARY UPDATE**: oprit, UPDATE suprascrie fără întrebare;
  - **SRC DISPLAY**: fâșia arată și sursa, de exemplu `CH1 · A1`;
  - **MOUSE SPEED**: cât de repede se rotesc butoanele când le tragi.

## Ce face (v8.3 — SCOPE și MAIN LINK)

- **METERS → SCOPE**: osciloscopul consolei (`cfg/mtr/scopesrc`,
  `scopetap`).
  - SOURCE folosește aceeași numerotare ca RTA-ul: canalul selectat, CH,
    AUX, BUS, MAIN, MTX.
  - TAP poate fi: IN, POST, FILT, PREEQ, POSTEQ, PREFDR, GATEK, DYNK,
    DYNXO, PRETAP, SOLO, MON.PH, MON.SPK.
  - Stânga se vede verde, dreapta albastru.
  - TIME: 5–100 ms. TRIG (pe trecerea prin zero) ține unda pe loc, HOLD
    îngheață ecranul.
  - Vârful se afișează în dBFS.
- **SETUP → Surface → MAIN LINK** (`cfg/mainlink`: OFF / 2 / 2-3 / 2-4):
  - mainurile legate merg cu MAIN 1, și invers;
  - faderul se mișcă relativ, deci diferența dintre ele rămâne;
  - MUTE-ul se aplică pe toate.
- Ambele se citesc din scenă și se scriu la EXPORT.

## Ce face (v8.2 — toți parametrii FX se aud)

Parametrii care până acum erau doar afișați se aud și ei:

- **Vintage Reverb**: TRANS, transformatoarele de intrare ale aparatului
  original. Saturează blând pe joase și îngustează puțin banda.
- **Combinator**: SBC (Spectral Balance Control). Echilibrează automat
  benzile, iar SBC e viteza (0 lent … 10 rapid).
- **Exciter**: ZERO FILL, care face mai blândă panta filtrului din
  sidechain.
- **Graphic EQ**: TYPE TRUE compensează suprapunerea benzilor vecine, ca
  TruEQ, iar curba e exact poziția faderelor.
- **VSS3**:
  - ER TYPE (24 de modele de reflexii), ER POS (NEAR / DIST), ER BAL,
    ER LO CUT, ER COLOR;
  - REV TYPE, REV BAL, HI SOFT, MOD TYPE;
  - decay pe 4 benzi, cu MID XOVER.
- **Vintage Room**: ER DLY L / R separat și ADD (reflexiile intră și în
  coadă).
- Au rămas nesimulate doar:
  - comenzile de preset ale VSS3 (lista de preseturi nu e în scenă);
  - POS la Speaker Manager (sensul lui nu e documentat);
  - EXT (procesor extern).

## Ce face (v8.1 — MUTE OVERRIDE și BUS SOF → SOLO)

- **SETUP → Surface** are două setări noi din scenă (`ce_data.cfg`), scrise
  la EXPORT:
  - **MUTE OVERRIDE** (`muteovr`): pe o fâșie oprită doar de un mute group,
    butonul MUTE o lasă să cânte, ca pe consolă. Butonul are un contur roșu
    cât timp override-ul e activ. A doua apăsare o dă înapoi grupului.
    Când grupul se schimbă, override-urile membrilor se șterg.
  - **BUS SOF → SOLO** (`sof2solo`): cât stai în SENDS, busul țintă e pe
    SOLO, deci auzi mixul pe care îl faci (de exemplu monitorul cuiva).
    SOLO-ul se mută când schimbi ținta și pleacă atunci când ieși din SENDS.
- DCA mute rămâne separat de mute group, ca pe WING.

## Ce face (v8.0 — RTA-ul de pe EQ ca pe consolă: EQ TAP, MODE, COLOR)

- Pagina **EQ → RTA** are acum și setările din scenă (`ce_data.cfg.rta`),
  scrise la EXPORT:
  - **EQ TAP**: PRE (semnalul care intră în EQ, după ordinea procesării)
    sau POST (după EQ);
  - **MODE**:
    - OFF;
    - 1/4, 1/3, 1/2: benzi de 1/3 de octavă jos, pe atâta din înălțime;
    - OVL/3: benzi pe tot graficul;
    - OVL: curbă continuă.
  - **COLOR**: roșu, chihlimbar sau albastru, la 25 / 50 / 75 %.
- Merge pe canale, AUX, busuri, matrice și mainuri.

## Ce face (v7.9 — WING-LIVE SETUP: PLAY / LOOP / A → B)

- **CARDS → WING-LIVE SETUP**: setările cardurilor din scenă (`cards.wlive`),
  scrise la EXPORT:
  - SD LINK (INDEPENDENT / PARALLEL);
  - AUTO IN (OFF / CARD 1 / CARD 2);
  - ON STOP / ON PLAY / ON REC (KEEP / MAIN / ALT);
  - pe fiecare card: REC TRACKS (32 / 16 / 8) și PLAY MODE.
- **PLAY MODE**-ul cardului 1 conduce transportul de sus:
  - **PLAY** se oprește la sfârșit;
  - **LOOP** o ia de la capăt;
  - **A → B** cântă în buclă între punctele **A** și **B**. Le pui cu
    butoanele A / B, de pe loc sau din mers, iar B pornește singur A → B.
  - Zona A–B se vede verde pe bara de timp, iar ✕ o șterge.
- Bun ca să lucrezi la mixul unei singure cântări din repetiție, în buclă.

## Ce face (v7.8 — SCENES și SAFES, ca în Show Control)

- **LIBRARY → Scenes**:
  - **STORE** ține mixul de acum ca scenă în browser (IndexedDB), cu un nume
    ca „Duminică seara”.
  - **RECALL** (apeși de două ori, ca GO) o aduce înapoi.
  - **UPDATE** o suprascrie cu mixul de acum.
  - **⇩ .snap** o descarcă ca fișier, iar **✕** o șterge.
  - Folosește-l să compari două mixuri ale aceleiași repetiții.
- **SAFES** (`ce_data → safes`, ca pe WING): la RECALL, ce e SAFE rămâne cum
  e acum.
  - Grupurile: canale, AUX, busuri, mainuri, matrice, DCA, mute groups,
    FX, intrări și ieșiri.
  - La Multumirii sunt SAFE: CH1–7, 11, 12, 33, BUS1–4, MAIN1–4, MTX6,
    FX11, FX16, ieșirile LCL1–8, A1, A13–16 și B16.
  - Le schimbi cu un clic. **SAFES ON / OFF** le oprește de tot.
  - Se scriu la EXPORT și sunt globale: rămân cele de acum, nu vin din
    scena chemată.
- **↶ UNDO RECALL** te duce înapoi la mixul de dinainte de ultimul RECALL.
- **LOAD** (fișierul .snap) încarcă în continuare scena exact cum e, fără
  SAFES.

## Ce face (v7.7 — DCA SPILL și SURFACE, ca pe WING)

- **DCA SPILL**: butonul SPILL de pe un DCA îi întinde membrii pe fadere.
  - Exemplu: SPILL pe COR pune CH1–7 lângă faderul DCA-ului.
  - Butonul „SPILL COR ✕” din straturi, sau orice strat, le strânge la loc.
  - Cu DCA SPILL pornit (`dcaspill`, ca în scenă), și un clic pe un DCA face
    spill.
- **SETUP → Surface**: preferințele consolei din scenă (`ce_data → cfg`),
  scrise la EXPORT:
  - **SOLO EXCLUSIVE**: un SOLO nou le stinge pe celelalte, chiar și când
    SOLO nu e în modul STUDIO;
  - **SELECT FOLLOWS SOLO**: SOLO pe o fâșie o și selectează;
  - **SOLO FOLLOWS SELECT**: cu un SOLO aprins, fâșia pe care dai clic ia
    SOLO-ul.

## Ce face (v7.6 — MARKERII WING-LIVE)

- Când alegi folderul sesiunii de pe card, simulatorul citește și
  **SE_LOG.BIN**-ul ei: numele sesiunii, data și markerii.
  - Markerii sunt cei puși la repetiție cu butonul MARKER de pe consolă,
    până la 100.
  - Apar ca liniuțe galbene pe bara de timp și în **CARDS → MARKERI**
    (M1 00:12, M2 03:40…). Un clic pe un marker sare acolo.
- În transport:
  - **◂M / M▸** sar la markerul de dinainte sau următor (dublu ◂M în timp ce
    cântă trece la cel dinainte);
  - **+M** pune un marker al tău, albastru, ținut minte în browser pentru
    sesiunea aceea. Clic dreapta pe el îl șterge.
- Formatul (2 KB, little-endian) e cel documentat de Patrick-Gilles Maillot
  pentru X-LIVE:
  - offset 0: id-ul sesiunii (data);
  - 20: numărul de markeri;
  - 1052: markerii, în probe;
  - 1552: numele.

  Un SE_LOG.BIN stricat sau cu alt format e ignorat.

- Nu e testat încă pe un card WING-LIVE real. Dacă markerii ies greșit,
  trimite SE_LOG.BIN-ul ca să ajustez citirea.
- Scena demo (fără .snap) arată și ea numele cu LINK („Cor 1”, „Daiana”).

## Ce face (v7.5 — LINK: numele și culoarea de la sursă, ca pe WING)

- Canalele cu **LINK** (`clink` în scenă) arată numele și culoarea **sursei**
  lor, ca pe consolă. La Multumirii, canalele 1–39 sunt legate:
  - CH1 e „Cor 1” (culoarea 7), CH14 e „Daiana”, CH30 e „Tobe” (culoarea 4).
  - Înainte toate erau gri, cu tag-ul sursei („Cor”, „Mic 1”).
- **HOME → NAME** are butonul **LINK · A16**:
  - legat: numele sau culoarea schimbate aici se scriu în sursă, așa că le
    văd toate canalele legate de ea;
  - nelegat: canalul are numele și culoarea lui.
- Ce schimbă numele sau culoarea canalului:
  - o sursă redenumită în ROUTING;
  - un canal legat mutat pe altă sursă (ia numele ei).
- ROUTING arată numele surselor (ca pe WING), nu tag-urile.
- PASTE cu NAME / COLOR dezleagă canalul țintă și îi pune numele copiat.
- La EXPORT se scriu: `clink`, numele și culoarea proprii ale canalului,
  numele și culoarea sursei.

## Ce face (v7.4 — USB PLAYER, ca pe WING)

- **SETUP → USB Player**: LOAD încarcă un fișier (WAV / MP3 / FLAC, orice
  decodează browserul) care cântă pe sursele **PLAY 1–4**, ca stick-ul USB
  al consolei.
  - Stereo intră pe PLAY 1 / 2 (L / R), 4 canale pe PLAY 1–4, iar mono pe
    PLAY 1 și 2.
  - Ai ▶ PLAY, ❚❚ PAUSE, ■ STOP și **REPEAT** (play/repeat, citit din scenă și
    scris la EXPORT). Un clic pe bară sare la poziția aleasă.
- PLAY 1 se pune pe un canal din **ROUTING → CANALE**. La Multumirii, PLAY
  1/2 e „2TR”, stereo. Poate merge și pe un port de ieșire (LISTEN, REC).
  - MUTE și Ø pe sursa PLAY se aplică.
- Așa verifici acasă un playback sau un fond muzical prin canalul lui, cu
  EQ, dinamică și sends, înainte de repetiție.

## Ce face (v7.3 — USB RECORDER, ca pe WING)

- **● REC** (sus) înregistrează porturile **REC 1–2** sau **REC 1–4** într-un
  **WAV** PCM de 24 sau 16 biți, ca stick-ul USB al consolei.
  - Fișierul se numește `R_AAAALLZZ-HHMMSS.wav`. Îl descarci cu **⇩ WAV**.
  - Înainte, butonul dădea un .webm din MAIN1.
- Ce intră pe fiecare port se alege în **ROUTING → OUTPUTS → REC**. La
  Multumirii: REC 1/2 = MAIN4 L/R („Live”), REC 3 = A26, REC 4 = A24.
  - Pe un port poate fi un main, bus, matrice, monitor, OSC sau USR, ori o
    intrare fizică (pista ei de pe card).
- **SETUP → USB Recorder** are CHANNELS (2 / 4) și RESOLUTION (16 / 24 bit).
  Se citesc din scenă (rec) și se scriu la EXPORT.
- Un WAV stereo de 24 de biți ocupă ~17 MB pe minut și stă în memorie până
  îl descarci.

## Ce face (v7.2 — MATRIX DIRECT IN, MAIN → MATRICE, SOLO SAFE, TAP)

- **MATRIX DIRECT IN:** pe pagina INPUT a unei matrice. Matricea ia direct,
  pe lângă senduri, PHONES sau SPEAKERS (după LEVEL), MON BUS sau AES, cu
  ON, nivel și Ø. AES nu e pe card, deci e liniște.
- **MAIN → MATRICE:** mainurile au acum trimiteri spre matrice pe pagina
  SENDS.
  - Fiecare trimitere spre matrice, de pe bus sau de pe main, are **PRE /
    POST**. PRE = după procesare și inserturi, înainte de fader.
- **SOLO SAFE** (butonul din HOME-ul canalului): în modul SIP, canalul rămâne
  în mix când alte canale sunt pe SOLO, de exemplu returul de reverb.
- **TAP** pe delay-uri (ST-DL, TAP-DL, DEL/REV, TAPE-DL): apeși în ritm, iar
  TIME devine intervalul dintre apăsări (media ultimelor 4). Arată și BPM.
- Toate se citesc din scenă și se scriu la EXPORT.

## Ce face (v7.1 — METERS: PRE / POST și MAIN METER)

- Meterele urmează scena (cfg/mtr). Ce e PRE arată semnalul după procesare,
  înainte de fader. Ce e POST arată semnalul după fader.
  - **FADER SECTION:** meterele din fâșiile de jos și de pe pagina canalului.
  - **METERS PAGE:** meter bridge-ul.
  - Fiecare are PRE sau POST separat pentru canale, busuri, mainuri, matrice
    și DCA.
  - La Multumirii, canalele sunt PRE și busurile / mainurile / matricele POST.
    Un canal pe mute sau cu faderul jos tot arată ce intră în el.
- **MAIN METER** este meterul L / R din dreapta. Arată separat L și R pentru
  MAIN 1–4, MTX 1–8, PHONES sau SPEAKERS.
- Totul se setează în **SETUP → Meters**, se citește din scenă și se scrie la
  EXPORT.

## Ce face (v7.0 — RTA, ca pe WING)

- **METERS → RTA:** analizor în benzi de 1/3 de octavă (20 Hz–20 kHz).
  - **SOURCE:** oricare dintre CH1–40, AUX1–8, BUS1–16, MAIN1–4, MTX1–8 sau
    SEL (fâșia selectată).
  - **TAP:** IN, FILT, PREEQ, POSTEQ, PREFDR, POST, GATEK, DYNK, DYNXO,
    PRETAP, SOLO, MON.PH, MON.SPK, FXIN, FXOUT.
- **RTA-ul de pe pagina EQ** (spectrul din spatele curbei) are setările lui,
  sub EQ.
- Ambele au **DECAY** (SLOW / MED / FAST), **DETECTOR** (PEAK ține vârful,
  RMS, AVG = medie lungă), **RANGE** (30 / 60 dB), **GAIN** (−5…+50 dB) și
  **AUTO** (vârful ecranului urmărește semnalul).
- Setările (cfg/rta) se citesc din scenă și se scriu la EXPORT.

## Ce face (v6.9 — USER SIGNALS și USER PATCH)

- **USR 1–24 (USER SIGNAL)** iau semnalul de pe un canal, AUX, bus, main sau
  matrice.
  - **PRE** = după procesare, înainte de fader. **POST** = după fader și pan.
  - **TAKE:** L+R, L sau R.
  - Se folosesc ca orice sursă: pe un canal sau pe un port de ieșire, cu
    LISTEN.
  - MUTE, Ø și ST merg ca la celelalte surse.
- **USR 25–48 (USER PATCH)** trimit la o intrare fizică (A5, LCL3…). Un canal
  cu sursa USR 25 cântă pista de pe card a intrării alese.
- Se setează în **ROUTING → INPUTS → USER**. Se citesc din scenă și se scriu
  la EXPORT.

## Ce face (v6.8 — TALKBACK, ca pe WING)

- **TALK A / TALK B** sunt în dreapta, sub PHONES / SPEAKERS. Trimit canalul de
  talkback (CH40 sau AUX8, din scenă) pe busurile, matricele și mainurile
  alese.
  - Semnalul pleacă după procesare, chiar dacă canalul e pe mute.
  - Moduri: **PUSH** (cât ții apăsat), **LATCH** (apeși o dată = pornit, încă o
    dată = oprit), **AUTO** (apăsare scurtă = rămâne pornit, apăsare lungă =
    cât ții).
- **MON DIM** coboară monitorul cât e pornit TALK. **BUS DIM** coboară restul
  semnalului de pe busurile pe care merge talkback-ul.
- **SETUP → Talkback** are canalul, modul, cele două DIM-uri și cele 28 de
  destinații (B1–16, MX1–8, M1–4).
- Setările se citesc din scenă (Multumirii: TALK A → MX6) și se scriu la
  EXPORT.

## Ce face (v6.7 — LIBRARY și COPY / PASTE, ca pe WING)

- **COPY / PASTE** sunt în HOME-ul canalului, lângă RESET, și merg și pe
  busuri, matrice și mainuri.
  - COPY ia tot de pe fâșie. PASTE pune doar ce e aprins în **SCOPE**: INPUT,
    FILTER, GATE, EQ, DYNAMICS, INSERTS, SENDS, NAME / COLOR.
  - Sursa ALT rămâne a canalului.
  - La INSERTS, FX-ul (model și parametri) se pune pe slotul pe care îl are
    deja canalul. Slotul nu se mută: un FX stă pe un singur insert.
- **HOME → LIBRARY:** salvezi setările canalului ca preset și le pui pe alt
  canal cu LOAD, în SCOPE-ul ales.
  - Un preset de canal merge pe canale și AUX-uri. Unul de bus merge pe
    busuri, matrice și mainuri.
- **LIBRARY → FX presets:** salvezi un FX (model și parametri) și îl pui pe
  alt slot. FX-urile PREMIUM merg doar pe FX1–FX8, ca pe WING.
- Preset-urile stau în browser. **EXPORT LIBRARY** le duce într-un
  wing-library.json, iar **IMPORT** le aduce pe alt calculator.
- Ce lipești ajunge în .snap doar la EXPORT.

## Ce face (v6.6 — OSCILATORUL WING)

- **OSC 1 / OSC 2** (io/in/OSC) sunt surse ca oricare altele.
  - **SINE** cu FREQ, **PINK** sau **WHITE**; **LEVEL** de la −40 la +6 dB.
  - Se setează în ROUTING → INPUTS → OSC.
  - Le poate lua un canal, un AUX (ROUTING → CANALE) sau un port de ieșire.
  - Un port pe OSC se poate asculta cu LISTEN.
- Setările oscilatorului se citesc din scenă și se scriu la EXPORT. MUTE-ul
  sursei îl oprește.

## Ce face (v6.5 — SOURCE SOLO și BAND SOLO TRIM)

- **SOURCE SOLO** (cfg/solo/srcsolo, pe CH39 sau AUX7): în ROUTING → INPUTS,
  SOLO pe o sursă te lasă să asculți pista brută, înainte de canal (fără
  TRIM, EQ sau dinamică).
  - Când e OFF în scenă, butonul e oprit, ca pe consolă. Se pornește din
    SETUP → MONITOR / SOLO.
  - CLR SOLO îl oprește.
- **BAND SOLO TRIM** (cfg/mon/n/eqbdtrim): cât timp asculți o bandă de EQ cu
  BAND SOLO, monitorul o ridică cu atâția dB.
- Take-urile demo trec acum și ele prin INPUT (TRIM, polaritate, DELAY de
  intrare, BAL), la fel ca pistele de pe card.

## Ce face (v6.4 — MONITOR 1 / 2 și SOLO, ca pe WING)

- **MONITOR 1 · PHONES și MONITOR 2 · SPEAKERS** sunt două lanțuri separate,
  ca pe consolă.
  - Lanțul: sursa (MAIN / MTX / BUS / AUX) cu SOURCE LEVEL, apoi solo-ul,
    apoi INV → EQ (low shelf, 6 benzi, high shelf) → MONO / FLIP / WIDTH →
    PAN → LIMITER → DELAY în metri → DIM / LEVEL.
  - Totul se citește din scenă (cfg/mon). De exemplu, la PHONES delay-ul de
    8 m (23 ms) din scenele Tabor.
  - Se scrie la EXPORT.
- În dreapta:
  - **PHONES / SPEAKERS** alege ce monitor auzi în browser.
  - Butoanele **DIM** (cu valoarea DIM a monitorului), **MUTE**, **MONO** și
    **FLIP**.
  - Nivelul monitorului ascultat. Butonul fizic e de obicei la −∞ în scenă,
    așa că în simulator pornește de la 0 dB.
- **SETUP → MONITOR / SOLO:** pagina de configurare.
  - **SOLO MODE:**
    - **LIVE**: SOLO-urile se adună în monitor.
    - **STUDIO**: un singur SOLO odată.
    - **SIP**: solo in place. Canalele fără SOLO tac în mix; doar pentru
      mixat acasă.
  - **SOLO PE:** PHONES, SPEAKERS sau ambele.
  - **SOLO MUTE:** monitorul care nu primește solo tace.
  - Tap-urile PFL / AFL pentru canale, busuri, mainuri și matrice.
  - **SOLO MIX:** cât din sursă se aude peste solo.
  - **PFL DIM:** cât coboară solo-ul PFL.

## Ce face (v6.3 — MUTE GROUPS și LISTEN pe ieșiri)

- **MUTE GROUPS 1–8:** panoul din dreapta are cele 8 grupuri de mute ale
  WING-ului, cu numele lor.
  - Un grup pe mute taie toate canalele, AUX-urile, busurile, mainurile și
    matricele din el.
  - Fâșiile tăiate de un grup sau de un DCA au butonul MUTE clipind, ca pe
    consolă.
  - Pe pagina canalului, grila **MUTE GROUP** (sub DCA) alege din ce grupuri
    face parte canalul.
  - Membrii se citesc din etichetele #M1…#M8 ale scenei, iar numele și
    mute-ul din mgrp. La EXPORT se scriu înapoi.
- **DCA MUTE GROUPS** (cfg/dcamgrp): când e oprit, mute-ul unui DCA nu mai
  taie canalele lui. Se citește din scenă și se scrie la EXPORT.
- **LISTEN pe ieșiri:** în ROUTING → OUTPUTS, un port care duce un BUS, un
  MAIN sau o MATRICE se poate asculta în monitor (de exemplu in-ear-ul de pe
  A11).
  - Auzi semnalul după delay-ul rutei.
  - Dacă portul următor duce cealaltă latură a perechii, asculți perechea
    stereo.
  - CLR SOLO îl oprește.

## Ce face (v6.2 — AUTOMIX, ca pe WING)

- **AUTOMIX:** pe pagina INSERT a canalului, INSERT 2 are **MODE**: FX,
  AUTO X sau AUTO Y.
  - În AUTO X / Y, canalul intră în automixerul grupului X sau Y (cel mult 16
    canale pe grup).
  - Grupul împarte câștigul: cine vorbește rămâne aproape de 0 dB, celelalte
    microfoane coboară. Doi vorbitori la fel de tare primesc câte −3 dB.
  - Când nu vorbește nimeni, toate coboară la fel, așa că zgomotul total
    rămâne același.
  - **WEIGHT** (−12…+12 dB) dă unui canal prioritate.
  - **GRUP ON** pornește sau oprește tot grupul (cfg/amix din scenă).
  - Pe pagină se văd câștigurile tuturor canalelor din grup, live.
- Modul, WEIGHT-ul și grupurile X / Y se citesc din scenă și se scriu la
  EXPORT.

## Ce face (v6.1 — KEY SOURCE și priza sendurilor PRE)

- **KEY SOURCE (sidechain):**
  - Pe paginile GATE și DYNAMICS, gate-ul sau compresorul poate asculta alt
    canal în loc de el însuși (de ex. CH.2 deschide gate-ul lui CH1).
  - Busurile, matricele și mainurile pot asculta alt bus, main, matrice sau AUX.
  - **KEY TAP** (sub KEY FILTER) alege de unde se ia cheia din sursă.
  - Se citește din scenă și se scrie în EXPORT .snap.
- **PRE TAP:** pe pagina MAIN a canalului alegi de unde pleacă sendurile PRE:
  - IN;
  - FILT (după filtru);
  - 3 / 4 / 5 (după primul, al doilea sau al treilea bloc din ordinea
    procesării);
  - PFL;
  - AFL;
  - POST.

  În scenele tale e „5”: monitoarele primesc canalul după gate, EQ și
  compresor, dar fără INSERT 1 / 2.
- **PRE-SEND EQ:** trei benzi doar pe sendurile PRE, ca să egalizezi
  monitoarele separat de sală.
- **TAP WIDTH:** lățimea stereo a prizei PRE, pe canalele stereo.
- **P.ON (PRE ALWAYS ON):** sendul PRE nu se oprește când canalul e pe mute.
- **GRP:** sendul funcționează ca subgrup: după fader, cu pan-ul canalului,
  la 0 dB.
- **MAIN PRE:** un canal poate fi trimis spre un main înainte de fader.

## Ce face (v6.0 — toate efectele WING în rack-ul FX)

- Rack-ul FX are toate cele 63 de modele ale WING, plus EXTERNAL, grupate ca pe
  consolă. **PREMIUM** (reverburi, delay-uri, chorus / flanger, pitch) merge doar în
  FX1–FX8. **STANDARD** și **CHANNEL** merg în oricare slot.
- Parametrii fiecărui model au cheile și domeniile din WING Remote Protocols
  3.0.6, corectate după scenele reale. Așa, EXPORT .snap scrie modelul ales cu
  parametrii lui.
- Toate se aud:
  - **reverburi:** HALL, ROOM, CHAMBER, PLATE, CONCERT, AMBIENCE, VSS3, VINTAGE
    ROOM, VINTAGE PLATE, BLUE PLATE, GATED, REVERSE, DELAY/REVERB, SHIMMER, SPRING;
  - **delay-uri:** ULTRATAP, TAPE, OILCAN, BBD;
  - **modulații:** DIMENSION CRS, CHORUS, FLANGER, PHASER, TREMOLO/PANNER, ROTARY,
    MOOD FILTER, DOUBLE VOCAL;
  - **pitch:** STEREO PITCH, DUAL PITCH;
  - **dinamică și culoare:** PRECISION LIMITER, 2-BAND DEESSER, TRIPLE DYNAMIC
    EQ, ULTRA ENHANCER, PSYCHO BASS, SUB MONSTER, VELVET IMAGER, TAPE MACHINE,
    BODYREZ;
  - **amplificatoare de chitară:** UK ROCK, ANGEL, JAZZ CLEAN, DELUXE;
  - **EQ-uri ca efecte:** PIA 560 și modelele vintage;
  - **channel strip-uri:** EVEN, SOUL, VINTAGE și BUS CHANNEL, din aceleași
    module (gate / EQ / compresor) ca secțiunile canalului.
- **MASTERING (*MASTER*)**: EQ-ul lui e MACH EQ4, ca pe consolă. Acum se aud și
  ENHANCER-ul și AUTO GAIN-ul limiterului.
- Sunetul e o aproximare a aparatelor, nu DSP-ul Behringer. Modelele, cheile și
  domeniile sunt cele ale consolei, dar timbrul nu e identic.
- Unii parametri sunt afișați, salvați și exportați, dar nu schimbă sunetul;
  sunt marcați pe pagină. Aceștia sunt: la VSS3 presetul și tipul reflexiilor,
  la VINTAGE ROOM ER DLY și ADD, la EXTERNAL unde pleacă semnalul.
- **EXTERNAL:** aparatul extern nu există în simulator, așa că semnalul trece
  doar cu TRIM.

## Ce face (v5.9 — modelele de EQ ale WING: SOUL, EVEN 88/84, FORTISSIMO, PULSAR, MACH EQ4)

- **EQ MODEL** pe canal are acum toate modelele din WING: **WING EQ**, **SOUL
  ANALOGUE** (după SSL 4000 E), **EVEN 88 FORMANT** (Neve 88RS), **EVEN 84**
  (Neve 1084), **FORTISSIMO 110** (Focusrite ISA 110), **PULSAR** (Pultec
  EQP-1A + MEQ-5) și **MACH EQ4** (Maag EQ4). AUX-urile au aceleași fără MACH
  EQ4; busurile / matricele / mainurile au și **PIA 560**, ca pe consolă.
- Pagina modelului arată butoanele aparatului pe benzi (LF / LMF / HMF / HF,
  P1A LOW / HIGH, M5 MID, AIR...), cu scările lor (0–10, −5…+5, frecvențele
  fixe), și sub fiecare valoarea în Hz / dB; graficul arată curba și FFT-ul.
- Se aude: curbele sunt calculate după aparatele originale (ex. „trucul
  Pultec”: BOOST + ATTEN pe aceeași frecvență dau bas mai plin și o groapă
  deasupra). Saturația aparatelor nu e simulată.
- Cheile sunt exact cele din .snap (WING Remote Protocols 3.0.6), deci
  EXPORT .snap scrie modelul ales cu parametrii lui. Dacă te întorci la un
  model, setările lui de dinainte revin.

## Ce face (v5.8 — pagina MAIN a canalului și sendurile, ca în WING Edit)

- Tabul **MAIN** al canalului arată ca în WING Edit: **PAN** (BAL pe stereo) și
  **WIDTH** (0–150 %, doar pe canale stereo), **MAIN 1–4** cu ON + nivel, apoi
  toate cele **16 busuri și 8 matrice**, fiecare cu **ON**, nivel, **PRE/POST**
  și, spre busurile / matricele stereo, **PAN** pe send cu **LINK** la pan-ul
  canalului. Clic pe numele busului îl deschide.
- **ON e separat de nivel**, ca pe WING: un send oprit își păstrează nivelul
  (în scene sunt multe senduri oprite cu nivel setat — acum se văd și se aud
  exact așa). Pe SENDS ON FADERS fiecare canal are și butonul ON.
- Pan-urile de pe senduri din scenă (ex. spre IEM-urile stereo) se aud.
- WIDTH se aplică și pe busurile / matricele / mainurile stereo.
- EXPORT .snap scrie și ON / PAN / LINK pe senduri, WIDTH și **straturile**
  (LAYERS) editate, în `wedit_layer`, ca WING Edit.

## Ce face (v5.7 — EXPORT .snap: mixul de acasă înapoi pe consolă)

- **SAVE** (sus) sau **EXPORT .snap** (LIBRARY) face un **fișier nou**
  `<scena>-simulator-<data>-<ora>.snap`: scena încărcată plus tot ce ai
  schimbat în simulator — fadere, mute, pan, culori, nume, FILTER / GATE / EQ
  / DYNAMICS (și modelul ales), ordinea procesării, inserturile, INPUT (TRIM,
  Ø, BAL, DELAY, sursa MAIN / ALT), sendurile, DCA-urile, busurile / matricele
  / mainurile (EQ, dinamică, trimiteri, delay), rack-ul FX (model + parametri)
  și ROUTING-ul (surse, ieșiri, card, ALT SW).
- **Ce n-ai atins rămâne exact cum era în fișier** (aceeași valoare, același
  tip). Verificat: un export fără editări e identic, cheie cu cheie, cu
  originalul, pe Multumirii, Tabor2, Elias1 și dimineata paste. Fișierul
  exportat se poate încărca din nou în simulator.
- `.snap`-ul original nu se modifică niciodată. Fără `.snap` încărcat (scena
  încorporată), SAVE salvează setările ca JSON, ca înainte.
- Pe preset **Rețeta** exportul include și rețeta; pe **Bypass** exportul e
  oprit (Bypass e doar pentru ascultare).

## Ce face (v5.6 — ROUTING și INPUT, ca în WING Edit)

- **ROUTING cu patru pagini**, din scenă (`io.in` / `io.out`) și editabil:
  - **INPUTS**: toate sursele consolei pe grupuri (LOCAL, AUX IN, AES50 A /
    B / C, STAGECON, USB, CARD, MODULE, PLAYER, AES/EBU, USER, OSC), cu nume,
    mod **M / ST**, gain, 48V, culoare și ce canal le folosește. MUTE și Ø pe
    sursă se aud pe toate canalele de pe ea; ST face din sursă și următoarea o
    pereche stereo, iar canalul devine stereo pe loc.
  - **OUTPUTS**: fiecare port de ieșire (LOCAL, AES50, CARD, USB, REC...) și
    ce semnal pleacă pe el (BUS1 L, MAIN3, MTX6 R, A26...). **OUTPUTS → CARD**
    hotărăște ce sursă e pe fiecare pistă de card — și deci ce pistă cântă
    fiecare canal la redare. Dacă la repetiție cardul a fost legat altfel
    decât în scena încărcată, îl potrivești de aici.
  - **CANALE**: sursa MAIN și ALT pentru toate canalele și AUX-urile, cu
    butonul ALT pe fiecare canal și **ALT SW** global, ca pe consolă. Sursa
    ALT poate fi o pistă de card (CRD1–64) — virtual soundcheck.
  - **CARD**: cardurile încărcate și decalajul cardului 2.
- **Pagina INPUT a canalului ca în WING Edit**: SOURCE și ALT SOURCE (orice
  sursă, inclusiv busuri / matrice / mainuri), ALT, GAIN / 48V / MODE ale
  sursei, **TRIM**, **Ø** (polaritate), **BAL** pe canale stereo și **DELAY**
  de intrare (metri / feet / ms / sample). Toate se aud: de exemplu CH11
  Amvon are în scenă DELAY 3,8 m = 11,08 ms, acum aplicat; TRIM-ul din scenă
  (ex. CH25 +6,6 dB) la fel. GAIN și 48V se văd, dar nu schimbă sunetul —
  pista de pe card e înregistrată deja după preamp.

## Ce face (v5.5 — rack-ul FX și inserturile, ca pe WING)

- **Rack FX1…FX16 adevărat**: fiecare slot are modelul și **toți parametrii
  din scenă** (cheile din `.snap`), procesați în sunet de un bloc audio
  stereo (`wing-fx` în `worklet.js`). Modele simulate: **V-REV** (reverb
  vintage: FDN cu 8 linii, decay pe 3 benzi, predelay, modulație, LO/HI CUT),
  **ST-DL** (delay stereo cu FACTOR, L:R, feedback filtrat, ST / X / PP / M),
  ***MASTER*** (EQ de mastering, tape, limiter), **RACKAMP**, **C5-CMB**
  (combinator pe 5 benzi cu crossover, prag / gain / bypass / lățime pe
  bandă), **SPKMAN** (HPF / LPF, tilt, fază, EQ dinamic, limiter, distanță în
  metri), **SUB** (octaver), **EXCITER**, **GEQ** (31 de benzi) și **PCORR**
  (corecție de ton pe notele alese).
- **Inserturile din scenă se aud acolo unde sunt puse**, ca pe consolă:
  INSERT 1 pe canal stă la litera **I** din ORDINEA PROCESĂRII, INSERT 2 după
  procesare (înainte de fader); AUX are un INSERT; busurile, matricele și
  mainurile au **PRE** (înainte de EQ) și **POST** (după dinamică). Exemple din
  Multumirii: CH11 → FX10 C5-CMB, CH12 → FX14, MAIN1 POST → FX16 GEQ, MAIN3 PRE
  → FX11 SPKMAN.
- **Reverbul și delay-ul merg pe rutarea reală din scenă**: canalele trimit
  în MTX7 / MTX8, pe MTX7 POST stă FX1 V-REV, pe MTX8 FX5 ST-DL, iar MTX7 /
  MTX8 se întorc stereo pe **AUX7 / AUX8** (sursa lor e MTX13 / MTX15) și de
  acolo în main. Sendurile false „reverb / delay” de pe canal au dispărut.
- **Pagina INSERT** (ca în WING Edit): INSERT 1 / INSERT 2 (sau PRE / POST)
  cu ON, alegi slotul FX1–FX16 din listă (vezi unde e folosit fiecare), EDIT
  deschide dedesubt pagina efectului cu graficul și toți parametrii. Un FX
  stă într-un singur loc: dacă îl pui în altă parte, e mutat. Dacă scena îl
  cere în două locuri (FX4 în Tabor2: CH36 și MAIN4), îl primește primul și
  celălalt apare **OCUPAT**.
- **EFFECTS**: cele 16 sloturi, cu modelul, unde e pus și contor; clic pe
  unul și ai pagina lui. Poți schimba modelul unui slot (pornește cu valorile
  implicite ale WING) — parametrii nesimulați apar estompați.
- **Stereo cap-coadă**: canalele cu sursă stereo (A9/A10, B1… în modul ST),
  busurile, matricele și mainurile care nu sunt `busmono` sunt stereo în
  sunet, cu dinamica legată; PAN-ul pe ele e balansul. La card, un canal
  stereo ia două piste (L și R).
- **Trimiteri main → matrice** (PRE / POST), ca bus → matrice.
- **SAVE** păstrează rack-ul FX întreg și inserturile fiecărui canal / bus.

## Ce face (v5.4 — busuri, matrice și mainuri ca în WING Edit)

- **Busul, matricea și mainul se deschid în același ecran ca un canal**:
  clic pe fășia lui și ai coloana din stânga (INPUT, EQ, DYN, INS, MAIN,
  SENDS), HOME cu blocurile mari, fader-ul din dreapta, SOLO / MUTE, nume,
  culoare și DCA. În bara de sus apare B1, MX6, M1… Cardul vechi de detalii
  a dispărut.
- **EQ-ul de pe busuri e cel din scenă, întreg**: WING EQ cu 8 benzi (LOW,
  1–6, HIGH) și TILT. LOW și HIGH pot fi și filtre de tăiere: CUT
  (12 dB/oct), LR12, LR24 și LR48. Se trag din puncte, ca la canal.
  **PIA 560** (EQ-ul grafic cu 10 benzi de pe BUS3 din Tabor2) are pagina lui,
  cu OUTPUT. Poți schimba modelul între WING EQ și PIA 560.
- **DYNAMICS pe busuri cu toate modelele WING**, ca pe canale: WING COMP,
  LA Leveler (MAIN1 din Tabor2), Soul G Bus, Fair Kid 670, 76 Limiter Amp,
  BDX 160, Even Comp/Lim și celelalte, cu panourile
  lor, KEY SOLO și XOVER SOLO. Vechiul compresor de pe busuri nu mai e
  folosit.
- **Mainurile sunt stereo, cu dinamica legată**: stânga și dreapta au EQ
  separat, dar compresorul ascultă amândouă părțile, deci reduce la fel pe
  ambele, ca pe WING. PAN-ul pe main e balansul L/R.
- **INPUT pe busuri**: TRIM-ul și polaritatea din scenă se aplică în sunet
  (BUS1 din Multumirii e cu polaritatea inversată, MAIN4 are TRIM +5,5 dB) și
  se pot schimba din pagina INPUT.
- **INSERT pe busuri**: arată inserturile din scenă (ex. MAIN1 → FX16 GEQ,
  MAIN3 → FX11 SPKMAN), cu ce se aplică și ce nu.
- **SENDS pe bus**: trimiterile spre MTX 1–8 și MAIN 1–4 sunt în pagina MAIN
  a busului. BAND SOLO, KEY SOLO și XOVER SOLO merg și pe busuri.

## Ce face (v5.3 — straturile din scenă și AUX 1–8)

- **Straturile din scenă, ca în WING Edit**: butoanele din stânga băncii de
  fadere vin din `.snap` (`wedit_layer`), cu numele și fășiile lor: CH 1-16,
  CH 17-32, CH 33-40 (CH 33–40 + AUX 1–8), CH 1-40, AUX, BUSES, MAIN|MTX,
  DCA, ALL și straturile tale (în Tabor2: USER 1 și Orchestra). O scenă fără
  straturi primește cele 11 straturi implicite ale WING Edit. Un strat poate
  amesteca orice: canale, AUX, busuri, mainuri, matrice și DCA.
- **LAYER EDIT** (butonul ✎ EDIT): alegi stratul, îi schimbi numele, pui
  fășii din CH / AUX / BUS / MAIN / MTX / DCA cu un clic, le muți trăgându-le
  (sau cu ◀ ▶), le scoți cu ✕, faci strat nou, golești sau ștergi un strat.
  DIN SCENĂ te duce înapoi la straturile din `.snap`. Straturile tale se țin
  minte în browser pentru fiecare scenă și intră în SAVE.
- **AUX 1–8 sunt canale întregi**: nume, culoare, fader, pan, mute, solo,
  EQ (WING EQ), dinamică PSE/LA Combo (singurul model de dinamică al
  AUX-urilor pe WING, cu panourile PSE-545 și Model 2A), MAIN și trimiteri
  pe busuri și matrice, toate din scenă. Ca pe WING, AUX-urile n-au FILTER
  și GATE, iar în antet arată TRIM în loc de GAIN.
- **Mute-urile din scenă**: canalele și AUX-urile care sunt pe mute în
  `.snap` pornesc pe mute, cu MUTE roșu, ca în WING Edit (în Multumirii:
  CH 10, 18, 20, 26, 28, 36–39). Bara de stare spune care sunt; le scoți de
  pe mute cu un clic.
- **DCA-urile din scenă**: DCA 1–16 cu numele, culoarea, faderul și mute-ul
  din `.snap`, iar membrii din etichetele canalelor (`#D1`, `#D6,#D8`…). Un
  canal poate fi în mai multe DCA (CH25 e în GTRS și BAND): faderele DCA se
  adună peste faderul canalului, iar un DCA pe mute taie tot grupul. Merge și
  pentru AUX, busuri și matrice (în Tabor2, MTX7/8 sunt în DCA16 FX). În
  pagina MAIN a canalului alegi DCA-urile din 16 butoane, ca pe WING.
  Atenție: în Multumirii DCA1 COR e pe mute, iar în Tabor2 aproape toate
  DCA-urile sunt pe mute, deci mixul pornește cum era consola când s-a salvat
  scena.
- **AUX-urile nu au sunet de pe card**: cardul înregistrează doar grupurile
  A și B, iar intrările AUX vin de la jack, laptop, server sau sunt retururile
  de efect (AUX7 Reverb Return, AUX8 Delay Return), care în simulator sunt
  deja făcute de efectele interne. Pe demo AUX-urile sunt liniște.

## Ce face (v5.1 — ecranul canalului ca în WING Edit)

- **Ecranul canalului arată ca în WING Edit**: în stânga, coloana cu
  blocurile canalului (INPUT, FILTER, GATE, EQ, DYN, INSERT, MAIN), fiecare
  cu mini-graficul lui, metrul și etichetele 48V / LC / HC / TILT / MUTE /
  SOLO / DCA. Pe blocul activ e chenarul galben, ca pe WING. În dreapta,
  fader-ul albastru WING cu scala +10 … −oo, SOLO și MUTE.
- **Rândul de sus al fiecărei pagini, ca în WING Edit**: ON, MODEL, MIX,
  GAIN, KEY SOURCE, XOVER SOLO, XOVER MODE ›, KEY SOLO, KEY FILTER ›.
  Dedesubt e rândul de parametri cu glisoare, iar valorile au culorile din
  WING: nivel alb, frecvență albastră, timp verde, ratio / knee / Q portocaliu.
- **KEY SOLO, XOVER SOLO și BAND SOLO se aud**: auzi doar semnalul cheii
  (după KEY FILTER), doar banda din crossover sau doar banda de EQ aleasă.
  Canalul trece singur pe solo și iese de pe solo când oprești sau schimbi
  pagina.
- **Panourile modelelor desenate ca aparatele**, toate cele 33: LA Leveler
  argintiu, 76 Limiter Amp negru cu butoanele de ratio, BDX 160 cu lemn,
  BDX 560 cu șirul de LED-uri, Red3 roșu cu VU rotund, Soul 9000 / Soul G,
  Even, Draw More, Fair Kid, Eternal Bliss, No-Stressor, Auto Rider, PSE,
  Wave Designer, Dynamic EQ cu grafic și celelalte. Butoanele se rotesc cu
  mouse-ul și arată valoarea.
- **WING Gate / Compressor / Expander / Ducker** au graficul de transfer
  (tragi pragul direct pe grafic) și graficul ENVELOPE (tragi ATTACK, HOLD
  și RELEASE), plus DETECTOR, ENVELOPE LIN/LOG, AUTO ENV și RATIO.
- **EQ ca în WING Edit**: grafic negru cu claviatură, punctele benzilor
  L 1 2 3 4 H, analizorul semnalului care cântă, coloana benzilor în
  dreapta, BAND SOLO, iar dedesubt TYPE / GAIN / FREQ / Q pentru banda aleasă.
  FILTER › deschide FILTER SETUP (LOW CUT, HIGH CUT, TOOL FILTER, DONE).
- **HOME**: OVERVIEW cu toate blocurile canalului (le pornești / oprești
  direct de acolo), PROCESS ORDER, PAN și FADER, ICON / COLOR (12 culori,
  se văd pe fader și în banda de sus), NAME și INFO. Culoarea și numele
  intră în scena salvată.
- **Fader-ul are legea WING**: 0 dB la trei sferturi din cursă, −10 la
  jumătate, −30 la un sfert, −oo jos. Merge cu tragere, rotiță, săgeți,
  iar dublu-clic îl pune pe 0 dB.
- **Banca de fadere de jos, ca în WING Edit**: fiecare fașie are numele pe
  culoarea canalului, punctul de PAN (tragi stânga-dreapta, dublu-clic =
  centru), SOLO galben, fader albastru cu scala WING și metrul lângă el,
  caseta cu valoarea (−oo jos) și MUTE roșu. Fader-ul din bancă și cel al
  canalului deschis se mișcă împreună. Clic pe nume deschide canalul; clic
  pe fader doar îl mută. Straturile vin din scenă (vezi v5.3), iar
  MAIN 1–4 stau mereu în dreapta.
  Sends on faders (MIXVIEW) folosește aceleași fadere.

## Ce face (v5 — canalul ca în WING Edit: FILTER, GATE, EQ, DYNAMICS)

- **Pagini de canal ca în WING Edit**: HOME / INPUT / FILTER / GATE / EQ /
  DYNAMICS / INSERT / MAIN, cu butoane rotative (tragi sus-jos, Shift = fin,
  rotița, săgețile, dublu-clic = valoarea implicită). Domeniile și pașii
  fiecărui buton sunt cei din WING (ex. gain EQ −15…+15 în 301 pași).
  HOME arată blocurile canalului în ordinea procesării, cu curbele lor și
  reducerea de câștig, și le poți deschide cu un clic.
- **Toate modelele WING din sloturile GATE și DYNAMICS**, cu parametrii
  exact ca în `.snap`:
  GATE: WING Gate/Expander, WING Ducker, Even 88 Gate, Soul 9000 Gate,
  Draw More 241, BDX 902 De-Esser, Wave Designer, WING Dynamic EQ,
  Soul Warmth Pre, 76 Limiter Amp, LA Leveler, Auto Rider, Source
  Extractor, PSE/LA Combo.
  DYNAMICS: WING Compressor, WING Expander, BDX 160, BDX 560 Easy, Draw More
  Comp, Even Comp/Lim, Soul 9000, Soul G Bus, Red3 Compressor, 76 Limiter
  Amp, LA Leveler, Fair Kid 670, Eternal Bliss, No-Stressor, Wave Designer,
  Auto Rider, PIA2250 Rack, LTA100 Leveler, PSE/LA Combo.
  Fiecare are panoul lui (LA Leveler argintiu cu VU pe gain reduction, 76
  Limiter Amp negru cu butoanele de ratio și VU), curba de transfer cu
  punctul semnalului care cântă, metre IN / GR / OUT, sidechain (filtru,
  frecvență, Q) și, pe DYNAMICS, crossover (LO/HI 6/12, frecvență, depth).
- **FILTER**: LOW CUT 6/12/18/24 dB/oct, HIGH CUT 6/12 dB/oct și TOOL
  FILTER (TILT EQ, MAXER, AP 90, AP 180), cu graficul lor.
- **EQ STD cu 6 benzi**: LOW și HIGH PEQ sau shelf (SHV, cu Q), benzile 1–4
  PEQ, EQ ON și MIX 0–125 %. Graficul are punctele benzilor: le tragi cu
  mouse-ul (stânga-dreapta = frecvență, sus-jos = gain, rotița = Q).
  Curba din grafic e exact ce se aude: testat cu sinusoide, diferența e sub
  0,1 dB.
- **Ordinea procesării** (GEDI, DEGI și celelalte 22 de variante ale WING):
  după filtru, gate / EQ / dinamică / insert în ordinea din scenă.
- **Tot ce era în scenă și înainte lipsea acum se aude**: de-esser-ele de pe
  Amvon (CH11, CH12) și Mic 1 (CH14), HIGH CUT 14,3 kHz și EQ MIX 118 %
  pe CH11, B560 pe CH27, RED3 pe CH29, 76 Limiter Amp pe CH30 cu INPUT /
  OUTPUT din scenă, release-ul real al compresorului de pe cor.
- **Ce e aproximat**: modelele imită aparatele după care sunt făcute
  (attack, release, knee, detector, culoare), dar **nu sunt DSP-ul
  Behringer**. Presupuneri: 0 dBFS = +18 dBu (pentru pragurile în dBu și
  volți ale dbx și PSE); 1176 cu prag fix la −18 dBFS, INPUT +30 dB și
  OUTPUT +24 dB; LA-2A cu prag −40 dB × PEAK REDUCTION / 100 și GAIN ca
  ±20 dB în jurul lui 50; TILT ± dB la capete, pivot pe la 1 kHz; scenele
  3.1 fără pante de filtru primesc 24 / 12 dB/oct, ca WING Edit 3.3.
  Sidechain-ul ascultă doar canalul însuși (SELF), nu alt canal.

## Ce face (v4.1 — GEQ pe MAIN1 + crossover pe SUB + dinamică pe busuri)

- **FX16 GEQ pe MAIN1**: cele 31 de benzi reale din scenă (20 Hz–20 kHz),
  cu slide-uri verticale + on/off + TRIM, în panoul Effects. Audio: 31 de
  filtre peaking în serie, **după fader și delay**, înainte de master —
  de-aia GEQ-ul nu se aude pe SOLO (PFL), care ascultă înainte de fader.
  Slide-urile schimbă sunetul pe loc (fără reconstrucție). Verificat cu ton
  de 1 kHz: banda la −15 dB scade ieșirea cu exact 15,0 dB. Q-ul benzilor e
  4,32 (constant-Q 1/3 octavă — **presupunere**: scena nu ține Q la GEQ).
  Filtrul de jos al lui MAIN1 (LR24 la 91 Hz) vine deja din EQ-ul scenei,
  nu e pus aici încă o dată.
- **FX11 SPKMAN — crossover pe MAIN3 SUB**: parametrii reali din scenă
  (HPF 20 Hz / LPF 94 Hz, ambele BW48 = 4 filtre în serie fiecare), tilt,
  EQ dinamic (bandă la 61 Hz, Q 8,4, tăiere max. −6,6 dB) și limiter
  (ratio 20:1, attack 1 ms — **oprit în scenă**), în panoul Effects, cu
  on/off + slide-uri pentru fiecare. Audio: insert pe MAIN3, între
  procesare și fader (deci se aude pe SOLO PFL). EQ-ul dinamic e modelat ca
  scădere: bandpass + compresor, iar tăierea e limitată la `deqg` și e
  exact 0 când compresorul nu lucrează. Verificat cu tonuri: LPF la 60 Hz
  taie un ton de 100 Hz cu ~35 dB față de oprit; EQ-ul dinamic (prag −30 dB)
  taie un ton de 61 Hz cu ~8 dB; limiterul (prag −40 dB) taie un ton de
  60 Hz cu ~11 dB. **Nu sunt modelate**: faza, distorsiunea și poziția
  (delay) din scenă; efectul exact al modului „low"/„high" al EQ-ului
  dinamic nu e confirmat — modelul tratează banda ca bandpass la frecvența
  din scenă, în ambele moduri. Filtrul de jos al SUB-ului (LR48 la 96 Hz)
  vine deja din EQ-ul scenei, nu e pus aici încă o dată.
- **Dinamică pe busuri și pe MAIN4**: COMP-ul real din scenă pe BUS1–4
  (prag −19/−20 dB, ratio 3:1, attack 120 ms, release ~4 s, knee 3 dB) și
  pe MAIN4 (prag −22 dB, ratio 3:1, knee 1 dB, gain +2 dB), cu panou
  „Dinamică" în detaliul rutei (on/off + prag/ratio/attack/release).
  Audio: același worklet COMP ca pe canale, între EQ și fader, cu wet/dry
  (când e oprit, semnalul trece uscat). Verificat în node pe worklet-ul
  real: BUS1 dă −10,6 dB pe un sinus tare (teorie −10,6 dB); MAIN4
  −12,6 dB (teorie −12,6 dB); genunchiul chiar schimbă curba (knee 1 →
  −0,9 dB, knee 10 → −1,3 dB pe un semnal la limita pragului); stereo: pe
  două canale cu niveluri diferite, fiecare e comprimat separat.
- **Lanțul de rută e acum**: sumă → EQ → dinamică → insert → fader →
  delay → ieșire. PFL ascultă după procesare (EQ + dinamică + insert),
  înainte de fader; AFL după fader și delay. Mainurile sunt stereo (workletul
  procesează fiecare canal separat), busurile/matricile mono.
- **SAVE exportă și dinamica** (`dyn` pe busuri/mainuri) plus starea
  GEQ-ului și a SPKMAN-ului (`geq`, `spkman`).
- Datele vin din `.snap` prin `parseFx` (GEQ_KEYS cu cele 31 de benzi,
  parametrii SPKMAN, `dyn` pe rute) și `gen-route-data.js` emite acum și
  `FX_DEFS`. Verificat pe două scene: Multumirii (din `.snap`) și Tabor2
  (din exportul `.txt` — SPKMAN altul: HPF 35,57 Hz / LPF 97,39 Hz, mod
  „high", prag EQ dinamic −37,5 dB; GEQ cu altă curbă și TRIM −4 dB; deci
  parsarea trebuie să fie — și e — 100 % din scenă, nu valori scrise de
  mână). **Dinamica de pe busuri nu apare în exportul `.txt` al lui
  Tabor2**, așa că verificarea completă pe a doua scenă are nevoie de
  `Tabor2.snap` de la Paul.

## Ce face (v4 — înregistrarea de pe card + busuri, matrice, mainuri)

- **Arată ca WING Edit**: aplicație pe tot ecranul, fără derulare. Sus bara
  WING (canalul selectat cu numărul și culoarea lui, scena, transportul,
  ceasul, LOAD/SAVE), în stânga ecranele (HOME, MIXVIEW, EFFECTS, METERS,
  ROUTING, WING-LIVE, LIBRARY, SETUP), în dreapta MONITOR/LR cu CLR SOLO,
  jos faderele mereu la vedere: straturi CH 1–16 / 17–32 / 33–40 / BUSSES /
  MATRIX / DCA și secțiunea de mainuri. Culorile sunt cele 12 ale WING-ului,
  luate din scenă.
- **Înregistrarea de la repetiție, de pe cardurile SD (WING-LIVE)**: copiezi
  pe Mac folderul sesiunii de pe fiecare card și îl alegi în pagină (Card 1 ·
  A1–A32, Card 2 · B1–B32). Pistele se pun singure pe canale după scenă
  (`io.out.CRD` din `.snap`: ce intrare merge pe fiecare pistă de card), apoi
  fiecare pistă trece prin strip-ul canalului ei: low-cut, EQ, dinamică,
  insert, fader, pan, DCA, mute/solo, send-uri. Muți faderul, se aude mai
  încet.
- **Fără limită de durată**: fișierele nu se încarcă în memorie. Se citesc
  de pe disc în bucăți de 0,5 s, cu ~4 s înainte, așa că merge și o repetiție
  de o oră (~15–22 GB pe card). Sesiunea poate fi tăiată în mai multe
  fișiere (FAT32 = max 4 GB pe fișier): se cântă una după alta, fără gaură.
- **Transport**: ▶/⏸ (și tasta Space), la început, −10 s / +10 s, bara de
  timp, decalaj pentru cardul 2 dacă cele două carduri nu sunt sincron.
- **Formate WAV**: PCM 16/24/32-bit și float 32, RIFF / RF64 / BW64,
  WAVE_FORMAT_EXTENSIBLE; antetul greșit al unei înregistrări oprite brusc
  e tolerat. Testat pe o sesiune generată (32 de piste × 2 carduri, fișiere
  de până la 4 GB). **Încă netestat pe un card WING-LIVE real.**

### Busuri, matrice, mainuri

- **Senduri canal → bus / matrice / main**: vedere SENDS („sends on
  faders", ca WING-Edit) — alegi ținta (16 busuri, 8 matrice, 4 mainuri)
  și faderele celor 18 canale devin trimiteri spre ea, fiecare cu buton
  PRE/POST. Valorile sunt cele reale din scenă: 343 senduri PRE + 3 POST
  spre busuri (cele 3 POST sunt CH11, CH34, CH35 → BUS1), 84 POST + 63
  PRE spre matrice, senduri spre MAIN1/2/4 (MAIN3 doar 6 canale).
  **PRE** ia semnalul după dinamică+insert, înainte de fader (nu ține cont
  de DCA); **POST** ia după fader (ține cont de DCA) — verificat cu semnal
  real: cu DCA1/DCA2 la −inf, sendul PRE al lui CH1 spre BUS4 a rămas la
  −19 dB, iar cel POST al lui CH11 spre BUS1 a căzut la tăcere.
  În detaliul canalului (panoul MAIN) e și un control compact „Trimite la"
  cu slider + buton PRE/POST pentru orice țintă. Sendurile spre main sunt
  mereu POST (ca pe WING). Rezumatul canalului arată sendurile active.
- **Busuri (16)**: fiecare bus are strip-ul lui — nume și EQ din scenă
  (toate benzile, inclusiv low-cut-ul BUS1–4 și EQ on/off; BUS15 IEM Bass
  cu 3 benzi, restul IEM-urilor plate), fader, MUTE, SOLO, metru. Audio: suma busului → EQ → dinamică (COMP pe BUS1–4) → fader →
  ieșire. Faderele pornesc la valorile din scenă (BUS1 −17.5 dB, BUS9
  −27.66 dB…). Un bus nu ajunge în MAIN de unul singur — pe WING nici nu
  ajunge: se aude prin SOLO sau prin trimiterile lui spre matrice/main.
  BUS1 are polaritatea inversată în scenă (singurul strip inversat) — e
  afișat în detaliu („Polaritate inversată!").
- **Matrice (8)**: stripuri cu nume + EQ din scenă — MTX6 „Mama si Copil"
  cu tăietura de la 2,83 kHz −2,2 dB, filtru LR48 la 140 Hz și delay de
  ieșire 12 m (≈35 ms; pe WING delay-ul e dat în metri), MTX7/8
  sendurile de reverb/delay. Matricele sunt ieșiri terminale (ca pe WING):
  nu trimit mai departe. Se aud prin SOLO.
- **Mainuri (4)**: MAIN1 (fader −20.94 dB din scenă — mixul sună mai încet
  decât în v3, e gain staging onest: ridică faderul dacă vrei tare) cu
  FX16 GEQ (31 benzi, după fader și delay — vezi v4.1), MAIN2 BALCON
  (delay 12,1 m ≈ 35 ms), MAIN3 SUB (mono, LR48 la 96 Hz, cu FX11 SPKMAN
  ca insert — vezi v4.1), MAIN4 Live (cu COMP din scenă — vezi v4.1).
  MAIN1 e ieșirea finală care alimentează monitorul/masterul
  și înregistrarea; EQ-ul lui are MIX 95 % ca în scenă.
- **Filtrele de tăiere din EQ** (banda low/high): CUT (12 dB/oct —
  presupunere, de verificat pe consolă), LR12/24/48 (Linkwitz-Riley),
  BW12/24/48 (Butterworth).
- **Trimiteri bus → matrice / main**: în detaliul unui bus, 8 slide-uri
  spre matrice + 4 spre main (în scenă toate sunt OFF — pornesc de la
  −inf, le ridici tu). Audio real: busul ajunge în matrice/main prin ele.
- **SOLO ca pe WING**: SOLO schimbă doar ce auzi în monitor/căști — bus-ul
  de solo în locul lui MAIN1. Mixurile (MAIN, monitoarele, matricele,
  înregistrarea) nu se schimbă. Punctul de ascultare e cel din scenă
  (`cfg.solo`): canalele PFL (înainte de fader, se aud și pe mute),
  busurile AFL, matricele și mainurile PFL. MUTE pe canal (sau pe DCA-ul
  lui) oprește și sendurile PRE, ca pe consolă.
- **SAVE exportă tot**: JSON-ul salvat include acum `buses`, `matrices`,
  `mains` (fader, mute, solo, EQ, dinamică, trimiteri) și `sends` pe fiecare canal
  (nivel + tap), plus `geq` și `spkman`. Încărcarea unui `.snap` aduce tot: canalele, sendurile,
  cele 16 busuri, 8 matrice și 4 mainuri (nume, fadere, mute, EQ, delay,
  trimiteri bus → matrice/main) și setarea de SOLO.
- Scena incorporată (Multumirii) e generată din `.snap` cu
  `gen-route-data.js`, cu același cod pe care îl folosește pagina.

### Din v3

- **Insert pe canal**: după dinamică, înainte de fader — ca pe WING.
  Modele din rack-ul scenei: C5-CMB (multiband: 3 benzi cu crossover la
  250 Hz / 2.5 kHz, compresor pe fiecare bandă), EXCITER (înalte saturate,
  amestecate peste semnal), SUB (joase saturate, amestecate sub semnal),
  Tape (saturație moale ca *MASTER*, cu drive), ST-DL (delay în serie) și
  V-REV (reverb în serie). Fiecare cu 1–2 parametri live. Insertul e un nod
  real în lanțul canalului, nu doar UI.
- **Tap PRE/POST pe senduri**: lângă fiecare send (reverb, delay) e un
  buton PRE/POST. PRE ia semnalul după dinamică+insert, înainte de fader
  (faderul nu mai mișcă sendul); POST ia după fader (faderul mișcă sendul).
  Ca pe WING, sendurile POST țin cont și de DCA, cele PRE nu.
- **DCA-uri**: grupurile din scenă (vezi v5.3), fiecare cu fader vertical +
  MUTE + numărul de fășii. DCA la −oo = tăcere pentru tot grupul.
- **Rack FX complet**: toate cele 16 sloturi din scenă, cu numele reale —
  FX1 V-REV și FX5 ST-DL cu controale care chiar lucrează (send-uri),
  FX9/10/13/14 C5-CMB, FX12 SUB, FX15 EXCITER și FX4 *MASTER* (Tape) se pot
  pune ca insert pe canalul selectat cu un buton; FX2/3/6/7 sunt goale în
  scenă; FX8 RACKAMP e marcat cinstit „în curând" (ține de MAIN/busuri, nu
  de canal). FX11 SPKMAN și FX16 GEQ sunt live din v4.1 (cardurile lor în
  panoul Effects).
- **Mixer întreg, nu un canal** (v2): toate cele 18 canale cântă deodată,
  fiecare cu strip-ul lui (low-cut, EQ, dinamică, insert, fader, pan,
  mute/solo), sumate pe MAIN. Asta îi lipsește la WING-Edit: acolo e doar
  vizual, aici trece sunet prin fiecare canal.
- **Sunet pe fiecare instrument**: fiecare canal are take-ul lui demo —
  cor (voce), vioară (cu vibrato), pian, tobe (kick + snare), bass, chitare,
  Rode (ambianță). Sau îi pui WAV-ul lui, din panoul INPUT sau din
  „Sunet pe canal": take-ul se schimbă pe loc, chiar și în timp ce cântă.
- **FX**: FX1 V-REV (reverb cu convolver, decay scurt/mediu/lung, return)
  și FX5 ST-DL (delay cu timp și feedback, return), cu send pe fiecare
  canal, în panoul MAIN. Delay-ul are și buton **TAP**: bați în ritm și
  timpul se pune singur pe bătaie (cu afișaj BPM); reverb-ul n-are tempo,
  decay-ul lui e în secunde.
- **Ca WING-Edit**: bara de sus cu logo WING + canalul selectat, LOAD/SAVE,
  nav stânga (MIXVIEW + EFFECTS + DCA + bănci de canale CH 1–16 / 17–32 /
  33–40 / 1–40), panou MONITOR / LR în dreapta (DIM, MUTE, MONO chiar
  lucrează pe ieșire), meter pe fiecare canal în bancă.
- **Strip real din scenă**: INPUT (sursă, gain, 48V din scenă), FILTER
  (LO CUT), MAIN (pan, SOLO / MUTE, send reverb/delay cu PRE/POST, DCA),
  grafic EQ cu curba reală a strip-ului, benzi EQ, fader vertical — pentru
  18 canale din scena Multumirii (Cor 1–7, Amvon, Vioara, Mic 1, Rode 1–2,
  chitare, Bass, Pian, Tobe).
- **Dinamică**: Gate, LA-2A, COMP standard WING, 1176 (FET) — în v5
  înlocuită de toate modelele WING (vezi mai sus).
- **Preseturi**: Actual (cum e în scenă, implicit din v8.9), Rețeta (rețeta cinematică:
  low-cut 120 Hz pe cor, tăietura cea mai adâncă înjumătățită, vioara
  scoasă din EQ), Bypass.
- **Audio**: take demo încorporat (3 fraze + zgomot de sală între ele) sau
  încarci propriul WAV (ex. o pistă brută WING-LIVE). A/B procesat/original,
  metru de intrare/ieșire + gain reduction, înregistrare și descărcare a
  take-ului procesat.
- **Scena ta**: buton de încărcat `.snap` — parser compact în pagină,
  aceeași structură ca `snap_reader.py`.

## Cum e făcut (reverse engineering, pe bune)

- Benzile EQ, gamele de frecvență/gain/Q și parametrii de dinamică sunt din
  **OSC Documentation for WING, V0.3.2** (P.-G. Maillot) și din **manualul
  WING §11.2 Dynamics**. Din v5, numele modelelor, parametrii și domeniile
  lor (min, max, număr de pași) sunt din **WING Remote Protocols 3.0.6**
  (P.-G. Maillot), anexa cu plugin-urile de filtru, gate și dinamică.
- Valorile strip-ului sunt cele reale din `Multumirii.snap` (Biserica Tabor),
  citite cu [snap-reader](https://drfoxi14.github.io/snap-reader/).
- Modelele de dinamică sunt portări în `AudioWorklet` ale modelelor
  comportamentale din `wing_lab.py` (gate expander, LA soft-knee cu release
  dependent de program, FET hard-knee rapid). Aproximează comportamentul
  (attack/release, knee, gain reduction) — **nu sunt DSP-ul exact Behringer**.
- Modelele de insert sunt tot aproximări comportamentale: C5-CMB folosește
  3 compresoare native (crossover 250 Hz / 2.5 kHz), EXCITER/SUB/Tape
  folosesc WaveShaper (saturație), delay-ul și reverb-ul insert folosesc
  DelayNode / ConvolverNode cu impuls sintetizat. SUB-ul nu e un adevărat
  generator de octavă — e joasa saturată, amestecată sub semnal.
- DCA-urile și membrii lor inițiali sunt cei reali din scenă; faderele DCA
  pornesc la 0 dB (vezi mai sus de ce, nu la valorile salvate în scenă).
- **v4.1, limite cinstite**: Q-ul benzilor GEQ (4,32) e o presupunere —
  scena nu ține Q la GEQ; la SPKMAN nu sunt modelate faza, distorsiunea și
  poziția (delay), iar efectul exact al modului „low"/„high" al EQ-ului
  dinamic nu e confirmat; tăierea EQ-ului dinamic e limitată la `deqg` în
  regim staționar, dar pe un sinus jos (61 Hz) măsurarea a dat ~8 dB față
  de plafonul de 6,6 dB — release-ul rapid (20 ms) modulează gain-ul în
  interiorul ciclului, un comportament real al compresorului, nu o eroare
  de plafon. Workletul COMP ia acum `knee` din parametri (înainte era fix
  3 dB) și ține câte o stare pe canal, ca mainurile stereo să nu se
  prăbușească în mono — calea mono e identică cu înainte.

## Fișiere

- `index.html` — toată aplicația (UI + graf audio + parser .snap + cititorul de card)
- `worklet.js` — procesoarele AudioWorklet: modelele GATE / DYNAMICS
  (`wing-proc`), FILTER (`wing-filter`), EQ STD (`wing-eq`), dinamica
  insertului C5-CMB (`wing-dynamics`) și playerul pistelor de pe card
  (`wing-player`). Pagina îl încarcă și ca script obișnuit, ca graficele să
  folosească exact aceleași formule ca sunetul.
- `wing-models.js` — modelele WING (nume, parametri, domenii, valori
  implicite), curbele (EQ, filtru, transfer) și desenul VU-ului.
- `wing-pages.js` — paginile canalului ca în WING Edit: rândul de sus,
  rândul de parametri, graficul de transfer, ENVELOPE, EQ, FILTER SETUP și
  fader-ul WING.
- `wing-faces.js` — panourile aparatelor (LA-2A, 1176, dbx, SSL, Neve, API,
  Fairchild etc.) pentru toate modelele GATE și DYNAMICS.
- `wing-edit.css` — aspectul WING Edit (coloana canalului, pagini, panouri).
- `gen-route-data.js` — regenerează datele scenei incorporate (`BUS_DEFS`,
  `MTX_DEFS`, `MAIN_DEFS`, `FX_DEFS`, `CH_SENDS`, `CH_WING`, `AUX_STRIPS`, `DCA_DEFS`) direct din
  `.snap`, cu parserul din `index.html`:
  `node gen-route-data.js Multumirii.snap --write`

## Ce NU face (încă)

- Toate modelele FX ale WING (reverburi, delay-uri, chorus, flanger, pitch,
  amp-uri, EQ-uri, channel strip-uri, DEQ3, SPKMAN, C5-CMB …) și toate modelele
  de EQ (WING EQ, SOUL, E88, E84, F110, PULSAR, MACH4, PIA 560) sunt simulate.
  Totuși sunt **aproximări** după comportamentul aparatelor, nu DSP-ul
  Behringer bit cu bit. La fel MAXER, AP 90 și AP 180 din TOOL FILTER.
- Un EQ salvat cu un model pe care WING-ul nu-l are în lista de mai sus apare
  ocolit și scrie asta.
- Ieșirile fizice (LOCAL, AES50 …) se editează și se salvează. Nu le auzi pe
  toate deodată, ci pe rând: ascultare pe ieșire în ROUTING sau SOLO pe
  busul / matricea de pe ele.
- Un AUX cântă doar dacă sursa lui e pe card. În Multumirii, AUX1–AUX6 au
  surse care nu sunt pe card (AUX IN, USB). AUX7 / AUX8 primesc întoarcerea
  de la MTX7 / MTX8. În ROUTING le poți da o pistă de pe card.
- Panourile aparatelor sunt desenate după aparatele reale, dar nu sunt
  copiile pixel cu pixel din WING Edit.
- Fără simulare de scenă / feedback (unde stau oamenii față de monitoare).
- Nu încărca niciodată o scenă netestată la biserică și nu schimba scena
  bună în timpul slujbei.
