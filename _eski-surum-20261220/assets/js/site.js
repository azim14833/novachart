/* =========================================================
   LİNA — site betiği
   İçerik: assets/data/content.json (panelden yönetilir)
   ========================================================= */

const CONTENT_URL = "assets/data/content.json";

const FALLBACK = {
  contact: {
    phone: "+905550000000", phoneDisplay: "0555 000 00 00",
    whatsapp: "+905550000000",
    whatsappText: "Merhaba LİNA, iş için ölçü ve fiyat almak istiyorum.",
    instagram: "https://instagram.com/lina.yapi", instagramHandle: "lina.yapi",
    area: "İstanbul ve çevresi", hours: "Pazartesi–Cumartesi, 08.00–19.00"
  },
  site: {
    eyebrow: "Kapı / Dolap / Tesisat",
    heroLines: ["Ölçüyü alırız.", "Atölyede yaparız.", "Yerinde takarız."],
    lead: "Evinizdeki kapı, dolap ve tesisat işlerini tek ekip yürütür.",
    assure: ["Yerinde ücretsiz ölçü", "Baştan yazılı fiyat", "2 yıl işçilik garantisi", "Montaj sonrası temiz teslim"],
    areas: ["Kadıköy", "Ataşehir", "Üsküdar"],
    services: [],
    steps: [],
    promise: { line: "", sub: "" },
    footerClaim: ""
  },
  testimonials: [],
  faq: [],
  works: []
};

const KIND_LABEL = { kapi: "Kapı", dolap: "Dolap", tesisat: "Tesisat" };

/* Panelden gelen oran metni CSS'e yazıldığı için beyaz listeyle sınırlanır. */
const RATIOS = new Set(["4 / 3", "16 / 9", "3 / 2", "1 / 1", "4 / 5", "3 / 4", "9 / 16"]);
function safeRatio(value, fallback = "4 / 3") {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return RATIOS.has(text) ? text : fallback;
}

const SERVICE_ICONS = [
  '<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect x="8" y="4" width="20" height="32" stroke="currentColor" stroke-width="1.6"/><rect x="12" y="9" width="12" height="16" stroke="currentColor" stroke-width="1.2"/><circle cx="24" cy="19" r="1.6" fill="currentColor"/><path d="M31 5v30" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 4"/></svg>',
  '<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect x="4" y="7" width="32" height="26" stroke="currentColor" stroke-width="1.6"/><path d="M20 7v26M4 20h32" stroke="currentColor" stroke-width="1.2"/><path d="M16 17v5M24 17v5" stroke="currentColor" stroke-width="1.6"/><path d="M6 36h28" stroke="currentColor" stroke-width="1.2"/></svg>',
  '<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M6 6v12a5 5 0 0 0 5 5h10a7 7 0 0 1 7 7v4" stroke="currentColor" stroke-width="1.8"/><path d="M3 6h7M26 34h8" stroke="currentColor" stroke-width="1.8"/><circle cx="21" cy="18" r="3.6" stroke="currentColor" stroke-width="1.3"/></svg>'
];

let DATA = { ...FALLBACK };
let gallery, lb, lbStage, lbTitle, lbMeta, lbCount;
let lbList = [];
let lbIndex = 0;
let lastFocus = null;

