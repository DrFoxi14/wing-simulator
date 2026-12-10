# AI MIX — structura (plan, încă fără cod)

Un asistent de mixat live, „prost” intenționat: reguli simple, praguri clare, mișcări line, limită de dB pe mișcare, log cu tot ce face și de ce.
Se antrenează **numai pe simulator** (LAB). Pe mixerul real (OSC) ajunge abia după ce trece toate situațiile de test fără greșeală.

## 1. Cele 3 lucruri (nimic mai mult)

| # | Ce face | Regula |
|---|---|---|
| 1 | **Comenzi vocale** („ridică microfonul 3”, „dă vioara mai încet”, „solo pe cor”) | text → *țintă* + *verb* + *cantitate* → o mișcare de fader. Comanda neînțeleasă se scrie în log și **nu face nimic**. |
| 2 | **Solistul** | o voce trece peste −45 dBFS și peste media corului cu ≥ 6 dB timp de 1 s → +4 dB pe fader. Tace 2 s → înapoi la faderul de bază. |
| 3 | **Echilibrul vocilor** | o voce e cu > 3 dB peste mediana vocilor active, 2 s la rând → o coboară în pași de 1 dB până intră în toleranță. Nu coboară niciodată sub baza − 6 dB. |

## 2. Limite (toate reglabile, cu valori implicite)

- max **3 dB pe mișcare** (comenzile vocale: max 6 dB);
- max **±6 dB față de faderul de bază** (cel pus de om);
- rampă de **~1 s** (fără salturi);
- pragul „activ”: **−45 dBFS** pre-fader (după gate / EQ / compresor);
- **omul are prioritate**: dacă miști tu un fader, AI-ul îl lasă în pace, ia noua poziție ca bază și scrie asta în log;
- nu atinge niciodată: Click, TALKBACK, Tracks, Negative Cor, busurile de monitor și MAIN-urile.

## 3. Moduri

- **OFF**;
- **ARATĂ**: doar propune („aș ridica CH14 Daiana +4 dB — solist”) și nu mișcă nimic;
- **FACE**: arată propunerea, numără ~1 s (poți anula), apoi mișcă faderul.

## 4. Fișiere (cum se va împărți codul)

- `wing-ai.js`
  - **motorul pur**: `aiStep(stare, niveluri, fadere, timp)` → `[{t, regula, canal, de_la, la, de_ce}]`. Nu atinge DOM-ul și nici audio, ca să poată fi testat offline și mutat apoi pe OSC fără schimbări.
  - **parserul de comenzi** (română, fără diacritice): numere („microfonul trei”, „canal 14”), nume („vioara”, „Daiana”), roluri („corul”, „vocile”, „solistul”); verbe: ridică / coboară / mai tare / mai încet / solo / scoate solo / mute / înapoi / anulează; cantități: puțin 1,5 dB, implicit 3 dB, mult 6 dB, „cu N dB”.
  - **șoferul live**: citește nivelurile pre-fader din simulator (~10 pe secundă), aplică acțiunile cu `ccSetFdr` (rampă) și ține log-ul.
  - **interfața**: tab-ul LAB → AI MIX (mod, limite, tabelul de roluri, log, căsuța de comandă + 🎤).
- `wing-aiscen.js`
  - **situațiile de test**, cu take-uri sintetice (aceeași sămânță, deci identice de fiecare dată) puse pe canale:
    - **cor + solist**: CH1–7 cor tot timpul, CH14 intră pe strofa 2. Așteptat: CH14 urcă +4 dB în ≤ 2 s de la intrare și revine după ce tace.
    - **două voci, una cu +6 dB**: CH15 și CH16. Așteptat: CH16 coboară în pași de 1 dB până la ±3 dB de CH15, fără să atingă CH15.
    - **comandă în timpul cântecului**: la secunda 10, „dă vioara mai încet”. Așteptat: CH13 −3 dB, nimic altceva nu se mișcă.
  - **rulatorul offline**: rulează motorul pe niveluri calculate (fără să asculți), rapid și determinist → „3/3 trecute”; plus testele Playwright în suită.
  - butonul **RULEAZĂ TOATE**; aceleași așteptări se verifică și la rularea live.

## 5. Roluri (provizoriu, din scena Multumirii)

- **cor**: CH1–7;
- **voci**: CH14 Daiana, CH15 Damaris, CH16 Naomi, CH17 Doria, CH18 ALB, CH19 Talida, CH20 VERDE, CH21 Bobi, CH23 Daria, CH33–39;
- **instrumente**: CH13 vioara, CH9 / CH29 pian, CH24 trompetă, CH25–28 chitări și bas, CH30 tobe;
- **vorbitori**: CH11–12 Amvon;
- **exclus**: CH10 Negative Cor, CH22 AMBIANTA, CH31 Tracks, CH32 Click, CH40 TALKBACK.

Tabelul se înlocuiește cu lista microfoanelor de la Tabor (canal cu canal) când o primim.

## 6. Idei (pentru după primele 3)

- MICROFONIA din LAB ca a 4-a situație de test: AI-ul doar **anunță** „țiuie CH14 la 4,2 kHz” și propune tăietura de EQ, fără s-o facă.
- Un „scor” pe situație: câte mișcări, câți dB în total, câte mișcări inutile (cât mai puține = mai bine).
- Recunoașterea vocală: Web Speech (ro-RO) din Chrome trimite sunetul la Google. Varianta offline (Whisper local) vine mai târziu.
- Pasul 2: același motor, alt „șofer”: OSC către WING (citește meterele, trimite faderele). Mai întâi doar în modul ARATĂ, pe o repetiție.
