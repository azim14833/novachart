/* LİNA — site betiği. Bağımlılık yok. İçerik: assets/data/content.json */
(() => {
  "use strict";
  document.documentElement.classList.add("js");

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const CATS = { kapi: "Kapı", dolap: "Dolap", tesisat: "Tesisat" };
  const RATIOS = ["1 / 1", "4 / 3", "3 / 4", "4 / 5", "5 / 4", "3 / 2", "2 / 3", "16 / 9", "9 / 16"];
  const PAGE = 9;

  /* ---------- küçük yardımcılar ---------- */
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
  function icon(id) {
    const ns = "http://www.w3.org/2000/svg";
    const s = document.createElementNS(ns, "svg"); s.setAttribute("aria-hidden", "true");
    const u = document.createElementNS(ns, "use"); u.setAttribute("href", "#" + id); s.append(u); return s;
  }
  const get = (o, path) => path.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
  const str = v => (typeof v === "string" ? v.trim() : "");
  const arr = v => (Array.isArray(v) ? v : []);
  const safeRatio = r => (RATIOS.includes(str(r)) ? str(r) : "4 / 3");
  // Sadece göreli yol veya http(s) adresi kabul et (javascript: vb. engellenir)
  const safeUrl = u => {
    u = str(u); if (!u) return "";
    if (/^https?:\/\//i.test(u)) return u;
    if (u.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(u)) return "";
    return u.split("/").map(p => encodeURIComponent(decodeSafe(p))).join("/");
  };
  const decodeSafe = p => { try { return decodeURIComponent(p); } catch (e) { return p; } };
  const digits = s => str(s).replace(/[^\d+]/g, "");

  /* ---------- içerik yükle ---------- */
  async function load() {
    try {
      const r = await fetch("assets/data/content.json?v=" + Date.now(), { cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } catch (e) {
      if (window.LINA_CONTENT) return window.LINA_CONTENT; // file:// ile açıldığında
      console.warn("İçerik yüklenemedi", e);
      return {};
    }
  }

  let D = {};
  let works = [];
  let view = [];
  let filter = "all";
  let shown = PAGE;

  load().then(data => {
    D = data || {};
    D.contact = D.contact || {}; D.site = D.site || {}; D.brand = D.brand || {};
    works = arr(D.works).filter(w => w && (str(w.src) || str(w.poster)));
    renderAll();
  });

  function renderAll() {
    bindText();
    renderHero();
    renderStrip();
    renderFilters();
    renderGrid();
    renderRegion();
    renderServices();
    renderSteps();
    renderPromise();
    renderQuotes();
    renderFaq();
    renderContact();
    renderMeta();
    setupReveal();
    openFromHash();
  }

  function bindText() {
    $$("[data-bind]").forEach(n => {
      const v = get(D, n.dataset.bind);
      if (typeof v === "string" && v.trim()) n.textContent = v.trim();
    });
  }

  /* ---------- hero ---------- */
  function renderHero() {
    const lines = arr(D.site.heroLines).map(str).filter(Boolean);
    if (lines.length) {
      const h = $("#heroTitle"); h.textContent = "";
      lines.forEach((t, i) => {
        const inner = i === lines.length - 1 && lines.length > 1 ? el("span", { class: "hl", text: t }) : t;
        h.append(el("span", { class: "line" }, inner));
      });
    }
    const img = $("#heroImg");
    const featured = works.find(w => w.featured && w.media === "photo" && !w.sample && str(w.src));
    const src = safeUrl(D.site.heroImage) || (featured && safeUrl(featured.src));
    if (src) {
      img.src = src;
      img.alt = str(D.site.heroCaption) || (featured && str(featured.alt)) || "Son yaptığımız iş";
      $$(".dim").forEach(d => (d.hidden = true));
    }
    const as = arr(D.site.assure).map(str).filter(Boolean);
    if (as.length >= 2) { $("#hbTitle").textContent = as[0]; $("#hbSub").textContent = as[1]; $("#heroBadge").hidden = false; }
    const real = works.filter(w => !w.sample).length, R0 = region(), areas = R0.neighborhoods.length;
    const st = $("#stats"); st.textContent = "";
    const stat = (n, plus, t) => st.append(el("div", null, el("dt", null, String(n), plus ? el("span", { text: "+" }) : null), el("dd", { text: t })));
    if (real) stat(real, real >= 10, "iş portföyde");
    stat(arr(D.site.services).filter(x => x && str(x.title)).length || 3, false, "hizmet, tek ekip");
    if (areas) stat(areas, false, "Efeler mahallesi");
    if (R0.near.length + R0.wide.length) stat(R0.near.length + R0.wide.length + 1, false, "Aydın ilçesi");
    st.hidden = st.children.length < 2;
    const ul = $("#assure"); ul.textContent = "";
    arr(D.site.assure).map(str).filter(Boolean).forEach(t => ul.append(el("li", { text: t })));
  }

  function renderStrip() {
    const R = region(); const items = [...Object.values(CATS), "Aydın", ...R.neighborhoods.slice(0, 6).map(n => n === "Efeler" ? "Efeler" : n), "Ölçü", "Üretim", "Montaj"];
    const t = $("#strip"); t.textContent = "";
    for (let k = 0; k < 2; k++) items.forEach(x => t.append(el("span", { text: x })));
  }

  /* ---------- portföy ---------- */
  function counts() {
    const c = { all: works.length, video: 0 };
    works.forEach(w => { c[w.category] = (c[w.category] || 0) + 1; if (w.media === "video") c.video++; });
    return c;
  }
  function renderFilters() {
    const c = counts(), box = $("#filters"); box.textContent = "";
    const opts = [["all", "Tümü"], ...Object.entries(CATS), ["video", "Videolar"]];
    opts.forEach(([k, label]) => {
      if (k !== "all" && !c[k]) return;
      box.append(el("button", { class: "chip-btn", type: "button", "aria-pressed": String(k === filter), "data-f": k,
        onclick: () => { filter = k; shown = PAGE; $$(".chip-btn", box).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.f === k))); renderGrid(true); } },
        label, el("small", { text: String(c[k] || 0) })));
    });
    box.hidden = works.length < 2;
  }
  function filtered() {
    if (filter === "all") return works;
    if (filter === "video") return works.filter(w => w.media === "video");
    return works.filter(w => w.category === filter);
  }
  function renderGrid(animate) {
    const grid = $("#grid"); grid.textContent = "";
    view = filtered();
    view.slice(0, shown).forEach((w, i) => grid.append(card(w, i, animate)));
    $("#gridEmpty").hidden = view.length > 0;
    const more = $("#moreBtn");
    more.hidden = view.length <= shown;
    more.textContent = `Daha fazla göster (${Math.max(0, view.length - shown)})`;
  }
  $("#moreBtn").addEventListener("click", () => {
    const from = shown; shown += PAGE;
    const grid = $("#grid");
    view.slice(from, shown).forEach((w, i) => grid.append(card(w, from + i, true)));
    const more = $("#moreBtn"); more.hidden = view.length <= shown;
    more.textContent = `Daha fazla göster (${Math.max(0, view.length - shown)})`;
  });

  function sizeClass(w, i) {
    const r = safeRatio(w.ratio), [a, b] = r.split(" / ").map(Number);
    if (i === 0 && view.length >= 4) return " card--big";
    if (a / b < 0.95) return " card--tall";
    if (a / b > 1.6) return " card--wide";
    return "";
  }
  function card(w, i, animate) {
    const isVid = w.media === "video";
    const img = safeUrl(w.thumb) || (isVid ? safeUrl(w.poster) : safeUrl(w.src)) || safeUrl(w.poster);
    const badges = el("span", { class: "card__badges" }, el("span", { class: "badge", text: CATS[w.category] || "İş" }));
    if (isVid) badges.append(el("span", { class: "badge badge--ink", text: "Video" }));
    if (str(w.before)) badges.append(el("span", { class: "badge badge--tape", text: "Önce / Sonra" }));
    if (w.sample) badges.append(el("span", { class: "badge badge--tape", text: "Örnek" }));
    const b = el("button", { class: "card" + sizeClass(w, i) + (animate ? " is-in" : ""), type: "button", "aria-label": `${str(w.title)} — büyüt`,
      onclick: () => openLb(view.indexOf(w)) },
      el("span", { class: "card__media" }, el("img", { src: img, alt: str(w.alt) || str(w.title), loading: i < 4 ? "eager" : "lazy", decoding: "async" })),
      badges,
      isVid ? el("span", { class: "card__play" }, el("i", null, icon("i-play"))) : null,
      el("span", { class: "card__cap" }, el("span", { class: "card__title", text: str(w.title) }), str(w.place) ? el("span", { class: "card__place", text: str(w.place) }) : null),
      isVid ? null : el("span", { class: "card__go" }, icon("i-arrow")));
    if (animate) b.style.animationDelay = (i % PAGE) * 45 + "ms";
    return b;
  }

  /* ---------- lightbox ---------- */
  const lb = $("#lb"), stage = $("#lbStage");
  let cur = -1;
  const hasDialog = typeof lb.showModal === "function";

  function openLb(i) {
    if (i < 0 || !view[i]) return;
    cur = i; paint();
    if (!lb.open) { if (hasDialog) lb.showModal(); else lb.setAttribute("open", ""); }
    document.body.style.overflow = "hidden";
    const w = view[i];
    if (w.id) history.replaceState(null, "", "#is-" + encodeURIComponent(w.id));
  }
  function closeLb() {
    stopMedia(); stage.textContent = "";
    if (hasDialog && lb.open) lb.close(); else lb.removeAttribute("open");
    document.body.style.overflow = "";
    if (location.hash.startsWith("#is-")) history.replaceState(null, "", location.pathname + location.search);
  }
  function stopMedia() { $$("video", stage).forEach(v => { try { v.pause(); } catch (e) {} }); }
  function step(d) { if (view.length < 2) return; openLb((cur + d + view.length) % view.length); }

  function paint() {
    stopMedia();
    const w = view[cur]; stage.textContent = "";
    if (w.media === "video") {
      if (safeUrl(w.src)) {
        const v = el("video", { src: safeUrl(w.src), poster: safeUrl(w.poster) || null, controls: true, playsinline: true, preload: "metadata" });
        stage.append(v);
        v.play().catch(() => {});
      } else {
        stage.append(el("div", { class: "lb__vwait" }, el("img", { src: safeUrl(w.poster), alt: str(w.alt) }), el("p", { class: "lb__empty", text: "Bu işin videosu yakında eklenecek." })));
      }
    } else if (safeUrl(w.before)) {
      stage.append(beforeAfter(w));
    } else {
      stage.append(el("img", { src: safeUrl(w.src), alt: str(w.alt) || str(w.title) }));
    }
    $("#lbCount").textContent = `${cur + 1} / ${view.length}`;
    $("#lbMeta").textContent = [CATS[w.category], str(w.place), w.sample ? "Örnek görsel" : ""].filter(Boolean).join(" · ");
    $("#lbTitle").textContent = str(w.title);
    $("#lbDetail").textContent = str(w.detail);
    $("#lbPrev").hidden = $("#lbNext").hidden = view.length < 2;
    // komşu görseli önceden yükle
    const n = view[(cur + 1) % view.length];
    if (n && n.media === "photo") { const p = new Image(); p.src = safeUrl(n.src); }
  }

  function beforeAfter(w) {
    const box = el("div", { class: "ba" });
    const after = el("img", { src: safeUrl(w.src), alt: (str(w.alt) || str(w.title)) + " — sonra" });
    const before = el("div", { class: "ba__before" }, el("img", { src: safeUrl(w.before), alt: (str(w.alt) || str(w.title)) + " — önce" }));
    const range = el("input", { type: "range", min: "0", max: "100", value: "50", "aria-label": "Önce / sonra karşılaştır" });
    range.addEventListener("input", () => box.style.setProperty("--p", range.value + "%"));
    box.append(after, before, el("span", { class: "ba__handle" }), el("span", { class: "ba__tag ba__tag--l", text: "Önce" }), el("span", { class: "ba__tag ba__tag--r", text: "Sonra" }), range);
    return box;
  }

  $("#lbClose").addEventListener("click", closeLb);
  $("#lbPrev").addEventListener("click", () => step(-1));
  $("#lbNext").addEventListener("click", () => step(1));
  lb.addEventListener("cancel", e => { e.preventDefault(); closeLb(); });
  lb.addEventListener("click", e => { if (e.target === lb || e.target === stage) closeLb(); });
  document.addEventListener("keydown", e => {
    if (!lb.open) return;
    if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "Escape") closeLb();
  });
  // kaydırma (swipe)
  let sx = 0, sy = 0, st = 0;
  stage.addEventListener("touchstart", e => { if (e.target.closest(".ba")) return; const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
  stage.addEventListener("touchend", e => {
    if (!st) return; const t = e.changedTouches[0]; const dx = t.clientX - sx, dy = t.clientY - sy; st = 0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.4) closeLb();
  }, { passive: true });

  function openFromHash() {
    const m = location.hash.match(/^#is-(.+)$/);
    if (!m) return;
    let id; try { id = decodeURIComponent(m[1]); } catch (e) { return; }
    const i = view.findIndex(w => w.id === id);
    if (i >= 0) openLb(i);
  }

  /* ---------- bölge (Aydın / Efeler) ---------- */
  // Yaklaşık ilçe merkezleri (enlem, boylam) — şematik harita için
  const GEO = {
    "Efeler": [37.848, 27.845], "İncirliova": [37.853, 27.724], "Köşk": [37.853, 28.050], "Germencik": [37.871, 27.602],
    "Koçarlı": [37.760, 27.703], "Çine": [37.612, 28.061], "Sultanhisar": [37.889, 28.157], "Nazilli": [37.913, 28.322],
    "Yenipazar": [37.823, 28.196], "Bozdoğan": [37.673, 28.311], "Karpuzlu": [37.558, 27.837], "Kuyucak": [37.913, 28.459],
    "Karacasu": [37.729, 28.604], "Buharkent": [37.963, 28.742], "Söke": [37.750, 27.410], "Kuşadası": [37.858, 27.261], "Didim": [37.375, 27.268],
  };
  // etiket konumları [dx, dy, hizalama] — çakışmasın diye elle ayarlı
  const LBL = { "Germencik": [-4, -12, "end"], "İncirliova": [0, 21, "middle"], "Koçarlı": [-10, 16, "end"], "Köşk": [0, 21, "middle"], "Sultanhisar": [0, -12, "middle"], "Nazilli": [-6, -11, "end"], "Kuyucak": [0, 20, "middle"], "Yenipazar": [10, 4, "start"], "Çine": [12, 4, "start"], "Bozdoğan": [10, 4, "start"], "Karpuzlu": [0, 20, "middle"], "Söke": [0, 20, "middle"], "Kuşadası": [10, 4, "start"], "Didim": [10, 4, "start"], "Karacasu": [0, 20, "middle"], "Buharkent": [-8, 4, "end"] };
  const trKey = t => str(t).toLocaleLowerCase("tr").replace(/\s*(mahallesi|mah\.?|ilçesi)$/,"").replace(/[^a-zçğıöşü0-9]/g, "");
  function region() {
    const r = D.site.region || {};
    return { title: str(r.title), intro: str(r.intro), neighborhoods: arr(r.neighborhoods).map(str).filter(Boolean), near: arr(r.near).map(str).filter(Boolean), wide: arr(r.wide).map(str).filter(Boolean), nearNote: str(r.nearNote) || "Aynı hafta ölçü", wideNote: str(r.wideNote) || "Randevuyla" };
  }
  function renderRegion() {
    const R = region();
    const sec = $("#bolge");
    if (!R.neighborhoods.length && !R.near.length && !R.wide.length) { sec.hidden = true; $$('.nav a[href="#bolge"]').forEach(a => (a.hidden = true)); return; }
    // katmanlar
    const tiers = $("#tiers"); tiers.textContent = "";
    const tier = (cls, title, note, list) => tiers.append(el("li", { class: "tier tier--" + cls },
      el("span", { class: "tier__dot", "aria-hidden": "true" }),
      el("div", null, el("p", { class: "tier__head" }, el("b", { text: title }), el("span", { text: note })), el("p", { class: "tier__list", text: list }))));
    if (R.neighborhoods.length) tier("c", "Efeler merkez", "Aynı gün ölçü", `${R.neighborhoods.length} mahalle — ${R.neighborhoods.slice(0, 5).join(", ")}…`);
    if (R.near.length) tier("n", "Yakın ilçeler", R.nearNote, R.near.join(", "));
    if (R.wide.length) tier("w", "Aydın il geneli", R.wideNote, R.wide.join(", "));
    // mahalleler
    const ul = $("#hoods"); ul.textContent = "";
    R.neighborhoods.forEach((n, k) => ul.append(el("li", { class: k === 0 ? "is-main" : null, "data-k": trKey(n) }, n)));
    // arama
    const dl = $("#whereList"); dl.textContent = "";
    [...R.neighborhoods.map(n => n + (n === "Efeler" ? " Mahallesi" : "")), ...R.near, ...R.wide].forEach(v => dl.append(el("option", { value: v })));
    // harita
    drawMap(R);
  }
  function answerWhere(q) {
    const R = region(), k = trKey(q), out = $("#whereOut");
    out.className = "where__out";
    $$("#hoods li").forEach(li => li.classList.toggle("is-hit", !!k && li.dataset.k === k));
    $$("#regMap .d").forEach(g => g.classList.toggle("is-hit", !!k && g.dataset.k === k));
    if (k.length < 2) { out.textContent = ""; return; }
    const find = list => list.find(n => trKey(n) === k) || list.find(n => trKey(n).startsWith(k));
    let m;
    if ((m = find(R.neighborhoods))) { out.classList.add("is-c"); out.textContent = `✓ ${m}${m === "Efeler" ? " Mahallesi" : ""}: Efeler merkezdeyiz — aynı gün ölçüye geliyoruz.`; }
    else if (trKey("efeler").startsWith(k)) { out.classList.add("is-c"); out.textContent = "✓ Efeler: merkez ilçemiz — aynı gün ölçü."; }
    else if ((m = find(R.near))) { out.classList.add("is-n"); out.textContent = `✓ ${m}: yakın ilçe — ${R.nearNote.toLocaleLowerCase("tr")}.`; }
    else if ((m = find(R.wide))) { out.classList.add("is-w"); out.textContent = `✓ ${m}: Aydın il geneli — ${R.wideNote.toLocaleLowerCase("tr")}.`; }
    else { out.classList.add("is-x"); out.textContent = "Listede yok ama yazın; uygun günü birlikte bakalım."; }
  }
  const whereIn = $("#whereIn");
  whereIn.addEventListener("input", () => answerWhere(whereIn.value));
  function drawMap(R) {
    const svg = $("#regMap"), NS = "http://www.w3.org/2000/svg";
    const mk = (t, a, txt) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); if (txt) n.textContent = txt; return n; };
    svg.textContent = "";
    // izdüşüm: km tabanlı (1° boylam ≈ 88 km, 1° enlem ≈ 111 km)
    const lon0 = 27.17, lat0 = 38.03, k = 3.95;
    const P = ([la, lo]) => [30 + (lo - lon0) * 88 * k, 22 + (lat0 - la) * 111 * k];
    const C = P(GEO.Efeler);
    const defs = mk("defs", {});
    const pat = mk("pattern", { id: "g", width: 24, height: 24, patternUnits: "userSpaceOnUse" });
    pat.append(mk("path", { d: "M24 0H0v24", fill: "none", stroke: "rgba(245,197,24,.09)" }));
    defs.append(pat); svg.append(defs);
    svg.append(mk("rect", { width: 600, height: 380, fill: "url(#g)" }));
    // deniz kıyısı ipucu (batı)
    svg.append(mk("path", { class: "sea", d: "M0 0H42C30 60 60 90 34 140S10 230 30 300S6 360 18 380H0Z" }));
    svg.append(mk("text", { class: "sea__t", x: 12, y: 210, transform: "rotate(-90 12 210)" }, "EGE DENİZİ"));
    // halkalar
    [[25, "25 km"], [60, "60 km"]].forEach(([km, t], i) => {
      svg.append(mk("circle", { class: "ring ring--" + i, cx: C[0], cy: C[1], r: km * k }));
      svg.append(mk("text", { class: "ring__t", x: C[0] + km * k * .71 + 4, y: C[1] - km * k * .71 - 4 }, t));
    });
    // çizgiler ve noktalar
    const tierOf = n => (n === "Efeler" ? "c" : R.near.includes(n) ? "n" : R.wide.includes(n) ? "w" : "");
    const names = Object.keys(GEO).filter(n => tierOf(n));
    names.forEach(n => { if (tierOf(n) === "n") { const p = P(GEO[n]); svg.append(mk("line", { class: "link", x1: C[0], y1: C[1], x2: p[0], y2: p[1] })); } });
    names.filter(n => n !== "Efeler").forEach(n => {
      const t = tierOf(n), [x, y] = P(GEO[n]);
      const g = mk("g", { class: "d d--" + t, "data-k": trKey(n), tabindex: 0 });
      g.append(mk("circle", { cx: x, cy: y, r: t === "n" ? 6 : 4.5 }));
      const o = LBL[n] || [0, -11, "middle"];
      g.append(mk("text", { x: x + o[0], y: y + o[1], "text-anchor": o[2] }, n));
      g.addEventListener("click", () => { whereIn.value = n; answerWhere(n); });
      svg.append(g);
    });
    const ge = mk("g", { class: "d d--c", "data-k": "efeler", tabindex: 0 });
    ge.append(mk("circle", { class: "pulse", cx: C[0], cy: C[1], r: 12 }));
    ge.append(mk("circle", { cx: C[0], cy: C[1], r: 11 }));
    ge.append(mk("path", { class: "tick", d: `M${C[0]} ${C[1] - 13}V${C[1] - 24}` }));
    ge.append(mk("rect", { x: C[0] - 44, y: C[1] - 50, width: 88, height: 26, rx: 3 }));
    ge.append(mk("text", { x: C[0], y: C[1] - 31, "text-anchor": "middle" }, "EFELER"));
    ge.addEventListener("click", () => { whereIn.value = "Efeler"; answerWhere("Efeler"); });
    svg.append(ge);
  }

  /* ---------- hizmetler / süreç / vaat ---------- */
  function renderServices() {
    const box = $("#services"); box.textContent = "";
    const keyOf = t => { const s = str(t).toLocaleLowerCase("tr"); return s.startsWith("kap") ? "kapi" : s.startsWith("dol") ? "dolap" : s.startsWith("tes") ? "tesisat" : ""; };
    arr(D.site.services).forEach(s => {
      if (!s || !str(s.title)) return;
      const k = keyOf(s.title);
      const ic = { kapi: "i-door", dolap: "i-cabinet", tesisat: "i-pipe" }[k] || "i-ruler";
      const n = el("article", { class: "svc rv" },
        el("div", { class: "svc__top" }, el("span", { class: "svc__ic" }, icon(ic)), el("span", { class: "svc__no", "aria-hidden": "true" })),
        el("h3", { class: "display svc__title", text: str(s.title) }),
        str(s.desc) ? el("p", { class: "svc__desc", text: str(s.desc) }) : null,
        arr(s.items).length ? el("ul", null, arr(s.items).map(str).filter(Boolean).map(t => el("li", { text: t }))) : null);
      if (k && works.some(w => w.category === k)) n.append(el("a", { class: "svc__link", href: "#isler", onclick: () => { const b = $(`.chip-btn[data-f="${k}"]`); if (b) b.click(); } }, `${str(s.title)} işlerini gör`, icon("i-arrow")));
      box.append(n);
    });
  }
  function renderSteps() {
    const ol = $("#steps"); ol.textContent = "";
    arr(D.site.steps).forEach(s => {
      if (!s || !str(s.title)) return;
      ol.append(el("li", { class: "step rv" }, el("span", { class: "step__no", "aria-hidden": "true" }), el("h3", { class: "display step__title", text: str(s.title) }), el("p", { text: str(s.text) })));
    });
    $("#surec").hidden = !ol.children.length;
  }
  function renderPromise() {
    const p = D.site.promise || {};
    const line = $(".promise__line");
    const t = str(p.line);
    if (t) {
      // İlk cümleyi sarı vurgula
      const m = t.match(/^(.+?[.!?])\s+(.+)$/);
      line.textContent = "";
      if (m) line.append(el("em", { text: m[1] }), " " + m[2]); else line.textContent = t;
    }
    $(".promise").hidden = !t;
  }
  function renderQuotes() {
    const list = arr(D.testimonials).filter(q => q && str(q.text));
    const box = $("#quotes"); box.textContent = "";
    list.forEach(q => box.append(el("figure", { class: "quote rv" }, el("blockquote", { text: str(q.text) }), el("figcaption", null, el("b", { text: str(q.name) || "Müşterimiz" }), str(q.job) ? el("span", { text: str(q.job) }) : null))));
    $("#yorumlar").hidden = !list.length;
    $$('[data-needs="testimonials"]').forEach(a => (a.hidden = !list.length));
  }
  function renderFaq() {
    const list = arr(D.faq).filter(f => f && str(f.q) && str(f.a));
    const box = $("#faq"); box.textContent = "";
    list.forEach((f, i) => box.append(el("details", { open: i === 0 }, el("summary", { text: str(f.q) }), el("p", { text: str(f.a) }))));
    $("#sss").hidden = !list.length;
    $$('[data-needs="faq"]').forEach(a => (a.hidden = !list.length));
  }

  /* ---------- iletişim ---------- */
  function waLink(text) {
    const n = digits(D.contact.whatsapp || D.contact.phone).replace(/^\+/, "");
    if (!n) return "";
    return `https://wa.me/${n}?text=${encodeURIComponent(text || str(D.contact.whatsappText) || "Merhaba")}`;
  }
  function renderContact() {
    const c = D.contact, tel = digits(c.phone), wa = waLink();
    $$("[data-tel]").forEach(a => { if (tel) a.href = "tel:" + tel; else a.hidden = true; });
    $$("[data-wa]").forEach(a => { if (wa) { a.href = wa; a.target = "_blank"; a.rel = "noopener"; } });
    const ul = $("#cinfo"); ul.textContent = "";
    const row = (ic, label, val, href) => el("li", null, el(href ? "a" : "div", href ? { href, target: href.startsWith("http") ? "_blank" : null, rel: href.startsWith("http") ? "noopener" : null } : null, icon(ic), el("span", null, el("small", { text: label }), el("strong", { text: val }))));
    if (tel) ul.append(row("i-phone", "Telefon", str(c.phoneDisplay) || str(c.phone), "tel:" + tel));
    if (wa) ul.append(row("i-wa", "WhatsApp", "Mesaj gönderin", wa));
    const ig = safeUrl(c.instagram);
    if (ig) { ul.append(row("i-ig", "Instagram", "@" + (str(c.instagramHandle) || ig.split("/").filter(Boolean).pop()), ig)); const f = $("#footIg"); f.href = ig; f.hidden = false; }
    if (str(c.area)) ul.append(row("i-pin", "Bölge", str(c.area)));
    if (str(c.hours)) ul.append(row("i-clock", "Çalışma saatleri", str(c.hours)));
    const areas = $("#areas"); areas.textContent = "";
    const R = region();
    ["Efeler", ...R.near, ...R.wide].forEach((a, k) => areas.append(el("li", { class: k === 0 ? "is-main" : k <= R.near.length ? "is-near" : "", text: a })));
    areas.parentElement.hidden = !areas.children.length;
  }

  $("#qform").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.currentTarget, err = $("#qerr");
    const ad = str(f.ad.value), semt = str(f.semt.value), not = str(f.not.value);
    const isler = $$('input[name="is"]:checked', f).map(i => i.value);
    f.ad.classList.toggle("is-bad", !ad);
    if (!ad) { err.textContent = "Lütfen adınızı yazın."; err.hidden = false; f.ad.focus(); return; }
    if (!isler.length && !not) { err.textContent = "Hangi iş için yazdığınızı seçin ya da kısaca anlatın."; err.hidden = false; return; }
    err.hidden = true;
    const msg = [`Merhaba ${str(D.brand.name) || "LİNA"},`, `Ben ${ad}${semt ? " (" + semt + ")" : ""}.`, isler.length ? `İş: ${isler.join(", ")}` : "", not ? `Not: ${not}` : "", "Ölçü ve fiyat almak istiyorum."].filter(Boolean).join("\n");
    const url = waLink(msg);
    if (!url) { err.textContent = "WhatsApp numarası tanımlı değil, lütfen telefonla arayın."; err.hidden = false; return; }
    // Telefonda doğrudan WhatsApp uygulamasını açar; açılır pencere engelleyicisine takılmaz
    const a = el("a", { href: url, target: "_blank", rel: "noopener" }); document.body.append(a); a.click(); a.remove();
  });

  /* ---------- meta / SEO ---------- */
  function renderMeta() {
    const s = D.site, c = D.contact;
    if (str(s.seoTitle)) document.title = str(s.seoTitle);
    const desc = str(s.seoDescription);
    if (desc) { const m = $('meta[name="description"]'); if (m) m.content = desc; }
    const ld = { "@context": "https://schema.org", "@type": "HomeAndConstructionBusiness", name: str(D.brand.name) || "LİNA", description: desc || undefined, telephone: str(c.phone) || undefined, address: { "@type": "PostalAddress", addressLocality: "Efeler", addressRegion: "Aydın", addressCountry: "TR" }, areaServed: ["Efeler", ...region().near, ...region().wide].map(n => ({ "@type": "City", name: n + ", Aydın" })), sameAs: safeUrl(c.instagram) ? [safeUrl(c.instagram)] : undefined, url: str(s.siteUrl) || location.href.split("#")[0] };
    $("#ld").textContent = JSON.stringify(ld);
    $("#year").textContent = new Date().getFullYear();
  }

  /* ---------- etkileşim ---------- */
  function setupReveal() {
    const items = $$(".rv");
    if (!("IntersectionObserver" in window)) { items.forEach(n => n.classList.add("is-in")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    items.forEach(n => io.observe(n));
  }

  // menü
  const menuBtn = $(".menu-btn"), nav = $("#nav");
  function setMenu(open) {
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Menüyü kapat" : "Menüyü aç");
    nav.classList.toggle("is-open", open);
    document.body.classList.toggle("menu-open", open);
  }
  menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("is-open")) setMenu(false); });
  matchMedia("(min-width: 901px)").addEventListener?.("change", e => { if (e.matches) setMenu(false); });

  // kaydırma: başlık çizgisi, mobil çubuk, aktif menü
  const top = $("#top"), mbar = $("#mbar"), fab = $("#fab"), contact = $("#iletisim");
  let ticking = false;
  function onScroll() {
    ticking = false;
    const y = window.scrollY;
    top.classList.toggle("is-scrolled", y > 8);
    const cr = contact.getBoundingClientRect();
    mbar.classList.toggle("is-on", y > 520 && cr.top > window.innerHeight * .6);
    fab.classList.toggle("is-on", y > 700 && cr.top > window.innerHeight * .5);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    top.style.setProperty("--sp", max > 0 ? Math.min(1, y / max).toFixed(4) : 0);
  }
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  if ("IntersectionObserver" in window) {
    const links = new Map($$(".nav a").map(a => [a.getAttribute("href").slice(1), a]));
    const spy = new IntersectionObserver(es => es.forEach(e => {
      const a = links.get(e.target.id); if (!a) return;
      if (e.isIntersecting) { links.forEach(x => x.classList.remove("is-active")); a.classList.add("is-active"); }
    }), { rootMargin: "-45% 0px -50% 0px" });
    links.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }
})();
