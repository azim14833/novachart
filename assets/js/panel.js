/* LİNA — yönetim paneli
   Değişiklikler GitHub'a tek bir commit olarak yazılır (Git Data API).
   Erişim anahtarı (token) bu cihazda panel şifresiyle AES-GCM ile şifrelenip saklanır. */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const LS_KEY = "lina-panel-v2";
  // Panel şifresinin özeti (şifrenin kendisi kodda yazmaz)
  const PIN_HASH = "dc9a1750954c4d4d57323eaa1183478430afd2c120dbb59e3e3c2ffe0b1ba5d9";
  const PIN_LEN = 6;
  const API = "https://api.github.com";
  const DATA_PATH = "assets/data/content.json";
  const DATA_JS = "assets/data/content.js";
  const MEDIA_DIR = "assets/media/";
  const CATS = { kapi: "Kapı", dolap: "Dolap", tesisat: "Tesisat" };
  const RATIOS = ["1 / 1", "4 / 3", "3 / 4", "4 / 5", "5 / 4", "3 / 2", "2 / 3", "16 / 9", "9 / 16"];
  const IMG_MAX = 2000, THUMB_MAX = 900, IMG_Q = 0.84;
  const VIDEO_WARN = 30 * 1024 * 1024, VIDEO_MAX = 70 * 1024 * 1024;

  const S = {
    cfg: null,        // { owner, repo, branch }
    token: "",
    pass: "",
    offline: false,
    data: null,
    original: "",     // yüklenen içeriğin JSON metni
    originalRefs: new Set(),
    remoteSha: "",    // content.json blob sha (çakışma kontrolü)
    pending: new Map(), // yüklenecek: yol -> { blob }
    previews: new Map(), // oturumdaki yerel önizlemeler: yol -> blob URL
    wfilter: "all",
  };

  /* ================= yardımcılar ================= */
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(k));
    return n;
  }
  const svgIcon = d => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.innerHTML = `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`; return s; };
  const IC = { up: "M12 19V5M6 11l6-6 6 6", down: "M12 5v14M6 13l6 6 6-6", del: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" };
  const str = v => (typeof v === "string" ? v.trim() : "");
  const arr = v => (Array.isArray(v) ? v : []);
  const get = (o, p) => p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
  function set(o, p, v) { const ks = p.split("."); const last = ks.pop(); let c = o; for (const k of ks) { if (typeof c[k] !== "object" || c[k] === null) c[k] = {}; c = c[k]; } c[last] = v; }
  const uid = () => "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const fmtMB = b => (b < 1048576 ? Math.max(1, Math.round(b / 1024)) + " KB" : (b / 1048576).toFixed(1).replace(".", ",") + " MB");
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function toast(msg, kind) {
    const t = el("div", { class: "toast" + (kind ? " is-" + kind : ""), text: msg });
    $("#toasts").append(t);
    setTimeout(() => t.remove(), kind === "bad" ? 7000 : 3800);
  }
  function showMsg(node, text, ok) { node.textContent = text; node.classList.toggle("is-ok", !!ok); node.hidden = !text; }
  function screen(id) { ["#scrSetup", "#scrLogin", "#scrApp"].forEach(s => ($(s).hidden = s !== id)); window.scrollTo(0, 0); }

  /* ================= şifreleme ================= */
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = buf => { let s = ""; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function deriveKey(pass, salt) {
    const base = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function seal(token, pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(pass, salt);
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(token));
    return { salt: b64(salt), iv: b64(iv), ct: b64(ct) };
  }
  async function unseal(box, pass) {
    const key = await deriveKey(pass, unb64(box.salt));
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, key, unb64(box.ct));
    return dec.decode(pt);
  }
  const store = { read() { try { return JSON.parse(localStorage.getItem(LS_KEY) || "null"); } catch (e) { return null; } }, write(v) { localStorage.setItem(LS_KEY, JSON.stringify(v)); }, clear() { localStorage.removeItem(LS_KEY); } };

  /* ================= GitHub ================= */
  async function gh(path, opts = {}) {
    const r = await fetch(API + path, {
      method: opts.method || "GET",
      headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + S.token, "X-GitHub-Api-Version": "2022-11-28", ...(opts.body ? { "Content-Type": "application/json" } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: "no-store",
    });
    if (r.status === 204) return null;
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) { const e = new Error(ghError(r.status, j)); e.status = r.status; throw e; }
    return j;
  }
  function ghError(status, j) {
    const m = (j && j.message) || "";
    if (status === 401) return "Anahtar (token) geçersiz ya da süresi dolmuş.";
    if (status === 403 && /rate limit/i.test(m)) return "GitHub istek sınırı doldu, birkaç dakika sonra deneyin.";
    if (status === 403) return "Bu anahtarın depoya yazma izni yok (Contents: Read and write gerekli).";
    if (status === 404) return "Depo ya da dal bulunamadı. Kullanıcı adı, depo adı ve anahtarın bu depoya erişimini kontrol edin.";
    if (status === 409) return "Depo boş görünüyor. Önce site dosyalarını depoya yükleyin.";
    if (status === 413 || /too large/i.test(m)) return "Dosya GitHub için çok büyük.";
    if (status === 422) return "GitHub isteği reddetti: " + m;
    return `GitHub hatası (${status}) ${m}`;
  }
  const repoPath = () => `/repos/${encodeURIComponent(S.cfg.owner)}/${encodeURIComponent(S.cfg.repo)}`;
  const enc64Utf8 = s => b64(enc.encode(s));
  const blobToB64 = blob => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1] || ""); fr.onerror = () => rej(fr.error); fr.readAsDataURL(blob); });

  async function testRepo() {
    const r = await gh(repoPath());
    if (r.permissions && r.permissions.push === false) throw new Error("Bu anahtarla depoya yazılamıyor (Contents: Read and write verin).");
    await gh(`${repoPath()}/branches/${encodeURIComponent(S.cfg.branch)}`);
    return r;
  }

  async function loadRemote() {
    try {
      const j = await gh(`${repoPath()}/contents/${DATA_PATH}?ref=${encodeURIComponent(S.cfg.branch)}`);
      S.remoteSha = j.sha;
      let text;
      if (j.content) text = dec.decode(unb64(j.content.replace(/\n/g, "")));
      else { const b = await gh(`${repoPath()}/git/blobs/${j.sha}`); text = dec.decode(unb64(b.content.replace(/\n/g, ""))); }
      return JSON.parse(text);
    } catch (e) {
      if (e.status === 404) { toast("Depoda content.json yok; sitedeki içerikle başlanıyor."); S.remoteSha = ""; return loadLocal(); }
      throw e;
    }
  }
  async function loadLocal() {
    try { const r = await fetch(DATA_PATH + "?v=" + Date.now(), { cache: "no-store" }); if (r.ok) return await r.json(); } catch (e) {}
    return {};
  }

  /* ================= içerik modeli ================= */
  function normalize(d) {
    d = d && typeof d === "object" ? d : {};
    d.version = 2;
    d.brand = Object.assign({ name: "LİNA", tag: "Yapı · Atölye" }, d.brand);
    d.contact = Object.assign({}, d.contact);
    d.site = Object.assign({}, d.site);
    d.site.promise = Object.assign({ line: "", sub: "" }, d.site.promise);
    d.site.region = Object.assign({ title: "", intro: "", neighborhoods: [], near: [], wide: [], nearNote: "", wideNote: "" }, d.site.region);
    ["neighborhoods", "near", "wide"].forEach(k => (d.site.region[k] = arr(d.site.region[k]).map(str).filter(Boolean)));
    ["heroLines", "assure", "services", "steps"].forEach(k => (d.site[k] = arr(d.site[k])));
    d.site.services = d.site.services.map(s => ({ title: str(s && s.title), desc: str(s && s.desc), items: arr(s && s.items).map(str).filter(Boolean) }));
    d.site.steps = d.site.steps.map(s => ({ title: str(s && s.title), text: str(s && s.text) }));
    d.testimonials = arr(d.testimonials).map(q => ({ name: str(q && q.name), job: str(q && q.job), text: str(q && q.text) }));
    d.faq = arr(d.faq).map(f => ({ q: str(f && f.q), a: str(f && f.a) }));
    d.works = arr(d.works).filter(w => w && typeof w === "object").map(w => ({
      id: str(w.id) || uid(), category: CATS[w.category] ? w.category : "kapi", media: w.media === "video" ? "video" : "photo",
      src: str(w.src), thumb: str(w.thumb), poster: str(w.poster), before: str(w.before), ratio: RATIOS.includes(str(w.ratio)) ? str(w.ratio) : "4 / 3",
      title: str(w.title), place: str(w.place), detail: str(w.detail), alt: str(w.alt), featured: !!w.featured, sample: !!w.sample, date: str(w.date),
    }));
    return d;
  }
  function refsOf(d) {
    const s = new Set();
    const add = p => { p = str(p); if (p.startsWith(MEDIA_DIR)) s.add(p); };
    arr(d.works).forEach(w => [w.src, w.thumb, w.poster, w.before].forEach(add));
    add(d.site && d.site.heroImage);
    return s;
  }
  function setData(d, fromRemote) {
    S.data = normalize(d);
    S.original = JSON.stringify(S.data);
    if (fromRemote) S.originalRefs = refsOf(S.data);
    S.pending.clear();
    renderAll();
  }
  function dirty() { return S.data && (JSON.stringify(S.data) !== S.original); }
  function updateState() {
    const pill = $("#state"), btn = $("#publishBtn");
    if (S.offline) { pill.textContent = dirty() ? "Değişti · indirin" : "Çevrimdışı"; pill.className = "pill is-off"; btn.textContent = "İndir"; btn.disabled = !dirty(); return; }
    const d = dirty();
    pill.textContent = d ? "Yayınlanmadı" : "Yayında";
    pill.className = "pill" + (d ? " is-dirty" : "");
    btn.disabled = !d;
  }
  const changed = () => updateState();

  // Önizleme adresi: bekleyen dosya ise blob, değilse site yolu
  const mediaUrl = p => { p = str(p); if (!p) return ""; const pv = S.previews.get(p); if (pv) return pv; if (/^https?:\/\//.test(p)) return p; return p.split("/").map(encodeURIComponent).join("/"); };

  /* ================= medya işleme ================= */
  function newPath(kind, ext) {
    const d = new Date(), pad = n => String(n).padStart(2, "0");
    return `${MEDIA_DIR}${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${kind}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  }
  function addPending(path, blob) { S.pending.set(path, { blob }); S.previews.set(path, URL.createObjectURL(blob)); return path; }
  function nearestRatio(w, h) {
    if (!w || !h) return "4 / 3";
    const r = w / h; let best = "4 / 3", bd = 9;
    RATIOS.forEach(x => { const [a, b] = x.split(" / ").map(Number); const d = Math.abs(Math.log(r / (a / b))); if (d < bd) { bd = d; best = x; } });
    return best;
  }
  async function decodeImage(file) {
    if ("createImageBitmap" in window) {
      try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { /* aşağıdaki yönteme düş */ }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.decoding = "async"; img.src = url;
      await img.decode();
      return img;
    } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  function drawTo(src, max, q) {
    const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight;
    const k = Math.min(1, max / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, w, h);
    return new Promise((res, rej) => c.toBlob(b => (b ? res({ blob: b, w, h }) : rej(new Error("Görsel dönüştürülemedi"))), "image/jpeg", q));
  }
  async function processPhoto(file) {
    if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(file.name)) throw new Error("Bu bir fotoğraf dosyası değil.");
    let src;
    try { src = await decodeImage(file); }
    catch (e) { throw new Error(/hei[cf]/i.test(file.type + file.name) ? "Bu tarayıcı iPhone HEIC fotoğrafını açamıyor. iPhone'da Ayarlar → Kamera → Biçimler → “En Uyumlu” seçin ya da fotoğrafı JPG olarak paylaşın." : "Fotoğraf açılamadı."); }
    const big = await drawTo(src, IMG_MAX, IMG_Q);
    const small = await drawTo(src, THUMB_MAX, 0.8);
    if (src.close) src.close();
    return { big, small, ratio: nearestRatio(big.w, big.h) };
  }
  function videoInfo(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
      let done = false;
      const fail = msg => { if (done) return; done = true; URL.revokeObjectURL(url); rej(new Error(msg)); };
      const timer = setTimeout(() => fail("Video okunamadı (zaman aşımı). MP4 (H.264) biçimi önerilir."), 20000);
      v.onerror = () => { clearTimeout(timer); fail("Bu tarayıcı videoyu açamadı. MP4 (H.264) biçimi önerilir."); };
      v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 3); };
      v.onseeked = async () => {
        if (done) return;
        clearTimeout(timer);
        try {
          const poster = await drawTo(v, 1280, 0.8);
          done = true; URL.revokeObjectURL(url);
          res({ poster, ratio: nearestRatio(v.videoWidth, v.videoHeight), duration: v.duration });
        } catch (e) { fail("Video kapağı üretilemedi."); }
      };
    });
  }

  /* ================= çizim ================= */
  function renderAll() {
    $("#scrApp").classList.toggle("is-offline", S.offline);
    $("#offlineBanner").hidden = !S.offline;
    bindFields();
    renderWorks();
    renderLists();
    renderCover();
    renderSettings();
    checkPhone();
    updateState();
  }

  // data-k / data-lines alanları
  function bindFields() {
    $$("[data-k]").forEach(n => { const v = get(S.data, n.dataset.k); n.value = typeof v === "string" ? v : ""; });
    $$("[data-lines]").forEach(n => { n.value = arr(get(S.data, n.dataset.lines)).join("\n"); });
  }
  document.addEventListener("input", e => {
    const n = e.target;
    if (!S.data) return;
    if (n.dataset && n.dataset.k) { set(S.data, n.dataset.k, n.value); changed(); if (n.dataset.k.startsWith("contact.")) checkPhone(); }
    else if (n.dataset && n.dataset.lines) { set(S.data, n.dataset.lines, n.value.split("\n").map(s => s.trim()).filter(Boolean)); changed(); }
  });
  // yazarken kırpılmayan boşlukları kaydederken temizle
  document.addEventListener("change", e => { const n = e.target; if (n.dataset && n.dataset.k) { n.value = n.value.trim(); set(S.data, n.dataset.k, n.value); changed(); } });

  function checkPhone() {
    const p = str(S.data.contact.phone).replace(/[^\d+]/g, ""), w = str(S.data.contact.whatsapp).replace(/[^\d+]/g, "");
    const bad = x => x && !/^\+?\d{10,15}$/.test(x);
    const msgs = [];
    if (bad(p)) msgs.push("Telefon numarası eksik/hatalı görünüyor.");
    if (bad(w)) msgs.push("WhatsApp numarası eksik/hatalı görünüyor.");
    if (/0{6,}/.test(p + w)) msgs.push("Örnek numara (000…) duruyor — kendi numaranızı yazın.");
    $("#phoneCheck").textContent = msgs.join(" ");
  }

  /* ---- işler ---- */
  function renderWorks() {
    const W = S.data.works;
    $("#cntWorks").textContent = W.length;
    $("#sampleBanner").hidden = !W.some(w => w.sample);
    const counts = { all: W.length }; W.forEach(w => (counts[w.category] = (counts[w.category] || 0) + 1));
    const f = $("#wfilter"); f.textContent = "";
    [["all", "Tümü"], ...Object.entries(CATS)].forEach(([k, l]) => f.append(el("button", { type: "button", "aria-pressed": String(S.wfilter === k), onclick: () => { S.wfilter = k; renderWorks(); } }, `${l} (${counts[k] || 0})`)));
    const ul = $("#wlist"); ul.textContent = "";
    const list = W.map((w, i) => [w, i]).filter(([w]) => S.wfilter === "all" || w.category === S.wfilter);
    list.forEach(([w, i]) => {
      const thumb = mediaUrl(w.thumb) || mediaUrl(w.media === "video" ? w.poster : w.src) || mediaUrl(w.poster);
      const isNew = [w.src, w.poster, w.before].some(p => S.pending.has(p));
      ul.append(el("li", { class: "wi" + (isNew ? " is-new" : "") },
        el("button", { class: "wi__thumb", type: "button", onclick: () => openWork(i), "aria-label": "Düzenle" },
          thumb ? el("img", { src: thumb, alt: "", loading: "lazy" }) : null,
          el("span", { class: "wi__tags" },
            el("span", { class: "tag", text: CATS[w.category] }),
            w.media === "video" ? el("span", { class: "tag tag--k", text: w.src ? "Video" : "Video yok" }) : null,
            w.before ? el("span", { class: "tag tag--y", text: "Önce/Sonra" }) : null,
            w.featured ? el("span", { class: "tag tag--y", text: "★ Öne çıkan" }) : null,
            w.sample ? el("span", { class: "tag tag--y", text: "Örnek" }) : null,
            isNew ? el("span", { class: "tag tag--k", text: "Yeni" }) : null)),
        el("div", { class: "wi__body" },
          el("p", { class: "wi__title" + (w.title ? "" : " is-missing"), text: w.title || "Başlık ekleyin" }),
          el("p", { class: "wi__meta", text: [w.place, w.date].filter(Boolean).join(" · ") || "—" })),
        el("div", { class: "wi__act" },
          el("button", { type: "button", disabled: i === 0, "aria-label": "Öne al", onclick: () => moveWork(i, -1) }, "↑ Öne"),
          el("button", { type: "button", onclick: () => openWork(i) }, "Düzenle"),
          el("button", { type: "button", disabled: i === W.length - 1, "aria-label": "Geri al", onclick: () => moveWork(i, 1) }, "Geri ↓"))));
    });
    $("#wEmpty").hidden = W.length > 0;
  }
  function moveWork(i, d) {
    const W = S.data.works, j = i + d; if (j < 0 || j >= W.length) return;
    [W[i], W[j]] = [W[j], W[i]]; renderWorks(); changed();
  }
  $("#dropSamples").addEventListener("click", () => {
    const n = S.data.works.filter(w => w.sample).length;
    if (!confirm(`${n} örnek iş kaldırılsın mı?`)) return;
    S.data.works = S.data.works.filter(w => !w.sample); renderWorks(); renderCover(); changed();
    toast("Örnekler kaldırıldı. Yayınla ile siteye gönderin.");
  });

  /* ---- iş düzenleyici ---- */
  const wd = $("#wd"), wf = $("#wf");
  let editIdx = -1, draft = null, busy = false;

  function openWork(i) {
    editIdx = i;
    draft = i >= 0 ? JSON.parse(JSON.stringify(S.data.works[i])) : { id: uid(), category: S.wfilter !== "all" ? S.wfilter : "kapi", media: "photo", src: "", thumb: "", poster: "", before: "", ratio: "4 / 3", title: "", place: "", detail: "", alt: "", featured: false, sample: false, date: "" };
    $("#wdTitle").textContent = i >= 0 ? "İşi düzenle" : "Yeni iş";
    wf.media.value = draft.media; wf.category.value = draft.category;
    wf.title.value = draft.title; wf.place.value = draft.place; wf.detail.value = draft.detail; wf.alt.value = draft.alt; wf.date.value = draft.date; wf.ratio.value = draft.ratio; wf.featured.checked = draft.featured;
    $("#wdDelete").hidden = i < 0;
    showMsg($("#mMsg"), "");
    wf.title.classList.remove("is-bad");
    paintDraft();
    if (typeof wd.showModal === "function") wd.showModal(); else wd.setAttribute("open", "");
  }
  function closeWork() { if (busy) return; if (wd.open && typeof wd.close === "function") wd.close(); else wd.removeAttribute("open"); draft = null; }
  function paintDraft() {
    const isVid = draft.media === "video";
    const prev = $("#mPrev"); prev.textContent = "";
    if (isVid && draft.src) prev.append(el("video", { src: mediaUrl(draft.src), poster: mediaUrl(draft.poster) || null, controls: true, playsinline: true, preload: "metadata" }));
    else if (isVid && draft.poster) prev.append(el("img", { src: mediaUrl(draft.poster), alt: "" }));
    else if (!isVid && draft.src) prev.append(el("img", { src: mediaUrl(draft.src), alt: "" }));
    $("#mLbl").textContent = draft.src ? (isVid ? "Videoyu değiştir" : "Fotoğrafı değiştir") : (isVid ? "Video seç" : "Fotoğraf seç");
    $("#mInput").accept = isVid ? "video/mp4,video/webm,video/quicktime,video/*" : "image/*";
    $("#mHint").textContent = isVid ? `MP4 önerilir. En fazla ${fmtMB(VIDEO_MAX)}; 30 MB üstü yavaş açılır.` : "JPG, PNG, WebP. Otomatik küçültülür.";
    $("#beforeBox").hidden = isVid;
    $("#posterBox").hidden = !isVid;
    const bp = $("#bPrev"); bp.textContent = ""; if (draft.before) bp.append(el("img", { src: mediaUrl(draft.before), alt: "" }));
    $("#bClear").hidden = !draft.before;
    const pp = $("#pPrev"); pp.textContent = ""; if (draft.poster) pp.append(el("img", { src: mediaUrl(draft.poster), alt: "" }));
    wf.ratio.value = draft.ratio;
  }
  function setBusy(on, text) {
    busy = on;
    $("#wdSave").disabled = on; $("#wdCancel").disabled = on;
    if (on) showMsg($("#mMsg"), text || "İşleniyor…", true); else if ($("#mMsg").classList.contains("is-ok")) showMsg($("#mMsg"), "");
  }

  $$('input[name="media"]', wf).forEach(r => r.addEventListener("change", () => {
    if (draft.src && !confirm("Tür değişirse seçili dosya kaldırılır. Devam edilsin mi?")) { wf.media.value = draft.media; return; }
    draft.media = wf.media.value; draft.src = ""; draft.thumb = ""; draft.poster = ""; if (draft.media === "video") draft.before = "";
    paintDraft();
  }));

  async function handleMain(file) {
    if (!file || S.offline) return;
    showMsg($("#mMsg"), "");
    try {
      if (draft.media === "photo") {
        setBusy(true, "Fotoğraf hazırlanıyor…");
        const r = await processPhoto(file);
        draft.src = addPending(newPath("foto", "jpg"), r.big.blob);
        draft.thumb = addPending(newPath("foto-k", "jpg"), r.small.blob);
        draft.ratio = r.ratio;
        setBusy(false);
        showMsg($("#mMsg"), `Hazır: ${r.big.w}×${r.big.h}, ${fmtMB(r.big.blob.size)}`, true);
      } else {
        if (file.size > VIDEO_MAX) throw new Error(`Video çok büyük (${fmtMB(file.size)}). En fazla ${fmtMB(VIDEO_MAX)}. Telefonda daha kısa ya da 1080p çekin veya sıkıştırın.`);
        setBusy(true, "Video okunuyor, kapak üretiliyor…");
        const info = await videoInfo(file);
        const ext = (file.name.match(/\.(mp4|webm|mov|m4v)$/i) || [, "mp4"])[1].toLowerCase().replace("m4v", "mp4");
        draft.src = addPending(newPath("video", ext), file);
        draft.poster = addPending(newPath("kapak", "jpg"), info.poster.blob);
        draft.thumb = "";
        draft.ratio = info.ratio;
        setBusy(false);
        const warn = [file.size > VIDEO_WARN ? "Dosya büyük; sitede geç açılabilir." : "", ext === "mov" ? "MOV bazı Android tarayıcılarda oynamayabilir; MP4 daha güvenli." : ""].filter(Boolean).join(" ");
        showMsg($("#mMsg"), `Hazır: ${Math.round(info.duration || 0)} sn, ${fmtMB(file.size)}. ${warn}`, !warn);
      }
      if (!wf.title.value) wf.title.focus();
      paintDraft();
    } catch (e) { setBusy(false); showMsg($("#mMsg"), e.message || "Dosya işlenemedi."); }
  }
  $("#mInput").addEventListener("change", e => { handleMain(e.target.files[0]); e.target.value = ""; });
  const drop = $("#drop");
  ["dragenter", "dragover"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("is-over"); }));
  ["dragleave", "drop"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove("is-over"); }));
  drop.addEventListener("drop", e => { const f = e.dataTransfer.files[0]; if (!f) return; const isVid = f.type.startsWith("video/"); if ((draft.media === "video") !== isVid) { draft.media = isVid ? "video" : "photo"; wf.media.value = draft.media; draft.src = draft.thumb = draft.poster = ""; } handleMain(f); });

  $("#bInput").addEventListener("change", async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try { setBusy(true, "Önce fotoğrafı hazırlanıyor…"); const r = await processPhoto(f); draft.before = addPending(newPath("once", "jpg"), r.big.blob); setBusy(false); paintDraft(); }
    catch (err) { setBusy(false); showMsg($("#mMsg"), err.message); }
  });
  $("#bClear").addEventListener("click", () => { draft.before = ""; paintDraft(); });
  $("#pInput").addEventListener("change", async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try { setBusy(true, "Kapak hazırlanıyor…"); const r = await processPhoto(f); draft.poster = addPending(newPath("kapak", "jpg"), r.small.blob); setBusy(false); paintDraft(); }
    catch (err) { setBusy(false); showMsg($("#mMsg"), err.message); }
  });

  wf.addEventListener("submit", e => {
    e.preventDefault();
    if (busy) return;
    draft.category = wf.category.value; draft.title = str(wf.title.value); draft.place = str(wf.place.value); draft.detail = str(wf.detail.value);
    draft.alt = str(wf.alt.value) || draft.title; draft.date = wf.date.value; draft.ratio = RATIOS.includes(wf.ratio.value) ? wf.ratio.value : draft.ratio; draft.featured = wf.featured.checked;
    if (!draft.title) { wf.title.classList.add("is-bad"); wf.title.focus(); showMsg($("#mMsg"), "Başlık yazın."); return; }
    if (draft.media === "photo" && !draft.src) { showMsg($("#mMsg"), "Bir fotoğraf seçin."); return; }
    if (draft.media === "video" && !draft.src && !draft.poster) { showMsg($("#mMsg"), "Bir video seçin."); return; }
    // Kendi görselini yükleyen örnek iş artık örnek değildir
    if (draft.sample && [draft.src, draft.poster].some(p => S.pending.has(p))) draft.sample = false;
    if (draft.featured) S.data.works.forEach(w => (w.featured = false));
    if (editIdx >= 0) S.data.works[editIdx] = draft; else S.data.works.unshift(draft);
    closeWork(); renderWorks(); renderCover(); changed();
    toast(editIdx >= 0 ? "İş güncellendi. Siteye göndermek için Yayınla." : "İş eklendi. Siteye göndermek için Yayınla.", "ok");
  });
  $("#wdDelete").addEventListener("click", () => {
    if (editIdx < 0 || !confirm("Bu iş silinsin mi? Yayınladığınızda fotoğraf/video da depodan kaldırılır.")) return;
    S.data.works.splice(editIdx, 1); closeWork(); renderWorks(); renderCover(); changed();
  });
  $("#wdCancel").addEventListener("click", closeWork);
  $("#wdClose").addEventListener("click", closeWork);
  wd.addEventListener("cancel", e => { e.preventDefault(); closeWork(); });
  wf.title.addEventListener("input", () => wf.title.classList.remove("is-bad"));
  $("#addWork").addEventListener("click", () => openWork(-1));

  $("#bulkInput").addEventListener("change", async e => {
    const files = Array.from(e.target.files || []); e.target.value = "";
    if (!files.length || S.offline) return;
    let ok = 0;
    for (const [k, f] of files.entries()) {
      toast(`Fotoğraf ${k + 1}/${files.length} hazırlanıyor…`);
      try {
        const r = await processPhoto(f);
        S.data.works.unshift({ id: uid(), category: S.wfilter !== "all" ? S.wfilter : "kapi", media: "photo", src: addPending(newPath("foto", "jpg"), r.big.blob), thumb: addPending(newPath("foto-k", "jpg"), r.small.blob), poster: "", before: "", ratio: r.ratio, title: "", place: "", detail: "", alt: "", featured: false, sample: false, date: "" });
        ok++;
      } catch (err) { toast(`${f.name}: ${err.message}`, "bad"); }
    }
    renderWorks(); changed();
    if (ok) toast(`${ok} fotoğraf eklendi. Her birine başlık ve kategori verin.`, "ok");
  });

  /* ---- kapak ---- */
  function renderCover() {
    const h = S.data.site.heroImage;
    const feat = S.data.works.find(w => w.featured && w.media === "photo" && w.src);
    $("#coverPrev").src = mediaUrl(h) || (feat ? mediaUrl(feat.thumb || feat.src) : "assets/img/hero-kapi.svg");
    $("#coverClear").hidden = !h;
  }
  $("#coverInput").addEventListener("change", async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try { toast("Kapak hazırlanıyor…"); const r = await processPhoto(f); S.data.site.heroImage = addPending(newPath("kapak-ana", "jpg"), r.big.blob); renderCover(); changed(); }
    catch (err) { toast(err.message, "bad"); }
  });
  $("#coverClear").addEventListener("click", () => { S.data.site.heroImage = ""; renderCover(); changed(); });

  /* ---- liste düzenleyiciler ---- */
  const LISTS = {
    services: { box: "#lstServices", get: () => S.data.site.services, make: () => ({ title: "", desc: "", items: [] }), name: "Hizmet",
      fields: [["title", "Başlık", "input", 30], ["desc", "Açıklama", "textarea", 300], ["items", "Maddeler (her satıra bir)", "lines", 400]] },
    steps: { box: "#lstSteps", get: () => S.data.site.steps, make: () => ({ title: "", text: "" }), name: "Adım",
      fields: [["title", "Başlık", "input", 30], ["text", "Açıklama", "textarea", 260]] },
    testimonials: { box: "#lstQuotes", get: () => S.data.testimonials, make: () => ({ name: "", job: "", text: "" }), name: "Yorum",
      fields: [["name", "Müşteri adı (ör. Elif K.)", "input", 40], ["job", "Yapılan iş · semt", "input", 60], ["text", "Yorum", "textarea", 400]] },
    faq: { box: "#lstFaq", get: () => S.data.faq, make: () => ({ q: "", a: "" }), name: "Soru",
      fields: [["q", "Soru", "input", 120], ["a", "Cevap", "textarea", 500]] },
  };
  function renderLists() { Object.keys(LISTS).forEach(renderList); }
  function renderList(key) {
    const L = LISTS[key], items = L.get(), box = $(L.box); box.textContent = "";
    if (!items.length) box.append(el("p", { class: "empty", text: `Henüz ${L.name.toLocaleLowerCase("tr")} yok.` }));
    items.forEach((it, i) => {
      const head = el("div", { class: "li__head" },
        el("span", { class: "li__no", text: `${L.name} ${i + 1}` }),
        el("button", { class: "iconbtn", type: "button", title: "Yukarı", "aria-label": "Yukarı", disabled: i === 0, onclick: () => { [items[i - 1], items[i]] = [items[i], items[i - 1]]; renderList(key); changed(); } }, svgIcon(IC.up)),
        el("button", { class: "iconbtn", type: "button", title: "Aşağı", "aria-label": "Aşağı", disabled: i === items.length - 1, onclick: () => { [items[i + 1], items[i]] = [items[i], items[i + 1]]; renderList(key); changed(); } }, svgIcon(IC.down)),
        el("button", { class: "iconbtn del", type: "button", title: "Sil", "aria-label": "Sil", onclick: () => { if (confirm(`${L.name} silinsin mi?`)) { items.splice(i, 1); renderList(key); changed(); } } }, svgIcon(IC.del)));
      const body = L.fields.map(([k, label, type, max]) => {
        let input;
        if (type === "input") input = el("input", { maxlength: max }), input.value = it[k] || "", input.addEventListener("input", () => { it[k] = input.value; changed(); });
        else if (type === "textarea") input = el("textarea", { rows: 3, maxlength: max }), input.value = it[k] || "", input.addEventListener("input", () => { it[k] = input.value; changed(); });
        else input = el("textarea", { rows: 3, maxlength: max }), input.value = arr(it[k]).join("\n"), input.addEventListener("input", () => { it[k] = input.value.split("\n").map(s => s.trim()).filter(Boolean); changed(); });
        return el("label", { class: "f" }, el("span", { text: label }), input);
      });
      box.append(el("div", { class: "li" }, head, body));
    });
  }
  $$("[data-add]").forEach(b => b.addEventListener("click", () => {
    const L = LISTS[b.dataset.add]; L.get().push(L.make()); renderList(b.dataset.add); changed();
    const last = $(L.box).lastElementChild; if (last) { last.scrollIntoView({ behavior: "smooth", block: "center" }); const i = last.querySelector("input,textarea"); if (i) setTimeout(() => i.focus({ preventScroll: true }), 300); }
  }));

  /* ---- sekmeler ---- */
  $$(".tabs [role=tab]").forEach(t => t.addEventListener("click", () => {
    $$(".tabs [role=tab]").forEach(x => x.setAttribute("aria-selected", String(x === t)));
    $$("[data-pane]").forEach(p => (p.hidden = p.dataset.pane !== t.dataset.tab));
    window.scrollTo({ top: 0 });
    t.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }));
  const tabsEl = $(".tabs");
  const tabsEnd = () => tabsEl.classList.toggle("at-end", tabsEl.scrollLeft + tabsEl.clientWidth >= tabsEl.scrollWidth - 4);
  tabsEl.addEventListener("scroll", tabsEnd, { passive: true }); window.addEventListener("resize", tabsEnd); setTimeout(tabsEnd, 0);

  /* ---- ayarlar ---- */
  function renderSettings() {
    $("#repoInfo").textContent = S.offline ? "Çevrimdışı mod — GitHub bağlı değil." : `github.com/${S.cfg.owner}/${S.cfg.repo} · dal: ${S.cfg.branch}`;
    const guess = S.offline ? "" : (S.cfg.repo.toLowerCase() === `${S.cfg.owner.toLowerCase()}.github.io` ? `https://${S.cfg.owner.toLowerCase()}.github.io/` : `https://${S.cfg.owner.toLowerCase()}.github.io/${S.cfg.repo}/`);
    $("#pagesInfo").textContent = guess ? `Site adresi (GitHub Pages açıksa): ${guess}` : "";
    if (guess && !str(S.data.site.siteUrl)) $('[data-k="site.siteUrl"]').placeholder = guess;
  }
  function download(name, text) {
    const a = el("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: name });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const pretty = () => JSON.stringify(cleanForSave(), null, 2) + "\n";
  $("#dlJson").addEventListener("click", () => download("content.json", pretty()));
  $("#upJson").addEventListener("change", async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!d || typeof d !== "object" || !("site" in d || "works" in d)) throw new Error(); if (!confirm("Paneldeki içerik bu yedekle değiştirilsin mi? (Yayınla dedikten sonra siteye gider)")) return; S.data = normalize(d); renderAll(); toast("Yedek yüklendi. Kontrol edip Yayınla'ya basın.", "ok"); }
    catch (err) { toast("Bu dosya geçerli bir LİNA yedeği değil.", "bad"); }
  });
  $("#forget").addEventListener("click", () => { if (!confirm("Bu cihazdaki panel kurulumu silinsin mi? Tekrar girmek için anahtar (token) gerekir.")) return; store.clear(); location.reload(); });

  /* ================= yayınla ================= */
  function cleanForSave() {
    const d = JSON.parse(JSON.stringify(S.data));
    d.site.services = d.site.services.filter(s => str(s.title));
    d.site.steps = d.site.steps.filter(s => str(s.title));
    d.testimonials = d.testimonials.filter(q => str(q.text));
    d.faq = d.faq.filter(f => str(f.q) && str(f.a));
    d.updated = new Date().toISOString();
    return d;
  }
  const pub = { dlg: $("#pubDlg"), bar: $("#pubBar"), txt: $("#pubTxt"), ok: $("#pubOk") };
  function pubStep(p, t) { pub.bar.style.width = Math.round(p * 100) + "%"; pub.txt.textContent = t; }

  $("#publishBtn").addEventListener("click", async () => {
    if (S.offline) { download("content.json", pretty()); toast("content.json indirildi. Deponuzda assets/data/ içine koyun.", "ok"); S.original = JSON.stringify(S.data); updateState(); return; }
    const missing = S.data.works.filter(w => !w.title).length;
    if (missing && !confirm(`${missing} işin başlığı yok. Yine de yayınlansın mı?`)) return;
    await publish();
  });

  async function publish() {
    pub.ok.hidden = true; $("#pubTitle").textContent = "Yayınlanıyor";
    if (typeof pub.dlg.showModal === "function") pub.dlg.showModal(); else pub.dlg.setAttribute("open", "");
    const btn = $("#publishBtn"); btn.disabled = true;
    try {
      const data = cleanForSave();
      const json = JSON.stringify(data, null, 2) + "\n";
      const js = "/* Panel tarafından üretilir; content.json ile aynıdır. Elle düzenlemeyin. */\nwindow.LINA_CONTENT = " + JSON.stringify(data) + ";\n";
      const refs = refsOf(data);
      const uploads = [...S.pending.entries()].filter(([p]) => refs.has(p));
      const deletes = [...S.originalRefs].filter(p => !refs.has(p));

      pubStep(.04, "Depo kontrol ediliyor…");
      const blobs = new Map();
      const total = uploads.reduce((a, [, v]) => a + v.blob.size, 0) || 1;
      let sent = 0;
      for (const [path, { blob }] of uploads) {
        pubStep(.08 + .72 * (sent / total), `Yükleniyor: ${path.split("/").pop()} (${fmtMB(blob.size)})`);
        const content = await blobToB64(blob);
        const r = await withRetry(() => gh(`${repoPath()}/git/blobs`, { method: "POST", body: { content, encoding: "base64" } }));
        blobs.set(path, r.sha); sent += blob.size;
      }
      for (let attempt = 0; attempt < 3; attempt++) {
        pubStep(.84, "Değişiklikler kaydediliyor…");
        const ref = await gh(`${repoPath()}/git/ref/heads/${encodeURIComponent(S.cfg.branch)}`);
        const head = await gh(`${repoPath()}/git/commits/${ref.object.sha}`);
        if (attempt === 0 && S.remoteSha) {
          const now = await gh(`${repoPath()}/contents/${DATA_PATH}?ref=${ref.object.sha}`).catch(() => null);
          if (now && now.sha !== S.remoteSha && !confirm("İçerik siz düzenlerken başka bir yerden (başka cihaz?) değiştirilmiş. Sizin sürümünüz onun üzerine yazılsın mı?")) throw new Error("İptal edildi. Sayfayı yenileyip güncel içerikle devam edin.");
        }
        const tree = [
          { path: DATA_PATH, mode: "100644", type: "blob", content: json },
          { path: DATA_JS, mode: "100644", type: "blob", content: js },
          ...[...blobs].map(([path, sha]) => ({ path, mode: "100644", type: "blob", sha })),
          ...deletes.map(path => ({ path, mode: "100644", type: "blob", sha: null })),
        ];
        let t;
        try { t = await gh(`${repoPath()}/git/trees`, { method: "POST", body: { base_tree: head.tree.sha, tree } }); }
        catch (e) {
          // Silinecek dosya zaten yoksa GitHub reddeder; silmeleri çıkarıp tekrar dene
          if (e.status === 422 && deletes.length) { t = await gh(`${repoPath()}/git/trees`, { method: "POST", body: { base_tree: head.tree.sha, tree: tree.filter(x => x.sha !== null) } }); }
          else throw e;
        }
        const summary = [uploads.length ? `${uploads.length} dosya` : "", deletes.length ? `${deletes.length} silme` : ""].filter(Boolean).join(", ");
        const c = await gh(`${repoPath()}/git/commits`, { method: "POST", body: { message: "Panel: içerik güncellendi" + (summary ? ` (${summary})` : ""), tree: t.sha, parents: [ref.object.sha] } });
        try {
          await gh(`${repoPath()}/git/refs/heads/${encodeURIComponent(S.cfg.branch)}`, { method: "PATCH", body: { sha: c.sha, force: false } });
        } catch (e) { if (e.status === 422 && attempt < 2) { await sleep(800); continue; } throw e; }
        // başarılı
        const nowContent = await gh(`${repoPath()}/contents/${DATA_PATH}?ref=${c.sha}`).catch(() => null);
        S.remoteSha = nowContent ? nowContent.sha : "";
        S.data = normalize(data);
        S.original = JSON.stringify(S.data);
        S.originalRefs = refs;
        // Yüklenenler artık bekleyen değil; önizlemeler site yenilenene kadar kalır
        S.pending.clear();
        renderAll();
        pubStep(.92, "Kaydedildi. GitHub Pages siteyi güncelliyor…");
        await watchPages(c.sha);
        return;
      }
    } catch (e) {
      $("#pubTitle").textContent = "Yayınlanamadı";
      pubStep(0, e.message || "Bilinmeyen hata");
      pub.ok.hidden = false;
      updateState();
    }
  }
  async function withRetry(fn) {
    for (let i = 0; ; i++) {
      try { return await fn(); }
      catch (e) { if (i >= 2 || (e.status && e.status < 500 && e.status !== 0)) throw e; await sleep(1200 * (i + 1)); }
    }
  }
  async function watchPages(sha) {
    const finish = text => { $("#pubTitle").textContent = "Yayınlandı"; pubStep(1, text); pub.ok.hidden = false; updateState(); };
    const t0 = Date.now();
    while (Date.now() - t0 < 180000) {
      let b;
      try { b = await gh(`${repoPath()}/pages/builds/latest`); }
      catch (e) { return finish("Değişiklikler kaydedildi. Site genellikle 1–2 dakika içinde güncellenir."); }
      if (b && b.commit === sha && b.status === "built") return finish("Site güncellendi. Yeni sekmede açıp kontrol edebilirsiniz.");
      if (b && b.commit === sha && b.status === "errored") return finish("Kaydedildi ama GitHub Pages derlemesi hata verdi. Depo → Actions sekmesine bakın.");
      pubStep(.92 + Math.min(.07, (Date.now() - t0) / 180000 * .07), "Kaydedildi. Site güncelleniyor… (" + Math.round((Date.now() - t0) / 1000) + " sn)");
      await sleep(5000);
    }
    finish("Kaydedildi. Site birkaç dakika içinde güncellenecek.");
  }
  pub.ok.addEventListener("click", () => { if (pub.dlg.open && pub.dlg.close) pub.dlg.close(); else pub.dlg.removeAttribute("open"); });
  pub.dlg.addEventListener("cancel", e => { if (pub.ok.hidden) e.preventDefault(); });

  window.addEventListener("beforeunload", e => { if (dirty()) { e.preventDefault(); e.returnValue = ""; } });

  /* ================= kurulum / giriş ================= */
  function guessRepo() {
    const h = location.hostname.toLowerCase();
    if (!h.endsWith(".github.io")) return null;
    const owner = h.replace(/\.github\.io$/, "");
    const seg = location.pathname.split("/").filter(Boolean)[0];
    const repo = seg && !/\.html?$/.test(seg) ? seg : `${owner}.github.io`;
    return { owner, repo };
  }

  const sf = $("#setupForm");
  sf.addEventListener("submit", async e => {
    e.preventDefault();
    const msg = $("#setupMsg"), btn = $("#setupBtn");
    const owner = str(sf.owner.value).replace(/^https?:\/\/github\.com\//i, "").replace(/\/.*$/, ""), repo = str(sf.repo.value).replace(/\.git$/, ""), branch = str(sf.branch.value) || "main", token = str(sf.token.value);
    if (!owner || !repo || !token) return showMsg(msg, "Kullanıcı adı, depo adı ve anahtar gerekli.");
    if (!S.pass) { screen("#scrLogin"); return; }
    if (!window.crypto || !crypto.subtle) return showMsg(msg, "Bu tarayıcı güvenli saklamayı desteklemiyor. Paneli https:// adresinden açın.");
    btn.disabled = true; showMsg(msg, "Bağlantı test ediliyor…", true);
    S.cfg = { owner, repo, branch }; S.token = token;
    try {
      await testRepo();
      const box = await seal(token, S.pass);
      store.write({ v: 2, ...S.cfg, ...box });
      sf.reset();
      await enterApp();
    } catch (err) { showMsg(msg, err.message || "Bağlanılamadı."); S.token = ""; }
    finally { btn.disabled = false; }
  });
  $("#offlineBtn").addEventListener("click", async () => {
    S.offline = true; S.cfg = { owner: "", repo: "", branch: "" };
    setData(await loadLocal(), true);
    screen("#scrApp");
  });

  let fails = 0, lockUntil = 0;
  const pinForm = $("#loginForm"), pinInput = $("#pinInput");
  async function sha256hex(t) { const h = await crypto.subtle.digest("SHA-256", enc.encode(t)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join(""); }
  function paintPin() {
    const n = pinInput.value.length;
    $$("#pinDots i").forEach((d, k) => d.classList.toggle("on", k < n));
    pinForm.classList.remove("is-bad");
  }
  pinInput.addEventListener("input", () => {
    pinInput.value = pinInput.value.replace(/\D/g, "").slice(0, PIN_LEN);
    paintPin();
    if (pinInput.value.length === PIN_LEN) pinForm.requestSubmit ? pinForm.requestSubmit() : pinForm.dispatchEvent(new Event("submit", { cancelable: true }));
  });
  $("#pad").addEventListener("click", e => {
    const b = e.target.closest("button[data-n]"); if (!b) return;
    const n = b.dataset.n;
    if (n === "del") pinInput.value = pinInput.value.slice(0, -1);
    else if (pinInput.value.length < PIN_LEN) pinInput.value += n;
    pinInput.dispatchEvent(new Event("input"));
  });
  document.addEventListener("keydown", e => {
    if ($("#scrLogin").hidden || e.target === pinInput || e.ctrlKey || e.metaKey) return;
    if (/^\d$/.test(e.key) && pinInput.value.length < PIN_LEN) { pinInput.value += e.key; pinInput.dispatchEvent(new Event("input")); }
    else if (e.key === "Backspace") { pinInput.value = pinInput.value.slice(0, -1); paintPin(); }
  });
  let checking = false;
  pinForm.addEventListener("submit", async e => {
    e.preventDefault();
    if (checking) return;
    const msg = $("#loginMsg"), pin = pinInput.value;
    if (Date.now() < lockUntil) { showMsg(msg, `Çok fazla deneme. ${Math.ceil((lockUntil - Date.now()) / 1000)} sn bekleyin.`); pinInput.value = ""; paintPin(); return; }
    if (pin.length < PIN_LEN) { showMsg(msg, "6 haneli şifreyi girin."); return; }
    if (!window.crypto || !crypto.subtle) { showMsg(msg, "Paneli https:// adresinden açın (güvenli bağlantı gerekli)."); return; }
    checking = true;
    try {
      if (await sha256hex("lina-panel:" + pin) !== PIN_HASH) {
        fails++; if (fails >= 5) { lockUntil = Date.now() + 30000; fails = 0; }
        pinForm.classList.add("is-bad"); showMsg(msg, "Şifre yanlış.");
        if (navigator.vibrate) navigator.vibrate(120);
        setTimeout(() => { pinInput.value = ""; paintPin(); }, 420);
        return;
      }
      fails = 0; S.pass = pin; pinForm.classList.add("is-ok"); showMsg(msg, "Doğru", true);
      const box = store.read();
      if (box && box.ct && box.owner) {
        try { S.token = await unseal(box, pin); }
        catch (err) { store.clear(); S.token = ""; }
      }
      if (S.token) {
        S.cfg = { owner: box.owner, repo: box.repo, branch: box.branch || "main" };
        showMsg(msg, "GitHub'a bağlanılıyor…", true);
        try { await enterApp(); }
        catch (err) { pinForm.classList.remove("is-ok"); showMsg(msg, err.message || "Bağlanılamadı."); S.token = ""; pinInput.value = ""; paintPin(); }
      } else {
        const g = guessRepo();
        if (g && !sf.owner.value) { sf.owner.value = g.owner; sf.repo.value = g.repo; }
        screen("#scrSetup");
      }
    } finally { checking = false; }
  });
  $("#resetDevice").addEventListener("click", () => {
    if (!confirm("Bu cihazdaki GitHub bağlantısı silinecek. Yeniden bağlamak için anahtar (token) gerekecek. Devam?")) return;
    store.clear(); location.reload();
  });
  $("#logoutBtn").addEventListener("click", () => {
    if (dirty() && !confirm("Yayınlanmamış değişiklikler var. Çıkarsanız kaybolur. Çıkılsın mı?")) return;
    S.token = ""; S.pass = ""; S.data = null; window.onbeforeunload = null; location.reload();
  });

  async function enterApp() {
    const d = await loadRemote();
    setData(d, true);
    screen("#scrApp");
    toast("Hoş geldiniz.", "ok");
  }

  function boot() {
    const box = store.read();
    $("#loginRepo").textContent = box && box.owner ? `${box.owner}/${box.repo}` : "6 haneli şifreyi girin";
    screen("#scrLogin");
    setTimeout(() => { if (!matchMedia("(pointer: coarse)").matches) pinInput.focus(); }, 60);
  }
  boot();
})();
