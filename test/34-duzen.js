// NovaChart 6.6: profesyonel düzen ve düzeltmeler
const { chromium, APP, ok, title, summary, block } = require('./lib');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const mk = async (route) => { const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); await block(c); if (route) await c.route('https://raw.githubusercontent.com/**', route); const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message)); await p.goto(APP); await p.waitForTimeout(1500); return p };
  const p = await mk(r => r.fulfill({ status: 404, body: '' }));
  title('Sayfa başlıkları');
  for (const [v, t] of [['crypto', 'Kripto'], ['calendar', 'Ekonomik takvim'], ['news', 'Haberler'], ['alerts', 'Alarmlar'], ['journal', 'İşlem günlüğü'], ['multi', 'Çoklu grafik']]) {
    await p.evaluate(v => setView(v), v); await p.waitForTimeout(100);
    ok(`${v}: başlık "${t}" görünüyor, diğerleri gizli`, await p.evaluate(([v, t]) => { const h = q('#pgh-' + v); return h && !h.hidden && h.textContent.includes(t) && [...document.querySelectorAll('.pgh')].filter(x => !x.hidden).length === 1 }, [v, t]));
  }
  await p.evaluate(() => setView('chart')); await p.waitForTimeout(100);
  ok('grafik sayfasında başlık yok (çalışma alanı)', await p.evaluate(() => [...document.querySelectorAll('.pgh')].every(x => x.hidden)));
  title('Düzeltmeler');
  await p.evaluate(() => { let f = q('#drlist'); if (!f) { f = document.createElement('div'); f.id = 'drlist'; document.body.appendChild(f) } f.hidden = false; setView('news') });
  ok('çizim listesi başka sayfaya geçince kapanıyor', await p.evaluate(() => q('#drlist').hidden));
  await p.evaluate(() => setView('journal')); await p.waitForTimeout(200);
  ok('günlükte işlem yokken en büyük düşüş "–" (−0 değil)', await p.evaluate(() => !/-0\b|−0\b/.test(q('#v-journal').innerText.split('Maks. düşüş')[1].slice(0, 6))), await p.evaluate(() => q('#v-journal').innerText.split('Maks. düşüş')[1].slice(0, 12)));
  ok('kripto ısı haritası sabit paraları dışarıda bırakır', await p.evaluate(() => STBL.test('USDCUSDT') && STBL.test('FDUSDUSDT') && !STBL.test('BTCUSDT') && !STBL.test('SOLUSDT')));
  await p.evaluate(() => setView('alerts')); await p.waitForTimeout(150);
  ok('alarm seçenekleri anahtar görünümünde (küçük, yuvarlak)', await p.evaluate(() => { const c = q('#asn'), s = getComputedStyle(c); return c.offsetWidth <= 40 && c.offsetHeight <= 24 && parseFloat(s.borderRadius) > 8 }));
  await p.evaluate(() => setView('calendar')); await p.waitForTimeout(2500);
  ok('takvim yüklenemezse açıklayıcı kart ve kaynağa bağlantı', await p.evaluate(() => !!q('#cal .calx a[href*="forexfactory.com"]') && (q('#cal').innerText.match(/izin vermiyor/g) || []).length === 1));
  title('Yenilikler ve hakkında');
  await p.click('#abtn'); await p.waitForTimeout(200);
  ok('kenar çubuğundan açılıyor: sürüm, yenilikler, veri kaynakları, yasal uyarı', await p.evaluate(() => { const d = q('#about'); return d.open && /NovaChart 7\.0/.test(d.textContent) && d.querySelectorAll('.abl li').length >= 8 && /Yasal uyarı/.test(d.textContent) && /yatırım tavsiyesi değildir/i.test(d.textContent) }));
  await p.click('#about [data-abx]'); ok('kapatılıyor', await p.evaluate(() => !q('#about').open));
  ok('paylaşım önizlemesi ve sekme simgesi bilgileri', await p.evaluate(() => !!document.querySelector('link[rel=icon]') && !!document.querySelector('meta[property="og:title"]') && !!document.querySelector('meta[property="og:image"]')));
  title('Takvim veri deposu');
  const ev = Array.from({ length: 12 }, (_, i) => ({ title: 'Olay ' + i, country: i % 2 ? 'USD' : 'EUR', date: new Date(Date.now() + (i + 1) * 36e5).toISOString(), impact: i % 3 ? 'Medium' : 'High', forecast: '1.0%', previous: '0.9%' }));
  const p2 = await mk(r => r.request().url().includes('/takvim/takvim.json') ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ u: 1, ev }) }) : r.fulfill({ status: 404, body: '' }));
  await p2.evaluate(() => loadCal()); await p2.waitForTimeout(500); await p2.evaluate(() => setView('calendar')); await p2.waitForTimeout(300);
  ok('ForexFactory engelliyken takvim depodan geliyor', await p2.evaluate(() => EV.length === 12 && !q('.calx') && /Olay 0/.test(q('#cal').textContent)));
  ok('sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('34-duzen');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
