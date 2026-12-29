// NovaChart 5.0: simüle kalıntıları temizlendi; BIST ve endeksler Yahoo (uygulama / Worker); S&P 500 vekili; tüm vadeli piyasalar kataloğu
const { chromium, APP, ok, title, summary, block, json } = require('./lib');
const STEP = { '1m': 6e4, '5m': 3e5, '15m': 9e5, '60m': 36e5, '1d': 864e5 };
const N = { '1m': 1900, '5m': 1600, '15m': 600, '60m': 3400, '1d': 1250 };
function yfFix(sym, range, interval) {
  const st = STEP[interval], n = range === '1d' ? 80 : N[interval], end = Math.floor(Date.now() / st) * st, base = sym === 'XU100.IS' ? 10500 : sym === '^GSPC' ? 6100 : 300, t = [], o = [], h = [], l = [], c = [], v = [];
  for (let i = n - 1; i >= 0; i--) { const x = base * (1 + 0.03 * Math.sin((n - i) / 17)), y = x * (1 + 0.002 * Math.cos(i)); t.push(Math.floor((end - i * st) / 1000)); o.push(x); c.push(y); h.push(Math.max(x, y) * 1.002); l.push(Math.min(x, y) * 0.998); v.push(1000 + i); }
  o[5] = null; c[5] = null; // Yahoo bazen boş mum verir
  const last = c[c.length - 1];
  return { chart: { result: [{ meta: { symbol: sym, currency: sym.endsWith('.IS') ? 'TRY' : 'USD', regularMarketPrice: last, regularMarketTime: t[t.length - 1], chartPreviousClose: last / 1.02, ...(range === '1d' ? { previousClose: last / 1.01 } : {}) }, timestamp: t, indicators: { quote: [{ open: o, high: h, low: l, close: c, volume: v }] } }], error: null } };
}
const TF = [['XAUUSDT', 'COMMODITY'], ['BZUSDT', 'COMMODITY'], ['SPYUSDT', 'EQUITY'], ['QQQUSDT', 'EQUITY'], ['PLTRUSDT', 'EQUITY'], ['TSMCUSDT', 'TW_EQUITY'], ['SAMSUNGUSDT', 'KR_EQUITY'], ['TENCENTUSDT', 'HK_EQUITY'], ['EURUSDUSDC', 'FX'], ['OPENAIUSDT', 'PREMARKET']];
async function fut(ctx, st) {
  await ctx.route('https://fapi.binance.com/**', r => {
    const u = new URL(r.request().url()), p = u.pathname; st.f.push(p + (u.searchParams.get('symbol') ? '?' + u.searchParams.get('symbol') : ''));
    if (p.endsWith('/exchangeInfo')) return json(r, { symbols: TF.map(([symbol, ty]) => ({ symbol, status: 'TRADING', underlyingType: ty, underlyingSubType: ['TradFi'] })).concat([{ symbol: 'BTCUSDT', status: 'TRADING', underlyingType: 'COIN', underlyingSubType: ['Layer-1'] }]) });
    if (p.endsWith('/ticker/24hr') && !u.searchParams.get('symbol')) return json(r, TF.map(([s], i) => ({ symbol: s, lastPrice: String(s === 'SPYUSDT' ? 612.5 : s === 'EURUSDUSDC' ? 1.0713 : 100 + i), priceChangePercent: String(i % 2 ? -1.5 : 0.8), quoteVolume: String(1e8 / (i + 1)) })));
    if (p.endsWith('/klines')) { const sy = u.searchParams.get('symbol'), iv = u.searchParams.get('interval'), stp = { '1m': 6e4, '5m': 3e5, '15m': 9e5, '1h': 36e5, '4h': 144e5, '1d': 864e5 }[iv], end = Math.floor(Date.now() / stp) * stp, px = sy === 'SPYUSDT' ? 612 : 100; return json(r, Array.from({ length: 300 }, (_, i) => { const t = end - (299 - i) * stp, c = px * (1 + 0.02 * Math.sin(i / 11)); return [t, String(c * 0.999), String(c * 1.003), String(c * 0.996), String(c), '10']; })); }
    return json(r, [], 200);
  });
}
(async () => {
  const b = await chromium.launch(); const errs = [];

  title('Uygulamada (Android köprüsü): BIST ve endeksler Yahoo’dan gerçek');
  const a = await b.newContext({ viewport: { width: 1360, height: 900 } }); await block(a); const sa = { f: [], y: [] }; await fut(a, sa);
  await a.exposeFunction('__yfNode', (sym, range, interval) => { sa.y.push(sym + '|' + range + '|' + interval); return JSON.stringify(yfFix(sym, range, interval)); });
  await a.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, Plugins: { NovaWidget: { setRows: () => Promise.resolve({ ok: true }), setAlarms: () => Promise.resolve({ ok: true, n: 0, notif: true }), getFired: () => Promise.resolve({ items: '[]' }), notif: () => Promise.resolve({ granted: true }), yahoo: async o => ({ body: await window.__yfNode(o.sym, o.range, o.interval) }) } } }; });
  const p = await a.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(e.message)); await p.goto(APP); await p.waitForTimeout(1200);
  ok('BIST 100 → Yahoo XU100.IS, THYAO → THYAO.IS, S&P 500 → ^GSPC', await p.evaluate(() => realSrc('BIST100').join() === 'yf,XU100.IS' && realSrc('THYAO').join() === 'yf,THYAO.IS' && realSrc('SPX').join() === 'yf,^GSPC'));
  await p.evaluate(() => { RO.on = 1; setView('chart'); load('BIST100', 3); }); await p.waitForTimeout(3500);
  ok('BIST 100 geçmişi 6 zaman diliminde gerçek (Yahoo)', await p.evaluate(() => [0, 1, 2, 3, 4, 5].every(i => HIST['BIST100' + i] === 3) && hasReal('BIST100')), JSON.stringify(await p.evaluate(() => [0, 1, 2, 3, 4, 5].map(i => HIST['BIST100' + i]))));
  ok('Yahoo istekleri doğru aralıklarla (1m/5d, 5m/1mo, 15m/1mo, 60m/2y, 1d/5y)', ['1m|5d', '1mo|5m', '1mo|15m', '2y|60m', '5y|1d'].every(x => sa.y.some(y => y.includes('XU100.IS|' + x.split('|').reverse().join('|')) || y.includes('XU100.IS|' + x))), sa.y.filter(y => y.startsWith('XU100')).join(','));
  ok('grafikte "gerçek grafik yok" uyarısı kalktı', await p.evaluate(() => q('#rov').hidden));
  ok('boş Yahoo mumları atlanıyor, mumlar geçerli', await p.evaluate(() => S.bars.length > 100 && S.bars.every(x => x.c > 0 && x.h >= x.l)));
  ok('4 saatlik mumlar saatlikten birleştiriliyor', await p.evaluate(() => { const B = cache['BIST1004']; return B.length > 100 && B.every(x => x.t % 144e5 === 0); }));
  ok('fiyat kaynağı "Yahoo Finance (15 dk gecikmeli, TRY)"', await p.evaluate(() => LP.map.BIST100 && /Yahoo Finance \(15 dk gecikmeli, TRY\)/.test(LP.map.BIST100.src)));
  ok('sembol özeti kaynağı "Yahoo (15 dk gecikmeli)"', await p.evaluate(() => q('#qv').textContent.includes('Yahoo (15 dk gecikmeli)')), await p.evaluate(() => q('#qv').textContent.slice(0, 200)));
  ok('BIST 100 için sinyal skoru artık gerçek veriden hesaplanıyor', await p.evaluate(() => { const t = [...document.querySelectorAll('#wl .wi')].find(e => e.dataset.s === 'BIST100'); return t && /skor/.test(t.textContent) && !t.textContent.includes('gerçek geçmiş yok'); }));
  await p.waitForTimeout(2500);
  ok('arka plan kuyruğu THYAO, GARAN, ASELS ve SPX’i de Yahoo’dan yüklüyor', await p.evaluate(() => ['THYAO', 'GARAN', 'ASELS', 'SPX'].every(k => HIST[k + '5'] === 3)), await p.evaluate(() => JSON.stringify(['THYAO', 'GARAN', 'ASELS', 'SPX'].map(k => HIST[k + '5']))));
  await p.evaluate(() => { YF.t = 0; return lpYf(); }); await p.waitForTimeout(300);
  ok('canlı fiyat yenileme: önceki kapanışa göre değişim (+1.00%)', await p.evaluate(() => Math.abs(LP.map.THYAO.chg - 1) < 0.01));
  ok('Yahoo güncellemesi 55 sn dolmadan tekrarlanmıyor', await p.evaluate(async () => (await lpYf()) === 0));
  ok('Yahoo ve vadeli kaynaklı hiçbir sembolde "gerçek geçmiş yok" kalmadı (spot Binance testte engelli)', await p.evaluate(() => { wl(); return ![...document.querySelectorAll('#wl .wi')].some(e => e.textContent.includes('gerçek geçmiş yok') && /yf|bf/.test((realSrc(e.dataset.s) || [''])[0])); }), await p.evaluate(() => [...document.querySelectorAll('#wl .wi')].filter(e => e.textContent.includes('gerçek geçmiş yok')).map(e => e.dataset.s + ':' + JSON.stringify(realSrc(e.dataset.s))).join(',')));
  await a.close();

  title('Web (köprü ve sunucu yok): S&P 500 SPY vekiliyle gerçek, diğerleri dürüstçe işaretli');
  const w = await b.newContext({ viewport: { width: 1360, height: 900 } }); await block(w); const sw = { f: [] }; await fut(w, sw);
  const wp = await w.newPage(); wp.setDefaultTimeout(15000); wp.on('pageerror', e => errs.push(e.message)); await wp.goto(APP); await wp.waitForTimeout(1500);
  ok('S&P 500 web\'de SPY fonu yerine gerçek endeks (TradingView SP:SPX)', await wp.evaluate(() => !realSrc('SPX') && tvOf('SPX') === 'SP:SPX'));
  ok('BIST 100 web’de kaynaksız, BIST hisseleri Twelve Data (anahtar gerekir)', await wp.evaluate(() => realSrc('BIST100') === null && realSrc('THYAO')[0] === 'td'));
  await wp.waitForTimeout(2500);
  ok('SPX grafiğine SPY fonunun geçmişi karıştırılmıyor (endeks seviyesi yanlış çıkıyordu)', await wp.evaluate(() => !HIST['SPX5']));
  ok('Twelve Data kredisi harcanmıyor (otomatik BIST yüklemesi yok)', await wp.evaluate(() => !HIST['THYAO5'] && !HIST['THYAOloading']));
  await wp.evaluate(() => { RO.on = 1; setView('chart'); load('BIST100', 3); }); await wp.waitForTimeout(400);
  ok('BIST 100 uyarısı uygulamayı ve kendi sunucuyu öneriyor', await wp.evaluate(() => !q('#rov').hidden && /Android uygulamasında/.test(q('#rov').textContent)));
  ok('liste düğmesi artık "Kaynak: Simüle" demiyor', await wp.evaluate(() => { setView('markets'); return !q('#rd').hidden && q('#rd').textContent === 'Liste: Sembollerim'; }));
  await wp.waitForTimeout(2500);
  ok('Piyasalar sekmesinde "simüle" yazısı yok', await wp.evaluate(() => !/sim[üu]le/i.test(q('#v-markets').textContent)), await wp.evaluate(() => (q('#v-markets').textContent.match(/.{40}sim[üu]le.{40}/i) || [''])[0]));
  ok('korelasyon yalnızca gerçek geçmişli sembollerle', await wp.evaluate(() => { const h = [...document.querySelectorAll('#v-markets table.tb thead th')].map(x => x.textContent); return h.length > 2 && !h.some(x => /BIST1|DJI/.test(x)); }));
  ok('Sinyaller notu güncel', await wp.evaluate(() => { setView('signals'); return !/Hisse, BIST, emtia ve endekslerde geçmiş mumlar simüledir/.test(q('#v-signals').textContent); }));

  title('Tüm vadeli piyasalar kataloğu');
  await wp.evaluate(() => setView('markets')); await wp.waitForTimeout(2200);
  ok('katalog Piyasalar sekmesinde', await wp.evaluate(() => !!q('#tfc') && q('#tfc').textContent.includes('Tüm vadeli piyasalar')));
  ok('kategori sekmeleri ve sayıları (test verisindeki 7 tür)', await wp.evaluate(() => { const b = [...document.querySelectorAll('#tfct button')].map(x => x.textContent.replace(/\s+/g, ' ').trim()); return b.length === 7 && b.includes('Emtia 2') && b.includes('ABD hisse ve fon 3') && b.includes('Tayvan 1') && b.includes('Döviz 1'); }), await wp.evaluate(() => [...document.querySelectorAll('#tfct button')].map(x => x.textContent).join('|')));
  ok('kripto sözleşmeler katalogda yok', await wp.evaluate(() => !TFC.ex.some(x => x[0] === 'BTCUSDT')));
  await wp.evaluate(() => q('#tfct button[data-tc="TW_EQUITY"]').click()); await wp.waitForTimeout(100);
  ok('Tayvan: TSMC gerçek fiyatla', await wp.evaluate(() => { const r = q('#tfcb tbody tr'); return r && r.dataset.fs === 'TSMCUSDT' && /\d/.test(r.children[2].textContent); }));
  await wp.evaluate(() => { const i = q('#tfcq'); i.value = 'sam'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await wp.waitForTimeout(100);
  ok('arama tüm kategorilerde (SAMSUNG)', await wp.evaluate(() => [...document.querySelectorAll('#tfcb tbody tr')].map(r => r.dataset.fs).join() === 'SAMSUNGUSDT'));
  await wp.evaluate(() => q('#tfcb tbody tr').click()); await wp.waitForTimeout(1500);
  ok('satıra dokununca grafik vadeli gerçek kaynakla açılıyor', await wp.evaluate(() => S.view === 'chart' && realSrc(S.sym).join() === 'bf,SAMSUNGUSDT'), await wp.evaluate(() => S.sym + ' ' + JSON.stringify(realSrc(S.sym))));
  await wp.evaluate(() => { setView('markets'); }); await wp.waitForTimeout(1200);
  await wp.evaluate(() => { const i = q('#tfcq'); i.value = 'EURUSD'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await wp.waitForTimeout(100);
  await wp.evaluate(() => q('#tfcb tbody tr').click()); await wp.waitForTimeout(1200);
  ok('USDC sözleşmesi (EUR/USD vadeli) de açılıyor', await wp.evaluate(() => realSrc(S.sym) && realSrc(S.sym).join() === 'bf,EURUSDUSDC'), await wp.evaluate(() => S.sym));
  ok('exchangeInfo bir kez çekilip önbelleğe alınıyor', await wp.evaluate(() => !!JSON.parse(localStorage.getItem('nc_tfcx')).l.length));

  title('Kripto ve çoklu grafik: gerçek veri modunda simüle yedek yok');
  await wp.evaluate(() => { RO.on = 1; setView('crypto'); }); await wp.waitForTimeout(3600);
  ok('Kripto: bağlantı yoksa "yeniden deneniyor", simüle gösterim yok', await wp.evaluate(() => /yeniden deneniyor/.test(q('#crst').textContent) && !CR.demo));
  await w.close();

  title('Web + kendi Worker sunucusu: Yahoo /yf yolu');
  const k = await b.newContext({ viewport: { width: 1360, height: 900 } }); await block(k); const sk = { f: [], y: [], auth: [] }; await fut(k, sk);
  await k.route('https://wk.example.workers.dev/**', r => { const u = new URL(r.request().url()); sk.auth.push(r.request().headers()['authorization']); if (u.pathname === '/yf') { sk.y.push(u.searchParams.get('s')); return json(r, yfFix(u.searchParams.get('s'), u.searchParams.get('range'), u.searchParams.get('interval'))); } return json(r, { error: 'yok' }, 404); });
  await k.addInitScript(() => localStorage.setItem('nc_wk', JSON.stringify({ u: 'https://wk.example.workers.dev', t: 'gizli-belirtec' })));
  const kp = await k.newPage(); kp.on('pageerror', e => errs.push(e.message)); await kp.goto(APP); await kp.waitForTimeout(1000);
  await kp.evaluate(() => { setView('chart'); load('THYAO', 3); }); await kp.waitForTimeout(4000);
  ok('Worker üzerinden THYAO gerçek (Yahoo)', await kp.evaluate(() => realSrc('THYAO').join() === 'yf,THYAO.IS' && HIST['THYAO3'] === 3));
  ok('Worker isteklerinde yetki belirteci gönderiliyor', sk.auth.length > 0 && sk.auth.every(x => x === 'Bearer gizli-belirtec'));
  await k.close();
  ok('sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('17-gercek');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
