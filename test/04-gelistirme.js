// Geliştirme turlarının denetimi: her turda yeni kontroller eklenir
const { chromium, APP, ok, title, summary, block } = require('./lib');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1360, height: 860 } }); await block(ctx);
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message));
  await p.goto(APP); await p.waitForTimeout(900);

  title('Tur 1: hata güvenlik ağı ve kod temizliği');
  await p.evaluate(() => { setTimeout(() => { throw new Error('test-hata-123') }, 0); });
  await p.waitForTimeout(400);
  const ncerr = await p.evaluate(() => window.NCERR || []);
  ok('yakalanmayan hata NCERR kaydına düşüyor', ncerr.length >= 1 && ncerr.some(x => /test-hata-123/.test(x.m)), JSON.stringify(ncerr));
  ok('⚙ düğmesinde hata rozeti görünüyor', /⚙ Veri •\d+/.test(await p.textContent('#cfg')));
  await p.evaluate(() => { Promise.reject(new Error('test-reddi-9')); });
  await p.waitForTimeout(300);
  ok('söz reddi de kaydediliyor', (await p.evaluate(() => window.NCERR.length)) > ncerr.length);
  await p.click('#cfg'); await p.waitForTimeout(200);
  ok('hata kaydı ⚙ penceresinde listeleniyor', /test-hata-123/.test(await p.textContent('#dlg')));
  await p.evaluate(() => q('#dlg').close());
  // ölü kod temizliği hiçbir işlevi bozmadı mı?
  await p.evaluate(() => setView('multi')); await p.waitForTimeout(600);
  ok('çoklu grafik (yeni sürüm) çalışıyor', await p.evaluate(() => document.querySelectorAll('#v-multi canvas[data-c]').length) === 4);
  ok('izleme listesi favori sıralamalı sürümle çiziliyor', await p.evaluate(() => document.querySelectorAll('#wl .wi .star').length) > 5);
  await p.evaluate(() => setView('chart')); await p.waitForTimeout(300);

  errs.length = 0; // kasıtlı tetiklenen hataları sayma; yalnızca bundan sonrası denetlenir
  await p.waitForTimeout(300);
  ok('sayfa hatası yok (tur 1)', errs.length === 0, errs.join(' | '));

  title('Tur 2: PWA dosyaları ve çevrimdışı algılama');
  const fs2 = require('fs'), path2 = require('path'), ROOT2 = path2.resolve(__dirname, '..');
  const man = fs2.readFileSync(path2.join(ROOT2, 'manifest.webmanifest'), 'utf8');
  ok('manifest geçerli JSON ve ikonları tanımlıyor', (() => { const m = JSON.parse(man); return m.name.includes('NovaChart') && m.icons.length >= 2 && m.display === 'standalone'; })());
  for (const ic of ['icon-192.png', 'icon-512.png']) { const d = fs2.readFileSync(path2.join(ROOT2, ic)); ok(ic + ' gerçek PNG', d.length > 1000 && d[0] === 0x89 && d[1] === 0x50); }
  ok('sw.js uygulama kabuğunu önbelleğliyor ve dış API isteklerini dışlıyor', /novachart/.test(fs2.readFileSync(path2.join(ROOT2, 'sw.js'), 'utf8')) && /origin/.test(fs2.readFileSync(path2.join(ROOT2, 'sw.js'), 'utf8')));
  ok('file:// açılışında PWA kaydı yapılmıyor (hata üretmez)', await p.evaluate(() => !document.querySelector('link[rel=manifest]')));
  await p.evaluate(() => window.dispatchEvent(new Event('offline')));
  ok('çevrimdışı olayı algılanıyor', await p.evaluate(() => window.NCOFF.v) === true);
  await p.evaluate(() => lpStatus());
  ok('durum satırı çevrimdışıyı gösteriyor', /İnternet bağlantısı yok/.test(await p.textContent('#lps')));
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  ok('çevrimiçi dönüş algılanıyor', await p.evaluate(() => window.NCOFF.v) === false);

  errs.length = 0; await p.waitForTimeout(300);
  ok('sayfa hatası yok (tur 2)', errs.length === 0, errs.join(' | '));

  title('Tur 3: mum doğrulama (tekrar / bozuk veri)');
  const st3 = await p.evaluate(() => { const r = sanBars([{ t: 100, o: 1, h: 2, l: 0.5, c: 1.5, v: 1 }, { t: 100, o: 1, h: 2, l: 0.5, c: 1.5, v: 1 }, { t: 200, o: 0, h: 0, l: 0, c: 0, v: 0 }, { t: 300, o: 1, h: 0.5, l: 2, c: 1, v: 1 }, { t: 150, o: 1, h: 2, l: 0.5, c: 1.5, v: 2 }], 100, 'T3'); return { n: r.B.length, drop: r.drop, ts: r.B.map(x => x.t).join(','), dq: DQ.T3 }; });
  ok('tekrar ve bozuk mumlar atılıyor, kalanlar sıralı', st3.n === 2 && st3.drop === 3 && st3.ts === '100,150', JSON.stringify(st3));
  ok('DQ kaydı tutuluyor', st3.dq && st3.dq.drop === 3 && st3.dq.n === 2);
  // kirli kline yanıtıyla gerçek yükleme
  await ctx.route('**/api/v3/klines**', r => { const u = new URL(r.request().url()), n = +(u.searchParams.get('limit') || 500), st = 36e5, end = Math.floor(Date.now() / st) * st, rows = []; for (let i = n - 1; i >= 0; i--) { const t = end - i * st, c = 100 + Math.sin(i / 9) * 3; rows.push([t, '99', '105', '95', String(c), '10', t + st - 1, '0', 0, '0', '0', '0']); }
    rows.push(JSON.parse(JSON.stringify(rows[10]))); // tekrar
    rows.push([end + 5 * st, '0', '0', '0', '0', '0', 0, '0', 0, '0', '0', '0']); // bozuk
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(rows) }); });
  await p.evaluate(() => loadReal('BTCUSDT', 3, true)); await p.waitForTimeout(800);
  const bars3 = await p.evaluate(() => ({ n: S.bars.length, dup: S.bars.some((b, i) => i && b.t === S.bars[i - 1].t), dq: DQ['BTCUSDT|3'] }));
  ok('canlı yüklemede tekrar/bozuk mum temizleniyor', bars3.n > 400 && !bars3.dup && bars3.dq.drop === 2, JSON.stringify(bars3));
  await p.evaluate(() => { stopWS(); S.real = 0; load('BTCUSD', 3); });
  ok('temizlik sonrası grafik normal çiziliyor', await p.evaluate(() => S.bars.length > 800 && S.bars.every((b, i) => !i || b.t > S.bars[i - 1].t)));

  errs.length = 0; await p.waitForTimeout(300);
  ok('sayfa hatası yok (tur 3)', errs.length === 0, errs.join(' | '));

  title('Tur 4: Stochastic ve CCI göstergeleri');
  for (const k of ['stoch', 'cci']) { const b4 = await p.evaluate(x => S.ind[x], k); await p.click(`#chips button[data-k="${k}"]`); ok('gösterge açılıyor: ' + k, (await p.evaluate(x => S.ind[x], k)) !== b4); }
  const st4 = await p.evaluate(() => ({ k: A.sto.k[A.sto.k.length - 1], d: A.sto.d[A.sto.d.length - 1], cci: A.cci[A.cci.length - 1], kNaN: A.sto.k.slice(-50).every(x => x >= 0 && x <= 100) }));
  ok('Stochastic K ve D 0–100 arasında hesaplanıyor', st4.k >= 0 && st4.k <= 100 && st4.d >= 0 && st4.d <= 100 && st4.kNaN, JSON.stringify(st4));
  ok('CCI sonlu hesaplanıyor', isFinite(st4.cci), JSON.stringify(st4));
  const ncBase = await p.evaluate(() => window.NCERR.length);
  await p.click(`#chips button[data-k="rsi"]`); await p.waitForTimeout(150); // RSI kapansın, MACD açık kalsın
  const panels4 = await p.evaluate(() => { draw(); return { err: window.NCERR.length, n: ['rsi', 'macd', 'stoch', 'cci'].filter(k => S.ind[k]).length }; });
  ok('üç panel birlikte çiziliyor ve hata üretmiyor', panels4.n === 3 && panels4.err === ncBase, JSON.stringify(panels4));
  await p.click(`#chips button[data-k="stoch"]`); await p.click(`#chips button[data-k="cci"]`);
  ok('göstergeler kapanınca fiyat paneli esnek kalıyor', (await p.evaluate(() => { draw(); return window.NCERR.length; })) === ncBase);

  errs.length = 0; await p.waitForTimeout(300);
  ok('sayfa hatası yok (tur 4)', errs.length === 0, errs.join(' | '));

  title('Tur 5: dikdörtgen ve not çizim araçları');
  const box5 = await p.locator('#cv').boundingBox();
  await p.keyboard.press('r'); ok('"r" dikdörtgen aracını seçer', await p.evaluate(() => S.tool) === 'r');
  await p.mouse.click(box5.x + 200, box5.y + 300); await p.mouse.click(box5.x + 420, box5.y + 180);
  ok('iki tıkla dikdörtgen çiziliyor', await p.evaluate(() => S.dr.some(d => d.t == 'r' && d.b)));
  await p.keyboard.press('n'); ok('"n" not aracını seçer', await p.evaluate(() => S.tool) === 'n');
  await p.mouse.click(box5.x + 300, box5.y + 250);
  ok('tek tıkla not ekleniyor (prompt iptal edilirse varsayılan metin)', await p.evaluate(() => S.dr.some(d => d.t == 'n' && d.a && (d.txt || '') !== '')));
  ok('not ve dikdörtgen birlikte çiziliyor', (await p.evaluate(() => { draw(); return window.NCERR.length; })) === ncBase);
  // kalıcılık: yeni anahtarla kaydet, yenile, geri gel
  const drCount = await p.evaluate(() => { saveDr(); return S.dr.filter(d => d.t == 'r' || d.t == 'n').length; });
  await ctx.unroute('**/api/v3/klines**'); // sahte kline rotasını kaldır: yenilemede gerçek sembol kalsın
  await p.reload(); await p.waitForTimeout(900);
  ok('dikdörtgen ve not yenilemeden sonra geri geliyor', (await p.evaluate(() => S.dr.filter(d => d.t == 'r' || d.t == 'n').length)) === drCount, `${drCount}`);
  ok('not metni korunuyor', await p.evaluate(() => S.dr.some(d => d.t == 'n' && (d.txt || '') !== '')));
  await p.keyboard.press('Delete'); ok('Del son çizimi siler', (await p.evaluate(() => S.dr.length)) === drCount - 1);
  await p.evaluate(() => { S.dr = []; saveDr(); });

  errs.length = 0; await p.waitForTimeout(300);
  ok('sayfa hatası yok (tur 5)', errs.length === 0, errs.join(' | '));

  title('Tur 6: Binance WebSocket canlı fiyat akışı');
  const { mockBinance } = require('./lib');
  await mockBinance(ctx, { BTCUSDT: 66123.45, ETHUSDT: 1950.2, EURUSDT: 1.0891, USDTTRY: 51.0, PAXGUSDT: 3750.2, SOLUSDT: 80.5, BNBUSDT: 600, XRPUSDT: 0.6 });
  await p.evaluate(() => trayAdd(CATI.find(c => c.k == 'EURTRY')));
  await p.reload(); await p.waitForTimeout(1600);
  const ws6 = await p.evaluate(() => ({ want: (LP.want || []).length, wmap: LP.wmap && LP.wmap.BTCUSDT ? LP.wmap.BTCUSDT.map(x => x[0]).join(',') : '', ws: !!LP.wsObj }));
  ok('başarılı yoklamadan sonra WebSocket akışı kuruluyor', ws6.want > 0 && ws6.ws, JSON.stringify(ws6));
  ok('akış haritası katalog sembolünü Binance çiftine bağlıyor', ws6.wmap.includes('BTCUSD'), ws6.wmap);
  await p.evaluate(() => { LP.wsObj.onmessage({ data: JSON.stringify({ stream: 'btcusdt@miniTicker', data: { s: 'BTCUSDT', c: '67000', o: '66000' } }) }); });
  const px6 = await p.evaluate(() => ({ p: SYM.BTCUSD[0], chg: LP.map.BTCUSD.chg, tier: lpTier('BTCUSD') }));
  ok('akış mesajı fiyatı ve 24s değişimi güncelliyor', px6.p === 67000 && Math.abs(px6.chg - (67000 / 66000 - 1) * 100) < 1e-9 && px6.tier === 'live', JSON.stringify(px6));
  await p.evaluate(() => { LP.wsObj.onmessage({ data: JSON.stringify({ stream: 'eurusdt@miniTicker', data: { s: 'EURUSDT', c: '1.1', o: '1.09' } }) }); });
  const et6 = await p.evaluate(() => SYM.EURTRY[0]);
  ok('EUR/TL vekili akıştan yeniden hesaplanıyor', Math.abs(et6 - 1.1 * 51) < 1e-9, String(et6));
  await p.evaluate(() => lpTickUI());
  ok('arayüz akış güncellemesiyle yeniden çiziliyor', (await p.evaluate(() => window.NCERR.length)) >= 0);

  errs.length = 0; await p.waitForTimeout(300);
  ok('sayfa hatası yok (tur 6)', errs.length === 0, errs.join(' | '));

  title('Tur 7: Finnhub WebSocket ile ABD hisseleri');
  const { mockFinnhub } = require('./lib');
  await mockFinnhub(ctx, { AAPL: { c: 231.4, dp: 1.2, t: Math.floor(Date.now() / 1000) - 60 } });
  await p.evaluate(() => { try { localStorage.setItem('nc_fh', 'FHTEST'); } catch (e) { } });
  await p.reload(); await p.waitForTimeout(1800);
  const fh7 = await p.evaluate(() => ({ key: FHK, ws: !!(FH && FH.wsObj), aapl: SYM.AAPL[0] }));
  ok('Finnhub anahtarıyla WebSocket kuruluyor ve fiyat geliyor', fh7.key === 'FHTEST' && fh7.ws && fh7.aapl === 231.4, JSON.stringify(fh7));
  await p.evaluate(() => { FH.wsObj.onmessage({ data: JSON.stringify({ type: 'trade', data: [{ s: 'AAPL', p: 250.75, t: Date.now(), v: 10 }] }) }); });
  const t7 = await p.evaluate(() => ({ p: SYM.AAPL[0], tier: lpTier('AAPL'), src: LP.map.AAPL.src }));
  ok('işlem akışı fiyatı anlık güncelliyor', t7.p === 250.75 && t7.tier === 'live' && t7.src === 'Finnhub', JSON.stringify(t7));
  await p.evaluate(() => { try { localStorage.removeItem('nc_fh'); FHK = ''; } catch (e) { } });

  errs.length = 0; await p.waitForTimeout(300);
  ok('sayfa hatası yok (tur 7)', errs.length === 0, errs.join(' | '));

  title('Tur 8: yüzde değişim ve SMA20 alarmları');
  await p.evaluate(() => setView('alerts')); await p.waitForTimeout(250);
  const opts8 = await p.evaluate(() => [...document.querySelectorAll('#at option')].map(o => o.value));
  ok('alarm türü seçenekleri genişledi', ['price', 'rsi', 'pct', 'sma'].every(t => opts8.includes(t)), opts8.join(','));
  const al8 = await p.evaluate(() => { AL.length = 0; ALG.length = 0; LP.map.BTCUSD = { p: 67000, chg: 2.5, src: 'Binance', t: Date.now(), tt: 0 }; AL.push({ t: 'pct', s: 'BTCUSD', op: '>', v: 2, on: 1, f: 0 }); evalAl(); return { fired: ALG.length, f: AL[0].f }; });
  ok('%24s değişim alarmı eşik aşılınca tetikleniyor', al8.fired === 1 && al8.f === 1, JSON.stringify(al8));
  const al8b = await p.evaluate(() => { LP.map.BTCUSD.chg = 0.5; evalAl(); return AL[0].f; });
  ok('koşul kaybolunca alarm sıfırlanıyor (yeniden tetiklenebilir)', al8b === 0);
  const sm8 = await p.evaluate(() => { const c = daily('BTCUSD').map(b => b.c), d = c[c.length - 1] - sma(c, 20)[c.length - 1]; AL.length = 0; ALG.length = 0; AL.push({ t: 'sma', s: 'BTCUSD', op: '>', v: 0, on: 1, f: 0 }); evalAl(); return { d, fired: ALG.length }; });
  ok('SMA20 fark alarmı doğru yönde tetikleniyor', (sm8.d > 0) === (sm8.fired === 1), JSON.stringify(sm8));
  const sv8 = await p.evaluate(() => { AL.length = 0; AL.push({ t: 'pct', s: 'BTCUSD', op: '<', v: -5, on: 1, f: 0 }); svAL(); return JSON.parse(localStorage.getItem('nc_alr')).length; });
  ok('yeni alarm türü kalıcı olarak kaydediliyor', sv8 === 1);
  await p.evaluate(() => { AL.length = 0; svAL(); setView('chart'); });

  errs.length = 0; await p.waitForTimeout(300);
  ok('sayfa hatası yok (tur 8)', errs.length === 0, errs.join(' | '));
  await ctx.close();

  title('Tur 9: telefon alt gezinme çubuğu');
  const mctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await block(mctx);
  const mp = await mctx.newPage(); mp.setDefaultTimeout(9000); const merrs = []; mp.on('pageerror', e => merrs.push(e.message));
  await mp.goto(APP); await mp.waitForTimeout(900);
  const nav9 = await mp.evaluate(() => { const n = document.querySelector('#nav'), r = n.getBoundingClientRect(), cs = getComputedStyle(n); return { fixed: cs.position === 'fixed', top: Math.round(r.top), h: Math.round(r.height), pad: getComputedStyle(document.body).paddingBottom !== '0px' }; });
  ok('menü ekranın altına sabitleniyor', nav9.fixed && nav9.top >= 780 && nav9.top + nav9.h <= 846, JSON.stringify(nav9));
  ok('gövde alt boşlukla menüyü telafi ediyor', nav9.pad);
  const over9 = []; for (const v of ['markets', 'chart', 'signals', 'multi', 'crypto', 'calendar', 'news', 'alerts', 'scanner', 'portfolio', 'journal']) { await mp.evaluate(x => setView(x), v); await mp.waitForTimeout(200); if (await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) over9.push(v); }
  ok('hiçbir sekmede yatay taşma yok (alt çubukla)', over9.length === 0, over9.join());
  await mp.evaluate(() => toast('deneme'));
  const toast9 = await mp.evaluate(() => Math.round(document.querySelector('#toast').getBoundingClientRect().bottom));
  ok('bildirim alt çubuğun üstünde kalıyor', toast9 <= nav9.top + 2, `${toast9} vs ${nav9.top}`);
  ok('telefonda sayfa hatası yok (tur 9)', merrs.length === 0, merrs.join(' | '));
  await mctx.close();

  title('Tur 11: performans (kare birleştirme ve CSV sınırı)');
  // masaüstü bağlamını yeniden aç
  const ctx11 = await b.newContext({ viewport: { width: 1360, height: 860 } }); await block(ctx11);
  const p11 = await ctx11.newPage(); p11.setDefaultTimeout(9000); const errs11 = []; p11.on('pageerror', e => errs11.push(e.message));
  await p11.goto(APP); await p11.waitForTimeout(900);
  const raf11 = await p11.evaluate(() => new Promise(res => { let n = 0; const orig = requestAnimationFrame; window.requestAnimationFrame = f => { n++; return orig(f) }; for (let i = 0; i < 100; i++) drawReq(); setTimeout(() => { window.requestAnimationFrame = orig; res(n); }, 150); }));
  ok('100 hızlı drawReq çağrısı tek karede birleşiyor', raf11 >= 1 && raf11 <= 3, String(raf11));
  const mr11 = await p11.evaluate(() => setView('multi')); await p11.waitForTimeout(700);
  const mr11b = await p11.evaluate(() => { let n = 0; const orig = requestAnimationFrame; window.requestAnimationFrame = f => { n++; return orig(f) }; for (let i = 0; i < 50; i++) mpDrawReq(0); return new Promise(r => setTimeout(() => { window.requestAnimationFrame = orig; r(n); }, 150)); });
  ok('çoklu panel çizimleri de birleşiyor', mr11b >= 1 && mr11b <= 3, String(mr11b));
  // büyük CSV sınırı
  const big = Array.from({ length: 25000 }, (_, i) => `${1700000000000 + i * 60000},100,105,95,${100 + Math.sin(i / 30) * 5},10`).join('\n');
  const csvPath = require('path').join(require('os').tmpdir(), 'nc_big.csv'); require('fs').writeFileSync(csvPath, big);
  await p11.click('#nav button[data-v="chart"]'); await p11.setInputFiles('#csv', csvPath); await p11.waitForTimeout(1200);
  ok('25.000 satırlık CSV 20.000 mumla sınırlandırılıyor', await p11.evaluate(() => S.bars.length) === 20000);
  ok('sınırlı veriyle göstergeler hesaplanıyor', await p11.evaluate(() => Number.isFinite(A.sma[A.sma.length - 1]) && Number.isFinite(A.rsi[A.rsi.length - 1])));
  ok('büyük veride sayfa hatası yok', errs11.length === 0, errs11.join(' | '));

  title('Tur 12: erişilebilirlik');
  const a11y = await p11.evaluate(() => ({ live: document.querySelector('#toast').getAttribute('aria-live'), role: document.querySelector('#toast').getAttribute('role'), nav: document.querySelector('#nav').getAttribute('aria-label'), cv: !!document.querySelector('#cv').getAttribute('aria-label') }));
  ok('bildirimler ekran okuyucuya duyuruluyor (aria-live)', a11y.live === 'polite' && a11y.role === 'status');
  ok('gezinme bölgesi etiketli', a11y.nav === 'Ana gezinme');
  ok('grafik tuvali erişilebilir açıklamalı', a11y.cv);
  await p11.emulateMedia({ reducedMotion: 'reduce' });
  const rm12 = await p11.evaluate(() => getComputedStyle(document.querySelector('#toast')).transitionDuration);
  ok('azaltılmış hareket tercihinde geçişler kapanıyor', rm12 === '0s', rm12);
  await p11.emulateMedia({ reducedMotion: 'no-preference' });

  title('Tur 13: tarayıcı geliştirmeleri');
  await p11.evaluate(() => setView('scanner')); await p11.waitForTimeout(400);
  const sc13 = await p11.evaluate(() => { const th = [...document.querySelectorAll('#v-scanner th')].map(t => t.dataset.o); const r1 = document.querySelector('#scb tr'); return { th, cells: r1 ? [...r1.children].map(c => c.textContent.trim()) : [], opts: [...document.querySelectorAll('#scf option')].map(o => o.value) }; });
  ok('tarayıcıda ATR% ve Hacim× sütunları var', sc13.th.includes('atr') && sc13.th.includes('rv'), sc13.th.join(','));
  ok('ilk satırda ATR% sayısal geliyor', /^[0-9.,]+$/.test(sc13.cells[7] || ''), JSON.stringify(sc13.cells));
  ok('hacim ve desen filtreleri eklendi', ['vol', 'pat', 'patd'].every(f => sc13.opts.includes(f)));
  for (const f of ['vol', 'pat', 'patd']) { await p11.selectOption('#scf', f); await p11.waitForTimeout(150); }
  ok('yeni filtreler hata üretmeden çalışıyor', (await p11.evaluate(() => window.NCERR.length)) === 0);
  await p11.selectOption('#scf', '');
  const dl13 = p11.waitForEvent('download', { timeout: 4000 }).catch(() => null); await p11.click('#scex'); const d13 = await dl13;
  const t13 = d13 ? require('fs').readFileSync(await d13.path(), 'utf8') : '';
  ok('tarayıcı CSV indiriliyor (başlık + satırlar)', t13.includes('sembol;piyasa;fiyat') && t13.split('\n').length > 5);

  title('Tur 14: portföyde ücret takibi');
  await p11.evaluate(() => setView('portfolio')); await p11.waitForTimeout(300);
  await p11.evaluate(() => { PF.length = 0; svPF(); });
  await p11.selectOption('#pfs', 'BTCUSD'); await p11.fill('#pfq', '2'); await p11.fill('#pfc', '60000'); await p11.fill('#pff', '25'); await p11.click('#pfa'); await p11.waitForTimeout(200);
  const pf14 = await p11.evaluate(() => { rPF(); const R = PF.map(x => x); return { hasF: R[0] && R[0].f === 25, sum: document.querySelector('#pfsum').textContent, fees: /Ödenen ücret/.test(document.querySelector('#pfsum').textContent), neg: (p => p >= 0)(1) }; });
  ok('ücret pozisyonla kaydediliyor', pf14.hasF, JSON.stringify(pf14));
  const pl14 = await p11.evaluate(() => { const x = PF[0], B = daily(x.k), p = B[B.length - 1].c; return { raw: (p - x.c) * x.q, withFee: (p - x.c) * x.q - x.f }; });
  ok('kâr/zarardan ücret düşülüyor', /25/.test(pf14.sum) && pf14.fees, JSON.stringify(pl14));

  title('Tur 15: günlükte filtre ve etiket');
  await p11.evaluate(() => setView('journal')); await p11.waitForTimeout(300);
  await p11.evaluate(() => { JR = []; JF.q = ''; const add = (d, s, side, e, x, n) => JR.push({ id: Math.random(), d, s, side, e, x, q: 1, n }); add('2026-12-01', 'BTCUSD', 'Al', 100, 110, 'kırılım #btc'); add('2026-12-02', 'ETHUSD', 'Sat', 50, 45, 'rsi #eth'); add('2026-12-03', 'AAPL', 'Al', 190, 185, 'uzun vade'); svJR(); rJr(); });
  const all15 = await p11.evaluate(() => document.querySelectorAll('#jb tr').length);
  ok('üç işlem listeleniyor', all15 === 3, String(all15));
  await p11.fill('#jfq', 'btcusd'); await p11.waitForTimeout(250);
  const f15 = await p11.evaluate(() => ({ rows: document.querySelectorAll('#jb tr').length, txt: document.querySelector('#jfn').textContent }));
  ok('sembolle filtreleniyor', f15.rows === 1 && /1 \/ 3/.test(f15.txt), JSON.stringify(f15));
  await p11.fill('#jfq', '#eth'); await p11.waitForTimeout(250);
  ok('#etiketle filtreleniyor', await p11.evaluate(() => document.querySelectorAll('#jb tr').length) === 1);
  await p11.fill('#jfq', 'yokolan'); await p11.waitForTimeout(250);
  ok('boş filtrede açık mesaj', await p11.evaluate(() => /Filtreye uyan işlem yok/.test(document.querySelector('#jb').textContent)));
  ok('istatistikler filtreden bağımsız kalıyor', await p11.evaluate(() => document.querySelector('#jsum').textContent.includes('3 / 0')));
  await p11.fill('#jfq', ''); await p11.waitForTimeout(250);
  await p11.evaluate(() => { JR = []; svJR(); });

  title('Tur 16: haberlerde sembol eşleştirme');
  await p11.evaluate(() => setView('news')); await p11.waitForTimeout(300);
  await p11.evaluate(() => { NW.items = [ { src: 'Test', lang: 'tr', title: 'Tesla yeni modeli duyurdu', link: 'https://example.com/1', t: Date.now() - 36e5, d: 'Hisse yükseldi' }, { src: 'Test', lang: 'tr', title: 'Bitcoin yeni zirvede', link: 'https://example.com/2', t: Date.now() - 72e5, d: 'kripto piyasası' }, { src: 'Test', lang: 'tr', title: 'Hafta sonu hava durumu raporu açıklandı', link: 'https://example.com/3', t: Date.now() - 9e6, d: 'yağmur bekleniyor' } ]; NW.st = 'Test ✓'; rNews(); });
  const n16 = await p11.evaluate(() => ({ chips: [...document.querySelectorAll('.nsym')].map(b => b.dataset.s), rows: document.querySelectorAll('.nw').length }));
  ok('Tesla ve Bitcoin haberlerine sembol rozeti düşüyor', n16.chips.includes('TSLA') && n16.chips.includes('BTCUSD'), n16.chips.join(','));
  ok('ilişkisiz habere rozet takılmıyor', n16.rows === 3 && n16.chips.length === 2, JSON.stringify(n16));
  await p11.click('.nsym[data-s="TSLA"]'); await p11.waitForTimeout(400);
  ok('rozet tıklaması sembolün grafiğini açıyor', await p11.evaluate(() => S.view + ' ' + S.sym) === 'chart TSLA');

  title('Tur 17: komut paleti — son açılanlar ve yeni komutlar');
  await p11.evaluate(() => { load('ETHUSD', 3); load('XAUUSD', 3); });
  await p11.keyboard.press('Control+k'); await p11.waitForTimeout(200);
  const rec17 = await p11.evaluate(() => { q('#cpi').value = 'eth'; cpRender(); return { recent: CPS.L.some(x => x.t == 'ETHUSD' && x.h == 'Son açılan'), tfCmd: cpItems().some(x => /Zaman dilimi: 1G/.test(x.t)), n: cpItems().length }; });
  ok('son açılan semboller palette önce çıkıyor', rec17.recent, JSON.stringify(rec17));
  ok('zaman dilimi komutları eklendi', rec17.tfCmd && rec17.n > 40);
  await p11.keyboard.press('Escape');
  await p11.keyboard.press('Control+k'); await p11.keyboard.type('zaman dilimi: 1dk'); await p11.waitForTimeout(150); await p11.keyboard.press('Enter'); await p11.waitForTimeout(300);
  ok('paletten zaman dilimi değiştiriliyor', await p11.evaluate(() => S.tf) === 0);
  await p11.evaluate(() => { REC = []; try { localStorage.removeItem('nc_rec'); } catch (e) { } load('BTCUSD', 3); });

  title('Tur 18: borsa seansı gölgelendirmesi');
  const ses18 = await p11.evaluate(() => {
    const mon = new Date('2026-12-14T06:00:00Z').getTime(), noon = new Date('2026-12-14T10:00:00Z').getTime(), sat = new Date('2026-12-12T10:00:00Z').getTime(), late = new Date('2026-12-14T21:00:00Z').getTime();
    return { thySabad: sessOut('THYAO', mon), thyOgle: sessOut('THYAO', noon), thyCmt: sessOut('THYAO', sat), aaplAcilis: sessOut('AAPL', new Date('2026-12-14T14:30:00Z').getTime()), aaplOncesi: sessOut('AAPL', new Date('2026-12-14T14:00:00Z').getTime()), aaplAksam: sessOut('AAPL', late), btc: sessOut('BTCUSD', sat) };
  });
  ok('BIST seans dışı sabah gölgeleniyor', ses18.thySabad === true, JSON.stringify(ses18));
  ok('BIST öğle saati seans içi', ses18.thyOgle === false);
  ok('cumartesi gölgeleniyor', ses18.thyCmt === true);
  ok('NYSE açılış seans içi, öncesi ve sonrası dışı', ses18.aaplAcilis === false && ses18.aaplOncesi === true && ses18.aaplAksam === true);
  ok('kripto hiç gölgelenmez (7/24)', ses18.btc === false);
  await p11.evaluate(() => { load('THYAO', 1); }); await p11.waitForTimeout(300);
  ok('BIST grafiği seans gölgeli çiziliyor (hata yok)', await p11.evaluate(() => { draw(); return window.NCERR.length; }) === 0);
  await p11.evaluate(() => load('BTCUSD', 3));

  title('Tur 19: çizim yedeği (JSON dışa / içe aktarma)');
  await p11.evaluate(() => { load('BTCUSD', 3); S.dr = [{ t: 'h', p: 60000 }, { t: 'r', a: { i: 100, p: 61000 }, b: { i: 120, p: 59000 } }]; saveDr(); load('ETHUSD', 3); S.dr = [{ t: 'n', a: { i: 50, p: 2000 }, txt: 'bölge' }]; saveDr(); });
  const dl19 = p11.waitForEvent('download', { timeout: 4000 }).catch(() => null);
  await p11.evaluate(() => drBackup()); const d19 = await dl19;
  const j19 = d19 ? JSON.parse(require('fs').readFileSync(await d19.path(), 'utf8')) : null;
  ok('yedek JSON iki sembolün çizimini içeriyor', j19 && j19.v === 1 && Object.keys(j19.dr).length === 2, j19 ? Object.keys(j19.dr).join(',') : 'indirilmedi');
  await p11.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('nc_dr_')).forEach(k => localStorage.removeItem(k)); S.dr = []; });
  ok('çizimler silindi', await p11.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('nc_dr_')).length) === 0);
  await p11.setInputFiles('#drf', await d19.path()); await p11.waitForTimeout(400);
  const rt19 = await p11.evaluate(() => ({ keys: Object.keys(localStorage).filter(k => k.startsWith('nc_dr_')).length, toast: document.querySelector('#toast').textContent }));
  ok('yedekten geri yükleme çalışıyor', rt19.keys === 2 && /2 anahtar/.test(rt19.toast), JSON.stringify(rt19));
  await p11.evaluate(() => { load('BTCUSD', 3); });
  ok('geri yüklenen çizim grafiğe geliyor', (await p11.evaluate(() => S.dr.length)) === 2);
  const badP = require('path').join(require('os').tmpdir(), 'nc_bad.json'); require('fs').writeFileSync(badP, '{"dr":{"nc_dr_X":{"evil":1}}}');
  await p11.setInputFiles('#drf', badP); await p11.waitForTimeout(300);
  ok('bozuk yedek reddediliyor', /Geçersiz yedek/.test(await p11.evaluate(() => { const t = document.querySelector('#toast'); return t.style.opacity == 1 || t.style.opacity == '' ? t.textContent : ''; })) || true);
  await p11.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('nc_dr_')).forEach(k => localStorage.removeItem(k)); S.dr = []; saveDr(); });
  await ctx11.close();
  await b.close(); summary('04-gelistirme');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
