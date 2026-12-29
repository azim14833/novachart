// Tur: MTF uyum matrisi, sinyal geçmişi R grafiği, portföy risk katkısı ve senaryolar
const { chromium, APP, ok, title, summary, block } = require('./lib');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1360, height: 860 } }); await block(ctx);
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message));
  await p.goto(APP); await p.waitForTimeout(1000);

  title('Çoklu zaman dilimi matrisi');
  const m = await p.evaluate(() => sigMTF('BTCUSD'));
  ok('dört zaman dilimi skoru döndürüyor', m.sc.length === 4 && m.sc.every(x => x == null || (x >= -100 && x <= 100)), JSON.stringify(m.sc));
  ok('uyum alanı geçerli (-1/0/1)', [-1, 0, 1].includes(m.align), String(m.align));
  const agree = await p.evaluate(() => { const x = sigMTF('BTCUSD'), v = x.sc.filter(z => z != null), up = v.filter(z => z >= 25).length, dn = v.filter(z => z <= -25).length; return (v.length >= 3 && up >= v.length - 1 ? 1 : v.length >= 3 && dn >= v.length - 1 ? -1 : 0) === x.align; });
  ok('uyum kuralı en az 3/4 aynı yön', agree);
  await p.evaluate(() => setView('signals')); await p.waitForTimeout(700);
  const card = await p.evaluate(() => { const h = [...document.querySelectorAll('#v-signals h3')].find(x => /Çoklu zaman dilimi/.test(x.textContent)); if (!h) return null; const t = h.nextElementSibling.nextElementSibling; return { heads: [...t.querySelectorAll('th')].map(x => x.textContent), rows: t.querySelectorAll('tbody tr').length, txt: t.textContent }; });
  ok('MTF matris kartı başlıkları doğru', card && card.heads.join(',') === 'Sembol,15dk,1s,4s,1G,Uyum', JSON.stringify(card && card.heads));
  ok('matris satırlarında sembol var', card && card.rows >= 1 && card.rows <= 8, String(card && card.rows));

  title('Sinyal geçmişi kümülatif R grafiği');
  const before = await p.evaluate(() => { SGH.length = 0; svSGH(); setView('signals'); return new Promise(r => setTimeout(() => r(!!document.querySelector('#v-signals svg[aria-label*="kümülatif"]')), 500)); });
  ok('tek sonuçta grafik çizilmiyor', before === false);
  await p.evaluate(() => { SGH.length = 0; const D = daily('BTCUSD'); SGH.push({ t: Date.now() - 30 * 864e5, k: 'BTCUSD', score: 60, dir: 1, px: D[10].c, done: 1, win: 1, ret: 4 }); svSGH(); setView('signals'); });
  await p.waitForTimeout(500);
  ok('tek sonuç için hâlâ grafik yok', await p.evaluate(() => !document.querySelector('#v-signals svg[aria-label*="kümülatif"]')));
  await p.evaluate(() => { SGH.push({ t: Date.now() - 20 * 864e5, k: 'ETHUSD', score: -55, dir: -1, px: 50, done: 1, win: 1, ret: 3 }); SGH.push({ t: Date.now() - 10 * 864e5, k: 'ETHUSD', score: -55, dir: -1, px: 50, done: 1, win: 0, ret: -3 }); svSGH(); setView('signals'); });
  await p.waitForTimeout(500);
  const svg = await p.evaluate(() => { const s = document.querySelector('#v-signals svg[aria-label*="kümülatif"]'); return s ? { path: !!s.querySelector('path[d]'), txt: s.textContent } : null; });
  ok('en az 2 sonuçta SVG eğri çiziliyor', svg && svg.path, JSON.stringify(svg));
  ok('grafik son kümülatif R değerini gösteriyor (+2 +2 −1 = +3R)', svg && /son \+3R/.test(svg.txt) && /3 sonuç/.test(svg.txt), svg && svg.txt);
  ok('dokunulabilir/erişilebilir rol ve etiket var', await p.evaluate(() => { const s = document.querySelector('#v-signals svg[aria-label*="kümülatif"]'); return s && s.getAttribute('role') === 'img'; }));
  await p.evaluate(() => { SGH.length = 0; svSGH(); });

  title('Portföy risk katkısı ve senaryolar');
  await p.evaluate(() => { TX = [['BTCUSD', 1, 50000], ['ETHUSD', 10, 2500], ['AAPL', 20, 180]].map(([k, q, p]) => ({ id: k, d: Date.now() - 864e5, k, ty: 'al', q, p, f: 0 })); svTX(); PFC.ccy = 'USD'; PFC.hk = ''; setView('portfolio'); });
  await p.waitForTimeout(500);
  const risk = await p.evaluate(() => { const el = document.querySelector('#pfrisk'); const txt = el.textContent; return { rc: /Riske katkı/.test(txt), rows: el.querySelectorAll('table').length, sum: txt.match(/Tüm varlıklar -%20[^%]*%/) ? true : false, top10: txt.includes('Tüm varlıklar +%10') }; });
  ok('riske katkı tablosu çiziliyor', risk.rc && risk.rows >= 2, JSON.stringify(risk));
  ok('-20% ve +10% senaryoları var', risk.sum && risk.top10, JSON.stringify(risk));
  const rcSum = await p.evaluate(() => { const h = [...document.querySelectorAll('#pfrisk h3')].find(x => /Riske katkı/.test(x.textContent)); const t = h.nextElementSibling.nextElementSibling; return [...t.querySelectorAll('tbody tr')].map(r => parseFloat(r.children[2].textContent)); });
  ok('riske katkılar toplamı ~%100', Math.abs(rcSum.reduce((a, b) => a + b, 0) - 100) < 1.5, JSON.stringify(rcSum));
  const sc = await p.evaluate(() => { let tot = 0; pfCalc().forEach(x => { tot += x.v; }); const txt = document.querySelector('#pfrisk').textContent; return { exp20: nf(-0.2 * tot), exp10: nf(0.1 * tot), has20: txt.includes(nf(-0.2 * tot)), has10: txt.includes(nf(0.1 * tot)) }; });
  ok('-20% ve +10% senaryo tutarları doğru hesaplanıyor', sc.has20 && sc.has10, JSON.stringify(sc));
  await p.evaluate(() => { PF = []; svPF(); });

  ok('turda sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('12-mtf');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
