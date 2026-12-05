# Değişiklik günlüğü

Büro için neyin değiştiği; en yenisi üstte. Her sürüm için sade bir anlatım ve kısa bir teknik satır.
Daha eski ayrıntılı notlar git geçmişindedir.

## 2.35 (05.12.2026)

- Düzeltme (Asistan, dosya klasörü): klasörde sekizden çok belge varken tebligat, UETS alındı belgesi ve mazbatalar artık sessizce dışarıda kalmaz; en yeni ikisine yer ayrılır ve klasörde kalan okunabilir belge sayısı kutuda görev satırının altında (“Klasörde 5 belge daha var.”) ve belge listesinde açıkça söylenir (“Klasörde N belge daha var. Gerekirse ＋ ile ekleyin.”).
- Düzeltme (Asistan, dilekçe notları): şablonsuz yazılan ya da şablon adından gelen dava, cevap, beyan ve itiraz dilekçelerinde belge türüne bağlı yazım notları (zorunlu arabuluculuk son tutanağı, delil bölümü) artık modele ulaşır; “dava dilekçesine cevap” yanıt olarak tanınır.
- Düzeltme (Asistan, cümleyle kayıt): “5000 TL tahsilat ekle” tutar ve tarihi forma taşır; masraf ve tahsilatta yılsız gün-ay bugüne en yakın yıla alınır ve “dün” anlaşılır; “bilirkişi itiraz süresini takvime ekle” gibi takvime yönelik süre istekleri süre formunu açar.
- Düzeltme (Asistan, gizlilik): dosya dışındaki Asistan sayfasında `/maskele` artık “Taraf adları maskeli” işareti açmaz; taraf adlarının yalnız dosya içindeki sohbette gizlendiğini kutunun altında söyler. Kullanım ve gizlilik belgeleri `/yeni` komutunun eski konuşmayı sakladığını açıkça yazar.
- Düzeltme (Asistan, süre formu): yanıttaki **Süre olarak ekle** ya da cümleyle açılan süre formu artık her tarihi kendiliğinden **Tebliğ günü** alanına yazmaz; yalnız satırdaki tek tarihin kendisi tebliğ günü olarak yazılmışsa (“04.12.2026 tarihinde ödeme emri tebliğ edildi”, “Tebliğ tarihi: 04.12.2026”) ve bugünden sonra değilse doldurur, yoksa alanı boş bırakıp belgeden girilmesini ister. Yılı yazılmamış bir tebliğ günü bugüne en yakın yıla okunur.
- Düzeltme (Asistan): “onu demek istemedim”, “yanlış anladın, sadece soruyorum”, “dilekçe istemiyorum, sadece soruyorum” gibi kısa geri alma sözleri de görevi soruya çevirir (eskiden anlaşılanlar yine anlaşılır). Kutunun altındaki uzun notlar dar ekranda düğmelerin yanına sıkışmaz, kendi satırında durur. Karşılaştırma isteminde “satır” yerine “paragraf” kullanılır; gönderilen iletiler sayfanın açıldığı anla değil gönderildiği anla damgalanır.
- Teknik: `alan/asistan/klasorOnerisi.ts`, `alan/hukuk/belgeNotlari.ts`, `alan/asistan/kayitAnla.ts`, `alan/asistan/tebligGunu.ts`, `alan/asistan/istekAnla.ts`, `servis/asistanIste.ts`, `ui/ekranlar/asistan/AsistanKonusma.tsx`, `ui/ekranlar/asistan/KlasorOnerisi.tsx`, `ui/ekranlar/dosya/SureFormlari.tsx`, `ui/gorunum/asistan.css`, `ui/ekranlar/mali/MaliFormlari.tsx`, `ui/app/YeniMenu.tsx`. Sunucu tarafında davranış değişikliği yok.

## 2.34 (05.12.2026)

- Yeni (Asistan, emsal): sorunuz emsal karar istiyorsa yanıtın altında “Bu yanıtta İçtihat araması yapılmadı.” ve **İçtihat’ta ara** çıkar. Asistan sayfasında Hukuk › İçtihat konunuzla açılır ve arar; dosyada ve açık belgede Asistan’ın kendi emsal araması konunuzla açılır. İçtihat bağlı değilse hiçbir şey çıkmaz. Arama makinesi kapalıysa açılmaz.
- Yeni (Asistan, hesap ve süre): bir tutar ya da son gün sorulunca yanıtın altında programın o hesabı (örnek: **Kıdem tazminatı hesabını aç**) ya da **Süre hesabını aç** durur; dosyada o dosyayla açılır. Soru yine modele gider ve yanıt gelir; “nasıl hesaplanır” gibi sorularda ve uzun anlatımlarda satır çıkmaz.
- Teknik: yeni `alan/asistan/yonlendirAnla.ts` (cümleyi program okur, bir şey gönderilmez), `asistan/yonlendirme.ts`, `MesajEk.yonlendir`, `hukuk/ictihatIstegi.ts` (konu adrese yazılmaz). Sunucu tarafında davranış değişikliği yok.

## 2.33 (05.12.2026)

- Yeni (Hesaplamalar ve Asistan): bir şey yazıldıktan sonra girilen bilgilerin altında **Asistanla doğrula** çıkar; resmî tablo eksik olduğu için sonuç yoksa **Asistanla tahmin et**. Yanıt ayrı bir kartta durur (tahminde “Resmî sonuç değildir”), programın rakamlarını değiştirmez, nota, rapora ve yazdırmaya girmez; değerler değişince bunu söyler. Boş formda ve model kurulu değilse hiçbir şey çıkmaz. Girilen değerler her Asistan isteği gibi gizlilik kapısından geçer. Teknik: `ui/ekranlar/hukuk/HesapAsistani.tsx`.
- Değişiklik (bekleme, tek kural): ilk 0,3 saniyede hiçbir şey çıkmaz; çıkan yazı ya da gri taslak en az 0,4 saniye kalır, yanıp sönmez. Sayfa iki saniyeden uzun beklerse taslağın altında “Büronun kayıtları okunuyor…” yazar. **Vazgeç** yalnız bir okuma beklenirken (Drive belge listesi) ve bir saniyeden sonra çıkar.
- Değişiklik (kaydet düğmeleri): pencerelerin ve ana formların kaydet düğmesi beklerken “Kaydediliyor…” (işine göre “Bağlanıyor…”, “Ekleniyor…” gibi) der, genişliği değişmez, basılamaz. Kaydedildi sayılması için yine veritabanının yanıtı beklenir; hata nedeni bildirimde yazar, yazılanlar durur. Penceresi açık kalan resmî tablo satırında 1,5 saniye “Kaydedildi ✓”. Satır içindeki küçük “Kaydet” düğmeleri ve belge formları eskisi gibi.
- Değişiklik (yapıldı): görevin işareti 0,22 saniyede çizilir; kayıt 0,35 saniye sonra gönderilir ve satır o zaman taşınır. İki kez basmak tek kayıttır; **Geri al** aynı.
- Yeni (sayfa geçişi): başka bir sayfaya geçince içerik 0,18 saniyede belirir. Aynı sayfanın sekmesi ya da süzgeci ve belge sayfası belirmez. “Hareketi azalt” açıkken yoktur.
- **Düzeltme (önemli, şablonla yazılan belge):** işaretli yeri olmayan bir şablonla yazılan belgede asistanın her önerisi “Bu öneri şablonun sabit metnini değiştiriyor.” diye reddediliyordu; şablon satırındaki **Düzelt** de yazılan metnin üstüne şablonu koyabiliyordu. Böyle bir şablonda artık sabit metin yoktur (kayıtlı taslaklar için de). İşaretli şablonlarda koruma eskisi gibidir. Yanıttaki not, biçimin korunması için `{{…}}` işaretini söyler.
- Düzeltme (hareket): Gündem okları, Takvim geçişleri ve UYAP bırakma alanı da programın iki hızından birini kullanır.
- Teknik: `ds/Bekle.tsx`, `ds/YerTutucu.tsx` (`BekleSayfa`), `ds/KaydetDugmesi.tsx`, `ui/app/sayfaBelirme.ts`; `ds/bekleKurali.test.ts` kendi bekleme satırını yazan 12 ekranı sayar (liste yalnız kısalır), `gorunum/hareket.test.ts` kendi süresini yazan geçişi reddeder; deneme derlemesinde `?sahte=…,agir` yavaş bağlantıyı gösterir. Sunucu tarafında davranış değişikliği yok.

## 2.32 (05.12.2026)

- Yeni (Asistan ve açık belge): seçim yapmadan **belgenin tamamı** için değişiklik istenebilir (“kısalt”, “daha resmi yaz”, “yazım hatalarını düzelt”, “faiz talebi ekle”). Kutuda “tamamı düzenlenecek” yazar. Yanıtta yalnız değişen paragraflar gösterilir; **Taslağa uygula** yalnız onları değiştirir, ötekilerin biçimi kalır; **Geri al**. Yanıt belgenin tamamı olamayacak kadar kısaysa belgenin üstüne yazılmaz. Yaklaşık 24.000 karakterden uzun belgede değişecek yer seçilir ya da adı yazılır.
- Düzeltme (Asistan, anlama): “yazalım mı?”, “çekelim mi sence?” soru olarak kalır. “dilekç yaz”, “tehiri icra talebi yaz”, azilname, feragatname, mütalaa, aydınlatma metni belge isteğidir. Açık belgenin yanında “dosyayı özetle”, “dosyadaki süreleri çıkar” dosyayı okur; “belgelerdeki süreleri takvime ekle” tarih çıkarma görevidir. Emsal: AYM, Hukuk ve Ceza Genel Kurulu, İBK, “bulur musun”.
- Yeni (Asistan, kayıt): “yarına görev ekle: müvekkili ara”, “15 Aralık duruşma ekle”, “2500 TL harç masrafı ekle”, “dosyaya not ekle: …”, “yeni müvekkil oluştur: …” yazılınca ilgili form yazılanlarla dolu açılır. Modele bir şey gitmez; kaydedene kadar hiçbir şey yazılmaz; süre cümleden hesaplanmaz. Gönder’e yeniden basmak aynı sözü soru olarak sorar.
- Yeni: “hayır, sadece soruyorum” programın okuduğu görevi geri alır.
- Düzeltme: dosya sayfasında arkada hazır tutulan belge, yeni belge istemeyi engellemez ve göz önünde olmayan belgenin tamamı düzenlenmez.
- Düzeltme: bir düzenleme yanıtı (parça) hiçbir zaman **Belgeyi bununla değiştir** ile bütün metnin yerine geçemez.
- Değişiklik: yanıt beklenirken adım yazısı sakince solup açılır (“hareketi azalt” açıkken durur).
- Teknik: `alan/asistan/istekAnla.ts`, yeni `kayitAnla.ts`, `ui/ekranlar/belge/paragrafHedefi.ts` (`duzenlemeBaglami`, `tamDegisiklik`), `MesajEk.duzenleme`, `YeniBaglami.ilk`. Sunucu tarafında davranış değişikliği yok.

## 2.31 (05.12.2026)

- **Düzeltme (önemli, kaldırma):** kaldırılan belge, emsal ya da geri alınan görev listelerde görünmeye ve planlanmaya devam ediyordu (satır SİLİNENLER’e yalnız kopyalanıyor, ekranlar bakmıyordu). Artık hiçbir listede görünmez; numarası yeniden verilmez; aynı Drive dosyası yeniden kaydedilebilir. Aynı yoldan yazışma, özet ve hata kayıtları da korunur.
- Yeni (Belgeler, önizleme, belge sayfası): sunulmamış kayıtlı belgede **Sil** ve hemen ardından **Geri al**. Drive’daki dosyaya dokunulmaz. Kaydedilmemiş taslakta **Taslağı sil** onay sorar (geri alınamaz).
- Düzeltme (geri): geri bağlantısı **geldiğiniz yere** döner ve adını yazar; sekmeler, arama, süzgeç, açılmış satırlar ve sayfadaki yer korunur. Adresinden açılan sayfada eskisi gibi dosyaya ya da listeye döner.
- Düzeltme (gizlilik): tutarı yıl gibi görünen bir büro ücreti (ör. 2026) yılları, tarihleri ve esas/karar numaralarını gizlemez; para olarak ya da ücret diye yazılanı yine gizler.
- Düzeltme: harf birleştirme sürerken (bazı klavyeler) basılan **Enter** artık göndermez ya da seçmez.
- Değişiklik (Ofis onayları): İİK istinaf süresi metni m.363–364’ün iki hafta olduğunu yazar; 10. gün güvenli gün olarak kalır.
- Düzeltme (Özel renk): seçilen renk yan menüyü de boyar; **＋** seçiciyi hemen açar; hazır renge basınca seçici kapanır.
- Değişiklik (Asistan): **＋** içinde ekler, **Ofis şablonları** ve **Görevler**; `/` görevleri doğrudan listeler. Boş konuşmada birkaç başlangıç (soru kendiliğinden gitmez). İşaret ve kutunun kenarı seçili renktedir; dönen renk halkası kalktı. Kutunun altında tek satır: “Gelir tutarı, T.C., telefon ve IBAN modele gitmez.”; **Ayrıntı** taraf adlarının gittiğini de yazar.
- Değişiklik (Asistan ve belge): **bir belge açıkken belge açan düğme yoktur.** Yeni yanıt **İmlece ekle** / **Taslağa uygula** ile belgeye yazılır ya da **Belgeyi bununla değiştir** ile metnin yerine geçer (**Geri al**; eski metin Sürümler’de “Yeniden yazılmadan önce”). Belgesi açılmış yanıt belge kapalıyken **Belgeyi aç** der ve aynı belgeyi açar; eskiden aynı yanıttan sessizce ikinci bir kopya açılabiliyor, düzenlenen belge kaybolmuş gibi görünüyordu (silinmiyordu, Belgeler’de duruyordu).
- Düzeltme (geri): dosyaya başka bir yerden ikinci kez girilince geri bağlantısı o yeri atlamaz. Hesap, listede aşağıdayken açılsa da başından açılır.
- Teknik: `Tablo.emekliNo` (kaldırılan numaralar), `ui/app/geri.ts` (geçmiş girdisinde iz), `ui/ds/klavye.ts` (`enterMi`). Sunucu tarafında davranış değişikliği yok.

