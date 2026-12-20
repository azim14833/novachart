# LİNA — yapı sitesi + şifreli yönetim paneli

Kapı, dolap ve tesisat işleri için tek sayfalık site ve içeriği yönetmek için şifreli panel.

```
lina-yapi/
├─ index.html            site
├─ panel.html            yönetim paneli (şifre gerekir)
├─ login.html            giriş / ilk şifre kurulumu
├─ panel.py              yerel sunucu + şifre + yükleme API'si
├─ site.webmanifest      telefona ekleme
├─ robots.txt            arama motoru kuralları (panel kapalı)
├─ .nojekyll             GitHub Pages: dosyalar olduğu gibi yayınlanır
├─ .gitignore            sunucu/sır/geçici dosyalar repoya girmez
├─ README.md
└─ assets/
   ├─ css/style.css      site görünümü
   ├─ css/panel.css      panel görünümü
   ├─ css/login.css      giriş ekranı
   ├─ js/site.js         galeri, filtre, görüntüleyici, yorumlar, S.S.S.
   ├─ js/panel.js        panel işlemleri
   ├─ js/login.js        giriş / şifre kurulumu
   ├─ data/content.json  tüm içerik
   ├─ data/admin.json    şifre özeti (otomatik oluşur, gizli)
   ├─ img/               fotoğraflar, video kapakları, simgeler
   └─ video/             videolar
```

## Başlatma

```bash
cd lina-yapi
python panel.py
```

- Site: <http://localhost:8777/>
- Panel: <http://localhost:8777/panel.html>
- Giriş: <http://localhost:8777/login.html>

### Telefondan açmak

Telefon ve bilgisayar aynı Wi-Fi'deyken sunucuyu şu şekilde başlatın:

```bash
python panel.py --lan
```

Konsolda telefon adresi yazar, örneğin:

```
Site  http://192.168.1.10:8777/
Panel http://192.168.1.10:8777/panel.html
```

Bu adresi telefonun tarayıcısına yazın. (Windows güvenlik duvarı ilk seferde izin sorarsa "Özel ağlar" için izin verin.) `--lan` olmadan sunucu yalnızca kendi bilgisayarınızdan açılır.

### Telefonda yapılan düzeltmeler

