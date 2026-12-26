// NovaChart Worker: Twelve Data vekili + önbellek + sayfa kapalıyken fiyat alarmları (Telegram)
// Gerekli ayarlar (README/rehber): KV bağlaması "NC"; gizli değerler APP_TOKEN, TD_KEY, TG_TOKEN, TG_CHAT.
// Hiçbir anahtar kodda tutulmaz.

const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', ...h } });
const TTL = { '1min': 60, '5min': 120, '15min': 300, '1h': 600, '4h': 1800, '1day': 3600 };
const ALLOW = new Set(['symbol', 'interval', 'outputsize', 'mic_code']);
const DAILY_CAP = 780; // Twelve Data ücretsiz plan günlük sınırının altında güvenlik payı
const RATE_CAP = 120;  // dakikada en fazla bu kadar veri isteği (kötüye kullanım / döngü koruması)

// Dakikalık hız sınırı: aynı dakikada çok istek gönderen istemciyi 429 ile durdurur
async function rateLimited(env) {
  const key = 'rl:' + new Date().toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
  const cur = +((await env.NC.get(key)) || 0);
  if (cur >= RATE_CAP) return true;
  await env.NC.put(key, String(cur + 1), { expirationTtl: 120 });
  return false;
}

// Gövde okuma: boyut sınırı ve JSON hatası kontrolüyle
async function readJson(req, max = 100000) {
  const raw = await req.text();
  if (raw.length > max) throw Object.assign(new Error('veri çok büyük'), { status: 413 });
  try { return JSON.parse(raw); } catch (e) { throw Object.assign(new Error('geçersiz JSON'), { status: 400 }); }
}

