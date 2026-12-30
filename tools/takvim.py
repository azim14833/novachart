#!/usr/bin/env python3
"""NovaChart ekonomik takvim: ForexFactory (Fair Economy) haftalık JSON akışını indirip out/takvim.json yazar.
Web sürümü tarayıcıdan doğrudan okuyamadığı (CORS) için GitHub Actions bunu 'takvim' dalına koyar."""
import json, os, sys, time, urllib.request
OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
os.makedirs(OUT, exist_ok=True)
U = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json'
for i in range(3):
    try:
        with urllib.request.urlopen(urllib.request.Request(U, headers={'User-Agent': 'NovaChart-takvim/1.0 (+https://github.com/azim14833/novachart)'}), timeout=30) as r:
            j = json.loads(r.read().decode())
        break
    except Exception as e:
        print('deneme', i + 1, e); time.sleep(10 * (i + 1))
else:
    sys.exit('takvim alınamadı')
if not isinstance(j, list) or len(j) < 10: sys.exit('takvim beklenen biçimde değil')
keep = ('title', 'country', 'date', 'impact', 'forecast', 'previous')
ev = [{k: x.get(k, '') for k in keep} for x in j if isinstance(x, dict)]
with open(os.path.join(OUT, 'takvim.json'), 'w') as f: json.dump({'u': int(time.time()), 'kaynak': 'ForexFactory / Fair Economy', 'ev': ev}, f, ensure_ascii=False, separators=(',', ':'))
print('tamam', len(ev), 'olay')
