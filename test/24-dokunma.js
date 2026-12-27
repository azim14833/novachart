// NovaChart 5.6.1: telefonda dokunmatik kaydırma, grafik hareketleri ve genel telefon taraması
const { chromium, APP, ok, title, summary, block } = require('./lib');
async function swipe(c, p, x0, y0, x1, y1) { const cdp = await c.newCDPSession(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] }); const n = 12; for (let i = 1; i <= n; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / n, y: y0 + (y1 - y0) * i / n }] }); await new Promise(r => setTimeout(r, 16)); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await new Promise(r => setTimeout(r, 450)); }
(async () => {
  const b = await chromium.launch({ args: ['--touch-events=enabled'] }); const errs = [];
  title('Kontrol');
  { const c = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true }); const p = await c.newPage(); await p.setContent('<meta name=viewport content="width=device-width"><div style="height:3000px">x</div>'); await swipe(c, p, 196, 700, 196, 300); ok('test düzeneği dokunmatik kaydırmayı üretebiliyor', await p.evaluate(() => scrollY > 200)); await c.close(); }
  for (const [w, h] of [[393, 852], [360, 740], [412, 915]]) {
    title(`Telefon ${w}×${h}`);
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }); await block(c);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(w + ': ' + e.message)); await p.goto(APP); await p.waitForTimeout(1100);
    const bad = [], ovx = [];
    for (const v of await p.evaluate(() => Object.keys(VW))) {
      await p.evaluate(v => { setView(v); scrollTo(0, 0); }, v); await p.waitForTimeout(350);
      const can = await p.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
      if (can > 60) { await swipe(c, p, w / 2, h * .7, w / 2, h * .25); const y = await p.evaluate(() => scrollY); if (y < 60) bad.push(v + ':' + y); }
      const o = await p.evaluate(() => document.scrollingElement.scrollWidth - innerWidth); if (o > 1) ovx.push(v + ':' + o);
    }
    ok('her uzun sayfa parmakla kayıyor (grafik üstünden başlasa bile)', bad.length === 0, bad.join(' '));
    ok('hiçbir sayfa yana taşmıyor', ovx.length === 0, ovx.join(' '));
    await p.evaluate(() => { setView('markets'); scrollTo(0, 0); }); await p.waitForTimeout(300);
    for (let i = 0; i < 12; i++) await swipe(c, p, w / 2, h * .75, w / 2, h * .2);
    ok('sayfanın en altına inilebiliyor, alt menü yerinde', await p.evaluate(() => { const nav = q('#nav').getBoundingClientRect(); return Math.abs(scrollY + innerHeight - document.scrollingElement.scrollHeight) < 4 && nav.bottom <= innerHeight + 1 && nav.top > innerHeight * .8; }));
    if (w === 393) {
      await p.evaluate(() => { setView('chart'); scrollTo(0, 0); load('BTCUSD', 3); }); await p.waitForTimeout(600);
      const s0 = await p.evaluate(() => S.v.s); const r = await p.evaluate(() => { const b = q('#cv').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
      await swipe(c, p, r[0] - 120, r[1], r[0] + 120, r[1] + 4);
      ok('grafikte yatay sürükleme grafiği kaydırıyor (sayfa yerinde)', await p.evaluate(s0 => Math.abs(S.v.s - s0) > 3 && scrollY < 20, s0));
      await p.evaluate(() => { S.tool = 't'; }); await p.waitForTimeout(400);
      ok('çizim aracı seçiliyken grafik dokunmayı tamamen alıyor', await p.evaluate(() => document.body.classList.contains('cvdraw') && getComputedStyle(q('#cv')).touchAction === 'none'));
      await p.evaluate(() => { S.tool = ''; S.pend = null; S.sel = null; }); await p.waitForTimeout(400);
      ok('araç bırakılınca dikey kaydırma geri geliyor', await p.evaluate(() => !document.body.classList.contains('cvdraw') && getComputedStyle(q('#cv')).touchAction === 'pan-y'));
      title('Pencereler ekrana sığıyor');
      const dl = await p.evaluate(async () => { const out = []; const chk = (n, el) => { if (!el) return out.push(n + ':yok'); const r = el.getBoundingClientRect(); if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) out.push(n + ':' + JSON.stringify([r.left, r.top, r.right, r.bottom].map(Math.round))); };
        widgetEdit(); chk('widget', q('#wgd')); q('#wgd').close();
        xiDlg(1); chk('gösterge', q('#xid')); q('#xid').close();
        q('#cfg').click(); await new Promise(r => setTimeout(r, 150)); const d = [...document.querySelectorAll('dialog[open]')][0]; chk('ayarlar', d); if (d) d.close();
        return out; });
      ok('widget, gösterge ve ayarlar pencereleri ekran içinde', dl.length === 0, dl.join(' '));
    }
    await c.close();
  }
  ok('telefon taramasında sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('24-dokunma');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