export default {
  async fetch(req, env, ctx) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Headers': 'Authorization,Content-Type',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Vary': 'Origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!env.APP_TOKEN || req.headers.get('Authorization') !== 'Bearer ' + env.APP_TOKEN) return J({ error: 'yetkisiz' }, 401, cors);
    const u = new URL(req.url);
    try {
      if (u.pathname === '/health') {
        const a = JSON.parse((await env.NC.get('alerts')) || '[]');
        const day = 'td:' + new Date().toISOString().slice(0, 10);
        const used = +((await env.NC.get(day)) || 0);
        return J({ ok: true, alerts: a.length, td_used: used, td_cap: DAILY_CAP, rate_cap: RATE_CAP, time: new Date().toISOString() }, 200, cors);
      }
      const isData = u.pathname === '/td' || u.pathname === '/px' || u.pathname === '/fh' || u.pathname === '/yf';
      if (isData && (await rateLimited(env))) return J({ error: 'hız sınırı aşıldı, bir dakika sonra yeniden deneyin' }, 429, cors);
      if (u.pathname === '/td' && req.method === 'GET') return await tdProxy(u, env, ctx, cors);
      if (u.pathname === '/px' && req.method === 'GET') return await pxProxy(u, env, ctx, cors);
      if (u.pathname === '/fh' && req.method === 'GET') return await fhProxy(u, env, ctx, cors);
      if (u.pathname === '/yf' && req.method === 'GET') return await yfProxy(u, ctx, cors); // BIST ve endeksler (Yahoo Finance, 15 dk gecikmeli)
      if (u.pathname === '/cal' && req.method === 'GET') { // ekonomik takvim (kaynak tarayıcıya CORS izni vermiyor)
        let t = await env.NC.get('cal');
        if (!t) { const r = await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json', { headers: { 'User-Agent': 'NovaChart' } }); if (!r.ok) return J({ error: 'takvim alınamadı' }, 502, cors); t = await r.text(); await env.NC.put('cal', t, { expirationTtl: 1800 }); }
        return new Response(t, { status: 200, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
      }
      if (u.pathname === '/alerts' && req.method === 'POST') {
        const b = await readJson(req);
        const old = JSON.parse((await env.NC.get('alerts')) || '[]');
        const rules = clean(b.rules, old);
        await env.NC.put('alerts', JSON.stringify(rules));
        return J({ saved: rules.length }, 200, cors);
      }
      if (u.pathname === '/alerts' && req.method === 'GET') return J(JSON.parse((await env.NC.get('alerts')) || '[]'), 200, cors);
      if (u.pathname === '/push-key' && req.method === 'GET') return J({ key: env.VAPID_PUBLIC || '' }, 200, cors);
      if (u.pathname === '/push-sub' && req.method === 'POST') {
        const b = await readJson(req);
        const s = b && b.subscription;
        if (!s || typeof s.endpoint !== 'string' || !/^https?:\/\//.test(s.endpoint) || !s.keys || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string' || s.keys.p256dh.length > 200 || s.keys.auth.length > 100) return J({ error: 'geçersiz abonelik' }, 400, cors);
        const subs = JSON.parse((await env.NC.get('pushsubs')) || '[]');
        if (!subs.some(x => x.endpoint === s.endpoint)) subs.push({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } });
        await env.NC.put('pushsubs', JSON.stringify(subs.slice(-10)));
        return J({ saved: subs.length }, 200, cors);
      }
      if (u.pathname === '/push-sub' && req.method === 'DELETE') {
        const b = await readJson(req);
        const subs = JSON.parse((await env.NC.get('pushsubs')) || '[]').filter(x => !((b && typeof b.endpoint === 'string') && b.endpoint === x.endpoint));
        await env.NC.put('pushsubs', JSON.stringify(subs));
        return J({ saved: subs.length }, 200, cors);
      }
      if (u.pathname === '/sync') {
        // Tek kullanıcılı eşitleme: portföy, alarm kuralları, çizimler. API anahtarları eşitlenmez.
        const cur = JSON.parse((await env.NC.get('sync')) || '{"rev":0,"data":null}');
        if (req.method === 'GET') return J(cur, 200, cors);
        if (req.method === 'PUT') {
          const raw = await req.text();
          if (raw.length > 400000) return J({ error: 'veri çok büyük' }, 413, cors);
          const b = JSON.parse(raw);
          if (!b || typeof b.data !== 'object' || b.data === null) return J({ error: 'geçersiz veri' }, 400, cors);
          if (+b.rev !== cur.rev) return J({ error: 'çakışma', rev: cur.rev }, 409, cors);
          const nxt = { rev: cur.rev + 1, updated: new Date().toISOString(), data: b.data };
          await env.NC.put('sync', JSON.stringify(nxt));
          return J({ rev: nxt.rev, updated: nxt.updated }, 200, cors);
        }
      }
      return J({ error: 'bulunamadı' }, 404, cors);
    } catch (e) {
      return J({ error: String((e && e.message) || e) }, (e && e.status) || 500, cors);
    }
  },
  async scheduled(ev, env, ctx) {
    ctx.waitUntil(checkAlerts(env, new Date(ev.scheduledTime || Date.now())));
  },
};

function clean(rules, old) {
  if (!Array.isArray(rules)) return [];
  const kind = r => (r.t === 'rsi' ? 'rsi' : 'price');
  const prev = {};
  old.forEach(r => { prev[`${r.t || 'price'}|${r.src}|${r.s}|${r.op}|${r.v}`] = r.f; });
  return rules.slice(0, 50).filter(r =>
    r && typeof r.s === 'string' && /^[A-Za-z0-9\/._-]{1,20}$/.test(r.s) && !r.s.includes('..') &&
    (r.src === 'bn' || r.src === 'td' || r.src === 'us') && (r.op === '>' || r.op === '<') && Number.isFinite(+r.v) &&
    (kind(r) === 'price' || (r.src === 'bn' && +r.v >= 1 && +r.v <= 99))
  ).map(r => ({ t: kind(r), s: r.s, src: r.src, op: r.op, v: +r.v, on: !!r.on, f: prev[`${kind(r)}|${r.src}|${r.s}|${r.op}|${+r.v}`] ? 1 : 0 }));
}

async function bumpDaily(env, n) {
  const key = 'td:' + new Date().toISOString().slice(0, 10);
  const cur = +((await env.NC.get(key)) || 0);
  if (cur + n > DAILY_CAP) return false;
  await env.NC.put(key, String(cur + n), { expirationTtl: 172800 });
  return true;
}

async function tdProxy(u, env, ctx, cors) {
  if (!env.TD_KEY) return J({ status: 'error', message: 'Sunucuda TD_KEY tanımlı değil' }, 500, cors);
  const p = new URLSearchParams();
  for (const [k, v] of u.searchParams) if (ALLOW.has(k)) p.set(k, v.slice(0, 40));
  const cacheKey = new Request('https://cache.novachart.local/td?' + p.toString());
  const hit = await caches.default.match(cacheKey);
  if (hit) return new Response(hit.body, { status: 200, headers: { 'Content-Type': 'application/json', 'X-Cache': 'HIT', ...cors } });
  if (!(await bumpDaily(env, 1))) return J({ status: 'error', message: 'Sunucu günlük istek sınırına ulaştı' }, 429, cors);
  p.set('apikey', env.TD_KEY);
  const r = await fetch('https://api.twelvedata.com/time_series?' + p.toString());
  const t = await r.text();
  if (r.ok && !t.includes('"status":"error"')) {
    const store = new Response(t, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + (TTL[p.get('interval')] || 300) } });
    ctx.waitUntil(caches.default.put(cacheKey, store));
  }
  return new Response(t, { status: 200, headers: { 'Content-Type': 'application/json', 'X-Cache': 'MISS', ...cors } });
}

