# KCD Hukuk — hangi veri nereye gider

Bu belge programın bugün ne yaptığını anlatır. KVKK aydınlatma ya da rıza metni değildir; o metinleri büronun
avukatları onaylar.

## Veriler nerede durur

| Veri | Yer |
|---|---|
| Büro kayıtları (müvekkil, dosya, süre, iş, para, ayarlar) ve kimin ne zaman yazdığı | programın veritabanı, Belçika (europe-west1) |
| Program ve sunucusu | Belçika (europe-west1) |
| Yapay zekâ anahtarları ve ofis Google onayı | sunucunun gizli anahtar kasası, Belçika |
| İçtihat araması ve büronun eklediği kararlar | büronun arama makinesi, Belçika |
| Belgeler, şablonlar, **yedekler** | büronun Google Drive'ı |
| Yedeklerin **ikinci kopyası** (yalnız büro açarsa; varsayılan kapalı) | büronun Google Cloud depolama kovası, Belçika (europe-west1) |
| **Borçlu ödemeleri** (icra dosyasında, 2.20) | dosyanın notlar listesinde ayrı türde bir satır olarak, veritabanında; **dosyanın kaydıdır, büronun geliri değildir**, Mali'ye girmez |
| Ekip fotoğrafları | programın veritabanı, Belçika; kendi kaydında durur, yalnız giriş yapmış üyelere gösterilir |
| Takvim kayıtları (başlıklarında müvekkil adı olabilir) | Google Takvim |

Drive ve Takvim Google hizmetleridir; verinin hangi ülkede durduğunu program belirlemez.

**Drive'ın okuduğu dosyalar.** Programın kendisinin okuyamadığı bir PDF, tarama ya da Word dosyasının metni (Drive'daki bir belge
okunurken ve **Karar ekle**'ye bilgisayardan verilen dosyada) Drive'da dönüştürülerek okunur. Dönüştürülmüş kopya büronun
Drive'ındaki **KCD Hukuk · okuma önbelleği** klasöründe kalır; program Drive'dan dosya silmez.

## Kim ulaşabilir

- Yalnız Google ile giriş yapan ve Ekip listesinde etkin olan kişiler. Her üye büronun bütün kayıtlarını görür.
- Yönetici ayrıca bütün kayıtları Excel olarak dışa aktarabilir ve yedekleri indirebilir.
- Bakım sorumlusu, Google Cloud projesi üzerinden veriye ulaşabilecek kişidir.

Girişte üyeden yalnız e-posta adresi istenir. Üyenin kendi Drive'ına, postasına ya da takvimine erişilmez.
Program büronun Drive'ına ve takvimine yöneticinin bir kez verdiği onayla erişir.

## Yedekler

Yedek dosyası **büro kayıtlarının tamamını, müvekkil bilgileri dahil,** içerir. Büronun Drive'ındaki yedek klasörüne
yazılır. Yapay zekâ anahtarları yedeğe girmez. Dosya parola ile korunmaz: klasöre erişen ya da dosyayı indiren herkes
okuyabilir. Klasörün paylaşımını dar tutun; indirilen kopyayı güvenli yerde saklayın.

Yedek Drive'a iki yoldan biriyle yazılır (yedek kartı hangisiyle yazıldığını söyler); ikisi de yalnız büronun kendi yedek klasörüne yeni dosya ekler, program hiçbir dosyayı silmez. Yedek alınamazsa ekran hangi adımda
kaldığını söyler; yöneticinin gördüğü teknik satırda yalnız kod, adım, Google'ın durum numarası ve gerekirse yükleme adresindeki parametrelerin adları bulunur; hiçbir adres, anahtar, parola ya da müvekkil bilgisi bulunmaz.

