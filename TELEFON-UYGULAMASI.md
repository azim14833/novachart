# NovaChart'i telefon uygulaması yapma — 3 yol

Uygulama zaten tam bir PWA'dır (manifest, service worker, ikonlar, çevrimdışı açılış). Telefonda "gerçek uygulama" hâline getirmek için aşağıdaki yollardan birini seçin.

---

## Yol 1 — En kolay: tarayıcıdan yükle (PWA) ⭐

Uygulamanın bir https adresi olması gerekir. Ücretsiz ve en hızlı yöntem:

1. `novachart.html`, `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png`, `screenshot-*.png` dosyalarını bir klasöre koyun.
2. `novachart.html` dosyasının adını `index.html` yapın (ya da `index.html` kopyasını kullanın).
3. Klasörü ücretsiz bir servise sürükleyip bırakın:
   - **Netlify Drop** (netlify.com/drop) — sürükle-bırak, 10 saniye, hesap gerekir
   - **Cloudflare Pages** (pages.cloudflare.com) — ücretsiz, hızlı
   - **GitHub Pages** — bir repoya yükleyip Pages açın
4. Verdiğiniz adresi telefondan Chrome/Safari ile açın.
5. Menüden **"Uygulamayı yükle"** / **"Ana ekrana ekle"** seçin.

Sonuç: ana ekranda ikonu olan, tam ekran açılan, çevrimdışı çalışan uygulama. Android'de Chrome yükleme bandını, iOS'ta Safari "Ana Ekrana Ekle"yi kullanır.

> Not: gerçek Binance/Finnhub verisi için uygulamanın açıldığı ortamda internet gerekir; çevrimdışıyken arayüz ve son kayıtlı fiyatlar açılır.

---

## Yol 2 — Android APK: PWABuilder ile

https://www.pwabuilder.com adresine gidin:

1. Yol 1'de yayınladığınız adresi girin, **Start** deyin.
2. Rapor tüm PWA denetimlerini geçmelidir (installable, manifest, service worker — hepsi hazır).
3. **Package for stores → Android** seçin.
4. **Package ID**: `com.novachart.terminal`, **App name**: NovaChart yazın.
5. APK indirin → telefona aktarıp kurun (bilinmeyen kaynaklara izin vermeniz gerekir).
6. Play Store'a yüklemek isterseniz aynı sitesinden **Google Play (AAB)** paketi alabilirsiniz.

Sonuç: bağımsız `.apk` dosyası — telefonunuzda NovaChart, mağazadan inmiş gibi çalışır.

---

## Yol 3 — Gelişmiş: Capacitor ile yerel proje ✅ hazır

Bu klasörde çalışan bir Capacitor projesi hazır: **`apk/`** (NovaChart.apk bununla üretildi).

Yeniden derlemek için:

```bash
cd apk
# web dosyalarını güncelledikten sonra:
#   apk/www/index.html  ← novachart.html dosyasının son sürümü olmalı
npx cap sync android
cd android
.\gradlew assembleDebug
# sonuç: android\app\build\outputs\apk\debug\app-debug.apk
```

Gereksinimler (bu bilgisayarda kurulu): Java, Android SDK (platform 34/35), `ANDROID_HOME` ortam değişkeni veya `android/local.properties` içinde `sdk.dir`.

> Not: derlenen APK **debug imzalıdır** — telefona doğrudan kurulur. Google Play'e yüklemek için release anahtarla imzalayın: `gradlew assembleRelease` + keystore (Capacitor belgeleri: Signing APK).

## Öneriler

## Push bildirimleri (sayfa kapalıyken alarmlar)

Uygulama kapalıyken bile fiyat/RSI alarmları cihazınıza bildirim olarak gelir (Web Push). Kurulum:

1. **Sunucu:** Cloudflare Worker kurulu olmalı (README'deki adımlar).
2. **VAPID anahtarları üretin** (bilgisayarınızda, bir kez):
   ```bash
   node make-vapid.js
   ```
   Çıkan iki değeri sunucuya gizli değer olarak tanımlayın:
   ```bash
   wrangler secret put VAPID_PUBLIC
   wrangler secret put VAPID_PRIVATE
   ```
3. **Telefonda:** NovaChart → **Alarmlar** sekmesi → **"Push bildirimlerini aç"** → bildirim iznini onaylayın.

Hepsi bu. Alarm kuralı tetiklendiğinde (örn. "BTCUSD fiyat > 100000") telefonunuzda bildirim belirir; bildirime dokununca uygulama açılır. Telegram/ntfy bildirimleri de aynı anda çalışmaya devam eder.

> Push, kurulu uygulamada (PWA) ya da https adresinde açıkken çalışır; bildirimler Chrome/Android ve masaüstü Chrome/Edge/Firefox'ta sayfa kapalıyken de iletilir. iOS'ta Safari 16.4+ ile kurulan PWA'lar push alır.

## Öneriler

- **En hızlı sonuç** için Yol 1'i, **APK dosyası** istiyorsanız Yol 2'yi kullanın.
- Uygulama kısayolları: Android'de ikona basılı tutunca Grafik / Portföy / Alarmlar / Tarayıcı kısayolları çıkar.
- **Push bildirimleri:** sayfa kapalıyken alarmlar cihazınıza bildirim olarak gelir (kurulum: `make-vapid.js` + TELEFON-UYGULAMASI.md).
- **Telegram/ntfy:** aynı alarmlar isteğe bağlı Telegram ya da ntfy üzerinden de gönderilir.