// ABD hisse ve ETF anlık fiyatı (Finnhub /quote). En fazla 25 sembol, 15 saniye önbellek.
// Finnhub ücretsiz planı dakikada 60 istek verir; önbellek bunu korur. Anahtar istemciye hiç gitmez.
async function fhProxy(u, env, ctx, cors) {
  if (!env.FH_KEY) return J({ error: 'Sunucuda FH_KEY tanımlı değil' }, 500, cors);
  const list = (u.searchParams.get('symbols') || '').split(',').map(x => x.trim()).filter(x => /^[A-Za-z0-9.\-]{1,10}$/.test(x)).slice(0, 25);
  if (!list.length) return J({ error: 'Geçerli sembol yok' }, 400, cors);
  const cacheKey = new Request('https://cache.novachart.local/fh?' + list.join(','));
  const hit = await caches.default.match(cacheKey);
  if (hit) return new Response(hit.body, { status: 200, headers: { 'Content-Type': 'application/json', 'X-Cache': 'HIT', ...cors } });
  const out = {};
  await Promise.all(list.map(async s => {
    try {
      const r = await fetch('https://finnhub.io/api/v1/quote?symbol=' + encodeURIComponent(s) + '&token=' + env.FH_KEY);
      const j = await r.json();
      out[s] = r.ok && j && typeof j.c === 'number' ? { c: j.c, dp: j.dp, t: j.t } : { error: (j && j.error) || 'yanıt yok' };
    } catch (e) { out[s] = { error: 'ulaşılamadı' }; }
  }));
  const body = JSON.stringify(out);
  if (Object.values(out).some(v => v && v.c > 0)) ctx.waitUntil(caches.default.put(cacheKey, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=15' } })));
  return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json', 'X-Cache': 'MISS', ...cors } });
}

// Güncel fiyat (Twelve Data /price, toplu). En fazla 8 sembol, 5 dakika önbellek, sembol başına 1 kredi.
async function pxProxy(u, env, ctx, cors) {
  if (!env.TD_KEY) return J({ status: 'error', message: 'Sunucuda TD_KEY tanımlı değil' }, 500, cors);
  const list = (u.searchParams.get('symbols') || '').split(',').map(x => x.trim()).filter(x => /^[A-Za-z0-9._\/:-]{1,24}$/.test(x) && !x.includes('..')).slice(0, 8);
  if (!list.length) return J({ status: 'error', message: 'Geçerli sembol yok' }, 400, cors);
  const cacheKey = new Request('https://cache.novachart.local/px?' + list.join(','));
  const hit = await caches.default.match(cacheKey);
  if (hit) return new Response(hit.body, { status: 200, headers: { 'Content-Type': 'application/json', 'X-Cache': 'HIT', ...cors } });
  if (!(await bumpDaily(env, list.length))) return J({ status: 'error', message: 'Sunucu günlük istek sınırına ulaştı' }, 429, cors);
  const r = await fetch('https://api.twelvedata.com/price?symbol=' + encodeURIComponent(list.join(',')) + '&apikey=' + env.TD_KEY);
  const t = await r.text();
  if (r.ok && !t.includes('"status":"error"')) {
    ctx.waitUntil(caches.default.put(cacheKey, new Response(t, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } })));
  }
  return new Response(t, { status: 200, headers: { 'Content-Type': 'application/json', 'X-Cache': 'MISS', ...cors } });
}