**İkinci kopya (kapalıdır).** Büro isterse, Drive'a yazılan ve doğrulanan aynı yedek dosyası bir de büronun Belçika'daki depolama kovasına
yazılır. Dosyanın içeriği aynıdır: müvekkil bilgileri dahil, parolasız. Program oraya yalnız **yeni dosya ekleyebilir**; okuyamaz, üzerine yazamaz,
silemez. Kopya alınamazsa Drive yedeği bundan etkilenmez; "ikinci kopya alınamadı" notu düşülür. Ayar boşsa hiçbir şey gitmez.

## Yapay zekâya ne gider

Asistan kullanıldığında, sorunuz, konuşmanın son altı mesajı, seçtiğiniz belgeler, açık taslak ve gerekli dosya bilgileri seçtiğiniz
**yapay zekâ sağlayıcısına** gönderilir. Sağlayıcılar yurt dışında olabilir; sakladıkları süre kendi koşullarına
bağlıdır.

**Roller ve yedek model.** Büronun yöneticisi her rol için (örneğin Ayrıntılı) bir model listesi verir. Soru önce listenin ilk modeline gider; o
yanıt veremezse (anahtar reddedildi, sınır doldu, sağlayıcı yanıt vermedi ya da kısa süre hiçbir şey yazmadı) **aynı listedeki** sıradaki modele gider.
Yani bir soru, ilk model yanıt yazmaya başlamadan başarısız olursa, büronun listesindeki **başka bir sağlayıcıya** da gönderilmiş olabilir; ama listede
olmayan bir modele hiçbir zaman gitmez. Yanıt yazılmaya başladıktan sonra başka modele geçilmez. Yanıtın altında rolün adı, yedek model yanıtladıysa
**yedek model** yazar. Roller büronun anahtarlarını kullanır; kişinin kendi anahtarı ayrı kalır.

Bir hesap sayfasında **Asistanla doğrula** ya da **Asistanla tahmin et** denirse o sayfada yazılan değerler, liste girişleri ve sonuç cetveli aynı yoldan gider.

Gönderilmeden önce şunların yerine etiket konur; yanıtta gerçek değerler size geri gösterilir:

- IBAN
- telefon numarası
- T.C. kimlik numarası
- vergi numarası ("vergi no", "VKN" gibi bir ifadeyle yazılmışsa; tek başına duran 10 haneli bir sayı da, vergi
  numarasının denetim basamağını tutuyorsa)
- e-posta adresi
- banka/kredi kartı numarası

Ayrıca 11 haneli öteki numaralar (barkod, takip no gibi) ve belgelerde büronun bir gelir tutarına eşit olan her sayı da
modele gitmez; bunların da yerine etiket konur ve yanıtta size aynen geri gelir. Sorunuzda kendi yazdığınız tutar
gider.

Taraf adlarını da gizlemek için Asistan'da **/maskele** yazıp seçin (kutuda **Taraf adları maskeli** etiketi görünür): dosyadaki tarafların adları
etiketle değişir; birden çok sözcüklü adların tek başına yazılmış, büyük harfle başlayan sözcükleri de (üç harf ve üstü)
maskelenir. Maske kapalıysa adlar olduğu gibi gider.

