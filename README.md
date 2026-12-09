# Wing Simulator — virtual Behringer WING, în browser

Un Behringer WING virtual, pe web: încarci scena ta (`.snap`) sau folosești
scena Multumirii, alegi un canal, tragi de butoane și auzi pe loc ce face
fiecare — inclusiv ce se întâmplă dacă faci greșit.

Live: **https://drfoxi14.github.io/wing-simulator/**

## Ce face (v1.3)

- **Ca WING-Edit**: bara de sus cu logo WING + canalul selectat, LOAD/SAVE,
  nav stânga (MIXVIEW + bănci de canale CH 1–16 / 17–32 / 33–40 / 1–40),
  panou MONITOR / LR în dreapta (DIM, MUTE, MONO chiar lucrează pe ieșire).
- **Suprafața mixerului (v1.2)**: toate canalele din bancă unul lângă altul,
  ca pe WING — fiecare cu faderul lui vertical, SOLO / MUTE (chiar
  funcționează pe canalul care cântă), culoare și nivel în dB. Atingi un canal
  și ți se deschide strip-ul lui complet dedesubt.
- **Strip real din scenă**: INPUT (sursă, gain, 48V din scenă), FILTER
  (LO CUT), MAIN (pan, SOLO / MUTE), grafic EQ cu curba reală a strip-ului
  (v1.1), benzi EQ, fader vertical — pentru 18 canale din scena Multumirii
  (Cor 1–7, Amvon, Vioara, Mic 1, Rode 1–2, chitare, Bass, Pian, Tobe).
- **Dinamică**: Gate, LA-2A, COMP standard WING, 1176 (FET) — cu slideri
  live pentru fiecare parametru (prag, range/ratio, attack, release, peak).
- **Preseturi**: Actual (cum e în scenă), Rețeta (rețeta cinematică:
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
  WING §11.2 Dynamics**.
- Valorile strip-ului sunt cele reale din `Multumirii.snap` (Biserica Tabor),
  citite cu [snap-reader](https://drfoxi14.github.io/snap-reader/).
- Modelele de dinamică sunt portări în `AudioWorklet` ale modelelor
  comportamentale din `wing_lab.py` (gate expander, LA soft-knee cu release
  dependent de program, FET hard-knee rapid). Aproximează comportamentul
  (attack/release, knee, gain reduction) — **nu sunt DSP-ul exact Behringer**.

## Fișiere

- `index.html` — toată aplicația (UI + graf audio + parser .snap)
- `worklet.js` — procesorul de dinamică (AudioWorklet)

## Ce NU face (încă)

- Nu e mixerul întreg: un singur canal odată, fără FX (reverb/delay),
  fără busuri/mainuri, fără simulare de scenă/feedback (aia vine în v2,
  după prima înregistrare reală).
- Nu încărca niciodată o scenă netestată la biserică și nu schimba scena
  bună în timpul slujbei.
