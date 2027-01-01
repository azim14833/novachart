// NovaChart 6.9: otomatik öğrenme
const { chromium, APP, ok, title, summary, block } = require('./lib');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); await block(c);
  const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message)); await p.goto(APP); await p.waitForTimeout(1500);
  await p.evaluate(() => { localStorage.removeItem('nc_plog'); localStorage.removeItem('nc_lhist'); localStorage.removeItem('nc_sigopt'); LRN.log = []; LRN.hist = []; SIGOPT = null;
    // gerçek geçmiş ve canlı fiyat benzetimi
    const mk = (k, p0) => { const B = [], d0 = Math.floor(Date.now() / 864e5) - 300; let x = p0; for (let d = 0; d <= 300; d++) { x *= 1 + 0.01 * Math.sin(d / 4 + p0); B.push({ t: (d0 + d) * 864e5, o: x, h: x * 1.01, l: x * .99, c: x, v: 1000 }) } cache[k + '5'] = B; HIST[k + '5'] = 3; LP.map[k] = { p: x, chg: 0, src: 'Binance (anlık)', t: Date.now() } };
    mk('BTCUSD', 100); mk('ETHUSD', 50); mk('THYAO', 300); });
  title('Kayıt');
  const n1 = await p.evaluate(() => lrnRecord());
  ok('gerçek geçmişi ve canlı fiyatı olan semboller kaydediliyor (simüleler hariç)', n1 === 3, n1);
  ok('kayıtta skor, fiyat ve ağırlıksız etken değerleri var', await p.evaluate(() => { const x = LRN.log[0]; return x.sc != null && x.px > 0 && x.f && Object.keys(x.f).length >= 5 && x.d === lrnDay() }));
  ok('aynı gün ikinci kez kaydedilmiyor', await p.evaluate(() => lrnRecord() === 0 && LRN.log.length === 3));
  ok('BIST/Kripto piyasası ayrılıyor', await p.evaluate(() => LRN.log.find(x => x.k == 'THYAO').m === 'BIST' && LRN.log.find(x => x.k == 'BTCUSD').m === 'Kripto'));
  title('Değerlendirme');
  const ev = await p.evaluate(() => { const L = LRN.log; L[0].t -= 8 * 864e5; L[1].t -= 3 * 864e5; L[2].t -= 30 * 864e5; delete HIST.THYAO5; const px = LP.map.BTCUSD.p; LP.map.BTCUSD.p = px * 1.05; const n = lrnEval(); LP.map.BTCUSD.p = px; return { n, r0: L[0].r, r1: L[1].r, x2: L[2].x } });
  ok('7 günü geçen tahmin gerçek fiyatla ölçülüyor (+%5)', ev.n === 1 && Math.abs(ev.r0 - 0.05) < 1e-3, JSON.stringify(ev));
  ok('7 günü dolmayan bekliyor; geçmişi olmayan eski kayıt süresi dolmuş sayılıyor', ev.r1 == null && ev.x2 === 1, JSON.stringify(ev));
  title('Korumalı öğrenme');
  const L = await p.evaluate(() => { LRN.log = []; LRN.hist = []; SIGOPT = null;
    // Trend etkeni getiriyi doğru öngörüyor, RSI ters öngörüyor: öğrenme Trend'i artırıp RSI'ı azaltmalı
    let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 120; i++) { const tr = (rnd() - .5) * 50, rs = (rnd() - .5) * 36, r = tr * 0.001 - rs * 0.0012 + (rnd() - .5) * 0.01; LRN.log.push({ d: '2026-12-' + (10 + i % 18), t: Date.now() - (200 - i) * 864e5, k: 'S' + i, m: 'BIST', sc: Math.round(tr + rs), px: 100, f: { Trend: tr, RSI: rs, MACD: 0, Stokastik: 0, Momentum: 0 }, r }) }
    const rec = lrnLearn(true); return { rec, w: SIGOPT && SIGOPT.w, src: SIGOPT && SIGOPT.src } });
  ok('yeterli sonuçla ağırlıklar doğrulamada isabeti artırınca uygulanıyor', L.rec && L.rec.applied && L.rec.after > L.rec.before && L.src === 'otomatik', JSON.stringify(L.rec && { b: L.rec.before, a: L.rec.after, ap: L.rec.applied }));
  ok('öngören etken (Trend) güçleniyor, ters etken (RSI) zayıflıyor; adım %30 ile sınırlı', L.w.Trend > 1 && L.w.Trend <= 1 + 0.3 * 2 && L.w.RSI < 1 && L.w.RSI >= 0.7 * 1 + 0.3 * 0.2 - 1e-9, JSON.stringify(L.w));
  ok('günde bir kez: aynı gün ikinci öğrenme yapılmıyor', await p.evaluate(() => lrnLearn() === null));
  const N = await p.evaluate(() => { LRN.hist = []; const keep = SIGOPT; LRN.log.forEach(x => x.r = (x.k.charCodeAt(1) % 2 ? .01 : -.01)); const rec = lrnLearn(true); return { ap: rec.applied, same: SIGOPT === keep } });
  ok('isabeti artırmayan güncelleme uygulanmıyor (eski ağırlık kalıyor)', !N.ap && N.same, JSON.stringify(N));
  ok('40 sonuçtan azsa öğrenme yok', await p.evaluate(() => { LRN.hist = []; const all = LRN.log; LRN.log = all.slice(0, 30); const r = lrnLearn(true); LRN.log = all; return r === null }));
  title('Arayüz');
  await p.evaluate(() => setView('signals')); await p.waitForTimeout(400);
  ok('Sinyaller sayfasında kart: sayılar, isabet, ağırlıklar, geçmiş', await p.evaluate(() => { const k = q('#lrn'); return k && /Otomatik öğrenme/.test(k.textContent) && /Kayıtlı tahmin/.test(k.textContent) && /Trend ×/.test(k.textContent) }));
  await p.click('#lrn .lrt'); ok('kapatılabiliyor ve kalıcı', await p.evaluate(() => !LRN.on && localStorage.getItem('nc_lrn') === '0'));
  await p.evaluate(() => { LRN.on = true; localStorage.setItem('nc_lrn', '1') });
  ok('kayıtlar kalıcı', await p.evaluate(() => JSON.parse(localStorage.getItem('nc_plog')).length === LRN.log.length));
  ok('sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('36-ogrenme');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
