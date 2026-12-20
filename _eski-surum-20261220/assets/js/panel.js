/* =========================================================
   LİNA — yönetim paneli
   Sunucu: panel.py (şifreli). Sunucu yoksa demo moduna düşer.
   ========================================================= */

const STORE_KEY = "lina-content-v1";
const IMG_MAX = 20 * 1024 * 1024;
const VIDEO_MAX = 300 * 1024 * 1024;
const RATIO_DEFAULT = { photo: "4 / 3", video: "16 / 9" };
const SERVICE_SLOTS = 3;
const STEP_SLOTS = 3;

const state = {
  contact: {},
  site: {},
  testimonials: [],
  faq: [],
  works: [],
  server: false,
  editing: -1,
  file: null,
  posterFile: null,
  existing: { src: "", poster: "" },
  heroImage: "",
  heroFile: null
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* ---------------- yardımcılar ---------------- */
let toastTimer = null;
function toast(message, tone = "ok") {
  const el = $("#toast");
  el.textContent = message;
  el.dataset.tone = tone;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add("is-on"));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove("is-on");
    setTimeout(() => (el.hidden = true), 260);
  }, 3200);
}

function setState(mode, text) {
  const el = $("#pstate");
  el.dataset.state = mode;
  el.textContent = text;
}

function uid() {
  return "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
}