// Wilder RSI(14); uygulamadaki rsi() ile aynı hesap.
function rsi14(c) {
  const p = 14;
  let g = 0, l = 0, out = NaN;
  for (let i = 1; i < c.length; i++) {
    const d = c[i] - c[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0);
    if (i <= p) { g += u / p; l += w / p; } else { g = (g * (p - 1) + u) / p; l = (l * (p - 1) + w) / p; }
    if (i >= p) out = l ? 100 - 100 / (1 + g / l) : 100;
  }
  return out;
}

const BN = 'https://data-api.binance.vision';

async function checkAlerts(env, now) {
  const raw = await env.NC.get('alerts');
  if (!raw) return;
  const rules = JSON.parse(raw);
  if (!rules.length) return;
  const min = now.getUTCMinutes();
  const doTd = min % 15 === 0;   // Twelve Data kredisini korumak için 15 dakikada bir
  const doRsi = min % 5 === 0;   // günlük RSI yavaş değişir, 5 dakikada bir yeterli
  const act = rules.filter(r => r.on);
  const uniq = a => [...new Set(a)];
  const priceBn = uniq(act.filter(r => r.t !== 'rsi' && r.src === 'bn').map(r => r.s));
  const rsiBn = doRsi ? uniq(act.filter(r => r.t === 'rsi' && r.src === 'bn').map(r => r.s)) : [];
  const us = uniq(act.filter(r => r.t !== 'rsi' && r.src === 'us').map(r => r.s));
  const td = env.TD_KEY && doTd ? uniq(act.filter(r => r.t !== 'rsi' && r.src === 'td').map(r => r.s).concat(env.FH_KEY ? [] : us)) : [];
  const px = {};
  await Promise.all([
    ...priceBn.map(async s => {
      try { const j = await (await fetch(BN + '/api/v3/ticker/price?symbol=' + encodeURIComponent(s))).json(); if (j.price) px['p:bn:' + s] = +j.price; } catch (e) { /* sonraki dakikada yeniden denenir */ }
    }),
    ...rsiBn.map(async s => {
      try { const k = await (await fetch(BN + '/api/v3/klines?symbol=' + encodeURIComponent(s) + '&interval=1d&limit=120')).json(); if (Array.isArray(k) && k.length > 20) px['r:bn:' + s] = rsi14(k.map(x => +x[4])); } catch (e) { /* atla */ }
    }),
    ...(env.FH_KEY ? us.map(async s => {
      try { const j = await (await fetch('https://finnhub.io/api/v1/quote?symbol=' + encodeURIComponent(s) + '&token=' + env.FH_KEY)).json(); if (j && j.c > 0) px['p:us:' + s] = +j.c; } catch (e) { /* atla */ }
    }) : []),
  ]);
  for (const s of td) {
    if (!(await bumpDaily(env, 1))) break;
    try { const j = await (await fetch('https://api.twelvedata.com/price?symbol=' + encodeURIComponent(s) + '&apikey=' + env.TD_KEY)).json(); if (j.price) px['p:td:' + s] = +j.price; } catch (e) { /* atla */ }
  }
  let changed = false;
  const msgs = [];
  for (const r of rules) {
    if (!r.on) continue;
    const v = r.t === 'rsi' ? px['r:bn:' + r.s] : (r.src === 'us' ? (px['p:us:' + r.s] ?? px['p:td:' + r.s]) : px['p:' + r.src + ':' + r.s]);
    if (v == null || !Number.isFinite(v)) continue;
    const hit = r.op === '>' ? v > r.v : v < r.v;
    if (hit && !r.f) { r.f = 1; changed = true; msgs.push(r.t === 'rsi' ? `${r.s} RSI(14, günlük) ${r.op} ${r.v} (şu an ${v.toFixed(1)})` : `${r.s} ${r.op} ${r.v} (şu an ${v})`); }
    else if (!hit && r.f) { r.f = 0; changed = true; }
  }
  if (changed) await env.NC.put('alerts', JSON.stringify(rules));
  if (msgs.length) await notify(env, 'NovaChart alarmı: ' + msgs.join('\n'));
}