**Asistan dosya hakkında şunu bilir:** dosyanın konusu ve türü, müvekkilin dosyadaki sıfatı (dosyada yazılıysa: davacı, davalı vb.), açık süreler, gelecek duruşmalar, sonucu yazılmış geçmiş
duruşmalar (son üçü, "Geçmiş duruşma" diye işaretli) ve bugünün tarihi. Dosyanın kayıtlı özeti, notları, açık görevleri ve
klasördeki belgelerin ad listesi de gider (**not sayılmayanlar gitmez:** kaydedilmiş bir hesap ve bir borçlu ödemesi dosyanın kaydıdır, avukatın yazdığı not değildir; Asistan'a, **Emsal bul** metnine ve dosya özetinin çıktısına girmez); **müvekkile gidecek işlerde (e-posta ve Durum raporu) bunlar hiç gönderilmez**,
büro içi kayıt kodu da gönderilmez. Ücret tutarları gizlenir; ama sorunuza kendiniz bir tutar yazarsanız o gider.

**Gizlenmeyenler:** adlar (maske kapalıysa), adresler, plaka, olayın anlatımı, mahkeme ve esas numarası ve metindeki diğer her şey.
Tanıma kurala dayanır; alışılmadık yazılmış bir numara kaçabilir. Göndermeden önce neyi seçtiğinize bakın.

- Seçmediğiniz belge gönderilmez.
- **Emsal bul** dosyadan çıkardığı hukuki soruları ve bulunan kararları modele gönderir.
- Taranmış (görüntü) belge okunamaz ve gönderilmez.

**Telefon yazılışları (2.22.4).** “+90”, “0090”, “00” ile başlayan yabancı numaralar ve 0 ile ya da cep olarak alışılmadık aralıklarla yazılan numaralar da gizlenir (nokta ve eğik çizgiyle bölünenler tutar ve tarih sayılır).

**Web araması (2.22.3).** Web'de yalnız soru kutusundaki **Web’de ara** düğmesi açıkken aranır; düğme kapalı başlar ve yalnız o konuşmada
hatırlanır. Dosya konuşmasında, görev seçiliyken ya da belge veya karar ekliyken düğme görünmez. Büroda ya da sizde bir **Tavily** arama
anahtarı varsa arama yalnız **Tavily**'ye (dış hizmet, `api.tavily.com`; sayfa değil, yalnız sunucu bağlanır) gider ve ona **yalnız sorunuzun
metni** gönderilir: dosya, konuşma geçmişi ve kurallar gitmez; telefon, kimlik ve banka numaraları gizlenir; soruya yazdığınız adlar gider.
Yanıtı seçtiğiniz model, bulunan sonuçları da alarak yazar. Tavily anahtarı yoksa arama yapay zekâ sağlayıcısının kendi aramasıyla yapılır:
istek o sağlayıcıya gider; seçtiğiniz anahtarın sağlayıcısı arayamıyorsa arama yapabilen başka bir anahtarın sağlayıcısına yalnız
sorunuzun metni gider.

## Anahtarlar

Yapay zekâ anahtarı bir kez girilir, sunucuda saklanır ve tarayıcıya geri verilmez. Ekranda yalnız son dört hanesi
görünür. Büronun anahtarlarının çalışıp çalışmadığı, anahtar eklenince ve yönetici günün ilk girişini yapınca sağlayıcıdan **model listesini isteyerek**
bakılır; bu denemede sizin sorunuz, belgeniz ya da dosya bilgisi gitmez. Sonuç (çalışıyor, reddedildi, limit dolu) yalnız sunucunun belleğinde durur.
Tavily arama anahtarı da aynı yerde saklanır; yalnız web aramasında kullanılır ve bu denemeye girmez.

## Diğer dış bağlantılar

- İçtihat araması büronun kendi makinesine gider.
- **Tavily** (yalnız anahtar eklendiyse ve **Web’de ara** açıksa): sunucu `api.tavily.com` adresine yalnız sorunun metnini gönderir (yukarıda).
- Resmî Gazete başlıkları ve (anahtar girilmişse) Merkez Bankası oranları sunucu tarafından okunur; büro verisi
  gönderilmez.
- **Resmî oranların günlük kontrolü (2.20).** Giriş yapan herkesin günün ilk oturumunda program sunucuya kontrolü hatırlatır; sunucu son altı saatte kontrol yapılmışsa hiçbir şey okumaz.
  Kontrol yalnız sunucunun bilinen resmî (`.gov.tr`) adreslerini okur; bir adres ya da bilgi almaz, hiçbir büro verisi gönderilmez; yeni bir hizmet ya da zamanlayıcı yoktur.
  Hiçbir tablo kendiliğinden değişmez: bulunan her rakam bir **öneridir** ve bir kişi onaylayana kadar hesaplara girmez. Öneri satırını ve "N resmî oran önerisi" uyarısını yalnız yönetici görür. Yönetici bir öneriyi reddederse **kimin, ne zaman, neden** reddettiği büronun inceleme kaydında durur ve öneri bütün büro için gizlenir; reddi yönetici geri alabilir. Hesapta "Bu hesapta farklı değer kullan" ile yazdığınız rakam yalnız o hesaba aittir; tabloyu değiştirmez ve kayıtta bunu belirtir.

## Bu bilgisayarda ne kalır

- Görünüm gibi tercihler.
- Kaydedilmemiş taslaklarınız ve yazılmayı bekleyen değişiklikler, **şifrelenmiş** olarak. Tarayıcı şifreleyemiyorsa
  hiçbir şey saklanmaz. Taslaklar en çok 30 gün durur.
- **Bir dosyaya bağlı taslak ayrıca büro kayıtlarında (sunucudaki veritabanında) ve günlük yedekte durur** (05.12.2026'dan beri):
  öteki bilgisayarınızda açılır, dosyanın Belgeler sekmesinde meslektaşlar **okuyabilir** (değiştiremez; isteyen kendi kopyasını
  alır). Bilgisayardan eklediğiniz dosyaların metni gönderilmez. Sildiğiniz taslak orada arşivlenir, yok edilmez. Dosyasız
  taslaklar yalnız bu bilgisayarda kalır.
- **Ortak bilgisayar** açıksa hiçbir şey saklanmaz ve çıkışta silinir.
- **Asistan sohbetleriniz**, yalnız sizin için, **şifrelenmiş** olarak. Her değişiklikten yaklaşık bir saniye sonra yazılır; hiçbir
  yere gönderilmez. Her konuşmanın son 30 mesajı, en çok 20 konuşma ve son mesajından sonra en çok 30 gün durur. Tarayıcı
  şifreleyemiyorsa hiçbir şey saklanmaz.
- Yanıttaki **[B1]**, **[K1]** gibi kaynak işaretine basınca görünen alıntı için, Asistan'ın o yanıtta okuduğu belge metni yalnız sayfanın belleğinde tutulur; bu bilgisayara **yazılmaz**.
  Bu bilgisayarda yalnız belgenin **adı** kalır: sayfayı yenileyince alıntı metni gelmez.
- Çıkış yapınca sohbetleriniz bu bilgisayarda kalır ve aynı kişi yeniden girince geri gelir; başka biri girerse onu görmez.
- **Ortak bilgisayar** açıksa sohbet hiç saklanmaz; çıkışta bu program bu bilgisayara ne yazdıysa (anahtarlar dahil) silinir.
- **/yeni** boş bir konuşma başlatır ve eski konuşmayı bu bilgisayarda saklar. Bir konuşmayı silmek için Asistan sayfasında **Son konuşmalar** → ⋯ → **Sil** (ya da hepsi için **Tümünü sil**) seçin. Ortak bilgisayar'ı açıp çıkış yapmak bu bilgisayardaki bütün verileri (taslaklar dahil) siler.

Program kullanılmayınca oturumu kendisi kapatır (varsayılan 15 dakika; Ayarlar › Ben › Ekran kilidi); yine de kalkarken bilgisayarınızı kilitleyin.

## Silme

Program hiçbir Drive dosyasını silmez, kayıt satırı da silmez: kaldırılan kayıt arşivlenir. Tek istisna içeridedir: büyük bir yazma (geri yükleme gibi) tabloların
numaralı eski iç kopyalarını bıraktığında, program yalnız bunları, en son iki sürüm dışında, veritabanından kaldırır; bunlar büronun kayıtları değil,
aynı kayıtların eski teknik kopyalarıdır. Program yedek kovasına silme isteği de gönderemez. Bir kişinin verisinin
gerçekten silinmesi gerekiyorsa bunu bakım sorumlusu, büro karar verdikten sonra, elle yapar. Eski yedeklerde veri
kalır.