/* ---------------- yardımcılar ---------------- */
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function loadContent() {
  try {
    const res = await fetch(CONTENT_URL, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const json = await res.json();
    if (!json || !Array.isArray(json.works)) throw new Error("Biçim hatalı");
    return {
      contact: { ...FALLBACK.contact, ...(json.contact || {}) },
      site: { ...FALLBACK.site, ...(json.site || {}) },
      testimonials: Array.isArray(json.testimonials) ? json.testimonials : [],
      faq: Array.isArray(json.faq) ? json.faq : [],
      works: json.works.filter(w => w && w.title)
    };
  } catch (err) {
    console.warn("content.json okunamadı, yedek içerik kullanılıyor:", err.message);
    return FALLBACK;
  }
}

function waLink(text) {
  const num = String(DATA.contact.whatsapp || "").replace(/\D/g, "");
  return `https://wa.me/${num}?text=${encodeURIComponent(text || DATA.contact.whatsappText || "Merhaba LİNA.")}`;
}

/* ---------------- iletişim ---------------- */
function applyContact() {
  const c = DATA.contact;
  document.querySelectorAll('[data-contact="phoneDisplay"]').forEach(el => (el.textContent = c.phoneDisplay));
  document.querySelectorAll('[data-contact="instagram"]').forEach(el => (el.textContent = c.instagramHandle));
  document.querySelectorAll('[data-contact="area"]').forEach(el => (el.textContent = c.area));
  document.querySelectorAll('[data-contact="hours"]').forEach(el => (el.textContent = c.hours));
  document.querySelectorAll("[data-tel]").forEach(el => {
    const number = String(c.phone || "").replace(/[^\d+]/g, "");
    if (number.length > 4) {
      el.setAttribute("href", "tel:" + number);
      el.removeAttribute("aria-disabled");
    } else {
      el.setAttribute("href", "#iletisim");
    }
  });
  document.querySelectorAll("[data-wa]").forEach(el => el.setAttribute("href", waLink()));
  document.querySelectorAll("[data-ig]").forEach(el => {
    el.setAttribute("href", c.instagram || "#");
    el.setAttribute("aria-label", "Instagram: " + c.instagramHandle);
  });
}

/* ---------------- metinler ---------------- */
function renderSiteText() {
  const s = DATA.site || {};

  const eyebrow = document.getElementById("hero-eyebrow");
  if (eyebrow && s.eyebrow) eyebrow.textContent = s.eyebrow;

  const title = document.getElementById("hero-title");
  const lines = (Array.isArray(s.heroLines) ? s.heroLines : []).map(l => String(l || "").trim()).filter(Boolean);
  if (title && lines.length) {
    title.innerHTML = lines.map((line, i) => {
      const hl = i === lines.length - 1 ? ' class="hl"' : "";
      return `<span class="line"><span${hl}>${esc(line)}</span></span>`;
    }).join("");
  }

  const lead = document.getElementById("hero-lead");
  if (lead && s.lead) lead.textContent = s.lead;

  const assure = document.getElementById("assure-list");
  const items = (Array.isArray(s.assure) ? s.assure : []).map(a => String(a || "").trim()).filter(Boolean);
  if (assure && items.length) {
    assure.innerHTML = items.map((text, i) =>
      `<li><span class="mono spec__n">${String(i + 1).padStart(2, "0")}</span><span>${esc(text)}</span></li>`
    ).join("");
  }

  const areas = (Array.isArray(s.areas) ? s.areas : []).map(a => String(a || "").trim()).filter(Boolean);
  const areaBox = document.getElementById("areas");
  const areaList = document.getElementById("areas-list");
  if (areaBox && areaList) {
    areaList.innerHTML = areas.map(a => `<li>${esc(a)}</li>`).join("");
    areaBox.hidden = areas.length === 0;
  }

  // hizmetler
  const services = Array.isArray(s.services) ? s.services.filter(x => x && x.title) : [];
  const sBox = document.getElementById("services-list");
  if (sBox) {
    sBox.innerHTML = services.map((sv, i) => `
      <article class="srv">
        <span class="srv__ico">${SERVICE_ICONS[i % SERVICE_ICONS.length]}</span>
        <h3>${esc(sv.title)}</h3>
        <p>${esc(sv.desc || "")}</p>
        ${(sv.items || []).length ? `<ul>${sv.items.map(it => `<li>${esc(it)}</li>`).join("")}</ul>` : ""}
      </article>`).join("");
  }

  // süreç
  const steps = Array.isArray(s.steps) ? s.steps.filter(x => x && x.title) : [];
  const stepBox = document.getElementById("steps-list");
  if (stepBox) {
    stepBox.innerHTML = steps.map((st, i) => `
      <li class="step">
        <span class="step__n">${String(i + 1).padStart(2, "0")}</span>
        <h3>${esc(st.title)}</h3>
        <p>${esc(st.text || "")}</p>
      </li>`).join("");
  }

  // vaat
  const promise = s.promise || {};
  const pLine = document.getElementById("promise-line");
  const pSub = document.getElementById("promise-sub");
  if (pLine && promise.line) pLine.textContent = promise.line;
  if (pSub && promise.sub) pSub.textContent = promise.sub;
  if (pLine && !promise.line) pLine.parentElement.parentElement.hidden = true;

  const claim = document.getElementById("foot-claim");
  if (claim && s.footerClaim) claim.textContent = s.footerClaim;

  // kapak fotoğrafı (panelden değiştirilebilir)
  const plate = document.getElementById("hero-plate");
  const plateImg = document.getElementById("hero-img");
  const plateCap = document.getElementById("hero-caption");
  if (plateImg && s.heroImage) {
    plateImg.src = s.heroImage;
    plateImg.removeAttribute("width");
    plateImg.removeAttribute("height");
    if (plate) plate.classList.add("plate--photo");
  }
  if (plateCap && s.heroCaption) plateCap.textContent = s.heroCaption;
}

/* ---------------- galeri ---------------- */
function playIcon() {
  return '<svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4.6 2.6v10.8L13 8 4.6 2.6Z" fill="currentColor"/></svg>';
}

function renderGallery() {
  gallery.innerHTML = "";
  DATA.works.forEach((w, i) => {
    const video = w.media === "video";
    const cover = video ? (w.poster || w.src) : w.src;
    if (!cover) return;

    const media = video && !w.poster
      ? `<video class="work__cover" src="${esc(cover)}" muted playsinline preload="metadata" style="aspect-ratio:${safeRatio(w.ratio, "16 / 9")}" aria-hidden="true"></video>`
      : `<img src="${esc(cover)}" alt="${esc(w.alt || w.title)}" loading="lazy" decoding="async" style="aspect-ratio:${safeRatio(w.ratio)}">`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "work";
    btn.dataset.kind = w.category || "diger";
    btn.dataset.video = video ? "1" : "";
    btn.dataset.index = String(i);
    btn.setAttribute("aria-label", `${w.title}${w.place ? ", " + w.place : ""}. ${video ? "Videoyu aç" : "Fotoğrafı büyüt"}`);

    btn.innerHTML = `
      <span class="work__frame">
        ${media}
        <span class="work__index mono">${String(i + 1).padStart(2, "0")}</span>
        <span class="work__kind">${video ? "Video" : (KIND_LABEL[w.category] || "İş")}</span>
        ${video ? `<span class="work__play"><span>${playIcon()}</span></span>` : ""}
      </span>
      <span class="work__body">
        <span class="work__title">${esc(w.title)}</span>
        <span class="work__meta">${esc(w.place || "")}</span>
        <span class="work__detail">${esc(w.detail || "")}</span>
      </span>`;

    btn.addEventListener("click", () => openLightbox(w, btn));
    gallery.appendChild(btn);
  });
}

function countFilters() {
  const counts = { all: 0, kapi: 0, dolap: 0, tesisat: 0, video: 0 };
  DATA.works.forEach(w => {
    if (!(w.media === "video" ? (w.poster || w.src) : w.src)) return;
    counts.all++;
    if (w.media === "video") counts.video++;
    if (counts[w.category] !== undefined) counts[w.category]++;
  });
  document.querySelectorAll(".tab").forEach(tab => {
    const n = counts[tab.dataset.filter] ?? 0;
    const span = tab.querySelector(".tab__n");
    if (span) span.textContent = String(n);
    tab.hidden = n === 0 && tab.dataset.filter !== "all";
  });
}

function setupFilters() {
  const tabs = [...document.querySelectorAll(".tab")];
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.setAttribute("aria-pressed", String(t === tab)));
      const f = tab.dataset.filter;
      document.querySelectorAll(".work").forEach(el => {
        el.hidden = !(f === "all" || (f === "video" ? el.dataset.video === "1" : el.dataset.kind === f));
      });
    });
  });
}

