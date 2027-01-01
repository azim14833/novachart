// NovaChart 6.8: tanıtım sayfası (index.html) ve terminal adresi (app.html)
const { chromium, ok, title, summary, block } = require('./lib'); const path = require('path'), fs = require('fs');
const L = 'file://' + path.resolve(__dirname, '../landing.html');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); await block(c);
  await c.route('https://scanner.tradingview.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data: [{ s: 'BIST:XU100', d: [11516.8, 0.36] }, { s: 'BIST:THYAO', d: [343, -2.08] }] }) }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(L + '?tanitim'); await p.waitForTimeout(1200);
  title('Tanıtım sayfası');
  ok('başlık, iki eylem (terminal ve APK), canlı tahta', await p.evaluate(() => /tek terminalde/.test(document.querySelector('h1').textContent) && !!document.querySelector('.hero a[href="app.html"]') && !!document.querySelector('.hero a[href="NovaChart.apk"]') && document.querySelectorAll('.board .row').length === 6));
  ok('tahta TradingView verisiyle doluyor (BIST 100, THYAO düşüş kırmızı)', await p.evaluate(() => { const r = document.querySelector('#r2'), t = document.querySelector('#r3'); return /11\.516,80/.test(r.textContent) && t.querySelector('.c').classList.contains('d') && /canlı/.test(document.querySelector('#lv').textContent) }));
  ok('özellikler (6), veri kaynakları tablosu, Android bölümü, yasal uyarı', await p.evaluate(() => document.querySelectorAll('.feat > div').length === 6 && document.querySelectorAll('#veri tbody tr').length === 5 && !!document.querySelector('#android') && /yatırım tavsiyesi değildir/.test(document.body.textContent)));
  ok('görsellerin alt metni var', await p.evaluate(() => [...document.images].every(i => i.alt.length > 10)));
  ok('büyük harfli etiket ya da ok işareti yok', await p.evaluate(() => ![...document.querySelectorAll('*')].some(e => getComputedStyle(e).textTransform === 'uppercase') && !/→/.test(document.body.textContent)));
  const p2 = await c.newPage(); await p2.goto(L + '#chart').catch(() => { }); await p2.waitForTimeout(800);
  ok('kısayoldan (#chart) gelen terminale yönleniyor', /app\.html#chart$/.test(p2.url()), p2.url());
  const m = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await block(m);
  const mp = await m.newPage(); mp.on('pageerror', e => errs.push(e.message)); await mp.goto(L); await mp.waitForTimeout(800);
  ok('telefonda yatay taşma yok', await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), await mp.evaluate(() => document.documentElement.scrollWidth));
  const man = JSON.parse(fs.readFileSync(path.join(__dirname, '../manifest.webmanifest'), 'utf8'));
  ok('kurulu uygulama app.html ile açılıyor, kısayollar app.html#…', man.start_url === 'app.html' && man.shortcuts.every(s => s.url.startsWith('app.html#')));
  ok('service worker app.html\'i önbelleğe alıyor', fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8').includes("'./app.html'"));
  ok('sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('35-tanitim');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