## 2.30 (05.12.2026)

- Yeni (müvekkil sayfası › Müvekkil raporu): **Asistanla yaz** işaretli bütün dosyaları yazar (her dosya ayrı bir soru; öteki dosyaların hiçbir şeyi gitmez); tek dosya için **Yalnız bu dosyayı yaz**. Her bölüm dosya raporundaki gibi açılıp kapatılır ve elle düzeltilir; **Önceki metne dön** son yazımı geri alır. Yazım sürerken o dosyaların kutuları tutulur; **Durdur** yazılanları bırakır; pencere kapanınca yeni soru sorulmaz.
- Değişiklik (müvekkil raporu, bütün dosyalar): PDF ve Drive kopyası **dosya raporuyla aynı kâğıttadır** (antet, gizlilik satırı, başlık, “Sıradaki önemli tarih” kutusu, numaralı bölümler, imza, alt not). İndirilen PDF’nin yazı tipi tarayıcıdan basılan dosya raporundan biraz farklıdır.
- Değişiklik (Asistan): **Hızlı / Ayrıntılı seçimi ve ayrıntı düzeyi kalktı.** Asistan her soruda derin düşünür; ayarlarda tek bir **Büro modeli** seçeneği vardır. Roller kartında, anahtar listesinde ve yanıtın altında da eski adlar yerine **Büro modeli** yazar. Uzun düşünen model artık yarıda kesilmez. Yanıt daha uzun sürebilir; ücretli bir anahtarda soru başına maliyet artar. Yeni bir ücretli model açılmadı.
- Düzeltme (gizlilik): modele gönderilmeden gizlenen **ücret tutarları ve 11 haneli numaralar** yanıtta ve belgede artık geri gelir.
- Düzeltme (karar arama ve emsal): bulunan kelimenin işaretlenmesi Türkçe büyük/küçük harfe takılmaz (“KİRA” = “kira”).
- Düzeltme (Takvim › Liste): **Benim / Herkes**, süzgeçler ve çakışma uyarısı listede de çalışır. Liste artık Hafta ve Ay gibi **Benim** ile açılır.
- Düzeltme (Bugün): **Tamam** ile kapatılan duruşma satırı geri gelmez (bu bilgisayarda); yan menüdeki sayı sayfayla aynıdır.
- Düzeltme (duruşma sonucu): ara karar ya da karar girdikten sonra öneri penceresi açık kalır; birden çok süre ve iş eklenebilir.
- Düzeltme (toplu içe aktarma): doğrulayan, kısaltma yerine adla yazılır.
- Yeni (Karar ekle): dosya seçerken, Drive’ın dönüştürdüğü kopyanın Drive’da kaldığı söylenir.
- Düzeltme (sunucu): ayarlar sekmesi 500 satırı geçse de büro modeli bulunur; aynı anda gelen istekler Google erişimini bir kez yeniler.
- Düzeltme (içtihat sıralaması): yazılan kelimenin kendisini taşıyan karar, yalnız kökü benzeyen kelimeyi taşıyanın önüne geçer. **Karar makinesindeki programın güncellenmesi gerekir**; güncellenene kadar sıra eskisi gibidir.
- Teknik: kullanılmayan eski kod silindi (tablo döneminden kalan modüller, kullanılmayan stil kuralları ve içe aktarmalar); ekranlarda davranış değişikliği beklenmez.

## 2.29 (05.12.2026)

- Yeni: **dosyaya bağlı taslaklar sizi izler.** Yazdıktan kısa süre sonra büro kayıtlarına ve yedeğe girer; öteki bilgisayarınızda giriş yapınca açılır. Aynı taslak iki bilgisayarda ayrı ayrı değiştiyse ikisi de durur ve program söyler; hiçbiri ötekinin üstüne yazılmaz. **Taslağı sil** orada arşivler.
- Yeni (dosya › Belgeler): **Meslektaşların taslakları** — yalnız okunur; **Kopyamı aç** ile kendi taslağınız olur.
- Değişiklik (gizlilik): 26.11’deki “taslak metni yalnız bu bilgisayarda” kuralı, dosyaya bağlı taslaklar için kalktı (karar 05.12). Dosyasız taslaklar, Asistan konuşmaları ve bilgisayardan eklenen dosyaların metni gönderilmez. Canlı güncelleme yoktur.
- **Düzeltme (önemli):** bu bilgisayarda şifreli saklanan metin yaklaşık 120 bin baytı geçince **hiçbir şey saklanmıyordu**: taslakların tümü, Asistan konuşmalarının tümü ve bekleyen yazımlar listesi aynı yoldan geçiyordu (26.11’den beri). Artık saklanır.
- Teknik: yeni koleksiyon `taslak/<id>` (silinmez; yazan ve sürüm korumalı), yollar `/aktarici/taslaklar`, `/aktarici/taslak/<id>`; yedeğe `taslaklar/` girdi, geri yükleme yalnız eksik taslağı yazar. Yayından sonra **Şimdi yedekle** → **doğrulandı** görülmelidir.

## 2.28.2 (05.12.2026)

- Düzeltme (müvekkil raporu, iki pencere de): **Asistanla yaz** çalışırken ilgili metin kutuları salt okunurdur; o sırada yazılan bir şeyin yanıtla silinmesi mümkün değildir. Tek dosyalık raporda bölüm işaretleri de o sırada değiştirilemez.
- Düzeltme (tüm dosyalar raporu): Drive’a kayıtta PDF konup Excel konamazsa pencere “Kaydedilmedi” demez; hangi dosyanın klasöre ulaştığını söyler.
- Teknik: gece yapılan sürümlerin yeniden okunmasında bulundu; her biri önce başarısız olan bir testle düzeltildi.

## 2.28.1 (05.12.2026)

- Yeni (müvekkil raporu): her dosyada **Belge seç**; **Asistanla yaz** o dosyanın rapor bölümleriyle birlikte yalnız seçilen belgeleri okur, adları yanıtın altında yazar. Okunamayan belge seçiliyse soru gönderilmez ve belge adıyla söylenir. Belgelerdeki büro içi notların rapora yazılmaması istemde ayrıca söylenir; her bölümü avukat okur.

## 2.28 (05.12.2026)

- Değişiklik (içtihat): sonuçların sırasına **mahkemenin düzeyi ve kararın yeniliği** katılır (Anayasa Mahkemesi ve İBK, genel kurullar, daireler, bölge mahkemeleri); **En ilgili / En yeni** seçimi. Çok daha uygun bir karar yine üstte kalır; puan değişmez.
- Yeni: on ikiden büyük numaralı Yargıtay hukuk ve ceza daireleri **Kapatılmış daire** diye işaretlidir (Yargıtay Kanunu m.5).
- Teknik: sıralama sayfada (`alan/hukuk/sorguEmsalSira`); makineden 15 yerine 30 aday istenir; makinedeki program değişmedi, kararlar yeniden okunmadı. Türkçe ek eşleştirmesini iyileştirmek ayrı bir adım ve sahibin onayını bekliyor.

## 2.27 (05.12.2026)

- Yeni (müvekkil): **bütün dosyalar için tek durum raporu** (⋯ › Müvekkil raporu). Açık dosyalar işaretli gelir, kapalılar listede işaretsiz durur; her dosyanın bölümleri değiştirilebilir, **Asistanla yaz** her seferinde yalnız o dosyanın rapor bölümlerini modele gönderir. Büro notu, görev ve dosya özeti rapora girmez. Masraf durumu işaretlenmedikçe yazılmaz.
- Rapor **PDF**, **Excel** ya da **Drive’a kaydet** ile çıkar: Drive’da müvekkil klasörünün “Raporlar” alt klasörüne yeni dosyalar konur ve müvekkil kaydına not düşülür (pencerede “son rapor” tarihi).
- Yeni (masraf): makbuz dosyası artık **saklanır** (“Makbuzlar” klasörü: dosyanın klasörü, yoksa müvekkilinki). Drive’a konamazsa masraf kaydedilmez; işaret kaldırılırsa makbuzsuz kaydedilir. Klasör yoksa makbuz yalnız okunur. Masraf defterinde, müvekkil ve dosya sayfasında makbuz açılır.
- Düzeltme (telefon): müvekkil bakiyeleri tablosunda sayılar bölünmüyor; tahsilat ve masraf ayrıntı penceresinde yazılar kenara yapışmıyor.
- Teknik: `servis/muvekkilRaporu`, `muvekkilRaporuKaydet`, `raporAnteti`, `makbuzSakla`; masraf kaydının var olan `makbuz` alanı kullanılır (kayıt biçimi değişmedi); müvekkil notu türü `rapor`. Drive’da hiçbir dosya silinmez ya da üzerine yazılmaz.

## 2.26 (05.12.2026)

- Yeni (belge penceresi): **PDF ofis sunucusunda yapılır**: İndir › PDF gerçek bir dosya indirir; **Drive’a kaydet**’te de PDF seçilebilir. Yazdır durur. Dosyadaki yazı Word’deki ile aynı satırlardan kurulur; yazı tipi PDF’in içindedir (Source Serif 4).
- PDF’te yazılamayan bir harf (ör. Kiril, Çin harfi) varsa dosya yapılmaz ve harf söylenir.
- Yeni (Asistan): **12 dilekçe türü için yazım notu** (mazeret, ıslah, cevaba cevap, ihtiyati tedbir, ihtiyati haciz, feragat/kabul/sulh, haciz talebi, satış talebi, kıymet takdirine itiraz, arabuluculuk başvurusu ve anlaşma belgesi, yetki belgesi). Her biri **avukat onayı bekler** ve onaylanana kadar “doğrulanacak” diye gider.
- Teknik: aktarıcıda `pdfYap.mjs` ve `POST /aktarici/belge/pdf` (üye; satır ve harf sınırlı; dışarıya hiçbir şey gitmez, yeni ücretli hizmet yok); `servis/disaAktar.pdfSatirlari`; sayfa kendi PDF’ini metin olarak geri okur; `belgeNotlari` B11–B22, `haric`.

## 2.25 (05.12.2026)

- Yeni (öneriler): seçili metni değiştiren öneride **çıkan ve giren sözcükler işaretlidir** (paragraf kartında ve Asistan konuşmasında); baştan yazılmış metin eskisi/yenisi olarak gösterilir.
- Yeni (belge penceresi): **Bul ve değiştir** (araç çubuğunda büyüteç, Ctrl+H / Ctrl+F); Türkçe büyük/küçük harf; tek **Geri al** ile toplu değişiklik geri alınır.
- Değişiklik (Word indirme): listeler **Word’ün kendi numaralandırması**; her sayfanın altında **sayfa numarası**. UDF değişmedi.
- Teknik: `kelimeFarki`, `bulDegistir`; Word dosyasında `numbering.xml` (adı “KCD” olan listeler) ve `footer1.xml`; sayfa ve aktarıcı bu listeleri okurken sayar (Drive’da dönüştürme gerekmez).

## 2.24 (04.12.2026)

