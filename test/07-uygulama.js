// Telefon uygulaması (PWA) denetimleri
const { chromium, APP, ok, title, summary, block } = require('./lib');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1360, height: 860 } }); await block(ctx);
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message));
  await p.goto(APP); await p.waitForTimeout(900);

  title('Manifest: uygulama kimliği');
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  ok('bağımsız uygulama modu (standalone)', man.display === 'standalone');
  ok('display_override tanımlı', Array.isArray(man.display_override) && man.display_override.includes('standalone'));
  ok('kategoriler finance içiyor', (man.categories || []).includes('finance'));
  ok('uygulama kısayolları 4 adet ve hepsi geçerli sekme', (man.shortcuts || []).length === 4 && ['chart', 'portfolio', 'alerts', 'scanner'].every(u => man.shortcuts.some(s => s.url.endsWith('#' + u))));
  for (const ic of ['icon-192.png', 'icon-512.png', 'screenshot-telefon.png', 'screenshot-masaustu.png']) {
    const d = fs.readFileSync(path.join(ROOT, ic));
    ok(ic + ' gerçek PNG', d.length > 5000 && d[0] === 0x89 && d[1] === 0x50);
  }
  const shots = (man.screenshots || []);
  ok('mağaza ekran görüntüleri tanımlı (dar + geniş)', shots.some(s => s.form_factor === 'narrow') && shots.some(s => s.form_factor === 'wide'));
  // PNG boyutları manifest ile uyumlu mu (IHDR'dan oku)
  const pngSize = f => { const d = fs.readFileSync(path.join(ROOT, f)); return [d.readUInt32BE(16), d.readUInt32BE(20)]; };
  const st = pngSize('screenshot-telefon.png'), sd = pngSize('screenshot-masaustu.png');
  ok('telefon görüntüsü boyutları manifest ile uyumlu', st[0] === 780 && st[1] === 1688, JSON.stringify(st));
  ok('masaüstü görüntüsü boyutları manifest ile uyumlu', sd[0] === 1280 && sd[1] === 800, JSON.stringify(sd));

  title('HTML: mobil uygulama meta etiketleri');
  const metas = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('meta[name]')].map(m => [m.name, m.content])));
  ok('apple-mobile-web-app-capable var', metas['apple-mobile-web-app-capable'] === 'yes');
  ok('mobile-web-app-capable var', metas['mobile-web-app-capable'] === 'yes');
  ok('iOS durum çubuğu stili tanımlı', metas['apple-mobile-web-app-status-bar-style'] === 'black-translucent');
  ok('viewport güvenli alanı kapsıyor (viewport-fit=cover)', /viewport-fit=cover/.test(await p.evaluate(() => document.querySelector('meta[name=viewport]').content)));

  title('Uygulama hissi: kaydırma ve seçim davranışı');
  const body = await p.evaluate(() => { const c = getComputedStyle(document.body), h = getComputedStyle(document.documentElement); return { over: h.overscrollBehaviorY, bodyOver: c.overscrollBehaviorY, ta: c.touchAction }; });
  ok('aşağı çekince yenilenme engelli (sayfa düzeyinde overscroll-behavior none; body kaydırmayı kesmiyor)', body.over === 'none' && body.bodyOver === 'auto', JSON.stringify(body));
  ok('çift dokunma yakınlaştırma gecikmesi yok (touch-action manipulation)', body.ta === 'manipulation', body.ta);
  const sel = await p.evaluate(() => getComputedStyle(document.querySelector('#nav')).userSelect);
  ok('arayüz öğeleri seçilmez (user-select none)', sel === 'none', sel);

  title('Bağımsız mod ve yükleme düğmesi');
  ok('NCST bağımsız mod algılayıcısı tanımlı', await p.evaluate(() => typeof NCST === 'object' && 'standalone' in NCST));
  const inst1 = await p.evaluate(() => { NCST.standalone = false; ncInstUpd(); q('#inst').hidden = false; return q('#inst').hidden; });
  ok('normal modda yükleme düğmesi görünür kalır', inst1 === false);
  const inst2 = await p.evaluate(() => { NCST.standalone = true; ncInstUpd(); return q('#inst').hidden; });
  ok('bağımsız modda (uygulama olarak açıldığında) yükleme düğmesi gizlenir', inst2 === true);
  await p.evaluate(() => { NCST.standalone = false; ncInstUpd(); });

  title('Android geri düğmesi: sekme geçmişi');
  await p.evaluate(() => { location.hash = 'chart'; }); await p.waitForTimeout(300);
  await p.evaluate(() => setView('portfolio')); await p.waitForTimeout(250);
  await p.evaluate(() => setView('alerts')); await p.waitForTimeout(250);
  ok('hash geçmişi sekme değişimlerini kaydediyor', await p.evaluate(() => location.hash) === '#alerts');
  await p.goBack(); await p.waitForTimeout(350);
  ok('geri gitmek önceki sekmeye döner', await p.evaluate(() => S.view) === 'portfolio', await p.evaluate(() => S.view));
  await p.goBack(); await p.waitForTimeout(350);
  ok('bir geri daha grafik sekmesine döner', await p.evaluate(() => S.view) === 'chart', await p.evaluate(() => S.view));

  title('Capacitor ve dağıtım dosyaları');
  const cap = JSON.parse(fs.readFileSync(path.join(ROOT, 'capacitor.config.json'), 'utf8'));
  ok('capacitor yapılandırması geçerli', cap.appId === 'com.novachart.terminal' && cap.webDir === 'www' && cap.appName === 'NovaChart');
  ok('rehber dosyası var', fs.existsSync(path.join(ROOT, 'TELEFON-UYGULAMASI.md')));
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  ok('service worker v8 ve tüm varlıkları önbelleğliyor', sw.includes('novachart-v22') && sw.includes('screenshot-telefon.png') && sw.includes('index.html'));

  ok('telefon uygulaması denetiminde sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('07-uygulama');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