// ---- Web Push (VAPID ES256 + RFC 8291 aes128gcm) — tarayıcıya sayfa kapalıyken bildirim ----
const WP = {
  b64e: buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  b64d: s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s); return Uint8Array.from(b, c => c.charCodeAt(0)); },
};
const wcat = (...arrs) => { const n = arrs.reduce((a, x) => a + x.length, 0), out = new Uint8Array(n); let i = 0; arrs.forEach(a => { for (const b of a) out[i++] = b; }); return out; };
function wpPkcs8(priv, pub) { // 32B skalar + 65B nokta → PKCS#8 DER
  const p = new Uint8Array(138); let i = 0;
  for (const b of [0x30, 0x81, 0x87, 0x02, 0x01, 0x00, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x04, 0x6d, 0x30, 0x6b, 0x02, 0x01, 0x01, 0x04, 0x20]) p[i++] = b;
  for (const b of priv) p[i++] = b;
  for (const b of [0xa1, 0x44, 0x03, 0x42, 0x00]) p[i++] = b;
  for (const b of pub) p[i++] = b;
  return p;
}
async function wpVapidAuth(env, endpoint) {
  const priv = WP.b64d(env.VAPID_PRIVATE), pub = WP.b64d(env.VAPID_PUBLIC);
  const key = await crypto.subtle.importKey('pkcs8', wpPkcs8(priv, pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const te = new TextEncoder();
  const h = WP.b64e(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const pl = WP.b64e(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:novachart@users.noreply.github.com' })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(h + '.' + pl)));
  const der = new Uint8Array(72); let j = 0; der[j++] = 0x30;
  const putInt = bytes => { const s = Array.from(bytes); while (s.length > 1 && s[0] === 0) s.shift(); const pad = s[0] & 0x80 ? 1 : 0; der[j++] = 0x02; der[j++] = s.length + pad; if (pad) der[j++] = 0; for (const b of s) der[j++] = b; };
  putInt(sig.slice(0, 32)); putInt(sig.slice(32, 64)); der[1] = j - 2;
  return 'vapid t=' + h + '.' + pl + '.' + WP.b64e(der.slice(0, j)) + ', k=' + env.VAPID_PUBLIC;
}
async function wpEncrypt(sub, text) {
  const te = new TextEncoder();
  const uaPub = WP.b64d(sub.keys.p256dh), auth = WP.b64d(sub.keys.auth);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const ephPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const peer = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ikm = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: peer }, eph.privateKey, 256));
  const hkdf = async (saltB, ikmB, info, len) => { const k = await crypto.subtle.importKey('raw', ikmB, 'HKDF', false, ['deriveBits']); return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: saltB, info }, k, len * 8)); };
  const cek = await hkdf(new Uint8Array(16), await hkdf(salt, ikm, wcat(te.encode('WebPush: info'), [0], uaPub, auth), 32), wcat(te.encode('Content-Encoding: aes128gcm'), [1]), 16);
  const nonce = await hkdf(new Uint8Array(16), await hkdf(salt, ikm, wcat(te.encode('WebPush: nonce'), [0]), 32), wcat(te.encode('Content-Encoding: nonce'), [1]), 12);
  const header = wcat(salt, [0, 0, 0x10, 0x00, ephPub.length], ephPub); // salt + rs(4096) + idlen + sunucu anahtarı
  const cekKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: header }, cekKey, wcat(te.encode(text), [2])));
  return wcat(header, ct);
}
async function wpSend(env, sub, payload) {
  const Authorization = await wpVapidAuth(env, sub.endpoint);
  const body = await wpEncrypt(sub, JSON.stringify(payload));
  const r = await fetch(sub.endpoint, { method: 'POST', headers: { TTL: '86400', Urgency: 'normal', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization }, body });
  return r.status;
}
async function pushAll(env, text) {
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE) return;
  let subs = [];
  try { subs = JSON.parse((await env.NC.get('pushsubs')) || '[]'); } catch (e) { }
  if (!subs.length) return;
  const keep = [];
  for (const s of subs) {
    try { const st = await wpSend(env, s, { title: 'NovaChart alarmı', body: text, tag: 'novachart-alarm' }); if (st !== 404 && st !== 410) keep.push(s); }
    catch (e) { keep.push(s); }
  }
  try { await env.NC.put('pushsubs', JSON.stringify(keep)); } catch (e) { }
}
// Alarm bildirimi: push (tarayıcı), Telegram ve/veya ntfy (telefona anlık bildirim, hesap gerekmez).
async function notify(env, text) {
  await Promise.allSettled([pushAll(env, text), telegram(env, text), ntfy(env, text)]);
}