function bytes(n) {
  if (!n) return "0 KB";
  if (n < 1024 * 1024) return Math.round(n / 1024) + " KB";
  return (n / 1024 / 1024).toFixed(1).replace(".", ",") + " MB";
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function coverOf(w) {
  return w.media === "video" ? (w.poster || "") : (w.src || "");
}

/* Bir dosya başka bir kayıtta da kullanılıyor mu? (silmeden önce bakılır) */
function assetInUse(url, skipIndex) {
  if (!url) return false;
  return state.works.some((w, i) => i !== skipIndex && (w.src === url || w.poster === url));
}

function toLines(value) {
  return String(value || "").split("\n").map(s => s.trim()).filter(Boolean);
}

/* ---------------- sunucu ---------------- */
async function api(path, options = {}) {
  const res = await fetch(path, options);
  if (res.status === 401) {
    location.replace("/login.html");
    throw new Error("Oturum sona erdi.");
  }
  if (!res.ok) {
    let msg = "Sunucu hatası (" + res.status + ")";
    try { const j = await res.json(); if (j && j.error) msg = j.error; } catch (_) {}
    throw new Error(msg);
  }
  return res.headers.get("content-type")?.includes("json") ? res.json() : null;
}

/* Sunucu var mı? (panel.py) yoksa statik barındırma (GitHub Pages).
   Genel alan adlarında API denenmez: konsolda gereksiz 404 çıkmasın. */
function maybeServer() {
  const host = location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return true;
  if (/^(10|127)\./.test(host)) return true;
  if (/^192\.168\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (host.endsWith(".local")) return true;
  return localStorage.getItem("lina-server") === "1";
}

async function detectMode() {
  if (!/^https?:$/.test(location.protocol)) return "static";
  if (!maybeServer()) return "static";
  try {
    const res = await fetch("/api/session", { cache: "no-store" });
    if (!res.ok) return "static";
    const data = await res.json().catch(() => null);
    if (!data || typeof data.authenticated !== "boolean") return "static";
    localStorage.setItem("lina-server", "1");
    if (!data.authenticated) {
      location.replace("/login.html");
      return "auth";
    }
    return "server";
  } catch (_) {
    return "static";
  }
}

/* Statik modda panel bir içerik editörü gibi davranır; kayıt dosya indirmeyle yapılır. */
function paintStaticMode() {
  const notice = $("#pnotice");
  if (notice) {
    notice.hidden = false;
    const p = notice.querySelector("p");
    if (p) {
      p.innerHTML = "<strong>Statik mod.</strong> Bu adreste yazma sunucusu yok (GitHub Pages gibi). " +
        "Metin değişiklikleri yalnızca bu tarayıcıda tutulur. Bitirdiğinizde <code>content.json</code> indirip " +
        "repodaki <code>assets/data/content.json</code> dosyasının yerine koyun ve commit edin.";
    }
  }
  const out = $("#btn-logout");
  if (out) out.hidden = true;
  const badge = $("#pstate");
  if (badge) {
    badge.dataset.state = "demo";
    badge.textContent = "Statik mod · indirip yayınla";
  }

  // Fotoğraf/video yükleme sunucu ister: statik modda alanı kapat ve anlat.
  const input = $("#file-input");
  const drop = $("#pdrop");
  if (input) { input.disabled = true; input.value = ""; }
  if (drop) {
    drop.classList.add("is-locked");
    drop.addEventListener("click", e => {
      if (input && input.disabled) {
        e.preventDefault();
        toast("Statik sitede dosya yüklenemez. Fotoğraf/video için panel.py ile çalıştırın; " +
          "metinleri buradan düzenleyip content.json indirebilirsiniz.", "warn");
      }
    }, true);
    const hint = $("#pdrop-hint");
    if (hint) hint.textContent = "Statik modda dosya yüklenemez · sunucu (panel.py) gerekir";
  }
}

/* ---------------- açılış ---------------- */
async function boot() {
  const mode = await detectMode();
  if (mode === "auth") return;

  try {
    if (mode !== "server") throw new Error("statik");
    const data = await api("/api/content");
    state.server = true;
    setState("ok", "Sunucu bağlı · kayıt açık");
    applyData(data);
  } catch (err) {
    state.server = false;
    if (mode === "server") {
      setState("demo", "Bağlantı hatası");
      toast("İçerik okunamadı: " + err.message, "warn");
    } else {
      paintStaticMode();
      let data = null;
      const local = localStorage.getItem(STORE_KEY);
      if (local) { try { data = JSON.parse(local); } catch (_) {} }
      if (!data) {
        try {
          const res = await fetch("assets/data/content.json", { cache: "no-store" });
          if (res.ok) data = await res.json();
        } catch (_) {}
      }
      if (data) applyData(data);
      else toast("İçerik bulunamadı. Klasörde python panel.py çalıştırın.", "warn");
    }
  }

  fillContactForm();
  fillSiteForm();
  renderServices();
  renderSteps();
  renderQuotes();
  renderFaqAdmin();
  renderList();
  resetEditor();
}

function applyData(data) {
  state.contact = data.contact || {};
  state.site = data.site || {};
  state.testimonials = Array.isArray(data.testimonials) ? data.testimonials : [];
  state.faq = Array.isArray(data.faq) ? data.faq : [];
  state.works = Array.isArray(data.works) ? data.works : [];
}

async function saveAll(silent = false) {
  const payload = {
    contact: state.contact,
    site: state.site,
    testimonials: state.testimonials,
    faq: state.faq,
    works: state.works
  };

  if (state.server) {
    await api("/api/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  } else {
    localStorage.setItem(STORE_KEY, JSON.stringify(payload));
  }
  if (!silent) {
    toast(state.server
      ? "Değişiklikler kaydedildi."
      : "Bu tarayıcıda kaydedildi · yayın için content.json indirin.", state.server ? "ok" : "warn");
  }
}

async function uploadFile(file, kind) {
  const isBlob = typeof File !== "undefined" && !(file instanceof File);
  const type = file.type || (kind === "video" ? "video/mp4" : "image/jpeg");
  const fallbackExt = type.includes("png") ? "png"
    : type.includes("webp") ? "webp"
    : type.includes("webm") ? "webm"
    : type.includes("quicktime") ? "mov"
    : type.startsWith("video/") ? "mp4" : "jpg";
  const name = isBlob ? "kapak." + fallbackExt : (file.name || "dosya." + fallbackExt);

  if (state.server) {
    const ext = (name.split(".").pop() || fallbackExt).toLowerCase();
    const base = name.replace(/\.[^.]+$/, "") || "dosya";
    const q = new URLSearchParams({ name: base + "." + ext, kind });
    const data = await api("/api/upload?" + q.toString(), {
      method: "POST",
      headers: { "Content-Type": type },
      body: file
    });
    return data.url;
  }
  return URL.createObjectURL(file);
}

async function deleteAsset(url) {
  if (!state.server || !url || !url.startsWith("assets/")) return;
  try {
    await api("/api/upload?path=" + encodeURIComponent(url), { method: "DELETE" });
  } catch (_) { /* dosya zaten yoksa sorun değil */ }
}

/* ---------------- iletişim ---------------- */
function fillContactForm() {
  const f = $("#contact-form");
  const c = state.contact;
  ["phone", "phoneDisplay", "whatsapp", "instagram", "instagramHandle", "area", "hours", "whatsappText"]
    .forEach(k => { if (f[k]) f[k].value = c[k] || ""; });
}

function setupContactForm() {
  const f = $("#contact-form");
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const btn = f.querySelector('button[type="submit"]');
    btn.disabled = true;
    state.contact = {
      phone: f.phone.value.trim(),
      phoneDisplay: f.phoneDisplay.value.trim(),
      whatsapp: f.whatsapp.value.trim(),
      instagram: f.instagram.value.trim(),
      instagramHandle: f.instagramHandle.value.trim().replace(/^@/, ""),
      area: f.area.value.trim(),
      hours: f.hours.value.trim(),
      whatsappText: f.whatsappText.value.trim()
    };
    try {
      await saveAll(true);
      const badge = $("#contact-saved");
      badge.hidden = false;
      setTimeout(() => (badge.hidden = true), 2200);
      toast("İletişim bilgileri kaydedildi.");
    } catch (err) {
      toast("Kaydedilemedi: " + err.message, "warn");
    } finally {
      btn.disabled = false;
    }
  });
}

/* ---------------- site metinleri ---------------- */
function fillSiteForm() {
  const f = $("#site-form");
  if (!f) return;
  const s = state.site || {};

  f.eyebrow.value = s.eyebrow || "";
  f.areas.value = Array.isArray(s.areas) ? s.areas.join(", ") : "";
  f.heroLines.value = Array.isArray(s.heroLines) ? s.heroLines.join("\n") : "";
  f.lead.value = s.lead || "";
  f.assure.value = Array.isArray(s.assure) ? s.assure.join("\n") : "";
  f.promiseLine.value = (s.promise || {}).line || "";
  f.promiseSub.value = (s.promise || {}).sub || "";
  f.footerClaim.value = s.footerClaim || "";
  f.heroCaption.value = s.heroCaption || "";
  state.heroImage = s.heroImage || "";
  paintHeroPreview();
}

/* ---------------- kapak fotoğrafı ---------------- */
function paintHeroPreview() {
  const img = $("#hero-preview");
  const hint = $("#hero-hint");
  if (!img) return;
  const url = state.heroFile ? URL.createObjectURL(state.heroFile) : state.heroImage;
  if (url) {
    img.src = url;
    img.hidden = false;
    if (hint) hint.textContent = state.heroFile ? "Seçildi · kaydedince yüklenecek." : "Sitede bu görsel görünüyor.";
  } else {
    img.removeAttribute("src");
    img.hidden = true;
    if (hint) hint.textContent = "Boş bırakılırsa hazır çizim kullanılır.";
  }
}

function setupHeroImage() {
  const input = $("#hero-input");
  if (!input) return;

  input.addEventListener("change", async () => {
    const file = input.files && input.files[0];
    input.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast("Bir fotoğraf seçin.", "warn"); return; }
    if (file.size > IMG_MAX) { toast("Görsel çok büyük (" + bytes(file.size) + ").", "warn"); return; }
    state.heroFile = await compressImage(file);
    paintHeroPreview();
  });

  $("#hero-clear").addEventListener("click", () => {
    state.heroFile = null;
    state.heroImage = "";
    paintHeroPreview();
  });
}

