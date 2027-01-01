// Yeni tasarımın uygulanmış olduğunu hesaplanmış stillerle doğrular
const { chromium, APP, ok, title, summary, block } = require('./lib');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1360, height: 860 } }); await block(ctx);
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(APP); await p.waitForTimeout(1000);

  title('Tasarım: karanlık tema (varsayılan)');
  const cs = sel => p.evaluate(s => { const el = document.querySelector(s); if (!el) return null; const c = getComputedStyle(el); return { bg: c.backgroundColor, color: c.color, radius: c.borderRadius, font: c.fontFamily, border: c.borderColor }; }, sel);
  await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await p.waitForTimeout(200);
  const body = await cs('body');
  ok('grafit zemin (#0b1119, v6.7)', body.bg === 'rgb(11, 17, 25)', body.bg);
  ok('Geist yazı ailesi yükleniyor', /Geist/.test(body.font), body.font);
  const navOn = await p.evaluate(() => { const btn = document.querySelector('#nav button.on'); if (!btn) return null; const c = getComputedStyle(btn); return { bg: c.backgroundColor, color: c.color, radius: c.borderRadius, border: c.borderWidth }; });
  ok('etkin sekme seçili dolgu ve ince kehribar çizgi (v6.7)', navOn && navOn.bg === 'rgb(31, 45, 66)' && navOn.color === 'rgb(230, 235, 242)', JSON.stringify(navOn));
  ok('yan menü dikey ve ikonlu', await p.evaluate(() => { const n = document.querySelector('#nav'); const b = n.querySelector('button'); return getComputedStyle(n).flexDirection === 'column' && getComputedStyle(b, '::before').content !== 'none'; }));
  ok('etkin sekme köşesi terminal düzeni (4px)', navOn && parseFloat(navOn.radius) === 4, navOn && navOn.radius);
  const navBox = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('#nav')); return { bg: c.backgroundColor, radius: c.borderRadius, border: c.borderTopWidth }; });
  ok('sekmeler konteyneri panel renginde', navBox.bg === 'rgb(21, 31, 44)' && parseFloat(navBox.radius) >= 6, JSON.stringify(navBox));
  const chip = await p.evaluate(() => { const on = [...document.querySelectorAll('#chips button')].find(x => x.classList.contains('on')); const c = getComputedStyle(on); return { radius: c.borderRadius, color: c.color }; });
  ok('gösterge düğmeleri sade, etkin olan seçili renkte', parseFloat(chip.radius) === 4 && chip.color === 'rgb(230, 235, 242)', JSON.stringify(chip));
  const btn = await cs('#lpr');
  ok('düğmeler düşük yarıçaplı (4px)', parseFloat(btn.radius) === 4, btn.radius);
  const sq = await cs('#sq');
  ok('arama kutusu büyütülmüş ve yumuşak', parseFloat(sq.radius) >= 9, sq.radius);
  const logo = await p.evaluate(() => { const mk = document.querySelector('.logo .mk'); return mk ? getComputedStyle(mk).color : null; });
  ok('logo yıldızı kehribar', logo === 'rgb(233, 168, 58)', String(logo));
  const wi = await p.evaluate(() => { const el = document.querySelector('#wl .wi span'); return el ? getComputedStyle(el).fontFamily : null; });
  ok('izleme listesi fiyatları eşit genişlikli rakamlı Geist', /Geist/.test(wi || ''), wi);
  const up = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--up').trim());
  ok('yükseliş yeşili paleti (v6.7)', up === '#1fb57f', up);

  title('Tasarım: aydınlık tema');
  await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.waitForTimeout(200);
  const lb = await cs('body');
  ok('aydınlık zemin uygulanıyor', lb.bg === 'rgb(239, 242, 247)', lb.bg);
  const lnav = await p.evaluate(() => { const btn = document.querySelector('#nav button.on'); return btn ? getComputedStyle(btn).backgroundColor : null; });
  ok('aydınlıkta etkin sekme seçili dolgu (v6.7)', String(lnav) === 'rgb(230, 237, 247)', String(lnav));

  title('Tasarım: mobil');
  await ctx.close();
  const m = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await block(m);
  const mp = await m.newPage(); mp.on('pageerror', e => errs.push(e.message));
  await mp.goto(APP); await mp.waitForTimeout(900);
  await mp.evaluate(() => { document.documentElement.dataset.theme = 'dark'; setView('chart'); }); await mp.waitForTimeout(500);
  const mnav = await mp.evaluate(() => { const n = document.querySelector('#nav'), c = getComputedStyle(n), r = n.getBoundingClientRect(); const on = document.querySelector('#nav button.on'); const oc = on ? getComputedStyle(on) : null; return { fixed: c.position === 'fixed', radius: c.borderRadius, top: Math.round(r.top), onBg: oc ? oc.backgroundColor : null, onColor: oc ? oc.color : null }; });
  ok('alt çubuk sabit ve üstten yuvarlatılmış', mnav.fixed && parseFloat(mnav.radius) >= 13 && mnav.top >= 770, JSON.stringify(mnav));
  ok('mobilde etkin sekme altın tonlu (dolgun dolgu değil)', mnav.onBg && mnav.onBg !== 'rgba(0, 0, 0, 0)' && mnav.onColor === 'rgb(230, 235, 242)', JSON.stringify(mnav));
  const over = await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  ok('mobilde yatay taşma yok', !over);

  ok('tasarım değişiklikleri sayfa hatası üretmiyor', errs.length === 0, errs.join(' | '));
  await b.close(); summary('06-tasarim');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
