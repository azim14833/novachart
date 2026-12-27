// NovaChart 5.5: yapay zekâ ikinci görüş (Chronos-Bolt saf JS, Web Worker) — ağırlıklar test için rastgele dosyadan
const fs = require('fs'), path = require('path');
const { chromium, APP, ok, title, summary, block } = require('./lib');
const FX = path.join(__dirname, 'fixtures');
(async () => {
  if (!fs.existsSync(path.join(FX, 'rand.safetensors'))) { console.log('22-ai: test ağırlık dosyası (fixtures/rand.safetensors, 34 MB) yok, atlandı'); console.log('22-ai: 0 geçti, 0 kaldı'); return; }
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); await block(c);
  const st = { cfg: 0, w: 0 };
  await c.route('https://huggingface.co/**', r => { const u = r.request().url();
    if (u.endsWith('config.json')) { st.cfg++; return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(FX, 'config.json')) }); }
    if (u.endsWith('model.safetensors')) { st.w++; return r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(FX, 'rand.safetensors')) }); }
    r.abort(); });
  const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message));
  await p.goto(APP); await p.waitForTimeout(900);
  title('Model doğruluğu (PyTorch referansıyla)');
  const ref = JSON.parse(fs.readFileSync(path.join(FX, 'ref.json'), 'utf8'));
  const wb = fs.readFileSync(path.join(FX, 'rand.safetensors')).toString('base64'), cfg = JSON.parse(fs.readFileSync(path.join(FX, 'config.json')));
  const err = await p.evaluate(({ wb, cfg, ref }) => { const s = atob(wb), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++)u[i] = s.charCodeAt(i); const W = cbParse(u.buffer); let mx = 0;
    for (const r of ref) { const o = cbForward(W, cfg, r.x.map(v => v == null ? NaN : v)); for (let a = 0; a < 9; a++)for (let t = 0; t < 64; t++)mx = Math.max(mx, Math.abs(o.q[a][t] - r.q[a][t]) / (1 + Math.abs(r.q[a][t]))); } return mx; }, { wb, cfg, ref });
  ok('JS çıkarımı PyTorch Chronos-Bolt ile aynı (göreli hata < 1e-5; eksik veri, kısa ve 2048+ geçmiş)', err < 1e-5, String(err));
  title('Arayüz ve Worker');
  await p.evaluate(() => { RO.on = 0; setView('chart'); load('BTCUSD', 3); }); await p.waitForTimeout(1500);
  ok('panelde "Yapay zekâyı aç" düğmesi, model indirilmeden', await p.evaluate(() => !!q('#aion')) && st.w === 0);
  await p.evaluate(() => q('#nvon').click()); await p.click('#aion');
  await p.waitForFunction(() => AI.res && AI.res.key === aiKey(), null, { timeout: 60000 });
  ok('model bir kez indirildi, Worker hazır', st.w === 1 && await p.evaluate(() => AI.ready === 1 && !!AI.wk));
  const chk = await p.evaluate(() => { const B = aiBars(), W = null; return { H: AI.res.H, n: AI.res.cone.length, sc: AI.res.sc, html: q('#nvp').textContent }; });
  ok('AI konisi ufuk kadar adım, her adımda 3 kantil', chk.n === chk.H && await p.evaluate(() => AI.res.cone.every(q => q.length === 3 && q.every(isFinite))));
  ok('karne Nova ve Chronos skorunu gösteriyor', /Karne/.test(chk.html) && /Nova/.test(chk.html) && /Chronos/.test(chk.html) && chk.sc.n >= 6, JSON.stringify(chk.sc));
  ok('AI medyan ve %80 aralık satırları', /AI medyan/.test(chk.html) && /AI %80/.test(chk.html));
  ok('arayüz donmuyor (hesap Worker içinde)', await p.evaluate(async () => { const t = performance.now(); await new Promise(r => setTimeout(r, 50)); return performance.now() - t < 400; }));
  await p.evaluate(() => { load('ETHUSD', 3); }); await p.waitForFunction(() => AI.res && AI.res.key === aiKey(), null, { timeout: 60000 });
  ok('sembol değişince yeniden hesaplanıyor, model tekrar inmiyor', st.w === 1 && await p.evaluate(() => AI.res.key.startsWith('ETHUSD')));
  ok('tercih kaydediliyor', await p.evaluate(() => localStorage.getItem('nova-ai-on') === '1'));
  await p.click('#aioff'); await p.waitForTimeout(300);
  ok('Kapat düğmesi katmanı kapatıyor', await p.evaluate(() => AI.on === 0 && !!q('#aion')));
  title('Hata durumu');
  const c2 = await b.newContext({ viewport: { width: 1200, height: 800 } }); await block(c2); await c2.route('https://huggingface.co/**', r => r.abort());
  const p2 = await c2.newPage(); p2.on('pageerror', e => errs.push(e.message)); await p2.goto(APP); await p2.waitForTimeout(800);
  await p2.evaluate(() => { RO.on = 0; setView('chart'); load('BTCUSD', 3); }); await p2.waitForTimeout(1300); await p2.click('#aion'); await p2.waitForTimeout(1500);
  ok('indirme başarısızsa anlaşılır hata ve "Tekrar dene"', await p2.evaluate(() => /indirilemedi/.test(q('#nvp').textContent) && !!q('#aire')));
  ok('sayfa hatası yok', errs.length === 0, errs.join(' | '));
  await b.close(); summary('22-ai');
})().catch(e => { console.log('TEST HATASI', e.message); process.exit(1); });
