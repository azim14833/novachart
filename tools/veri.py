#!/usr/bin/env python3
"""NovaChart web veri deposu: BIST hisseleri ve endeksleri için günlük mumları indirir, out/<SEMBOL>.json yazar.
Kaynak: İş Yatırım günlük hisse verisi (kapanış, en düşük, en yüksek, hacim; açılış yok: bir önceki kapanış kullanılır).
Yahoo Finance GitHub sunucularına 429 verdiği için yalnız --yahoo ile denenir.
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

from datetime import date, timedelta
ISY = 'https://www.isyatirim.com.tr/_layouts/15/Isyatirim.Website/Common/Data.aspx/HisseTekil?hisse={}&startdate={}&enddate={}'
YEARS = 3

def _f(x):
    try: return float(str(x).replace(',', '.'))
    except Exception: return None

def isy(code):
    rows, end = {}, date.today()
    def take(V):
        for r in V:
            K = {kk.upper(): vv for kk, vv in r.items()}
            t = K.get('HGDG_TARIH') or next((v for kk, v in K.items() if 'TARIH' in kk), None)
            c = _f(K.get('HGDG_KAPANIS')); lo = _f(K.get('HGDG_MIN')); hi = _f(K.get('HGDG_MAX')); vol = _f(K.get('HGDG_HACIM')) or 0
            if not t or not c or c <= 0: continue
            try: dd = date(int(t[6:10]), int(t[3:5]), int(t[0:2]))
            except Exception: continue
            rows[int(time.mktime(dd.timetuple())) + 7 * 3600] = [c, lo or c, hi or c, vol]
    # önce tek istekle tüm aralık; kısa gelirse yıllık parçalara böl
    st = end - timedelta(days=365 * YEARS)
    take((http(ISY.format(code, st.strftime('%d-%m-%Y'), end.strftime('%d-%m-%Y'))) or {}).get('value') or [])
    if len(rows) < 200 * YEARS:
        for k in range(YEARS):
            e = end - timedelta(days=365 * k); s0 = e - timedelta(days=364)
            V = (http(ISY.format(code, s0.strftime('%d-%m-%Y'), e.strftime('%d-%m-%Y'))) or {}).get('value') or []
            take(V)
            if k == 0 and not V: break
            time.sleep(0.2)
    out, prev = [], None
    for ts in sorted(rows):
        c, lo, hi, vol = rows[ts]; o = prev if prev else c
        hi = max(hi, o, c); lo = min(lo, o, c)
        out.append([ts, float(f'{o:.6g}'), float(f'{hi:.6g}'), float(f'{lo:.6g}'), float(f'{c:.6g}'), int(vol)])
        prev = c
    return out

def one_isy(y):
    code = y[:-3] if y.endswith('.IS') else y
    d = isy(code)
    if len(d) < 30: return y, None
    rec = {'s': y, 'cur': 'TRY', 'tz': 'Europe/Istanbul', 'u': int(time.time()), 'src': 'İş Yatırım günlük (açılış = önceki kapanış)', 'd': d, 'h': []}
    with open(os.path.join(OUT, fname(y)), 'w') as f: json.dump(rec, f, separators=(',', ':'))
    return y, [len(d), 0, d[-1][0]]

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
    syms = ['XU100.IS', 'XU030.IS', 'XBANK.IS'] + bist_list()  # piyasa değerine göre büyükten küçüğe
    print('sembol', len(syms), flush=True)
    t = [one_isy(y) for y in ('THYAO.IS', 'GARAN.IS')]
    print('deneme', t, STAT, flush=True)
    if not any(x[1] for x in t): sys.exit('İş Yatırım erişimi yok: ' + json.dumps(STAT))
    idx, fail, t0 = {}, [], time.time()
    BUDGET = 80 * 60  # 80 dk sonra eldekini yayımla; kalanlar bir sonraki çalıştırmada
    def job(y):
        if time.time() - t0 > BUDGET: return y, 'atla'
        return one_isy(y)
    with ThreadPoolExecutor(3) as ex:
        for n, (y, r) in enumerate(ex.map(job, syms)):
            if r == 'atla': fail.append(y)
            elif r: idx[y] = r
            else: fail.append(y)
            if n % 50 == 0: print(n, len(syms), len(idx), STAT, int(time.time() - t0), 'sn', flush=True)
    if '--yahoo' in sys.argv:
        prime()
        for y, r in map(one, EXTRA):
            if r: idx[y] = r
            else: fail.append(y)
    with open(os.path.join(OUT, 'index.json'), 'w') as f:
        json.dump({'u': int(time.time()), 'n': len(idx), 's': idx, 'fail': fail}, f, separators=(',', ':'))
    print('tamam', len(idx), 'başarısız', len(fail))
    if len(idx) < 50: sys.exit('çok az sembol indirildi')

if __name__ == '__main__': main()
