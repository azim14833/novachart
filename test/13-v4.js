// NovaChart 4.0: yeni arayüz, düzeltilen hatalar ve eklenen özellikler
const { chromium, APP, ok, title, summary, block } = require('./lib');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1360, height: 860 } }); await block(ctx);
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(APP); await p.waitForTimeout(1000);

  title('Düzeltilen hatalar');
  ok('sinyal etkeni adı "Destek/Direnç" (yazım hatası giderildi)', await p.evaluate(() => { const s = sigCalc('BTCUSD'); return 'Destek/Direnç' in s.f && !('Desek/Diren' in s.f); }));
  ok('çok küçük fiyat 0.0000 değil, anlamlı basamakla', await p.evaluate(() => fmt(0.00001234) === '0.00001234' && fmt(64200) === '64200.0' && fmt(1.0963) === '1.0963'));
  ok('fmt NaN için tire döndürüyor', await p.evaluate(() => fmt(NaN) === '–'));
  ok('alarm sesi tek AudioContext kullanıyor', await p.evaluate(() => { let n = 0; const O = window.AudioContext; window.AudioContext = class extends O { constructor() { super(); n++; } }; BEEPC = null; AS.snd = 1; beep(); beep(); beep(); window.AudioContext = O; return n === 1; }));
  ok('sekme değişimi setView\'ı bir kez çalıştırıyor (hashchange çiftlemesi yok)', await p.evaluate(async () => { let n = 0; const o = window.rCal; window.rCal = function () { n++; return o.apply(this, arguments); }; setView('calendar'); await new Promise(r => setTimeout(r, 120)); window.rCal = o; setView('markets'); return n === 1; }));
  ok('Sinyaller açıklamasında İngilizce cümle kalmadı', await p.evaluate(() => { setView('signals'); return !/None of this/.test(document.querySelector('#v-signals').textContent); }));
  ok('tarayıcı NaN değerli sütunda sıralanabiliyor', await p.evaluate(() => { SC2.tab = 'wl'; setView('scanner'); SC.sort = 'rv'; SC.dir = -1; rScan(); const v = SC.rows.map(m => m.rv); const f = v.filter(x => x === x); return f.every((x, i) => i == 0 || f[i - 1] >= x); }));
  ok('açılışta sessiz Binance denemesi uyarı göstermiyor', await p.evaluate(async () => { q('#toast').textContent = ''; await loadReal('BTCUSDT', 3, true); return !/Simüle veri gösteriliyor/.test(q('#toast').textContent); }));

  title('Yeni arayüz');
  await p.evaluate(() => setView('chart')); await p.waitForTimeout(400);
  ok('yan menüde 13 giriş (12 sekme + Kod) ikonlu', await p.evaluate(() => [...document.querySelectorAll('.sidenav #nav button')].filter(b => getComputedStyle(b).display !== 'none').length === 13));
  ok('kayan fiyat şeridi tüm sembolleri iki kez içeriyor', await p.evaluate(() => document.querySelectorAll('#tapet .tp').length === Object.keys(SYM).length * 2));
  await p.click('#tapet .tp[data-s="ETHUSD"] >> nth=0', { force: true }); await p.waitForTimeout(300);
  ok('şeritten tıklama grafiği açıyor', await p.evaluate(() => S.view === 'chart' && S.sym === 'ETHUSD'));
  ok('seans göstergesi 4 piyasa, kripto açık', await p.evaluate(() => { const s = [...document.querySelectorAll('#sess .ss')]; return s.length === 4 && s[0].classList.contains('on'); }));
  ok('saat İstanbul saatiyle akıyor', /\d{2}:\d{2}:\d{2} TSİ/.test(await p.textContent('#clk')));
  ok('grafik denetimleri yalnızca Grafik sekmesinde', await p.evaluate(() => { setView('markets'); const a = q('#ctl').hidden; setView('chart'); return a && !q('#ctl').hidden; }));
  ok('göstergeler gruplu (ayraçlı)', await p.evaluate(() => document.querySelectorAll('#chips .csep').length === 2 && document.querySelectorAll('#chips button').length === 23));
  ok('gösterge düğmelerinde açıklama ipucu var', await p.evaluate(() => [...document.querySelectorAll('#chips button')].every(b => b.title.length > 3)));
  await p.evaluate(() => { S.ind.cci = 1; S.ind.sma = 0; ui(); }); await p.click('#indrst');
  ok('Sıfırla göstergeleri varsayılana döndürüyor', await p.evaluate(() => S.ind.cci === 0 && S.ind.sma === 1));
  ok('izleme listesi mini grafik ve değişim hapı içeriyor', await p.evaluate(() => document.querySelectorAll('#wl .wi svg.spk polyline').length >= 10 && document.querySelectorAll('#wl .wi .chg').length >= 10));
  ok('izleme listesinde isim kesilmiyor', await p.evaluate(() => { const b2 = document.querySelector('#wl .wi .wn b'); return b2.scrollWidth <= b2.clientWidth + 1; }));
  ok('fiyat ekseni yuvarlak adımlarla', await p.evaluate(() => niceStep(0.37) === 0.5 && niceStep(1234) === 1000 && niceStep(26) === 20));
  ok('mum geri sayımı biçimi', await p.evaluate(() => { const t = S.tf; S.tf = 3; const r = barLeft({ t: Date.now() - 1e3 }); S.tf = t; return /^\d{2}:\d{2}$/.test(r); }));
  ok('hacim kısaltması', await p.evaluate(() => fmtV(1234567) === '1.23M' && fmtV(12500) === '12.5K'));
  await p.mouse.move(600, 450); await p.waitForTimeout(200);
  ok('gösterge lejantı çiziliyor (hata yok)', errs.length === 0, errs.join(' | '));
  await p.evaluate(() => { const d = document.querySelector('.pnl[data-p="bt"]'); d.open = false; }); await p.waitForTimeout(500);
  await p.reload(); await p.waitForTimeout(900);
  ok('yan panel bölüm durumu hatırlanıyor', await p.evaluate(() => !document.querySelector('.pnl[data-p="bt"]').open && document.querySelector('.pnl[data-p="wl"]').open));
  await p.evaluate(() => { document.querySelector('.pnl[data-p="bt"]').open = true; });
  ok('Piyasalar: nabız kartları ve mini grafikli kutular', await p.evaluate(() => { setView('markets'); return document.querySelectorAll('.pulse>div').length === 6 && document.querySelectorAll('#v-markets .tile svg.spk').length >= 10; }));
  ok('varsayılan tema koyu', await p.evaluate(() => getComputedStyle(document.body).backgroundColor === 'rgb(10, 13, 19)'));
  await p.click('#th'); ok('tema düğmesi açığa geçiyor', await p.evaluate(() => document.documentElement.dataset.theme === 'light')); await p.click('#th');
  ok('1100 px altında menü yalnız ikon', await (async () => { await p.setViewportSize({ width: 1000, height: 800 }); await p.waitForTimeout(200); return p.evaluate(() => document.querySelector('.sidenav').getBoundingClientRect().width <= 70 && document.documentElement.scrollWidth <= innerWidth + 1); })());

  title('v4.1: hızlı veri ve ölçülmüş tahmin');
  ok('kaynaklar paralel sorgulanıyor (yükleme çubuğu kalkıyor)', await p.evaluate(async () => { LP.busy = 0; await lpAll({}); return !document.body.classList.contains('ldg'); }));
  ok('veri tazeliği göstergesi var', await p.evaluate(() => !!q('#fresh') && q('#fresh').textContent.length > 3));
  ok('zaman aşımlı istek uzun bekletmiyor', await p.evaluate(async () => { const t = Date.now(); try { await tfetch('https://10.255.255.1/x', undefined, 300) } catch (e) { } return Date.now() - t < 2500; }));
  ok('kalibrasyon kovaları hesaplanıyor', await p.evaluate(() => { const c = sigCalib(); return c.length === 4 && c.some(x => x.n > 0); }));
  ok('olasılık %0-100 arası ve güven etiketi var', await p.evaluate(() => { const r = sigProb('BTCUSD'); return r && r.p >= 0 && r.p <= 100 && ['Yüksek', 'Orta', 'Düşük', 'Sinyal yok'].includes(r.lvl); }));
  ok('simüle geçmişte "Yüksek" güven verilmiyor', await p.evaluate(() => Object.keys(SYM).filter(k => !HIST[k + '5']).every(k => { const r = sigProb(k); return !r || r.lvl !== 'Yüksek'; })));
  ok('Sinyaller sayfasında tahmin merkezi kartı ve garanti uyarısı', await p.evaluate(() => { setView('signals'); const c = q('#v-signals .prc'); return !!c && /garanti etmez/.test(c.textContent); }));
  ok('yan panelde tahmini isabet satırı', await p.evaluate(() => { setView('chart'); load('BTCUSD', 3); return /Tahmini isabet/.test(q('#sgp').textContent); }));

  title('v4.2: yalnızca gerçek veri modu');
  ok('gerçek kaynak eşlemesi: kripto Binance, altın/AAPL vadeli, BIST Twelve Data, BIST100 yok', await p.evaluate(() => realSrc('BTCUSD')[1] === 'BTCUSDT' && realSrc('XAUUSD')[1] === 'XAUUSDT' && realSrc('AAPL')[0] === 'bf' && realSrc('THYAO')[0] === 'td' && realSrc('BIST100') === null));
  await p.evaluate(() => { RO.on = 1; setView('chart'); load('BIST100', 3); }); await p.waitForTimeout(300);
  ok('gerçek verisi olmayan piyasada simüle yerine uyarı', await p.evaluate(() => !q('#rov').hidden && /gerçek grafik yok/.test(q('#rov').textContent)));
  ok('sinyal paneli simüle veriden sinyal üretmiyor', await p.evaluate(() => /simüle veriyle sinyal üretilmez/.test(q('#sgp').textContent)));
  ok('izleme listesi gerçek geçmişi olmayanı işaretliyor, simüle skor göstermiyor', await p.evaluate(() => { const t = [...document.querySelectorAll('#wl .wi')].find(e => e.dataset.s === 'BIST100'); return t && t.textContent.includes('gerçek geçmiş yok') && !/skor/.test(t.textContent) && !/simüle/.test(q('#wl').textContent); }));
  ok('sinyaller sayfası yalnızca gerçek geçmişli sembolleri tarıyor', await p.evaluate(() => { setView('signals'); return SGF.rows.every(s => hasReal(s.k)); }));
  await p.evaluate(() => { setView('chart'); load('BIST100', 3); }); await p.waitForTimeout(200);
  await p.click('#rov button[data-ro="sim"]'); await p.waitForTimeout(200);
  ok('"Simüleyi göster" uyarıyı kaldırıyor ve kalıcı', await p.evaluate(() => q('#rov').hidden && localStorage.getItem('nc_ro') === '0'));
  ok('gerçek geçmiş gelince uyarı kalkıyor', await p.evaluate(() => { RO.on = 1; for (let i = 0; i < 6; i++) HIST['BIST100' + i] = 1; draw(); const h = q('#rov').hidden; for (let i = 0; i < 6; i++) delete HIST['BIST100' + i]; RO.on = 0; return h; }));
  await ctx.close();

  title('v4.4: Binance Vadeli ile Brent, metal ve ABD hisseleri gerçek');
  const fctx = await b.newContext({ viewport: { width: 1360, height: 860 } }); await block(fctx);
  const FPX = { BZUSDT: 87.94, XAGUSDT: 42.99, AAPLUSDT: 339.59, XAUUSDT: 3662.79, NATGASUSDT: 3.14, COPPERUSDT: 5.48, TSLAUSDT: 392.7, NVDAUSDT: 140.75, SPYUSDT: 728.8, QQQUSDT: 678.7, PLTRUSDT: 120.5 };
  const STP = { '1m': 60e3, '5m': 300e3, '15m': 900e3, '1h': 3600e3, '4h': 14400e3, '1d': 86400e3 };
  await fctx.route('https://fapi.binance.com/**', r => { const u = new URL(r.request().url()), H = { 'access-control-allow-origin': '*' };
    if (u.pathname.endsWith('/ticker/24hr')) return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(Object.entries(FPX).map(([s, p]) => ({ symbol: s, lastPrice: String(p), priceChangePercent: '1.2' }))) });
    if (u.pathname.endsWith('/exchangeInfo')) return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify({ symbols: Object.keys(FPX).map(s => ({ symbol: s, status: 'TRADING', underlyingType: /^(BZ|XAG|XAU|NATGAS|COPPER)/.test(s) ? 'COMMODITY' : 'EQUITY', underlyingSubType: ['TradFi'] })) }) });
    if (u.pathname.endsWith('/klines')) { const sy = u.searchParams.get('symbol'), st = STP[u.searchParams.get('interval')], n = 300, px = FPX[sy] || 100, end = Math.floor(Date.now() / st) * st, rows = []; for (let i = n - 1; i >= 0; i--) { const c = px * (1 + .04 * Math.sin((n - i) / 7)), o = px * (1 + .04 * Math.sin((n - i - 1) / 7)); rows.push([end - i * st, String(o), String(Math.max(o, c) * 1.002), String(Math.min(o, c) * .998), String(c), '50']); } return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(rows) }); }
    r.abort(); });
  const fp = await fctx.newPage(); fp.on('pageerror', e => errs.push(e.message)); await fp.goto(APP); await fp.waitForTimeout(500);
  await fp.evaluate(async () => { RO.on = 1; LP.busy = 0; await lpAll({}); }); await fp.waitForTimeout(400);
  ok('Brent canlı fiyatı Binance Vadeli BZUSDT', await fp.evaluate(() => LP.map.BRENT && LP.map.BRENT.p === 87.94 && /Vadeli/.test(LP.map.BRENT.src)));
  ok('altın artık vadeli XAUUSDT (PAXG değil)', await fp.evaluate(() => LP.map.XAUUSD && /XAUUSDT/.test(LP.map.XAUUSD.src)));
  await fp.evaluate(() => { setView('chart'); load('BRENT', 3); }); await fp.waitForTimeout(1500);
  ok('Brent grafiği gerçek geçmişle açılıyor, uyarı yok', await fp.evaluate(() => !!HIST['BRENT3'] && q('#rov').hidden && Math.abs(S.bars[S.bars.length - 1].c - 87.94) < 0.01));
  ok('sembol özeti paneli: fiyat, gerçek rozeti, gün aralığı', await fp.evaluate(() => /BRENT/.test(q('#qv').textContent) && /Gerçek · Binance Vadeli/.test(q('#qv .qb').textContent) && !!q('#qv .qr i')));
  ok('AAPL ve gümüş de gerçek kaynaktan', await fp.evaluate(() => realSrc('AAPL')[1] === 'AAPLUSDT' && realSrc('XAGUSD')[1] === 'XAGUSDT'));
  ok('BIST için hâlâ dürüstçe "kaynak yok"', await fp.evaluate(() => realSrc('THYAO') && realSrc('THYAO')[0] === 'td' && realSrc('BIST100') === null));
  ok('aramada vadeli sözleşme (PLTR) bulunuyor', await fp.evaluate(() => { q('#sq').value = 'PLTR'; srchRender(); return SR.L.some(x => x.it.r === 'bf:PLTRUSDT'); }));
  ok('izleme listesi filtresi: Emtia', await fp.evaluate(() => { q('#wlf button[data-c="Emtia"]').click(); const ks = [...document.querySelectorAll('#wl .wi')].map(e => e.dataset.s); q('#wlf button[data-c=""]').click(); return ks.length > 0 && ks.every(k => CAT[k] == 'Emtia'); }));
  await fctx.close();

  title('v4.6: ana ekran aracı köprüsü');
  const wctx = await b.newContext({ viewport: { width: 1360, height: 860 } }); await block(wctx);
  await wctx.addInitScript(() => { window.__rows = []; window.Capacitor = { isNativePlatform: () => true, Plugins: { NovaWidget: { setRows: o => { window.__rows.push(o.rows); return Promise.resolve({ ok: true }); } } } }; });
  const wp = await wctx.newPage(); wp.on('pageerror', e => errs.push(e.message)); await wp.goto(APP); await wp.waitForTimeout(900);
  const w1 = await wp.evaluate(() => JSON.parse(window.__rows[window.__rows.length - 1] || '[]'));
  ok('uygulama açılınca araç satırları gönderiliyor (en fazla 8, gerçek kaynaklı)', w1.length > 0 && w1.length <= 8 && w1.every(r => (r.src === 's' || r.src === 'f') ? /^[A-Z0-9]+$/.test(r.sym) : r.src === 'y' && /^\^?[A-Z0-9][A-Z0-9.=-]{0,19}$/.test(r.sym)), JSON.stringify(w1));
  ok('kaynak eşlemesi: BTC spot, altın vadeli', w1.some(r => r.app === 'BTCUSD' && r.src === 's' && r.sym === 'BTCUSDT') && (!w1.some(r => r.app === 'XAUUSD') || w1.some(r => r.app === 'XAUUSD' && r.src === 'f' && r.sym === 'XAUUSDT')));
  await wp.evaluate(() => { FAV.length = 0; FAV.push('BRENT'); wl(); });
  const w2 = await wp.evaluate(() => JSON.parse(window.__rows[window.__rows.length - 1]));
  ok('favori değişince araç güncelleniyor ve favori ilk sırada', w2[0].app === 'BRENT' && w2[0].sym === 'BZUSDT' && w2[0].src === 'f', JSON.stringify(w2[0]));
  const n0 = await wp.evaluate(() => window.__rows.length); await wp.evaluate(() => { wl(); wl(); });
  ok('değişiklik yoksa tekrar gönderilmiyor', await wp.evaluate(n => window.__rows.length === n, n0));
  ok('araçtan dokunulan sembol grafikte açılıyor', await wp.evaluate(() => widgetOpen('ETHUSD') === true && S.view === 'chart' && S.sym === 'ETHUSD'));
  ok('bilinmeyen sembol güvenle yok sayılıyor', await wp.evaluate(() => widgetOpen('</script>') === true && S.sym === 'ETHUSD'));
  ok('tarayıcıda (uygulama dışı) köprü sessiz', await wp.evaluate(() => { const c = window.Capacitor; window.Capacitor = undefined; const r = widgetPlugin() === null; window.Capacitor = c; return r; }));
  await wctx.close();

  title('v4.7: uygulama kapalıyken fiyat alarmları (Android köprüsü)');
  const actx = await b.newContext({ viewport: { width: 1360, height: 860 } }); await block(actx);
  await actx.addInitScript(() => {
    window.__al = []; window.__ask = 0; window.__fired = '[]'; window.__granted = false;
    localStorage.setItem('nc_alr', JSON.stringify([
      { t: 'price', s: 'BTCUSD', op: '>', v: 200000, on: 1, f: 0 },
      { t: 'pct', s: 'BRENT', op: '<', v: -3, on: 1, f: 0 },
      { t: 'rsi', s: 'BTCUSD', op: '>', v: 70, on: 1, f: 0 },
      { t: 'price', s: 'ETHUSD', op: '<', v: 100, on: 0, f: 0 },
      { t: 'price', s: 'BIST100', op: '>', v: 1, on: 1, f: 0 }]));
    window.Capacitor = { isNativePlatform: () => true, Plugins: { NovaWidget: {
      setRows: () => Promise.resolve({ ok: true }),
      setAlarms: o => { window.__al.push(o.rules); return Promise.resolve({ ok: true, n: JSON.parse(o.rules).length, notif: window.__granted }); },
      getFired: () => { const it = window.__fired; window.__fired = '[]'; return Promise.resolve({ items: it }); },
      notif: o => { if (o && o.ask) window.__ask++; return Promise.resolve({ granted: window.__granted }); } } } };
  });
  const ap = await actx.newPage(); ap.on('pageerror', e => errs.push(e.message)); await ap.goto(APP); await ap.waitForTimeout(1800);
  const a1 = await ap.evaluate(() => JSON.parse(window.__al[window.__al.length - 1] || 'null'));
  ok('açılışta kurallar Android tarafına gönderiliyor', Array.isArray(a1), JSON.stringify(a1));
  ok('yalnız açık + fiyat/24s% kurallar (RSI ve kapalı gönderilmiyor; BIST artık TradingView kaynağıyla gidiyor)', a1 && a1.length === 3 && a1.some(r => r.app === 'BIST100' && r.src === 't' && r.sym === 'BIST:XU100') && a1.some(r => r.app === 'BTCUSD' && r.t === 'p' && r.src === 's' && r.sym === 'BTCUSDT' && r.op === '>' && r.v === 200000) && a1.some(r => r.app === 'BRENT' && r.t === 'c' && r.src === 'f' && r.sym === 'BZUSDT'), JSON.stringify(a1));
  await ap.evaluate(() => { AL.push({ t: 'price', s: 'ETHUSD', op: '>', v: 99999, on: 1, f: 0 }); svAL(); });
  await ap.waitForTimeout(100);
  ok('yeni kural eklenince yeniden eşitleniyor', await ap.evaluate(() => JSON.parse(window.__al[window.__al.length - 1]).length === 4));
  const nA = await ap.evaluate(() => window.__al.length); await ap.evaluate(() => { svAL(); svAL(); }); await ap.waitForTimeout(100);
  ok('değişiklik yoksa tekrar gönderilmiyor', await ap.evaluate(n => window.__al.length === n, nA));
  await ap.evaluate(() => { window.__fired = JSON.stringify([{ id: 'BTCUSD|price|>|200000', t: Date.now(), m: 'BTCUSD fiyat > 200000 (şu an 201.000,0)' }]); alarmPull(); });
  await ap.waitForTimeout(200);
  ok('kapalıyken tetiklenen alarm günlüğe ekleniyor ve kural "tetiklendi" işaretleniyor', await ap.evaluate(() => ALG[0] && ALG[0].m.startsWith('📱 BTCUSD fiyat') && AL[0].f === 1));
  ok('tetiklenen kural bir daha bildirilmesin diye f=1 ile gönderiliyor', await ap.evaluate(() => JSON.parse(window.__al[window.__al.length - 1]).find(r => r.app === 'BTCUSD').f === 1));
  await ap.evaluate(() => setView('alerts')); await ap.waitForTimeout(200);
  ok('alarm sayfası uygulamada "Uygulama kapalıyken bildir" kutusu gösteriyor', await ap.evaluate(() => q('#ant') && q('#ant').checked && q('#ant').parentElement.textContent.includes('Uygulama kapalıyken bildir')));
  ok('arka planda çalışabilen kurallar 📱 ile işaretli (yalnız fiyat/24s%; BIST dahil)', await ap.evaluate(() => { const rows = [...document.querySelectorAll('#v-alerts .kv')].filter(e => e.querySelector('[data-t]')); return rows.length === 6 && rows.filter(e => e.textContent.includes('📱')).length === 5; }));
  ok('izin yoksa açıklama uyarıyor', await ap.evaluate(() => q('#alnat').textContent.includes('Bildirim izni yok')));
  await ap.evaluate(() => { const c = q('#ant'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }); await ap.waitForTimeout(150);
  ok('kutu kapatılınca arka plan kuralları siliniyor', await ap.evaluate(() => JSON.parse(window.__al[window.__al.length - 1]).length === 0 && localStorage.getItem('nc_bgal') === '0'));
  await ap.evaluate(() => { window.__granted = true; const c = q('#ant'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await ap.waitForTimeout(200);
  ok('kutu açılınca izin isteniyor ve kurallar geri geliyor', await ap.evaluate(() => window.__ask >= 1 && JSON.parse(window.__al[window.__al.length - 1]).length === 4 && !q('#alnat').textContent.includes('izni yok')));
  await actx.close();
  const bctx = await b.newContext(); await block(bctx); const bp = await bctx.newPage(); bp.on('pageerror', e => errs.push(e.message)); await bp.goto(APP); await bp.waitForTimeout(600);
  ok('tarayıcıda eski davranış: "Tarayıcı bildirimi" ve açık uyarı', await bp.evaluate(() => { setView('alerts'); return q('#ant').parentElement.textContent.includes('Tarayıcı bildirimi') && q('#alnat').textContent.includes('Android uygulamasında') && !document.querySelector('#v-alerts').textContent.includes('📱'); }));
  await bctx.close();

  title('Telefon');
  const m = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await block(m);
  const mp = await m.newPage(); mp.on('pageerror', e => errs.push(e.message)); await mp.goto(APP); await mp.waitForTimeout(900);
  ok('telefon alt menüsü: ikon + etiketli 5 sabit sekme, yana kaydırma yok', await mp.evaluate(() => { const n = q('#nav'), bs = [...n.querySelectorAll('button')].filter(b => getComputedStyle(b).display !== 'none'); return bs.length === 5 && n.scrollWidth <= n.clientWidth + 1 && getComputedStyle(bs[0]).flexDirection === 'column'; }));
  ok('ana sekme dışındaki görünüm "Daha fazla"yı vurguluyor', await mp.evaluate(() => { setView('journal'); return q('#mmore').classList.contains('on'); }));
  ok('durum çubuğu telefonda gizli', await mp.evaluate(() => getComputedStyle(document.querySelector('.sbar')).display === 'none'));
  ok('telefonda sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('13-v4');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