function renderServices() {
  const box = $("#services-editor");
  if (!box) return;
  const list = Array.isArray(state.site.services) ? state.site.services : [];
  box.innerHTML = "";

  for (let i = 0; i < SERVICE_SLOTS; i++) {
    const sv = list[i] || { title: "", desc: "", items: [] };
    const row = document.createElement("div");
    row.className = "prep";
    row.dataset.slot = String(i);
    row.innerHTML = `
      <div class="prep__grid">
        <label class="pfield"><span>${i + 1}. hizmet başlığı</span>
          <input data-f="title" type="text" maxlength="60" value="${escapeHtml(sv.title || "")}" placeholder="Kapı"></label>
        <label class="pfield"><span>Kısa açıklama</span>
          <input data-f="desc" type="text" maxlength="200" value="${escapeHtml(sv.desc || "")}" placeholder="İç kapı, çelik kapı montajı..."></label>
        <label class="pfield pfield--wide"><span>Maddeler <small>(satır başına bir)</small></span>
          <textarea data-f="items" rows="3" maxlength="500">${escapeHtml((sv.items || []).join("\n"))}</textarea></label>
      </div>`;
    box.appendChild(row);
  }
}

function renderSteps() {
  const box = $("#steps-editor");
  if (!box) return;
  const list = Array.isArray(state.site.steps) ? state.site.steps : [];
  box.innerHTML = "";

  for (let i = 0; i < STEP_SLOTS; i++) {
    const st = list[i] || { title: "", text: "" };
    const row = document.createElement("div");
    row.className = "prep";
    row.dataset.slot = String(i);
    row.innerHTML = `
      <div class="prep__grid">
        <label class="pfield"><span>${i + 1}. adım başlığı</span>
          <input data-f="title" type="text" maxlength="60" value="${escapeHtml(st.title || "")}" placeholder="Ölçü"></label>
        <label class="pfield pfield--wide pgrid-span"><span>Açıklama</span>
          <textarea data-f="text" rows="2" maxlength="400">${escapeHtml(st.text || "")}</textarea></label>
      </div>`;
    box.appendChild(row);
  }
}

function setupSiteForm() {
  const f = $("#site-form");
  if (!f) return;

  // sekmeler
  const tabs = $$(".ptab");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.setAttribute("aria-selected", String(t === tab)));
      $$(".ppanel").forEach(p => (p.hidden = p.dataset.panel !== tab.dataset.tab));
    });
  });

  f.addEventListener("submit", async e => {
    e.preventDefault();
    const btn = f.querySelector('button[type="submit"]');
    btn.disabled = true;

    // Kapak görseli değiştiyse önce yüklenir.
    let heroImage = state.heroImage;
    if (state.heroFile) {
      if (!state.server) {
        toast("Statik modda fotoğraf yüklenemez. Sunucu (panel.py) ile çalıştırın.", "warn");
      } else {
        try {
          heroImage = await uploadFile(state.heroFile, "image");
          state.heroFile = null;
        } catch (err) {
          toast("Kapak yüklenemedi: " + err.message, "warn");
          btn.disabled = false;
          return;
        }
      }
    } else if (!state.heroImage) {
      heroImage = "";
    }

    const services = $$("#services-editor .prep").map(row => ({
      title: row.querySelector('[data-f="title"]').value.trim(),
      desc: row.querySelector('[data-f="desc"]').value.trim(),
      items: toLines(row.querySelector('[data-f="items"]').value)
    })).filter(sv => sv.title);

    const steps = $$("#steps-editor .prep").map(row => ({
      title: row.querySelector('[data-f="title"]').value.trim(),
      text: row.querySelector('[data-f="text"]').value.trim()
    })).filter(st => st.title);

    state.site = {
      eyebrow: f.eyebrow.value.trim(),
      areas: f.areas.value.split(",").map(a => a.trim()).filter(Boolean).slice(0, 24),
      heroLines: toLines(f.heroLines.value).slice(0, 4),
      lead: f.lead.value.trim(),
      assure: toLines(f.assure.value).slice(0, 6),
      services,
      steps,
      promise: { line: f.promiseLine.value.trim(), sub: f.promiseSub.value.trim() },
      footerClaim: f.footerClaim.value.trim(),
      heroImage,
      heroCaption: f.heroCaption.value.trim()
    };

    try {
      await saveAll(true);
      state.heroImage = heroImage;
      paintHeroPreview();
      const badge = $("#site-saved");
      badge.hidden = false;
      setTimeout(() => (badge.hidden = true), 2200);
      toast("Site metinleri kaydedildi.");
    } catch (err) {
      toast("Kaydedilemedi: " + err.message, "warn");
    } finally {
      btn.disabled = false;
    }
  });
}