- Düzeltme (hukuk): ceza davasında da şüpheli ve sanık dilekçesinde **MÜDAFİİ** yazar (hukuk davasında davalı yine VEKİLİ); bu kuralın avukat onayı belge denetimine de işlenir; yıllık resmî tabloların hepsi yeni yılın rakamı eksikse söyler.
- Düzeltme (Asistan): okunamayan tek bir belge artık isteği durdurmaz (adı söylenir, **Okunanlarla devam et**, yanıt neyin girmediğini yazar); dosya klasörünün bütün alt klasörleri listelenir; **Emsal ara** yazdığınız konudan başlar; seçili metni iyileştirirken işaretli belgeler de okunur ve kaç tane olduğu gönderilmeden görünür; belge işaretlemek belgeleri her seferinde yeniden indirmez.
- Düzeltme (UYAP): sayfanın okuyamadığı PDF (tarama, Word’den yapılmış PDF) Drive’da okunur; okuma kopyası büronun Drive’ında kalır.
- Değişiklik (dosyadaki belge): taslak listeden, karttan ve düğmeden aynı biçimde, tam sayfa açılır; **‹ Dosyaya dön** geri götürür; tek bir Asistan taslakla birlikte gelir, yazdığınız ve eklediğiniz kalır.
- Yeni (Asistan): seçmeden birden çok paragraf ya da bir bölüm değiştirilebilir (“2. ve 3. paragrafı birleştir”, “sonuç ve isteme … ekle”).
- Yeni (Word/UDF şablonu): bütün boş alanlar için tek seferde öneri; boş alanlar işaretli olarak Drive’a kaydedilebilir; Drive’da sonradan değişmiş şablon için neyin taşınacağı gösterilir ve yeni hâliyle sürdürülür.
- Teknik: aktarıcıda `POST /aktarici/belge/oku` (üye; yalnız PDF, boyut sınırlı; silme yok); `adliYer`/`bolumBul`; `servis/klasorTara`; dosyanın konuşması tek örnek olarak belge penceresine taşınır.

## 2.23.2 (04.12.2026)

- Mali › Özet: **Net** (tahsilat − masraf) rakamı kaldırıldı. Masraf ayrı ödenir; kendi rakamı olarak durur, tahsilattan düşülmez.

## 2.23.1 (04.12.2026)

- Düzeltme (şablon): gerçek programda Word ve UDF şablonu hiç açılamıyordu (“Şablonun asıl dosyasına erişilemedi”), Drive bağlı olsa da; artık açılır. İşaretli yeri (`{{…}}`) olmayan Word/UDF şablonunda, ne istendiği yazıldıysa ya da belge seçildiyse Asistan şablonun dilini ve düzenini örnek alarak yazar (sayfa biçimi aktarılmaz ve bu söylenir).
- Değişiklik (büro): büro yalnız işi ayırır. Şablonlar ve yeni müvekkil klasörleri her zaman ofisin (KCD) Drive’ındadır; **Büro ekle** penceresi artık klasör sormaz.
- Düzeltme (ekranlar): renkli yan menüde **Yeni** düğmesi menüyle aynı renge boyanıp kayboluyordu; büro seçici arama kutusuyla aynı kutuda ve büro adı tam okunur; dosyanın Asistan panelinde selamlama işareti kenara yapışmaz, ortada durur; telefonda Müvekkiller satırları üst üste binmez; telefonda **Yeni** menüsü saydam değildir; Belgeler başlıkları kelime ortasından bölünmez.
- Görünüm: yan menünün başında büro seçici ofis adının altında tek satır; **Ara** ve yuvarlak **+** (Yeni) aynı sırada; düğmeler yuvarlak, kartlar daha yumuşak köşeli; menü en dar hâlinde 212 px.
- Değişiklik (Bugün): **14 gün** seçeneği kalktı; Gün görünümünde ajandanın altında **Önümüzdeki günler** listesi var.
- Değişiklik (Mali › Özet): tahsilat, masraf, net ve kalan alacak tek sırada; grafik kartı **Aylara göre tahsilat**, borçlu listesi **Kimden alacak var**.
- Teknik: aktarıcıya yalnız okuyan `GET /aktarici/belge/bayt` (üye; bağlı klasörlerin altındaki Word/UDF; kopya ve yazma yok); `driveAktarici.oku` bunu kullanır; `sablonKoku` ve `muvekkilKoku` yalnız ana büro.

## 2.23 (04.12.2026)

- Yeni (birden çok büro): iki ya da daha çok açık büro olunca yan menünün başında (telefonda **Daha**’da) **büro seçici**; Bugün, Dosyalar, Müvekkiller, Takvim, Mali ve Belgeler seçilen büroyu gösterir, her satırda renk ve kısa ad durur. Yeni dosya ve müvekkil seçili büroda açılır (formda **Büro**). İki büro yazılı eski kayıtlar “Bunları göster” ile listelenir; hiçbiri kendiliğinden değiştirilmez. Boş hücre ana büronundur.
- Yeni (**Ayarlar › Ofis › Büro ekle**, yalnız yönetici): kısa ad, ad, renk, duruşma ve görev takvimi (Google Takvim kimliği + **Dene**), müvekkil ve şablon klasörü (+ **Dene**), çalışanlar, klasöre yazma anahtarı; satırda eksikler yazar. Büro kapatılır, silinmez; hiçbir takvim girişi ya da Drive dosyası silinmez ve deneme girişi açılmaz.
- Yeni (büronun yansıması): büronun kendi şablon klasörü varsa o, yoksa ana büronunki; yazılabilir takvimi olmayan büronun kaydında form bunu uyarı olarak söyler; Asistan hangi büro için yazdığını bilir. KCD antetli rapor her büro için aynıdır; büro profilindeki antet, vekil ve logo alanları kalktı.
- Asistan ve belge: “/düzenle” ve düz yazılmış düzeltme isteği açık belgeyi doğrudan değiştirir; incelemede **Git** yanında **Öner**; `{{…}}` işaretli metin şablonunda yalnız işaretler doldurulur (her değer tek satır; okunamayan yanıttan kâğıt yapılmaz; hepsi biliniyorsa model çağrılmaz); korumalı Word/UDF şablonunda alanlar çok satırlı yazılır ve boş alan kaldıysa **taslak indir** var; dosyada **Şablonsuz** seçilince klasör belgesi okunacaksa ikinci **Gönder** beklenir, şablonsuz yazıda şablon uyarısı çıkmaz; yarım kesilen cevap bunu söyler; telefonda öneri kartı kutuyu ekran dışına itmez; şablon listesinde telefonda ⋯ menüsü; klavyeyle alt listeler, uzun şablon listesinde arama; Asistan sayfasında yan yana düzenleme, “Tam sayfa” bağlantısı, gönderince şablon seçiminin temizlenmesi ve dosyanın belge paneli başlığı düzeldi.
- İçtihat: **/emsal** Asistan sayfasında açık belgeyle de çalışır; arama daha uzun gerekçe parçası okur ve ilk 6 adayı tam metinden puanlar (daha çok model kullanımı), sonuç yoksa kelimelerden herhangi biriyle yeniden dener, Anayasa Mahkemesi araması düzeldi; karar penceresinde puan satırı; büro arşivindeki bir kararın üzerine **Düzelt** ile yazmayı sunucuda yalnız yönetici yapabilir.
- Düzeltme (ekranlar): telefonda Asistan sayfasından açılan yazı ve Word/UDF şablonu görünmüyordu (10 piksellik şerit kalıyordu), artık bütün ekranı kaplar; telefonda **Müvekkil raporu** İşlemler menüsüne döndü; konuşmada yeni soru ve yanıtı görünen yere gelir; kayıtları okunmuş boş sekme “Önce büro kayıtlarına bağlanın” yerine “Bu sekmede dosya yok” der; telefonda Yedekleme kartının ikinci düğmesi kesilmez.
- Gizlilik: “Web’de ara” kilidi sayfa yenilenince de kalır; müvekkilin ilgili kişisi **Taraf adlarını maskele** ile gizlenir; taraf adı büyük/küçük harf farkıyla aynı etikete düşer.
- Teknik: `hizmet/aktarici/buroKur.mjs` ve `POST /aktarici/buro` (yönetici; Google’a yalnız GET); `alan/buro`; `google/buro.ts`; Word dosyası Drive kopyası olmadan okunur (`docxMetni`, numaralandırmalı belge dışında); iki adımlı dilekçede ikinci adım seçilen belgelerin hepsini okur; görevin ağırlığı sağlayıcıya ipucu olarak gider; uzun istek reddi tanınır, akışta kullanım sayısı alınır. İçtihat makinesindeki `ictihat.py` değişikliği makine güncellenince geçerli olur.

## 2.22.4 (04.12.2026)

- Yeni (belge yazmak): dosya başlığındaki ve satırlardaki “… dilekçesi aç” düğmeleri ile “Yeni belge” penceresi kaldırıldı. **Ekle › Belge**, **Yeni › Belge**, **Bununla yaz** ve düz yazılmış istek Asistan’a gider; yalnız **Şablonsuz** / **Şablonla** sorulur. Tür listesi ve penceredeki taraf (davacı/davalı) sorusu yoktur; ne istendiği kutuya yazılır. Model yoksa dosyada **Belge** boş sayfa açar.
- Yeni (anlama): düz yazılan istek programın kendisince okunur, modelden bağımsız ve ek çağrısız (`alan/asistan/istekAnla.ts`): belge, müvekkil yazısı, durum/inceleme/kronoloji raporu, özet, süreler, eksikler, karşılaştırma, belgelerde arama, taslağı gözden geçirme, emsal; tek harflik yazım hatası bağışlanır. Klasörden seçilmemiş belge okunacaksa önce gösterilir. Görev × ile kaldırılırsa aynı cümle düz soru gider. “Öneri: … olarak çalıştır” düğmesi kaldırıldı. Anlaşılmayan cümle eskisi gibi düz sorudur.
- Düzeltme (gizlilik ve dosyanın Asistanı): “00 …” biçimli ve alışılmadık aralıklı telefonlar gizlenir; çok uzun belgenin sonu okunur; klasör okunmadığında kutu ve model bunu bilir; görevin okuduğu klasör belgeleri sonraki sorularda kalır ve konuşmaya özeldir; dosya notları Asistana gider.
- Düzeltme (şablon): kutuya yalnız “şablon”, “şablon nerde” ya da “/şablon” yazılınca ofis şablonları listelenir; seçilen şablonla yazma görevi başlar, modele soru gitmez.
- Düzeltme (telefon): dosyanın Asistan panelinde başlık, yanındaki düğmeler yüzünden harf harf alt alta düşüyordu; düğmeler artık başlığın altındaki satırda.
- Teknik: `komutlar.sablonIstegi`; `maske.ts` ve `numaraDenetimi.mjs` aynı yeni kalıplar; `metinSinirla` (baş + son); `turKur.klasorOkunmadi` → `hazirla`; konuşma başına kaynaklar. KCD antetli müvekkil raporu her büro için aynı kalır.

## 2.22.3 (03.12.2026)

- Görünüm (Asistan ilk ekranı): selam, soru kutusu, gizlilik notu ve “Son konuşmalar” sayfanın ortasında, sütun içinde tek sol kenarda; geniş ekranda biraz aşağıdan başlar. “Tümünü sil”, “Son konuşmalar” başlığının sağında küçük kırmızı bir bağlantıdır.
- Yeni (Asistan): soru kutusunun altında **Web’de ara** düğmesi. Kapalı başlar, yalnız basıldığı konuşmada hatırlanır; web’de yalnız açıkken aranır (önceden her serbest soruda aranıyordu). Dosya konuşmasında, görev seçiliyken ya da belge veya karar ekliyken görünmez.
- Yeni (isteğe bağlı anahtar): **Tavily (web araması)**, Ayarlar › Asistan ve İçtihat › Anahtar ekle; adres gerekmez, “tvly-” ile başlar, yalnız arar ve model olarak listelenmez. Anahtar varsa arama yalnız Tavily’ye gider ve yalnız sorunun metni gönderilir (dosya, geçmiş ve kurallar gitmez; telefon, kimlik ve banka numaraları gizlilik süzgecinde gizlenir; soruya yazılan adlar gider). Yanıtı seçilen model yazar: “Web'de arandı (Tavily anahtarıyla)” ve kaynaklar. Tavily reddeder, sınırı dolar, ulaşılamaz ya da sonuç bulamazsa yanıt aramasız gelir ve nedeni yazar. Anahtar yoksa kendi araması olan sağlayıcı düğme açıkken yine arar. Tavily’nin ücretsiz planının aylık sınırı vardır.
- Teknik: `istekKur` web’i yalnız `webde` ile ister; aktarıcıda `soruAyikla` + `tavilyAra` (`api.tavily.com/search`, temel arama, en çok 5 sonuç, soru en çok 400 karakter); anahtar kasada `arama:<sahip>` altında durur, kişinin kendi anahtarı ofisinkinden önce gelir; neden `web.neden` alanında döner. Testler: `webAra.test.mjs`, `WebAnahtari.test.tsx`, `TavilyAnahtari.test.tsx`, `WebSatiri.test.tsx`, `IstekWeb.test.ts`.