/* ---------------- lightbox ---------------- */
let scrollLockY = 0;

function lockScroll(on) {
  if (on) {
    scrollLockY = window.scrollY || 0;
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollLockY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
    document.body.classList.add("no-scroll");
  } else {
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.style.width = "";
    document.body.classList.remove("no-scroll");
    window.scrollTo(0, scrollLockY);
  }
}

function currentList() {
  return [...document.querySelectorAll(".work")]
    .filter(el => !el.hidden)
    .map(el => DATA.works[Number(el.dataset.index)]);
}

function paintLightbox() {
  const w = lbList[lbIndex];
  if (!w) return;
  const old = lbStage.querySelector("video");
  if (old) old.pause();
  lbStage.innerHTML = "";
  lbStage.classList.remove("is-zoom");

  if (w.media === "video" && w.src) {
    const el = document.createElement("video");
    el.src = w.src;
    if (w.poster) el.poster = w.poster;
    el.controls = true; el.playsInline = true; el.autoplay = true;
    el.setAttribute("aria-label", w.title);
    lbStage.appendChild(el);
  } else if (w.media === "video") {
    const box = document.createElement("div");
    box.className = "lb__missing";
    box.innerHTML = `${w.poster ? `<img src="${esc(w.poster)}" alt="${esc(w.alt || w.title)}">` : ""}
      <p>Bu kayda henüz video eklenmedi.<br><strong>Panele</strong> girip video yükleyebilirsiniz.</p>`;
    lbStage.appendChild(box);
  } else {
    const img = document.createElement("img");
    img.src = w.src;
    img.alt = w.alt || w.title;
    lbStage.appendChild(img);
  }

  lbTitle.textContent = w.title;
  lbMeta.textContent = [w.place, w.detail].filter(Boolean).join(" · ");
  lbCount.textContent = `${String(lbIndex + 1).padStart(2, "0")} / ${String(lbList.length).padStart(2, "0")}`;
  lb.querySelector("[data-lb-prev]").disabled = lbList.length < 2;
  lb.querySelector("[data-lb-next]").disabled = lbList.length < 2;

  paintThumbs();
  paintShare();
}

