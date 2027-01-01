// NovaChart 7.1: arama tüm yatırım araçlarını kapsar
const { chromium, APP, ok, title, summary, block } = require('./lib');
const DB = { global: [['BIST:THYAO', ['THYAO', 'Turk Hava Yollari', 343, 0.3, 'BIST', 'stock', 'TRY', 'delayed_streaming_900']], ['NASDAQ:QQQ', ['QQQ', 'Invesco QQQ Trust', 520, 0.5, 'NASDAQ', 'fund', 'USD', 'delayed_streaming_900']]],
  forex: [['FX_IDC:USDTRY', ['USDTRY', 'U.S. DOLLAR / TURKISH LIRA', 43.2, 0.1, 'FX_IDC', 'forex', 'TRY', 'streaming']], ['FX_IDC:EURTRY', ['EURTRY', 'EURO / TURKISH LIRA', 54.6, 0.2, 'FX_IDC', 'forex', 'TRY', 'streaming']]],
  futures: [['BIST:XU0301!', ['XU0301!', 'BIST 30 INDEX FUTURES', 12900, 1.1, 'BIST', 'futures', 'TRY', 'delayed_streaming_900']], ['BIST:XU030G2027', ['XU030G2027', 'BIST 30 INDEX FUTURES (Feb 2027)', 13100, 1, 'BIST', 'futures', 'TRY', 'delayed_streaming_900']], ['COMEX:GC1!', ['GC1!', 'Gold Futures', 3596, 0.4, 'COMEX', 'futures', 'USD', 'delayed_streaming_600']]],
  cfd: [['TVC:GOLD', ['GOLD', 'CFDs on Gold (US$ / OZ)', 3590, 0.3, 'TVC', 'commodity', 'USD', 'streaming']]],
  bond: [['TVC:TR10Y', ['TR10Y', 'Turkey 10 Year Government Bonds Yield', 34.69, -0.5, 'TVC', 'bond', 'PCT', 'streaming']]] };