## 2.22.2 (03.12.2026)

- Düzeltme (Mali): “Dosyaya bağla” hiçbir şey yapmıyordu (düğme yalnız arkadaki sekmeyi değiştiriyor, pencere açık kalıyordu). Şimdi `DosyayaBaglaPenceresi` açılır: dosyalar `dosyaUyumu` ile (mahkeme + esas no katlanmış) uyanlar önce, sonra arama; `kayitMuvekkileBagla` ile yazar, yanıt pencerede söylenir, ret pencerede kalır. Test: `MaliDosyayaBagla.test.tsx`.
- Düzeltme (Mali): Eşleşmemiş sayısı ve pencere listesi tek işlevden (`yalnizYeniler`, `oturum/temizBaslangic.ts`). Sahibin durumunu (başlangıç tarihi, adsız, tarihsiz, iptal/silinmiş, tüm yıllar) kuran testlerle bu sürümde yeniden üretilemedi; sayı ve liste artık aynı işlevden. Test: `MaliEslesmemisSayi.test.tsx`.
- Kaldırıldı: makbuz takibi / e-SMM (uyarı satırı, kartlar, müvekkil sayfası sütunu ve alanı, sürüm notu). Veri sütunları ve `maliOzet` sorguları duruyor.
- Düzeltme (Asistan): serbest konuşmanın yönergesi artık hukuk dışı soruları da yanıtlar (`yonerge.ts`, `serbest`); “arama yapabilen anahtar ekleyin” satırı anahtar kelime kapısı olmadan her cevabın altında; kaynak göstermeyen “uyumlu” (Command Code) cevabı arama sayılmaz, arama anahtarına gider (`modeller.mjs`).
- Yeni (Asistan): Son konuşmalar tek kart; satır başına tür simgesi, ⋯ menüsü (Aç, Yeniden adlandır, Sil), onaylı silme (`sohbetKaldir`), “Tümünü sil”; “Tümü” yalnız 10’dan fazlada. Ad şifreli kayıtla birlikte saklanır.
- Yeni (görünüm): Bugün satırlarında tür kutusu; Asistan başlığı Bugün gibi, `AsistanIsareti`, kutu kenarı cevap gelirken dört renkte döner (hareket azaltılmışsa durağan).

## 2.22.1 (03.12.2026)

