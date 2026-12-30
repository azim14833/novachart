#!/usr/bin/env python3
"""NovaChart web veri deposu: BIST hisseleri ve dünya endeksleri için Yahoo Finance
günlük (5 yıl) ve saatlik (3 ay) mumlarını indirir, out/<SEMBOL>.json olarak yazar.
GitHub Actions'ta çalışır; sonuç 'veri' dalına yüklenir ve web sürümü buradan okur.
Yalnız standart kütüphane kullanır."""
import json, os, re, sys, time, http.cookiejar, urllib.request, urllib.error, urllib.parse
from concurrent.futures import ThreadPoolExecutor

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36', 'Accept': 'application/json'}
EXTRA = ['XU100.IS', 'XU030.IS', 'XBANK.IS', '^GSPC', '^NDX', '^DJI', '^GDAXI', '^FTSE', '^N225', '^IXIC', '^RUT', '^VIX', '^FCHI',
         '^STOXX50E', '^HSI', '000001.SS', '^KS11', '^BSESN', '^NSEI', '^GSPTSE', '^BVSP', '^SSMI', '^AEX', '^IBEX', 'DX-Y.NYB',
         'ZW=F', 'ZC=F', 'ZS=F', 'KC=F', 'SB=F', 'CC=F', 'CT=F']

JAR = http.cookiejar.CookieJar()
OPENER = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(JAR))
STAT = {'429': 0, 'err': 0}

def prime():
    # Yahoo bazı bölgelerde/sunucularda çerez ister: önce çerez al
    for u in ('https://fc.yahoo.com', 'https://finance.yahoo.com/quote/AAPL'):
        try: OPENER.open(urllib.request.Request(u, headers=UA), timeout=15).read(2000)
        except Exception: pass

def fname(y): return re.sub(r'[^A-Za-z0-9.\-]', '_', y) + '.json'

def http(url, data=None, tries=3):
    for i in range(tries):
        try:
            h = dict(UA)
            if data: h['Content-Type'] = 'application/json'
            with OPENER.open(urllib.request.Request(url, data=data, headers=h), timeout=25) as r:
                return json.loads(r.read().decode())
        except urllib.error.HTTPError as e:
            if e.code in (400, 404): return None
            STAT['429' if e.code == 429 else 'err'] += 1
            if i == 0 and STAT['err'] + STAT['429'] <= 3: print('HTTP', e.code, url[:90], flush=True)
            time.sleep(3 + i * 5)
        except Exception as e:
            STAT['err'] += 1
            if STAT['err'] <= 3: print('hata', type(e).__name__, url[:90], flush=True)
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

def one(y):
    d = chart(y, '5y', '1d')
    if not d: return y, None
    h = chart(y, '3mo', '60m')
    m = d.get('meta') or {}
    rec = {'s': y, 'cur': m.get('currency', ''), 'tz': m.get('exchangeTimezoneName', ''), 'u': int(time.time()), 'd': pack(d), 'h': pack(h) if h else []}
    if len(rec['d']) < 30: return y, None
    with open(os.path.join(OUT, fname(y)), 'w') as f: json.dump(rec, f, separators=(',', ':'))
    return y, [len(rec['d']), len(rec['h']), rec['d'][-1][0]]

def main():
    os.makedirs(OUT, exist_ok=True)
    prime()
    syms = bist_list() + EXTRA
    print('sembol', len(syms), flush=True)
    t = [one(y) for y in ('THYAO.IS', '^GSPC')]
    print('deneme', t, STAT, flush=True)
    if not any(x[1] for x in t): sys.exit('Yahoo erişimi yok: ' + json.dumps(STAT))
    idx, fail = {}, []
    with ThreadPoolExecutor(4) as ex:
        for n, (y, r) in enumerate(ex.map(one, syms)):
            if r: idx[y] = r
            else: fail.append(y)
            if n % 50 == 0: print(n, len(syms), len(idx), STAT, flush=True)
    with open(os.path.join(OUT, 'index.json'), 'w') as f:
        json.dump({'u': int(time.time()), 'n': len(idx), 's': idx, 'fail': fail}, f, separators=(',', ':'))
    print('tamam', len(idx), 'başarısız', len(fail))
    if len(idx) < 50: sys.exit('çok az sembol indirildi')

if __name__ == '__main__': main()