function paintThumbs() {
  const box = lb.querySelector("[data-lb-thumbs]");
  if (!box) return;
  box.innerHTML = "";
  if (lbList.length < 2) return;

  lbList.forEach((w, i) => {
    const cover = w.media === "video" ? (w.poster || "") : w.src;
    if (!cover) return;
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", `${w.title}${w.place ? ", " + w.place : ""}`);
    b.setAttribute("aria-current", String(i === lbIndex));
    b.innerHTML = `<img src="${esc(cover)}" alt="" loading="lazy">`;
    b.addEventListener("click", () => { lbIndex = i; paintLightbox(); });
    box.appendChild(b);
  });

  box.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
}

function shareUrlFor(work) {
  const url = new URL(location.href);
  url.hash = work && work.id ? "#is-" + String(work.id).replace(/[^A-Za-z0-9_-]/g, "") : "";
  return url.toString();
}

function paintShare() {
  const btn = lb.querySelector("[data-lb-share]");
  if (!btn) return;
  btn.classList.remove("is-done");
  btn.querySelector("[data-lb-share-label]").textContent = "Kopyala";
  btn.dataset.url = shareUrlFor(lbList[lbIndex]);
}

async function copyShare(btn) {
  const url = btn.dataset.url || location.href;
  try { await navigator.clipboard.writeText(url); }
  catch (_) {
    const ta = document.createElement("textarea");
    ta.value = url; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (_) {}
    ta.remove();
  }
  btn.classList.add("is-done");
  btn.querySelector("[data-lb-share-label]").textContent = "Kopyalandı";
  setTimeout(() => {
    btn.classList.remove("is-done");
    btn.querySelector("[data-lb-share-label]").textContent = "Kopyala";
  }, 2000);
}

function openLightbox(work, trigger) {
  lastFocus = trigger || document.activeElement;
  lbList = currentList();
  lbIndex = Math.max(0, lbList.indexOf(work));
  paintLightbox();
  if (typeof lb.showModal === "function") lb.showModal(); else lb.setAttribute("open", "");
  lockScroll(true);
  lb.querySelector("[data-lb-close]").focus({ preventScroll: true });
}

function closeLightbox() {
  const v = lbStage.querySelector("video");
  if (v) v.pause();
  lbStage.innerHTML = "";
  if (lb.open) lb.close();
  else { lb.removeAttribute("open"); lockScroll(false); }
}

function step(dir) {
  if (lbList.length < 2) return;
  lbIndex = (lbIndex + dir + lbList.length) % lbList.length;
  paintLightbox();
}

