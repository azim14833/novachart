#!/usr/bin/env python3
"""NovaChart web veri deposu: BIST hisseleri ve dünya endeksleri için Yahoo Finance
günlük (5 yıl) ve saatlik (3 ay) mumlarını indirir, out/<SEMBOL>.json olarak yazar.
GitHub Actions'ta çalışır; sonuç 'veri' dalına yüklenir ve web sürümü buradan okur.
Yalnız standart kütüphane kullanır."""
import json, os, re, sys, time, urllib.request, urllib.error, urllib.parse

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36', 'Accept': 'application/json'}
EXTRA = ['XU100.IS', 'XU030.IS', 'XBANK.IS', '^GSPC', '^NDX', '^DJI', '^GDAXI', '^FTSE', '^N225', '^IXIC', '^RUT', '^VIX', '^FCHI',
         '^STOXX50E', '^HSI', '000001.SS', '^KS11', '^BSESN', '^NSEI', '^GSPTSE', '^BVSP', '^SSMI', '^AEX', '^IBEX', 'DX-Y.NYB',
         'ZW=F', 'ZC=F', 'ZS=F', 'KC=F', 'SB=F', 'CC=F', 'CT=F']

def fname(y): return re.sub(r'[^A-Za-z0-9.\-]', '_', y) + '.json'

def http(url, data=None, tries=4):
    for i in range(tries):
        try:
            h = dict(UA)
            if data: h['Content-Type'] = 'application/json'
            with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=h), timeout=25) as r:
                return json.loads(r.read().decode())
        except urllib.error.HTTPError as e:
            if e.code in (400, 404): return None
            time.sleep(2 + i * 4)
        except Exception:
            time.sleep(2 + i * 3)
    return None

def bist_list():
    body = json.dumps({'columns': ['name'], 'filter': [{'left': 'type', 'operation': 'equal', 'right': 'stock'}],
                       'sort': {'sortBy': 'market_cap_basic', 'sortOrder': 'desc'}, 'range': [0, 900]}).encode()
    j = http('https://scanner.tradingview.com/turkey/scan', body)
    L = [str(x['d'][0]) for x in (j or {}).get('data', []) if re.fullmatch(r'[A-Z0-9]{2,8}', str(x['d'][0]))]
    if len(L) < 100:
        L = [x.strip() for x in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bist-yedek.txt')) if x.strip()]
    return [x + '.IS' for x in dict.fromkeys(L)]

def chart(y, rng, itv):
    for host in ('query1', 'query2'):
        j = http(f'https://{host}.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(y)}?range={rng}&interval={itv}&includePrePost=false')
        R = j and (j.get('chart') or {}).get('result')
        if R: return R[0]
    return None

def pack(R):
    t = R.get('timestamp') or []; q = ((R.get('indicators') or {}).get('quote') or [{}])[0]; o = []
    for i, ts in enumerate(t):
        try: v = [q[k][i] for k in ('open', 'high', 'low', 'close')]
        except (KeyError, IndexError, TypeError): continue
        if any(x is None for x in v): continue
        vol = ((q.get('volume') or [])[i:i + 1] or [0])[0] or 0
        o.append([ts] + [float(f'{x:.6g}') for x in v] + [int(vol)])
    return o

def main():
    os.makedirs(OUT, exist_ok=True)
    syms = bist_list() + EXTRA
    idx, fail = {}, []
    for n, y in enumerate(syms):
        d = chart(y, '5y', '1d')
        if not d: fail.append(y); continue
        h = chart(y, '3mo', '60m')
        m = d.get('meta') or {}
        rec = {'s': y, 'cur': m.get('currency', ''), 'tz': m.get('exchangeTimezoneName', ''), 'u': int(time.time()), 'd': pack(d), 'h': pack(h) if h else []}
        if len(rec['d']) < 30: fail.append(y); continue
        with open(os.path.join(OUT, fname(y)), 'w') as f: json.dump(rec, f, separators=(',', ':'))
        idx[y] = [len(rec['d']), len(rec['h']), rec['d'][-1][0]]
        time.sleep(0.25)
        if n % 50 == 0: print(n, len(syms), y, flush=True)
    with open(os.path.join(OUT, 'index.json'), 'w') as f:
        json.dump({'u': int(time.time()), 'n': len(idx), 's': idx, 'fail': fail}, f, separators=(',', ':'))
    print('tamam', len(idx), 'başarısız', len(fail))
    if len(idx) < 50: sys.exit('çok az sembol indirildi')

if __name__ == '__main__': main()
