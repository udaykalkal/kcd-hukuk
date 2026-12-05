# KCD Hukuk · İşlevler kılavuzu

**Sürüm 2.21 · 03.12.2026**

Bu belge, KCD Hukuk programının bugün ne yaptığını ve ne yapması gerektiğini anlatır. İki okuyucusu vardır: programı kullanan avukat ve programı denetleyen kişi. Avukat her ekranın **Ne için**, **Ne görürsünüz** ve **Ne yapabilirsiniz** bölümlerini okur. Denetçi **Denetçi için** bölümlerindeki numaralı maddeleri tek tek sınar. Maddelerin her biri ekranda ya da programın davranışında doğrulanabilir bir cümledir.

**Program nedir.** KCD Hukuk, bir avukatlık bürosunun kendi programıdır. Dosyalar, müvekkiller, duruşmalar, süreler, görevler, belgeler, para ve içtihat araması tek bir web sayfasında durur. Büronun avukatları kullanır. Ekip listesinde etkin olan her kişi büronun bütün kayıtlarını görür ve düzenler; ayrı bir yetki derecesi yoktur. **Yönetici** rolü yalnız belirli işleri (ekip, yedek, anahtarlar, resmî tablolar gibi) yapabilir; kimin yönetici olduğu ekrandan değiştirilmez.