function setupLightbox() {
  lb.querySelector("[data-lb-close]").addEventListener("click", closeLightbox);
  lb.querySelector("[data-lb-prev]").addEventListener("click", () => step(-1));
  lb.querySelector("[data-lb-next]").addEventListener("click", () => step(1));

  lb.addEventListener("close", () => {
    const v = lbStage.querySelector("video");
    if (v) v.pause();
    lockScroll(false);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  });

  lb.addEventListener("click", e => { if (e.target === lbStage) closeLightbox(); });

  lb.querySelector("[data-lb-share]").addEventListener("click", e => copyShare(e.currentTarget));

  lbStage.addEventListener("click", e => {
    if (e.target.tagName !== "IMG" || e.target.closest(".lb__missing")) return;
    lbStage.classList.toggle("is-zoom");
  });

  document.addEventListener("keydown", e => {
    if (!lb.open) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
    if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
  });

  let startX = null;
  lb.addEventListener("touchstart", e => { startX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", e => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1);
    startX = null;
  }, { passive: true });
}

/* ---------------- kabuk ---------------- */
function setupChrome() {
  const head = document.querySelector("[data-head]");
  const tape = document.querySelector("[data-tape]");

  const onScroll = () => {
    if (tape) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      tape.style.width = pct.toFixed(2) + "%";
    }
    head.classList.toggle("is-scrolled", window.scrollY > 8);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  const toggle = document.querySelector(".burger");
  const nav = document.getElementById("nav");
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!open));
    toggle.setAttribute("aria-label", open ? "Menüyü aç" : "Menüyü kapat");
    nav.classList.toggle("is-open", !open);
  });
  nav.addEventListener("click", e => {
    if (e.target.closest("a")) {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    }
  });

  // telefonda ekran döner ya da klavye açılırsa menü açık kalmasın
  const closeNav = () => {
    if (!nav.classList.contains("is-open")) return;
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
  };
  window.addEventListener("orientationchange", closeNav);
  let lastW = window.innerWidth;
  window.addEventListener("resize", () => {
    if (Math.abs(window.innerWidth - lastW) > 80) closeNav();
    lastW = window.innerWidth;
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeNav(); });

  const yil = document.getElementById("yil");
  if (yil) yil.textContent = String(new Date().getFullYear());
}

function setupNavSpy() {
  const links = [...document.querySelectorAll(".nav a[href^='#']")];
  if (!links.length || !("IntersectionObserver" in window)) return;

  const map = new Map();
  links.forEach(a => {
    const el = document.querySelector(a.getAttribute("href"));
    if (el) map.set(el, a);
  });

  const obs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      links.forEach(a => a.classList.remove("is-here"));
      map.get(entry.target)?.classList.add("is-here");
    });
  }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });

  map.forEach((_, el) => obs.observe(el));
}

/* ---------------- yorumlar + s.s.s. ---------------- */
function renderTestimonials() {
  const section = document.getElementById("yorumlar");
  const list = document.getElementById("quotes");
  const items = (DATA.testimonials || []).filter(t => t && (t.text || t.name));
  if (!section || !list) return;
  if (!items.length) { section.hidden = true; return; }

  list.innerHTML = items.map(t => `
    <li class="quote-card">
      <p class="quote-card__text">${esc(t.text || "")}</p>
      <div class="quote-card__who">
        <span class="quote-card__name">${esc(t.name || "Müşteri")}</span>
        <span class="quote-card__job">${esc(t.job || "")}</span>
      </div>
    </li>`).join("");

  section.hidden = false;
}

function renderFaq() {
  const section = document.getElementById("sss");
  const list = document.getElementById("faq-list");
  const items = (DATA.faq || []).filter(f => f && f.q);
  if (!section || !list) return;
  if (!items.length) { section.hidden = true; return; }

  list.innerHTML = items.map(f => `
    <details class="faq__item">
      <summary>
        <span>${esc(f.q)}</span>
        <svg class="faq__plus" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.7"/></svg>
      </summary>
      <p>${esc(f.a || "")}</p>
    </details>`).join("");

  section.hidden = false;
}

/* ---------------- form ---------------- */
function setupForm() {
  const form = document.getElementById("teklif-form");
  if (!form) return;
  const status = document.getElementById("form-status");

  form.addEventListener("submit", e => {
    e.preventDefault();
    const ad = form.ad.value.trim();
    const is = form.is.value;
    const mesaj = form.mesaj.value.trim();

    if (!ad || !is) {
      status.textContent = !ad ? "Adınızı yazın." : "İş türünü seçin.";
      (!ad ? form.ad : form.is).focus();
      return;
    }

    const metin = [
      `Merhaba LİNA, ben ${ad}.`,
      `İş türü: ${is}.`,
      mesaj ? `Not: ${mesaj}` : "",
      "Ölçü ve fiyat için görüşmek istiyorum."
    ].filter(Boolean).join(" ");

    status.textContent = "WhatsApp açılıyor…";
    window.open(waLink(metin), "_blank", "noopener");
    setTimeout(() => {
      status.textContent = "Açılmadıysa sayfadaki numaradan yazabilirsiniz.";
    }, 2400);
  });
}

