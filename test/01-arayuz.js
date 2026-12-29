// Sekmeler, grafik araçları, arama ve sembol listesi, komut paleti, kalıcı ayarlar, telefon yerleşimi
const { chromium, APP, ok, title, summary, block } = require('./lib');
(async () => {
  const b = await chromium.launch(); const errs = [];
  let ctx = await b.newContext({ viewport: { width: 1360, height: 860 } }); await block(ctx);
  let p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message));
  await p.goto(APP); await p.waitForTimeout(900);
  title('Sekmeler (masaüstü)');
  for (const v of ['markets', 'chart', 'multi', 'crypto', 'calendar', 'news', 'alerts', 'scanner', 'portfolio', 'journal']) { await p.click(`#nav button[data-v="${v}"]`); await p.waitForTimeout(300); ok('sekme açılıyor: ' + v, await p.evaluate(x => !document.querySelector('#v-' + x).hidden, v)); }
  title('Grafik: göstergeler ve çizim araçları');
  await p.click('#nav button[data-v="chart"]'); await p.waitForTimeout(300);
  for (const k of ['sma', 'ema', 'bb', 'vol', 'rsi', 'macd', 'ik', 'vp', 'pt', 'vw', 'stx', 'ps', 'dc', 'pv', 'rg', 'fc', 'ev']) { const before = await p.evaluate(x => S.ind[x], k); await p.click(`#chips button[data-k="${k}"]`); ok('gösterge değişiyor: ' + k, (await p.evaluate(x => S.ind[x], k)) !== before); }
  await p.selectOption('#type', 'ha'); ok('Heikin Ashi seçilebiliyor', await p.evaluate(() => S.type) === 'ha'); await p.selectOption('#type', 'candle');
  const box = await p.locator('#cv').boundingBox();
  for (const [t, a, c] of [['l', [150, 300], [450, 180]], ['f', [200, 120], [500, 330]], ['m', [200, 300], [420, 200]], ['lp', [300, 250], [420, 330]]]) { await p.evaluate(t => drTool(t), t); await p.mouse.click(box.x + a[0], box.y + a[1]); await p.mouse.click(box.x + c[0], box.y + c[1]); }
  await p.evaluate(() => drTool('h')); await p.mouse.click(box.x + 100, box.y + 100);
  ok('5 çizim türü çiziliyor (trend, fib, ölçüm, uzun pozisyon, yatay)', await p.evaluate(() => S.dr.map(d => d.t).sort().join()) === 'f,h,l,lp,m', await p.evaluate(() => S.dr.map(d => d.t).join()));
  await p.mouse.dblclick(box.x + 300, box.y + 150); ok('çift tıkla alarm kuruluyor', await p.evaluate(() => AL.length) === 1);
  title('Alarmlar formu yeniden çizimde sıfırlanmaz');
  await p.click('#nav button[data-v="alerts"]'); await p.waitForTimeout(200);
  await p.selectOption('#as', 'XAUUSD'); await p.selectOption('#ao', '<'); await p.fill('#av', '1234');
  await p.evaluate(() => { rAl(); rAl(); });
  ok('seçili sembol, yön ve değer korunuyor', await p.evaluate(() => [document.querySelector('#as').value, document.querySelector('#ao').value, document.querySelector('#av').value].join('|')) === 'XAUUSD|<|1234');
  await p.click('#nav button[data-v="chart"]');
  title('Klavye ve komut paleti');
  await p.keyboard.press('5'); ok('"5" tuşu zaman dilimini değiştirir', await p.evaluate(() => S.tf) === 4);
  await p.keyboard.press('t'); ok('"t" trend aracını seçer', await p.evaluate(() => S.tool) === 'l'); await p.keyboard.press('Escape'); ok('Esc aracı bırakır', (await p.evaluate(() => S.tool)) === '');
  await p.keyboard.press('Control+k'); await p.keyboard.type('eth'); await p.waitForTimeout(150);
  ok('palet sonuç veriyor', (await p.locator('.cpr').count()) >= 1); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  ok('palet sembolü açıyor', await p.evaluate(() => S.view + ' ' + S.sym) === 'chart ETHUSD');
  title('Sembol arama ve işlem listesi');
  const rows = async t => { await p.fill('#sq', t); await p.waitForTimeout(80); return (await p.locator('#sres .sr').allTextContents()).map(x => x.replace(/\s+/g, ' ')); };
  ok('"thy" THYAO bulur ve özel satır göstermez', (await rows('thy')).length === 1 && /THYAO/.test((await rows('thy'))[0]));
  ok('"altın" altını bulur (Türkçe karakter ve takma ad; ons ve gram altın ilk sıralarda)', (await rows('altın')).slice(0, 2).some(x => /XAUUSD/.test(x)));
  ok('"dolar" USDTRY satırını ilk üçte gösterir', (await rows('dolar')).slice(0, 3).some(x => /USDTRY/.test(x)));
  ok('bilinmeyen ticker için özel satırlar çıkar', (await rows('abcd')).length === 2);
  for (const t of ['apple', 'solana']) { await p.fill('#sq', t); await p.keyboard.press('Enter'); await p.waitForTimeout(120); }
  ok('iki sembol listeye eklendi', (await p.locator('#stray .sc b').allTextContents()).length === 2);
  const chip = p.locator('#stray .sc', { hasText: 'SOLUSD' });
  await chip.locator('button[data-a="pf"]').click(); await p.waitForTimeout(150); ok('Portföy düğmesi sembolü seçer', await p.evaluate(() => S.view + ' ' + document.querySelector('#pfs').value) === 'portfolio SOLUSD');
  await chip.locator('button[data-a="al"]').click(); await p.waitForTimeout(150); ok('Alarm düğmesi sembolü seçer', await p.evaluate(() => S.view + ' ' + document.querySelector('#as').value) === 'alerts SOLUSD');
  await chip.locator('button[data-a="jr"]').click(); await p.waitForTimeout(150); ok('Günlük düğmesi formu doldurur', await p.evaluate(() => document.querySelector('#js').value) === 'SOLUSD');
  await chip.locator('button[data-a="cmp"]').click(); await p.waitForTimeout(300); ok('Karşılaştır bindirmeyi açar', await p.evaluate(() => S.cmp && S.cmp.name) === 'SOLUSD');
  title('Kalıcı ayarlar');
  await p.click('#chips button[data-k="vw"]'); await p.selectOption('#type', 'area'); await p.waitForTimeout(3300);
  const pre = await p.evaluate(() => S.type + S.ind.vw);
  await p.reload(); await p.waitForTimeout(900);
  ok('ayarlar yenilemeden sonra geri geliyor', pre.startsWith('area') && (await p.evaluate(() => S.type + S.ind.vw)) === pre, pre);
  ok('aranan semboller yenilemeden sonra duruyor', (await p.locator('#stray .sc b').allTextContents()).length === 2);
  await ctx.close();
  title('Telefon (390 piksel)');
  ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await block(ctx);
  p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); await p.goto(APP); await p.waitForTimeout(800);
  for (const t of ['apple', 'thyao', 'solana']) { await p.evaluate(() => mobSearch(1)); await p.fill('#sq', t); await p.keyboard.press('Enter'); await p.waitForTimeout(100); }
  await p.evaluate(() => setView('chart')); await p.waitForTimeout(400);
  const m = await p.evaluate(() => ({ top: Math.round(document.querySelector('.cw').getBoundingClientRect().top), h: Math.round(document.querySelector('.cw').getBoundingClientRect().height) }));
  ok('grafik ilk ekranda başlıyor ve sığıyor', m.top < 500 && m.top + m.h < 844 + 120, JSON.stringify(m));
  ok('göstergeler kapalı, düğmeyle açılıyor', (await p.evaluate(() => getComputedStyle(document.querySelector('#chips')).display)) === 'none' && (await (async () => { await p.click('#ctb'); return p.evaluate(() => getComputedStyle(document.querySelector('#chips')).display); })()) !== 'none');
  ok('semboller hap olarak daralmış, yalnızca biri açık', await p.evaluate(() => document.querySelectorAll('#stray .sc.sel').length) === 1);
  const over = []; for (const v of ['markets', 'multi', 'crypto', 'calendar', 'news', 'alerts', 'scanner', 'portfolio', 'journal']) { await p.evaluate(x => setView(x), v); await p.waitForTimeout(250); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) over.push(v); }
  ok('hiçbir sekmede yatay taşma yok', over.length === 0, over.join());
  await p.evaluate(() => setView('multi')); await p.waitForTimeout(400);
  ok('çoklu grafik panel araçları "⋯" arkasında', await p.evaluate(() => getComputedStyle(document.querySelector('.mg .card .row .seg')).display) === 'none');
  await ctx.close();
  ok('sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('01-arayuz');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