/* ---------------- yorumlar + s.s.s. ---------------- */
function renderQuotes() {
  const box = $("#quote-list");
  if (!box) return;
  box.innerHTML = "";

  state.testimonials.forEach((t, i) => {
    const row = document.createElement("div");
    row.className = "prep";
    row.innerHTML = `
      <div class="prep__grid">
        <label class="pfield"><span>İsim</span><input data-f="name" type="text" maxlength="60" value="${escapeHtml(t.name || "")}" placeholder="Elif K."></label>
        <label class="pfield"><span>İş / semt</span><input data-f="job" type="text" maxlength="60" value="${escapeHtml(t.job || "")}" placeholder="Mutfak dolabı · Kadıköy"></label>
        <label class="pfield pfield--wide"><span>Yorum</span><textarea data-f="text" rows="2" maxlength="400">${escapeHtml(t.text || "")}</textarea></label>
      </div>
      <button class="iconbtn iconbtn--danger" type="button" data-remove="${i}" aria-label="Yorumu sil">
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.3h5.8l.6-8.3" stroke="currentColor" stroke-width="1.5"/></svg>
      </button>`;
    box.appendChild(row);
  });

  $("#quote-empty").hidden = state.testimonials.length > 0;
}

function renderFaqAdmin() {
  const box = $("#faq-list");
  if (!box) return;
  box.innerHTML = "";

  state.faq.forEach((f, i) => {
    const row = document.createElement("div");
    row.className = "prep";
    row.innerHTML = `
      <div class="prep__grid">
        <label class="pfield pfield--wide"><span>Soru</span><input data-f="q" type="text" maxlength="160" value="${escapeHtml(f.q || "")}" placeholder="Ölçü ücretli mi?"></label>
        <label class="pfield pfield--wide"><span>Cevap</span><textarea data-f="a" rows="2" maxlength="700">${escapeHtml(f.a || "")}</textarea></label>
      </div>
      <button class="iconbtn iconbtn--danger" type="button" data-remove="${i}" aria-label="Soruyu sil">
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.3h5.8l.6-8.3" stroke="currentColor" stroke-width="1.5"/></svg>
      </button>`;
    box.appendChild(row);
  });

  $("#faq-empty").hidden = state.faq.length > 0;
}

function readRepeat(container, fields) {
  return $$(".prep", container).map(row => {
    const item = {};
    fields.forEach(f => {
      const el = row.querySelector(`[data-f="${f}"]`);
      item[f] = el ? el.value.trim() : "";
    });
    return item;
  });
}

function setupRepeaters() {
  $("#btn-add-quote").addEventListener("click", () => {
    state.testimonials.push({ name: "", job: "", text: "" });
    renderQuotes();
    $$("#quote-list .prep").at(-1)?.querySelector("input")?.focus();
  });

  $("#btn-add-faq").addEventListener("click", () => {
    state.faq.push({ q: "", a: "" });
    renderFaqAdmin();
    $$("#faq-list .prep").at(-1)?.querySelector("input")?.focus();
  });

  $("#quote-list").addEventListener("click", e => {
    const btn = e.target.closest("[data-remove]");
    if (!btn) return;
    state.testimonials.splice(Number(btn.dataset.remove), 1);
    renderQuotes();
  });

  $("#faq-list").addEventListener("click", e => {
    const btn = e.target.closest("[data-remove]");
    if (!btn) return;
    state.faq.splice(Number(btn.dataset.remove), 1);
    renderFaqAdmin();
  });

  $$('[data-save="quotes"], [data-save="faq"]').forEach(btn => {
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      const kind = btn.dataset.save;
      try {
        if (kind === "quotes") {
          state.testimonials = readRepeat($("#quote-list"), ["name", "job", "text"]).filter(t => t.text || t.name);
        } else {
          state.faq = readRepeat($("#faq-list"), ["q", "a"]).filter(f => f.q);
        }
        await saveAll(true);
        if (kind === "quotes") renderQuotes(); else renderFaqAdmin();
        toast(kind === "quotes" ? "Yorumlar kaydedildi." : "Sorular kaydedildi.");
      } catch (err) {
        toast("Kaydedilemedi: " + err.message, "warn");
      } finally {
        btn.disabled = false;
      }
    });
  });
}

/* ---------------- yedek ---------------- */
function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function setupBackup() {
  $("#btn-backup").addEventListener("click", () => {
    downloadJson({
      contact: state.contact,
      site: state.site,
      testimonials: state.testimonials,
      faq: state.faq,
      works: state.works
    }, "lina-yedek-" + new Date().toISOString().slice(0, 10) + ".json");
    toast("Yedek indirildi.");
  });

  $("#restore-input").addEventListener("change", async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    e.target.value = "";
    try {
      const data = JSON.parse(await file.text());
      if (!data || !Array.isArray(data.works)) throw new Error("Geçerli bir LİNA yedeği değil.");
      if (!confirm(`Yedek geri yüklenecek: ${data.works.length} iş. Mevcut içerik değişecek. Devam edilsin mi?`)) return;

      state.contact = data.contact || state.contact;
      state.site = data.site || state.site;
      state.testimonials = Array.isArray(data.testimonials) ? data.testimonials : [];
      state.faq = Array.isArray(data.faq) ? data.faq : [];
      state.works = data.works;

      await saveAll(true);
      fillContactForm();
      fillSiteForm();
      renderServices();
      renderSteps();
      renderQuotes();
      renderFaqAdmin();
      renderList();
      resetEditor();
      $("#backup-status").textContent = "Geri yüklendi.";
      toast("Yedek geri yüklendi.");
    } catch (err) {
      $("#backup-status").textContent = "";
      toast("Yedek okunamadı: " + err.message, "warn");
    }
  });
}