**Veriler nerede durur.** Büronun kayıtları büronun kendi kayıt deposundadır (Belçika'da). Belgeler, şablonlar ve yedekler büronun Google Drive'ındadır. Takvim kayıtları Google Takvim'dedir. Program Drive'dan hiçbir dosya silmez.

**Nasıl girilir.** Kimse parola yazmaz. Kişi, büronun program adresinde **Google ile giriş yap** der ve büroda kayıtlı hesabını seçer. E-posta adresi Ekip listesinde etkin değilse giriş olmaz. Oturum en çok 12 saat sürer; 2 saat hiçbir şey yapılmazsa kapanır.

**Örnekler.** Bu belgedeki ad ve örnekler uydurmadır (Lodos Atölye A.Ş., Av. Deniz Aydın).

## 1. Genel kurallar

Bu kurallar her ekranda geçerlidir. Her biri programın kendi denetimine ya da sınanan davranışına dayanır.

**Silme ve saklama**

1. Program Drive'dan hiçbir dosya silmez ve çöpe atmaz. Böyle bir istek sunucuda reddedilir ("Program hiçbir dosyayı silmez. Silmek gerekiyorsa Google Drive'da kendiniz silin.").
2. Program hiçbir kaydı da silmez. Kaldırılan dosya, görev, not, süre, duruşma, masraf ya da anlaşma arşive alınır; kayıt numarası bir daha verilmez. Kaldırma pencereleri bunu söyler ("Arşive taşınır; kayıt silinmez.").
3. Yanlış açılan bir dosya ya da müvekkil yalnız hiçbir kaydı yoksa kaldırılabilir ve onay için **SİL** yazılır. Kaldırılanlar Ayarlar › Veri ve bakım › Kaldırılan kayıtlar'da durur; **Geri getir** ile geri gelir.
4. Dosya kapatılınca belgeler, mali kayıtlar ve geçmiş silinmez; dosya yeniden açılabilir.

**Yazma ve geri alma**

5. Bir değişiklik için programın büroya bağlı olması ve kişinin kim olduğunun bilinmesi gerekir. Aksi hâlde düğmeler kapalıdır ve nedeni "Değişiklik yapmak için önce büroyu açın ve adınızı seçin." diye yazar.
6. **Kaydedildi** yalnız yazılan bilgi geri okunup tuttuğunda yazılır. Tutmazsa **Kaydedilmedi** yazılır ve nedeni yanında durur.
7. Bağlantı yoksa değişiklik bekleme listesine girer (Ayarlar › Veri ve bakım › Yazılmayı bekleyenler) ve bağlantı gelince yazılır. Bekleyen satır **Bekliyor** der; **Yeniden dene** ve **Vazgeç** vardır.
8. Başka biri aynı kaydı bu arada değiştirdiyse program üstüne yazmaz: "Bu bilgi siz açtıktan sonra değişti." der ve **Benimkini yaz** ya da **Kayıttakini koru** seçtirir.
9. Yazılan her işlemin bildiriminde, geri alınabiliyorsa **Geri al** düğmesi vardır. Geri alma oturum açık kaldıkça geçerlidir. Geçen bildirim 6 saniyede kapanır, **Geri al** olanı 20 saniyede kapanır; ret ve bekleme bildirimleri siz kapatana kadar durur.
10. Para tutarı kuruşa tam bölünmelidir; ikiden fazla ondalık reddedilir, yuvarlanmaz.
11. T.C. kimlik numarası görev, toplantı, not ve borçlu ödemesi notlarına yazılamaz ("T.C. kimlik numarası kayıtlara yazılmaz.").

**Yönetici işleri**

12. Yalnız yönetici şunları yapar: ekibe kişi eklemek ve kişiyi pasif yapmak; büro eklemek, kapatmak ve büro profilini düzenlemek; Drive şablon klasörünü ve takvim eşleşmesini değiştirmek; ofis anahtarlarını ve rolleri yönetmek; İçtihat makinesini **kapatmak**; içtihat kaynaklarını indirmek, kaldırmak ve güncellemek, bir kararı aramadan çıkarmak; resmî tabloları düzenlemek ve resmî oran önerileri hakkında karar vermek; Ofis onayı ve Avukat onayı vermek; yedek almak, indirmek, geri yüklemek; bakım anahtarını çevirmek; dışa aktarmak, temiz başlangıç tarihini koymak, denetim kaydını okumak; müvekkil birleştirmek; toplu içe aktarma ve düzeltme araçlarını kullanmak. Yönetici olmayan kişi bu düğmeleri görmez ya da sunucu işlemi reddeder ("Bu işlemi yalnız yönetici yapabilir.").
13. Yönetici olmayan her üye, kendi görünümünü ve kendi yapay zekâ anahtarını yönetir ve kendi fotoğrafını değiştirir.

**Para doğuran şeyler**

14. İçtihat makinesi kendiliğinden açılmaz. Onu bir kişi **Aç**'a basarak açar (her üye açabilir, sunucu bunu kişi başına sınırlar); **Kapat**'ı yalnız yönetici basar. Makine 2 saatten uzun açık kalırsa Bugün'de bunu söyleyen bir satır çıkar. Bugün'de makineyi açıp kapatan bir düğme yoktur.
15. Asistana yeni eklenen her model **Ücretli** başlar; ücretsiz olduğunu yönetici işaretler. Kimsenin işaretlemediği model avukata hiç sunulmaz.
16. Anahtar denemesi hiçbir modele soru göndermez; yalnız sağlayıcının model listesine bakar. Soru gönderen tek deneme **Kısa bir soruyla dene**'dir ve yalnız bir kişi tıklayınca çalışır; sağlayıcı bunun için ücret alabilir.
17. Resmî oranların günlük denetimi yeni bir hizmet ya da zamanlayıcı açmaz. Giriş yapan kişinin günün ilk oturumunda sunucuya hatırlatılır; sunucu son altı saatte denetim yapmışsa yeniden okumaz. Yalnız bilinen resmî adresler okunur ve hiçbir büro verisi gönderilmez.

**Asistan ve gizlilik**

18. Asistana gönderilen metinde IBAN, telefon, T.C. kimlik numarası, vergi numarası ("vergi no" ya da "VKN" ile yazılmış olan ve tek başına duran, denetim basamağı tutan 10 haneli sayı), e-posta ve kart numarası etiketle değiştirilir. Öteki 11 haneli numaralar ve belgelerde geçen büro gelir tutarları da etiketle gizlenir. Yanıtta gerçek değerler size geri gösterilir.
19. Gizlenmemiş bir telefon, kimlik, vergi numarası ya da IBAN kalırsa istek hiç gönderilmez ("…yapay zekâya gönderilmedi.").
20. Seçmediğiniz belge Asistana gönderilmez. Taranmış (okunamayan) belge gönderilmez. Okunamayan bir belge varsa istek gitmez ve belge adıyla söylenir; **Okunanlarla devam et** ile gönderirsiniz, yanıtın altında neyin girmediği yazar.
21. **/maskele** açıksa dosyadaki taraf adları da etiketle değişir. Kapalıyken adlar olduğu gibi gider.
22. Müvekkile gidecek metinde (müvekkil yazısı, durum raporu) dosyanın özeti, notları, klasör listesi ve büro içi kayıt kodu gönderilmez.
23. Model yanıtı yazılmaya başladıktan sonra başka modele geçilmez. Yedek model yalnız yanıt başlamadan önce ve yalnız büronun o rol için yazdığı listeden seçilir.

**Görünüm**

24. Her ana ekranda ve her pencerede en çok bir dolu (koyu renkli) düğme vardır. Bu, tarayıcı yolculuklarında ölçülür.
25. Tarihler gg.aa.yyyy yazılır (03.12.2026). Ekranda yıl-ay-gün biçimi (2026-12-03) görünmez; bu da ölçülür.
26. Tema Açık, Koyu ya da Sistem'dir. Renk ailesi Klasik mavi, Grafit, Lagün, Zümrüt, Alacakaranlık, Pudra ya da Özel renktir. Yeni kullanıcıda Klasik mavi seçilidir. Liste sıklığı Sıkı, Rahat ya da Geniş'tir. Bu üçü kişiye ve bu bilgisayara özeldir.
27. Telefonda (dar ekranda) soldaki menü yerine altta Bugün, Dosyalar, Yeni (+), Takvim ve Daha düğmeleri durur; **Daha**'nın içinde Müvekkiller, Mali, Belgeler, Hukuk, Asistan ve Ayarlar vardır. Düğmeler 44 piksel yüksekliktedir.

**Ekran kilidi ve ortak bilgisayar**

28. Kullanılmayan oturum, Ayarlar › Ben › Ekran kilidi'nde seçilen süre sonunda kapanır (Kapalı, 5, 15 ya da 60 dakika; varsayılan 15). Bilgisayar uyursa uyanınca hemen kilitlenir. Kilit çıkış yaptırır.
29. **Ortak bilgisayar** açıkken bu bilgisayarda taslak, Asistan konuşması ve anahtar saklanmaz; çıkışta ve kilitte program bu bilgisayara yazdıklarını siler. Dosyaya bağlı taslaklar büro kayıtlarından yalnız sayfanın belleğine gelir.
30. Kaydedilmemiş taslaklar bu bilgisayarda, şifrelenmiş olarak, kişi başına en çok 25 tane ve en çok 30 gün saklanır. Tarayıcı şifreleyemiyorsa bu bilgisayarda hiçbir şey saklanmaz. Dosyaya bağlı taslağın bir kopyası büro kayıtlarında ve yedekte durur (yazdıktan yaklaşık 15 saniye sonra, en geç bir dakikada; çıkışta bir kez daha); bilgisayardan eklenen dosyaların metni gitmez; silinen taslak orada arşivlenir. Aynı taslak iki bilgisayarda değiştiyse ikisi de tutulur.
31. Asistan konuşmaları yalnız bu bilgisayarda, şifrelenmiş olarak ve son iletiden sonra en çok 30 gün saklanır. **/yeni** boş bir konuşma başlatır ve eski konuşmayı saklar; silmek için **Son konuşmalar** → ⋯ → **Sil** (ya da **Tümünü sil**) kullanılır. Yanıttaki kaynak alıntılarının metni yalnız sayfa açıkken tutulur, bilgisayara yazılmaz.

**Hesap ve resmî tablo**

32. Bir hesabın okuduğu resmî tablo eksikse program sıfır göstermez; eksik tabloyu adıyla söyler (bölüm 3).
33. Hiçbir resmî tablo kendiliğinden değişmez. Kaynaklardan bulunan rakam bir **öneridir**; bir kişi **Kaydet** diyene kadar hesaplara girmez.
34. Programın dayandığı hukuki kural ve tarife günü kuralları, bir avukat onaylayana kadar uyarıyla gösterilir.

## 2. Ekranlar

Soldaki menü sırası: **Bugün, Dosyalar, Müvekkiller, Takvim, Belgeler, Mali, Hukuk, Asistan, Ayarlar** (Ayarlar, menünün altındaki profil düğmesindedir). Üstte **Ara veya komut** (⌘K) ve **Yeni** vardır. Her ekranda sayfanın başlığı büyük yazılır, bölümler altı çizili sekmelerdir.

Bu bölümde "yönetici" yazmıyorsa işi her üye yapar.

### 2.1 Bugün

**Ne için.** Günün işini tek akışta görmek: duruşmalar, süreler, görevler ve dikkat isteyenler.

**Ne görürsünüz.**
1. Başlıkta bugünün tarihi (örnek: 3 Aralık 2026 Perşembe) ve **Bugün** yazısı.
2. **Gün / Hafta** seçici. Gün görünümünde yedi günlük bir gün şeridi ve **Önceki / Sonraki** okları; Hafta görünümünde günler alt alta başlıklıdır. Gün görünümünde ajandanın altında **Önümüzdeki günler** listesi durur: seçili günden sonraki, işi olan günler (14 gün ileriye kadar), aynı satır işlemleriyle; iş yoksa liste çizilmez.
3. **Benim / Herkes** seçici.
4. Ajanda: her satırda saat, başlık (dosyaya bağlantıdır), bir tür satırı (Duruşma, Süre, Toplantı, Görev, Arabuluculuk) ve dosya adı. Sıradaki duruşma kendi saatinde renklenir, "Sıradaki duruşma" yazar ve **Dosyayı aç** düğmesi taşır. Saati geçmiş ama sonucu girilmemiş duruşma **Sonuç bekliyor** rozetini taşır ve o günün başına alınır. **Herkes** seçiliyken satırda sorumlunun rozeti görünür.
5. Sağda tek bir **Dikkat bekleyenler** listesi ve yanında bir sayı. Listede sırayla: sonucu girilmemiş duruşmalar; geciken işler ve "N iş gözden geçirilecek" (duruşması geçmiş gecikmiş görevler, tıklayınca açılır); resmî oran önerileri; vekaletnameler; veri bulguları; reddedilmiş anahtar uyarısı. Sonuç bekleyenlerin ve gecikenlerin ilk 3'ü görünür, kalanı "N daha" ile açılır. Yan menüde Bugün'ün yanındaki sayı bu listenin sayısıdır; seçili büroya uyar. Sonuç satırındaki **Tamam** o satırı bu bilgisayarda kapalı tutar (sayfa yenilense de); duruşma Takvim'de sonucunu beklemeye devam eder, günü, saati ya da mahkemesi değişirse satır geri gelir.
6. Altta kapalı tek satır **Hukuki gündem**.
7. İçtihat makinesi 2 saatten uzun açık kalmışsa bunu söyleyen bir satır.
8. Büroya bağlı değilseniz yalnız "Büro kayıtlarına bağlanın ve kim olduğunuzu seçin." yazar.

**Ne yapabilirsiniz.**
- **Görevi tamamlamak:** satırdaki yuvarlak işaret. Görev kapanır ve satırda üstü çizili kalır; işareti kaldırırsanız yeniden açılır. Geri alınabilir.
- **Süreyi yapıldı işaretlemek:** işarete basınca küçük pencere açılır; **UYAP'a verildi** kutusu isteğe bağlıdır; **Yapıldı** süreyi kapatır. Yapılmış süre ⋯ › **Yeniden aç** ile açılır.
- **Duruşma sonucunu girmek** (**Sonucu gir**): sonuç Ertelendi, Ara karar, Karar ya da Yapılamadı'dır; kısa özet zorunludur; karar ise Lehe, Kısmen ya da Aleyhe seçilir; yeni duruşma günü verilecekse duruşmadan sonra olmalıdır. Karar girilince "dosya durumu 'Karara çıktı' olsun mu?" diye sorulur. Ara karar ya da Karar sonrasında **Süre ekle** ve **Görev ekle** sunulur; biri açılıp kapatılınca öteki orada durur, **Bitti** kapatır.
- **⋯ menüsü:** Düzenle; Tarihi değiştir (yalnız ileri tarihli ve sonucu girilmemiş duruşma); Takvime ekle / Yalnız takvimden çıkar; Sonucu düzelt; Dosyaya bağla; Kaldır ya da Duruşmayı iptal et. Süre ve duruşmayı kaldırırken neden (en az 3 harf) yazılır; süre "iptal edildi" diye işaretlenir.
- **Dikkat bekleyenler** satırına basmak ilgili dosyayı, tabloyu ya da ayarı açar; oran önerisi satırı karar penceresini açar.
- Gün/Hafta ve Benim/Herkes seçimleri bu bilgisayarda hatırlanır. Bugün kendi başına hiçbir kayıt oluşturmaz; yazdığı her şey yukarıdaki işlemlerdir.

**Denetçi için.**
- B1. Başlıktaki sayı ile menüde Bugün'ün yanındaki sayı aynı hesaptan gelir ve aynıdır.
- B2. **Benim**, sorumlusu ben olan ya da sorumlusu olmayan kayıtları gösterir; başka bir avukatın kaydında beni katılımcı yazdıkları duruşma da benimdir. **Herkes** hepsini gösterir.
- B3. Duruşma, saatinden bir saat sonra sonucu girilmemişse "sonuç bekliyor" sayılır; sonuç girilince bu durum kalkar.
- B4. Ajanda bugünü ve sonraki 14 günü kapsar. Süre satırı süreyi "güvenli son gün" ile gösterir.
- B5. Geciken her süre geciken listesindedir; geciken görev, duruşması henüz geçmediyse geciken listesinde, duruşması geçmişse "gözden geçirilecek" satırındadır; sayı ikisini de sayar.
- B6. Resmî oran önerisi satırı yalnız yöneticide çıkar. Üyede yalnız tablo adlarını sayan, karar düğmesi olmayan bir "Resmî oranlar onay bekliyor" satırı çıkar; satır Resmî tablolar'a götürür.
- B7. Vekaletname satırı, süresi 30 gün içinde bitecek ya da bitmiş vekaletnameler içindir; "süresi doldu" ya da "N gün kaldı" yazar.
- B8. Veri bulgusu ve reddedilmiş-anahtar satırları yalnız yöneticide görünür.
- B9. Tamamlanan satır, siz sayfadan ayrılana kadar aynı yerde üstü çizili kalır; liste kaymaz.
- B10. Hukuki gündem yalnız bugünü ve son iki haftayı gösterir, en çok 12 başlık.
- B11. Bu ekranda kayıt silinmez; tamamlama geri alınabilir.
- B12. Makine açık-kalma uyarısı salt okunur; bu ekran makineyi açmaz ve kapatmaz.

### 2.2 Dosyalar

#### 2.2.1 Dosyalar listesi

**Ne için.** Büronun dosyalarını bulmak, süzmek ve eksik kalan dosyayı yakalamak.

**Ne görürsünüz.**
1. Başlıkta "N açık dosya" ve **Yeni dosya**.
2. Türe göre sekmeler ve sayıları: **Tümü, Dava, İcra, Soruşturma, Arabuluculuk**.
3. Hızlı filtre kutusu, **Sırala** (Sonraki tarih, Kayıt no…), **Sorumlu** seçici, **Filtre** paneli, **Görünen sütunlar**, Satır / Kart biçimi.
4. Tablo: Dosya (taraflar, mahkeme, esas), Tür, Aşama, Sıradaki, Sorumlu. Sonucu girilmemiş duruşması olan dosyalar başta **Dikkat bekleyen** grubunda, diğerleri **Tüm dosyalar** grubundadır. Sıradakisi olmayan dosyada "Açık iş yok" yazar.
5. Filtre paneli: Görünüm (Benim, Bu hafta duruşmalı, Süresi yaklaşan, **İşi planlanmamış**), Sorumlu, Sonraki tarih, Mahkeme, Dava türü ve **Eski kayıtlar** (Kapanmış dosyaları göster).
6. Liste birden çok dosya gösteriyorsa **Toplu değiştir** düğmesi.

**Ne yapabilirsiniz.**
- Dosyayı açmak için satıra basın.
- **Yeni dosya** (bölüm 2.10.2'deki Yeni › Dosya formunu açar).
- **Toplu değiştir:** listedeki açık dosyalara tek seferde sorumlu avukat ve/ya da durum verir. Pencere önce hangi dosyaların değişeceğini listeler; işaretini kaldırdığınız dosyaya dokunulmaz. 15'ten fazla dosya 15'erli gruplarla kaydedilir; yazılanların işareti kalkar, kalanlar için **Kaydet** yeniden basılır.
- Süzgeçleri temizlemek, sütun seçmek, sıralamak: yalnız görünümü değiştirir, kayıt yazmaz.

**Denetçi için.**
- D1. Başlıktaki açık dosya sayısı, kapanmamış dosyaların sayısıdır. Tür sekmelerinin sayıları toplanınca **Tümü**'nün sayısını verir.
- D2. Kapanmış dosyalar **Kapanmış dosyaları göster** işaretlenmedikçe listede çıkmaz. Hiçbiri silinmiş değildir.
- D3. **İşi planlanmamış** süzgeci yalnız gelecek duruşması, açık süresi ve açık görevi olmayan açık dosyaları gösterir.
- D4. Toplu değiştir kapalı dosyaya dokunmaz; yalnız pencerede listelenen ve işaretli dosyayı yazar; her 15'lik grup ayrı bir kayıt işlemidir ve ayrı geri alınır.
- D5. Sütun seçimi, sıralama ve süzgeçler kayıt yazmaz.

#### 2.2.2 Dosya sayfası (başlık ve ortak düğmeler)

**Ne için.** Tek bir dosyanın bütün işini bir yerde görmek ve yürütmek.

**Ne görürsünüz.**
1. Geri bağlantısı (**Dosyalar**), dosya numarası (örnek: D-0003), türü ve esas numarası; kapalıysa durum rozeti; müvekkil adı (müvekkil sayfasına bağlantı) ve karşı taraf; mahkeme, konu ve müvekkilin sıfatı.
2. Düğmeler: **Asistan'ı göster**, **Müvekkil raporu**, **İşlemler** (⋯), dosyanın ana düğmesi ve **Başka ekle** ya da **+ Yeni**.
3. Sonucu girilmemiş duruşma varsa başlığın altında o duruşmanın satırı ve **Sonucu gir** düğmesi; yoksa "Sıradaki: …" ve tarihi.
4. Sekmeler: **Özet, Hazırlık** (yalnız dava dosyasında), **Belgeler, İş** (açık iş sayısıyla), **Mali, Geçmiş, Bilgiler**. Telefonda ilk sekmeler görünür, kalanı "Diğer" menüsündedir.

**Dosyanın ana düğmesi** sabit kurallarla seçilir; hangisi önce uygunsa o çıkar (hiçbir model karar vermez):
1. Sonucu girilmemiş duruşma varsa **Duruşma sonucu gir**.
2. Karşı tarafın olmayan, 7 gün içinde (ya da gecikmiş) bir süre varsa ve adı bir belge türüne işaret ediyorsa (bilirkişi, istinaf, temyiz, cevap, itiraz, ihtar, beyan) o belge: "… aç".
3. Dava dosyasında 3 gün içinde duruşma varsa **Duruşma hazırlığı**.
4. Karara çıkmış dava/icra dosyasında ya da anlaşmayla bitmemiş arabuluculukta **Devam dosyası aç**.
5. Hiçbiri yoksa **+ Yeni** menüsü.

**Başka ekle / + Yeni menüsü:** Duruşma, Süre, Görev, Toplantı, Not, Tahsilat, Masraf, Belge; icra dosyasında ayrıca **Borçlu ödemesi**. Her biri, bu dosya seçili olarak ilgili formu açar.

**İşlemler menüsü** (en çok dokuz satır):
- **Dosyayı düzenle…** (müvekkil, sorumlu avukat, büro, durum; yalnız değiştirdiğiniz alanlar yazılır; sorumluyu değiştirirseniz "Açık görev ve süreleri de geçsin" kutusu çıkar; **Türünü değiştir…** aynı numarayla başka türe taşır), **Bilgileri düzenle…**
- **Özeti yazdır** (bir sayfalık dosya özeti), **Hesapla** (dosyaya uyan en çok sekiz hesap), **Devam dosyası aç** (sonraki dosyayı dolu açar ve ikisini notla bağlar), **Drive klasörü** ya da **Klasörü aç**, **Dosyayı birleştir**.
- Kırmızı: **Dosyayı kapat** (kapalıysa **Yeniden aç**) ve **Yanlış açılan dosyayı kaldır**.

**Ne yapabilirsiniz.**
- **Dosyayı kapat:** pencere neyin kapanıp neyin kaldığını yazar ("Dosya açık listelerden çıkar; N açık iş kapanmadan kalır"); nedenini yazarsınız; kırmızı **Dosyayı kapat**'a basarsınız. Açık görev ve süreler kapanmaz. Geri alınır: **Yeniden aç** (Derdest, Karara çıktı, İstinaf ya da Yargıtay durumuyla).
- **Yanlış açılan dosyayı kaldır:** yalnız hiçbir kaydı olmayan dosya için; **SİL** yazılır; dosya arşive alınır, Drive klasörüne dokunulmaz.
- **Dosyayı birleştir:** iki dosyayı birleştirir; farklı tür, farklı müvekkil ya da kapalı/açık uyuşmazsa program nedenini söyleyerek reddeder.
- **Müvekkil raporu:** müvekkile verilecek antetli raporu hazırlar. Her bölüm önce ekranda görünür, yeniden yazılabilir ya da kapatılabilir; hiçbir şey kaydedilmez ve gönderilmez, yalnız yazdırılır. Asistan açıksa bölümleri o yazar (yalnız raporun kendi bilgileri gider).
- **Aşama çubuğu:** dosyanın aşaması tek satırdır (biten yeşil, şimdiki mavi, gelmeyen gri). **Değiştir** ile aşama seçilir. Aşamalar dava için Dilekçeler, Ön inceleme, Tahkikat, Karar, Kanun yolu, Kesinleşti; icra için Takip açıldı, Tebliğ ve itiraz süresi, Kesinleşti, Haciz, Satış, Tahsil, Kapandı; soruşturma için Şikâyet, İfade, Delil, KYOK veya İddianame, İtiraz, Kapandı; arabuluculuk için Başvuru, Toplantı, Sonuç, Son tutanak, Kapandı'dır.

**Denetçi için.**
- F1. Dosyanın ana düğmesi yukarıdaki sıraya göre çıkar; her zaman tek bir ana düğme vardır ve onu hiçbir model seçmez.
- F2. Yeni dosya yalnız bir müvekkil **seçilince** kaydedilebilir; program müvekkili sizin yerinize seçmez. Dosya numarasını program verir.
- F3. Aynı dosyanın aynı gün ve saatte ikinci duruşması reddedilir. Bir dosya kapalıyken yeni kayıt eklemeye kalkılırsa "Bu dosya kapalı. Yine de eklemek istediğinizden emin olun." uyarısı çıkar.
- F4. Dosya kapatılırken kapanmayan açık iş sayısı pencerede yazılıdır; kapatma açık görev ve süreleri kapatmaz.
- F5. Kaldırma yalnız kaydı olmayan dosyada çalışır ve **SİL** onayı ister. Drive klasörü etkilenmez.
- F6. Türünü değiştirmek dosya numarasını değiştirmez; açılan küçük pencerede tür başta **Seçin** der ve seçilmeden düğme kapalıdır.
- F7. Dosyayı birleştirme farklı tür, farklı müvekkil ya da biri kapalı biri açık dosyaları reddeder; bağlı masraflar masraf defterinde duruyorsa program birleştirmeyi reddeder ve masrafların elle taşınmasını ister.
- F8. Müvekkil raporundan hiçbir şey kaydedilmez ya da gönderilmez.
- F9. Kapalı dosyada **Yeniden aç** düğmesi görünür; kırmızı **Dosyayı kapat** görünmez.

#### 2.2.3 Özet sekmesi

**Ne için.** Dosyanın durumunu ve sıradaki işi tek bakışta görmek.

**Ne görürsünüz.** (1) Aşama çubuğu. (2) **Dava özeti** (dosya türüne göre adı değişir): kayıtlı özet ya da "Bu dosya için özet yazılmadı." ve **Özeti yaz / Elle yaz**. (3) **Sıradaki duruşma, süre ve görevler**. (4) **Son işlemler** ve **Tümü** (Geçmiş sekmesine götürür). (5) **Süre**: açık süreler ve **Süre ekle**.

**Ne yapabilirsiniz.**
- **Özeti yaz:** Asistan dosyanın Drive klasöründeki belgelerden bir taslak yazar; taslak yalnız düzenleme kutusuna düşer. **Kaydet**'e basmadıkça hiçbir şey yazılmaz. **Elle yaz** özeti siz yazarsınız.
- **Süre ekle:** süre hesaplayıcısı açılır (bölüm 2.7.1'deki kurallar), sonuç dosyaya kaydedilir.
- Sıradaki satırların ⋯ menüsü bölüm 2.1'deki gibidir.

**Denetçi için.**
- Ö1. Özet 2.000 karakterden uzunsa program keser değil, reddeder ("Metin çok uzun (en fazla 2000 karakter)").
- Ö2. Asistan taslağı kaydedilene kadar kayıtlı özeti değiştirmez.
- Ö3. Sıradaki listesi yalnız açık süreleri ve görevleri, gelecek duruşmaları gösterir; kapanmış olan listede çıkmaz.

#### 2.2.4 Hazırlık sekmesi (yalnız dava dosyası)

**Ne için.** Duruşma öncesi üç adımlık kontrol listesi.

**Ne görürsünüz.** **Hazırlık listem** ve "N / 3 gözden geçirildi · Dosyada saklanır". Üç adım: **Duruşma ve süreleri kontrol et** (süre yoksa "Sıradaki kayıtlarda açık süre görünmüyor", **Dosya özetini aç**); **Duruşma evrakını incele** (çalışma taslağı sayısı, **Belgeleri aç**); **Açık işleri gözden geçir** (açık görev sayısı, **İş listesini aç**). **Hazırlık notu ekle** ve **Görev ekle** düğmeleri.

**Ne yapabilirsiniz.** Adımı işaretlemek; not ya da görev eklemek (bölüm 2.2.6'daki kurallarla). İşaretler kişi ve duruşma başına, büronun ayarında saklanır.

**Denetçi için.**
- H1. Sekme yalnız dava dosyasında vardır; icra, soruşturma ve arabuluculuk dosyasında görünmez.
- H2. İşaretler başka kişiyi etkilemez; her kişi kendi listesini görür.
- H3. Listede yalnız üç adım vardır; başka adımın işareti saklanmaz.

#### 2.2.5 Belgeler sekmesi

**Ne için.** Dosyanın Drive klasörünü ve dosyada yazılan taslakları görmek.

**Ne görürsünüz.** **Dosya klasörü** bölümü (klasördeki dosyalar, adı, boyutu, tarihi) ve **Ekle** düğmesi. Klasör bağlı değilse "Bu dosyaya Drive klasörü bağlanmamış. Klasörü şimdi aç". **Bu dosyada yazılanlar** bölümü (taslaklar). Bir taslağa basınca belge tam sayfa açılır; Asistan taslakla birlikte gelir, yazdığınız ve eklediğiniz belgeler kalır. Üstteki geri bağlantısı geldiğiniz yere döner ve adını yazar (dosyadan ya da adresinden açtıysanız **‹ Dosyaya dön**); döndüğünüz sekme, arama, süzgeç ve sayfadaki yer olduğu gibi durur. Dosya, müvekkil ve hesap sayfalarındaki geri bağlantısı da böyledir.

**Ne yapabilirsiniz.**
- **Klasörü şimdi aç:** dosyanın Drive klasörünü büronun müvekkil klasörü altında yeni bir klasör olarak açar; hiçbir şey silmez.
- **Ekle:** bu dosyaya yeni belge taslağı açar (bölüm 2.5.3).
- Klasördeki bir belgenin menüsünde **İçtihada ekle**: belgeyi, okunan karar bilgisiyle, büronun karar arşivine ekleme sihirbazına götürür (bölüm 2.7.4).
- Klasördeki dosyaları okumak dışında, bu sekmeden Drive'a yazılmaz ve silinmez.

**Denetçi için.**
- Bl1. Klasör listesi salt okunurdur: ne dosya siler ne çöpe atar.
- Bl2. Klasör bağlı değilse liste boş gösterilmez; durumu ve çözümü yazılır.
- Bl3. Büronun bağlı klasörleri dışındaki bir klasör açılamaz ("Bu klasör büronun bağlı klasörlerinin dışında; açılamaz.").

#### 2.2.6 İş sekmesi

**Ne için.** Görevleri, toplantıları, notları ve süreleri yönetmek.

**Ne görürsünüz.** **Görev** bölümü (görev ve toplantılar: başlık, son gün/saat, sorumlu rozeti, **Yapıldı** ya da yuvarlak işaret, ⋯) ve **Görevi ekle**; **Not** bölümü ve **Notu ekle**; **Bu aşamanın görevleri** (büronun o aşama için yazdığı hazır liste, ya da "Bu aşama için görev listesi yazılmadı." ve **Listeyi düzenle**); sürelerin bulunduğu **Süre** bölümü.

**Ne yapabilirsiniz.**
- **Görev ekle:** ne yapılacak, son gün, saat (isteğe bağlı), sorumlu, not; takvime yazılıp yazılmayacağı seçilir.
- **Toplantı ekle:** ad, tarih, saat, yer ya da bağlantı, not.
- **Not ekle:** serbest metin.
- **Hazır görev listesi:** işaretlediğiniz görevler eklenir; hiçbiri kendiliğinden eklenmez. Liste büronundur; **Listeyi düzenle** ile satır satır yazılır.
- Her satırın ⋯ menüsü: Düzenle, Takvime ekle / Yalnız takvimden çıkar, **Kaldır** (görev, toplantı ve not arşive taşınır; neden isteğe bağlı).
- **Süre ekle** ve süre satırı: bölüm 2.7.1'deki hesap ve kaydetme kuralları; süre ⋯ menüsü: Düzenle (son gün ve güvenli gün değiştirilirse neden yazılır), Yapıldı, Yeniden aç, Kaldır (iptal; neden zorunlu).

**Denetçi için.**
- İ1. Görev ve toplantı tek dosyaya bağlanır ("Görev ya da toplantı tek dosyaya bağlanır.").
- İ2. Kapalı bir görev yeniden kapatılamaz ("Görev zaten kapalı.").
- İ3. Süre iptali ve duruşma iptali neden (en az 3 harf) ister; görev ve not kaldırma ister istemez neden almaz.
- İ4. Görev ya da not metnine T.C. kimlik numarası yazılırsa kayıt reddedilir.
- İ5. Hazır görev listesinden hiçbir görev kullanıcı işaretlemeden eklenmez.
- İ6. **İş** sekmesinin yanındaki sayı açık işlerin sayısıdır; kapanan iş sayıdan düşer.

#### 2.2.7 Mali sekmesi (dosyada)

**Ne için.** Yalnız bu dosyaya ait para hareketlerini görmek ve eklemek.

**Ne görürsünüz.** **Para hareketleri** tablosu (tarih, tür, ne için, tutar; masraf eksi, avans artı). Hareket yoksa "Bu dosyada henüz para hareketi yok". **Tahsilat ekle** ve **Masraf ekle**. İcra dosyasında ayrıca **Borçlu ödemeleri** bölümü.

**Ne yapabilirsiniz.**
- **Tahsilat ekle / Masraf ekle:** bu dosya seçili olarak Mali formunu açar (bölüm 2.6).
- **Borçlu ödemesi ekle** (yalnız icra): gün, tutar, aşama (haciz öncesi, haciz sonrası, satıştan sonra), nerede ödendiği (icra dairesine ya da haricen, doğrudan alacaklıya), not. Ödeme listeden kaldırılabilir; satırı arşive taşınır.

**Denetçi için.**
- DM1. Bu sekme Mali ekranıyla aynı hesaplardan beslenir; iptal, silinmiş ve iade satırları listelenir ama toplamlara girmez.
- DM2. Borçlu ödemesi dosyanın kaydıdır; büronun geliri değildir. Mali ekranındaki hiçbir toplama girmez ve Gelir listesinde çıkmaz.
- DM3. Borçlu ödemesi notunda T.C. kimlik numarası reddedilir.
- DM4. Borçlu ödemesi Geçmiş'te "Borçlu ödemesi · …" satırı olarak görünür; Asistana, emsal metnine ve dosya özeti çıktısına not olarak girmez.

#### 2.2.8 Geçmiş sekmesi

**Ne için.** Dosyada büronun yazdığı her şeyi, yeniden eskiye doğru okumak.

**Ne görürsünüz.** **Dosya geçmişi**, **Filtre** düğmesi ve satırlar: duruşmalar (Bekliyor, Bitti), görevler ve toplantılar (Açık, Yapıldı), notlar, süreler ve tebligatlar, belgeler (örnek: "Delil listesi · Dilekçe · UYAP · Sunuldu"), masraflar ve ödemeler. Tebliğ süreyi başlattığı için Süre filtresiyle birlikte listelenir; ödeme kendi filtresi olmadan **Tümü** altında görünür.

**Ne yapabilirsiniz.** Filtrelemek ve okumak. Bu sekme hiçbir şey yazmaz.

**Denetçi için.**
- G1. Geçmiş, dosyada yazılmış kayıtlardan türetilir; elle düzenlenemez.
- G2. En yeni kayıt başta durur.
- G3. Kaldırılmış (arşive alınmış) kayıt açık işlerde ve sayılarda görünmez.

#### 2.2.9 Bilgiler sekmesi

**Ne için.** Dosyanın alanlarını okumak ve düzeltmek.

**Ne görürsünüz.** Yalnız değer taşıyan alanlar, bölümler hâlinde (örnek: Taraflar: Müvekkil, Müvekkilin sıfatı, Karşı taraf; Mahkeme). Boş alanları da göstermek için **Tüm alanları göster**.

**Ne yapabilirsiniz.** İşlemler › **Bilgileri düzenle…** ile alanları tamamlamak ya da düzeltmek; yalnız değişen alan yazılır.

**Denetçi için.**
- Bi1. Bilgiler yalnız dosya türünde bulunan alanları gösterir; olmayan alan ("… bu dosya türünde yok") yazılamaz.
- Bi2. Başka kayıttan gelen alan (örneğin müvekkilin adı) burada değişmez; "başka kayıttan gelir".
- Bi3. Uzun metin dört satırda kesilir ve "devamı" ile açılır.

#### 2.2.10 Dosyanın Asistan paneli

**Ne için.** Dosya üzerinde soru sormak, belge okutmak, taslak yazdırmak.

**Ne görürsünüz.** Sağ panelde Asistan kutusu (bölüm 2.8'deki aynı kutu), boş konuşmada dosyaya özel başlangıçlar (yaklaşan duruşma ya da dosya özeti, açık süre, tarih ve süreler) ve açık taslak varsa panelin belge görünümü.

**Ne yapabilirsiniz ve denetçi için.** Bölüm 2.8'e bakın. Dosya içinde ek olarak: **Dosya klasöründen seç**, **Nota kaydet** ve (İçtihat açıksa) **/emsal** vardır. Asistan için model seçilmemişse yönetici "Bu dosya için model seçin" bağlantısını, üye "Asistan henüz hazır değil" yazısını görür.

### 2.3 Müvekkiller

#### 2.3.1 Müvekkiller listesi

**Ne için.** Müvekkilleri bulmak ve kimin ne kadar borcu ya da avansı olduğunu görmek.

**Ne görürsünüz.** Başlıkta "N müvekkil · M açık dosya" ve **Yeni müvekkil**. Sekmeler: **Tümü, Şirket, Kişi, Vekâleti yaklaşan**. Sırala, Sorumlu, Filtre, Görünen sütunlar. Tablo: Müvekkil (baş harfler ve ad), Tür, Açık dosya, Sıradaki, **Kalan alacak**, Sorumlu.

**Ne yapabilirsiniz.** Aramak, süzmek, sıralamak; satıra basıp müvekkil sayfasına geçmek; **Yeni müvekkil** (bölüm 2.10.2).

**Denetçi için.**
- M1. **Kalan alacak**, müvekkilin ödenmemiş taksitleri ve borçlu masraf bakiyesinden gelir; hiç uydurulmaz.
- M2. Sekme sayıları listedeki müvekkillerle uyuşur; **Vekâleti yaklaşan**, süresi 30 gün içinde bitecek ya da bitmiş vekaletnameli müvekkilleri sayar.
- M3. Liste yazmaz.

#### 2.3.2 Müvekkil sayfası

**Ne için.** Bir müvekkilin dosyalarını, işlerini, takvimini, belgelerini ve parasını bir yerde görmek.

**Ne görürsünüz.** Başlıkta baş harfler, numara (M-0004), tür, ad; **Süren dosya, Yaklaşan duruşma, Açık iş, Tahsilat bu yıl, Masraf bakiyesi** kutuları; sekmeler: **Genel, Dosyalar, İş, Takvim, Belgeler, Mali, Bilgiler** (sayılarıyla). ⋯ menüsü: Drive klasörü, **Müvekkil raporu**, **Sorumluyu değiştir**, **Büroyu değiştir**, **Başka bir kayıtla birleştir…** (yalnız yönetici), **Aday yap / Aktif yap / Pasif yap**, **Yanlış açılan müvekkili kaldır**.

**Sekmeler.**
- **Genel:** Yaklaşanlar, Son hareketler, Süren dosyalar, Mali özet (Masraf alınacak, Vadesi geçen taksit).
- **Dosyalar:** müvekkilin dosyaları, Dosyalar listesindeki tabloyla.
- **İş:** müvekkile bağlı görev ve notlar; **Görev ekle**, **Not ekle** (satır ⋯ menüleri bölüm 2.2.6'daki gibi).
- **Takvim:** yaklaşan duruşma ve süreler; yoksa "Yaklaşan duruşma ya da süre yok."
- **Belgeler:** **Müvekkil klasörü** (yoksa "Klasörü şimdi aç") ve "Dosyalarındaki belgeler".
- **Mali:** anlaşma, tahsilat ve masraf; **Tahsilat ekle, Masraf ekle, Anlaşma ekle**; masraf ekstresi (**Ekstre**) ve **Anlaşmayı iptal et**; anlaşmanın taksitleri.
- **Bilgiler:** **Vekaletname** bölümü (**Vekaletname ekle**: tarih, noter, yevmiye, yetkiler ve son gün; birden çok kayıt tutulur) ve müvekkilin tür, Drive klasörü, not gibi alanları; **Düzenle**.

**Ne yapabilirsiniz.**
- **Müvekkil raporu (bütün dosyalar):** pencerede hitap, dosyaların listesi (açıklar işaretli, kapalılar işaretsiz), her dosyanın bölümleri (**Metni düzenle**), **Sizden Beklenenler**, **Masraf Durumu** (işaretlenmedikçe yazılmaz) ve imza vardır. Her bölüm dosya raporundaki gibi bir kutuyla açılıp kapatılır; kapalı bölüm hiçbir çıktıya yazılmaz. Asistan açıksa dosyaların üstündeki **Asistanla yaz** işaretli bütün dosyaları sırayla yazar (birden çok dosya işaretliyse tek dosya için **Yalnız bu dosyayı yaz**); **Durdur** o ana kadar yazılanı bırakır, **Önceki metne dön** son yazımı geri alır, yazım sürerken o dosyaların kutuları tutulur. PDF, dosya raporuyla aynı kâğıttadır. Çıktı: **Drive’a kaydet** (müvekkil klasörünün “Raporlar” alt klasörüne PDF ve Excel; müvekkil kaydına not), **PDF indir**, **Excel indir**.
- **Pasif yap:** pencere neden ister ve "Müvekkil Pasif olur; dosyaları, belgeleri ve mali kayıtları silinmez." der. Pasif müvekkile kayıt eklenmez ("… pasif: önce etkin yapın"). **Aktif yap** ya da **Etkin yap** geri açar. **Aday yap** adayı, **Aktif yap** adayı aktif eder.
- **Birleştir** (yönetici): iki müvekkili yan yana gösterir; hangisi kalacak ve hangi değer kazanacak seçilir; **Evet, birleştir**'e kadar hiçbir şey yazılmaz. Giden kayıt silinmez, "Birleştirildi" diye kalır.
- **Yanlış açılan müvekkili kaldır:** yalnız hiç bağlı kaydı yoksa.

**Denetçi için.**
- MS1. Birleştirme yalnız yönetici içindir ve program kendiliğinden birleştirmez; listelenen "olası çift"ler yalnız önerilerdir.
- MS2. Birleştirilmiş müvekkil yeniden etkin yapılamaz; birleştirmeyi geri almak gerekir.
- MS3. Bağlı kaydı (dosya, anlaşma, masraf) olan müvekkil kaldırılamaz; "Bağlı kayıt var" der ve ilk ona bakmanızı ister.
- MS4. Vergi numarası 10 haneli olmalıdır; vergi numarası olan müvekkil gerçek kişi yapılamaz.
- MS5. Anlaşmada tahsilat varsa anlaşmanın müvekkili değiştirilemez.
- MS6. Kutulardaki sayılar Dosyalar, Takvim ve Mali ekranlarındaki aynı sayılarla uyuşur.
- MS7. Müvekkil raporuna büro notu, görev ve dosya özeti girmez; **Asistanla yaz** her soruda yalnız bir dosyanın açık rapor bölümlerini ve o dosyada **Belge seç** ile işaretlenen belgeleri gönderir (okunamayan belge seçiliyse hiçbir şey gönderilmez). Raporu program kimseye göndermez; Drive’a yalnız yeni dosya koyar, hiçbir şeyin üzerine yazmaz.

### 2.4 Takvim

**Ne için.** Duruşma, toplantı, süre ve görevleri hafta, ay ya da liste olarak görmek; çakışmayı yakalamak.

**Ne görürsünüz.**
1. Başlıkta gösterilen aralık (örnek: 30 Kasım – 6 Aralık 2026) ve hafta numarası; **‹ ›** okları ve **Bugün**.
2. **Hafta / Ay / Liste** seçici. Hafta görünümünde saati olmayanlar (süre, görev) üstte "Gün boyu" şeridinde, saatli kayıtlar 08–19 arası saat çizgisindedir; aynı saate düşenler tek blokta toplanır ("2 duruşma · 10:55"). Ay görünümünde her gün kısa satırlarla görünür. Liste, bugünden sonraki kayıtların ajanda listesidir; **Kimin kayıtları**, **Filtre** ve çakışmalar orada da geçerlidir.
3. **Kimin kayıtları: Benim / Herkes**, **Filtre**, **Kayıt türleri** (Duruşma, Süre, Görev, Toplantı, Arabuluculuk), **Hafta sonu gizle** ya da **Hafta sonunu göster**.
4. Kayıt sayısı ("9 kayıt").
5. Her kayıt bir düğmedir: renkli kenarı türünü söyler; iki satırında saat ve mahkeme, sonra taraflar yazar. Çakışan ya da sonucu bekleyen kayıtta uyarı işareti vardır.
6. Sonucu girilmemiş duruşma varsa başlık altında "N duruşmanın sonucu bekleniyor" ve **Göster**: sayfa başına 20 satırlık, arama kutulu liste.
7. Çakışma varsa **Çakışmalar** penceresi: aynı saatte iki kayıt ya da aynı gün başka şehirde 3 saatten az arayla iki kayıt.
8. Google Takvim durumu: bağlı değilse ya da yalnız okunur ise yönetici bir şerit görür ("Google Takvim bağlı değil", "Google Takvim yalnız okunur"); herkes, takvime yazılamayan kayıt sayısını bir satırda görür.

**Ne yapabilirsiniz.**
- Kayda basmak onun penceresini açar: geçmiş ve sonucu girilmemiş duruşma doğrudan **Duruşma sonucu** formuna gider; diğer kayıtlarda bölüm 2.1'deki işaret ve ⋯ menüsü (Düzenle, Tarihi değiştir, Takvime ekle / Yalnız takvimden çıkar, Sonucu düzelt, Dosyaya bağla, Kaldır) vardır.
- Bir günün penceresinde **Bu güne ekle** ile yeni kayıt açmak (Yeni menüsü, o günle).
- ⋯ menüsü: **Görünen kayıtları yazdır** (hafta ya da ayı kâğıda döker) ve **Takvimi yeniden eşitle** (kayıtlara göre Google Takvim'i düzeltir; "Takvim'e ulaşılamıyor" şeridindeki **Yeniden eşitle** aynı işi yapar).
- Her kaydın takvim işareti (Takvimde, Takvime yazılacak, Takvime yazılamadı · yeniden dene) o kaydın takvim durumunu söyler.

**Denetçi için.**
- T1. Takvim duruşma, süre, görev, toplantı ve arabuluculuk kayıtlarını gösterir; her kaydın hangi kişiye ait olduğu **Kimin kayıtları** seçimine uyar.
- T2. Program takvimde elle girilmiş bir girişi hiçbir zaman değiştirmez ya da silmez; yalnız kendi açtığı girişi günceller.
- T3. Kaydı takvimden çıkarmak (**Yalnız takvimden çıkar**) kaydı silmez; kayıt programda durur.
- T4. Takvim bağlı değilse ya da yazmaya kapalıysa kayıtlar yine programda görünür; "Kayıtlar yalnız programda görünür" yazılır ve hiçbir şey yazılmış gibi gösterilmez.
- T5. Çakışma iki ölçüde bulunur: aynı saat; aynı gün başka şehirde ve 3 saatten az ara.
- T6. **Takvimi yeniden eşitle** yalnız yazabilen kişiye görünür; sonucu başlık altında "Takvim kayıtlarla eşitlendi." ya da "Google Takvim bağlı değil; takvime bir şey yazılmadı." diye yazılır.
- T7. Çıktı yalnız ekranda görünen kayıtları içerir.

### 2.5 Belgeler

#### 2.5.1 Belgeler listesi

**Ne için.** Büronun taslak, Drive'a kaydedilmiş ve sunulmuş belgelerini bulmak.

**Ne görürsünüz.** Başlıkta **Belgeler**, **Asıl belgeden kopya**; sekmeler **Belgeler** ve **Şablonlar**. Liste çubuğunda arama ("Ara: ad, dosya, müvekkil"), görünüm düğmeleri (**Tümü, Taslaklarım, Kaydedilmemiş, Drive'da, Sunuldu, Bu hafta**; yalnız seçimi değiştirecek olanlar çıkar), **Sırala** (Son değişikliğe göre, Ada göre), **Filtre** (Tür, Dosya, Müvekkil, Yazan, Kanal). Tablo: Belge (ad, tür, sürüm), Dosya, Durum, Değişti, Sorumlu. **Kaydedilmemiş taslaklar** ayrı bir bölümde, "Drive'a kaydedilmemiş çalışmalar. Dosyaya bağlı olanlar büro kayıtlarında da durur; ötekiler yalnız bu bilgisayarda" notuyla başta durur; **Kayıtlı belgeler** altındadır. Bir satıra basınca önizleme açılır.

**Ne yapabilirsiniz.** Aramak, süzmek. Satırın ⋯ menüsü: **Aç**, **Drive'da aç**, **Sunuldu olarak işaretle**, **Bilgisini düzelt**, **Sil** (sunulmamış kayıtta; kayıt programdaki listelerden kalkar, Drive'daki dosyaya dokunulmaz, hemen ardından **Geri al**), kaydedilmemiş taslakta **Taslağı sil** (onay sorar; geri alınamaz). Önizlemede **Sil**, **Sunuldu olarak işaretle**, **Asistan'a ver** (belgenin Drive'dan okunabilmesi gerekir) ve **Drive'da aç**. **Asıl belgeden kopya** (aşağıda); üstteki **Yeni** ile yeni belge (bölüm 2.10.2).

**Denetçi için.**
- BL1. Dosyasız taslak yalnız onu yazan kişinin bilgisayarında durur; dosyaya bağlı taslağın kopyası büro kayıtlarındadır ve yalnız yazanı değiştirebilir. İkisi de Drive'a gitmemiştir; listede ayrı bölümde, açıklamasıyla görünür.
- BL2. Görünüm düğmelerinin sayıları listedeki belgelerle uyuşur; hiçbir belgeyi değiştirmeyecek bir seçim çıkmaz.
- BL3. Liste bir sayfada en çok 100 belge gösterir; kalanı "daha fazla" ile açılır.
- BL4. Büroya bağlı değilken yalnız bu bilgisayardaki taslaklar görünür ve "Önce büro kayıtlarına bağlanın" yazar.

#### 2.5.2 Şablonlar

**Ne için.** Büronun Drive'daki şablon klasöründeki şablonlarla belge yazmak.

**Ne görürsünüz.** Şablon sayısı ve klasör adı ("2 şablon · klasör: Şablonlar"); **Hepsi, Word, UDF, Metin** süzgeci; tablo: Şablon, Tür, Değişti, Boyut; her satırda **Bununla yaz** ve **Listeden kaldır**; **Şablon ekle** ve **Yenile**. Klasör seçilmemişse yönetici "Şablon klasörünü seç" yolunu, üye "yöneticiye söyleyin" notunu görür.

**Ne yapabilirsiniz.**
- **Bununla yaz:** Asistan, şablon seçili yazma göreviyle açılır; ne istediğinizi kutuya yazarsınız (bölüm 2.8).
- **Şablon ekle:** bilgisayardan seçtiğiniz Word ya da UDF dosyasını şablon klasörüne ekler. Aynı adlı şablon varsa eklenmez.
- **Listeden kaldır:** şablonu yalnız listeden gizler; Drive'daki dosya olduğu gibi durur. Gizlenen şablon geri getirilebilir.
- **Asıl belgeden kopya:** büronun Word ya da UDF belgesini seçersiniz; program biçimi koruyarak `{{alan}}` yerlerini doldurur.

**Denetçi için.**
- SB1. **Listeden kaldır** Drive'dan dosya silmez; yalnız bir "gizli" ayarı yazar.
- SB2. **Şablon ekle** yalnız yeni dosya ekler; var olan şablonu ezmez ve silmez.
- SB3. Şablon çok uzunsa tam okunamaz ve "bu şablonla yazılamaz" der; kesik metinle yazılmaz.
- SB4. Şablon klasörü yalnız yönetici tarafından değiştirilir (Ayarlar › Ofis).

#### 2.5.3 Yeni belge ve belge penceresi (yazı alanı)

**Ne için.** Dosya bilgileriyle başlayan bir belge taslağı yazmak, düzenlemek, Drive'a kaydetmek ve sunuldu olarak işaretlemek.

**Ne görürsünüz.**
*Yeni belge:* ayrı bir pencere ya da tür listesi yoktur. Dosyada **Ekle › Belge**, **Yeni › Belge**, **Bununla yaz** ve kutuya yazılan istek (“cevap dilekçesi yaz”) Asistan’a gider; Asistan yalnız **Şablonsuz** ya da **Şablonla** diye sorar. Türü, tarafı ve konuyu kutuya yazarsınız. Word ve UDF şablonu biçimi korunarak açılır; Google Dokümanlar ve düz metin şablonunun yalnız yazısı örnek alınır. Model yoksa dosyada **Belge** boş sayfa açar.
*Belge penceresi:* üstte dosya bağlantısı (‹ D-0003), belge adı, "Taslak · kaydedilmedi" ya da Drive durumu; **Drive'a kaydet**, **İndir**, **⋯**; biçim çubuğu (paragraf türü: Başlık, Bölüm başlığı, Gövde, Madde, Ek, İmza; Kalın, İtalik, Altı çizili; listeler; girinti; hizalama; Geri al, Yinele, Biçimi temizle); kâğıt. Programın bilmediği yerler **[DOLDURULACAK: …]** diye işaretlidir. Kâğıdın kenarında paragrafların numaraları (§1, §2…) sessizce durur; numaralar seçilmez, kopyalanmaz, yazdırılmaz, dışa aktarılmaz; kâğıt yaklaşık 640 pikselden darsa görünmez.
*Sağ panel sekmeleri:* **Asistan**, **İçtihat** (yalnız tam sayfada ve İçtihat bağlıyken), **Kontrol**, **Sürümler**. Panel dar ekranda simgelere küçülür.
- **Kontrol:** doldurulacak alanlar (örnek: vekil 2 yer, cevap 3 yer) ve **Alanları metne uygula**; programın kontrol uyarıları.
- **Sürümler:** **Sürüm al** ve sürüm listesi (v1 · İlk taslak · tarih). Drive'a her kaydedişte yeni bir sürüm satırı düşer.
- **Asistan:** bölüm 2.8'deki kutu; yanıtta **İmlece ekle** ya da seçili metni değiştiren yanıtlarda **Taslağa uygula**; öncesi gösterilir, **Geri al** vardır. Seçmeden “2. ve 3. paragrafı birleştir”, “sonuç ve isteme … ekle” ya da belgenin tamamı için “kısalt”, “daha resmi yaz” da yazılabilir (yaklaşık 24.000 karakterden uzun belgede yeri seçin ya da adını yazın).
- **İçtihat:** **Emsal bul** (dosyanın konusundan ya da yazdığınız sözcükten arar), kararı **Dilekçeye ekle** (pasajı aynen ekler), **Atıf kontrolü**, **Emsalle güçlendir**.
*Kâğıtta bir metni seçince* altında bir balon çıkar: **Sadeleştir, Güçlendir, Kısalt, Resmî dile çevir**, **Ne yapılsın?** satırı, **3 seçenek** (üç sürüm ister) ve **Tüm belgeyle** (kapalıyken yalnız seçim ve çevresi gider).
*⋯ menüsü:* **İndir ▸** (Word, UYAP (.udf), PDF), **Yazdır**, **İçtihat**, **Adı değiştir**, **Başka dosyaya taşı** (dosyasızsa **Dosyaya ekle**), **Belge işlemleri ▸** (Belge türü ve durumu; İnceleme olarak kaydet; Bağlı yeni belge oluştur; Ekleri sırala ve paketle; İki belgeyi karşılaştır; Kaynaklı inceleme notları), **Sunuldu olarak işaretle**, **Tam sayfa** (Asistan sayfasının yanındaki küçük pencerede) ve kırmızı **Taslağı sil** (Drive'a kaydedilmiş belgede **Sil**; kayıttan sonra değiştiyse **Kayıtlı belgeyi sil** ve **Taslağı sil** ayrı ayrı).

**Ne yapabilirsiniz.**
- **Yazmak ve düzenlemek.** Yazdıkça taslak bu bilgisayara şifreli saklanır (yaklaşık 1 saniye sonra); dosyaya bağlıysa büro kayıtlarına da gider ve öteki bilgisayarınızda açılır. Drive'a kaydedilene kadar Drive'da yoktur.
- **Meslektaşların taslakları** (dosyanın Belgeler sekmesi): başkasının o dosyada yazdığı taslak ad, yazan ve zamanla listelenir; açınca yalnız okunur; **Kopyamı aç** kendi taslağınızı yapar, onunkine dokunmaz.
- **Bul ve değiştir:** araç çubuğundaki büyüteç ya da yazının içinde Ctrl+H / Ctrl+F (⌘F). Yerler Türkçe harf kurallarıyla bulunur ("İ" ile "I" ayrıdır) ve tek tek gösterilir; **Değiştir** yalnız gösterileni, **Tümünü değiştir (N)** hepsini değiştirir; tek **Geri al** hepsini geri getirir.
- **Önerilen değişiklik:** seçili metni değiştiren öneride çıkan ve giren sözcükler **Uygula**'dan önce işaretlidir; metin baştan yazıldıysa eskisi ve yenisi ayrı gösterilir.
- **Word indirme:** listeler Word'ün kendi numaralandırmasıdır; her sayfanın altında "sayfa / toplam" yazar.
- **PDF:** **İndir › PDF** dosyayı ofis sunucusunda yaptırır (A4, sayfa numaralı, yazı tipi dosyanın içinde); yazılamayan harf varsa dosya yapılmaz, harf söylenir ve **Yazdır** önerilir.
- **Dilekçe notları:** istenen yazının türüne göre Asistan büronun yazım notlarını alır (B1–B22). Bir avukatın onaylamadığı not “doğrulanacak” diye gider (Ayarlar › Ofis › **Avukat onayları**).
- **Drive'a kaydet:** biçim Word, UDF ya da PDF seçilir; kayıt dosyanın klasörüne (dosyasız ise "Dosyasız çalışmalar" klasörüne) yeni bir dosya olarak yazılır.
- **İndir / Yazdır:** dışarıya çıkarmadan önce program atıfları ve kırmızı bulguları denetler. Sorun varsa ("N atıf kontrolden geçmedi", "N kırmızı bulgu var") yazar ve **Yine de indir** / **Yine de yazdır** sunar. Hiçbir şey engellenmez.
- **Sunuldu olarak işaretle:** kanal (UYAP, E-posta, Elden), tarih ve isteğe bağlı evrak no yazılır; **İşaretle**. "Bu yalnız bir işarettir; program UYAP'a başvuru yapmaz." Program e-posta da göndermez.
- **Belge işlemleri:** bağlı yeni belge oluşturur, ekleri sıralayıp paketler, iki sürümü karşılaştırır, kaynaklı inceleme notu kaydeder.
- **Taslağı sil:** "Bu taslak silinecek; öteki bilgisayarlarınızdan da kalkar, büro kayıtlarında arşivli bir kopyası kalır. Drive'a kaydedilmiş dosyalar silinmez." (Dosyasız taslakta yalnız bu bilgisayardaki taslak kalkar.)
- **Başka dosyaya taşı / Dosyaya ekle:** taslağın bağlı olduğu dosyayı değiştirir.

**Denetçi için.**
- BP1. Belge penceresinde Asistan yanıtı siz **İmlece ekle** ya da **Taslağa uygula**'ya basmadan kâğıdı değiştirmez; uygulanan her değişiklik **Geri al** ile geri alınır.
- BP2. İndirme ve yazdırma, atıf ve kırmızı bulgu denetimini çalıştırır ve bulgu varsa kullanıcıyı uyarır; hiçbir şeyi engellemez.
- BP3. **Sunuldu** yalnızca işarettir; program UYAP'a, e-postaya ya da başka bir yere belge göndermez. Zaten sunuldu olarak işaretli belge yeniden işaretlenmez, sunuldu belge silinmez ("Gönderilmiş belge silinmez").
- BP4. **Taslağı sil** Drive'daki hiçbir dosyayı silmez.
- BP5. Drive'a kaydedilmiş belge aynı Drive dosyası olarak ikinci kez kayda alınmaz ("Bu Drive dosyası zaten kayıtlı").
- BP6. Belge istendiğinde program yalnız **Şablonsuz** / **Şablonla** sorar; cevap verilmeden modele bir şey gitmez.
- BP7. Asistana yalnız seçilen belgeler ve açık taslak gider; taslak içindeki kişisel numaralar bölüm 1'deki gibi etiketlenir.
- BP8. Taslak 30 günden eski ya da 25. taslaktan sonra ise bilgisayardan silinir (bölüm 1, madde 30).

### 2.6 Mali

**Ne için.** Büronun tahsilatını, masrafını, anlaşmalarını ve müvekkillerden alacağını izlemek ve kaydetmek.

**Ne görürsünüz.** Başlıkta yıl ve büro adı, **Yeni tahsilat**, dönem seçici (**Bu ay, Bu yıl, Geçen yıl, Tümü, İki tarih arası**) ve beş sekme: **Özet, Gelir, Masraf, Anlaşmalar, Müvekkile göre**.

**Mali Özet sekmesi.** *Ne için:* yılın tahsilatını ve kimden ne kadar alacak kaldığını tek ekranda görmek. *Ne görürsünüz:* **Bu yıl tahsil edilen** (her para biriminde ayrı: "45.350,00 TL · 1.000,00 USD"), yanında ayrı duran masraf (ayrı ödenir, tahsilattan düşülmez) rakamı; son altı ay çubukları (tahsilat ve masraf yan yana); **Kalan alacak** (müvekkil başına); **Dosyaya bağlanmamış kayıtlar** ve her satırda **Dosyaya bağla**; "Gelirde N eşleşmemiş · tüm yıllar", "Masrafta N eşleşmemiş", "N kayıtta tarih okunamadı", "Makbuz takibi · N tahsilat". *Ne yapabilirsiniz:* rakama basıp arkasındaki kayıtları açmak (arama, sayfa başına 50 satır, listelenenin toplamı, **CSV indir**); bir kaydı dosyaya bağlamak.

**Gelir sekmesi.** *Ne için:* tahsilatı dönem ve müvekkil bazında okumak. *Ne görürsünüz:* kartlar (**Eşleşmemiş**, **Tahsilat bu yıl**, **Aylık ortalama · son 12 ay** ve en iyi ay, **Ödeyen müvekkil**); **Tahsilatlar** tablosu (kayıt, müvekkil ve dosya, tür, tutar; dosyaya bağlı değilse turuncu rozet); **Aylara göre tahsilat** çubukları (bu yıl ve geçen yıl yan yana; **Tablo olarak göster**; "Grafik yalnız lirayı gösterir"); **En çok ödeyen müvekkiller** (tutar ve payı). *Ne yapabilirsiniz:* kayda ⋯ ile **Düzenle** ya da **Sil…**; "e-SMM kesilmemiş" takibinde **Makbuz kesildi**; bir çubuğa basıp o ayın tahsilatlarını açmak.

**Masraf sekmesi.** *Ne için:* müvekkil adına tutulan avansı ve müvekkillerden alınacak masrafı görmek. *Ne görürsünüz:* **Müvekkiller adına tutulan avans**, **Müvekkillerden alınacak** ("5 müvekkil · 3'ü 90 günden eski"), **Alacağın yaşı** (0–30, 31–90, 90+ gün), **Müvekkil bakiyeleri** (bakiye "borçlu" ya da "avans", en eski hareketin yaşı, **Ekstre**), **Masraf defteri** (kayıtlar, masraf eksi, avans artı). *Ne yapabilirsiniz:* **Ekstre**'yi açıp yazdırmak; kaydı **Düzenle**; **Sil…**; silinmiş masrafta **Geri getir**; masrafta **Avukata ödendi** (seçilen günle); **CSV indir**.

**Anlaşmalar sekmesi.** *Ne için:* taksitli ya da sabit ücretli anlaşmaları izlemek. *Ne görürsünüz:* üstte gecikenler, bu ay vadesi gelenler ve açıklar; tablo: müvekkil, anlaşma, toplam, ödenen, kalan, ödeme çubuğu (gecikirse kırmızı ve **Gecikti**); her taksit altında kendi satırıyla ve **Ödendi** düğmesiyle. Anlaşma yoksa "Anlaşma yok" ve nasıl ekleneceği yazar. *Ne yapabilirsiniz:* **Taksitler** penceresinde taksit tarih ve tutarını değiştirmek, eklemek, çıkarmak (ödenmiş taksite dokunulmaz); anlaşmayı iptal etmek, iptali **Geri getir** ile geri almak.

**Müvekkile göre sekmesi.** *Ne için:* müvekkil bazlı bakiye tablosu. *Ne görürsünüz:* **Tümü / Borçlu / Alacaklı / Hareketsiz** görünümü, sıralama, dönem seçici; tablo: Müvekkil, Tahsilat, Masraf, Tahsil edilen masraf, Bakiye, Açık taksit, Son işlem, Açık dosya; "Eşleşmemiş — eşleştir" satırı; **Toplam** satırı; altta tek kapalı satır **Sorumluya göre**.

**Eşleşmemişleri bağlama.** Bir müvekkile bağlı olmayan kayıtlar, içlerinde yazılı ada göre gruplanır (tahsilat, masraf ve anlaşma ayrı kartlarda). Öneri gösterilir; **Bağla**'ya basılana kadar hiçbir şey bağlanmaz; bağlanan satır listeden hemen çıkar. 20'den çok satırlık grup parçalar hâlinde, ilerleme ve **Durdur** ile bağlanır. Yazamayan kişi yalnız listeyi görür.

**Yeni tahsilat / Masraf / Anlaşma formları** (Yeni menüsünden ya da Mali, dosya ve müvekkil sayfalarından):
- *Tahsilat:* müvekkil ve dosya (açık kayıttan gelir, yoksa seçilir), tarih, tutar (TL), ödeme şekli, makbuz numarası ya da bağlantısı (isteğe bağlı), açıklama. Anlaşmaya bağlıysa "Hangi taksiti ödüyor?" seçilir; tutar taksitten azsa **Kalan borç olarak kalsın (taksit bölünür)** ya da **Stopaj kesintisi: taksit kapansın** seçilir.
- *Masraf:* **Makbuzdan oku** (isteğe bağlı: seçilen PDF, Word ya da UDF sayfada okunup tutar ve gün doldurulur; **Makbuzu Drive klasörüne kaydet** işaretliyse masraf kaydedilirken dosya “Makbuzlar” klasörüne konur), nevi (**Masraf** ya da **Avans**), tarih, tutar, kim ödedi, makbuz / fatura (Var, Bekleniyor, Yok, Belirtilmedi), açıklama; Masraf ise **Müvekkile yansıtılacak** anahtarı.
- *Anlaşma:* tür, toplam tutar (TL), taksit sayısı (1 ile 120 arası), ilk vade. Taksitler aylık vadelerle eşit bölünür; taksit tutarlarının toplamı anlaşma tutarına eşit olmalıdır.

**Denetçi için.**
- ML1. Silinmiş, iptal edilmiş ve iade edilmiş kayıtlar listelenir ama hiçbir toplamda, kartta, grafikte ya da bakiyede sayılmaz (uyarı satırı: "Silinmiş, iptal ya da iade edilmiş kayıtlar hiçbir rakamda sayılmaz").
- ML2. Para birimleri toplanmaz; her para birimi ayrı yazılır ("45.350,00 TL · 1.000,00 USD"). Grafik yalnız lirayı gösterir ve bunu yazar.
- ML3. Müvekkil ya da dosya açık kayıttan gelmiyorsa form seçtirir ve "Önce müvekkili veya dosyayı seçin." diyerek kaydı kapalı tutar. Seçilen dosya seçilen müvekkile ait değilse reddedilir.
- ML4. Tutar sıfırdan büyük ve kuruşa tam bölünür olmalıdır; en çok iki ondalık.
- ML5. Taksit toplamı anlaşma tutarına eşit olmalı; ödenmiş taksit anlaşmadan çıkarılamaz, tarihi ve tutarı değiştirilemez; ödenmiş taksidi olan anlaşma silinemez; tahsilatı olan anlaşmanın müvekkili değiştirilemez.
- ML6. Kısmi tahsilat taksiti böler; farklı para biriminde ödenen tahsilat taksit için bölünemez.
- ML7. Silme için neden yazılır; silinen satır arşive alınır, **Geri getir** ile geri gelir.
- ML8. **Makbuz kesildi** yalnız e-SMM işaretini koyar; program makbuz kesmez.
- ML9. **Makbuzdan oku** dosyayı sayfada okur. Kaydedilen makbuz yeni bir dosya olarak dosyanın (yoksa müvekkilin) Drive klasöründeki “Makbuzlar” klasörüne gider ve masraf satırından **Makbuzu aç** ile açılır. Drive’a konamazsa masraf da kaydedilmez; işaret kaldırılırsa makbuzsuz kaydedilir; klasör yoksa makbuz yalnız okunur.
- ML10. Mali Özet'in rakamları, altındaki kartlarla aynı kayıtlardan hesaplanır; Özet'te yazan rakam rakama basılınca açılan kayıtların toplamıdır.
- ML11. Dosyadaki **borçlu ödemesi** hiçbir Mali toplamına girmez (bölüm 2.2.7).
- ML12. Canlı masraf defterine yazma, bakım sorumlusu açana kadar kapalıdır; kapalıyken masraf kaydedilmez ve "Canlı masraf defteri yazılmaz" yazılır.
- ML13. Masraf tarihi, kaydedildiği defterin yılından sonraya alınamaz ve defteri açılamayan yıl için masraf yazılmaz; bu durumda masraf hiçbir yere yazılmaz ve nedeni söylenir.

### 2.7 Hukuk

Ekranın başlığının altında "74 hesap · 3 paket" yazar. Sekmeler: **Süre hesabı, UYAP, Hesapla, İçtihat, Emsal, Resmî tablolar** (tablo sayısıyla) ve **Gündem**.

#### 2.7.1 Süre hesabı

**Ne için.** Bir sürenin son gününü kanuna göre, tebliğ günü ve türünden hesaplamak.

**Ne görürsünüz.** Solda **Bilgiler**: **Kural ara** (örnek: istinaf, itiraz, İİK), **Süre** (kurallar kanuna göre gruplu: HMK, İİK, İYUK, CMK, iş hukuku, AYM ve kira; 36 kural), **Tebliğ türü** (Seçin; Elektronik (UETS); Fiziki; Tefhim (duruşmada); Muhtara / kapıya yapıştırma), tebliğ günü (alanın adı kurala göre değişir), sürenin yazıldığı belgeden girilen süre ve birimi (yalnız "Kesin süre" gibi kuralda; gün, hafta, ay, yıl, iş günü), **Adli tatilde görülen iş** ve **Tutuklu** anahtarları. Sağda **Sonuç**: **Kanuni son gün** ya da **Ofis içi güvenli gün** (büyük tarih), "Kanuni son gün aynı" ya da "Kanuni son gün …"; adım adım hesap; kuralın uyarısı; "Dayanak: …". Kural henüz onaylanmamışsa tarihin üstünde turuncu bir satır: "Onay bekliyor: bu kural henüz bir avukat tarafından onaylanmadı."

**Ne yapabilirsiniz.**
- Kuralı, tebliğ türünü ve günü girmek. Tebliğ türü siz seçene kadar **seçilmez ve gün hesaplanmaz** ("Tebliğ türünü seçin."). Süre tebliğle başlamıyorsa tebliğ türü sorulmaz.
- **Paragraf olarak kopyala:** sonucu, adımlarını ve dayanağını metin olarak kopyalar.
- **Dosyaya kaydet:** dosyayı seçtirir; süreyi o dosyaya yazar; istenirse takvime de yazılır. Girilen son gün hesaplananla uyuşmuyorsa "Tarihi elle gir" ve neden gerekir.
- ⋯ menüsü: **İki senaryoyu karşılaştır** (A ve B senaryosu yan yana).

**Denetçi için.**
- S1. Sonuçta kanuni son gün ile ofis içi güvenli gün ayrı yazılır; güvenli gün kanuni son günden sonra olamaz ("Güvenli son gün kanuni son günden sonra olamaz").
- S2. Kanuni son gün resmî tatile ya da hafta sonuna düşerse sonraki iş gününe kayar; güvenli gün ise önceki iş gününe çekilir. Arife yarım gündür ve uyarılır ("Son gün … arife: yarım gün (13.00)").
- S3. Süre adli tatilde bitiyorsa uzar ve "Süre adli tatilde bitiyor: … gününe uzadı" uyarısı çıkar. **Adli tatilde görülen iş** işaretliyse (ya da CMK sürelerinde **Tutuklu** işaretliyse) süre uzamaz ve program bunu söyler.
- S4. UETS'de tebliğ, adrese ulaşma gününden değil, 5. günün sonunda sayılır ve uyarı bunu söyler.
- S5. Kanuni son gün, tatil ya da hafta sonu yüzünden kayıp 20 Temmuz'a denk geliyorsa program "Tartışmalı · 20.07.… göre hareket edin" uyarısı verir ve "tartışmalı okuma" tarihini ayrıca gösterir.
- S6. Karşı tarafın süresinde "Bu süre karşı tarafın süresidir; işlem için en erken gün …" yazar.
- S7. Tatil tablosunun bittiği tarihten sonrası için "son günü resmî takvimle doğrulayın" uyarısı çıkar.
- S8. Belgede yazan süre kuraldakinden farklıysa kanuni süre esas alınır ve uyarı bunu söyler.
- S9. Kuralların avukat onayı Ayarlar › Ofis › **Ofis onayları**'nda beş aile hâlinde verilir (HMK, İİK, İdari yargı, CMK, İş hukuku-AYM-kira); onaysız kural her sonuçta uyarıyla görünür.
- S10. Hesap, **Dosyaya kaydet**'e basılana kadar hiçbir kayıt yazmaz; tebliğ günü ve türü eksikse sonuç üretmez.

**Tebligat girişi** (Yeni › Tebligat): dosya, tebliğ günü, nasıl geldi, konu (zorunlu) ve **Evraktan kontrol ettim** kutusu. Bu kutu işaretlenmeden tebligat kaydedilmez ("'Evraktan kontrol ettim' işaretlenmeden tebligat kaydedilmez."). Tebliğden süre başlıyorsa kural seçilip **Son günü hesapla** denir ve süre birlikte kaydedilir; süre başlamayan tebligatta "Tebligat kaydedildi ama süre başlatılmadı" notu düşer.

#### 2.7.2 UYAP

**Ne için.** UYAP'tan indirilen evrakı okutup dosyaya işlemek; her adım sizin onayınızla.

**Ne görürsünüz.** "UYAP'tan indirdiğiniz evrakı buraya bırakın" alanı ve **Dosya seç** düğmesi (UDF ya da PDF, birden çok dosya). Her evrak için bir satır; açılan pencerede **Evrak** bilgileri (tür, evrak tarihi, sonraki duruşma gün ve saati; program emin değilse "Emin değiliz; evraktan kontrol edin.", bulamadıysa "Evrakta bulunamadı; evraktan bakarak yazın."), eşleşen dosya(lar) ya da **Başka bir dosya** seçimi ve **Yeni dosya aç**; dosya seçilince öneriler: **Dosyanın Drive klasörüne kaydet**, **Süre**, **Duruşmayı listeye ve takvime ekle** (ya da **Duruşma gününü düzelt**), **Görev aç**, **Dosya geçmişine not**; süre için tebliğ günü ve türü, **Adli tatilde görülen iş**, **Evraktan kontrol ettim**.

**Ne yapabilirsiniz.** Okunan bilgiyi düzeltmek; hangi önerilerin yazılacağını anahtarlarla seçmek; **Onayla ve kaydet**. Düğme, hiçbir şey seçilmediyse ("Kaydedilecek bir şey seçilmedi."), tebliğ tarihi yoksa ya da süre için "Evraktan kontrol ettim" işaretli değilse kapalıdır.

**Denetçi için.**
- U1. Siz **Onayla ve kaydet**'e basmadan hiçbir şey yazılmaz; her öneri ayrı anahtarla açılıp kapatılır.
- U2. 25 MB'tan büyük dosya belleğe hiç okunmaz; "okunamadı" diye listelenir. Metni çıkarılamayan tarama (resim) okunmaz; "Bu belgeden metin çıkarılamadı" der ve bilgiyi elle yazmanızı ister. OCR yoktur.
- U3. Evrak, yalnız **Dosyanın Drive klasörüne kaydet** açıksa ve klasör varsa Drive'a yazılır; hiçbir Drive dosyası silinmez.
- U4. Okunan her alanın güveni işaretlenir: emin olunmayan alan uyarılıdır.
- U5. Onaylanmış evrak "Bu evrak onaylandı." diye gösterilir.

#### 2.7.3 Hesapla ve hesap sayfası

**Ne için.** 74 hesabı ve 3 paketi, aynı sayfada, aynı biçimde çalıştırmak.

**Ne görürsünüz (liste).** Üstte arama kutusu ("kira", "pay devri"…), **Alan** süzgeci (**Hepsi, Paketler, Usul ve genel, İcra ve iflas, İş hukuku, Ceza, Aile ve miras, Kira ve taşınmaz, Tazminat, Ticaret, Vergi ve idare**), sonuç sayısı ("77 sonuç"), **Güncellemeleri kontrol et**, ve "N hesap ofis onayı bekliyor" satırı. En üstte **Paketler** (İşçilik alacakları, İcra takibi, Kira), altında alanlara göre gruplu hesaplar; her satırda ad, bir cümlelik açıklama ve alan. Ofis onayı bekleyen hesabın yanında **Ofis onayı bekliyor** işareti durur.

**Ne görürsünüz (hesap sayfası).** **← Hesaplamalar**, alanın adı, hesabın adı, onay işareti, ⋯ menüsü. Bir resmî tablo eksikse en üstte ad vererek söyleyen bir satır ("Bu hesap bir resmî tabloyu bekliyor: …") ve **Resmî tablolar'ı aç**. Solda **Bilgiler** (alanlar, **Belgeden girdi öner**) ve **Tablodan okunan** bölümü (alan, okunan tablo, dönem ve kaynak, **Değiştir**); sağda sonuç cetveli: büyük sonuç, kalemler, adımlar (her adımda formül ve dayanak, tutar), uyarılar, "Tarife günü" satırı. Girdiler tamamlanmamışsa "Girdileri tamamlayın". Cetvelin altında dört eylem: **Paragraf olarak kopyala, Yazdır, Hesap raporu oluştur, Dosyaya kaydet**. Telefonda sonuç, kaydırırken üstte küçük bir şerit olarak kalır.

**Ne yapabilirsiniz.**
- **Bir dosyadan açmak:** dosyanın İşlemler › **Hesapla** menüsünden (dosyaya uyan en çok 8 hesap). Dosyada **kesin** yazılı bilgi (örnek: icra takip tarihi ve alacağı, dava değeri) alanda hazır gelir ve nereden alındığı yazar; gerisi "Dosyadan N bilgi daha · Göster" tek satırındadır ve satırları kaynaklarıyla gösterir; siz **Alana yaz**, **Bu tarihi kullan** ya da **Kayıtları forma ekle**'ye basmadıkça hiçbir şey alana yazılmaz. Başlıktaki **‹ D-0007** dosyaya geri götürür; **Dosyayı değiştir** başka dosya seçtirir.
- **Belgeden girdi öner:** belge adını ve bir pasajı yapıştırırsınız; program etiket ve yanındaki değeri eşleştirir ve her aday için **Bu değeri kullan** önerir (belge adı yazılmadıkça düğme kapalıdır). İşlem bu bilgisayarda yapılır. Aynı girdi için farklı değer çıkarsa "Çelişen değer" yazar.
- **Bu hesapta farklı değer kullan / Değiştir:** tablodan gelen alan (oran, tavan, tarife) için yalnız bu hesaba özel bir rakam girmek. Tabloyu değiştirmez; sonuçta, çıktıda ve kayıtta "Resmî tablo yerine bu hesaba özel değer kullanıldı: …" yazar.
- **Tabloyu düzelt** (yalnız yönetici): hesabın okuduğu tabloyu yan düzenleyicide açar (bölüm 2.7.6).
- **Asistanla doğrula** (bir şey yazıldıktan sonra, bilgilerin altında; model kurulu ise): girilen değerler ve cetvel Asistan'a gider, yanıt **Asistanın incelemesi** kartında durur (**Kopyala**, **Kapat**). Resmî tablo eksikse yerine **Asistanla tahmin et** vardır; yanıt **Asistanın tahmini** başlığıyla ve “Resmî sonuç değildir” uyarısıyla gelir. Programın rakamları değişmez; yanıt nota, rapora ve yazdırmaya girmez; değerler değişince kart bunu söyler.
- **Paragraf olarak kopyala:** sonucu metin olarak kopyalar. **Yazdır:** cetveli yazdırır.
- **Hesap raporu oluştur:** hesabı hangi dosyaya yazacağınızı sorar ve o dosyada ayrı, incelenebilir bir belge taslağı açar. Var olan imzalı ya da şablona bağlı bir belgeyi hiçbir zaman değiştirmez.
- **Dosyaya kaydet:** dosya seçtirir ve hesabı dosyanın notlarına ayrı türde bir kayıt olarak yazar. Dosyanın tablosu sonradan değişirse notta "Yeni oranla karşılaştır" satırı çıkar; kayıt değişmez, yalnız bugünkü tablolarla yeniden hesap gösterilir.
- ⋯ menüsü: **İki senaryoyu karşılaştır**: A ve B senaryosu yan yana; **Tek hesaba dön**.
- **Güncellemeleri kontrol et:** resmî kaynaklara bakar, değişiklikleri kaydetmeden önce gösterir (bölüm 2.7.6'daki öneri kuralları).

**Üç paket.** **İşçilik alacakları paketi** (giydirilmiş ücretten kıdem, ihbar, yıllık izin, fazla mesai, hafta tatili, genel tatil ve toplamları üzerinden harç, gider avansı, vekâlet ücreti), **İcra takibi paketi** (icra dosya hesabı, tahsil harcı, icra vekâlet ücreti, isteğe bağlı mahkeme harcı) ve **Kira paketi** (kira artışı, kira farkı ve faizi). Paket, ayrı hesapların aynı sonucunu tek cetvelde toplar; her satırı bildiğiniz tekil hesabın aynısıdır. Bir bölüm hesaplanamıyorsa yalnız o bölüm nedenini yazar; hiçbiri hesaplanamıyorsa sıfır değil neden gösterilir. Her paketin kendi Ofis onayı vardır ve parçalarının hepsi onaylanana kadar "Ofis onayı bekliyor" der. İcra dosya hesabında vekâlet ücreti alanı boşsa sonuç, rakam değil yalnız bir **öneri** sunar ("Tarifeye göre hesapla"); kabul ederseniz tarife gününe göre hesaplanır; elle yazdığınız rakam her zaman önceliklidir.

**Denetçi için.**
- HE1. 74 hesabın tamamı, ve üç paket, aynı sayfada açılır ve aynı dört eylemi taşır. Hiçbir hesap iki ayrı ekranda yaşamaz.
- HE2. Bir hesabın okuduğu resmî tablo eksikse program sıfır göstermez; eksik tabloyu adıyla söyler. Çevrimdışı iken (büro bağlı değilken) her tablo "eksik" sayılır; hiçbir rakam uydurulmaz.
- HE3. Her adımda formül ve dayanak yazılıdır; her sonuçta okunan tablonun adı ve dönemi yazılıdır; adım tutarları yalnız adımın kendi tutarıdır, ayrı bir toplam uydurulmaz.
- HE4. Tablodan okunan tarifelerin hangi güne göre okunduğu sonuçta "Tarife günü" satırıyla yazılır (bölüm 3). Günü formdaki ilgili tarih alanından ya da hesap gününden alır. Avukat onayı bekleyen kuralda satır "avukat onayı bekliyor" der.
- HE5. Bu hesapta kullanılan geçici değer tabloyu değiştirmez ve sonuçta, çıktıda ve kayıtta her zaman belirtilir.
- HE6. Dosyadan gelen bilgi yalnız dosyada kesin yazılı olanlardır. Hesap günü, faizin başladığı gün, ödeme günü gibi sizin kararınıza bağlı tarihler hiç önerilmez. Dosyanın "vekâlet ücreti" kutusu ve Mali'deki tahsilat (büronun kendi geliri) hiçbir hesaba borçlunun ödemesi olarak önerilmez; borçlu ödemeleri yalnız öneri olarak sunulur.
- HE7. Dosyaya kaydedilen hesap, dosyanın notlarında ayrı türde satırdır; Asistana, emsal metnine ve dosya özeti çıktısına not olarak girmez.
- HE8. "Ofis onayı bekliyor" yazan hesabın sonucunu büro henüz doğrulamamıştır. Bu sürümde sonucu ya da soruları değişen hesaplar (icra dosya hesabı, icra ve genel vekâlet ücretleri, mahsup, erteleme, sermaye artırımı giderleri, yasal miras payları, saklı pay, kıdem, ihbar, işe iade ve kötü niyet tazminatı) daha önce onaylanmış olsalar bile yeniden onay bekler.
- HE9. **Hesap raporu** yeni, ayrı bir taslak açar; var olan imzalı belgeyi ya da şablona bağlı belgeyi yeniden yazmaz.
- HE10. Belge ve dosya bilgisinden alan doldurmak her zaman sizin bir düğmeye basmanızı bekler.

#### 2.7.4 İçtihat

**Ne için.** Büronun karar arşivinde ve yüklü kaynaklarda emsal karar aramak.

**Ne görürsünüz.** Üstte makinenin durumu (**Kapalı, Açılıyor…, Hazır, Kapanıyor…**) ve tek düğme (**Aç** ya da **Kapat**); **Kaynaklar** ve **Karar ekle**. Kaynak yoksa "Henüz aranabilir kaynak yok. Yönetici bir kaynak hazırladığında arama burada açılır." Arama kutusu, mahkeme, yıl ve kaynak süzgeçleri, en çok on beş kararlık puanlı sonuç listesi ve sıra seçimi (**En ilgili**, **En yeni**); her kararda **Kararı aç** (tam metin) ve **Künyeyi kopyala**. Altta "Veri seti kamuya açık kararlardan derlenmiştir; eksik ya da hatalı kayıt olabilir. Bir kararı kullanmadan önce kaynağından doğrulayın."

**Ne yapabilirsiniz.**
- **Aç:** makineyi açar; hazır olması birkaç dakika sürer. Her üye açabilir. Uyuyan makine uyanırken ekran yaklaşık bir dakika bekler, on saniyede bir yeniden sorar, en çok üç dakika.
- **Kapat:** yalnız yönetici; basınca onay sorulur.
- **Ara:** konu kelimeleri yazılır; aynen geçmesini istediğiniz ifade tırnak içine alınır.
- **Kaynaklar:** hangi karar kümelerinin yüklü olduğunu, kaç karar içerdiğini, en yeni kararı ve son denetim tarihini gösterir. Yönetici ayrıca Ayarlar › Asistan ve İçtihat › Gelişmiş'ten kaynak indirir, kaldırır ve **Kaynakları şimdi güncelle** der.
- **Karar ekle** (her üye): iki adımlı pencere. Önce elinizdekini verirsiniz (metni yapıştırmak, bilgisayardan ya da Drive'dan PDF/UDF seçmek, ya da yalnız künye; PDF, tarama ve bazı Word dosyaları Drive'da okunur ve dönüştürülmüş kopyası ofisin Drive'ında kalır), sonra programın künyeyi okuduğu ekranda düzeltirsiniz. Aynı karar varsa uyarır ("Bu karar ofis kararlarında zaten var."). Esas ve karar numarası 2023/1234 biçiminde olmalıdır; mahkeme ile esas ya da karar numarası zorunludur. Bilgisayardan gelen dosya en çok yaklaşık 22 MB olabilir.
- Belge yazarken sağ paneldeki İçtihat sekmesinde **Emsal bul** hukuki soruları çıkarır ve kararları puanlar; **Dilekçeye ekle** pasajı aynen ekler.
- **Kararı düzeltmek ya da aramadan çıkarmak** (yalnız yönetici): Ayarlar › Asistan ve İçtihat › Gelişmiş › İçtihat kararları. Düzeltme, düzeltilmiş kararı ekler ve eskisini arşive gönderir; çıkarılan karar aramada görünmez ama silinmez.

**Denetçi için.**
- IC1. Makine kendiliğinden açılmaz ve kapanmaz. Açma her üyeye, kapama yalnız yöneticiye aittir; sunucu kapatma isteğini yönetici olmayandan reddeder.
- IC2. Makine kapalıyken arama çalışmaz; ekran durumu dürüstçe söyler ("Arama hazırlanıyor — yaklaşık 1 dakika" gibi).
- IC3. İçtihat servisine yalnız arama sözcükleri ve süzgeçler gider; eklenen karar bunun dışında, yalnız bir kişi **Karar ekle** dediğinde gider.
- IC4. Kimse kararı silmez: düzeltme eski kaydı arşive taşır, "aramadan çıkar" kaydı saklar.
- IC5. Makine 2 saatten uzun açıksa Bugün'de uyarı satırı çıkar.
- IC6. Karar listesi en çok 15 sonuç gösterir. Makineden en çok 30 aday istenir; **En ilgili** sırası uygunluk puanına mahkemenin düzeyini (Anayasa Mahkemesi ve İBK, genel kurullar, Yargıtay ve Danıştay daireleri, bölge mahkemeleri, diğerleri) ve kararın yeniliğini ekler; **En yeni** aynı on beşi tarihe göre dizer. Gösterilen puan değişmez. Makinedeki uygunluk puanında, kelimenin kaba kökünün bulduğu başka bir kelime (“davalı” için “dava”, “davacı”) sorulan kelimenin kendisi kadar saymaz (2.30; makinedeki program güncellenince geçerli olur). On ikiden büyük numaralı Yargıtay hukuk ve ceza daireleri **Kapatılmış daire** diye işaretlenir (Yargıtay Kanunu m.5).

#### 2.7.5 Emsal

**Ne için.** Dosyalara kaydedilen emsal kararları toplu görmek.

**Ne görürsünüz.** **Emsal ekle**; **Ara**; **Lehe / aleyhe** (Tümü, Lehe, Aleyhe); liste. Boşsa "Henüz emsal eklenmedi."

**Ne yapabilirsiniz.** **Emsal ekle:** İçtihat'ta arar, bir karar seçer, dosyayı seçersiniz; karar o dosyanın Emsal listesine kaydedilir. Belge penceresinde bir karar eklenince de aynı liste güncellenir.

**Denetçi için.**
- E1. Dosyada zaten olan karar ikinci kez eklenmez; program bunu söyler.
- E2. Emsal kaydı, künyeyi ve notu dosyanın emsal listesine yazar.

#### 2.7.6 Resmî tablolar

**Ne için.** Hesapların okuduğu resmî tutar, oran ve tarifelerin tek kaynağı.

**Ne görürsünüz.** Başlıkta "N tablo girilmedi" rozeti. Öneri varsa bir kart: "N öneri bekliyor", "M tabloda: …" ve **İncele**. Tablolar gruplar hâlinde: **Faiz ve endeksler, Ücret tarifeleri, Vergi, harç ve SGK, Çalışma, Diğer, Tatiller**; her tabloda **Yürürlükteki değer** (örnek: "Yürürlük 01.07.2026 · %37") ve **Durum** (**Güncel, Girilmedi, Öneri bekliyor, Kontrol edilmeli**). Toplam 37 tablo vardır (bölüm 3'te adlarıyla). Yönetici ayrıca "Güncel oranlar" bölümünü görür: bağlantı, son denetim, okunamayan kaynaklar, metni değişen yayınlar.

**Ne yapabilirsiniz.**
- **Öneriyi incelemek.** Üst şeritteki "N resmî oran önerisi · İncele" (yalnız yönetici) ya da kart aynı pencereyi açar. Her öneri tek cümledir ("Yasal faiz: 01.07.2026'den itibaren %10,75 (şimdi %9)"); altında kaynağı ve kaç hesabı etkilediği yazar. Her satırda iki düğme: **Kaydet** (rakamı tabloya yazar) ve **Yanlış** (öneriyi bütün büro için kapatır; "Yanlış olarak işaretlendi · Geri al"). Rakam yanlışsa cümledeki rakama dokunup doğrusunu yazar, **Kaydet** dersiniz (binde için ‰ yazılabilir). **Hepsini kaydet (N)** yazılacakları listeler ve bir kez sorar. Eski dönemlere ait öneriler pencerenin altında kapalı **Geçmiş dönemler (M)** satırındadır ve sayıya girmez.
- **Tabloyu açmak** (yalnız yönetici): geçerli satırlar görünür; yeni dönem ya da yıl için satır eskisinin yanına eklenir, hiçbir zaman üstüne yazılmaz; ‰ ↔ % anahtarı kesin önizleme gösterir; bir tarifenin satırları **Toplu yapıştır** ile tek seferde girilir (önce eskisiyle yenisi karşılaştırılır, sonra tek kayıtla yazılır). Aynı tablo ve dönem için elle yazılan değer ilgili öneriyi listeden kaldırır.
- **Güncellemeleri kontrol et** (Hesapla sayfasından): TCMB gibi açık sayfalardan ticari avans faizi ile yıllık TÜFE ve Yİ-ÜFE'yi okur (anahtar eklenirse endeksler de); diğer tablolar kaynağıyla listelenir. Her değişiklik önce gösterilir.
- **Yayın incelemesi** (yönetici): Resmî Gazete'de bir tarife ya da kanun metni değiştiğinde "inceleyen kişi ve not"la işaretlenir; **Metinden tablo adaylarını çıkar** yayının kendi metninden rakam adaylarını yanında okunduğu sözle gösterir; satırı yalnız **Kaydet** yazar.

**Denetçi için.**
- R1. Hiçbir tablo kendiliğinden değişmez: kaynaktan gelen rakam öneridir ve bir kişi **Kaydet** diyene kadar hesaplara girmez. Öneriyi görüp karar verebilen kişi yalnız yöneticidir; üye hiçbir öneri satırı görmez, yalnız tablo adlarını sayan bir not görür.
- R2. Kaydedilen, düzeltilip kaydedilen, elle yazılan ya da **Yanlış** denen öneri dört yerden birden kalkar (şerit, kart, tablo satırı, pencere) ve ertesi günkü denetimde, kaynak başka bir rakam yayımlamadıkça geri gelmez. "N tablo girilmedi" rozeti, "Girilmedi" yazan satırların sayısıdır.
- R3. Rakam karşılaştırması yazılışa bakmaz (%39,75 ile 39,75 aynı rakamdır).
- R4. **Yanlış** bütün büro için geçerlidir ve kimin, ne zaman, neden işaretlediği büronun inceleme kaydında durur; yönetici geri alabilir.
- R5. Yürürlük satırları geçmişi korur: yeni dönem eskinin yanına eklenir. Bir günde iki satır birden geçerliyse program hiçbirini döndürmez; son dönemden sonraki gün için son satır "girilmedi" sayılır.
- R6. Günlük denetim yalnız önceden bilinen resmî kurum adreslerini okur ve hiçbir büro verisi göndermez.
- R7. Resmî Gazete'den yalnız AAÜT, harç, damga ve veraset rakamları duyurulur, rakam çıkarılmaz; bunlar elle girilir.
- R8. Tablo düzenleme ve öneri kararı yalnız yöneticidir; üyede bu düğmeler yoktur.

#### 2.7.7 Gündem

**Ne için.** Resmî Gazete'de büroyu ilgilendiren yayınları okumak.

**Ne görürsünüz.** **Yenile**; bugün ve son iki haftanın günleri (en yeni gün başta, her günün tarihi yazılı); her günde büroyu ilgilendiren başlıklar. Bir mahkemenin aynı güne ait kararları tek satırdadır ("Anayasa Mahkemesi · 2 karar") ve basınca açılır. Bir başlığın yanında yalnız gerçek bir eşleşme bulunduysa **İlgili olabilir** ya da **Kanun** işareti ve (en çok üç) "İlgili olabilecek dosyalar" satırı durur.

**Ne yapabilirsiniz.** Yayını Resmî Gazete'de açmak; **Yenile**.

**Denetçi için.**
- GN1. Yalnız bugünü ve son iki haftayı gösterir; eskisi kendiliğinden kalkar. Ham yayın dizini gösterilmez.
- GN2. **İlgili olabilir** ya da **Kanun** işareti yalnız gerçek bir eşleşmede konur; yalnız bir alanla ilgisi olan başlık öne alınır ama işaret taşımaz; genel sözcük eşleşmesi işaret doğurmaz.
- GN3. Resmî Gazete okunamazsa "Resmî Gazete okunamadı." yazar; yayımlanmadığı günde "Bu tarihte Resmî Gazete yayımlanmadı." yazar.

### 2.8 Asistan

#### 2.8.1 Asistan sayfası ve kutu

**Ne için.** Soru sormak, belge okutmak, taslak yazdırmak.

**Ne görürsünüz.** Saate göre selam ve adınız (örnek: "Günaydın, Ayşe"), kutu, altında tek satır gizlilik notu ("Gelir tutarı, T.C., telefon ve IBAN modele gitmez." ve **Ayrıntı**; ayrıntıda taraf adlarının gittiği de yazar), boş konuşmada birkaç başlangıç (**Belge yaz, Belge özetle, Tarih ve süreleri çıkar, Müvekkile yazı**; yazmaya başlayınca kalkar) ve **Son konuşmalar** (son on konuşma; ondan fazlaysa **Tümü**; başlığın sağında **Tümünü sil**; her konuşmada ⋯ menüsü). Ortak bilgisayarda yalnız selam ve kutu görünür. Konuşma başlayınca kutu altta durur. Aynı kutu üç yerde vardır: Asistan sayfası, dosyanın sağ paneli ve belge penceresinin Asistan sekmesi.

**Kutu.**
1. Yazın ve **Gönder** (Enter gönderir; Shift+Enter yeni satır). Komut şart değildir: cümleyi program kendisi okur (her modelde aynı). Belge isteğinde **Şablonsuz** / **Şablonla** sorar; müvekkil yazısı, rapor, özet, süre, eksik, karşılaştırma, belgelerde arama, gözden geçirme ve emsal isteğinde o görevi çalıştırır. Klasörden sizin seçmediğiniz belge okunacaksa önce gösterir, ikinci **Gönder** yollar; klasörde sekizden çok belge varsa en yeni iki tebligat ya da mazbata dışarıda bırakılmaz ve kalan okunabilir belge sayısı panelde gösterilir (“Klasörde N belge daha var. Gerekirse ＋ ile ekleyin.”). Görevi × ile kaldırırsanız aynı cümle düz soru olarak gider. Anlaşılmayan cümle de düz sorudur.
2. **＋** okunacakları ekler: **Dosyadan seç** (dosyada: **Dosya klasöründen seç**), **Bilgisayardan ekle** (belgeyi kutuya sürükleyebilir ya da yapıştırabilirsiniz; yalnız yazısı okunur, dosya yüklenmez) ve **İçtihat ekle**; altında **Ofis şablonları** (seçilen şablonla belge yazımı) ve **Görevler** (bütün görevlerin listesi). Eklenenler kutunun üstünde etiket olarak durur; **×** kaldırır. Bir istekte en çok 15 belge okunur.
3. **/** görev listesini doğrudan açar (ya da `/` yazıp birkaç harf; Türkçe harf şart değil). Görev seçilince üstte bir etiket çıkar; etiketin ×'i kaldırır.
4. Görevin eksiği varsa (örnek: iki belge gerekir) gönder düğmesinin yanında ne eksik olduğu yazar ve çoğu zaman bir **Seç** düğmesi çıkar. Eksik giderilene kadar **Gönder** kapalıdır.
5. **Web’de ara** düğmesi kapalı başlar ve yalnız o konuşmada hatırlanır; web’de yalnız açıkken aranır. Dosya konuşmasında, görev seçiliyken ya da belge veya karar ekliyken görünmez. Tavily anahtarı varsa arama yalnız onunla yapılır (yalnız sorunun metni gider); yoksa kendi araması olan bir sağlayıcının anahtarıyla aranır. Arama yapılamazsa yanıt aramasız gelir ve altında bu yazar.

**Görevler.**

| Komut | Ne yapar |
|---|---|
| /özetle | Okunacak belgeleri özetler |
| /karşılaştır | İki belgeyi madde madde karşılaştırır |
| /süreler | Belgelerdeki tarihleri ve süreleri sıralar |
| /eksik | Eksik görünen belge ve bilgileri bulur |
| /ara | Belgelerde bir konuyu arar |
| /gözden | Açık taslağı gözden geçirir |
| /emsal | Emsal karar araştırır (yalnız dosyada, İçtihat açıksa) |
| /dilekçe | Dilekçe ya da belge yazar; önce Şablonsuz / Şablonla sorar |
| /müvekkil | Müvekkile gidecek yazıyı hazırlar |
| /rapor | Durum, inceleme ya da kronoloji raporu |
| /model | Hangi modelin yanıtlayacağını seçer (ücretli rol "ücretli" yazar) |
| /maskele | Dosya içindeki sohbette taraf adlarını maskelemeyi açar ya da kapatır; dosya dışındaki sohbette işaret açmaz ve uyarı gösterir |
| /yeni | Konuşmayı kapatıp boş bir sohbet başlatır |

**Cümleyle isteme.** Kutuya yazdığınız cümleyi programın kendisi okur (hiçbir yere bir şey gönderilmez). Soru sorarsanız (“dilekçe yazalım mı?”, “süre kaç gün?”) yanıtlanır. Belge isterseniz (“cevap dilekçesi yaz”) yazma görevi başlar. Açık belge varken değişiklik isterseniz (“kısalt”, “faiz talebi ekle”, “3. paragrafı yumuşat”) o belge düzenlenir; seçim ya da yer adı yoksa belgenin tamamı istenir, yanıtta yalnız değişen paragraflar görünür ve **Taslağa uygula**’ya basana kadar belge değişmez. Başka bir belge için “yeni bir …”, “ayrı bir …” ya da “bir tane de … hazırla” yazın. Kayıt isterseniz (“yarına görev ekle: müvekkili ara”, “15 Aralık duruşma ekle”, “2500 TL harç masrafı ekle”, “5000 TL tahsilat ekle”, “bilirkişi itiraz süresini takvime ekle”, “dosyaya not ekle: …”, “yeni müvekkil oluştur: …”) ilgili form yazdıklarınızla dolu açılır; masraf ve tahsilatta yılsız gün-ay bugüne en yakın yıla alınır ve “dün” anlaşılır; kaydetmeden hiçbir şey yazılmaz. Yanlış anlaşıldıysa “hayır, sadece soruyorum”, “onu demek istemedim” ya da “yanlış anladın, sadece soruyorum” yazın ya da görevi kaldırıp yeniden gönderin.

**Yanıtın altındaki yer.** Düz bir soru emsal karar, bir tutar ya da bir son gün istiyorsa yanıt yine gelir ve altında tek satırla programın yeri durur. Emsal: “Bu yanıtta İçtihat araması yapılmadı.” ve **İçtihat’ta ara** (Asistan sayfasında Hukuk › İçtihat konuyla açılır ve arar; dosyada ve açık belgede Asistan’ın emsal araması konuyla açılır; İçtihat bağlı değilse satır çıkmaz; arama makineyi açmaz; konu adrese yazılmaz). Tutar: “Bu yanıt programın hesabı değil.” ve o hesap (örnek: **Kıdem tazminatı hesabını aç**). Son gün: **Süre hesabını aç**. Dosyada hesap ve süre o dosyayla açılır. “Nasıl hesaplanır” gibi sorularda, hesabı anlaşılmayan tutar sorusunda ve 240 karakterden uzun anlatımda satır çıkmaz. Cümleyi program kendisi okur; bunun için bir şey gönderilmez.

Konuşma boşken birkaç başlangıç görürsünüz (Asistan sayfasında dört görev; dosyada: yaklaşan duruşma ya da dosya özeti, açık süre dilekçesi, tarih ve süreler). Birine basınca görev, dosyada cümlesiyle birlikte kutuya gelir; **Gönder**’e siz basarsınız. **Belge yaz** önce Şablonsuz / Şablonla sorar.

**Yanıt.** Yanıtın altında kaç belgenin okunduğu, hangi rolün (**Büro modeli** ya da büronun verdiği ad) yanıtladığı ve kaç saniye sürdüğü yazar. Rolün ilk modeli yanıt veremediyse büronun listesindeki sıradaki model yanıtlar ve satırda **yedek model** yazar. Belgenin yalnız bir bölümü okunduysa ya da sığmadıysa bu açıkça yazar. **Kopyala** her yanıttadır; taslak gibi yanıtlarda **Belge olarak aç** (o yanıttan belge açılmışsa **Belgeyi aç**: aynı belge, içine yazdıklarınızla açılır; ikinci kopya yapılmaz). Bir belge zaten açıksa belge açan hiçbir düğme çıkmaz: yanıt **İmlece ekle** (seçili metin varsa **Taslağa uygula**) ile belgeye yazılır ya da baştan yazılmış bir belgeyse **Belgeyi bununla değiştir** ile metnin yerine geçer; **Geri al** eskisini getirir, eski metin Sürümler’de de durur. Gönderildi olarak işaretlenmiş belgeye yazılmaz. Dosyada **Nota kaydet**; tarih çıkaran görevde her tarihin yanında **Süre olarak ekle** (yalnız açıkça tebliğ günü olarak yazılmış tek bir tarih varsa **Tebliğ günü** alanını doldurur, yoksa boş bırakır ve belgeden girilmesini ister; siz kaydedene kadar hiçbir şey yazılmaz). Yanıttaki **[B1]**, **[K1]** gibi işaretler, o cümlenin hangi belgeden ya da eklediğiniz karardan geldiğini gösterir; basınca belgenin adı ve alıntılanan satırlar açılır. **Durdur**, yanıtı yarıda keser; o ana kadar yazılan "Yanıt yarım" notuyla kalır. Hata olursa konuşmada yanıt gibi görünmez; kutuda sorunuz kalır ve hata kartında nedeni ve bir düğme yazar.

**Model seçimi.** Hız ya da ayrıntı seçimi yoktur: her soru derinlemesine düşünülerek yanıtlanır (bu yanıtı biraz yavaşlatır; ücretli bir anahtarda soru başına ücreti artırır). Avukat Asistan'da büronun modelini tek ad olarak, büro başka roller de kurduysa onların adlarını görür; kendi anahtarını da seçebilir. Kendi seçiminiz yalnız bu bilgisayarda durur (Ayarlar › Asistan ve İçtihat › Benim modelim); `/model` ile yaptığınız seçim sayfa yenilenene kadar geçerlidir.

**Ne yapabilirsiniz.** Yukarıdakiler. Asistan dosya, Drive ya da kayıtlara kendi başına yazmaz: yazan her şey (not, süre, belge) sizin ayrı düğmenize basmanızı bekler.

**Denetçi için.**
- A1. Asistan hiçbir kaydı, belgeyi ya da takvimi kendiliğinden değiştirmez; yazılan her şey **Belge olarak aç**, **Nota kaydet**, **Süre olarak ekle**, **İmlece ekle**, **Taslağa uygula**, **Belgeyi bununla değiştir** düğmelerinden biriyle ve bir kişinin basışıyla olur.
- A2. Asistana giden her istek gizlilik süzgecinden geçer (bölüm 1, madde 18–22). Süzgeçten geçmeyen istek "İstek gizlilik süzgecinden geçmedi" diye reddedilir.
- A3. Seçilmeyen belge okunmaz ("Seçilmemiş belge okunamaz"). Taranmış belge okunamaz ve gönderilmez.
- A4. Bir istekte 15'ten çok belge seçilemez ("Bir istekte en çok 15 belge seçilebilir.").
- A5. Model sürenin içinde yanıt vermezse (düşündüğünü gösterdiği sürece on dakikaya kadar beklenir) "Model zamanında yanıt vermedi." yazar; boş yanıt "Model boş yanıt verdi." diye bildirilir; yarım yanıt uygulanmaz ("Yanıt tamamlanmadı. Metin uygulanmadı.").
- A6. Model listesi dışına hiçbir zaman geçilmez; yedek model yalnız yanıt başlamadan önce devreye girer ve yanıtta "yedek model" yazılır.
- A7. Müvekkile gidecek metinde uygulama dili bulunursa uyarı çıkar ("Müvekkile gidecek metinde uygulama dili var").
- A8. Konuşma yalnız bu bilgisayarda, şifreli saklanır; ortak bilgisayarda hiç saklanmaz; **/yeni** boş bir konuşma başlatır ve eski konuşmayı saklar (silmek için **Son konuşmalar** → ⋯ → **Sil** ya da **Tümünü sil**).
- A9. Kaynak işaretine basınca görünen alıntı metni yalnız sayfa açıkken tutulur ve bilgisayara yazılmaz.
- A10. Model istekleri kişi başına sınırlıdır.
- A11. **/emsal** yalnız dosyada ve İçtihat açıkken çalışır.
- A12. Dosya içinde Asistan'a gidenler: dosyanın konusu ve türü, müvekkilin sıfatı, açık süreler, gelecek duruşmalar ve sonucu yazılmış son üç geçmiş duruşma, bugünün tarihi, kayıtlı özet, notlar, açık görevler ve klasördeki belge adları. Kaydedilmiş hesap ve borçlu ödemesi bunun dışındadır; ücret tutarları gizlenir.

### 2.9 Ayarlar

Ayarlar dört sayfadır: **Ben, Ofis, Asistan ve İçtihat, Veri ve bakım**. Başlığın üstünde adınız ve rolünüz (örnek: "Ayşe Örnek · Yönetici") yazar. Yönetici araçları her sayfada tek bir kapalı **Gelişmiş** satırındadır.

#### 2.9.1 Ben

**Ne için.** Kendi profilinizi, görünümünüzü ve bu bilgisayarın ayarlarını yönetmek.

**Ne görürsünüz.** **Profil** (baş harfler ya da fotoğraf, ad, e-posta, "Google ile giriş", **Fotoğrafı değiştir**, **Profili değiştir**, **Çıkış**); **Görünüm** (Tema: Açık, Koyu, Sistem; Renk: altı aile ve Özel renk; Liste sıklığı: Sıkı, Rahat, Geniş); **Bu bilgisayar** (**Ekran kilidi**: Kapalı, 5 dk, 15 dk, 60 dk; **Ortak bilgisayar** anahtarı; **Taslaklarım** ve **Taslaklarımı bu cihazdan sil**).

**Ne yapabilirsiniz.**
- **Fotoğrafı değiştir:** yalnız kendi fotoğrafınızı. Resim JPEG, PNG ya da WebP olmalı ve küçültülmüştür; fotoğrafı yalnız kişinin kendisi değiştirir (yönetici fotoğrafı kaldırabilir).
- **Çıkış:** oturumu kapatır; ortak bilgisayardaysa bu bilgisayardaki saklı verileri siler.
- **Taslaklarımı bu cihazdan sil:** Drive'daki belgelere dokunmaz. Bu bilgisayardaki kopyaları siler; dosyaya bağlı olanların büro kayıtlarındaki kopyası durur ve orada üzerinde yeniden çalışılırsa buraya gelir.
- Tema, renk, liste sıklığı ve ekran kilidi yalnız sizi ve bu bilgisayarı etkiler.

**Denetçi için.**
- AB1. Görünüm ayarları kişiye ve bilgisayara özeldir; başkasının ekranını değiştirmez.
- AB2. Ekran kilidi süresi dolunca oturum kapanır ve giriş sayfası açılır (bölüm 1, madde 28–29).
- AB3. **Ortak bilgisayar** açıkken taslak ve konuşma saklanmaz.

#### 2.9.2 Ofis

**Ne için.** Büronun ekibini, profilini, Drive ve takvim bağlantılarını ve onaylarını yönetmek.

**Ne görürsünüz.**
- **Ekip:** kişi listesi (rozet, ad, kısa ad, rol ve büro; örnek: "Av. Deniz Aydın · DA, Avukat · KCD"); yönetici için **Kişi ekle**, her satırda **Düzenle** ve **Pasif yap**; üyede "Ekibi yönetici düzenler." "Programa, bu listede e-posta adresi olan etkin kişiler girer."
- **Büro:** her büro için **Büro profili** (örnek: KCD (ana büro)); yönetici **Düzenle** der (ana büroda belgelerde yazan ad; öbür büroda ad, renk, takvimler, klasörler, çalışanlar, **Büroyu kapat**). Öbür büronun satırında eksikler yazar. Yönetici **Büro ekle** ile yeni büro açar; takvim ve klasör **Dene** ile Google’da denetlenir.
- **Duruşma takvimi:** "Okunur ve yazılır · Örnek Hukuk Bürosu" ve **Bağlı** rozeti; yönetici **Takvimleri değiştir** düğmesini görür.
- **Drive klasörleri:** "KCD yazılır · AYH salt okunur · Şablonlar · şablonlar: N şablon", **Şablon klasörünü değiştir** ve **Klasör bağlantısını kaldır** (yalnız yönetici).
- **Onaylar:** **Ofis onayları** (N bekliyor), **Avukat onayları** (N bekliyor), **Resmî tablolar** (Hukuk sayfasına bağlantı).
- **Gelişmiş** (yönetici): **Ekip fotoğrafları** ("N fotoğraf taşınmayı bekliyor": **Fotoğrafları taşı**) ve **Toplu içe aktarma**.

**Ne yapabilirsiniz.**
- **Kişi ekle / Düzenle / Pasif yap** (yönetici). Pasif yaparken açık işlerin kime geçeceği sorulur ("Açık işler kime geçsin?"). Son aktif kişi pasif yapılamaz. Pasif kişi programa giremez.
- **Takvimleri değiştir** (yönetici): her büronun duruşma ve görev takvimi, daha önce programa bağlanmış takvimlerden seçilir; **Program buraya yazar** açılır ya da kapatılır. Onaydan önce, yeni takvimde girişi olmayan kayıtlar listelenir; takvimde zaten var görünenler işaretsiz gelir. İşaretsiz bırakılan kayıt "takvime eklenmesin" diye işaretlenir. Takvimlere elle girilmiş kayıtlar değiştirilmez ve silinmez; programın daha önce kendisinin açtığı bir giriş, kaydı işaretsiz bırakılırsa eski takvimden kaldırılabilir; işaretsiz bırakılan bir kaydın yalnız günü değiştirilir ya da kaydı iptal edilirse program takvime dokunmaz.
- **Şablon klasörünü değiştir** (yönetici): klasör seçici, Drive'daki bilinen köklerden başlar; seçilen klasörün adı ve şablon sayısı **yazılmadan önce** gösterilir; **Bu klasörü kullan** ile bağlanır. **Klasör bağlantısını kaldır** yalnız bağlantıyı kaldırır; klasöre dokunmaz.
- **Ofis onayları** (okuma herkese, onay yönetici): her hesap ve her süre kuralı ailesi için "ofis çalışılmış bir örnekle doğruladı" onayı. Hesaplar alana göre gruplanır; her grup için ve "onaylanabilenlerin hepsi" için tek onayla toplu onay verilir; resmî rakamı eksik olan hesaplar nedeniyle listelenir ve işlemi bozmaz; her onay tek tek geri alınır. Rakamı resmî tabloda olmayan hesap onaylanamaz.
- **Avukat onayları** (yalnız yönetici görür): programın dayandığı hukuki maddeleri ve tarife günü kurallarını bir avukat onaylayana kadar uyarıyla gösterir. Onay kutularıyla işaretlenir ve **bir kez** onaylanır; sonra her satır kimin ne zaman onayladığını yazar. Hiçbir satır kendiliğinden işaretlenmez.
- **Toplu içe aktarma** (yönetici): doğrulanmış rakam ve onay dosyası yapıştırılır ya da seçilir; önce deneme okuma yapılır (**Yeni, Değişecek, Aynı, Hata**); **Uygula**'ya basılana kadar ve tek satır bile hatalıyken hiçbir şey yazılmaz.
- **Fotoğrafları taşı** (yönetici): eski fotoğrafları ekip kaydından kendi kayıtlarına taşır; taşırken okunup doğrulanır. Yalnız büro sahibinin onayıyla, bir yedek alınıp doğrulandıktan sonra basılmalıdır.

**Denetçi için.**
- O1. Ekip listesi giriş kapısıdır: yalnız etkin kişinin e-postası girebilir. Yönetici olmak sunucu ayarındadır; ekrandan verilmez ya da alınmaz.
- O2. Ekibe kişi ekleme, pasif yapma, büro profili, takvim, şablon klasörü ve Avukat onayları yalnız yöneticiye açıktır; üyede düğmeler görünmez.
- O3. Pasif yapma, hiçbir kaydı silmez; kişinin açık işleri başka birine geçer.
- O4. Takvim eşleşmesi değişirken program elle girilmiş hiçbir takvim girişine dokunmaz.
- O5. Şablon klasörü yalnız büronun bağlı klasörlerinin içinden seçilebilir ve seçimden önce gösterilir.
- O6. Ofis onayı her işlem için tek tek yazılır ve geri alınır; her değişiklik onay geçmişinde satır bırakır.
- O7. Toplu içe aktarma önce ne yapacağını listeler; yanlış satır varsa hiç yazmaz.
- O8. Ekip fotoğrafları taşınırken her biri okunup doğrulanır; yalnız büro sahibinin onayıyla ve doğrulanmış bir yedekten sonra taşınır.

#### 2.9.3 Asistan ve İçtihat

**Ne için.** Asistan'ın anahtarlarını ve modellerini ve İçtihat makinesini yönetmek.

**Ne görürsünüz.**
- **Anahtarlar:** her anahtarın adı (ofis anahtarı ya da kişisel), sağlayıcı ve rolü, **durumu** (**Çalışıyor, Kabul edilmedi, Sınır doldu, Ulaşılamadı, Henüz denenmedi**) ve son deneme zamanı; **Anahtar ekle**. "Anahtar bir kez yazılır, sonra kimse göremez." Anahtarın yalnız son dört hanesi görünür.
- **Benim modelim:** model (**Büro modeli** ya da kendi anahtarınızın modeli), **Seçimi dene**; "Seçiminiz yalnız bu cihazda durur."
- **Roller** (yönetici): her rolün adı, sıralı modelleri, **Ücretsiz** ya da **Ücretli**; **Rol ekle**. "Asistan her soruyu derinlemesine düşünerek yanıtlar; hız ya da ayrıntı seçimi yoktur. Bir model çalışmazsa rolün listesindeki sıradaki denenir."
- **İçtihat:** makinenin durumu, **Aç**, kaynak özeti.
- **Gelişmiş** (yönetici): **İçtihat kaynakları**, **İçtihat güncelleme** (**Kaynakları şimdi güncelle**), **İçtihat kararları** ("Karar bul, düzelt ya da aramadan çıkar").

**Ne yapabilirsiniz.**
- **Anahtar ekle:** sağlayıcıyı listeden seçip anahtarı yapıştırırsınız (üye kendi kişisel anahtarını, yönetici ofis anahtarını ekler). Anahtar eklenince açılan pencerede anahtarın modelleri aranıp seçilir; her biri **Ücretli** ya da **Ücretsiz** işaretlenir ve rollere konur. Yeni eklenen model **Ücretli** başlar. Hiç model işaretlenmezse hiçbiri avukata sunulmaz.
- **Tavily (web araması)** (isteğe bağlı): yalnız arama yapan anahtar; "tvly-" ile başlar, adres gerekmez, model olarak listelenmez ve denenmez. Kişi başına ve ofis için birer tane; yeniden eklemek eskisinin yerine geçer. Tavily'nin ücretsiz planının aylık sınırı vardır.
- **Başka (adresini yazın)** (yalnız yönetici): listede olmayan sağlayıcı için anahtar ve sağlayıcının belgesindeki adres olduğu gibi yapıştırılır (adresin sonunda eğik çizgi ya da servisin ek yolları kalabilir; program ayıklar). Program servisin türünü soru göndermeden bulur ve kaç model bulduğunu söyler; hepsi **Ücretli** başlar. Adres model listesi vermiyorsa bir model adı yazarsınız ve anahtar "Henüz denenmedi" kalır. Birbirinden farklı adresli iki "Başka" anahtar ayrı kalır.
- **Dene:** anahtarın çalışıp çalışmadığına, hiçbir modele soru göndermeden, sağlayıcının model listesine bakarak karar verir. Z.AI anahtarı bu yolla denenemez ve "Henüz denenmedi" kalır. **Kısa bir soruyla dene** (⋯ menüsünde, yalnız soru göndermeden denenemeyen anahtarda): yalnız tıklayınca tek gerçek istek (en çok 5 sözcük cevap) gider ve sağlayıcı ücret alabilir.
- **Command Code**'da yapay zekâ kullanımını yalnız kredi öder: "Anahtar doğru; ancak bu hesabın planında API kullanımı için kredi yok" yazarsa krediyi sağlayıcıdan alırsınız; anahtar yanlış değildir. Bu sağlayıcının modelleri Ücretli başlar ve hiçbiri kendiliğinden bir role konmaz.
- **Rol ekle / düzenle** (yönetici): her rol için ad ve sıralı model listesi. Bir model çalışmazsa listedeki **sıradaki** denenir; listede olmayan bir modele hiçbir zaman geçilmez. Anahtarı yenilemek rolleri bozmaz.
- **İçtihat** satırı: **Aç** (her üye), **Kapat** (yönetici).

**Denetçi için.**
- AI1. Anahtar tarayıcıya geri verilmez; ekranda yalnız son dört hanesi görünür; yedeğe girmez.
- AI2. Büronun anahtarlarının durumu anahtar eklenince ve yönetici günün ilk girişini yapınca model listesi istenerek denenir; bu denemede soru, belge ya da dosya bilgisi gitmez; sonuç yalnız sunucunun belleğinde durur.
- AI3. Bir rolün bütün anahtarları kabul edilmezse yöneticinin Bugün'ünde tek satırlık uyarı çıkar; üye görmez.
- AI4. Yeni eklenen her model Ücretli başlar; Ücretsiz'i yönetici işaretler. İşaretlenmemiş model avukata hiç sunulmaz.
- AI5. Bakiye ya da kredi yokluğu "anahtar yanlış" diye gösterilmez; sağlayıcının kendi sözü ve ne yapılacağı yazılır.
- AI6. Başka adres yalnız https ile başlayan ve herkese açık bir adres olabilir; adres geçersizse reddedilir.
- AI7. Rol tanımlamak ve ofis anahtarı eklemek yalnız yöneticidir; üye yalnız kendi kişisel anahtarını ekler.

#### 2.9.4 Veri ve bakım

**Ne için.** Kayıtların durumunu görmek, yedek almak ve bakım araçlarını kullanmak.

**Ne görürsünüz.**
- **Kayıtlar:** "Kayıtlar okundu · N kayıtta gözden geçirilecek bilgi var" ve **Yeniden oku**. Uydurma büro olan deneme sürümünde ayrıca **Bağlan** düğmesi vardır.
- **Yedekleme** (yönetici): **Yedekler**, **Şimdi yedekle**; **Son yedek** (zaman ve "doğrulandı", **Sağlam** rozeti); **Bilgisayara indirilen kopya** ("Ayda bir kez indirmeniz önerilir") ve **İndir**; başarısız yedekte hangi adımda kaldığı ve gri **Ayrıntı:** satırı ve **Yeniden dene**.
- **Kaldırılan kayıtlar:** kaldırılmış dosya ve müvekkiller (numara, ad, tarih, kim, neden) ve her satırda **Geri getir**; kaldırılmış kayıt yoksa bu bölüm görünmez.
- **Sürüm notları:** "Son yenilik: 2.21 · 03.12.2026" ve **Aç**.
- **Yazılmayı bekleyenler** (bekleyen değişiklik varsa): her değişiklik **Bekliyor**, **Yeniden dene** ve **Vazgeç** ile.
- **Gelişmiş** (yönetici): **Düzeltme araçları** (**Veri bulguları**: okurken bulunan sorunlar; **Yazım düzeltme**; **Müvekkil birleştir**: "N olası çift"; **İçe aktarılan görevleri düzenle**), **Bakım** (**Bakım anahtarı**, **Yedek ayrıntısı**, **Temiz başlangıç**), **Verileri dışa aktar** (Excel dosyası olarak indir), **Denetim kaydı**.

**Ne yapabilirsiniz.**
- **Şimdi yedekle:** bütün kayıtların tek bir yedek dosyası büronun Drive'ındaki yedek klasörüne **yeni dosya** olarak yazılır, geri okunur ve "Yedek alındı ve doğrulandı." denir. Günlük yedek, günün ilk giren yöneticisinde kendiliğinden alınır; başarısız olursa ekranın üstünde "Bugünkü yedek alınamadı…" şeridi çıkar. Kimse yönetici olarak girmezse o gün yedek alınmaz. Başarılı yedekte kart hangi yolla yazıldığını da söyler (iki adımlı gönderim ya da tek parça gönderim).
- **İndir:** son yedeği bilgisayarınıza indirir. Dosyada müvekkil bilgisi vardır ve parolasızdır; güvenli yerde saklayın.
- **Yedekler** penceresi: büronun klasöründeki yedekler listelenir; her birini **indirebilir** ya da **Geri yükle** diyebilirsiniz. Bu pencere hiçbir dosya silmez; fazla yedekleri yalnız gösterir.
- **Geri yükle:** yedeğin gününü yazarak onaylarsınız. Program önce bugünkü durumu ayrı bir yedek olarak saklar, sonra seçileni yükler ve karşılaştırır. Bu sırada **Bakım** açıktır ve kimse yazamaz. Giriş yapabilenler listesi, klasör ve takvim ayarları bugünkü hâlinde kalır. Kayıt numaraları geriye gitmez. Yarım kalırsa **Bakım açık kalır**; kapatılmaz, geri yükleme yeniden denenir.
- **Bakım anahtarı:** açıkken kimse kayıt yazamaz; herkes ekranın üstünde "Bakım: kayıtlar okunur, yeni değişiklik yazılmaz." şeridini görür; kayıtlar okunmaya devam eder. **Bakımı bitir** yazmayı açar.
- **Geri getir** (kaldırılan kayıtlar): kaldırılan dosya ya da müvekkili listeye geri koyar.
- **Müvekkil birleştir:** bölüm 2.3.2.
- **Yazım düzeltme:** müvekkil, dosya, duruşma, görev, toplantı, not ve süre kayıtlarının yazılışını (ad, mahkeme, esas, telefon, e-posta, tarih…) yalnız siz isteyince tarar, bulduklarını listeler; yalnız işaretlediklerinizi düzeltir. Kendiliğinden hiçbir tarama çalışmaz.
- **İçe aktarılan görevleri düzenle:** başlığında ya da Drive adında günü taşıyan eski görevleri listeler; bir başlık yalnız pencerede işaretleyip onaylayınca değişir.
- **Temiz başlangıç:** büronun temiz başlangıç tarihi. "Eksik bilgi" hatırlatmaları yalnız bu tarihten sonraki kayıtlar için sayılır; eski kayıtlar silinmez, aramadan gizlenmez, değişmez. **Eski kayıtlar** bu tarihin sayaçlardan çıkardıklarını listeler.
- **Verileri dışa aktar:** tabloları seçip tek Excel dosyası olarak indirirsiniz. Pencere kayıtları yalnız okur; dosyayı sayfa kendisi yapar, sunucuda saklanmaz.
- **Denetim kaydı:** kimin neyi ne zaman değiştirdiğini listeler; hiçbir satırda tutar bulunmaz.

**Denetçi için.**
- V1. Yedek her zaman Drive'a yeni dosya olarak yazılır ve geri okunarak doğrulanır; doğrulanmayan yedek "Doğrulanamadı" ya da "Başarısız" olarak görünür ve ekranın üstünde uyarı çıkar.
- V2. Program hiçbir eski yedeği silmez; fazla yedekler yalnız listede gösterilir. Yedek kovasına silme isteği gönderilemez.
- V3. Geri yüklemeden önce bugünkü durum ayrı bir yedeğe alınır; yedeğin günü yazılmadıkça **Geri yükle** düğmesi kapalıdır.
- V4. Yedek parolasızdır, müvekkil bilgisi içerir; yapay zekâ anahtarları yedeğe girmez.
- V5. Yedek kartı hangi adımda kaldığını söyler; yöneticinin gördüğü teknik satırda hiçbir adres, anahtar, parola ya da müvekkil bilgisi bulunmaz.
- V6. Bakım açıkken hiçbir kayıt, Drive ya da takvim yazması yapılmaz; üstte "Bakım" şeridi görünür.
- V7. Dışa aktarma, düzeltme araçları, temiz başlangıç, denetim kaydı ve bakım yalnız yöneticidir.
- V8. Temiz başlangıç hiçbir kaydı silmez ya da gizlemez.
- V9. Denetim kaydı hiçbir tutar içermez.
- V10. Günlük yedek, gün içinde ilk giren yöneticinin oturumunda alınır; kimse yönetici olarak girmezse o gün yedek alınmaz (zamanlayıcı yoktur).

### 2.10 Kabuk: arama, Yeni menüsü, bildirimler

#### 2.10.1 Ara veya komut (⌘K)

**Ne için.** Kaydı ya da ekranı hızla bulmak.

**Ne görürsünüz.** Kutu açılınca imleç içindedir. Kutu boşken **Son açılanlar**. Yazınca **Dosyalar, Müvekkiller, Duruşmalar** (önümüzdeki 30 gün ve son 7 gün) ve **Belgeler** grupları (belgeler taslaklar dahil) ve **Komutlar**: on iki **Yeni …** satırı (duruşma, süre, görev, toplantı, tahsilat, masraf, anlaşma, not, tebligat, belge, dosya, müvekkil) ve dokuz ekrana gitme satırı.

**Ne yapabilirsiniz.** Oklarla gezmek, Enter ile açmak, Esc ile kapatmak. Klavye odak neredeyse orada çalışır.

**Denetçi için.**
- K1. Arama yalnız okur; hiçbir şey yazmaz. Seçilen kaydın adresine gider.
- K2. "Son açılanlar" bu bilgisayarda tutulur.
- K3. **Yeni …** satırları Yeni menüsündeki türlerle aynıdır; menüye yeni tür eklenince burada da çıkar.

#### 2.10.2 Yeni menüsü

**Ne için.** Her ekrandan, tek adımda, her türden kaydı eklemek.

**Ne görürsünüz.** **Yeni** düğmesi her ekranda tek dolu düğmedir (telefonda altta ortadaki **+**). Pencerede on iki tür, üç başlık altında: **Takvim** (Duruşma, Süre, Görev, Toplantı), **Para** (Tahsilat, Masraf, Anlaşma), **Kayıt** (Not, Tebligat, Belge, Dosya, Müvekkil). En son kullandığınız tür işaretlidir; program türü sizin yerinize seçmez. Bir türe basınca kendi alanları ve "Neyle ilgili?" satırı açılır ("Dosya: Lodos Atölye A.Ş. · 2026/12 E. · **Değiştir**"). Bir dosya ya da müvekkil sayfasından açıldıysa tür ve kayıt hazır gelir, doğrudan forma gidilir.

**Ne yapabilirsiniz.**
- **Duruşma:** dosya, tarih, saat, mahkeme / yer, duruşma şekli (Fiziki ya da e-Duruşma), katılan, not; takvime yazılıp yazılmayacağı. Arabuluculuk toplantısı duruşma olarak girilmez ("Toplantı olarak ekleyin").
- **Süre:** bölüm 2.7.1.
- **Görev, Toplantı, Not:** bölüm 2.2.6.
- **Tahsilat, Masraf, Anlaşma:** bölüm 2.6.
- **Tebligat:** bölüm 2.7.1.
- **Belge:** bölüm 2.5.3.
- **Dosya:** tür (dava, icra, soruşturma, arabuluculuk), **müvekkil** (seçilir), mahkeme, esas no, müvekkilin sıfatı, sorumlu avukat, karşı taraf. Müvekkil seçilmeden **Dosyayı kaydet** kapalıdır. Aynısı varsa ("Bunun aynısı zaten var") ya da çatışma uyarısı varsa **Yine de aç** kutusu işaretlenmeden kaydedilmez. Dosya numarasını program verir.
- **Müvekkil:** ad ya da unvan, tür (kişi ya da tüzel kişi), telefon, e-posta, vergi no (tüzel kişide), sorumlu avukat; "aday" olarak da açılabilir. Aynı adlı müvekkil varsa **Aynı adlı müvekkil var** kutusu işaretlenmeden kaydedilmez.
- Kayıt eklendikten sonra pencere kapanır ve bir bildirim ne eklendiğini ("Görev G-0123 eklendi.") ve bağlantısını (**Dosyayı aç** ya da **Müvekkili aç**) söyler; **Bir tane daha** aynı türde yeni kayıt açar. Bildirim 20 saniye sonra kalkar.

**Denetçi için.**
- Y1. Pencere form gönderilene kadar hiçbir şey yazmaz.
- Y2. Tür sayısı on ikidir; ⌘K'daki **Yeni …** satırlarıyla aynı listedir.
- Y3. Duruşma, süre ve tebligat bir dosyaya; tahsilat, masraf, anlaşma ve not bir müvekkile ya da dosyaya bağlanır; görev, toplantı ve belge isteğe bağlı olarak bir dosyaya bağlanır. Bağ açık kayıttan gelmiyorsa kullanıcı seçer.
- Y4. Kayıt kaydedilmemişse bildirim "… henüz kaydedilmedi: Yazılmayı bekleyenler listesinde." der; kaydedilmiş gibi göstermez.
- Y5. Kapalı bir dosyaya kayıt eklerken "Bu dosya kapalı" uyarısı çıkar.
- Y6. Aynı müvekkil ya da dosya zaten varsa kullanıcının onayı olmadan ikincisi açılmaz.

#### 2.10.3 Üst şeritler ve bildirimler

**Ne için.** Programın durumunu söylemek.

**Ne görürsünüz.**
- **Bakım** şeridi: "Bakım: kayıtlar okunur, yeni değişiklik yazılmaz." ve **Yeniden dene**.
- **Yedek** şeridi (yalnız yönetici): "Bugünkü yedek alınamadı. … Veri ve bakım".
- **Oturum** şeridi: "Oturumunuz sona erdi. Yazdıklarınız bu sayfada duruyor; aynı hesapla yeniden giriş yapınca bekleyenler yazılır." ve **Yeni sekmede giriş yap**.
- **Oran önerisi** satırı (yalnız yönetici): soldaki menüde Hukuk'un altında "N resmî oran önerisi · İncele"; basınca karar penceresi açılır.
- Menü sütununda, bağlantı durumu ("Kayıtlar okundu · 10:06") ve Bugün, Hukuk gibi yerlerde sayı rozetleri.
- **Yazma bildirimi:** her yazma işlemi tek yerde, tek biçimde cevaplanır: yazıldı (**Geri al** ile), reddedildi (nedeniyle), bekliyor, kısmen yazıldı, ya da başka biri araya girdi (**Benimkini yaz / Kayıttakini koru**).

**Ne yapabilirsiniz.** Şeritteki düğmeleri kullanmak; bildirimi × ile kapatmak; **Geri al**.

**Denetçi için.**
- UB1. Yazılamayan değişiklik bekleme listesinde ve bu bilgisayarda şifreli saklanır; "Kaydedildi" denmeden önce hiçbir değişiklik kaydedilmiş sayılmaz.
- UB2. Oturum sona erince sayfadaki yazılar silinmez; yeniden giriş yapınca bekleyenler yazılır.
- UB3. Menü sütunundaki ve Bugün'deki dikkat sayısı aynı işlevden gelir.
- UB4. Büroya ulaşılamıyorsa program bunu açıkça söyler ("Sunucuya ulaşılamıyor; internet bağlantınızı kontrol edin.") ve hiçbir veri göstermiş gibi davranmaz.

## 3. Hesaplar

**Ne için.** Hukuk › Hesapla'daki 74 hesap ve 3 paket, resmî tablolardaki rakamları okuyarak sonucu adım adım gösterir. Her hesap aynı sayfada açılır, aynı cetveli ve aynı dört eylemi taşır (bölüm 2.7.3).

### 3.1 Katalog

**Okuduğu resmî tablo** sütunu, hesabın rakam okuduğu tabloların adlarıdır. "okumaz" yazan hesapta bütün bilgiler sizin girdinizdir (ya da dosyadan alınır).

| Alan | Hesap | Ne hesaplar | Okuduğu resmî tablo |
|---|---|---|---|
| Paketler | İşçilik alacakları paketi | Giydirilmiş ücretten kıdem, ihbar, yıllık izin, fazla mesai ve tatil alacakları; toplamları üzerinden harç, gider avansı ve vekâlet ücreti. | Kıdem tazminatı tavanı, SGK ve damga oranları, Harçlar tarifesi, Gider avansı tarifesi, Vekâlet ücreti maktu tutarları, Vekâlet ücreti nispi dilimleri |
| Paketler | İcra takibi paketi | İcra kapağı: takip öncesi ve sonrası faizli borç, tahsilat mahsubu, tahsil harcı, icra vekâlet ücreti ve isterseniz mahkeme harcı. | Yasal faiz, Ticari avans faizi, TTK 1530 faizi, İcra harçları, Vekâlet ücreti maktu tutarları, Vekâlet ücreti nispi dilimleri, Harçlar tarifesi |
| Paketler | Kira paketi | TÜFE ortalamasıyla kira artışı, belirlenen kiradan kira farkı ve faizi. | TÜFE on iki aylık ortalama değişimi, Yasal faiz, Ticari avans faizi |
| Usul ve genel | Faiz | Yasal, ticari avans, temerrüt ya da sözleşme faizi; ara ödemeler önce masrafa, sonra faize, sonra anaparaya sayılır. | Yasal faiz, Ticari avans faizi, TTK 1530 faizi |
| Usul ve genel | Harçlar | Başvurma, peşin, karar ve ilam, istinaf ve temyiz harcı. | Harçlar tarifesi |
| Usul ve genel | Gider avansı | Tebligat ve posta, diğer işlemler ile mahkemenin istediği bilirkişi, keşif, tanık giderleri. | Gider avansı tarifesi |
| Usul ve genel | Vekâlet ücreti | Dilimli nispi ücret ya da maktu ücret; seri dava ve kısmi kabul. | Vekâlet ücreti maktu tutarları, Vekâlet ücreti nispi dilimleri |
| Usul ve genel | Karşı vekâlet ücreti | Kısmen kabul, kısmen ret: davacı ve davalı lehine ücretler yan yana. | Vekâlet ücreti maktu tutarları, Vekâlet ücreti nispi dilimleri |
| Usul ve genel | Arabuluculuk ücreti | Anlaşma tutarının dilimlerine göre ücret ve taraf payı; anlaşma olmazsa uyuşmazlık türü ve taraf sayısına göre tarife ücreti. | Arabuluculuk ücreti dilimleri |
| Usul ve genel | Tanık ücreti | Tanık sayısı ve gün sayısına göre tarifenin günlük aralığı; yol, konaklama ve beslenme gerçek gider olarak eklenir. | Tanık ücreti |
| Usul ve genel | Damga vergisi | Sözleşme, mahkeme kararı ve ihale kararı için ayrı oranla damga vergisi ve azami tutar. | Damga vergisi |
| Usul ve genel | Kamu alacağında gecikme zammı | Vadeden ödemeye, her ay için o ayın oranıyla; ay kesri günlük. | Gecikme zammı (aylık, dönemli) |
| Usul ve genel | Bilirkişi ücreti | Görevlendirme tarihindeki tarife, belgeli gider veya özel saatlik tahmin. | Bilirkişi ücreti |
| İcra ve iflas | İcra dosya hesabı | Herhangi bir günde borç: işlemiş ve takip sonrası faiz, masraf, vekâlet, harçlar ve kısmi tahsilatlar. | Yasal faiz, Ticari avans faizi, TTK 1530 faizi, İcra harçları |
| İcra ve iflas | İcra vekâlet ücreti | Takip miktarına göre dilimli ücret; ödeme süresinde ödenirse dörtte üçü. | Vekâlet ücreti maktu tutarları, Vekâlet ücreti nispi dilimleri |
| İcra ve iflas | Tahsil harcı | Ödenen tutarın içindeki tahsil harcı, evreye göre. | İcra harçları |
| İcra ve iflas | Nafaka ve kira takibi | Ödenmeyen her ay için vadesinden faiz; takip gününe ve hesap gününe kadar. | Yasal faiz, Ticari avans faizi, TTK 1530 faizi |
| İcra ve iflas | İhale teminatı ve bedeli | Teminat, asgari ihale bedeli ve teklifin geçip geçmediği; yatırılacak bedel. | Damga vergisi |
| İcra ve iflas | Sıra cetveli | Satış bedelinin masraftan sonra alacaklılara sırayla paylaştırılması. | okumaz (bilgiler elle girilir) |
| İş hukuku | Asgari ücret | Brüt ücretin asgari ücretle farkı; tavan girilmişse kıdem tavanı. | Asgari ücret, Kıdem tazminatı tavanı |
| İş hukuku | Kıdem tazminatı | Çalışma süresi, tavan ve damga vergisiyle brüt ve net kıdem tazminatı. | Kıdem tazminatı tavanı, SGK ve damga oranları |
| İş hukuku | İhbar tazminatı | Çalışma süresine göre ihbar süresi ve brüt, net ihbar tazminatı. | SGK ve damga oranları |
| İş hukuku | Fazla mesai | Haftalık 45 saati aşan çalışmanın zamlı ücreti. | okumaz (bilgiler elle girilir) |
| İş hukuku | Hafta tatili ücreti | Hafta tatilinde çalışılan günlerin zamlı ücreti. | okumaz (bilgiler elle girilir) |
| İş hukuku | Genel tatil (UBGT) ücreti | Ulusal bayram ve genel tatil günlerinde çalışılan günlerin ücreti. | okumaz (bilgiler elle girilir) |
| İş hukuku | Yıllık izin ücreti | Hizmet yılına göre hak edilen ve kullanılmayan izin ücreti. | okumaz (bilgiler elle girilir) |
| İş hukuku | Giydirilmiş ücret | Çıplak ücret ile düzenli ödemelerden aylık ve günlük giydirilmiş ücret. | okumaz (bilgiler elle girilir) |
| İş hukuku | Brütten nete bordro | Aylık brüt ücretten SGK, gelir vergisi (kümülatif), damga ve asgari ücret istisnasıyla net ücret. | Gelir vergisi tarifesi (ücret), SGK ve damga oranları, Asgari ücret |
| İş hukuku | Netten brüte bordro | İstenen aylık net ücreti verecek brüt ücret, ay ay. | Gelir vergisi tarifesi (ücret), SGK ve damga oranları, Asgari ücret |
| İş hukuku | İşe iade | Boşta geçen süre ücreti, diğer haklar ve işe başlatmama tazminatı. | SGK ve damga oranları |
| İş hukuku | Kötü niyet tazminatı | İhbar süresinin üç katı ücret tutarında tazminat. | SGK ve damga oranları |
| İş hukuku | Ayrımcılık tazminatı | En çok dört aylık ücret tutarında tazminat ve yoksun kalınan haklar. | SGK ve damga oranları |
| İş hukuku | Sendikal tazminat | Bir yıllık ücretten az olmamak üzere sendikal tazminat. | SGK ve damga oranları |
| İş hukuku | Destekten yoksun kalma | Ölenin desteği ve yaşam tablosuyla peşin sermaye değerli tazminat. | okumaz (bilgiler elle girilir) |
| İş hukuku | Sürekli iş göremezlik tazminatı | İş kazası sonrası maluliyet oranı ve yaşam tablosuyla bedensel zarar tazminatı. | okumaz (bilgiler elle girilir) |
| İş hukuku | SGK rücu | İş kazası ve meslek hastalığında gelir, ödeme ve kusur üzerinden kalan rücu anaparası. | okumaz (bilgiler elle girilir) |
| Ceza | Cezanın belirlenmesi | Temel cezadan başlayarak artırım, indirim, teşebbüs, iştirak, zincirleme suç, yaş ve takdiri indirim. | okumaz (bilgiler elle girilir) |
| Ceza | Adli para cezası | Gün × miktar, hapisten çevirme ve ödenmeyen kısmın hapse çevrilmesi. | okumaz (bilgiler elle girilir) |
| Ceza | Erteleme ve HAGB | Hapis cezasının ertelenmesi ve hükmün açıklanmasının geri bırakılması koşulları. | okumaz (bilgiler elle girilir) |
| Ceza | Dava zamanaşımı | Suçun cezasına göre dava zamanaşımı süresi, durma ve kesilme. | okumaz (bilgiler elle girilir) |
| Ceza | Ceza zamanaşımı | Kesinleşen cezanın infaz edilemeyeceği günü hesaplar. | okumaz (bilgiler elle girilir) |
| Ceza | Koşullu salıverilme tarihleri | Koşullu salıverilme, denetimli serbestlik ve hak ederek tahliye tarihleri. | okumaz (bilgiler elle girilir) |
| Ceza | Mahsup | Gözaltı ve tutuklulukta geçen günlerin hapisten veya adli para cezasından indirilmesi. | okumaz (bilgiler elle girilir) |
| Ceza | Tekerrür | Önceki hüküm ve yeni suç tarihine göre tekerrür hükümlerinin uygulanıp uygulanmayacağı. | okumaz (bilgiler elle girilir) |
| Ceza | Ön ödeme | Kamu davası açılmaması için ödenecek tutar ve taksitleri. | okumaz (bilgiler elle girilir) |
| Aile ve miras | Nafaka artışı | Yıllık TÜFE ya da ÜFE oranıyla ya da elle girilen oranla artırılmış nafaka. | TÜFE yıllık değişim, Yİ-ÜFE yıllık değişim |
| Aile ve miras | Katılma alacağı | Eşlerin artık değerleri ve takas sonrası katılma alacağı. | okumaz (bilgiler elle girilir) |
| Aile ve miras | Değer artış payı | Eşin diğerinin malına katkısı oranında, tasfiye günündeki değere göre alacağı. | okumaz (bilgiler elle girilir) |
| Aile ve miras | Yasal miras payları | Sağ kalan mirasçılara göre zümre ve her mirasçının payı. | okumaz (bilgiler elle girilir) |
| Aile ve miras | Saklı pay ve tenkis | Saklı paylar, tasarruf edilebilir kısım ve tenkise tabi tutar. | okumaz (bilgiler elle girilir) |
| Aile ve miras | Veraset ve intikal vergisi | Bir mirasçının ya da bağışlananın payına düşen vergi. | Veraset ve intikal vergisi tarifesi |
| Kira ve taşınmaz | Kira artışı | Yenilenen kira dönemi için TÜFE on iki aylık ortalama sınırıyla yeni kira. | TÜFE on iki aylık ortalama değişimi |
| Kira ve taşınmaz | Beş yıl sonrası kira tespiti | Beş yıllık süre, TÜFE sınırı ve emsal kiraya göre talep edilebilecek kira. | TÜFE on iki aylık ortalama değişimi |
| Kira ve taşınmaz | Kira farkı (tespit kararı sonrası) | Belirlenen kira ile ödenen kira arasındaki aylık fark ve temerrütten itibaren faizi. | Yasal faiz, Ticari avans faizi |
| Kira ve taşınmaz | Ecrimisil | İşgal süresi boyunca aylık bedellerin toplamı; yıllık artış ve beş yıllık zamanaşımı. | okumaz (bilgiler elle girilir) |
| Kira ve taşınmaz | Tahliye süreleri | Gereksinim, yeni malik, iki ihtar, taahhüt, on yıl ve temerrüt için tarihler. | okumaz (bilgiler elle girilir) |
| Kira ve taşınmaz | Tapu harcı | Satışta alıcı ve satıcı için tapu harcı. | Tapu harcı oranları |
| Kira ve taşınmaz | Değer artışı kazancı | Beş yıl içinde satılan taşınmazda Yİ-ÜFE endeksli kazanç ve gelir vergisi. | Değer artışı kazancı istisnası, Gelir vergisi tarifesi (ücret dışı) |
| Kira ve taşınmaz | Kamulaştırma bedeli faizi | Bedel ya da artırılan bedel üzerinden dönem dönem faiz. | Yasal faiz, Kamu bankaları bir yıllık mevduat faizi |
| Tazminat | Araç değer kaybı | Hasarsız ve onarılmış piyasa değeri farkı ile kusura göre alacak. | okumaz (bilgiler elle girilir) |
| Tazminat | Araç mahrumiyeti | Onarım süresince araçtan yoksun kalma bedeli. | okumaz (bilgiler elle girilir) |
| Tazminat | Kusura göre paylaştırma | Zarar görenin kusuru indirimi ve tarafların iç paylaşımı. | okumaz (bilgiler elle girilir) |
| Tazminat | Sigorta limiti | Zorunlu trafik sigortası limitine göre sigortacının ve limit aşımının payı. | Trafik sigortası limitleri |
| Ticaret | Pay devrinde vergi ve harç | Gerçek kişinin yurt içi pay satışında endeksli kazanç, artan oranlı vergi ve işlem giderleri. | Değer artışı kazancı istisnası, Gelir vergisi tarifesi (ücret dışı) |
| Ticaret | Toplantı ve karar nisapları | A.Ş. ve Ltd. genel kurulunda konuya göre toplantı ve karar nisabı. | okumaz (bilgiler elle girilir) |
| Ticaret | Genel kurul çağrı süreleri | Çağrı ve toplantı tarihleri, olağan toplantı ve iptal davası süreleri. | okumaz (bilgiler elle girilir) |
| Ticaret | Yedek akçe ve kâr payı | Dönem kârından pay sahiplerine yapılacak nakit dağıtım ve ayrılacak kanuni yedekler. TTK m.519/4 kapsamındaki holdingler kapsam dışıdır. | okumaz (bilgiler elle girilir) |
| Ticaret | Sermaye artırımı giderleri | Artırılan sermaye üzerinden damga vergisi, Rekabet payı, harç ve ilan giderleri. | Sermaye artırımı giderleri |
| Ticaret | Çek ve senet zamanaşımı ve faiz | Kambiyo senedinde zamanaşımı tarihi ve isteğe bağlı faiz. | Yasal faiz, Ticari avans faizi |
| Ticaret | Konkordato süreleri | Geçici ve kesin mühletin bitişi ve en uzun süreler. | okumaz (bilgiler elle girilir) |
| Ticaret | Marka ve patent süreleri | Koruma süresi, yenileme ve yıllık ücret tarihleri; marka yenileme ücreti. | Marka yenileme ücretleri |
| Vergi ve idare | Vergi gecikme zammı ve faizi | Vadeden ödemeye ay ve gün esaslı gecikme zammı, ay esaslı gecikme faizi. | Gecikme zammı |
| Vergi ve idare | Vergi cezasında indirim | VUK m.376 uyarınca kesilen cezanın yarısının indirimi ve ödeme tarihleri. | okumaz (bilgiler elle girilir) |
| Vergi ve idare | İdari dava açma süreleri | İdare ve vergi mahkemesinde dava açma süresinin son günü. | okumaz (bilgiler elle girilir) |
| Vergi ve idare | KDV hesabı | KDV ekleme ya da ayırma; birden çok oran ve isteğe bağlı tevkifat. | KDV oranları |
| Vergi ve idare | Serbest meslek makbuzu ve stopaj | Brüt ücretten ya da istenen netten stopaj, KDV ve tevkifat. | Stopaj oranları, KDV oranları |
| Vergi ve idare | Gelir vergisi (yıllık tarife) | Yıllık gelir vergisi matrahından dilimli tarifeyle vergi. | Gelir vergisi tarifesi (ücret dışı), Gelir vergisi tarifesi (ücret) |

**Denetçi için (katalog).**
- C1. Katalogda 74 hesap ve 3 paket vardır (toplam 77 satır); Hukuk başlığının altındaki "74 hesap · 3 paket" ve Hesapla'daki "77 sonuç" bunu doğrular.
- C2. Her hesap bu tablodaki alanda ve adla listelenir; hiçbir hesap iki ayrı ekranda yaşamaz.

### 3.2 Resmî tablo kuralları

1. **Eksik tablo sıfır değildir.** Bir hesap, okuması gereken tabloda rakam bulamazsa sıfır varsaymaz. Ekran "Bu hesap bir resmî tabloyu bekliyor: …" diye tabloyu adıyla söyler ve Resmî tablolar'a götürür. Büroya bağlı değilken bütün tablolar eksik sayılır. Bir paketin bir bölümü hesaplanamıyorsa yalnız o bölüm nedenini yazar; hiçbiri hesaplanamıyorsa sıfır değil, neden gösterilir.
2. **Yıl ve dönem.** Tarifeler yılıyla ya da yürürlük dönemiyle saklanır (22 tarife). Yıllık olanlar: harçlar, icra harçları, damga vergisi, veraset, tapu harcı, SGK ve damga oranları, KDV, stopaj, değer artışı istisnası, trafik sigortası limitleri, sermaye giderleri, marka yenileme ücretleri, gecikme zammı ve iki gelir vergisi tablosu. Yayımlandığı günden başlayan tarifeler: AAÜT (maktu, dilim, ana tablo), arabuluculuk (iki tablo), gider avansı, tanık ücreti. Hesap, olayın gününe ait satırı okur. Son dönemden sonraki günde son satır döndürülür ama hesap onu "girilmedi" sayar; iki satır aynı günü kapsıyorsa hiçbiri döndürülmez.
3. **Yeni yıl rakamları kendiliğinden gelmez.** Hiçbir yılın rakamı programın mantığında yazılı değildir; yeni yıl, tabloya yeni satır eklenerek gelir (yalnız yönetici).
4. **Geçici değer.** Tablodan gelen bir alan (oran, tavan, tarife) için o hesaba özel başka bir rakam girilebilir. Tabloyu değiştirmez; sonuçta, çıktıda ve kayıtta "Resmî tablo yerine bu hesaba özel değer kullanıldı: …" yazar.
5. **Öneri.** Resmî kaynaklardan bulunan rakam bir öneridir; **Kaydet**'e basılana kadar hesaba girmez (bölüm 2.7.6).

### 3.3 Tarife günü

Sonuçta **"Tarife günü"** satırı, tarifenin hangi günün tarifesi olduğunu söyler. Gün şu sırayla belirlenir:
1. Formda sizin seçtiğiniz gün ("elle seçildi").
2. Hesabın o tarife için kendi tarih alanı (örnek: vekâlet ücretinde hükmün verildiği gün ya da hukuki yardımın tamamlandığı gün; başvurma harcında takip günü; tahsil harcında ödeme günü; değer artışında elden çıkarma günü; marka ücretinde başvuru günü).
3. Hesap günü ("hesap günü").

Örnek satır: "Tarife günü: 23.11.2026 (hesap günü)". Gün kuralı henüz bir avukat tarafından onaylanmadıysa satırın yanında **avukat onayı bekliyor** yazar. Bugünkü kurallar (21 tarife; 6'sı onaylı, 15'i bekliyor):

| Tarife | Hangi günün tarifesi | Avukat onayı |
|---|---|---|
| Vekâlet ücreti maktu tutarları | Hükmün verildiği ya da hukuki yardımın tamamlandığı gün | onaylı (02.12.2026) |
| Vekâlet ücreti nispi dilimleri | Hükmün verildiği ya da hukuki yardımın tamamlandığı gün | onaylı (02.12.2026) |
| AAÜT | Hükmün verildiği ya da hukuki yardımın tamamlandığı gün | onaylı (02.12.2026) |
| Arabuluculuk ücret tarifesi | Son tutanağın düzenlendiği gün | bekliyor |
| Arabuluculuk ücreti dilimleri | Son tutanağın düzenlendiği gün | bekliyor |
| Bilirkişi ücreti | Görevlendirme günü | onaylı (02.12.2026) |
| Harçlar tarifesi | İşlemin yapıldığı gün (dava açılışı); karar ve ilam harcı: kararın verildiği gün | bekliyor |
| İcra harçları | Başvurma harcı: takip günü; tahsil harcı: ödeme günü | bekliyor |
| Gider avansı tarifesi | Dava açılış günü | bekliyor |
| Tanık ücreti | Duruşma günü | bekliyor |
| Damga vergisi | Kâğıdın imzalandığı gün | bekliyor |
| Veraset ve intikal vergisi tarifesi | İntikal günü (ölüm ya da bağış günü) | bekliyor |
| Tapu harcı oranları | İşlem günü | bekliyor |
| Sermaye artırımı giderleri | İşlem günü | bekliyor |
| Marka yenileme ücretleri | İşlem günü | bekliyor |
| KDV oranları | İşlem günü | bekliyor |
| Stopaj oranları | İşlem günü | bekliyor |
| Değer artışı kazancı istisnası | İşlem günü (istisna için elden çıkarma yılı) | bekliyor |
| Trafik sigortası limitleri | Kaza günü | bekliyor |
| SGK ve damga oranları | Ücretin ait olduğu dönem | onaylı (02.12.2026) |
| Gecikme zammı | Her ay için o ayın oranı | onaylı (02.12.2026) |

### 3.4 Ofis onayı ve Avukat onayı

- **Ofis onayı**, büronun bir hesabı çalışılmış bir örnekle doğruladığını söyler. Doğrulanana kadar hesabın adının yanında ve listede **Ofis onayı bekliyor** işareti durur ve sonuç büro tarafından henüz doğrulanmış sayılmaz. Onayı yönetici verir (Ayarlar › Ofis › Ofis onayları); toplu onay her grup için ve "onaylanabilenlerin hepsi" için tek onayla verilir; rakamı resmî tabloda olmayan hesap onaylanamaz; her onay tek tek geri alınır. Süre kuralları beş aile hâlinde onaylanır.
- **Avukat onayı**, programın dayandığı hukuki maddeleri ve tarife günü kurallarını bir avukatın doğruladığını söyler. Doğrulanana kadar sonuçta "avukat onayı bekliyor" yazar. Yönetici, Ayarlar › Ofis › Avukat onayları'nda satırları işaretleyip **bir kez** onaylar; her satır sonra kimin ne zaman onayladığını yazar. Bu sürümde sonucu ya da soruları değişen hesaplar, daha önce onaylanmış olsalar bile yeniden Ofis onayı bekler (bölüm 2.7.3, HE8).

**Denetçi için.**
- HS1. Resmî tabloda eksik rakam olan hesap eksik tabloyu adıyla söyler; hiçbir yerde sıfır görünmez.
- HS2. Yıl, programın mantığında yazılı değildir; tarifeler tarihli satırlardır ve hesap, olay gününe ait satırı okur.
- HS3. Tarife günü satırı, tabloya dayanan sonuçlarda yazılıdır; yalnız o tarifenin okunduğu sonuçlarda çıkar.
- HS4. Avukat onayı bekleyen tarife günü kuralı, her sonuçta uyarıyla görünür.
- HS5. Ofis onayı bekleyen hesapta işaret hem listede hem hesap sayfasında vardır; onay verilince kalkar.
- HS6. Geçici değer, kayıtlı tabloyu değiştirmez ve her zaman söylenir.
- HS7. Onaylar yalnız yöneticiden gelir, tek tek yazılır ve geri alınabilir.
- HS8. Hiçbir resmî tablo kendiliğinden değişmez.

**Resmî tabloların adı (37).** Yasal faiz; Ticari avans faizi; TTK 1530 faizi; TÜFE (2003=100); Yİ-ÜFE (2003=100); AAÜT; Arabuluculuk ücret tarifesi; Bilirkişi ücreti; Gecikme zammı; Kıdem tazminatı tavanı; Asgari ücret; Gelir vergisi tarifesi (ücret); Gelir vergisi tarifesi (ücret dışı); KDV oranları; Stopaj oranları; SGK ve damga oranları; TÜFE on iki aylık ortalama değişimi; TÜFE yıllık değişim; Yİ-ÜFE yıllık değişim; Kamu bankaları bir yıllık mevduat faizi; Veraset ve intikal vergisi tarifesi; Tapu harcı oranları; Değer artışı kazancı istisnası; Trafik sigortası limitleri; Sermaye artırımı giderleri; Marka yenileme ücretleri; Adli tatil; Resmî tatil; Harçlar tarifesi; Gider avansı tarifesi; Vekâlet ücreti nispi dilimleri; Vekâlet ücreti maktu tutarları; Arabuluculuk ücreti dilimleri; Tanık ücreti; Damga vergisi; Gecikme zammı (aylık, dönemli); İcra harçları.

## 4. Neleri yapmaz

Bunlar programın bilerek yapmadığı işlerdir.

1. **Drive'dan hiçbir dosya silmez ve çöpe atmaz.** Eski yedekleri de yalnız listeler; fazla yedeği kaldırmak isterseniz Drive'da siz kaldırırsınız.
2. **Hiçbir kaydı silmez.** Kaldırılan kayıt arşive alınır, numarası bir daha verilmez.
3. **UYAP'a ya da başka bir yere belge göndermez.** "Sunuldu" yalnız bir işarettir; belgeyi siz UYAP, e-posta ya da elden verirsiniz.
4. **E-posta göndermez** ve kullanıcının postasına, Drive'ına ya da takvimine girmez; yalnız büronun Drive'ına ve takvimine, yöneticinin bir kez verdiği onayla erişir.
5. **Makbuz kesmez, ödeme yapmaz, para göndermez.** Mali, büronun kendi kayıtlarını tutar; **Makbuz kesildi** yalnız bir işarettir.
6. **Kendi kendine ücretli bir şey açmaz.** İçtihat makinesini bir kişi açar; yeni eklenen model Ücretli başlar; anahtar denemesi soru göndermez; resmî oran denetimi yeni bir hizmet açmaz.
7. **Asistan kendi başına hiçbir kaydı, belgeyi ya da takvimi değiştirmez.** Yazılan her şey sizin ayrı bir düğmenize basmanızı bekler.
8. **Hukuki rakamı kendiliğinden değiştirmez.** Resmî tablo, bir kişi onaylayana kadar aynı kalır.
9. **Avukatın yerine karar vermez.** Hesaplar ve yapay zekâ metinleri kontrol edilmelidir; "Ofis onayı bekliyor" ya da "avukat onayı bekliyor" yazan sonucu büro henüz doğrulamamıştır.
10. **Takvimde elle girilmiş bir kaydı değiştirmez ya da silmez;** yalnız kendi açtığı girişi günceller.
11. **AYH klasörlerine yazmaz;** oradan yalnız okur (yönetici açarsa AYH'nin duruşma ve görev günlerini AYH takvimine yazar).
12. **Taranmış belgeyi okumaz (OCR yoktur) ve sesten yazı yapmaz.** Okunamayan belge "okunamadı" diye listelenir ve bilgiyi elle yazmanız istenir.
13. **Seçmediğiniz belgeyi yapay zekâya göndermez;** gizlenmemiş bir telefon, kimlik, vergi numarası ya da IBAN kalırsa isteği hiç göndermez.
14. **T.C. kimlik numarasını kayıtlara yazmaz** (görev, toplantı, not ve borçlu ödemesi notu).
15. **Yönetici olmayan kişiye yönetici işi yaptırmaz;** düğme görünmez ve sunucu isteği reddeder (bölüm 1, madde 12).

## 5. Sözlük

- **Aday (müvekkil):** henüz tam müvekkil olmamış ama kaydı tutulan kişi. **Aktif yap** onu müvekkil yapar.
- **Anahtar:** (1) yapay zekâ sağlayıcısının verdiği, bir kez yazılan ve sonra kimsenin göremediği gizli kod; (2) ekranlardaki açma-kapama düğmesi.
- **Anlaşma:** müvekkille yapılan, sabit ücretli ya da taksitli ücret anlaşması; taksitlerinden oluşur.
- **Arşiv (kaldırılan kayıt):** kaldırılan kaydın silinmeden durduğu yer; **Geri getir** ile geri gelir.
- **Asistan:** yapay zekâ yardımcısı; soru yanıtlar, belge özetler, taslak yazar; yazdığını sizin onayınız olmadan uygulamaz.
- **Avukat onayı:** programın dayandığı hukuki kuralı bir avukatın doğruladığını gösteren onay (bölüm 3.4).
- **Bakım:** yöneticinin açtığı, kimsenin yazamadığı dönem; kayıtlar okunur.
- **Büro:** kaydın ait olduğu avukatlık bürosu (bu kurulumda KCD, ana büro; ve AYH).
- **Dosya:** bir dava, icra takibi, soruşturma ya da arabuluculuk işi; D-0003, İ-0001, A-0001 gibi numara taşır. Durumları: Derdest, İstinaf, Yargıtay, Karara çıktı, Kapandı.
- **Duruşma:** bir dosyanın mahkemedeki oturumu; tarih ve saati vardır; sonucu girilene kadar bekler.
- **Ekip:** programa girebilen, e-postası listede etkin olan kişiler.
- **Emsal:** benzer olaylarda verilmiş karar; dosyaya kaydedilir.
- **Esas no:** davanın mahkemedeki numarası (örnek: 2026/412 E.).
- **Gelişmiş:** her Ayarlar sayfasının altındaki, yalnız yöneticide çıkan tek kapalı satır; yönetici araçları orada durur.
- **Geri al:** yazılan bir işlemi geri çeviren düğme; bildirimde çıkar.
- **Görev:** yapılacak iş; son günü ve sorumlusu vardır.
- **Güvenli son gün:** büronun kendi işini bitirmesi için kanuni son günden önceye çekilen gün.
- **İçtihat:** büronun arama makinesindeki karar arşivi.
- **Kanuni son gün:** kanuna göre sürenin son günü.
- **Künye:** bir kararın mahkeme, esas ve karar numarası ile tarihinden oluşan atıf satırı.
- **Makine (İçtihat makinesi):** içtihat aramasını yapan ayrı bilgisayar; açık kaldığı sürece ücret işler; kendiliğinden açılmaz ve kapanmaz.
- **Masraf, Avans:** masraf, büronun müvekkil adına yaptığı gider; avans, müvekkilin büroya bıraktığı para.
- **Müvekkil:** büronun hizmet verdiği kişi ya da şirket; M-0004 gibi numara taşır.
- **Ofis onayı:** büronun bir hesabı çalışılmış bir örnekle doğruladığını gösteren onay (bölüm 3.4).
- **Öneri:** siz **Kaydet** ya da **Uygula** diyene kadar hiçbir şey yazmayan teklif. Resmî oran önerisi, resmî kaynaktan bulunan yeni rakamdır.
- **Ortak bilgisayar:** bu bilgisayarda hiçbir şeyin saklanmadığı kipi açan ayar.
- **Resmî tablo:** hesapların okuduğu resmî tutar, oran ve tarifelerin tablosu (37 tane).
- **Rol:** (1) ekipteki kişinin işi (Ortak, Avukat, Sekreter, Stajyer); (2) Asistan'da büronun adlandırdığı sıralı model listesi: avukat modelin değil rolün adını görür.
- **Süre:** bir işlemin yapılması gereken son gün (örnek: istinaf süresi); çoğu zaman tebliğden başlar.
- **Sunuldu:** belgenin UYAP, e-posta ya da elden verildiğinin işareti; program göndermez.
- **Tarife günü:** bir tarifenin hangi günün tarifesinden okunduğu (bölüm 3.3).
- **Taslak:** Drive'a kaydedilmemiş belge çalışması; bu bilgisayarda şifreli durur, dosyaya bağlıysa büro kayıtlarında da.
- **Tebligat:** mahkemeden ya da karşı taraftan gelen resmî bildirim; çoğu zaman bir süreyi başlatır.
- **UETS:** elektronik tebligat sistemi; tebliğ adrese ulaşma gününden değil 5. günün sonunda sayılır.
- **UDF:** UYAP'ın belge biçimi.
- **Yedek:** bütün kayıtların tek bir sıkıştırılmış dosyası; büronun Drive'ındaki yedek klasörüne yazılır, geri okunarak doğrulanır.
- **Yönetici:** Ayarlar'da ekip, yedek, anahtar, resmî tablo gibi işleri yapabilen rol; kimin yönetici olduğu ekrandan değişmez.
