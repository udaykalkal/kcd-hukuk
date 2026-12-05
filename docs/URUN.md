# KCD Hukuk — program ne yapar

KCD Hukuk büronun kendi programıdır. Dosyalar, müvekkiller, duruşmalar, süreler, işler, belgeler, para ve içtihat
araması tek yerdedir. Herkese açık değildir.

## Kimler girer, kim ne yapar

Herkes kendi Google hesabıyla girer. Giriş için e-postanın Ekip listesinde etkin olması gerekir.

| | Ekip üyesi | Yönetici |
|---|---|---|
| Büronun bütün kayıtlarını görür ve düzenler (para dahil) | evet | evet |
| Kendi görünümü ve yapay zekâ anahtarı | evet | evet |
| Kendi fotoğrafı | evet (yalnız kendi fotoğrafı) | evet |
| Büro profili | yalnız görür | evet |
| Ekip listesi: ekler, düzenler, pasif yapar | yalnız görür | evet |
| Ofisin ortak modelleri ve anahtarları | kullanır | yönetir |
| İçtihat makinesi | **Aç** (İçtihat ekranından) | **Aç** ve **Kapat** |
| İçtihat kaynakları ve güncelleme, kararı aramadan çıkarma | hayır | evet |
| Yedek alma, indirme, geri yükleme, bakım anahtarı | hayır | evet |
| Düzeltme araçları, dışa aktarma, temiz başlangıç, denetim kaydı | hayır | evet |

Üyeler arasında ayrı yetki yoktur: her üye bütün dosyaları ve mali kayıtları görür.

Yönetici kimdir, programın sunucu ayarında yazar. Ekranlardan değiştirilmez.

## Ekranlar

Ana menü: Bugün, Dosyalar, Müvekkiller, Takvim, Belgeler, Mali, Hukuk, Asistan, Ayarlar.
Üstteki **Yeni** düğmesi her türden kayıt ekler: dosya, müvekkil, duruşma, süre, tebligat, görev, toplantı, not,
belge, tahsilat, masraf. **Ara veya komut** (⌘K) kayıt bulur.

### Bugün
Günün işi. Özet sayıları, geciken işler, bugünkü ve sıradaki duruşmalar, süreler ve görevler, hukuki gündem.
**Benim** kendi işlerinizi, **Herkes** büronun işlerini gösterir. Saati geçen duruşma sonuç bekler.

### Dosyalar
Büronun dosyaları; arama ve süzgeçler. **Durumu yok** ve **Atanmamış** süzgeçleri eksik dosyaları listeler. **Toplu değiştir** süzülen açık dosyalara bir seferde sorumlu avukat ve durum
verir (kalabalık seçim 15 dosyalık gruplarla kaydedilir; her grup ayrı geri alınır). **⋯ › Özeti yazdır** dosyanın bir sayfalık özetini verir; **Müvekkil raporu** müvekkile verilecek antetli raporu
hazırlar (her bölüm düzenlenir). **⋯ › Devam dosyası aç** sonraki dosyayı dolu açar ve ikisini
notla bağlar. Dosya kapatılırken açık işler,
ödenmemiş ücret taksiti ve masraf açığı yazılır. Hiç kaydı olmayan, yanlış açılmış bir dosya kaldırılabilir ve Ayarlar › Veri ve bakım’dan geri getirilir. **⋯ › Türünü
değiştir** dosyayı aynı numarayla başka türe taşır. Bir dosyanın
sekmeleri:
- **Özet:** sıradaki iş ve dosyanın durumu.
- **Hazırlık** (yalnız dava dosyalarında): duruşma hazırlığı için üç adımlı işaret listesi (süreleri kontrol et, evrakı incele, açık işlere bak); işaretler büronun ayarında kişi ve duruşma başına saklanır.
- **Belgeler:** Drive klasörü ve dosyada yazılanlar.
- **İş:** görevler, notlar, süreler; büronun o aşama için yazdığı görev listesi (seçilenler eklenir, kendiliğinden eklenmez).
- **Mali:** anlaşma, tahsilat, masraf.
- **Geçmiş:** dosyada yapılanlar.
- **Bilgiler:** dosyanın alanları.

Yanda Agent açılır: dosya üzerinde soru sorulur, taslak üzerinde çalışılır.

### Müvekkiller
Müvekkil listesi ve müvekkil sayfası: Genel, Dosyalar, İş, Takvim, Belgeler, Mali, Bilgiler. Aynı kişi iki kez
açılmışsa birleştirilebilir.

### Takvim
Duruşma, toplantı, süre ve görevler; hafta, ay ve liste görünümü. Aynı saate düşen kayıtlar uyarılır. Kayıt eklerken
takvime yazılıp yazılmayacağı seçilir. **⋯ › Görünen kayıtları yazdır** haftayı ya da ayı kâğıda döker. Takvimde eksik ya da kalmış kayıt varsa **⋯ › Takvimi yeniden eşitle**.