/* ---------------- hesap ---------------- */
function setupAccount() {
  $("#btn-logout").addEventListener("click", async () => {
    try {
      await fetch("/api/logout", { method: "POST" });
    } catch (_) {}
    location.replace("/login.html");
  });

  const f = $("#password-form");
  if (!f) return;
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const status = $("#password-status");
    const current = f.current.value;
    const next = f.next.value;
    const again = f.again.value;

    if (next.length < 6) { status.textContent = "Yeni şifre en az 6 karakter olmalı."; f.next.focus(); return; }
    if (next !== again) { status.textContent = "Yeni şifreler birbirini tutmuyor."; f.again.focus(); return; }

    const btn = f.querySelector('button[type="submit"]');
    btn.disabled = true;
    status.textContent = "Değiştiriliyor…";

    try {
      const res = await fetch("/api/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current, next })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Şifre değiştirilemedi.");
      f.reset();
      status.textContent = "";
      const badge = $("#pass-saved");
      badge.hidden = false;
      setTimeout(() => (badge.hidden = true), 2400);
      toast("Şifre değiştirildi.");
    } catch (err) {
      status.textContent = "";
      toast(err.message, "warn");
    } finally {
      btn.disabled = false;
    }
  });
}

/* ---------------- iş listesi ---------------- */
function renderList() {
  const list = $("#plist");
  const total = state.works.length;
  $("#work-count").textContent = String(total);
  $("#pempty").hidden = total > 0;
  list.innerHTML = "";

  const query = ($("#work-search")?.value || "").trim().toLocaleLowerCase("tr");
  let shown = 0;

  state.works.forEach((w, i) => {
    if (query) {
      const hay = [w.title, w.place, w.detail, w.category].join(" ").toLocaleLowerCase("tr");
      if (!hay.includes(query)) return;
    }
    shown++;
    const cover = coverOf(w);
    const isVideo = w.media === "video";
    const noVideo = isVideo && !w.src;

    const li = document.createElement("li");
    li.className = "pitem" + (i === state.editing ? " is-editing" : "");
    // telefonda sürükleme kaydırmayı bozar; sıralama düğmeleri kullanılır
    li.draggable = !matchMedia("(pointer: coarse)").matches;
    li.dataset.i = String(i);
    li.innerHTML = `
      ${cover
        ? `<img class="pitem__thumb" src="${escapeHtml(cover)}" alt="">`
        : `<span class="pitem__thumb pitem__thumb--empty">kapak<br>yok</span>`}
      <div class="pitem__body">
        <span class="pitem__title">${escapeHtml(w.title || "Başlıksız")}</span>
        <div class="pitem__meta">
          <span class="ptag">${({ kapi: "Kapı", dolap: "Dolap", tesisat: "Tesisat" })[w.category] || "Diğer"}</span>
          <span class="ptag ${isVideo ? "ptag--video" : ""}">${isVideo ? "Video" : "Fotoğraf"}</span>
          ${noVideo ? '<span class="ptag ptag--warn">video bekliyor</span>' : ""}
          ${w.place ? `<span>${escapeHtml(w.place)}</span>` : ""}
        </div>
      </div>
      <div class="pitem__actions">
        <button class="iconbtn" type="button" data-act="up" data-i="${i}" title="Yukarı taşı" aria-label="Yukarı taşı" ${i === 0 ? "disabled" : ""}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M8 12.5V3.5M4 7l4-4 4 4" stroke="currentColor" stroke-width="1.6"/></svg>
        </button>
        <button class="iconbtn" type="button" data-act="down" data-i="${i}" title="Aşağı taşı" aria-label="Aşağı taşı" ${i === total - 1 ? "disabled" : ""}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M8 3.5v9M4 9l4 4 4-4" stroke="currentColor" stroke-width="1.6"/></svg>
        </button>
        <button class="iconbtn" type="button" data-act="edit" data-i="${i}" title="Düzenle" aria-label="Düzenle">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M11.3 2.4 13.6 4.7 5.4 12.9l-3 .7.7-3 8.2-8.2Z" stroke="currentColor" stroke-width="1.4"/></svg>
        </button>
        <button class="iconbtn iconbtn--danger" type="button" data-act="del" data-i="${i}" title="Sil" aria-label="Sil">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.3h5.8l.6-8.3" stroke="currentColor" stroke-width="1.4"/></svg>
        </button>
      </div>`;
    list.appendChild(li);
  });

  if (query && shown === 0) {
    const li = document.createElement("li");
    li.className = "pempty";
    li.textContent = "Aramanızla eşleşen iş yok.";
    list.appendChild(li);
  }
}

