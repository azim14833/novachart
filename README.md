# NovaChart — Grafik Terminali

Tek dosyalık, kurulum gerektirmeyen trading terminali: web sayfası **ve** telefonda yüklenebilen uygulama (PWA).

## Sürüm 5.3 (Aralık 2026)

- **Grafik sekmesinin görünümü yenilendi:** fiyat ekseni yuvarlak ve binlik ayraçlı (66,000 · 64,200.0); otomatik ölçek tahmin yelpazesinin yalnız %50 bandını hesaba katar, mumlar büyür; tahmin yelpazesi ince ve hafif; filigran, ızgara ve son fiyat çizgisi sadeleşti; bilgi satırı (sembol, zaman dilimi, renkli A/Y/D/K, değişim) ve sağ üstte sinyal rozeti; RSI'da 30–70 bandı, RSI/MACD başlıklarında anlık değerler; telefonda daha az ve daha kalın mum.

## Sürüm 5.2 (Aralık 2026)

- **Telefon arayüzü yeniden tasarlandı:** tek satırlık üst çubuk (arama düğmeyle açılır); alt menüde 5 sabit sekme (Piyasalar, Grafik, Pro grafik, Sinyaller, Daha fazla) — diğer sekmeler ve ayarlar "Daha fazla" sayfasında; grafik ekranın kalanını doldurur; çizim araçları ✎ düğmesiyle grafiğin üstünde açılır; az kullanılan düğmeler "⋯" altında; Pro grafikte düzenli araç satırı, sık mum aralığı ve yalnız artı imleçte görünen bilgi kutuları; geniş tablolar kendi içinde yana kayar, sayfa taşmaz.
- **Android (APK) kenar taşması düzeltildi:** uygulama durum çubuğu, gezinme çubuğu, çentik ve klavye kadar içeride çizilir; bu alanların rengi temaya uyar.

## Sürüm 5.1 (Aralık 2026)

- **Yeni çizim motoru (Grafik sekmesi):** 23 araç, 6 grupta: çizgiler (trend, ışın, uzatılmış, yatay, yatay ışın, dikey, ok), kanallar (paralel, regresyon, Andrews dirgeni), Fibonacci ve Gann (geri çekilme, uzatma, zaman bölgeleri, Gann yelpazesi), şekiller (dikdörtgen, elips, üçgen, fırça), ölçüm ve pozisyon (fiyat/tarih aralığı, uzun ve kısa pozisyon: hedef/stop, R oranı, büyüklük, "hedefe ulaştı/stop oldu" durumu), metin (not, fiyat etiketi).
- Çizimler seçilir, gövdeden taşınır, tutamaçtan düzenlenir; stil çubuğunda renk (8 hazır + özel), kalınlık, düz/kesikli/noktalı, dolgu, uzatma, kilit, kopyala, sil. Mıknatıs (zayıf/güçlü), çizim modunda kalma, tümünü gizle, çizim listesi, Ctrl+Z / Ctrl+Y, Delete, Esc, Ctrl+D (kopyala). Seçili çizimin fiyat ve zaman etiketleri eksenlerde görünür.
- **28 ayarlanabilir gösterge** (ƒx Gösterge düğmesi ya da I tuşu): hareketli ortalama (SMA/EMA/WMA/HMA/RMA/DEMA/TEMA/VWMA, kaynak seçimli), Bollinger, Keltner, zarf, Donchian, Supertrend, Parabolik SAR, ZigZag, RSI, stokastik RSI, MACD, stokastik, CCI, Williams %R, ROC, momentum, TRIX, Awesome, nihai osilatör, ATR, Bollinger %B, tarihsel oynaklık, ADX/DMI, Aroon, MFI, Chaikin para akışı, OBV, hacim. Aynı göstergeden farklı ayarlarla birden çok eklenebilir; periyot, renk ve seviyeler değiştirilebilir ve kaydedilir; alt panel başlığına çift tıklayınca ayarları açılır.
- **Pro grafik** (yeni sekme): açık kaynak KLineChart motoru (Apache-2.0) ile ikinci, tam özellikli grafik; uygulamanın gerçek verisiyle. 27 hazır gösterge, 14 çizim aracı, mıknatıs, kilit, PNG, mum türleri; çizim ve göstergeler sembol/zaman dilimine göre kaydedilir. Kütüphane yalnız bu sekme açılınca yüklenir (`klinecharts.min.js`, yoksa jsDelivr).