### Belgeler
Taslaklar, Drive'daki belgeler, sunulanlar ve büronun şablonları. Belge penceresinde yazı, Agent, İçtihat ve kontrol
yan yanadır. **Asıl belgeden kopya**, büronun Word ya da UDF belgesinin biçimini koruyarak {{alan}} yerlerini
doldurur. Belge Word, UYAP (.udf) ya da PDF olarak indirilir, Drive'a kaydedilir ve "Sunuldu" olarak işaretlenir.

### Mali
Özet, Gelir, Masraf, Anlaşmalar ve Müvekkile göre. Bir müvekkile bağlanamamış satırlar ayrıca gösterilir.
Masraf eklerken makbuz (PDF, Word, UDF) okunup tutar ve gün doldurulabilir; dosya yüklenmez. Kısmi tahsilat taksiti
böler; iptal ve iade edilen tutar hiçbir toplamda sayılmaz.
Canlı masraf defterine yazma ayrıca açılır; kapalıyken masraf kaydedilmez (bakım sorumlusuna sorun).

### Hukuk
- **Süre hesabı:** kural ve tebliğ gününden son gün; dosyaya kaydedilir.
- **UYAP:** UYAP'tan indirilen evrak bırakılır; program okur, dosyayı bulur, öneri yapar. Onaylamadan hiçbir şey
  yazılmaz.
- **Hesapla:** iş, ceza, icra, usul, aile, kira, tazminat, ticaret ve vergi hesapları; adımları ve dayanağı görünür.
- **İçtihat:** büronun karar arşivinde arama.
- **Emsal:** dosyalara kaydedilen kararlar.
- **Resmî tablolar:** hesapların kullandığı tutar ve oranlar. **Rakamları güncelle** önerileri önce gösterir (uygula, elle
  düzelt, yoksay); anahtarsız, ticari avans faizi ile yıllık TÜFE ve Yİ-ÜFE TCMB’nin açık sayfalarından okunur (anahtar eklenirse endeksler de), diğerleri
  kaynağıyla listelenir.
- **Gündem:** Resmî Gazete başlıkları.

### Asistan
Soru sorulan, metin hazırlatılan bölüm. Her soru derinlemesine düşünülür; hız ya da ayrıntı seçimi yoktur. Kendiliğinden
büro modeli yanıtlar; kişi başka bir model (kendi anahtarı, yıldızladıkları) seçebilir; ekrandaki seçim sayfa yenilenene kadar geçerlidir. Bilgisayardan belge sürüklenir (yalnız yazısı
okunur, dosya yüklenmez). Telefon ve T.C. kimlik numaraları yapay zekâya gitmeden gizlenir.

### Ayarlar
Dört sayfa:
- **Ben:** profil, fotoğraf, görünüm, satır yüksekliği, bu cihaz, çıkış.
- **Ofis:** ekip, büro profili, Drive, şablon klasörü, takvim, ofis onayları, resmî tablolar bağlantısı. Drive kartı
  yalnız durumu gösterir; ekrandan değiştirilebilen tek klasör şablon klasörüdür. Takvim kartındaki **Takvimleri
  değiştir** yalnız yöneticidedir: her büronun duruşma ve görev takvimi, daha önce programa bağlanmış takvimlerden
  seçilir ve “Program buraya yazar” açılır ya da kapatılır. Onaydan önce, yeni takvimde girişi olmayan kayıtlar
  listelenir; takvimde zaten var görünenler işaretsiz gelir. İşaretsiz bırakılan kayıt “takvime eklenmesin” diye
  işaretlenir ve elle girilmiş takvim kayıtlarına dokunulmaz.
- **Asistan ve İçtihat:** anahtarlar, modeller, içtihat makinesi ve kaynakları.
- **Veri ve bakım:** kayıtların durumu, yedekleme, düzeltme araçları, bakım, sürüm notları.

## Programın yapmadıkları

- **Hiçbir Drive dosyasını silmez.** Çöpe de atmaz. Eski yedekleri de yalnız listeler.
- **Kayıt satırı silmez.** Kaldırılan kayıt "silinenler" listesine alınır; numarası bir daha verilmez.
- **UYAP'a dosya göndermez.** "Sunuldu" işaretini siz koyarsınız.
- **E-posta göndermez.**
- **AYH klasörlerine yazmaz.** Oradan yalnız okur. (Yönetici açarsa AYH’nin duruşma ve görev günlerini AYH takvimine
  yazar.)
- **Takvimde elle girilmiş bir kaydı değiştirmez ve silmez.** Yalnız kendi açtığı girişleri günceller.
- **Kendi kendine ücretli bir hizmet açmaz.** İçtihat makinesini bir kişi açar.
- **Avukatın yerine karar vermez.** Hesaplar ve yapay zekâ metinleri kontrol edilmelidir. "Ofis onayı bekliyor"
  yazan hesabı büro henüz doğrulamamıştır.

## Bilinen eksikler

Program kullanılmayınca (varsayılan 15 dakika, Ayarlar › Ben) oturumu kapatır. Yine de masadan kalkarken bilgisayarı
kilitleyin.