function setupList() {
  const list = $("#plist");
  let dragFrom = null;

  const search = $("#work-search");
  if (search) {
    let t = null;
    search.addEventListener("input", () => {
      clearTimeout(t);
      t = setTimeout(renderList, 120);
    });
  }

  list.addEventListener("dragstart", e => {
    const li = e.target.closest(".pitem");
    if (!li) return;
    dragFrom = Number(li.dataset.i);
    li.classList.add("is-dragging");
    e.dataTransfer.effectAllowed = "move";
  });

  list.addEventListener("dragover", e => {
    if (dragFrom === null) return;
    e.preventDefault();
    const li = e.target.closest(".pitem");
    $$(".pitem", list).forEach(el => el.classList.toggle("is-over", el === li));
  });

  list.addEventListener("dragleave", e => {
    if (!list.contains(e.relatedTarget)) $$(".pitem", list).forEach(el => el.classList.remove("is-over"));
  });

  list.addEventListener("drop", async e => {
    if (dragFrom === null) return;
    e.preventDefault();
    const li = e.target.closest(".pitem");
    $$(".pitem", list).forEach(el => el.classList.remove("is-over", "is-dragging"));
    const to = li ? Number(li.dataset.i) : state.works.length - 1;
    const from = dragFrom;
    dragFrom = null;
    if (to === from || Number.isNaN(to)) return;

    const [moved] = state.works.splice(from, 1);
    state.works.splice(to, 0, moved);
    try {
      await saveAll(true);
      renderList();
      toast("Sıra güncellendi.");
    } catch (err) {
      toast("Sıra kaydedilemedi: " + err.message, "warn");
    }
  });

  list.addEventListener("dragend", () => {
    dragFrom = null;
    $$(".pitem", list).forEach(el => el.classList.remove("is-over", "is-dragging"));
  });

  list.addEventListener("click", async e => {
    const btn = e.target.closest("button[data-act]");
    if (!btn) return;
    const i = Number(btn.dataset.i);
    const act = btn.dataset.act;

    if (act === "edit") { editWork(i); return; }

    if (act === "del") {
      const w = state.works[i];
      if (!confirm(`“${w.title}” kaydı silinsin mi?`)) return;
      const removed = state.works.splice(i, 1)[0];
      try {
        // Önce kayıt defteri güncellenir; dosya ancak kayıt başarılıysa silinir.
        await saveAll(true);
        if (!assetInUse(removed.src, -1)) await deleteAsset(removed.src);
        if (removed.poster && removed.poster !== removed.src && !assetInUse(removed.poster, -1)) {
          await deleteAsset(removed.poster);
        }
        renderList();
        if (state.editing === i) resetEditor();
        else if (state.editing > i) state.editing--;
        toast("İş silindi.");
      } catch (err) {
        state.works.splice(i, 0, removed); // geri al
        renderList();
        toast("Silinemedi: " + err.message, "warn");
      }
      return;
    }

    if (act === "up" || act === "down") {
      const j = act === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= state.works.length) return;
      [state.works[i], state.works[j]] = [state.works[j], state.works[i]];
      try {
        await saveAll(true);
        renderList();
        toast("Sıra güncellendi.");
      } catch (err) {
        toast("Sıra kaydedilemedi: " + err.message, "warn");
      }
    }
  });
}

/* ---------------- editör ---------------- */
const form = () => $("#work-form");

function setMediaUI(media) {
  const input = $("#file-input");
  const hint = $("#pdrop-hint");
  input.accept = media === "video" ? "video/*" : "image/*";
  input.value = "";
  if (state.server === false) {
    hint.textContent = "Statik modda dosya yüklenemez · sunucu (panel.py) gerekir";
    return;
  }
  hint.textContent = media === "video"
    ? "MP4, WEBM, MOV · en fazla 300 MB · kapak otomatik oluşturulur"
    : "JPG, PNG, WEBP · birden fazla seçebilirsiniz · en fazla 20 MB";
}

function showPreview(url) {
  const box = $("#pdrop-inner");
  const img = $("#pdrop-preview");
  if (!url) {
    img.hidden = true;
    img.removeAttribute("src");
    box.hidden = false;
    return;
  }
  box.hidden = true;
  img.hidden = false;
  img.src = url;
  img.alt = "Seçilen dosyanın önizlemesi";
}

function resetEditor() {
  const f = form();
  f.reset();
  f.id.value = "";
  state.editing = -1;
  state.file = null;
  state.posterFile = null;
  state.existing = { src: "", poster: "" };
  $("#editor-title").textContent = "Yeni iş";
  $("#editor-hint").textContent = "Telefonla çektiğiniz fotoğraf ya da videoyu seçin.";
  $("#btn-cancel").hidden = true;
  $("#btn-save").textContent = "İşi kaydet";
  $("#save-status").textContent = "";
  $("#ratio-select").value = RATIO_DEFAULT.photo;
  $("#detail-count").textContent = "0 / 320";
  setMediaUI("photo");
  showPreview(null);
  renderList();
}

function editWork(i) {
  const w = state.works[i];
  if (!w) return;
  const f = form();
  state.editing = i;
  state.file = null;
  state.posterFile = null;
  state.existing = { src: w.src || "", poster: w.poster || "" };

  f.id.value = w.id || "";
  f.title.value = w.title || "";
  f.place.value = w.place || "";
  f.detail.value = w.detail || "";
  f.alt.value = w.alt || "";
  f.querySelector(`[name="media"][value="${w.media === "video" ? "video" : "photo"}"]`).checked = true;
  f.querySelector(`[name="category"][value="${w.category || "kapi"}"]`).checked = true;
  $("#ratio-select").value = w.ratio || RATIO_DEFAULT[w.media] || "4 / 3";
  if (!$("#ratio-select").value) $("#ratio-select").value = "4 / 3";

  $("#editor-title").textContent = "İşi düzenle";
  $("#editor-hint").textContent = w.title;
  $("#btn-cancel").hidden = false;
  $("#btn-save").textContent = "Değişiklikleri kaydet";
  $("#save-status").textContent = "";
  $("#detail-count").textContent = `${(w.detail || "").length} / 320`;

  setMediaUI(w.media === "video" ? "video" : "photo");
  showPreview(coverOf(w) || null);
  $$(".pitem").forEach(el => el.classList.toggle("is-editing", Number(el.dataset.i) === i));
  $("#editor-card").scrollIntoView({ behavior: "smooth", block: "start" });
}