/* ---------------- derin bağlantı + görsel koruması ---------------- */
function setupDeepLinks() {
  document.querySelectorAll(".work").forEach(el => {
    const w = DATA.works[Number(el.dataset.index)];
    if (w && w.id) el.id = "is-" + String(w.id).replace(/[^A-Za-z0-9_-]/g, "");
  });

  let hash = "";
  try { hash = decodeURIComponent(location.hash || ""); } catch (_) { hash = ""; }
  if (hash.length > 4) {
    let el = null;
    try { el = document.querySelector(hash); } catch (_) { el = null; }
    if (el && el.classList.contains("work")) {
      el.scrollIntoView({ block: "center" });
      setTimeout(() => el.click(), 320);
    }
  }
}

/* Metinler gelince boşalan bölümlerin menü bağlantıları da gizlenir. */
function hideDeadNavLinks() {
  document.querySelectorAll('.nav a[href^="#"], .foot__nav a[href^="#"]').forEach(a => {
    const target = document.querySelector(a.getAttribute("href"));
    if (target && target.hidden) a.hidden = true;
  });
}

function setupImageFallback() {
  document.addEventListener("error", e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.fell) return;
    img.dataset.fell = "1";
    const frame = img.closest(".work__frame");
    if (!frame) return;
    frame.classList.add("is-broken");
    if (!frame.querySelector(".work__missing")) {
      const note = document.createElement("span");
      note.className = "work__missing";
      note.textContent = "Görsel yüklenemedi";
      frame.appendChild(note);
    }
  }, true);
}

/* ---------------- yapısal veri ---------------- */
function injectStructuredData() {
  const c = DATA.contact || {};
  const phone = String(c.phone || "").replace(/[^\d+]/g, "");

  const business = {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    "name": "LİNA",
    "description": "Kapı, dolap ve tesisat işleri. Yerinde ölçü, atölyede üretim, yerinde montaj.",
    "url": location.origin + location.pathname,
    "image": new URL("assets/img/og-kapak.png", location.href).href,
    "priceRange": "₺₺"
  };
  if (phone.length > 4) business.telephone = phone;
  const areas = (DATA.site?.areas || []).filter(Boolean);
  if (areas.length) business.areaServed = areas.map(a => ({ "@type": "Place", "name": a }));
  if (c.instagram) business.sameAs = [c.instagram];

  // HTML'de duran varsayılan kayıt güncellenir (çift kayıt olmaz).
  const holder = document.getElementById("ld-business");
  if (holder) holder.textContent = JSON.stringify(business);
  else {
    const el = document.createElement("script");
    el.type = "application/ld+json";
    el.textContent = JSON.stringify(business);
    document.head.appendChild(el);
  }

  if ((DATA.faq || []).length) {
    const faq = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": DATA.faq.filter(f => f && f.q).map(f => ({
        "@type": "Question",
        "name": f.q,
        "acceptedAnswer": { "@type": "Answer", "text": f.a || "" }
      }))
    };
    const el = document.createElement("script");
    el.type = "application/ld+json";
    el.textContent = JSON.stringify(faq);
    document.head.appendChild(el);
  }
}

/* ---------------- başlat ---------------- */
async function init() {
  gallery = document.getElementById("gallery");
  lb = document.getElementById("lightbox");
  lbStage = lb.querySelector("[data-lb-stage]");
  lbTitle = lb.querySelector("[data-lb-title]");
  lbMeta = lb.querySelector("[data-lb-meta]");
  lbCount = lb.querySelector("[data-lb-count]");

  DATA = await loadContent();
  applyContact();
  renderSiteText();
  renderGallery();
  countFilters();
  setupFilters();
  renderTestimonials();
  renderFaq();
  hideDeadNavLinks();
  setupLightbox();
  setupChrome();
  setupNavSpy();
  setupForm();
  setupDeepLinks();
  setupImageFallback();
  injectStructuredData();
  document.body.classList.add("is-ready");
}

init();
