// NovaChart 5.6: ana ekran aracı düzenleyici (ekle / çıkar / sırala, hisse-BIST-endeks kaynakları, araçla eşitleme)
const { chromium, APP, ok, title, summary, block } = require('./lib');
const MOCK = () => { window.__WG = { set: [], native: null }; const P = {
  setRows: o => { window.__WG.set.push(o); if (o.custom || o.reset || !window.__WG.native || !window.__WG.native.custom) window.__WG.native = { rows: o.rows, custom: !!o.custom, rev: Date.now() }; return Promise.resolve({ ok: true }); },
  getRows: () => Promise.resolve(window.__WG.native || { rows: '[]', custom: false, rev: 0 }),
  setAlarms: () => Promise.resolve({ ok: true, n: 0, notif: true }), getFired: () => Promise.resolve({ items: [] }), setTheme: () => Promise.resolve({ ok: true }),
  notif: () => Promise.resolve({ granted: true }), yahoo: () => Promise.reject(new Error('test')) };
  window.Capacitor = { isNativePlatform: () => true, Plugins: { NovaWidget: P }, registerPlugin: () => P }; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); await block(c); await c.addInitScript(MOCK);
  const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message));
  await p.goto(APP); await p.waitForTimeout(1200);
  title('Kaynak eşlemesi');
  const m = await p.evaluate(() => Object.fromEntries(['THYAO', 'AAPL', 'BTCUSD', 'XAUUSD', 'SPX', 'DJI', 'EURTRY', 'USDTRY', 'BIST100'].map(k => { const r = wgSrc(k); return [k, r ? r.src + ':' + r.sym : null]; })));
  ok('BIST hissesi Yahoo (.IS)', m.THYAO === 'y:THYAO.IS', JSON.stringify(m));
  ok('ABD hissesi Yahoo (gerçek borsa fiyatı)', m.AAPL === 'y:AAPL');
  ok('kripto Binance spot, altın Binance vadeli', m.BTCUSD === 's:BTCUSDT' && m.XAUUSD === 'f:XAUUSDT');
  ok('endeksler gerçek endeks (Yahoo ^GSPC, ^DJI, XU100.IS)', m.SPX === 'y:^GSPC' && m.DJI === 'y:^DJI' && m.BIST100 === 'y:XU100.IS');
  ok('çapraz kur Yahoo (EURTRY=X), USD/TRY Binance', m.EURTRY === 'y:EURTRY=X' && m.USDTRY === 's:USDTTRY');
  ok('ilk açılışta otomatik liste araca gönderildi (custom=false)', await p.evaluate(() => __WG.set.length > 0 && __WG.set.at(-1).custom === false && JSON.parse(__WG.set.at(-1).rows).length > 0));
  title('Düzenleyici');
  await p.evaluate(() => setView('chart')); await p.waitForTimeout(400); await p.click('#wgo'); await p.waitForTimeout(200);
  ok('izleme listesindeki "▦ Widget" düğmesi düzenleyiciyi açar', await p.evaluate(() => q('#wgd').open && /Ana ekran aracı/.test(q('#wgd').textContent)));
  await p.fill('#wgq', 'thy'); await p.waitForTimeout(150);
  ok('arama sonucu kaynak notuyla', await p.evaluate(() => /THYAO/.test(q('#wgr').textContent) && /15 dk gecikmeli/.test(q('#wgr').textContent)));
  await p.evaluate(() => { const L = widgetRows(); if (L.some(x => x.app == 'THYAO')) wgSet(L.filter(x => x.app != 'THYAO')); });
  await p.fill('#wgq', 'thy'); await p.waitForTimeout(100);
  const n0 = await p.evaluate(() => widgetRows().length);
  await p.click('#wgr [data-a="add"]:not([disabled])'); await p.waitForTimeout(200);
  ok('+ Ekle listeye ekliyor, araca custom=true gidiyor', await p.evaluate(n0 => { const s = __WG.set.at(-1), L = JSON.parse(s.rows); return widgetRows().length === n0 + 1 && L.some(x => x.app == 'THYAO' && x.src == 'y') && s.custom === true; }, n0));
  ok('liste kalıcı (nc_wg)', await p.evaluate(() => JSON.parse(localStorage.getItem('nc_wg')).some(x => x.app == 'THYAO')));
  await p.fill('#wgq', 'kchol'); await p.waitForTimeout(100);
  ok('katalogda olmayan BIST kodu da önerilir (KCHOL.IS)', await p.evaluate(() => WG.res.some(r => r.sym == 'KCHOL.IS')));
  const first = await p.evaluate(() => widgetRows()[0].app);
  await p.click('#wgd .wgl [data-a="dn"][data-i="0"]'); await p.waitForTimeout(100);
  ok('↓ sıralamayı değiştiriyor', await p.evaluate(f => widgetRows()[1].app === f && JSON.parse(__WG.set.at(-1).rows)[1].app === f, first));
  const cnt = await p.evaluate(() => widgetRows().length);
  await p.click('#wgd .wgl [data-a="x"][data-i="0"]'); await p.waitForTimeout(100);
  ok('✕ kaldırıyor', await p.evaluate(n => widgetRows().length === n - 1, cnt));
  await p.evaluate(() => { const ks = ['BTCUSD', 'ETHUSD', 'SOLUSD', 'XAUUSD', 'AAPL', 'MSFT', 'THYAO', 'GARAN']; wgSet(ks.map(k => wgSrc(k))); });
  await p.fill('#wgq', 'asels'); await p.waitForTimeout(100);
  ok('en fazla 8 sembol: dolunca ekleme kapanır', await p.evaluate(() => widgetRows().length === 8 && !!q('#wgr [data-a="add"][disabled]') && !q('#wgr [data-a="add"]:not([disabled])')));
  title('Araçla eşitleme');
  await p.evaluate(() => { const L = JSON.parse(__WG.native.rows).filter(x => x.app != 'GARAN'); __WG.native = { rows: JSON.stringify(L), custom: true, rev: 12345 }; });
  await p.evaluate(() => wgPull()); await p.waitForTimeout(200);
  ok('araçta ✕ ile silinen sembol uygulamaya yansıyor', await p.evaluate(() => !widgetRows().some(x => x.app == 'GARAN') && widgetRows().length === 7 && /7\/8/.test(q('#wgd').textContent)));
  await p.evaluate(() => { FAV.push('BTCUSD'); wl(); });
  ok('özel liste varken favori değişikliği listeyi ezmiyor', await p.evaluate(() => __WG.set.at(-1).custom === true && widgetRows().length === 7));
  await p.click('#wgd [data-a="auto"]'); await p.waitForTimeout(200);
  ok('"Favorilerle eşitle" otomatik listeye döndürüyor (reset)', await p.evaluate(() => WG.list === null && __WG.set.at(-1).reset === true && __WG.native.custom === false));
  await p.click('#wgd .wgf [data-a="close"]');
  ok('Bitti pencereyi kapatıyor', await p.evaluate(() => !q('#wgd').open));
  ok('widgetEdit() (araçtaki + düğmesi) pencereyi açıyor', await p.evaluate(() => widgetEdit() && q('#wgd').open));
  title('Telefon');
  const mc = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true }); await block(mc); await mc.addInitScript(MOCK);
  const mp = await mc.newPage(); mp.on('pageerror', e => errs.push(e.message)); await mp.goto(APP); await mp.waitForTimeout(1000);
  await mp.tap('#mmore'); await mp.waitForTimeout(200);
  ok('"Daha fazla" sayfasında "Ana ekran aracını düzenle"', await mp.evaluate(() => !!q('#msheet [data-wg]')));
  await mp.tap('#msheet [data-wg]'); await mp.waitForTimeout(250);
  const g = await mp.evaluate(() => { const r = q('#wgd').getBoundingClientRect(); return { open: q('#wgd').open, l: r.left, r: r.right, b: r.bottom, w: innerWidth, h: innerHeight, sheet: q('#msheet').hidden }; });
  ok('alt sayfa olarak açılıyor, ekrana sığıyor', g.open && g.sheet && g.l >= -1 && g.r <= g.w + 1 && g.b <= g.h + 1, JSON.stringify(g));
  await mp.screenshot({ path: '/tmp/wg-mobil.png' });
  ok('sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('23-widget');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