function setupFileDrop() {
  const input = $("#file-input");
  const drop = $("#pdrop");
  const media = () => form().querySelector('[name="media"]:checked').value;

  input.addEventListener("change", async () => {
    const files = [...(input.files || [])];
    if (!files.length) return;

    if (files.length > 1) {
      input.value = "";
      if (media() === "video") {
        toast("Aynı anda birden fazla video yüklenemez.", "warn");
        return;
      }
      await batchAddPhotos(files);
      return;
    }

    pickFile(files[0], media());
  });

  ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => {
    e.preventDefault();
    drop.classList.add("is-drag");
  }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => {
    e.preventDefault();
    drop.classList.remove("is-drag");
  }));

  drop.addEventListener("drop", e => {
    const files = [...(e.dataTransfer.files || [])];
    if (!files.length) return;
    if (files.length > 1) {
      if (media() === "video") { toast("Videoları tek tek ekleyin.", "warn"); return; }
      batchAddPhotos(files);
      return;
    }
    pickFile(files[0], media());
  });

  document.addEventListener("paste", e => {
    const items = [...(e.clipboardData?.items || [])];
    const fileItem = items.find(i => i.kind === "file" && i.type.startsWith("image/"));
    if (!fileItem) return;
    const file = fileItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    pickFile(file, "photo");
    toast("Panodaki görsel alındı.");
  });

  $$('[name="media"]').forEach(r => r.addEventListener("change", () => {
    const m = media();
    const previous = state.existing;
    const keepCover = (m === "video" && previous.poster) || (m === "photo" && /\.(jpe?g|png|webp|gif|avif|svg)$/i.test(previous.src || ""));

    setMediaUI(m);
    $("#ratio-select").value = RATIO_DEFAULT[m];
    if (state.file) state.file = null;
    state.posterFile = null;

    if (!keepCover) {
      state.existing = { src: "", poster: "" };
      showPreview(null);
    } else {
      state.existing = m === "video" ? { src: "", poster: previous.poster } : { src: previous.src, poster: "" };
      showPreview(m === "video" ? previous.poster : previous.src);
    }
  }));
}

function titleFromFile(name) {
  const base = String(name || "Fotoğraf").replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : "Fotoğraf";
}

function compressImage(file, maxSide = 2200, quality = 0.86) {
  return new Promise(resolve => {
    if (!file.type.startsWith("image/") || /svg|gif/i.test(file.type)) return resolve(file);
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const w = img.naturalWidth, h = img.naturalHeight;
      const scale = Math.min(1, maxSide / Math.max(w, h));
      const tooBig = scale < 0.98 || file.size > 900 * 1024;
      if (!tooBig) { URL.revokeObjectURL(url); return resolve(file); }

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(blob => {
        URL.revokeObjectURL(url);
        if (!blob || blob.size >= file.size) return resolve(file);
        const name = (file.name || "foto").replace(/\.[^.]+$/, "") + ".jpg";
        resolve(new File([blob], name, { type: "image/jpeg", lastModified: Date.now() }));
      }, "image/jpeg", quality);
    };

    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

async function batchAddPhotos(files) {
  const f = form();
  const category = f.querySelector('[name="category"]:checked').value;
  const ratio = $("#ratio-select").value || "4 / 3";
  const place = f.place.value.trim();
  const status = $("#save-status");
  const usable = files.filter(file => file.type.startsWith("image/"));
  const skipped = files.length - usable.length;

  if (!usable.length) {
    toast("Seçilen dosyalar fotoğraf değil.", "warn");
    return;
  }

  const added = [];
  let failed = 0;

  for (let i = 0; i < usable.length; i++) {
    status.textContent = `${i + 1} / ${usable.length} yükleniyor…`;
    try {
      if (usable[i].size > IMG_MAX) throw new Error("çok büyük");
      const small = await compressImage(usable[i]);
      const url = await uploadFile(small, "image");
      const title = titleFromFile(usable[i].name);
      const item = {
        id: uid(), category, media: "photo", src: url, poster: "",
        ratio, title, place, detail: "", alt: title
      };
      state.works.unshift(item);
      added.push(item);
      renderList();
    } catch (_) {
      failed++;
    }
  }

  try {
    await saveAll(true);
    renderList();
    status.textContent = "";
    const parts = [`${added.length} fotoğraf eklendi`];
    if (failed) parts.push(`${failed} dosya atlandı`);
    if (skipped) parts.push(`${skipped} fotoğraf olmayan dosya yok sayıldı`);
    toast(parts.join(" · ") + ". Başlıkları listeden düzenleyebilirsiniz.");
  } catch (err) {
    status.textContent = "";
    toast("Kaydedilemedi: " + err.message, "warn");
  }
}

async function pickFile(file, media) {
  const isVideo = file.type.startsWith("video/");
  const isImage = file.type.startsWith("image/");

  if (media === "photo" && !isImage) { toast("Fotoğraf için bir görsel dosyası seçin.", "warn"); return; }
  if (media === "video" && !isVideo) { toast("Video için bir video dosyası seçin.", "warn"); return; }
  if (isImage && file.size > IMG_MAX) { toast("Görsel çok büyük (" + bytes(file.size) + ").", "warn"); return; }
  if (isVideo && file.size > VIDEO_MAX) { toast("Video çok büyük (" + bytes(file.size) + ").", "warn"); return; }

  state.file = file;
  $("#save-status").textContent = bytes(file.size);

  if (isImage) {
    const small = await compressImage(file);
    state.file = small;
    state.posterFile = null;
    $("#save-status").textContent = small.size < file.size - 2048
      ? `${bytes(file.size)} → ${bytes(small.size)} (küçültüldü)`
      : bytes(file.size);
    showPreview(URL.createObjectURL(small));
    return;
  }

  showPreview(null);
  const box = $("#pdrop-inner");
  box.querySelector("strong").textContent = "Kapak hazırlanıyor…";
  try {
    const poster = await makePoster(file);
    state.posterFile = poster;
    showPreview(URL.createObjectURL(poster));
    $("#save-status").textContent = bytes(file.size) + " · kapak oluşturuldu";
  } catch (_) {
    showPreview(null);
    $("#save-status").textContent = bytes(file.size) + " · kapak oluşturulamadı";
    toast("Video kapağı oluşturulamadı, video yine de yüklenebilir.", "warn");
  }
  box.querySelector("strong").textContent = "Dosya seçin";
}

function makePoster(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    let done = false;
    const finish = (fn, arg) => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(url);
      fn(arg);
    };

    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    video.addEventListener("loadeddata", () => {
      const t = Math.min(0.3, (video.duration || 1) * 0.2);
      try { video.currentTime = t; } catch (_) { video.dispatchEvent(new Event("seeked")); }
    });

    video.addEventListener("seeked", () => {
      try {
        const w = Math.min(1280, video.videoWidth || 1280);
        const h = Math.round((video.videoHeight || 720) * (w / (video.videoWidth || 1280)));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(video, 0, 0, w, h);
        canvas.toBlob(blob => blob ? finish(resolve, blob) : finish(reject, new Error("kapak")), "image/jpeg", 0.82);
      } catch (err) {
        finish(reject, err);
      }
    });

    video.addEventListener("error", () => finish(reject, new Error("video okunamadı")));
    setTimeout(() => finish(reject, new Error("zaman aşımı")), 12000);
  });
}

