// NovaChart 5.2: telefon arayüzü
const { chromium, APP, ok, title, summary, block } = require('./lib');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [W, H] of [[412, 915], [360, 740], [440, 956]]) {
    title(`Telefon ${W}×${H}`);
    const c = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true }); await block(c);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(APP); await p.waitForTimeout(900); await p.evaluate(() => { RO.on = 0; });
    const views = ['markets', 'chart', 'pro', 'signals', 'multi', 'crypto', 'calendar', 'news', 'alerts', 'scanner', 'portfolio', 'journal'];
    let bad = [];
    for (const v of views) { await p.evaluate(v => setView(v), v); await p.waitForTimeout(v == 'pro' ? 1500 : 350); const sw = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth); if (!sw) bad.push(v); }
    ok('hiçbir sekmede sayfa yana taşmıyor', bad.length === 0, bad.join(','));
    ok('üst çubuk tek satır (≤ 64 px), arama gizli', await p.evaluate(() => q('.top').getBoundingClientRect().height <= 64 && getComputedStyle(q('.sbox')).display === 'none'));
    ok('alt menüde 5 eşit sekme, yana kaydırma yok', await p.evaluate(() => { const bs = [...document.querySelectorAll('#nav button')].filter(x => getComputedStyle(x).display !== 'none'); const n = q('#nav'); return bs.length === 5 && n.scrollWidth <= n.clientWidth + 1 && bs.map(x => x.dataset.v || x.id).join() === 'markets,chart,pro,signals,mmore'; }));
    await p.evaluate(() => setView('journal'));
    ok('ana sekmelerde olmayan görünümde "Daha fazla" vurgulu', await p.evaluate(() => q('#mmore').classList.contains('on')));
    await p.click('#mmore'); await p.waitForTimeout(150);
    ok('"Daha fazla": 9 sekme (Tahminler dahil) + Kod + ayarlar', await p.evaluate(() => !q('#msheet').hidden && q('#msheet .mgrid').querySelectorAll('button').length === 10 && q('#msheet .mlist').querySelectorAll('button').length >= 4));
    await p.click('#msheet [data-v="crypto"]'); await p.waitForTimeout(200);
    ok('sayfadan sekme açılıyor, sayfa kapanıyor', await p.evaluate(() => S.view === 'crypto' && q('#msheet').hidden));
    await p.click('#mmore'); await p.waitForTimeout(100); await p.mouse.click(W / 2, 40); await p.waitForTimeout(100);
    ok('boşluğa dokununca sayfa kapanıyor', await p.evaluate(() => q('#msheet').hidden));
    await p.click('#msq'); await p.waitForTimeout(100);
    ok('arama düğmesi tam genişlik arama açıyor', await p.evaluate(() => document.body.classList.contains('msearch') && document.activeElement === q('#sq') && q('.sbox').getBoundingClientRect().width >= innerWidth - 2));
    await p.click('#mqx');
    ok('arama kapanıyor', await p.evaluate(() => !document.body.classList.contains('msearch')));
    await p.evaluate(() => setView('chart')); await p.waitForTimeout(300);
    const g = await p.evaluate(() => { const cw = q('.cw').getBoundingClientRect(), nav = q('#nav').getBoundingClientRect(); return { top: cw.top, bot: cw.bottom, nav: nav.top, h: cw.height }; });
    ok('grafik ekranın kalanını dolduruyor ve alt menünün üstünde bitiyor', g.h >= H * 0.55 && g.bot <= g.nav + 1 && g.nav - g.bot < 30, JSON.stringify(g));
    ok('çizim araç çubuğu kapalı, ✎ düğmesi görünür', await p.evaluate(() => getComputedStyle(q('#rail')).display === 'none' && getComputedStyle(q('#mfab')).display !== 'none'));
    await p.click('#mfab'); await p.waitForTimeout(100);
    ok('✎ araç çubuğunu grafiğin üstünde açıyor', await p.evaluate(() => getComputedStyle(q('#rail')).display !== 'none' && getComputedStyle(q('#rail')).position === 'absolute'));
    await p.evaluate(() => q('#rail [data-dt="l"]').click()); await p.waitForTimeout(80);
    ok('araç seçilince çubuk kapanıyor, araç etkin', await p.evaluate(() => S.tool === 'l' && !document.body.classList.contains('mrail')));
    await p.evaluate(() => drTool(''));
    ok('kontrol satırı: sembol, tür, ƒx, ⋯ ve zaman dilimleri', await p.evaluate(() => ['#sym', '#type', '#xib2', '#ctb', '#tfs'].every(s => q(s).offsetParent) && q('#ctb').textContent === '⋯'));
    await p.click('#ctb');
    ok('⋯ ek araçları açıyor', await p.evaluate(() => document.body.classList.contains('ctl-open') && q('#codeb').offsetParent !== null && q('#ctb').textContent === '✕'));
    await p.click('#ctb');
    await p.click('#xib2'); await p.waitForTimeout(100);
    ok('ƒx gösterge penceresi ekrana sığıyor', await p.evaluate(() => { const r = q('#xid').getBoundingClientRect(); return q('#xid').open && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }));
    await p.evaluate(() => q('#xid').close());
    await p.evaluate(() => setView('pro')); await p.waitForTimeout(1600);
    const pr = await p.evaluate(() => { const w = q('.prw').getBoundingClientRect(), nav = q('#nav').getBoundingClientRect(), vis = ['#prty', '#prmag', '#prshot'].map(s => getComputedStyle(q(s)).display); return { h: w.height, bot: w.bottom, nav: nav.top, vis, rows: Math.round(q('.prb').getBoundingClientRect().height) }; });
    ok('Pro: araç satırı sade (ikincil düğmeler ⋯ içinde), grafik ekranı dolduruyor', pr.vis.every(x => x === 'none') && pr.rows < 130 && pr.h >= H * 0.5 && pr.bot <= pr.nav + 1, JSON.stringify(pr));
    await p.click('#prmore'); await p.waitForTimeout(80);
    ok('Pro ⋯ ikincil düğmeleri gösteriyor', await p.evaluate(() => getComputedStyle(q('#prshot')).display !== 'none'));
    ok('Pro: bilgi kutuları yalnız artı imleçte (mumların üstü temiz)', await p.evaluate(() => PRO.ch.getStyles().candle.tooltip.showRule === 'follow_cross'));
    await c.close();
  }
  title('Masaüstü etkilenmedi');
  const d = await b.newContext({ viewport: { width: 1440, height: 900 } }); await block(d); const dp = await d.newPage(); dp.on('pageerror', e => errs.push(e.message)); await dp.goto(APP); await dp.waitForTimeout(900);
  ok('masaüstünde mobil öğeler gizli, arama kutusu ve sol menü görünür', await dp.evaluate(() => ['#msq', '#mmore', '#xib2', '#mfab'].every(s => getComputedStyle(q(s)).display === 'none') && getComputedStyle(q('.sbox')).display !== 'none' && document.querySelectorAll('#nav button').length >= 13 && getComputedStyle(q('#rail')).display !== 'none'));
  ok('sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('20-mobil');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