Üçüncü taraf: KLineChart v10.1.1 © 2019 lihu, Apache License 2.0 (https://github.com/klinecharts/KLineChart).

## Sürüm 5.0 (Aralık 2026)

- **BIST ve dünya endeksleri gerçek (Android uygulaması):** BIST 100 ve tüm BIST hisseleri (THYAO, GARAN, ASELS…) ile S&P 500, Nasdaq 100, Dow Jones, DAX, FTSE 100, Nikkei 225 Yahoo Finance'ten 15 dk gecikmeli gerçek veriyle gelir: 6 zaman dilimi geçmişi + dakikalık fiyat yenileme. Tarayıcılar bu kaynağa CORS nedeniyle erişemez; uygulama yerel bağlantıyla alır (`NovaWidget.yahoo`, yalnızca Yahoo grafik adresi ve doğrulanmış semboller).
- **Web'de aynı kaynak:** `worker.js` içine `/yf` yolu eklendi. Kendi Cloudflare Worker'ınızı yeniden yayımlayıp ⚙ Veri'ye adresini girerseniz web'de de BIST ve endeksler gerçek olur.
- **S&P 500 web'de de gerçek:** Yahoo yoksa SPY fonu vadelisiyle (SPYUSDT) gösterilir; Nasdaq 100 için QQQ. Fiyat fonun fiyatıdır, endeks puanı değildir (etiketinde yazar).
- **Tüm vadeli piyasalar kataloğu (Piyasalar sekmesi):** Binance'teki tüm geleneksel piyasa sözleşmeleri (ABD hisse ve fonları, Hong Kong, Kore, Tayvan, Çin hisseleri, emtia, döviz, halka arz öncesi) kategori sekmeleri, arama, canlı fiyat ve hacimle; satıra dokununca gerçek grafik.
- **Simüle kalıntıları temizlendi:** izleme listesi gerçek geçmişi olmayan sembolde simüle sinyal skoru ve eğri göstermez ("gerçek geçmiş yok" yazar); Piyasalar eğrileri ve korelasyon yalnız gerçek geçmişten; Kripto ve Çoklu grafik bağlantı koptuğunda simüle veriye geçmez, yeniden dener; "Kaynak: Simüle" düğmesi gerçek işlevine göre "Liste: Sembollerim / Binance ilk 30" oldu; eskimiş açıklamalar güncellendi.
- Gerçek kaynaklı tüm sembollerin geçmişi açılışta arka planda (en fazla 3 aynı anda) yüklenir; Twelve Data kredisi kendiliğinden harcanmaz.

## Sürüm 4.9 (Aralık 2026)

- **Kripto sekmesi · fonlama oranları:** Binance'teki tüm USDT vadeli sözleşmeler (24 saat hacmi 5 milyon $ üstü) fonlama oranına göre sıralanır: En yüksek / En düşük / En hacimli. Yıllık karşılık, 24 saat fiyat değişimi ve hacim gösterilir; satıra dokununca grafik açılır (listede olmayan sözleşme vadeli kaynakla eklenir). 60 saniyede bir yenilenir.
- **Kripto sekmesi · canlı tasfiyeler:** Binance vadelideki zorunlu kapatmalar anlık akar; uzun/kısa toplamları, oran çubuğu, en küçük tutar filtresi (10 bin / 100 bin / 1 milyon $), 100 bin $ üstü vurgulu. Binance her sözleşme için saniyede en fazla bir tasfiye yayınladığından toplamlar alt sınırdır.
- Bağlantılar yalnız Kripto sekmesi açıkken çalışır; sekmeden çıkınca kapanır.
- **Düzeltme:** Binance vadeli WebSocket adreslerini `/public`, `/market`, `/private` olarak ayırdı; eski adres anlık vadeli fiyat akışında veri vermiyordu. Brent, altın, gümüş, petrol ve ABD hisselerinin anlık akışı artık `/market` yolundan geliyor.

## Sürüm 4.8 (Aralık 2026)

- **Vadeli piyasa verileri paneli** (grafik sağ paneli): işaret fiyatı, endeks ve baz (contango/iskonto), fonlama oranı ve yıllık karşılığı, sonraki fonlamaya kalan süre, açık pozisyonun dolar değeri + 24 saat değişimi (mini grafikli), uzun/kısa hesap oranı ve alıcı/satıcı baskısı. Kaynak Binance USDⓈ-M, anahtarsız ve gerçek; kripto, altın, gümüş, Brent/WTI, doğalgaz, bakır ve vadelide listelenen ABD hisselerinde çalışır.
- Fiyat ile açık pozisyonun birlikte hareketine göre kısa yorum (yorumdur, tahmin değildir). Veri yalnızca panel açık ve grafik görünürken, 30 saniyede bir çekilir.

## Sürüm 4.7 (Aralık 2026)

- **Uygulama kapalıyken fiyat alarmı (Android):** "Fiyat" ve "24 saat % değişim" alarmları (Binance spot/vadeli kaynaklı semboller, örn. BTC, ETH, altın, Brent, ABD hisseleri) uygulama kapalıyken de yaklaşık 15 dakikada bir kontrol edilir ve telefon bildirimi gönderir. Bildirime dokununca o sembolün grafiği açılır. Kapalıyken tetiklenenler uygulama açılınca "Tetiklenenler" listesine 📱 ile eklenir.
- Alarmlar sekmesinde "Uygulama kapalıyken bildir" kutusu (Android 13+ bildirim iznini ister). RSI, sinyal skoru gibi hesaplamalı alarmlar yalnızca uygulama açıkken çalışır.
- Android pil yönetimi kontrol aralığını uzatabilir; Xiaomi/HyperOS'ta Otomatik başlatma açık ve Pil tasarrufu "Kısıtlama yok" olmalı.

## Sürüm 4.6 (Aralık 2026)

- **Ana ekran aracı (Android):** uygulamada ★ ile işaretlenen semboller araçta ilk sırada (gerçek Binance kaynağı olan ilk 6 sembol; favori yoksa varsayılan liste). Her satırda 24 saatlik mini grafik. Satıra dokununca o sembolün grafiği açılır; başlığa dokununca uygulama, ⟳ ile anında yenileme.
- Aracı içeren APK `APK-DERLE.bat` ile derlenir (`NovaChart-ARACLI.apk`).

## Sürüm 4.5 (Aralık 2026)

- **NovaScript kod editörü** (grafiğin altında; ⌘ Kod düğmesi, menüde "Kod" ya da Ctrl+E): JavaScript sözdizimi, Pine'a benzer API (`ta.sma`, `ta.rsi`, `ta.crossover`, `ta.macd`, `ta.bb`, `ta.supertrend`…, `plot`, `hline`, `plotshape`, `bgcolor`, `alert`, `input`, `strategy.*`). Kod her mum için bir kez çalışır.
- Editör: renklendirme, satır numaraları, otomatik tamamlama, Türkçe açıklamalı ve satır numaralı hata gösterimi, Ctrl+Enter / Ctrl+S / Ctrl+/ / Tab, parantez tamamlama, otomatik girinti.
- Güvenlik: kod ayrı bir iş parçacığında (Web Worker) çalışır; hata ya da sonsuz döngü uygulamayı dondurmaz, 10 sn sonra durdurulur; sayfaya erişemez.
- Strateji testi: emirler sinyalden sonraki mumun açılışında, komisyonla gerçekleşir (geleceğe bakma yok); stop/hedef mum içinde; net kâr, kazanma oranı, kâr faktörü, maks. düşüş, al-tut kıyası, sermaye eğrisi, işlem listesi.
- Girdiler sekmesi (input), alarmlar (son mumda), kayıtlı kodlar, içe/dışa aktarma, 6 örnek, Belgeler sekmesi. Grafikte üst ve alt panel çizimi, mum başına renk.
- 14-kod test paketi: göstergelerin uygulamanın kendi hesaplarıyla birebir aynı olduğu, hata satırları, zaman aşımı, lookahead yokluğu doğrulanır.

## Sürüm 4.4 (Aralık 2026)

- **Brent, WTI, doğalgaz, bakır, altın, gümüş, platin ve ~30 ABD hissesi/ETF'si (AAPL, TSLA, NVDA, MSFT, SPY, QQQ…)** artık Binance vadeli (USDⓈ-M TradFi) sözleşmelerinden anahtarsız **gerçek** grafik ve canlı fiyatla açılır. Arama kutusu Binance'teki tüm TradFi sözleşmelerini bulur (ör. PLTR). Vadeli fiyat dayanak varlığa çok yakındır ama birebir aynı değildir.
- BIST, endeksler (SPX, DAX, Nikkei…) için ücretsiz gerçek kaynak hâlâ yok; bunlarda uyarı ve çözüm yolu gösterilir (S&P 500 için SPY, Nasdaq için QQQ).
- **Yan panel:** sembol özeti kartı (büyük fiyat, değişim, gerçek/simüle rozeti, gün aralığı, açılış, hacim, kaynak), izleme listesinde kategori filtreleri, kart görünümlü paneller.

## Sürüm 4.2 (Aralık 2026)

- **Yalnızca gerçek veri modu (varsayılan açık):** Grafik açılınca gerçek geçmiş otomatik yüklenir. Kripto: Binance. Altın, EUR, GBP, AUD, USD/TRY: Binance vekil pariteleri (PAXG, EURUSDT…). ABD hisse/ETF/forex: Twelve Data anahtarı varsa. Gerçek kaynağı olmayan piyasada (BIST, endeksler, Brent, gümüş…) simüle mum yerine nedeni ve çözümü yazılır. Simüle geçmişten sinyal üretilmez; izleme listesinde "simüle" işareti. ⚙ Veri'den kapatılabilir.
- **Gerçek veride ölçüm (20.12.2026, Binance, 15 sembol, 1000 mum):** Sinyal skoru günlükte %46–52, 4 saatlikte %41–47 isabet verdi; "hep yükselir" kıyası %46,8 / %45,6. Yani skor şu hâliyle yazı-turadan anlamlı ölçüde iyi değildir.

## Sürüm 4.1 (Aralık 2026)

- **Veri hemen gelir:** Binance, Finnhub, kur ve Twelve Data artık aynı anda sorgulanır; ilk gelen kaynak anında ekrana basılır. Her istekte zaman aşımı var (engellenen kaynak sayfayı bekletmez). Fiyatlar 30 sn'de bir, sekmeye dönünce hemen yenilenir. Üstte "Canlı akış / x sn önce" tazelik göstergesi ve yükleme çubuğu.
- **Tahmin merkezi:** Sinyaller sayfasında her fırsat için ölçülmüş isabet olasılığı (geçmişte aynı güçteki sinyallerin 10 mum sonra doğru yönde kapanma oranı, sembolün kendi geçmişiyle harmanlanır) ve güven düzeyi. "Yüksek" güven yalnızca gerçek geçmiş + zaman dilimi uyumu + %60 üzeri isabet birlikteyse verilir. Kalibrasyon tablosu kartta görünür. Yan panelde "Tahmini isabet" satırı.
- Kesin tahmin mümkün değildir; oranlar olasılıktır, garanti değildir.

## Sürüm 4.0 (Aralık 2026)

- **Yeni arayüz:** ikonlu yan menü (dar ekranda yalnız ikon, telefonda kaydırılabilir alt menü), arama kutusu üst çubukta, kayan fiyat şeridi, alt durum çubuğunda borsa seansları (Kripto/BIST/ABD/Forex) ve İstanbul saati.
- **Grafik:** iki satırlı araç çubuğu, gruplu göstergeler (fiyat üstü · hacim/sinyal · alt paneller) ve "Sıfırla", yuvarlak adımlı fiyat ekseni, sembol filigranı, imleçteki gösterge değerleri lejantı, son fiyat etiketinde mum kapanış geri sayımı, kısaltılmış hacim.
- **Yan panel:** açılıp kapanan bölümler (durum hatırlanır), mini grafikli ve değişim haplı izleme listesi.
- **Piyasalar:** piyasa nabzı kartları (genişlik, ortalama değişim, duyarlılık, sinyal dağılımı, RSI uçları, günün lideri) ve mini grafikli kutular.
- **Düzeltmeler:** sekme değişiminde çift çalışan setView (haber listesi iki kez çiziliyordu), her alarmda yeni ses bağlamı açılması, çok küçük fiyatların 0.0000 görünmesi, "Desek/Diren" yazım hatası, tarayıcıda NaN sütun sıralaması, sabit seride korelasyonun NaN çıkması, açılışta gereksiz "simüle veri" uyarısı, kenarda kırpılan eksen/imleç etiketleri, bozuk izleme listesi düzeni, Türkçe arayüzde kalan İngilizce cümle.
- Varsayılan tema koyu; servis çalışanı önbelleği `novachart-v4`.

## Çalıştırma

1. `novachart.html` dosyasını çift tıklayıp tarayıcıda açın — kurulum gerekmez.
2. İnternet bağlıyken kripto fiyatları Binance'ten **anlık** gelir (WebSocket akışı dahil).
3. ABD hisseleri için ücretsiz [Finnhub](https://finnhub.io/register) anahtarını ⚙ Veri penceresine girin.
4. Hisse/forex geçmişi için ücretsiz [Twelve Data](https://twelvedata.com/register) anahtarı girin ya da kendi sunucunuzu kurun (aşağıda).
5. Telefonda: dosyayı bir https adresine yükleyin (ör. GitHub Pages, Cloudflare Pages); tarayıcı "Uygulamayı yükle" sunar. `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png` dosyaları aynı klasörde olmalı.

## Telefon uygulaması

Uygulama tam bir PWA'dır. Telefona kurmak için üç yol (adım adım rehber: **TELEFON-UYGULAMASI.md**):

1. **Tarayıcıdan yükle:** dosyaları ücretsiz bir https adresine yükleyin (Netlify Drop, Cloudflare Pages, GitHub Pages), telefondan açıp "Uygulamayı yükle" deyin.
2. **Android APK:** pwabuilder.com üzerinden yayınladığınız adresten APK üretin.
3. **Capacitor:** `capacitor.config.json` hazırdır; Android Studio ile yerel proje derleyin.

Telefonda: alt gezinme çubuğu, ikona basılı tutunca kısayollar (Grafik / Portföy / Alarmlar / Tarayıcı), Android geri düğmesiyle sekme geçmişi, çevrimdışı açılış.

## Push bildirimleri (sayfa kapalıyken alarmlar)

Alarmlar artık uygulama kapalıyken de cihaza bildirim olarak gelir (Web Push + VAPID):

1. `node make-vapid.js` → çıkan iki değeri `wrangler secret put VAPID_PUBLIC` / `VAPID_PRIVATE` ile sunucuya girin.
2. Uygulamada Alarmlar → "Push bildirimlerini aç".
3. Sunucudaki zamanlanmış görev alarmı bulunca tüm abone cihazlara şifreli bildirim gönderir (Telegram/ntfy ile birlikte).

Ayrıntılı rehber: TELEFON-UYGULAMASI.md.

## Dosyalar

| Dosya | İşlev |
|---|---|
| `novachart.html` | Uygulamanın tamamı (grafik, göstergeler, portföy, günlük, alarmlar, haber, takvim, tarayıcı) |
| `worker.js` | İsteğe bağlı Cloudflare Worker: Twelve Data vekili, önbellek, sayfa kapalıyken Telegram/ntfy alarmları |
| `manifest.webmanifest`, `sw.js`, `icon-*.png`, `screenshot-*.png` | PWA kurulumu, mağaza görüntüleri ve çevrimdışı açılış |
| `capacitor.config.json`, `TELEFON-UYGULAMASI.md` | Android APK üretimi için yapılandırma ve rehber |
| `test/` | Playwright test paketleri (13 paket, 410+ denetim) |
| `make-icons.js` | Uygulama ikonlarını yeniden üretir |

## Testleri çalıştırma

```bash
npm install playwright
node test/run-all.js          # tüm paketler
node test/04-gelistirme.js    # yalnızca geliştirme denetimleri
```

Testler dış ağa bağlanmaz; Binance/Finnhub/Twelve Data yanıtları sahte (mock) kaynaklardan gelir.

## Cloudflare Worker kurulumu (isteğe bağlı)

1. `worker.js` dosyasını Cloudflare'e dağıtın (`wrangler deploy`).
2. KV bağlaması ekleyin: adı `NC`.
3. Gizli değerleri tanımlayın: `APP_TOKEN` (zorunlu), `TD_KEY`, `FH_KEY`, `TG_TOKEN`+`TG_CHAT` (Telegram) veya `NTFY_TOPIC` (telefon bildirimi).
4. Uygulamada ⚙ Veri → sunucu adresini (`https://....workers.dev`) ve `APP_TOKEN` değerini girin.

## Veri kaynakları ve doğruluk

- **Kripto:** Binance REST + WebSocket, gerçek geçmiş mumlar. Gelen mumlar doğrulanır: tekrarlar, bozuk OHLC satırları atılır, boşluklar raporlanır (⚙ Veri kapsamı penceresi).
- **ABD hisseleri:** Finnhub (anahtar gerekli) + gerçek zamanlı trade akışı.
- **Kur ve emtia vekilleri:** Binance stablecoin pariteleri (EURUSDT vb.), PAXG (altın); günlük referans kur ExchangeRate-API.
- **BIST:** ücretsiz anlık kaynak yok; fiyat yaklaşık, geçmiş simüle. Durum her sembolün yanındaki noktayla gösterilir.
- Her sembolün fiyat kaynağı ve yaşı izleme listesinde nokta rengiyle görünür: ● anlık, ◑ günlük kur, ◐ piyasa kapalı, ○ yaklaşık.

## Sorumluluk reddi

Veriler bilgilendirme amaçlıdır; yatırım tavsiyesi değildir. Kendi verilerinizi "CSV aç" ile yükleyebilirsiniz.

## v7.1 — Arama tüm yatırım araçlarında

- Tek arama kutusu: dünya hisseleri, ETF ve fonlar, döviz çiftleri (6.000+), vadeli sözleşmeler (VİOP dahil, en yakın kontrat), endeksler, emtialar, devlet tahvili faizleri (TradingView), tüm Binance kriptoları.
- Türkçe arama: dolar, euro, sterlin, altın, gümüş, petrol, doğalgaz, tahvil/faiz, viop…
- Altın ürünleri: çeyrek, yarım, tam, cumhuriyet, 22/18/14 ayar (gram altından teorik has değeri, işçilik hariç) ve gram gümüş; geçmişleri gram altın/gümüş geçmişinden türetilir.

## v7.0 — Tahmin defteri

- Yeni **Tahminler** sayfası: grafiğini açtığınız, izleme listenizdeki ve portföyünüzdeki her sembol otomatik izlenir. Her gün 7 günlük tahmin (AL/SAT/Nötr, skor, hedef, stop) kaydedilir; 7 gün sonra gerçek fiyatla doğru/yanlış ölçülür.
- Güven yüzdesi yalnız bu cihazda ölçülen sonuçlardan (tahmin gücü aralığı ve piyasaya göre, en az 15 sonuç); yoksa "ölçülüyor". Sembol bazında isabet, sonucu ölçülen tahminler listesi.
- Her gün gelen kutusuna inceleme özeti; etken ağırlıkları v6.9'daki korumalı öğrenmeyle güncellenir.
- Gerçek geçmişi olmayan sembollerde simüle veriyle tahmin verilmez. Tahminler model çıktısıdır, yatırım tavsiyesi değildir.

## v6.9 — Otomatik öğrenme ve web'de BIST geçmişi

- **Otomatik öğrenme** (Sinyaller sayfası): her gün gerçek verisi olan sembollerin sinyal skoru ve etken değerleri kaydedilir; 7 takvim günü sonra gerçek fiyatla sonuç ölçülür. 40 sonuç birikince etken ağırlıkları, ayrılmış doğrulama verisinde isabeti en az 1 puan artırıyorsa güncellenir (günde bir kez, adım %30 ile sınırlı); artırmıyorsa eskisi kalır. Genel/BIST/kripto isabeti, ağırlıklar ve güncelleme geçmişi kartta; kayıtlar CSV indirilebilir. Bu cihazda, uygulama açıkken çalışır.
- **Web'de BIST günlük geçmişi**: GitHub Actions hafta içi 18:40'ta İş Yatırım'dan 3 yıllık günlük veriyi `veri` dalına yazar (açılış verilmediği için açılış = önceki kapanış). Her çalıştırma 80 dakikalık bütçeyle piyasa değeri büyükten küçüğe ilerler.

## v6.8 — Tanıtım sayfası

- Site adresi artık tanıtım sayfası: ne olduğu, canlı piyasa tahtası (Binance anlık, BIST/endeksler TradingView), özellikler, veri kaynakları ve gecikmeleri, Android bölümü, yasal uyarı.
- Terminal: **https://azim14833.github.io/novachart/app.html** (eski `novachart.html` de çalışır). `#chart` gibi kısayollu eski bağlantılar ve kurulu uygulama doğrudan terminale gider.
- Yeni ekran görüntüleri; terminaldeki "Yenilikler ve hakkında" penceresinden tanıtım sayfasına bağlantı.

## v6.7 — Yeni görsel dil

- Yazı: Geist (arayüz ve rakamlar, eşit genişlikli rakamlar); grafik ekseni ve kod için Geist Mono.
- Terminal düzeni: ince çizgiler, yarıçap hiyerarşisi (denetim 4px, panel 6px, pencere 10px), renk yıkamasız piyasa kartları.
- Renk yalnız anlam taşır: yeşil/kırmızı fiyat yönü, kehribar marka ve birincil eylemler (Tara, Ekle, Alarm ekle…); seçili durumlar sade dolgu.
- Büyük harfli etiketler cümle düzenine çevrildi; klavye odak çizgisi; hareket azaltma tercihine uyum; açık tema aynı sistemle.
- Portföyde sıfır değerler artık yeşil görünmüyor.

## v6.6 — Profesyonel düzen ve hata düzeltmeleri

- Kripto, takvim, haberler, alarmlar, günlük ve çoklu grafik sayfalarına başlık ve açıklama.
- Alarm sayfası yeniden düzenlendi (anahtar görünümlü seçenekler, bölümler).
- Kenar çubuğunda "Yenilikler ve hakkında": sürüm geçmişi, veri kaynakları, yasal uyarı, APK bağlantısı.
- Düzeltmeler: çizim listesi başka sayfalarda açık kalıyordu; BIST "gerçek grafik yok" kartında performans kutuları ve 52 hafta işareti taşıyordu; piyasa özet kartları dar ekranda tek başına alt satıra düşüyordu; telefonda sembol seçici kesiliyordu; günlükte işlem yokken "−0" görünüyordu; kripto ısı haritasında sabit paralar (USDC vb.) vardı; takvim yüklenemeyince açıklama tekrarlanıyordu.
- Takvim, depoda `takvim` dalı varsa oradan da okunabilir (web'de ForexFactory doğrudan okunamıyor).
- Paylaşım önizlemesi (Open Graph) ve sekme simgesi.

## v6.5 — Isı haritası ve sanal işlem hesabı

- **Piyasa ısı haritası** (Piyasalar › Borsalar › Isı haritası): BIST ve 20 dünya borsasının en büyük şirketleri sektörlere göre gruplu; kutu büyüklüğü piyasa değeri, renk gün/hafta/ay/yılbaşı değişimi. Sektör başlığı süzer, kutu grafiği açar.
- **Sanal hesap** (Portföy › Sanal hesap): TL bazlı deneme hesabı; piyasa, limit ve stop emirleri, yabancı semboller anlık kurla, %0,1 komisyon, pozisyonlar, açık/gerçekleşen K/Z, hesap eğrisi, işlem geçmişi, sıfırlama. Gerçekleşen emirler gelen kutusuna düşer. Emirler yalnız uygulama açıkken denetlenir; kayma ve seans dışı dikkate alınmaz.

## v6.3 — Web sürümünde BIST ve endeks geçmişi (hazır, veri bekliyor)

- Web sürümü, depodaki `veri` dalında BIST/endeks mum dosyaları varsa grafik, karşılaştırma ve göstergeleri bu gerçek geçmişle çizer; yoksa eski davranış sürer.
- Veriyi üreten betik: `tools/veri.py` (Yahoo Finance, günlük 5 yıl + saatlik 3 ay). GitHub Actions'ta Yahoo HTTP 429 verdiği için zamanlama kapalı; betik bir ev bilgisayarından çalıştırılabilir.
- Telefon uygulaması yerel Yahoo bağlantısını kullanmaya devam eder.

## v6.2 — Karşılaştırma ve çoklu grafik

- Çoklu grafik sekmesinde yeni **Karşılaştırma**: 6 sembole kadar normalize performans (1A, 3A, 6A, YB, 1Y, 3Y, 5Y), göreli güç (ilk sembole göre), fareyle/dokunarak tarih bazlı değer.
- Tablo: getiri, yıllık getiri, yıllık oynaklık, en büyük düşüş, Sharpe, en iyi/kötü gün, ilk sembole göre beta ve korelasyon; 3+ sembolde korelasyon matrisi.
- Yalnız gerçek geçmişi olan semboller çizilir; simüle veri karşılaştırmaya katılmaz, eksikler nedeniyle yazılır.
- Çoklu grafikte 3×2 (6 panel) düzen.

## v6.1 — Bildirim merkezi

- Başlıkta zil: tüm uyarılar tek gelen kutusunda (alarm, tarama, hareket, 52 hafta, RSI, portföy, günün özeti); süzgeç, okundu, temizle.
- Otomatik izleyici (30 sn): eşik üstü günlük hareket, 52 hafta zirve/dip, RSI 70/30 uçları; aynı gün tekrar etmez, çoklu hareket tek bildirimde toplanır.
- Portföy: pozisyon kâr/zarar eşikleri ve günlük portföy değişimi uyarısı.
- Günün özeti: hafta içi 18:30 sonrası otomatik ya da düğmeyle.
- Telefonda (APK) sistem bildirimi; uygulama kapalıyken tetiklenen alarmlar da gelen kutusunda.
- Not: BIST verisi 15 dk gecikmeli; uyarılar bilgi amaçlıdır, yatırım tavsiyesi değildir.

## v6.0 — Tarayıcı 2.0

- **Borsa taraması:** BIST'in tamamında ve 20 dünya borsasında, TradingView sunucusunda günlük verilerle tarama. 39 gösterge/alan (fiyat, değişim, 1 hafta…1 yıl performans, RSI 14/7, Stokastik, CCI, ADX, Williams %R, MACD, SMA/EMA 20-50-200, Bollinger, 52 hafta, göreli hacim, işlem hacmi, oynaklık, ATR, piyasa değeri, F/K, PD/DD, temettü, beta, teknik puan, açılış boşluğu).
- **Kural kurucu:** >, <, ≥, ≤, arasında, dışında, **yukarı kesti / aşağı kesti**; değerle ya da başka bir göstergeyle karşılaştırma (ör. fiyat > SMA 200, MACD yukarı kesti sinyal). Koşullar VE ile birleşir.
- **10 hazır tarama:** aşırı satım + uzun trend yukarı, MACD al kesişimi, hacim patlaması, 52 hafta zirvesi, altın kesişim bölgesi, Bollinger alt bandı, ucuz ve temettülü, defter değerinin altında, güçlü teknik + ilgi, güçlü trend.
- **Kayıtlı taramalar** ve **🔔 yeni eşleşme bildirimi** (uygulama açıkken 5 dk'da bir; yalnızca yeni giren hisseler bildirilir).
- Sonuçlarda koşulda kullanılan göstergeler ayrı sütun; satıra dokununca grafik, + ile izleme listesi. Eski izleme listesi taraması "İzleme listem" sekmesinde.

## v5.9 — Portföy 2.0

- **İşlem defteri:** alış, satış ve temettü/faiz işlemleri tarih, adet, fiyat, ücret ve notla; düzenleme, silme, "Sat" kısayolu.
- **Ortalama maliyet** yöntemiyle **gerçekleşen** ve **gerçekleşmemiş K/Z**, temettü toplamı, **bugünkü K/Z** (canlı günlük değişimden), toplam getiri; kapanmış pozisyonlar ayrı listede.
- **TL / USD görünüm:** BIST TL, kripto ve emtia USD, dünya hisseleri kendi para biriminde; bugünkü kurla çevrilir (USD/TRY Binance'ten canlı, diğerleri TradingView).
- **Dağılım grafiği** (sembol / piyasa / para birimi) ve **portföy değeri eğrisi** (işlemlerden ve günlük kapanışlardan geriye doğru, yatırılan sermaye çizgisiyle).
- Fiyat artık canlı fiyattan geliyor: BIST hisseleri web'de de portföyde görünüyor (önceden grafik geçmişi olmayan semboller listeye hiç girmiyordu).
- **CSV indir / yükle** (virgüllü ondalık ve Türkçe başlıklar okunur); işlemler yedekleme/eşitlemeye dahil; eski pozisyonlar ilk açılışta alış işlemine çevrilir.

## v5.8 — Borsa araçları, hisse özeti, BIST alarmları

- **Borsalar:** hazır listeler (yükselenler, düşenler, işlem hacmi, hacim patlaması, bugün 52 hafta zirvesi, teknik: güçlü al), **sektör performansı** (piyasa değeriyle ağırlıklı günlük değişim; sektöre dokununca liste süzülür), **teknik görünüm** (güçlü al … güçlü sat) ve **F/K** sütunları, Türkçe sektör adları.
- **Hisse özeti:** BIST, dünya hissesi ya da endeks açıkken yan panelde 1 hafta / 1 ay / 3 ay / 6 ay / yıl başı / 1 yıl performansı, 52 haftalık aralık, teknik görünüm (ortalamalar, osilatörler), RSI, F/K, temettü, piyasa değeri, göreli hacim, sektör. Web'de grafik geçmişi olmayan hissede bu özet "gerçek grafik yok" kartında gösterilir.
- **Arka plan alarmları (Android):** BIST, dünya hisseleri ve endekslerde de çalışır (TradingView toplu sorgusu); önceden yalnızca Binance sembollerinde çalışıyordu. Yeni APK gerekir.
- Telefonda Borsalar tablosu en dar ekranda da sığar.

## v5.7 — Borsalar, tüm BIST, tüm emtia ve kripto

- **Borsa İstanbul'un tamamı:** 624 hisse aranabilir ve eklenebilir; Piyasalar'daki **Borsalar** bölümünde piyasa değeri, günlük değişim ve hacme göre sıralı tablo, BIST 100 / BIST 30 / BIST Banka endeksleri. Fiyatlar web'de de geliyor (önceden yalnızca Android uygulamasında vardı).
- **20 dünya borsası:** ABD, Almanya, İngiltere, Fransa, Hollanda, İspanya, İtalya, İsviçre, Japonya, Hong Kong, Çin, Hindistan, Kore, Tayvan, Kanada, Brezilya, Avustralya, Suudi Arabistan, BAE — her birinde arama, sıralama, tek dokunuşla ekleme ve ana endeksler.
- **Dünya çapında arama:** üstteki aramada herhangi bir borsadaki hisse/fon bulunur (ör. "siemens", "toyota").
- **Emtia:** altın, gümüş, platin, paladyum, bakır, WTI, Brent, doğalgaz Binance vadeliyle saniyelik canlı ve izleme listesinde; **gram altın (TL)** canlı (ons × USD/TRY ÷ 31,1035) ve grafiğiyle; buğday, mısır, soya, kahve, şeker, kakao, pamuk eklendi.
- **Kripto:** Kripto ekranında Binance'teki tüm USDT (≈540) ve TL (≈300) çiftleri saniyelik canlı tablo; arama ve + ile ekleme.
- **Düzeltme:** "SPX" kutusu S&P 500 endeksi yerine SPY fonunun fiyatını (yaklaşık 1/10'u) gösteriyordu; artık gerçek endeks değeri.
- **Düzeltme:** Piyasalar ekranı her saniye tamamen yeniden çiziliyordu, alt bölümlerdeki arama kutuları yazarken sıfırlanıyordu.
- Kaynaklar: Binance (anlık), TradingView tarayıcı verisi (resmi olmayan erişim; BIST ve çoğu borsa 15 dk gecikmeli), grafik geçmişi Android uygulamasında Yahoo Finance.

## v5.6.1 — Telefonda kaydırma düzeltmesi

- Telefonda (uygulama ve mobil tarayıcı) sayfalar parmakla yukarı-aşağı kaymıyordu. Nedeni: v5.2'de yana taşmayı önlemek için `html, body`'ye verilen `overflow-x:hidden`, `body`'yi ayrı bir kaydırma kutusuna çeviriyor; `body`'deki `overscroll-behavior:none` de kaydırmanın sayfaya geçmesini kesiyordu. `overflow-x:clip` ve sayfa düzeyinde `overscroll-behavior-y:none` ile düzeltildi.
- Grafik ve Çoklu grafik sayfasında parmak grafiğin üstündeyken de sayfa dikey kayar; yatay sürükleme ve iki parmak grafiği oynatır. Çizim aracı seçiliyken grafik dokunmayı tamamen alır.
- Yeni test: 3 telefon boyutunda gerçek dokunma olaylarıyla tüm sayfalar, en alta inme, yana taşma, pencereler (24-dokunma).

## v5.6 — Ana ekran aracı (widget) düzenleme

- Widget yeniden tasarlandı: sembol kodu + adı/kaynağı, mini grafik, fiyat ve renkli değişim etiketi; en fazla 8 satır, boyuta göre sığdırılır.
- Widget üstünde **+** (ekle), **✎** (düzenle) ve **↻** (yenile) düğmeleri. ✎ ile düzenleme kipinde her satırda **✕** çıkar, sembol doğrudan widget'tan kaldırılır.
- **+** uygulamada "Ana ekran aracı" düzenleyicisini açar: ara, ekle, ↑↓ ile sırala, ✕ ile çıkar, "Favorilerle eşitle" ile otomatiğe dön. Uygulamada ayrıca telefonda "Daha fazla → Ana ekran aracını düzenle", masaüstünde izleme listesinde "▦ Widget".
- Widget artık **BIST hisseleri** (Yahoo, 15 dk gecikmeli), **endeksler** (S&P 500, Dow, DAX, BIST 100…), **ABD hisseleri** ve çapraz kurları da gösterir; kripto ve emtia Binance'ten anlık.

## v5.5 — Yapay zekâ ikinci görüş

- **Chronos-Bolt (Amazon, Apache-2.0)** zaman serisi yapay zekâ modeli saf JavaScript'e çevrildi ve cihazda, Web Worker içinde çalışıyor (9M parametre, ağırlıklar ilk açılışta Hugging Face'ten ~34 MB indirilir ve önbellekte tutulur). Çıkarım PyTorch referansıyla birebir doğrulandı (göreli hata < 1e-5).
- Nova Pusula panelinde isteğe bağlı: grafikte mor kesikli AI medyanı ve %80 aralığı, altında o sembolde son 24 tahminin **Nova'ya karşı karnesi**.
- Gerçek Binance verisinde (1s/4s/1G, BTC, ETH, SOL, BNB, XRP, DOGE, LINK) aralık skorunda Nova Chronos'tan daha isabetli çıktı; bu yüzden varsayılan tahmin Nova olarak kaldı. Chronos'un yön isabeti yazı-tura düzeyinde (%44–50).
- Nova bantlarına **uyarlamalı konformal düzeltme** (Gibbs & Candès ACI) eklendi: son dönemde aralık kaçırılırsa bant genişler, gereğinden genişse daralır.

## v5.4 — Nova Pusula

- **Nova Pusula** göstergesi: fiyatın önümüzdeki N mumda %50 / %80 / %95 olasılıkla hangi aralıkta kalacağını gösteren koni. EWMA oynaklığı ile sembolün kendi geçmiş getiri dağılımından hesaplanır; isabet oranı son 500 mumda ölçülüp gösterilir.
- Yön tahmini yalnızca o sembolde ileriye dönük (walk-forward) sınamada yazı-turadan istatistiksel olarak iyiyse gösterilir; değilse açıkça "tahmin edilemiyor" yazar.
- Oynaklık rejimi alt paneli (Nova oynaklık rejimi).
- Piyasalar: gerçek verisi olmayan sembolde açılan uyarı kartı artık tam görünüyor, ✕ ve Geri düğmeleri var; sekme değişince sayfa başa dönüyor.