function setupEditor() {
  const f = form();

  document.addEventListener("keydown", e => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s") return;
    e.preventDefault();
    if (f.contains(document.activeElement)) $("#btn-save").click();
    else if ($("#site-form").contains(document.activeElement)) $("#site-form").requestSubmit();
    else if ($("#contact-form").contains(document.activeElement)) $("#contact-form").requestSubmit();
    else toast("Kaydetmek için önce bir formu doldurun.");
  });

  f.detail.addEventListener("input", () => {
    $("#detail-count").textContent = `${f.detail.value.length} / 320`;
  });

  $("#btn-new").addEventListener("click", () => {
    resetEditor();
    $("#editor-card").scrollIntoView({ behavior: "smooth", block: "start" });
    f.title.focus({ preventScroll: true });
  });

  $("#btn-cancel").addEventListener("click", resetEditor);

  f.addEventListener("submit", async e => {
    e.preventDefault();
    const btn = $("#btn-save");
    const status = $("#save-status");

    const title = f.title.value.trim();
    if (!title) { toast("Başlık gerekli.", "warn"); f.title.focus(); return; }

    const media = f.querySelector('[name="media"]:checked').value;
    const category = f.querySelector('[name="category"]:checked').value;

    if (!state.file && !state.existing.src && !(media === "video" && state.existing.poster)) {
      toast(media === "video" ? "Bir video dosyası seçin." : "Bir fotoğraf seçin.", "warn");
      return;
    }

    btn.disabled = true;
    status.textContent = "Yükleniyor…";

    try {
      let src = state.existing.src;
      let poster = state.existing.poster;

      if (state.file) {
        const url = await uploadFile(state.file, media === "video" ? "video" : "image");
        if (media === "video") { src = url; poster = state.existing.poster; }
        else { src = url; poster = ""; }
      }

      if (media === "video" && state.posterFile) {
        poster = await uploadFile(state.posterFile, "image");
      }

      const work = {
        id: f.id.value || uid(),
        category,
        media,
        src,
        poster: media === "video" ? poster : "",
        ratio: $("#ratio-select").value || "4 / 3",
        title,
        place: f.place.value.trim(),
        detail: f.detail.value.trim(),
        alt: f.alt.value.trim() || title
      };

      if (state.editing >= 0) state.works[state.editing] = work;
      else state.works.unshift(work);

      await saveAll(true);
      renderList();
      const wasEditing = state.editing >= 0;
      resetEditor();
      toast(wasEditing
        ? (state.server ? "İş güncellendi." : "İş güncellendi (bu tarayıcıda).")
        : (state.server ? "İş eklendi ve yayında." : "İş eklendi (bu tarayıcıda)."));
    } catch (err) {
      status.textContent = "";
      toast("Kaydedilemedi: " + err.message, "warn");
    } finally {
      btn.disabled = false;
    }
  });
}

/* ---------------- panele git ---------------- */
function setupJump() {
  const links = $$(".pjump a");
  if (!links.length || !("IntersectionObserver" in window)) return;

  const sections = links.map(a => document.querySelector(a.getAttribute("href"))).filter(Boolean);
  const obs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      links.forEach(a => a.classList.toggle("is-active", a.getAttribute("href") === "#" + entry.target.id));
    });
  }, { rootMargin: "-80px 0px -62% 0px", threshold: 0 });

  sections.forEach(s => obs.observe(s));
}

/* ---------------- demo dışa aktarma ---------------- */
function setupExport() {
  const btn = $("#btn-export");
  if (!btn) return;
  btn.addEventListener("click", () => {
    downloadJson({
      contact: state.contact,
      site: state.site,
      testimonials: state.testimonials,
      faq: state.faq,
      works: state.works
    }, "content.json");
    toast("content.json indirildi. assets/data/ klasörüne koyun.");
  });
}

/* ---------------- başlat ---------------- */
setupContactForm();
setupSiteForm();
setupHeroImage();
setupRepeaters();
setupBackup();
setupAccount();
setupJump();
setupList();
setupFileDrop();
setupEditor();
setupExport();
boot();