(async () => {
  const b = await chromium.launch(); const errs = [], bodies = [];
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); await block(c);
  await c.route('https://scanner.tradingview.com/**', async r => { const mk = r.request().url().split('.com/')[1].split('/')[0]; let j = {}; try { j = JSON.parse(r.request().postData() || '{}') } catch (e) { } bodies.push({ mk, j });
    let data = []; if (j.symbols) data = DB.bond.filter(([s]) => j.symbols.tickers.includes(s)).map(([s, d]) => ({ s, d })); else if (DB[mk]) { const f = (j.filter || []).find(x => x.operation == 'match'); const re = f ? new RegExp(f.right.split(' ')[0], 'i') : /./; data = DB[mk].filter(([s, d]) => re.test(d[0] + ' ' + d[1]) || !f).map(([s, d]) => ({ s, d })) }
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ totalCount: data.length, data }) }) });
  const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message)); await p.goto(APP); await p.waitForTimeout(1500);
  const ara = async t => { await p.fill('#sq', t); await p.waitForTimeout(900); return p.evaluate(() => srchRows().map(x => x.it.k + '|' + x.it.c + '|' + x.it.n)) };
  title('Türkçe arama');
  ok('Türkçe sözcükler çevriliyor (dolar→USD, altın→GOLD, tahvil→10Y, petrol→OIL)', await p.evaluate(() => trQ('dolar') === 'USD' && trQ('altin') === 'GOLD' && trQ('tahvil') === '10Y' && trQ('petrol') === 'OIL'));
  const r1 = await ara('dolar');
  ok('"dolar": döviz çifti (USDTRY) sonuçlarda, kategori Forex', r1.some(x => /\|Forex\|/.test(x) && /USDTRY|U\.S\. DOLLAR/.test(x)), JSON.stringify(r1.slice(0, 8)));
  ok('4 piyasada birden aranıyor (hisse/fon, döviz, vadeli, CFD); tahvil sözcüğünde devlet tahvili faizleri', ['global', 'forex', 'futures', 'cfd'].every(m => bodies.some(x => x.mk == m)));
  const r2 = await ara('viop');
  ok('"viop": BIST vadeli, yalnız sürekli kontrat (XU0301!), tarihli kontrat yok', r2.some(x => /^XU030\.VIOP\|Vadeli\|/.test(x)) && !r2.some(x => /XU030G2027/.test(x)), JSON.stringify(r2.slice(0, 6)));
  const r3 = await ara('tahvil');
  ok('"tahvil": Türkiye 10 yıllık faizi, kategori Tahvil', r3.some(x => /TR10Y/.test(x) && /\|Tahvil\|/.test(x)), JSON.stringify(r3.slice(0, 6)));
  ok('alakasız sonuç elenir (çeyrek aramasında tahvil/döviz yok)', (await ara('ceyrek')).every(x => !/\|(Tahvil|Forex|Vadeli)\|/.test(x)));
  const r4 = await ara('qqq');
  ok('ETF/fon sonuçları (QQQ)', r4.some(x => /QQQ/.test(x) && /\|ETF\|/.test(x)), JSON.stringify(r4.slice(0, 6)));
  title('Altın ürünleri');
  const r5 = await ara('ceyrek');
  ok('"çeyrek": Çeyrek Altın (teorik) katalogda', r5.some(x => /^CEYREKALTIN\|Emtia\|Çeyrek Altın/.test(x)), JSON.stringify(r5.slice(0, 5)));
  ok('cumhuriyet, 22 ayar, gram gümüş katalogda', await p.evaluate(() => ['CUMHURIYETALTIN', 'AYAR22', 'GRAMGUMUS', 'YARIMALTIN', 'TAMALTIN'].every(k => CATI.some(x => x.k == k))));
  const px = await p.evaluate(() => { regSym(CATI.find(x => x.k == 'CEYREKALTIN')); regSym(CATI.find(x => x.k == 'GRAMGUMUS')); LP.map.GRAMALTIN = { p: 6000, chg: 0.5, src: 'x', t: Date.now() }; LP.map.XAGUSD = { p: 40, chg: 1, src: 'x', t: Date.now() }; LP.map.USDTRY = { p: 43, chg: 0.1, src: 'x', t: Date.now() }; auxTick(); return { c: LP.map.CEYREKALTIN, g: LP.map.GRAMGUMUS, cur: symCur('CEYREKALTIN') } });
  ok('çeyrek = gram altın × 1,6035 (teorik, işçilik hariç yazıyor)', Math.abs(px.c.p - 6000 * 1.6035) < 1e-6 && /teorik has değeri, işçilik hariç/.test(px.c.src), JSON.stringify(px.c));
  ok('gram gümüş = ons gümüş × USD/TRY ÷ 31,1035; para birimi TL', Math.abs(px.g.p - 40 * 43 / 31.1034768) < 1e-6 && px.cur === 'TRY', JSON.stringify(px.g));
  const h = await p.evaluate(() => { const B = []; for (let i = 0; i < 50; i++)B.push({ t: i * 864e5, o: 100 + i, h: 101 + i, l: 99 + i, c: 100 + i, v: 1 }); cache.GRAMALTIN5 = B; HIST.GRAMALTIN5 = 1; auxHist('CEYREKALTIN'); return { h: HIST.CEYREKALTIN5, c: cache.CEYREKALTIN5 && cache.CEYREKALTIN5[10].c } });
  ok('çeyrek altın geçmişi gram altın geçmişinden türetiliyor', h.h && Math.abs(h.c - 110 * 1.6035) < 1e-6, JSON.stringify(h));
  ok('arama kutusunun ipucu yeni kapsamı anlatıyor', await p.evaluate(() => /VİOP, tahvil/.test(q('#sq').placeholder)));
  ok('sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('38-arama');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