- Yeni (Asistan): açık konuşmada sayfa başlığında **‹ Asistan** (başlangıç ekranına döner; konuşma silinmez, “Son konuşmalar”da kalır, sürüyorsa en üstte) ve **Yeni konuşma** (kalem simgesi). Dosyanın Asistan panelinde aynı simge “Geçmiş”in önünde; başlıktaki bütün düğmeler tek boy ve tek orta çizgide. Sayfanın konuşmaları artık dosya konuşmaları gibi saklanır; sürmekte olan bir konuşmadan çıkmak onu durdurmaz, başka bir konuşmada soru sorulabilir.
- Yeni (web araması, kendi anahtarınızla): dosyaya bağlı olmayan düz sorularda sağlayıcının kendi arama aracı gider: Claude `web_search` (`max_uses` 3), OpenAI Responses `web_search` (`max_tool_calls` 3), Gemini `google_search` (arama sayısı sınırı sağlayıcıda yok; istemde “en fazla 3” denir, bağlayıcı değildir), Z.AI sohbetinin `web_search` aracı (search-prime; sonuçlar cevabın `web_search` alanından). Başka her sağlayıcıya (Command Code, “Başka”, NVIDIA …) API şeklinin aracı güvenle önerilir (OpenAI şekli `web_search`, Anthropic şekli `web_search_20250305`); sağlayıcı reddederse (400/422) 24 saat bellekte hatırlanır ve program önce başka bir anahtarla (Claude, OpenAI, Gemini, Z.AI sırasıyla) arar, sonuçları kaynak metin olarak seçili anahtarla cevaplar (“Web'de arandı (Claude anahtarıyla)”); arama yapabilen anahtar yoksa cevap aramasız gelir ve anahtar eklemenizi söyler. Dosya paneli, belge ve yazım işlerinde hiç gönderilmez, başka anahtara da geçilmez. Maske tüm istemde aynen geçerli; açık e-posta ya da kart numarası yine reddedilir (R-22). Arama ücretini arayan anahtarın sağlayıcısı o anahtara yazar; Cloud projesinde yeni hizmet yok, Vertex kullanılmadı.
- Düzeltme (Mali): “Gözden geçir” penceresindeki “Masrafta N eşleşmemiş · tüm yıllar” bağlantısı sayıyı bir kuralla, listeyi başka kuralla veriyordu (pencere “Eşleşmemiş kayıt yok.” diyebiliyordu). Pencere artık tam sayılan kayıtları listeler, her birinde “Müvekkile bağla”; temiz başlangıçtan eski kayıtlar “Eski kayıtlar · n” düğmesinde.
- Düzeltme (Müvekkil raporu): kısa rapor boş ikinci sayfa basıyordu (sayfa yüksekliği A4’ten az bırakıldı); “Bu rapor yalnız muhatabının bilgisi içindir…” notu sayfa altına, adres çizgisinin üstüne, 7,5 pt, gri ve ortalı; imzanın altındaki siyah çizgi kalktı. Çok sayfalı raporda not, son sayfada içeriğin ardından gelir.
- Yeni (Bugün): boş günler tek sessiz sıra (“5–7 Aralık · boş”, tek gün “Pazar 6 Aralık · boş”), bugün boşsa “Bugün · Perşembe 3 Aralık · iş yok”; “Bu gün için iş yok.” blokları kalktı. Gün şeridi Apple Takvim gibi: gri baş harf, 30 px daire, seçili gün dolu daire. Gün listesi en çok 1100 px.
- Teknik: testler `webAra.test.mjs`, `webArama.test.ts`, `WebSatiri.test.tsx`, `KonusmaDugmeleri.test.tsx`, `sohbetSerbest.test.ts`, `MaliBagsizPencere.test.tsx`, `bosGunler.test.ts`; `webAra.mjs` ve `webAraCagri.mjs` Dockerfile’a eklendi. Anthropic aracı sürümü: `web_search_20250305` (SDK bu makinede kurulu olmadığından türlerden doğrulanamadı).

## 2.22 (03.12.2026)

Mühendislik incelemesinin (47 bulgu) doğrulanan her maddesi ve 03.12'de ekranlarda bulunanlar. Her düzeltme önce hatayı gösteren bir testle başladı.

- Düzeltme (hesaplar): tarife, hesap düğmesine basılan günden değil kuralın gününden okunur. 12 hesapta isteğe bağlı gün alanı var (boşsa bugünün tarifesi, “avukat onayı bekliyor” yazılı). Her icra tahsilatının harcı kendi gününün oranıyla; o yılın oranı yoksa hesap 0 % saymaz, tabloyu adıyla ister. Damga ve SGK tavanı ücretin ait olduğu dönemden (kıdem ve ihbarda çıkış günü); Temmuz tavanı ayrı satır olarak girilebilir, bordro her ayın tavanını kullanır. Kayıtlı hesap listelerini (ödemeler, tahsilatlar, alacaklılar, dönemler) ve bordro yılını saklar; paket notu yeniden açılır; eski not “eksik” diye açılır. Paketin ana parçası hesaplanamazsa başka bir parçanın tutarı sonuç diye gösterilmez. İcra kapağında ¾ indirim anahtarı görünür. Netten brüte en küçük brütü bulur. Bilirkişi ücreti yerleşik 2026 tutarlarını değil Resmî tablolardaki satırı kullanır. Senaryo B, A’nın kaynak satırını silmez. Diğer küçük düzeltmeler: Temmuz hatırlatması, eksik tarife yılı, sermaye oranı uyarısı, artık gün uyarısı, “hesabı hesabı”.
- Yeniden onay: kıdem, ihbar, işe iade, kötü niyet, ayrımcılık, sendikal, brütten nete, netten brüte, icra dosya hesabı (03.12.2026’dan önceki onaylar sayılmaz).
- Düzeltme (büro): asistanın taslağa koyduğu tarih ya da kaynak verilen belgelerde yoksa “doğrulanmış olgu” sayılmaz. Toplu içe aktarma yalnız yazılanı sayar; çakışma ve bekleyen ayrı. Okunamayan anlaşma, taksit ya da masraf tablosu “okunamadı” der (Mali, müvekkil sayfası, dosya kapatma). Soruşturma ve arabuluculuk dosyası yeniden açılırken ya da duruşma sonucunda İstinaf, Yargıtay ya da Karara çıktı olamaz. Ceza dosyasında bilirkişi raporu HMK 281 süresi diye önerilmez. 25 MB’tan büyük UYAP evrakında Drive kutusu kapalı gelir. Aşama görev listesi, ofis talimatı ve üslup örneklerini yalnız yönetici değiştirir. Dosya kapatılınca gelecek duruşma ayrı cümleyle söylenir. İçtihat ve emsal aramasında yanıt vermeyen kaynak söylenir.
- Düzeltme (güvenlik ve dayanıklılık): dolu bir hücreye parmak izsiz yazım ve parmak izinin dışındaki hücreye yazım reddedilir. Aktarıcı açık e-posta ve kart numarasını modele göndermez. Tekrarlanan kayıt “son güncelleme”yi geri almaz. Takvimde aynı duruşma iki kez oluşmaz; takvim ve içtihat çağrıları 30 sn’de kesilir. Büyük PDF açılımı sınırlı. Excel’de kesilen uzun hücreler “Okunuşu” sayfasında listelenir. Geri yüklemede yarım kalan fotoğraf yazımı “yarım” sayılır. İçtihat içe aktarmada çift karar atlanır; sayfalama sınırlı. Özel model adresi denetlenen adrese sabitlenir. “Her yerde çıkış” kalıcı yazılamazsa söyler. Yayında yeni sürüm veritabanına ulaştığı görülmeden trafik almaz.
- Yeni görünüm: Bugün selamla açılır; “Dikkat bekleyenler” kenarda ince şeride katlanır; vurgulu satırlar ve sağ sütunlar tek hizada, “·” satır başına düşmez. Mali grafiği 2.20’deki sade biçimine döndü (bu yıl yeşil, geçen yıl gri, tutar üzerine gelince); bütün uyarılar grafiğin üstünde tek satır. Dosya Özet’inde “Son işlemler” kalktı: solda dava özeti, sağda sıradaki işler; uzun özet kartın dışına taşmaz. Müvekkil raporunda kapanış ve imza bölünmez, sıradaki tarih tekrarlanmaz, yapılan işlemler gerçek kayıtlardan. Geri yükleme penceresi ekip listesinin korunduğunu söyler.
- Teknik: doğrulama testleri `R-<n>` adlarıyla; yeni yolculuk `2.22-ekran`; `GET /aktarici/saglik`; `updateCells` kalktı; `npm run yayinla` kalktı (yayın yalnız GitHub üzerinden). Geri dönüş: 2.21.1 (00215).

## 2.21.1 (03.12.2026)

- Düzeltme: sayfanın “Yeni” düğmesi ile programın “Yeni” düğmesi üst üste biniyordu. Artık tek “Yeni” vardır, yan menüde “Ara”nın altında; açılan menüde bulunduğunuz sayfanın türü en üsttedir (müvekkil sayfasında “Dosya · bu müvekkil için”, müvekkil dolu gelir). Telefonda alttaki ＋ aynı menüyü açar. Dosya sayfasında dosyaya bir şey eklemek “Ekle” düğmesidir.
- Düzeltme: Asistan panelinin başlığında “Düzenleyiciyi aç” genişlet simgesinin altında kalıyordu; başlık yeniden dizildi. Dosya yeniden açılınca Asistan boş başlar; eski konuşmalar silinmez, başlıktaki **Geçmiş** düğmesinde en yenisi üstte durur.
- Düzeltme: müvekkil sayfasındaki kartlarda satırlar ortaya kayıyor ya da içeri giriyordu, Mali özetteki tutarlar kartın ortasındaydı; yan yana kartlar boşuna uzuyordu. Bütün ekranlarda başlık, satırlar ve çizgiler aynı sol kenarda, tutarlar aynı sağ kenarda; kartlar içerikleri kadar uzun.
- Yeni: Mali grafiği Ocak’tan bu aya bütün ayları gösterir; tutarlar çubukların üstünde, ince ızgara; bir aya basınca o ayın tahsilat ve masrafları altta listelenir; “Geçen yılla karşılaştır” aynı ayları yan yana koyar. “Dosyaya bağlanmamış kayıtlar” kartı katlanır.
- Yeni: müvekkil sayfasında **Vekâletname** sekmesi ve “Vekâletname ekle”; Yeni menüsünde Vekâletname; Bugün ve “Vekâleti yaklaşan” doğrudan bu sekmeyi açar. Simgeler Apple’ın çizgisinde yeniden çizildi (Apple’ın kendi simgeleri lisansı gereği web’de kullanılamaz); renkler Apple sistem renklerine çekildi.
- Teknik: yalnız görünüm ve gezinme; kayıtlar, komutlar ve sunucu değişmedi (vekâletname mevcut `ayarYaz` ile yazılır). Satır sınıfı `ks` → `kr` (kabuk.css çakışması). Yeni yolculuklar `2.21.1-dugme` (190+ ekran, üç boy, panel kapalı/açık/geniş) ve `2.21.1-hiza` (her kartta kenar ölçümü). Geri dönüş: 2.21 (00212).

## 2.21 (03.12.2026)

- Yeni görünüm: bütün ekranlar avukatlarla birlikte seçilen resimlere göre yeniden çizildi. Sakin, açık zemin; büyük sayfa başlığı; sayfanın bölümleri altı çizili sekmeler; her ekranda tek bir dolu düğme; her şey ölçülerek aynı kenarda hizalı.
- Yeni: renk ailesi olarak **Klasik mavi** yeni kullanıcıların varsayılanıdır; **Grafit** eklendi; Gökyüzü kalktı (seçmiş olan Klasik mavi görür). Lagün, Zümrüt, Alacakaranlık ve Pudra duruyor; açık ve koyu temada.
- Yeni: **Bugün** günün akışıdır; sıradaki duruşma kendi saatinde renklenir; Gün / Hafta / 14 gün seçilebilir. Sağda tek bir “Dikkat bekleyenler” listesi; Hukuki gündem altta kapalı tek satır.
- Yeni: Dosyalar, Müvekkiller, Belgeler ve hesap listesi aynı tabloyla gösterilir: türüne göre renkli simge, müvekkil baş harfleri, durum ve aşama hapları, sorumlunun rengi. Dosyanın aşaması tek satırdır (biten yeşil, şimdiki mavi, gelmeyen gri).
- Yeni: Mali önce yılın tahsilatını ve kimden ne kadar alacak kaldığını gösterir; hesap ekranı solda bilgiler, sağda sonuç ve adımlardır; Asistan sayfası selam ve son konuşmalarla açılır; belge düzenleyicide yan menü simgelere küçülür. Ayarlar sadeleşti: teknik satırlar kalktı, yönetici araçları her sayfada tek “Gelişmiş” satırında.
- Yeni: pencereler, menüler, seçiciler, takvim ve onaylar tek biçimdedir; “Dosyayı kapat” neyin kapanıp neyin kaldığını söyler; toplu işlemler ne yazılacağını önce listeler; bildirimler tek yerde, “Geri al” ile.
- Teknik: yalnız görünüm; kayıtlar, komutlar, hesaplar ve sunucu değişmedi. Ortak parçalar `src/ui/ds` (`SayfaBasligi`, `Sekmeler`, `Tablo` grupları, `FormIzgara`, `Dugme`, `Pencere`, `MenuSatiri`, `tintOf`), tek bildirim saati, yolculuklarda kenar ölçümü (`kenarOlc`). Geri dönüş: 2.20.1 (00209).

## 2.20.1 (03.12.2026)

- Yeni: **Başka (adresini yazın)** artık tanımadığımız her sağlayıcı için çalışır. Adresi olduğu gibi yapıştırın (sonda / ya da /chat/completions, /models, /messages olabilir; /v1 yazmasanız da denenir); servisin türü (OpenAI ya da Anthropic biçimi) soru göndermeden, yalnız model listesine bakılarak bulunur. Liste yoksa bir model adı yazarsınız; anahtar “Henüz denenmedi” kalır ve ⋯ menüsündeki **Kısa bir soruyla dene** düğmesi (yalnız sizin tıklamanızla, en çok 5 sözcük cevap, sağlayıcı ücret alabilir) Z.AI için de aynı şekilde sunulur. Birbirinden farklı adresli iki “Başka” anahtar her yerde ayrı kalır.
- Düzeltme: Anahtar eklendikten sonra açılan model penceresi ilk anahtarın modellerini gösteriyordu; artık yeni anahtarınkini gösterir.
- Teknik: `saglayiciBul.mjs` (adres temizleme, GET ile biçim bulma), anahtar kaydında `bicim` ve `liste`, `denemeYok`, `kisa` istek bayrağı, Anthropic biçimli adres için SDK `baseURL`.
- Düzeltme: İkinci anahtar eklemek çalışmıyordu. **Z.AI** ve **Command Code** artık tanınan sağlayıcıdır (adres yazmak gerekmez). **Dene** artık hiçbir modele soru göndermez, yalnız sağlayıcının ücretsiz model listesine bakar; Z.AI böyle bir liste vermediği için “Henüz denenmedi” kalır ve ekran nedenini söyler. Anahtar reddedilince sağlayıcının kendi sözü ve ne yapılacağı yazılır; bakiye ya da kredi yokluğu artık “anahtar yanlış” diye gösterilmez.
- Teknik: `zai` ve `commandcode` sağlayıcıları (`modelAdaptor.mjs`), `bakiye_yok` ve `kredi_yok` kodları, hata yanıtında `ayrinti`, başka adresli anahtarı adayda `anahtar` ile ayırma.
- Düzeltme: Resmî tablolarda önerileri kaydetmek karışıktı: şeritteki sayı, kartın sayısı ve satırdaki “Öneri bekliyor” işareti birbirini tutmuyor, kaydedilen öneri listeden kalkmıyordu. Artık tek sayı vardır; kaydedilen, düzeltilip kaydedilen, elle yazılan ya da “Yanlış” denen öneri dört yerden birden kalkar ve ertesi günkü denetimde, kaynak başka bir rakam yayımlamadıkça geri gelmez. “N tablo girilmedi” rozeti, “Girilmedi” yazan satırlarla aynı sayıdır.
- Yeni: öneri pencereleri sadeleşti. Her öneri tek cümledir; her satırda yalnız **Kaydet** ve **Yanlış** vardır; rakamı düzeltmek için rakama dokunulur. “Hepsini kaydet (N)” yazılacakları listeler ve bir kez sorar. Eski dönemler pencerenin altında kapalı tek satırdadır.
- Teknik: rakam karşılaştırması yazılışa bakmaz (%39,75 ile 39,75 aynı rakam); aktarıcıda `oran/islendi` ve `islenenler`; sayfada tek paylaşılan durum kopyası. Geri dönüş 2.20 (`docs/BAKIM.md` §3: `islenenler` bir kez kaybolur, tablolara dokunulmaz).

## 2.20 (02.12.2026)

- Yeni: 74 hesabın tamamı tek sayfada, tek biçimde çalışır. Sonuç bir cetveldir; her kalemin dayanağı, okunan tablo ve dönem yazılıdır. Kopyala, yazdır, dosyaya kaydet ve “Yeni oranla karşılaştır” her hesapta vardır. Eski iki ayrı hesap ekranı kalktı.
- Yeni: hesap bir dosyadan açılınca dosyanın bilgisini kendi alır (kesin olanı doldurur, kurala dayananı söyler, birden çok olanı seçtirir); büronun kendi gelirini ve karar niteliğindeki tarihleri asla kendiliğinden almaz.
- Yeni: üç paket (işçilik alacakları, icra dosyası, kira) ayrı hesapları tek cetvelde toplar. Bir bölüm hesaplanamıyorsa nedeni yazılır; hiçbiri hesaplanamıyorsa sıfır değil, neden gösterilir.
- Yeni: 22 tarife ve tablo yılıyla ya da dönemiyle saklanır; hesap olayın gününe ait olanı okur (“Tarife günü”). Bir hesap için geçici bir değer girilebilir; kayıtlı tabloya dokunmaz. Avukatın doğrulaması gereken tarife günü kuralları “avukat onayı bekliyor” diye işaretlidir.
- Yeni: Resmî tablolar ekranı sadeleşti. Öneri tek cümledir; Onayla, Düzelt, Reddet ve “Hepsini incele” ile topluca karar verilir. Reddetme bütün büro içindir ve geri alınabilir. Toplu yapıştırma önce gösterir, sonra tek kayıtla yazar. Resmî Gazete ve Hukuki gündem yalnız bugünü ve son 14 günü gösterir; ham yayın dizini gösterilmez.
- Yeni: oranlar günde bir kez, ilk oturumda resmî kaynaklardan denetlenir; zamanlayıcı ya da ücretli hizmet yoktur. Yazma yine yalnız yönetici onayıyladır.
- Yeni: borçlu ödemeleri dosyanın kendi kaydıdır (Mali’deki büro gelirinden ayrıdır) ve Geçmiş’te kendi adıyla görünür. Kaydedilmiş hesaplar ve borçlu ödemeleri not listesine, emsal metnine, çıktıya ve Asistan’a not olarak gitmez.
- Yeni: Ofis onayları ve avukat onayları topluca verilebilir; onaylanamayanların nedeni yazılır. Asistan yanıtında kaynak işaretleri ve paragraf numaraları vardır. Yedek kartı yedeğin hangi yoldan yazıldığını gösterir. “Klasik mavi” renk seçeneği eklendi.
- Bilinen eksik: AAÜT, harç, damga ve veraset rakamları Resmî Gazete’den yalnız duyurulur, rakam çıkarılmaz; elle girilir. 2.19.2’ye geri dönülürse büro reddleri ve duyurular kaybolur (`docs/BAKIM.md` §3).
- Teknik: `hesapKatalogu` (74 + 3), `hesapBaglami`, `hesapSonucu`, `tarifeGunu.ts`, `paketler.ts`, `HesapEkrani`, `HesapCetveli`, `TabloYanEditor`; sayım `node araclar/hesapSayim.mjs` (74/74). Yeni paket ya da ücretli hizmet yok. Geri dönüş: 2.19.2 (00203). Yayından önce doğrulanmış yedek görülür.

## 2.19.2 (02.12.2026)

- Düzeltme (önemli): 2.16’dan beri günlük yedek alınamıyordu (son sağlam yedek 01.12.2026 12:53). Yedeğin Drive’a iki adımlı gönderimi, programın kendi Drive güvenlik kapısına takılıyordu; kayıtlar veritabanında duruyordu, eksik olan Drive’daki günlük kopyaydı. Artık ikinci adım yalnız Google’ın az önce verdiği adrese yapılır; bu yol tutmazsa 5 MB’a kadar yedek, 2.15’e kadar haftalarca çalışan tek parça yolla gönderilir. Silme yasağı ve kapının öbür kuralları değişmedi.
- Düzeltme: başarısız yedek artık hangi adımda ve neden kaldığını söyler; “Neden bilinmiyor” ve yanlış “internet bağlantınızı kontrol edin” satırı kalktı.
- Teknik: `hizmet/aktarici/koruma.mjs` (oturum defteri), `yedek.mjs`, `drive.mjs`; yeni paket ya da hizmet yok. Yayından sonra yönetici “Şimdi yedekle” ile dener. Geri dönüş: 2.19.1 (00200).

## 2.19.1 (02.12.2026)

- Düzeltme: Asistan kutusuna “/” yazınca açılan liste kesiliyor, kutunun üstüne biniyor ya da hiç görünmüyordu; ayrıca ＋ ile açılandan farklı, eski iki satırlı listeydi. Artık “/” ve ＋ aynı tek listeyi açar; yazdıkça süzülür; liste kutunun üstünde (yer yoksa altında) açılır, pencereden taşmaz, kendi içinde kayar. Dosya panelinde, Asistan sayfasında ve belge penceresinde aynıdır.
- Teknik: yalnız ekran (liste kendi katmanında çizilir); sunucu ve veri değişmedi. Geri dönüş: 2.19 (00197).

## 2.19 (02.12.2026)

- Yeni: Asistan her yerde yalnız bir kutudur. İki denetim vardır (＋ ve gönder); ＋ ya da “/” tek bir liste açar: Belge ekle, sonra dosyaya en uygun görev başta olmak üzere görevler. Dilekçe türü ve şablon aynı listenin içinde seçilir; seçim kutuda tek bir bilgi olarak durur (“Cevap dilekçesi · şablon · 8 belge”, Değiştir ve ×). Okunacak belgeler bu bilgiye dokununca görülür ve çıkarılabilir; gönderilmeden hiçbir şey okunmaz. Asistan sayfası aynı kutudur, ortada.
- Yeni: bütün ekranlar dokuz ölçüye göre gözden geçirildi; dokuzuncusu “hiçbir şey iki kez, hiçbir şey istenmeden”. Yinelenen şeritler, etiketler, açıklamalar ve düğmeler kalktı; içerikten önce en çok yedi denetim vardır; telefonda sekme adları kesilmez (sığmayanlar “Diğer”de), aylık grafik sığan ayları gösterir (“Önceki aylar”).
- Yeni: dosya işlemleri yedi başlık; “Dosyayı düzenle…” tek pencere; “Dosyayı kapat”, kaldırma ve iptal düğmeleri kırmızı ve adlı; toplu değiştirme hiçbir dosya seçili olmadan açılır; kapalı dosyalar “Eski kayıtlar” altında.
- Yeni: aranabilir müvekkil ve dosya seçici, tek tarih alanı, iki boyda pencere, tek adımda “Yeni” (on iki tür, Anlaşma dahil), ortak liste ve boş durum; geçici bildirimler kendiliğinden kaybolur, eksik alan alanın yanında sözle söylenir (“Neden yazın”).
- Yeni (yönetici): modeller adlı görevlere bağlanır ve istek görev adıyla gider; ilk model reddeder ya da susarsa yalnız büronun kendi listesindeki sıradaki model denenir, yanıtın altında görev adı ve “yedek model” yazar. Anahtarlar durumunu gösterir (çalışıyor, reddedildi, henüz denenmedi) ve yenilenebilir; durum denetimi hiçbir ücretli istek göndermez. Reddedilen anahtarın büronun mu sizin mi olduğu söylenir.
- Yeni: kaydedilmiş hesap, kullandığı dönemi hatırlar; dönem değişince “Yeni oranla karşılaştır” çıkar. Arabuluculuk ve bilirkişi tarifeleri ile kıdem tavanı için Resmî Gazete’den aday rakam çıkarılır (yine yalnız yönetici onayıyla yazılır); AAÜT, harç, damga ve veraset tebliğleri için okuyucu yoktur.
- Sunucu: tek seferde sığmayan büyük yazmalar (geri yükleme, toplu aktarma, yeni yıl defteri) sürümlü yazılır ve yarıda kalırsa eski hâl bütün kalır; olağan kayıt bugünkü kadar yazma yapar. Ekip fotoğrafı kendi kaydında saklanır; eski fotoğraflar yalnız yönetici “Fotoğrafları taşı” deyip onaylarsa taşınır. Yedeğin ikinci kopyası kapalıdır; elle açılana kadar hiçbir şey gönderilmez. Sürümlü yazmadan sonra artakalan eski tablo parçaları veritabanından kaldırılır (Drive’a dokunulmaz).
- Teknik: yeni paket ya da ücretli hizmet açılmadı. **Geri dönüş yalnız 2.18.1’e (00194) yapılabilir**; 2.18 ve öncesi, büyük bir yazmadan sonra kayıtları okumayı reddeder (`docs/BAKIM.md` §3). Yayından önce doğrulanmış yedek alınır.

## 2.18.1 (02.12.2026)

- Düzeltme (yalnız sunucu, görünen bir değişiklik yok): tablo parçalarının sürüm işaretçisi on haneli sekme numaralarını da okur. 2.19 büyük yazmalarda (geri yükleme, toplu aktarma, yeni yıl defteri) bu işaretçiyi yazmaya başlayacak; bu düzeltme olmadan 2.19'dan geri dönüş kayıtları “bozuk” diye reddederdi. 2.19 için geri dönüş sürümü budur.
- Teknik: `hizmet/aktarici/tabloDeposu.mjs` içinde tek bir desen (`\d{1,9}` → `\d{1,10}`) ve bir test. Veri değişikliği yok. Geri dönüş: 2.18 (00191).

## 2.18 (02.12.2026)

- Yeni: Asistan her yerde tek kutudur (＋ belge ekle, / görev seç, gönder). Görevler komutla (/özetle, /karşılaştır, /süreler, /eksik, /ara, /gözden, /dilekçe, /müvekkil, /rapor, /emsal, /model…) ya da komutsuz düz yazıyla verilir; iş yalnız o tura aittir, eksik olan gönder düğmesinin yanında yazar. On üç satırlık menü, “Araçlar” ve ayrı model seçicileri kalktı.
- Yeni: yanıtın yeri işe göre değişir (sohbet yanıtı, sonuç kartı ya da belge kartı); klasörden okunacak belgeler göndermeden önce gösterilir; bekleme satırı neyin okunduğunu ve iki adımlı taslakta adımı söyler; her yanıtın altında tek satır (okunanlar, süre) vardır; hatalar karttır ve soru kutuya geri gelir.
- Yeni: belge penceresinde seçimin ya da paragrafın üstünde tek balon (dört hazır iş, serbest satır, 1 ya da 3 seçenek, Uygula / Geri al). Şablonun sabit metnini değiştiren öneri reddedilir. Senaryo çubuğu kalktı: “Emsalle güçlendir” İçtihat sekmesinde ve /emsal ile seçimden; gözden geçirme /gözden ile, her gözlemde “Git”.
- Düzeltme: “Düzenleyiciyi aç” artık boş taslak saklamaz; taslak ilk yazılan harfle oluşur ve yazılan hiçbir şey kaybolmaz. Tarih sonuçlarında “Süre olarak ekle” süre formunu dolu açar (tebliğ türü yine sizin seçiminizdir).
- Düzeltme: dosya özeti, müvekkil raporu ve korunan şablonun alan önerileri aynı karar işlevinden geçer; özet isteği işin çaba düzeyini taşır ve klasörü bir kez okur. Ekranlarda “Agent” yerine “Asistan” yazar.
- Gizlilik: sohbetler yalnız bu cihazda, şifreli olarak ve en çok 30 gün tutulur; ortak bilgisayarda tutulmaz (ayrıntı `docs/GIZLILIK.md`).
- Teknik: yeni paket, hizmet, sunucu ya da veri değişikliği yok. `araclar/asistanSkor.mjs` yalnız elle ve `--calistir` ile çalışan bir değerlendirme aracıdır; hiçbir denetimin parçası değildir. Geri dönüş: 2.17 (00188).

## 2.17 (02.12.2026)

- Yeni: dava ve icra dosyasında “Müvekkilin sıfatı” dosyanın kendi alanıdır (Davacı · Davalı · Müdahil, Alacaklı · Borçlu). Yeni dosya ve düzenleme penceresinde seçilir; yeni belge penceresi yalnız boşsa sorar ve “Dosyaya kaydet” ile saklar; dosya başlığında müvekkilin yanında görünür. Eski kayıtlar değiştirilmez: alan ilk kaydedildiğinde eklenir.
- Yeni: dosya başlığındaki ana düğme dosyanın durumuna göre seçilir (sonucu bekleyen duruşma, yedi gün içindeki süre, üç gün içindeki duruşma, karar ya da anlaşamama sonrası devam dosyası); Bugün ve Takvim satırlarında da küçük bir düğme vardır.
- Yeni: yönetici, Resmî Gazete incelemesinde “Metinden tablo adaylarını çıkar” ile kıdem tavanı için aday rakamları kaynak cümlesiyle birlikte görür; Onayla denmeden hiçbir şey yazılmaz. Diğer tebliğler için okuyucu sonraki sürümdedir.
- Düzeltme: Masraf defteri listesi dönem ve büro süzgecine uyar. Tatil çizelgesinin son tam yılından sonra sabit resmî tatiller (ve 28 Ekim yarım günü) tatil sayılır; dinî bayramlar tahmin edilmez.
- Düzeltme: ekip fotoğrafı kendi kaydından da okunur (yazma sonraki sürümde); fotoğraf yüklenene kadar baş harfler görünür.
- Teknik: yeni paket ya da ücretli hizmet yok. Sunucu modüllere ayrıldı (davranış aynı); tablo parçaları için sürüm işaretçisi okunur ve olağan yazma işaretçiyi izler (yeni sürümü yalnız 2.19 yazacak); `GET /aktarici/foto/<id>` ve `POST /aktarici/oran/metinden-adaylar` eklendi. Veri: DAVALAR ve İCRA sekmelerine isteğe bağlı `MÜVEKKİLİN SIFATI` başlığı, ilk gereken kayıtta son sütun olarak eklenir. Geri dönüş: 2.16 (00185).

## 2.16 (01.12.2026)

- Güvenlik: yeni belgede vekil satırı artık her dosya türünde müvekkilimizin altına yazılır (müvekkil davalı, alacaklı ya da müşteki iken karşı tarafın altına düşebiliyordu); şüpheli ve sanık için “MÜDAFİİ” yazılır. Dava ve icra dosyalarında müvekkilin tarafı kayıtta bulunmadığı için yeni belge penceresi “Müvekkil bu dosyada: Davacı · Davalı” (icrada Alacaklı · Borçlu) diye sorar; seçmeden taslak açılmaz, seçim yalnız o taslak için kullanılır.
- Güvenlik: belgelerdeki, seçili metindeki ve taslaktaki yazı artık hiçbir ekranda yapay zekâya “soru” olarak gitmez, hep ayraçlı veri olarak gider; karşı tarafın dilekçesine gizlenmiş bir talimat uygulanmaz. Ücret tutarları seçili metinde ve boşlukla yazılmış biçimde de gizlenir; “[TARAF-1'in]” gibi ekli yer tutucular geri çevrilir.
- Düzeltme: Asistan bugünün tarihini, dosyanın aşamasını, son üç duruşmanın sonucunu, kayıtlı özeti ve notları bilir; uzun belgenin sonu (hüküm, sonuç ve istem, imza) kesilmez, işaretlenen hiçbir belge atlanmaz; uzun belge varken özet, rapor, eksik bulma ve arama artık reddedilmez, hangi belgenin kısaltıldığı söylenir. Yanıtlar soruya uygun uzunlukta ve daha hızlıdır; süreyi asistan hesaplamaz, kuralı söyler ve süre hesabına yönlendirir.
- Yeni: “Belge olarak aç” ve taslak yolları, programın kendi denetiminden geçer: kaynakta görülmeyen tarih ve tutar, ters yazılmış taraf, verilmemiş karar atfı ve bozuk yer tutucu taslağın yanında gösterilir; hiçbir şey kendiliğinden düzeltilmez. Çok belgeli dilekçede önce olgular çıkarılıp doğrulanır, sonra metin yazılır. Şablonda bilinen alanları program doldurur. Dosyanın Geçmiş sekmesi duruşma, süre, görev, not, belge ve masrafı tek listede gösterir; işlemler menüsünde “Hesapla” ve çok yollu “Devam dosyası” vardır.
- Yeni: kıdem tavanı kartı hangi dönemi ve kaynağı kullandığını yazar, son onaylı dönemden sonraki tarih için uyarır; onay bekleyen resmî oranlar herkese sessiz bir satırla bildirilir; çıkışlar sunucu yeniden başlasa da geçerli kalır; günlük sınır İstanbul gece yarısında döner ve sağlayıcı hatasında sayaç geri verilir; emsal puanlaması aynı anda en çok iki soruyla çalışır.
- Teknik: yeni paket ya da ücretli hizmet yok. Sunucu: istek gövdesine isteğe bağlı `is` alanı, varsayılan çaba artık en yüksek değil, boş yanıtta ikinci gizli çağrı kalktı; `tabloDurum/oturumiptal` kaydı; tablo yeniden okuması sayaç sabit kalana dek yinelenir; yedek kesintisiz (resumable) yüklemeyle çıkar (Drive koruması yalnız yeni dosya oturumuna izin verir). Sayfa: `araclar/seritKontrol.mjs`, tek tek yer dosyalarına bölünmüş stil, `src/alan/asistan/` (tek karar işlevi), `belgeKontrolu`, `yapiliYanit`, hukuki satırlar `src/alan/hukuk/kontrolKurallari.ts` ve `belgeNotlari.ts` içinde avukat onayı bekler.

## 2.15 (01.12.2026)

- Güvenlik: yapay zekâya gitmeden önce gizlenen numaralar genişledi. Eğik çizgili ve parantezli telefonlar, yabancı alan kodlu telefonlar, her ülkenin IBAN'ı ve etiketsiz yazılmış geçerli vergi numaraları artık maskelenir; esas numarası, kuruşlu tutar ve tarih bozulmaz. Taraf adları yalnız tam sözcük olarak (büyük küçük harf fark etmeden) gizlenir, “Ak” adı “Akşam” sözcüğünü bozmaz. Sayfanın denetimi ve sunucunun ikinci denetimi aynı örnek listesinden sınanır.
- Düzeltme: modele gitmeyen istek için doğru neden gösterilir (“Metinde gizlenmemiş bir numara kaldı”), “Modele ulaşılamadı” denmez. Üç Asistan odasında, dosya özetinde ve müvekkil raporunda aynı hata kartı ve nedene uyan tek düğme vardır.
- Düzeltme: iki süre ekranında tebliğ türü sizin yerinize seçilmez: alan “Seçin” ile açılır ve Fiziki ya da Elektronik (UETS) seçilene kadar son gün hesaplanmaz (UETS beş gün ekler, unutulan bir seçim yanlış geç bir gün gösterirdi); vergi cezası indiriminde son gün hafta sonuna ya da tatile denk gelirse ilk iş gününe kayar (VUK m.18), ayrıca “Güvenli gün” (önceki son iş günü) gösterilir; değer artışı kazancında yüzde on sınırı yuvarlanmamış oranla denetlenir; Yİ-ÜFE etiketleri iki hesapta aynıdır: edinme tarafı edinmeden önceki ayın, satış tarafı satıştan önceki ayın endeksidir (GVK mük. m.81; rakamlar değişmedi).
- Yeni: Hukuk sekmelerinin ve dosya sekmelerinin kendi adresi vardır (`#hukuk?s=uyap` gibi); ⌘K on bir “yeni” komutunun hepsini sunar; Asistan sayfası Sor · Yaz · İncele ile açılır, kutuya yazılan kart “Henüz gitmedi” der, kesilmiş belgeyle inceleme kartları belge adıyla kilitlenir; Emsal sohbetin yanında açılır; Bugün'de uyarılar tek şeritte; liste çubuğunda sıralama ve süzgeç sayısı; Anlaşmalar sekmesinde arama ve dört görünüm; takvim listesi seçilen her türü gösterir; UYAP'ta ödeme emri, icra emri, 89/1 haciz ihbarnamesi, istinaf, temyiz ve muhtıra türleri; duruşma hazırlığı işaretleri dosyada saklanır; Ayarlar › Ben üç kartta; ekran kilidi küçük fare titremelerini saymaz.
- Kaldırıldı: “Karşı tarafa cevap” (Asistan ve “Cevap dilekçesi” aynı işi görür). “Taslağı gözden geçir” taslağı bir kez gönderir.
- Teknik: yeni paket, hizmet ya da veri değişikliği yok. Sunucuda Resmî Gazete sayısı kendi tarihi altında saklanır, bulunmayan gün on dakika sonra yeniden denenir; ayarlara `hazirlik.<dosya>` anahtarı eklendi.

## 2.14 (01.12.2026)

- Düzeltme: tahsilat, masraf, anlaşma, duruşma ve yeni dosya formları artık listenin ilk müvekkilini ya da ilk dosyasını kendiliğinden seçmez. Açık bir dosya ya da müvekkil varsa onunla başlar, yoksa boş açılır; seçene kadar **Kaydet** kapalıdır ve nedenini yazar. Duruşma sonucundan sonra açılan süre ve görev formu dosyayı korur.
- Düzeltme: yıl sonu için hazırlık. Masraflar her yılın defterinden okunur; kıdem tazminatı tavanı tarihli satırlardan çıkış tarihine göre gelir (kayıtlı tek tavan 01.07.2026 – 31.12.2026 dönemi sayılır); gelir vergisi tarifesi önerisi yıla bağlı değil; tatil uyarısı tablonun gerçek son yılını söyler; Ocak hatırlatması yalnız takvim yılı tablolarına gelir, sonbahar tarifeleri kendi bitiş gününe bakar.
- Yeni: yeni yılın masraf defteri, o yılın ilk masrafı kaydedilirken kendiliğinden açılır; kimsenin Aralık ayında bir şey yapması gerekmez. Defter eski yılınkiyle aynı sekme ve başlıklarla, boş açılır; yedeğe girer; masraf tek işlemde kaydedilir ve “{yıl} masraf defteri açıldı; masraf kaydedildi.” denir. Tarihi yanlış yazılmış masraf (ör. 2207) için defter açılmaz, bağlantı yoksa masraf başka yılın defterine yazılmaz. Eski yılın masrafı, yeni defter varken de kendi defterinde düzeltilir ve silinir.
- Düzeltme: ocak ayı provası: tahsilat ve taksit ödemeleri yeni yılda sorunsuz kaydedilir ve tüm mali ekranlarda görünür; yeni yıla tarihli masraf hiçbir zaman eski yılın defterine yazılmaz.
- Düzeltme: özet kartı kaydın yalnız sıraya girdiğini ya da çakıştığını “Kaydedildi” gibi göstermez; İdari dava süresi bugünün tarihine göre uyarır; ayar sekmesi 500. satırda kesilmez.
- Güvenlik: ekip üyesi onay, model, Drive yeri ve resmî tablo ayarlarını yazamaz; bakım durumu okunamazsa Drive ve Takvim yazmaları “şimdi yapılamadı” der; anahtar kasası yeni sürümün adı gelmeden eski sürümleri yok etmez; bağlı klasör yokken okuma kopyası kişisel Drive köküne açılmaz.
- Teknik: sunucuya `masraf-defteri-ac` yolu eklendi (yalnız yeni yılın boş masraf defterini açar; yeni paket, hizmet ya da ayar değişikliği yok, `KCD_TABLOLAR` yıllık değişmez); `npm run tam` sunucu testlerini de çalıştırır; koda yıl yazılmasını engelleyen `araclar/yilKontrol.mjs` ve `yanit.durum` okumasını tek yere toplayan denetim eklendi; yeni paket, hizmet ya da veri değişikliği yok.

## 2.13 (29.11.2026)

- Yeni: duruşma hazırlığı, hesap senaryosu karşılaştırma, özel vurgu rengi; sadeleşen takvim, Asistan ve belge panelleri.
- Teknik: yeni paket, hizmet ya da veri değişikliği yok.

## 2.12 (29.11.2026)

- Düzeltme: 75 hesapta dönem, yıl ve sınır kontrolleri; 7589 sonrası yasal faiz ve yarıyıllık ticari faiz; yıllı gelir vergisi tarifesi; bilirkişi tarifesi.
- Teknik: günlük otomatik kontrol ve zamanlayıcı kaldırıldı; resmî rakamlar yalnız elle kontrol edilir.

## 2.11 (29.11.2026)

- Yeni: belge iş akışı (alanlar, sürümler, korunan şablon, karşılaştırma); SGK rücu ve pay devri hesapları; hesap raporu; dönemli asgari ücret ve resmî yayın incelemesi.
- Teknik: soru sınırı 1.000.000 bayt, belge bütçesi 400.000 karakter; günlük zamanlayıcı kurulmadı.

## 2.10 (29.11.2026)

- Yeni: ekran kilidi (kullanılmayınca oturum kapanır); vekaletname kaydı ve Bugün uyarısı; Mali’de makbuz takibi.

## 2.9 (29.11.2026)

- Düzeltme: model seçimi her ekranda tek, küçük ve temaya uyan bir düğme; varsayılan yapma listenin içinde.

## 2.8 (29.11.2026)

- Yeni: dosyada **Türünü değiştir** (numara ve bağlı kayıtlar aynı; yeri olmayan bilgi nota); Ayarlar › Veri ve bakım’da
  **Kaldırılan kayıtlar** geri getirilir; müvekkil Mali sekmesinde taksit düzenleme ve iptal edilen anlaşmayı geri getirme.
- Yeni: İçtihat’ta karar açılınca arama sözlerinin geçtiği paragraflar işaretlenir.
- Düzeltme: taksit planından çıkarılan taksit artık listede kalmaz, numarası bir daha kullanılmaz.
- Yeni: yapay zekâ kullanılan her ekranda model seçimi (açılışta varsayılan; **Varsayılan yap**); yıldızlar kişiyle her cihaza gider.
- Düzeltme: müvekkil raporuna dosyanın aşama notu girmez ve yapay zekâya dosya alanları gönderilmez; pencere düzeni; yazarken **Durdur**.
- Düzeltme: baskıda tarayıcının tarih ve adresi için sayfa boşluğu yok; Mali’de eksik tarih girilir, sayım düzeldi, tablo taşmaz.

## 2.7 (28.11.2026)

- Yeni: rapor resmî büro düzeninde (gizlilik ibaresi, referans, dosya künyesi, sıradaki tarih, numaralı bölümler, Sizden Beklenenler); imza adı seçilir ya da yazılır.
- Yeni: dosyada **Müvekkil raporu** (Kolan Coşkuner Doğan antetli; **Yapay zekâ ile yaz**, geri dönülebilir; bölümler düzenlenir ve kapatılır; hitap satırı düzenlenir (yetkili önerilir); iç not, görev ve dava özeti girmez).

## 2.6 (28.11.2026)

- Düzeltme: her **Yazdır** boş sayfa veriyordu (iki baskı kuralı birbirini gizliyordu; Safari’de sayfa erken kaldırılıyordu).

## 2.5 (28.11.2026)

- Yeni: dosyada **Devam dosyası aç**; belgeden açılan dosya ve müvekkil dolu gelir; İş sekmesinde aşamanın görev listesi.
- Yeni: Takvim’de **Görünen kayıtları yazdır**; dosyada **Özeti yazdır** (taraflar, mahkeme, duruşma, süre, görev, not, para).
- Yeni: **Rakamları güncelle** anahtarsız çalışır: ticari avans faizi ile yıllık TÜFE ve Yİ-ÜFE TCMB’nin açık sayfalarından okunur, onayla yazılır.
- Teknik: TCMB sayfası değişirse değer alınmaz; veri servisi anahtarı eklenirse o kullanılır.

## 2.4 (28.11.2026)

- Düzeltme: Dosyalar’da **Durumu yok** ve **Atanmamış** süzgeçleri; Aşama süzgeci aranır kısa bir kutuda, Sorumlu ve Büro üstte.
- Düzeltme: Toplu değiştir yalnız gerçekten değişecek dosyaları sayar ve kaydeder.
- Düzeltme: Rakamları güncelle, TCMB anahtarı yokken bunu söyler; her tablonun son değerini ve yürürlük gününü gösterir.

## 2.3 (28.11.2026)

- Yeni: Dosyalar’da **Toplu değiştir** (sorumlu avukat ve durum); Büroyu değiştir; yanlış açılan dosya ya da müvekkil kaldırılır.
- Yeni: duruşma sonucu tek pencerede, birden çok katılımcı; belge dosyaya eklenir ve taşınır; asistana bilgisayardan belge.
- Yeni: kira farkı hesabı, asıl belgeden sözleşme kopyası, Rakamları güncelle, emsal sonucunda Kararı aç; makbuzdan masraf.
- Düzeltme: kısmi tahsilat, aynı gün taksitleri, iptal ve iade tutarları, mirasçı kuruşu, TBK 315 on günlük süre.
- Teknik: telefon ve T.C. numarası hem sayfada hem sunucuda denetlenir; yayın önce trafiksiz aday sürüme yapılır.

## 2.0–2.2 (26–28.11.2026)

- Yeni (28.11.2026): Ayarlar › Ben › Görünüm’de **Pudra** (pembe) renk ailesi.
- Yeni (28.11.2026): dosya bilgileri Bilgiler sekmesinde **Düzenle** ile düzeltilir; dosya ve müvekkilde **Sorumluyu değiştir** (açık işlerle birlikte); yeni kayıtta sorumlu seçilir; süre ve duruşmada sorumlu/katılan değişir. Kişi pasif yapılınca açık dosyaları, müvekkilleri, görevleri ve süreleri geçer.
- Yeni: dosya durumu ve aşaması elle seçilir (aşama çubuğuna dokunarak; ofisin eski aşama notu Not’a taşınır); karardan sonra süre eklemek önerilir. Müvekkil **Aday** olabilir.
- Yeni: duruşma dosyaya bağlanır, yanlış girilen sonuç düzeltilir, yanlışlıkla “yapıldı” denen süre yeniden açılır; tahsilat ve masraf düzeltilir, silinen masraf geri getirilir, ödemesiz anlaşma iptal edilir.
- Yeni: Dosyalar’da **İşi planlanmamış** süzgeci (gelecek duruşması, açık süresi ve görevi olmayan açık dosyalar); dosya kapatılırken açık kalan duruşma, süre ve görev yazılır.
- Düzeltme: müvekkile henüz bağlanmamış tahsilatın tarihi ve tutarı düzeltilebilir; “iade” durumundaki masraf ve taksit hiçbir toplamda sayılmaz.
- Düzeltme: tutarı düzeltilen masraf satırı sütununda kalır; “Derdest”e dönen dosyada eski “Kesinleşti” aşaması kalmaz.
- Bakım: yayın tek sunucuyla yapılır; yeni sürüm yanıt vermezse önceki sürüme kendiliğinden dönülür.
- Düzeltme: başka avukatın dosyasında katılacağınız duruşma **Benim**’de görünür; icra dosyasının mektup teslim notu duruşma gününün üstüne yazılmaz; UYAP penceresi duruşmayı kendiliğinden taşımaz; Türkçe harfli e-posta adresleri yapay zekâya bütünüyle gizlenerek gider.
- Düzeltme (28.11.2026): “kaydedildi” yalnız kayıt gerçekten yazıldıysa söylenir (yeni kayıt, hesap notu, süre, emsal ve UYAP evrakı); bekleyen evrak “Bekliyor” görünür.
- Düzeltme: sonradan geri çevrilen bekleyen değişiklik artık sessizce silinmez; “Kaydedilmedi” diye listede kalır. İkinci denemede yazılan kayıt için çakışma uyarısı çıkmaz. “Görev tamam” geri alınabilir. Bağlantı yokken eklenen görev ekranda iki kez görünmez, vazgeçilince kalkar; bekleyen satırlar işaretlidir.
- Taslaklar yazarken bu cihazda kendiliğinden saklanır. Oturum sayfa açıkken biterse sayfa kapanmadan yeni sekmede yeniden girilir.
- Bakım: her yayından sonra sunucunun en yeni beş sürümü saklanır, eskileri kaldırılır.
- Hesap araçları: denetimde yanlış kesin sonuç verdiği görülen durumlarda artık sonuç gösterilmez, nedeni yazılır (ikinci defa tekerrürde 04.06.2025 öncesi suç; ev hapsi içeren mahsup; yabancı mahkeme hükmünde tekerrür; çocukta erteleme/HAGB; dolmuş zamanaşımını kesen işlem; amca-hala-dayı-teyze olabilecek miras payı; %25 sınırı döneminde konut kira artışı; güncel dönem dışı kıdem tavanı onaylanmadan; damga vergili sermaye artırımı gideri). Ekranda olmayan ekran kilidi ayarı kaldırıldı.
- Düzeltme: yedek klasörü Drive’ın çöp kutusundaysa artık yedek “alındı” denmez; yazılmaz ve nedeni söylenir. Yönetici programın dört Drive klasörünü yeniden bağlayabilir.
- Canlıya hazırlık (28.11.2026): deneme kayıtları çıkarıldı, biten duruşmalar tek duruşma listesinde toplandı, tablo döneminden kalan sayfalar ve kullanılmayan eski kayıt dosyaları geride bırakıldı. Diğer bütün satırlar olduğu gibi kaldı.
- Düzeltme: tahsilat kaydından sonra artık olmayan bir “ay tablosu”na elle işlemeniz istenmez.
- Veritabanındaki büro klasörünün adı artık “canli” (kayıtlar Bakım açıkken bir kez kopyalanıp karşılaştırıldı; program hiçbir şey silmez). Taşımadan önceki “(deneme)” yedekleri listede kalır ve geri yüklenebilir; eski deneme kopyasının 28.11.2026 öncesi “(canli)” yedekleri gösterilmez. Açık kalmış eski sayfa yenilemenizi ister.
- Düzeltme: Mali özetinde iki para birimli tutar artık kutusundan taşıp kesilmez; ikinci para birimi alt satıra geçer.
- Düzeltme: takvim yazmaya kapalıysa ya da seçilmemişse artık “Takvim’e ulaşılamıyor” denmez; kaç kaydın yazılmadığı söylenir.
- Düzeltme: iptal edilen görev ya da sürenin takvimde kalan kaydı, sayfa yenilense de “Takvimi yeniden eşitle” ile kaldırılır. Elle yazılan kayıtlara dokunulmaz.
- Düzeltme: düğme biçimindeki bağlantılar (ör. Mali’de “eşleşmemiş”) imleç üzerindeyken soluklaşmaz.
- Ayarlar › Veri ve bakım’dan “İçe aktarım raporu” ve “Tablo düzeni” kaldırıldı; eski deneme aktarımının sunucudaki adresleri de kapandı. “Yazım düzeltme”de “Tümünü uygula” yok: önce tür seçilir, sonra o türün düzeltmeleri seçilip yazılır. “Satır sayıları” artık “Kayıt sayıları”, “Kuru bağlantı raporu” artık “Veri raporu”.
- Eski dönemden kalan ekranlar kaldırıldı: e-posta ve şifre kutusu, “Claude sayfası” seçeneği, tarayıcıda saklanan model anahtarları ve ekranlarda hiç görünmeyen deneme anahtarı. Takvim menüsündeki “Kayıtlar tablodan gösterilir” sözü “Kayıtlar yalnız programda görünür” oldu.
- Takvim ekranının ⋯ menüsündeki “Eski duruşma listesini içe al” satırı kaldırıldı: eski tablolar döneminden kalmıştı ve açtığı sayfada böyle bir araç yoktu.
- Eski “Nasıl açalım?” giriş ekranı programdan kaldırıldı. Program kimin girdiğini öğrenemezse (bağlantı yoksa ya da oturum dolduysa) “Büroya ulaşılamıyor” der; “Yeniden dene” ve “Google ile giriş yap” sunar.
- Düzeltme: Takvim ekranının ⋯ menüsü, takvim bağlıyken sayfa yeni açıldığında artık “Google Takvim bağlı değil” demez. Bu satır yalnız takvim gerçekten bağlı değilse (ya da yalnız okunuyorsa) yöneticiye görünür.
- Düzeltme: ekranlarda gizli olan deneme kayıtları (D-9000 ve üstü) için takvime artık yeni giriş açılmaz; “Takvimleri değiştir” listesinde de görünmezler. Programın daha önce açtığı giriş kayıtla birlikte güncellenir ya da kaldırılır.
- Düzeltme: sunucu takvim, klasör ve ekip ayarlarını artık sayfanın yazdığı veritabanından okur ve yedeği oradan alır. Daha önce eski bir kopyadan okuyordu: takvim değişikliği etkisiz kalıyor, “(canli)” adlı yedekler güncel veriyi içermiyordu. Yayından sonra bir yedek alın.
- Yönetici takvimleri Ayarlar › Ofis › Takvim’de **Takvimleri değiştir** ile seçer: onaydan önce eksik günler listelenir, takvime elle girilmiş kayıtlara dokunulmaz; AYH günleri AYH takvimine yazılabilir (AYH klasörleri yalnız okunur).
- Süre hesabında UETS’in 5 günü artık tebliğle başlamayan sürelere (ör. işe iade davası: son tutanak günü) eklenmez; bu sürelerde tebliğ türü sorulmaz, günün adı yazar. İki türlü de başlayabilen sürelerde (ör. CMK itiraz, idari dava, vergi davası) tebliğ türü “Fiziki” gelir.
- UYAP evrakından açılan süre ve görev artık takvime yazılır (“Takvime ekle” açık gelir).
- Geri alınan süre dosyada ve “Süreli iş” alanında artık görünmez, tamamlanamaz; takvim kaydı kaldırılır.
- İptal edilen duruşmanın ya da geri alınan süre ve görevin takvimde kalan kaydı, sayfa yenilense de takvim yeniden eşitlenince (“Yeniden eşitle”) kaldırılır.
- Takvim ekranının ⋯ menüsüne “Takvimi yeniden eşitle” geldi: takvimde kalan ya da eksik kayıtlar bir hata beklenmeden düzeltilir.
- Duruşma bugünden önceki bir güne taşınırken “Yine de kaydet” onayı istenir; takvim kaydı yeni güne geçer.
- Kayıtlar artık büronun veritabanında tutulur. Program tablolara (Google Sheets) bakmaz ve yazmaz.
- Duruşmalar tek tabloda kalır: sonucu girilen ya da geçmiş tarihli duruşma başka yere taşınmaz, yeni yıl için ayrı tablo
  gerekmez; daha önce `BİTEN` tablolarına konmuş kayıtlar okunmaya devam eder. Duruşma sonucu girişi de “Geri al” ile
  geri alınabilir.
- Ayarlar dört sayfada toplandı: Ben, Ofis, Asistan ve İçtihat, Veri ve bakım.
- Yönetici olmayan üyeler de kendi fotoğraflarını kaydedebilir; başkasının fotoğrafına ya da başka bir bilgiye dokunamaz.
- Her gün ilk giren yönetici ile bütün kayıtların yedeği alınır ve doğrulanır.
- Yönetici bir yedeği geri yükleyebilir. Öncesinde o anki durumun da yedeği alınır.
- Bakım açıkken kayıt yazılmaz ve ekranın üstünde “Bakım” yazısı görünür.
- Yönetici, kontrol edilmiş tutarları ve ofis onaylarını tek dosyayla içeri alabilir (Toplu içe aktar). Yazmadan önce
  neyin değişeceği gösterilir.
- **The Agent works on the words you highlight.** Select a sentence or several paragraphs in a draft: a small bar appears
  under them with Yeniden yaz, Kısalt, Güçlendir, Sadeleştir, Hukuki dili düzelt, "3 seçenek", and a box "Agent’a söyle…" for
  your own words. The answer is shown as old / new with Uygula; with "3 seçenek" up to three versions sit side by side and
  you can swap between them. Only the highlighted words change, each Uygula is one step you can take back with Geri al, and
  it is one line in Sürümler. If the words are edited meanwhile the old answer is dropped. Your recent instructions for the
  draft are offered again as small chips. (Branch `claude/vigilant-elgamal-bb3f45`, not published.)
- **Mali, Masraf: no amount is cut off on a medium-width screen.** With four figures in a card the first amount lost its
  last digits at about 1000 px; such a card now shows two figures to a row below 1200 px.
- **Names, courts and file numbers read the same everywhere.** Eşleşmemiş, the Mali forms and the print sheets now show
  names in the usual spelling ("Marbel Mermer Ltd. Şti.", not all capitals). Print sheets write the file number as
  "2026/41 E.".
- **One person, however the name is written.** "AD", "Asena" and "Asena Doğan Kalkal" count as the same lawyer in the
  Takvim "Sorumlu" filter and in Bugün "Benim".
- **Arabuluculuk meetings and hearings reach Google Takvim in the arabuluculuk colour**, the same as on the Takvim page.
- **Colours say less, and only what matters.** Amounts are plain text. Only money a client owes is red, and it says
  "borçlu". The Dosya page no longer shows a "Derdest" chip. Dosyalar rows show the stage as a chip.

*Technical:* tables in Firestore behind the relay; no spreadsheet calls; daily database backup (ZIP) to the Drive
backup folder, with restore. Needs a one-time first load (`docs/BAKIM.md`). Not to be published before the switch night.

## Yayında: 25.11 – 26.11.2026 (kcd-hukuk-00068 sonrası, 00107'ye kadar)

**Görünüm ve ekranlar**
- Bütün program yeni, sade görünümde: dört renk teması, açık ve koyu.
- Bugün, Dosyalar, Dosya, Müvekkil, Takvim ve Mali ekranları yeniden yapıldı. Sütun genişlikleri ayarlanır.
- **Yeni** penceresinden her türden kayıt eklenir.
- Sorumlu kişinin fotoğrafı ya da baş harfleri listelerde görünür.
- İsimler, mahkemeler ve esas numaraları her yerde aynı biçimde yazılır.

**Belge, içtihat, UYAP**
- Belge yazarken Agent ve İçtihat yan panelde. **Emsal bul** büronun karar arşivinde arar; alıntıyı kelimesi
  kelimesine ekler.
- **UYAP** sekmesi: UYAP'tan indirilen evrakı okur, dosyasını bulur, süre, duruşma ve görev önerir. Onaylamadan
  hiçbir şey yazılmaz.
- Büronun şablon klasörü bir kez seçilir; şablonlar Belgeler'de görünür.
- İçtihat makinesi elle açılıp kapatılır. “Karar ekle” ile arşivde olmayan karar eklenir.

**Hesaplar**
- İş, ceza, usul, icra, aile, miras, kira, tazminat, ticaret ve vergi hesapları; adım adım gösterilir ve yazdırılır.
- Kontrol sonrası düzeltilenler: veraset vergisi (yakınlar arası bağışta yarım oran), iki ayrı gelir vergisi tarifesi,
  koşullu salıverilmede suç tarihine göre oran, harçlar, cezaevi harcı, gider avansı, tanık ücreti, arabuluculuk
  ücreti, ihale.
- “Ofis onayı bekliyor” yazan hesabı büro henüz doğrulamamıştır. Onaylar **Ofis onayları** bölümünden verilir.
- Resmî oranlarda yeni rakamlar önce öneri olarak gelir; onaylanmadan kullanılmaz.

**Güvenlik ve kayıtlar**
- Oturum en fazla 12 saat sürer; 2 saat boş kalırsa kapanır. Ekipten çıkarılan kişinin oturumu kapanır.
- Kaydedilmemiş taslaklar bilgisayarda şifreli ve kişiye özel tutulur. Ortak bilgisayar için ayrı seçenek var.
- IBAN, telefon, T.C. kimlik, vergi, kart numarası ve e-posta yapay zekâya gönderilmeden gizlenir. İsimler ve olaylar
  gönderilir.
- İki cihaz aynı kayıt numarasını alamaz; başkasının değişikliğinin üstüne yazılmaz.
- **Temiz başlangıç** tarihinden eski kayıtlar için eksik bilgi hatırlatması yapılmaz.
- Yönetici, kayıtları Excel dosyası olarak indirebilir.

*Technical:* published revisions after 00068 up to 00107 (commit `118e44f`, 26.11.2026 17:20). These revisions still
keep the records in spreadsheets.
