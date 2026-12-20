# LİNA — Aydın Efeler kapı, dolap ve tesisat portföy sitesi

Tek başına çalışan statik site + şifreli yönetim paneli. Sunucu, Python veya veritabanı gerekmez; **GitHub Pages** üzerinde ücretsiz çalışır.

## 1. GitHub'a yükleme (bir kez)

1. github.com → **New repository** → ad: `lina-yapi` → **Public** → Create.
2. **Add file → Upload files** → bu klasörün **içindeki her şeyi** sürükleyin (`index.html` deponun en üstünde olmalı, alt klasörde değil). Gizli dosyalar (`.nojekyll`) görünmüyorsa sorun değil.
3. **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save.**
4. 1–2 dakika sonra site açılır: `https://KULLANICI-ADI.github.io/lina-yapi/`

## 2. Panel kurulumu (her cihazda bir kez)

Panel 6 haneli sabit şifreyle açılır (şifre bu depoda yazmaz; değiştirmek için `assets/js/panel.js` içindeki `PIN_HASH` güncellenir).

1. Sitenin en altındaki **Yönetim** bağlantısına ya da `…/lina-yapi/panel.html` adresine gidin, şifreyi girin.
2. İlk girişte GitHub bağlantısı istenir. Kullanıcı adı ve depo adı GitHub Pages adresinden otomatik dolar.
3. **Erişim anahtarı (token):** <https://github.com/settings/personal-access-tokens/new>
   - *Repository access* → **Only select repositories** → `lina-yapi`
   - *Permissions → Repository* → **Contents: Read and write** (isteğe bağlı **Pages: Read**: yayın durumunu gösterir)
   - **Generate token** → kopyalayıp panele yapıştırın.
4. Anahtar bu cihazda panel şifresiyle şifrelenir (AES-256). Sonraki girişlerde sadece şifre sorulur.

Telefonda da aynı adımları bir kez yapın. Asıl koruma GitHub anahtarıdır: anahtar kurulmamış bir cihazda şifreyi bilen biri bile siteyi değiştiremez.

## 3. Kullanım

| Sekme | Ne yapılır |
|---|---|
| **İşler** | Fotoğraf/video ekle, düzenle, sırala, sil. Fotoğraflar otomatik küçültülür (2000 px + küçük önizleme). Videoya kapak otomatik üretilir. İsteğe bağlı “önce” fotoğrafı → sitede kaydırmalı önce/sonra. |
| **Site metinleri** | Başlık, açıklama, kapak fotoğrafı, söz bandı, Google başlığı/açıklaması. |
| **Hizmet & süreç** | Hizmet kartları, adımlar, hizmet bölgesi (Efeler mahalleleri, yakın ilçeler, il geneli — sitedeki Aydın haritası ve arama bunları kullanır). |
| **Yorum & S.S.S.** | Müşteri yorumları (yoksa bölüm gizlenir), sık sorulanlar. |
| **İletişim** | Telefon, WhatsApp, Instagram, saatler. |
| **Ayarlar** | Yedek indir/yükle, cihaz bağlantısını sil. |

Değişiklikler önce panelde birikir; **Yayınla** deyince tek seferde GitHub'a kaydedilir ve site 1–2 dakika içinde güncellenir.

**Video:** MP4 önerilir, en fazla 70 MB (GitHub sınırı). Uzun videoları telefonda kırpın ya da 1080p çekin.

## 4. Yayına almadan önce

- [ ] İletişim sekmesinde **gerçek telefon/WhatsApp numarası** (şu an 0555 000 00 00 örnek)
- [ ] Hero’daki “2 yıl işçilik garantisi”, S.S.S. cevapları gibi taahhütleri kendi koşullarınıza göre düzeltin
- [ ] Kendi işlerinizi ekleyip **örnek çizimleri kaldırın** (panel uyarır)
- [ ] Müşteri yorumlarını yalnızca gerçek müşterilerin izniyle ekleyin
- [ ] Site metinleri → **Site adresi** alanına GitHub Pages adresini yazın

## Dosya yapısı

```
index.html            Site
panel.html            Yönetim paneli (arama motorlarına kapalı)
404.html              Bulunamadı sayfası
assets/data/content.json   Tüm içerik (panel yazar)
assets/data/content.js     Aynı içerik; site dosyadan (çift tıkla) açılınca kullanılır
assets/media/         Panelden yüklenen fotoğraf/videolar
assets/img/           Örnek çizimler, ikonlar, paylaşım görseli
assets/fonts/         Yerel yazı tipleri (Türkçe karakterli)
```

Not: WhatsApp/Facebook önizlemesi için `index.html` içindeki `og:image` değerini tam adresle değiştirebilirsiniz: `https://KULLANICI-ADI.github.io/lina-yapi/assets/img/og-kapak.jpg`