- Giriş alanları 16 px (iOS'ta dokununca sayfa büyümesi olmaz).
- Tüm düğme, sekme, menü ve SSS satırları en az 44–48 px dokunma alanı.
- Tam ekran görüntüleyici `100dvh` kullanır (adres çubuğu açılınca taşmaz), fotoğraf/video ekrana sığar.
- Görüntüleyici açıkken arka plan `position: fixed` ile kilitlenir; kapanınca aynı yere döner.
- Yatay telefonda (yükseklik ≤ 560 px) alt WhatsApp düğmesi gizlenir, görüntüleyici sıkışır.
- Ekran dönünce veya klavye açılınca menü kendiliğinden kapanır.
- Panelde satır sürükleme yerine ↑ ↓ düğmeleri kullanılır (kaydırmayı bozmasın diye).
- `env(safe-area-inset-*)` ile çentikli ekranlarda içerik güvenli alanda kalır.

## Şifre

- Panel ilk kez açıldığında **şifre belirleme ekranı** gelir (en az 6 karakter).
- Şifre düz metin olarak saklanmaz: PBKDF2-SHA256, 260.000 tur, rastgele tuz ile `assets/data/admin.json` içinde tutulur.
- Giriş 12 saat geçerlidir; `Çıkış` düğmesiyle hemen kapatılır.
- 2 dakikada 8 hatalı denemeden sonra giriş geçici olarak kilitlenir.
- Şifreyi **panel > Hesap** bölümünden değiştirebilirsiniz. Değişince diğer cihazlardaki oturumlar kapanır.
- **Şifreyi unuttuysanız:** `assets/data/admin.json` dosyasını silin, sunucuyu yeniden başlatın; ilk kurulum ekranı geri gelir. İçerik (`content.json`) silinmez.

Panel sayfası, giriş yapılmadan açılamaz; içerik ve yükleme adresleri de oturum yoksa 401 döner. `admin.json`, yedekler, `.py` dosyaları ve kaynak klasörler HTTP üzerinden okunamaz; klasör listesi kapalıdır.

## Panelden neler yapılır

**İşler**
- *Yeni iş ekle* → fotoğraf veya video seç, kategori/başlık/yer/açıklama gir, kaydet.
- **Çoklu fotoğraf yükleme:** birden fazla dosya seçin; her biri ayrı iş olarak eklenir, başlığı dosya adından gelir.
- **Otomatik küçültme:** fotoğraflar 2200 px'e indirilip sıkıştırılır (en fazla 20 MB giriş).
- **Panodan yapıştırma:** `Ctrl + V`.
- **Video:** MP4/WEBM/MOV (en fazla 300 MB); kapak görseli tarayıcıda otomatik alınır.
- **Sıralama:** satırları sürükleyin ya da ↑ ↓. **Arama:** liste üstündeki kutu.
- **Silme:** kayıt önce kaydedilir, dosya sonra diskten kaldırılır. Aynı dosya başka bir işte kullanılıyorsa silinmez.

**Site metinleri** (sekmeli)
- Genel: üst etiket, ana başlık (satır satır, en son satır sarı vurgulu), giriş yazısı, alt şerit maddeleri, semtler.
- **Kapak fotoğrafı:** sayfanın en üstündeki büyük görsel panelden değiştirilir. Boş bırakılırsa hazır çizim kullanılır.
- Hizmetler: 3 hizmetin başlığı, açıklaması ve madde listesi.
- Süreç: 3 adımın başlığı ve açıklaması.
- Vaat: büyük cümle, alt açıklama, alt bilgi cümlesi.

**Diğer**
- İletişim bilgileri (telefon, WhatsApp, Instagram, saatler, açılış mesajı) tek yerden.
- Müşteri yorumları ve S.S.S. — ekle/sil; boşsa bölüm sitede gizlenir (menü bağlantısı da gizlenir).
- Yedek indir / geri yükle (`content.json.bak` her kayıtta tutulur).
- `Ctrl + S` aktif formu kaydeder.

## Sitede neler var

- Ölçü şeridi ilerleme göstergesi, keskin köşeli atölye estetiği, sarı vurgu.
- Türkçe harfler (Ö, Ü, İ, Ç, Ş) için dar ve noktaları kesilmeyen başlık yazı tipi.
- Kategori filtreleri sayaçlarla; 12 kolonlu, ritmi bozulmuş galeri ızgarası.
- Görüntüleyici: tam ekran, klavye okları, mobilde kaydırma, küçük resim şeridi, yakınlaştırma.
- Her işin paylaşılabilir bağlantısı (`/#is-w2`) ve *Kopyala* düğmesi.
- Yorumlar, S.S.S., semtler, süreç, vaat bölümleri panelden beslenir.
- İşletme + FAQ yapısal verisi (JSON-LD), paylaşım kapak görseli (`og-kapak.png`), web manifest.
- Klavye ile tam gezinme, görünür odak, `prefers-reduced-motion` desteği.

## Elle düzenleme

`assets/data/content.json` beş bölümden oluşur:

```json
{
  "contact": { "phone": "...", "phoneDisplay": "...", "whatsapp": "...", "instagram": "...", "area": "...", "hours": "...", "whatsappText": "..." },
  "site": {
    "eyebrow": "Kapı / Dolap / Tesisat",
    "heroLines": ["Ölçüyü alırız.", "Atölyede yaparız.", "Yerinde takarız."],
    "lead": "...", "assure": ["...", "..."], "areas": ["Kadıköy"],
    "services": [{ "title": "Kapı", "desc": "...", "items": ["..."] }],
    "steps": [{ "title": "Ölçü", "text": "..." }],
    "promise": { "line": "...", "sub": "..." },
    "footerClaim": "...",
    "heroImage": "assets/img/kapak.jpg",
    "heroCaption": "Son iş — Meşe iç kapı, Beşiktaş"
  },
  "testimonials": [{ "name": "Elif K.", "job": "Mutfak · Kadıköy", "text": "..." }],
  "faq": [{ "q": "...", "a": "..." }],
  "works": [...]
}
```

İş kaydı:

```json
{
  "id": "w1",
  "category": "dolap",
  "media": "photo",
  "src": "assets/img/mutfak.jpg",
  "poster": "",
  "ratio": "4 / 3",
  "title": "Mutfak dolabı",
  "place": "Kadıköy",
  "detail": "MDF gövde, mat kapak, kuvars tezgah.",
  "alt": "Mutfak dolabı"
}
```

- `category`: `kapi` · `dolap` · `tesisat`
- `media`: `photo` · `video`
- `poster`: yalnızca video kapağı
- `ratio`: `"4 / 3"`, `"16 / 9"`, `"3 / 2"`, `"1 / 1"`, `"4 / 5"`, `"3 / 4"`, `"9 / 16"`

## Yayına alma (GitHub Pages / Netlify / Cloudflare)

Site tamamen statiktir: `index.html` + `assets/` yeterlidir.

### GitHub Pages ile

1. Panelde içeriği ve fotoğrafları hazırlayın (bunu kendi bilgisayarınızda `python panel.py` ile yapın).
2. Yalnızca şu dosyaları repoya koyun:
   `index.html`, `assets/`, `site.webmanifest`, `robots.txt`, `.nojekyll`, `README.md`
3. `panel.html`, `login.html`, `panel.py`, `assets/data/admin.json` dosyalarını **yüklemeyin** (`.gitignore` bunları zaten dışlar).
4. Depo → Settings → Pages → Branch: `main`, klasör: `/ (root)`.
5. Adres: `https://kullanici.github.io/lina-yapi/`

### Statik sitede ne çalışır, ne çalışmaz

| | Yerel (`panel.py`) | GitHub Pages |
|---|---|---|
| Site, galeri, filtre, görüntüleyici | ✅ | ✅ |
| Panelde metin düzenleme | ✅ kaydeder | ✅ yalnız o tarayıcıda (localStorage) |
| `content.json` indirme | — | ✅ repoya koymak için |
| Fotoğraf/video yükleme | ✅ | ❌ (statik modda kapalı) |
| Şifre girişi | ✅ | ❌ (giriş ekranı bilgi verir) |

Statik modda panel açıldığında **"Statik mod · indirip yayınla"** yazar; metinleri düzenleyip `content.json` indirip repodaki dosyanın yerine koyup commit edin. Yeni fotoğraf/video için siteyi yerelde `panel.py` ile açıp yükleyin, sonra `assets/img/` (veya `assets/video/`) ile `content.json`'ı repoya ekleyin.

> `panel.html` ve `panel.py` internete açık bir sunucuda çalıştırılmamalıdır; panel yerel/ağ içi kullanım için tasarlandı. `--lan` yalnızca güvendiğiniz ev/ofis ağında kullanılmalıdır.

## Notlar

- Görseller şu an teknik çizim yer tutucularıdır; panelden kendi fotoğrafınızı ekleyince gerçek görüntü görünür.
- iPhone'da HEIC fotoğraf tarayıcıda görünmez: Kamera → Biçimler → "En Uyumlu" seçin ya da JPG yükleyin. Sunucu HEIC'i bu nedenle reddeder ve açıklama gösterir.
- Videolar için 30–90 saniyelik, 1080p, MP4 (H.264) önerilir.
- Yazı tipleri Google Fonts'tan gelir; internet yoksa sistem yazı tipine düşer.