// ntfy: https://ntfy.sh/<konu>. Konu adını bilen herkes mesajları okuyabilir; uzun ve rastgele bir ad seçin.
async function ntfy(env, text) {
  if (!env.NTFY_TOPIC || !/^[A-Za-z0-9_-]{8,64}$/.test(env.NTFY_TOPIC)) return;
  const base = /^https:\/\/[A-Za-z0-9.-]+(:\d+)?$/.test(env.NTFY_SERVER || '') ? env.NTFY_SERVER : 'https://ntfy.sh';
  await fetch(base + '/' + env.NTFY_TOPIC, { method: 'POST', headers: { Title: 'NovaChart', Tags: 'chart_with_upwards_trend', Priority: '4' }, body: text });
}

async function telegram(env, text) {
  if (!env.TG_TOKEN || !env.TG_CHAT) return;
  await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TG_CHAT, text }),
  });
}

// Yahoo Finance grafik verisi: tarayıcı CORS nedeniyle doğrudan alamaz. Yalnızca grafik uç noktası,
// doğrulanmış sembol/aralık; aralığa göre 30 sn – 30 dk önbellek. Anahtar gerekmez.
const YF_RANGES = new Set(['1d', '5d', '1mo', '3mo', '6mo', '1y', '2y', '5y', '10y', 'max']);
const YF_INTERVALS = new Set(['1m', '2m', '5m', '15m', '30m', '60m', '1h', '1d', '1wk', '1mo']);
const YF_TTL = { '1m': 30, '2m': 60, '5m': 120, '15m': 300, '30m': 300, '60m': 600, '1h': 600, '1d': 1800, '1wk': 1800, '1mo': 1800 };
async function yfProxy(u, ctx, cors) {
  const s = (u.searchParams.get('s') || '').toUpperCase(), range = u.searchParams.get('range') || '1d', interval = u.searchParams.get('interval') || '5m';
  if (!/^\^?[A-Z0-9][A-Z0-9.=-]{0,19}$/.test(s) || !YF_RANGES.has(range) || !YF_INTERVALS.has(interval)) return J({ error: 'geçersiz istek' }, 400, cors);
  const q = '/v8/finance/chart/' + encodeURIComponent(s) + '?range=' + range + '&interval=' + interval + '&includePrePost=false';
  const cacheKey = new Request('https://cache.novachart.local/yf' + q);
  const hit = await caches.default.match(cacheKey);
  if (hit) return new Response(hit.body, { status: 200, headers: { 'Content-Type': 'application/json', 'X-Cache': 'HIT', ...cors } });
  let t = '', ok = false;
  for (const h of ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com']) {
    try { const r = await fetch(h + q, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'Accept': 'application/json' } }); t = await r.text(); if (r.ok) { ok = true; break; } } catch (e) { t = JSON.stringify({ error: 'Yahoo bağlantısı yok' }); }
  }
  if (!ok) return new Response(t || JSON.stringify({ error: 'Yahoo verisi alınamadı' }), { status: 502, headers: { 'Content-Type': 'application/json', ...cors } });
  ctx.waitUntil(caches.default.put(cacheKey, new Response(t, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + (YF_TTL[interval] || 300) } })));
  return new Response(t, { status: 200, headers: { 'Content-Type': 'application/json', 'X-Cache': 'MISS', ...cors } });
}
