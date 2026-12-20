/* LİNA — panel girişi / ilk şifre kurulumu */
const form = document.getElementById("gate-form");
const pass = document.getElementById("password");
const repeat = document.getElementById("repeat");
const repeatField = document.getElementById("repeat-field");
const status = document.getElementById("gate-status");
const submit = document.getElementById("gate-submit");
const eyebrow = document.getElementById("gate-eyebrow");
const title = document.getElementById("gate-title");
const note = document.getElementById("gate-note");
const passLabel = document.getElementById("pass-label");

let configured = true;

/* Sunucu yalnızca yerel makinede/LAN'da beklenir; statik barındırmada
   giriş mümkün değildir (GitHub Pages gibi). */
function hostHasServer() {
  const host = location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return true;
  if (/^(10|127)\./.test(host) || /^192\.168\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  return host.endsWith(".local");
}

function paintStaticNotice() {
  document.documentElement.dataset.mode = "static";
  eyebrow.textContent = "Bilgi";
  title.textContent = "Panel burada çalışmaz";
  note.textContent = "Yönetim paneli yalnızca siteyi kendi bilgisayarınızda yayınlarken (panel.py) çalışır. " +
    "Bu adres statik bir site olduğu için şifre girişi ve dosya yükleme kapalıdır.";
  form.hidden = true;
  const back = document.querySelector(".gate__back");
  if (back) back.textContent = "← Siteye dön";
}

async function readSession() {
  if (/^https?:$/.test(location.protocol) && !hostHasServer()) {
    paintStaticNotice();
    return;
  }
  try {
    const res = await fetch("/api/session", { cache: "no-store" });
    if (!res.ok) throw new Error("no api");
    const data = await res.json();
    configured = Boolean(data.configured);
    if (data.authenticated) {
      location.replace("/panel.html");
      return;
    }
  } catch (_) {
    paintStaticNotice();
    return;
  }
  paint();
}

function paint() {
  if (configured) return;
  document.documentElement.dataset.mode = "setup";
  eyebrow.textContent = "İlk kurulum";
  title.textContent = "Panel şifresi belirle";
  note.textContent = "Bu şifreyle panele gireceksiniz. En az 6 karakter kullanın. Şifreyi bir yere not edin; unutursanız assets/data/admin.json dosyasını silerek sıfırlayabilirsiniz.";
  passLabel.textContent = "Yeni şifre";
  pass.setAttribute("autocomplete", "new-password");
  repeatField.hidden = false;
  repeat.required = true;
  submit.textContent = "Şifreyi kaydet ve gir";
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  status.textContent = "";
  const password = pass.value;
  const again = repeat.value;

  if (!password) {
    status.textContent = "Şifre boş olamaz.";
    pass.focus();
    return;
  }

  if (!configured) {
    if (password.length < 6) {
      status.textContent = "Şifre en az 6 karakter olmalı.";
      pass.focus();
      return;
    }
    if (password !== again) {
      status.textContent = "Şifreler birbirini tutmuyor.";
      repeat.focus();
      return;
    }
  }

  submit.disabled = true;
  status.textContent = "Kontrol ediliyor…";

  try {
    const endpoint = configured ? "/api/login" : "/api/setup";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      status.textContent = data.error || "Giriş yapılamadı.";
      pass.select();
      return;
    }

    status.textContent = "Giriş başarılı, yönlendiriliyor…";
    location.replace("/panel.html");
  } catch (err) {
    status.textContent = "Sunucuya ulaşılamadı. panel.py çalışıyor mu?";
  } finally {
    submit.disabled = false;
  }
});

readSession();
