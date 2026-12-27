// NovaChart 5.4: Nova Pusula (ölçülmüş olasılık konisi) ve kapatılabilir gerçek veri uyarısı
const { chromium, APP, ok, title, summary, block } = require('./lib');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); await block(c);
  const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message));
  await p.goto(APP); await p.waitForTimeout(900);
  title('Hesap doğruluğu (sentetik veri)');
  const rw = await p.evaluate(() => {
    // rastgele yürüyüş + oynaklık kümelenmesi: aralık kalibre olmalı, yön tahmin EDİLEMEMELİ
    let s = 7, r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.2832 * r());
    const B = []; let p = 100, v = .01; for (let i = 0; i < 1500; i++) { v = Math.sqrt(.94 * v * v + .06 * (.01 * g()) ** 2 + 1e-6 * .002); const o = p, c = o * Math.exp(v * g()); B.push({ t: i * 36e5, o, h: Math.max(o, c) * 1.002, l: Math.min(o, c) * .998, c, v: 1000 }); p = c; }
    NV.c = {}; const R = novaCalc(B, 12); return { cov80: R.cov80, cov95: R.cov95, n: R.n, cone: R.cone.length, ok: R.dir.ok, acc: R.dir.acc, mono: R.cone.every(x => x.l95 <= x.l80 && x.l80 <= x.l50 && x.l50 <= x.m && x.m <= x.u50 && x.u50 <= x.u80 && x.u80 <= x.u95) };
  });
  ok('%80 bandı gerçekleşen fiyatı ~%80 içeriyor (70–90 arası)', rw.cov80 > .7 && rw.cov80 < .9, JSON.stringify(rw));
  ok('%95 bandı ~%95 (88–99 arası)', rw.cov95 > .88 && rw.cov95 < .99);
  ok('koni ufuk kadar adım ve sıralı bantlar (95 ⊃ 80 ⊃ 50)', rw.cone === 12 && rw.mono);
  ok('rastgele yürüyüşte yön "tahmin edilemiyor" (sahte başarı yok)', rw.ok === false, String(rw.acc));
  const ar = await p.evaluate(() => {
    // gerçekten öngörülebilir seri (güçlü momentum): model bunu yakalayabilmeli
    let s = 11, r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.2832 * r());
    const B = []; let p = 100, d = 0; for (let i = 0; i < 1500; i++) { d = .97 * d + .003 * g(); const o = p, c = o * Math.exp(d + .002 * g()); B.push({ t: i * 36e5, o, h: Math.max(o, c) * 1.001, l: Math.min(o, c) * .999, c, v: 1000 }); p = c; }
    NV.c = {}; const R = novaCalc(B, 4); return { ok: R.dir.ok, acc: R.dir.acc, base: R.dir.base };
  });
  ok('öngörülebilir seride yön modeli işe yarıyor ve gösteriliyor', ar.ok === true && ar.acc > .6, JSON.stringify(ar));
  title('Grafik ve panel');
  await p.evaluate(() => { RO.on = 0; setView('chart'); load('BTCUSD', 3); }); await p.waitForTimeout(1500);
  ok('yan panelde Nova Pusula kartı: %80/%95/%50 aralık, oynaklık, yön, doğrulama', await p.evaluate(() => { const t = q('#nvp').textContent; return ['%80 aralık', '%95 aralık', '%50 aralık', 'Oynaklık', 'Yön', 'Doğrulama'].every(x => t.includes(x)); }));
  await p.evaluate(() => q('#nvon').click()); await p.waitForTimeout(400);
  ok('"Grafikte göster" Nova göstergesini ekliyor', await p.evaluate(() => XL.some(x => x.k === 'nova') && /gösteriliyor/.test(q('#nvon').textContent)));
  ok('koni fiyat ölçeğine dahil (üst sınır görünür)', await p.evaluate(() => { const x = XL.find(z => z.k === 'nova'), r = xiCalc(x, S.bars), e = r.C.cone[r.C.cone.length - 1]; return G.Y(e.u80) >= 0 && G.Y(e.l80) <= G.ph; }));
  ok('ƒx penceresinde "Nova" grubu', await p.evaluate(() => { xiDlg(1); const ok1 = q('#xil').textContent.includes('Nova Pusula') && q('#xil').textContent.includes('Nova oynaklık rejimi'); q('#xid').close(); return ok1; }));
  await p.evaluate(() => q('#nvon').click()); await p.waitForTimeout(200);
  ok('tekrar basınca kaldırılıyor', await p.evaluate(() => !XL.some(x => x.k === 'nova')));
  ok('hesap hızlı (< 150 ms)', await p.evaluate(() => { NV.c = {}; const s = performance.now(); novaCalc(S.bars, 12); return performance.now() - s < 150; }));
  await p.evaluate(() => { RO.on = 1; load('BIST100', 3); }); await p.waitForTimeout(400);
  ok('gerçek geçmiş yoksa simüle veriyle tahmin üretmiyor', await p.evaluate(() => { NV.last = ''; nvTick(); return /simüle veriyle tahmin üretilmez/.test(q('#nvp').textContent); }));
  title('Gerçek veri uyarısı (telefon)');
  const m = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true }); await block(m); const mp = await m.newPage(); mp.on('pageerror', e => errs.push(e.message)); await mp.goto(APP); await mp.waitForTimeout(900);
  await mp.evaluate(() => { RO.on = 1; setView('markets'); scrollTo(0, 800); }); await mp.waitForTimeout(300);
  await mp.tap('#v-markets .tile[data-s="THYAO"]'); await mp.waitForTimeout(600);
  ok('kutuya dokununca sayfa başa dönüyor, uyarı kartı tamamen görünür', await mp.evaluate(() => scrollY === 0 && !q('#rov').hidden && q('#rov>div').getBoundingClientRect().top >= 0 && q('#rov>div').getBoundingClientRect().bottom <= innerHeight));
  ok('kartta ✕ ve "Geri" düğmeleri var', await mp.evaluate(() => !!q('#rov .rovx') && [...q('#rov').querySelectorAll('button')].some(b => /Geri/.test(b.textContent))));
  await mp.tap('#rov .rovx'); await mp.waitForTimeout(300);
  ok('✕ önceki sekmeye (Piyasalar) döndürüyor', await mp.evaluate(() => S.view === 'markets'));
  ok('sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('21-nova');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
