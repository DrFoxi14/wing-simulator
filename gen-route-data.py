#!/usr/bin/env python3
"""Genereaza const-urile JS de rutare pentru Wing Simulator (v4) din
Multumirii.readable.json (snap-reader). Ruleaza din ~/workspace:
  python3 wing-simulator/gen-route-data.py > /tmp/route-data.js
Apoi copiaza blocul in index.html (dupa FX_SLOTS).
Reguli: EQ ca in scena (benzi cu gain 0 sunt deja omise de snap-reader);
senduri doar cele on si > -60 dB (aceeasi regula ca snap-reader)."""
import json

d = json.load(open('snap-reader/out/Multumirii.readable.json'))

def bands(eq):
    out = []
    for b in (eq or {}).get('bands', []):
        e = {'band': b['band'], 'gain_db': b['gain_db']}
        if 'freq_hz' in b:
            e['freq_hz'] = b['freq_hz']
        if 'q' in b:
            e['q'] = b['q']
        e['type'] = b.get('type', 'PEQ')
        out.append(e)
    return out

bus_defs = []
for b in d['buses']:
    e = {'id': b['id'], 'name': b['name'], 'fader_db': b['fader_db'],
         'mode': b.get('bus_mode', 'PRE'), 'eq': bands(b.get('eq'))}
    if b.get('mono'):
        e['mono'] = True
    if b.get('polarity_inverted'):
        e['pol'] = True
    bus_defs.append(e)

mtx_defs = []
for m in d['matrices']:
    e = {'id': m['id'], 'name': m['name'], 'fader_db': m['fader_db'],
         'mode': m.get('bus_mode', 'PRE'), 'eq': bands(m.get('eq'))}
    if m.get('output_delay_ms') is not None:
        e['delay_ms'] = m['output_delay_ms']
    mtx_defs.append(e)

main_defs = []
for m in d['mains']:
    e = {'id': m['id'], 'name': m['name'], 'fader_db': m['fader_db'],
         'eq': bands(m.get('eq'))}
    if m.get('mono'):
        e['mono'] = True
    if m.get('output_delay_ms') is not None:
        e['delay_ms'] = m['output_delay_ms']
    if m.get('trim_db') is not None:
        e['trim_db'] = m['trim_db']
    main_defs.append(e)

ch_sends = {}
for ch in d['channels']:
    s = {'bus': {}, 'mtx': {}, 'main': {}}
    for x in ch.get('sends_to_bus') or []:
        tid = x['target'].split(' ')[0]
        s['bus'][tid] = {'lvl': x['level_db'], 'tap': x.get('mode', 'PRE')}
    for x in ch.get('sends_to_matrix') or []:
        tid = x['target'].split(' ')[0]
        s['mtx'][tid] = {'lvl': x['level_db'], 'tap': x.get('mode', 'POST')}
    for x in ch.get('sends_to_main') or []:
        tid = x['target'].split(' ')[0]
        s['main'][tid] = {'lvl': x['level_db']}
    ch_sends[ch['id']] = s

print('const BUS_DEFS = ' + json.dumps(bus_defs, ensure_ascii=False, separators=(',', ':')) + ';')
print('const MTX_DEFS = ' + json.dumps(mtx_defs, ensure_ascii=False, separators=(',', ':')) + ';')
print('const MAIN_DEFS = ' + json.dumps(main_defs, ensure_ascii=False, separators=(',', ':')) + ';')
print('const CH_SENDS = ' + json.dumps(ch_sends, ensure_ascii=False, separators=(',', ':')) + ';')
print(f'// busuri: {len(bus_defs)}, matrice: {len(mtx_defs)}, mainuri: {len(main_defs)}, canale cu senduri: {len(ch_sends)}',
      file=__import__('sys').stderr)
