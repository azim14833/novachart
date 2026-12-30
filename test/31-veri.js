// NovaChart 6.3: web sürümünde BIST/endeks geçmişi — GitHub 'veri' dalı
const { chromium, APP, ok, title, summary, block } = require('./lib');
const mk = (n, step, p0) => { const A = [], t0 = Math.floor(Date.now() / 1000) - n * step; let x = p0; for (let i = 0; i < n; i++) { x *= 1 + 0.002 * Math.sin(i / 5) + 0.0005; A.push([t0 + i * step, +(x * .995).toFixed(2), +(x * 1.01).toFixed(2), +(x * .99).toFixed(2), +x.toFixed(2), 1000 + i]) } return A };
const FILES = {
  'index.json': { u: Math.floor(Date.now() / 1000) - 3600, n: 2, s: { 'THYAO.IS': [300, 200, 0], 'XU100.IS': [300, 200, 0] } },
  'THYAO.IS.json': { s: 'THYAO.IS', cur: 'TRY', tz: 'Europe/Istanbul', u: 0, d: mk(300, 86400, 250), h: mk(200, 3600, 330) },
  'XU100.IS.json': { s: 'XU100.IS', cur: 'TRY', tz: 'Europe/Istanbul', u: 0, d: mk(300, 86400, 9000), h: mk(200, 3600, 11000) },
};
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = async (opt = {}) => { const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...opt }); await block(c); const hits = [];
    await c.route('https://raw.githubusercontent.com/**', r => { const u = r.request().url(); if (!u.includes('/veri/')) return r.fulfill({ status: 404, body: '404' }); const f = decodeURIComponent(u.split('/veri/')[1].split('?')[0]); hits.push(f); const d = FILES[f]; return d ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(d) }) : r.fulfill({ status: 404, body: '404' }) }); return { c, hits } };
  const { c, hits } = await ctx(); const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message)); await p.goto(APP); await p.waitForTimeout(3500);
  title('Veri deposu');
  ok('açılışta index.json okunuyor, sembol listesi kuruluyor', hits.includes('index.json') && await p.evaluate(() => GH.set && GH.set.has('THYAO.IS') && GH.set.size === 2), hits.join());
  ok('BIST hissesi ve BIST100 web kaynağı Yahoo-deposu oluyor; depoda olmayan GARAN değişmiyor', await p.evaluate(() => realSrc('THYAO').join() === 'yf,THYAO.IS' && realSrc('BIST100').join() === 'yf,XU100.IS' && !(realSrc('GARAN') && realSrc('GARAN')[0] == 'yf')));
  ok('kripto kaynakları etkilenmiyor', await p.evaluate(() => realSrc('BTCUSD')[0] !== 'yf'));
  await p.evaluate(async () => { await ensureReal('THYAO') }); await p.waitForTimeout(300);
  const th = await p.evaluate(() => ({ d: HIST.THYAO5, h: HIST.THYAO3, nd: (cache.THYAO5 || []).length, nh: (cache.THYAO3 || []).length, m1: HIST.THYAO0, real: hasReal('THYAO'), lp: LP.map.THYAO && LP.map.THYAO.src }));
  ok('THYAO günlük (300) ve saatlik (200) gerçek mumlar yüklendi', th.d && th.h && th.nd >= 290 && th.nh >= 190 && th.real, JSON.stringify(th));
  ok('dakikalık zaman dilimi gerçek sayılmıyor (depoda yok)', !th.m1);
  ok('depo fiyatı canlı fiyatın üstüne yazılmıyor', !/Yahoo/.test(th.lp || ''), th.lp);
  const n0 = hits.length; await p.evaluate(async () => { await ensureReal('THYAO'); await ensureReal('THYAO') });
  ok('yüklendikten sonra tekrar indirilmiyor', hits.length === n0, hits.slice(n0).join());
  await p.evaluate(() => { setView('chart'); load('THYAO', 5) }); await p.waitForTimeout(600);
  ok('grafikte THYAO günlük gerçek mumlarla çiziliyor (simüle uyarısı yok)', await p.evaluate(() => S.sym === 'THYAO' && HIST.THYAO5 && (!q('#rov') || q('#rov').hidden || !/simüle/i.test(q('#rov').textContent))));
  ok('hisse özetinde kaynak notu (depo, güncelleme saatleri)', await p.evaluate(() => /veri deposu.*12:40 ve 18:25/.test(ghNote('THYAO')) && ghNote('BTCUSD') === ''));
  await p.evaluate(() => { CP.tab = 'cmp'; CP.ks = ['THYAO', 'BIST100']; CP.per = '6A'; CP.busy = {}; setView('multi') }); await p.waitForTimeout(1200); await p.evaluate(() => rCmp());
  ok('karşılaştırmada THYAO ve BIST100 gerçek geçmişle çiziliyor', await p.evaluate(() => document.querySelectorAll('#cpsvg .cpln').length === 2 && !q('.cpmiss')), await p.evaluate(() => (q('.cpmiss') || {}).textContent));
  ok('sayfa hatası yok', errs.length === 0, errs.join(' | '));
  title('Hata ve telefon durumları');
  const B2 = await b.newContext(); await block(B2); await B2.route('https://raw.githubusercontent.com/**', r => r.fulfill({ status: 500, body: 'x' }));
  const p2 = await B2.newPage(); p2.on('pageerror', e => errs.push(e.message)); await p2.goto(APP); await p2.waitForTimeout(2500);
  ok('depoya ulaşılamazsa eski davranış: BIST web kaynağı yok, hata yok', await p2.evaluate(() => !GH.set && !(realSrc('THYAO') && realSrc('THYAO')[0] == 'yf')) && errs.length === 0, errs.join(' | '));
  const { c: c3, hits: h3 } = await ctx(); await c3.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, Plugins: { NovaWidget: { yahoo: () => Promise.reject(new Error('test')), setRows: () => Promise.resolve({}), setAlarms: () => Promise.resolve({ n: 0 }), getFired: () => Promise.resolve({ items: '[]' }), setTheme: () => Promise.resolve({}) } } } });
  const p3 = await c3.newPage(); p3.on('pageerror', e => errs.push(e.message)); await p3.goto(APP); await p3.waitForTimeout(2500);
  ok('telefon uygulamasında depo kullanılmıyor (yerel Yahoo)', !h3.includes('index.json') && await p3.evaluate(() => !ghHas('THYAO')), h3.join());
  ok('hata yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('31-veri');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
