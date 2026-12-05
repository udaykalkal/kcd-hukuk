/** What changed in each release, in a lawyer's words, newest first. CHANGELOG.md says the same with a technical line. */
export interface SurumNotu {
  surum: string;
  /** The day of the release, ISO. */
  tarih: string;
  /** At most five short lines. */
  maddeler: readonly string[];
}

export const SURUM_NOTLARI: readonly SurumNotu[] = [
  {
    surum: "2.35",
    tarih: "2026-12-05",
    maddeler: [
      "Dosya klasöründe sekizden çok belge varken en yeni iki tebligat ya da mazbata dışarıda kalmaz; klasörde kalan belge sayısı açıkça gösterilir.",
      "Süre formu artık her tarihi kendiliğinden tebliğ günü saymaz; yalnız açıkça tebliğ günü yazan tek tarihi doldurur, yoksa belgeden girilmesini ister.",
      "Dosya dışındaki sohbette /maskele işareti açmaz, taraf adlarının yalnız dosya içindeki sohbette gizlendiğini söyler.",
      "Cümleyle tahsilat tutar ve tarihle açılır; masraf ve tahsilatta yılsız tarih en yakın yıla alınır ve “dün” anlaşılır.",
      "Dilekçe türüne bağlı yazım notları şablonsuz isteklerde de modele ulaşır; “onu demek istemedim” ve “yanlış anladın, sadece soruyorum” görevi geri alır.",
    ],
  },
  {
    surum: "2.34",
    tarih: "2026-12-05",
    maddeler: [
      "Asistan’a emsal karar sorduğunuzda yanıtın altında “İçtihat’ta ara” çıkar; konunuz arama kutusuna hazır gelir.",
      "Bir tutar sorduğunuzda yanıtın altında programın o hesabı, son gün sorduğunuzda süre hesabı açılacak şekilde durur; dosyada o dosyayla açılır.",
    ],
  },
  {
    surum: "2.33",
    tarih: "2026-12-05",
    maddeler: [
      "Düzeltme: işaretli yeri olmayan bir şablonla yazılan belgede asistan önerisi artık “şablonun sabit metnini değiştiriyor” diye reddedilmez.",
      "Hesaplamalarda bilgileri yazınca “Asistanla doğrula” çıkar; resmî tablo eksikse “Asistanla tahmin et”. Programın rakamları değişmez; yanıt dosyaya yazılmaz.",
      "Kısa beklemelerde yazı yanıp sönmez; sayfa uzun bekletirse gri taslağın altında ne yapıldığı yazar.",
      "Pencerelerde ve formlarda kaydet düğmesi beklerken “Kaydediliyor…” der, genişliği değişmez ve ikinci kez basılamaz.",
      "“Yapıldı” işareti çizilir ve başka sayfaya geçerken sayfa hafifçe belirir; “hareketi azalt” açıksa hiçbir şey hareket etmez.",
    ],
  },
  {
    surum: "2.32",
    tarih: "2026-12-05",
    maddeler: [
      "Açık belgede seçim yapmadan “kısalt”, “daha resmi yaz”, “faiz talebi ekle” diyebilirsiniz: yanıtta yalnız değişen paragraflar görünür, siz uygulayana kadar belge aynı kalır.",
      "“Dilekçe yazalım mı?” artık sorudur. Açık belge varken yeni bir belge için “ayrı” ya da “yeni bir … hazırla” yazın.",
      "“Yarına görev ekle: müvekkili ara”, “15 Aralık duruşma ekle”: ilgili form dolu açılır; siz kaydetmeden hiçbir şey yazılmaz.",
      "Asistan yanlış anladıysa “hayır, sadece soruyorum” yazın: görev geri alınır.",
      "Yanıt beklenirken adım yazısı sakince yanıp söner; süre ve “Durdur” aynı yerde.",
    ],
  },
  {
    surum: "2.31",
    tarih: "2026-12-05",
    maddeler: [
      "Kaydedilen belgede “Sil” var; silinen belge, emsal ve görev artık listelerde kalmaz. Hemen ardından “Geri al” ile döner. Drive’daki dosyaya dokunulmaz.",
      "Geri bağlantısı geldiğiniz yere döner: Belgeler’den açtığınız belge Belgeler’e, aynı sekme, arama ve sayfadaki yerle.",
      "Asistan sadeleşti: “＋” içinde ekler, ofis şablonları ve tek bir “Görevler” seçeneği. Bir belge açıkken “Belge olarak aç” çıkmaz: yanıtı belgeye ekler ya da metni onunla değiştirirsiniz.",
      "Gizlilik: yıl gibi okunan bir ücret (ör. 2026) artık yılları ve esas numaralarını gizlemez; para olarak yazılanı yine gizler.",
      "Özel renk yan menüyü de boyar. İİK istinaf süresinin onay metni artık iki hafta olduğunu yazar.",
    ],
  },
  {
    surum: "2.30",
    tarih: "2026-12-05",
    maddeler: [
      "Müvekkil sayfasındaki rapor dosya raporuyla aynı kâğıtta; “Asistanla yaz” dosyaları yazar, her bölümü açıp kapatıp düzeltirsiniz.",
      "Asistan her soruda derin düşünür; Hızlı / Ayrıntılı seçimi kalktı. Yanıt biraz daha uzun sürebilir.",
      "Modele gizlenerek giden ücret tutarları ve 11 haneli numaralar yanıtta geri gelir.",
      "Takvim › Liste artık “Benim” ile açılır; süzgeçler ve çakışma uyarısı listede de çalışır.",
      "Bugün’de “Tamam” dediğiniz duruşma sonucu hatırlatması geri gelmez; duruşma sonucundan sonra birden çok süre ve iş eklenebilir.",
    ],
  },
  {
    surum: "2.29",
    tarih: "2026-12-05",
    maddeler: [
      "Dosyaya bağlı taslak sizi izler: öteki bilgisayarınızda giriş yapınca açılır; büro kayıtlarında ve yedekte de durur.",
      "Aynı taslak iki bilgisayarda değiştiyse ikisi de tutulur ve program söyler; hiçbiri silinip üstüne yazılmaz.",
      "Dosyanın Belgeler sekmesinde meslektaşların taslakları okunur; “Kopyamı aç” ile kendi taslağınız olur.",
      "Dosyasız taslaklar, Asistan konuşmaları ve bilgisayardan eklediğiniz dosyaların metni gönderilmez.",
      "Düzeltme: saklanan taslaklar ya da konuşmalar çoğalınca bu bilgisayarda hiçbiri saklanmıyordu; artık saklanır.",
    ],
  },
  {
    surum: "2.28.2",
    tarih: "2026-12-05",
    maddeler: [
      "Müvekkil raporunda Asistan yazarken metin kutuları kilitlidir; o sırada yazdığınız silinmez.",
      "Raporu Drive’a kaydederken yalnız PDF ulaşırsa pencere bunu açıkça söyler.",
    ],
  },
  {
    surum: "2.28.1",
    tarih: "2026-12-05",
    maddeler: [
      "Müvekkil raporunda dosya dosya “Belge seç”: Asistan yalnız işaretlediğiniz belgeleri okur ve yanıtın altında adlarını yazar.",
      "Okunamayan bir belge seçiliyse soru gitmez, belgenin adı söylenir.",
    ],
  },
  {
    surum: "2.28",
    tarih: "2026-12-05",
    maddeler: [
      "İçtihat sonuçlarında yüksek mahkemeler ve yeni kararlar öne gelir; En ilgili ya da En yeni sırasını siz seçersiniz.",
      "Bugün artık bulunmayan Yargıtay daireleri “Kapatılmış daire” diye işaretlidir.",
      "Uygunluk puanı aynı kalır; yalnız sıra değişir. Her kararı kullanmadan önce kendiniz okuyun.",
    ],
  },
  {
    surum: "2.27",
    tarih: "2026-12-05",
    maddeler: [
      "Müvekkil sayfasında ⋯ › Müvekkil raporu: bütün dosyalar tek raporda; PDF, Excel ya da Drive’da müvekkilin “Raporlar” klasörü.",
      "Raporda her bölümü değiştirebilir, isterseniz dosya dosya Asistana yazdırabilirsiniz. Para durumu yalnız siz işaretlerseniz girer.",
      "Masraf eklerken seçtiğiniz makbuz Drive’da “Makbuzlar” klasörüne kaydedilir; masrafın menüsünden ve ayrıntısından açılır.",
      "Telefonda müvekkil bakiyeleri tablosu ve masraf ayrıntısı penceresi düzeltildi.",
    ],
  },
  {
    surum: "2.26",
    tarih: "2026-12-05",
    maddeler: [
      "İndir › PDF artık gerçek bir PDF dosyası indirir; Drive’a kaydederken de PDF seçilir. Yazdır yerinde durur.",
      "Asistan 12 dilekçe türünde daha yazım notu kullanır: mazeret, ıslah, ihtiyati tedbir ve haciz, icra talepleri, arabuluculuk, yetki belgesi ve diğerleri.",
      "Bu notlar bir avukatın onayını bekler: Ayarlar › Ofis › Avukat onayları. Onaylanana kadar “doğrulanacak” diye kullanılır.",
    ],
  },
  {
    surum: "2.25",
    tarih: "2026-12-05",
    maddeler: [
      "Seçili metni değiştiren öneride çıkan ve giren sözcükler işaretlidir; Uygula’dan önce neyin değiştiğini görürsünüz.",
      "Belgede Bul ve değiştir: büyüteç düğmesi ya da Ctrl+H; Türkçe büyük harfler korunur, tek Geri al hepsini geri getirir.",
      "Word indirmelerinde numaralar Word’ün kendi numaralandırmasıdır ve sayfaların altında sayfa numarası vardır.",
    ],
  },
  {
    surum: "2.24",
    tarih: "2026-12-04",
    maddeler: [
      "Okunamayan bir belge isteği artık durdurmaz: adı söylenir, “Okunanlarla devam et” dersiniz. Dosya klasörünün bütün alt klasörleri görünür.",
      "Dosyadaki taslak tek yoldan, tam sayfa açılır; Asistan yazdığınız ve eklediğiniz belgelerle birlikte gelir.",
      "Seçmeden isteyin: “2. ve 3. paragrafı birleştir”, “sonuç ve isteme … ekle”. “Emsal ara” yazdığınız konudan başlar.",
      "Word/UDF şablonu: boş alanların hepsine tek seferde öneri; boşluklar işaretli Drive’a kaydedilir; değişmiş şablonla sürdürülür.",
      "Ceza davasında MÜDAFİİ; eksik yıllık tablolar uyarır; sayfanın okuyamadığı UYAP PDF’i Drive’da okunur.",
    ],
  },
  {
    surum: "2.23.2",
    tarih: "2026-12-04",
    maddeler: [
      "Mali › Özet: “Net” rakamı kaldırıldı. Masraf ayrı ödenir; kendi rakamı olarak durur, tahsilattan düşülmez.",
    ],
  },
  {
    surum: "2.23.1",
    tarih: "2026-12-04",
    maddeler: [
      "Düzeltme: Word ve UDF şablonu artık açılır. İşaretli yeri olmayan şablonda ne istediğinizi yazarsanız Asistan şablonun dilini ve düzenini örnek alarak yazar; sayfa biçimi aktarılmaz.",
      "Büro yalnız işi ayırır: şablonlar ve müvekkil klasörleri her zaman ofisin (KCD) Drive’ındadır; “Büro ekle” klasör sormaz.",
      "Yeni görünüm: büro seçici ofis adının altında; “Ara” ve “Yeni” (+) aynı sırada; düğmeler yuvarlak, kartlar daha yumuşak.",
      "Bugün: “14 gün” seçeneğinin yerine günün altında “Önümüzdeki günler” listesi. Mali › Özet: toplamlar tek sırada.",
      "Düzeltme (ekranlar): Asistan selamlaması, telefonda Müvekkiller listesi ve “Yeni” menüsü, Belgeler başlıkları.",
    ],
  },
  {
    surum: "2.23",
    tarih: "2026-12-04",
    maddeler: [
      "Birden çok büro: yan menünün başındaki büro seçici (telefonda “Daha”) Bugün, Dosyalar, Müvekkiller, Takvim, Mali ve Belgeler’i o büroya indirir; her kayıtta büronun rengi ve kısa adı durur, yeni kayıt seçili büroda açılır.",
      "Ayarlar › Ofis › “Büro ekle” (yönetici): büronun Google takvimini ve Drive klasörünü yapıştırıp “Dene” dersiniz. Büro kapatılabilir; hiçbir kayıt, takvim girişi ya da dosya silinmez. Büro profilindeki antet, vekil ve logo alanları kalktı; antet her büro için ofisindir.",
      "Büronun kendi şablon klasörü varsa o kullanılır; yazılabilir takvimi olmayan büronun kaydında form uyarır; Asistan hangi büro için yazdığını bilir.",
      "Belge: açık yazıyı “şunu düzelt” diye yazarak değiştirirsiniz; {{…}} işaretli metin şablonunda yalnız işaretler dolar; Word ve UDF şablonunda alanlara uzun metin yazılır; boş alan kaldıysa “taslak indir” vardır.",
      "İçtihat: açık belge üzerinden Asistan sayfasında da emsal aranır; gerekçeden daha uzun parça okunur, en iyi adaylar puanıyla gösterilir (model kullanımı biraz artar). “Web’de ara” kilidi sayfa yenilenince de kalır.",
      "Düzeltme: telefonda Asistan sayfasından açılan yazı ve şablon artık görünür; telefonda “Müvekkil raporu” İşlemler menüsündedir; konuşma yeni yanıta kayar.",
    ],
  },
  {
    surum: "2.22.4",
    tarih: "2026-12-04",
    maddeler: [
      "Belge isterken tek soru: “Şablonsuz” ya da “Şablonla”. “… dilekçesi aç” düğmeleri ve “Yeni belge” penceresi kalktı; ne istediğinizi kutuya yazarsınız.",
      "Kutu düz yazıyı kendisi anlar, her modelde aynı: belge, özet, süre, eksik, karşılaştırma, emsal, müvekkil yazısı ve rapor isteği komutsuz çalışır; “şablon nerde” şablonları listeler.",
      "Gizlilik: “0044 …” biçimli ve alışılmadık aralıklı telefonlar da modele gitmez. Çok uzun belgenin sonu (hüküm, imza) artık okunur.",
      "Dosyada görevin klasörden okuduğu belgeler konuşmanın sonraki sorularında da okunur; klasör okunmayacaksa kutuda yazar.",
      "Asistan artık dosyanın notlarını da görür (kayıtlı hesaplar ve borçlu ödemeleri hariç).",
    ],
  },
  {
    surum: "2.22.3",
    tarih: "2026-12-03",
    maddeler: [
      "Asistan’ın ilk ekranı sayfanın ortasında ve tek sol kenarda; geniş ekranda biraz aşağıdan başlar. “Tümünü sil”, “Son konuşmalar” başlığının sağında küçük kırmızı bir bağlantıdır.",
      "Soru kutusunun altında yeni “Web’de ara” düğmesi: kapalı başlar, yalnız o konuşmada hatırlanır, web’de yalnız açıkken aranır. Dosya konuşmasında, görev seçiliyken ya da belge veya karar ekliyken görünmez.",
      "İsteğe bağlı: Ayarlar › Asistan ve İçtihat › Anahtar ekle’de “Tavily (web araması)” anahtarı (“tvly-” ile başlar, adres gerekmez). Yalnız arar, model olarak listelenmez; ücretsiz planının aylık arama sınırı vardır.",
      "Tavily anahtarı varsa arama yalnız onunla yapılır: yalnız sorunuzun metni gider (dosya, geçmiş ve kurallar gitmez; telefon, kimlik ve banka numaraları gizlenir; yazdığınız adlar gider). Yanıtı seçtiğiniz model yazar, kaynaklar altında görünür.",
      "Tavily arayamazsa ya da sonuç bulamazsa yanıt aramasız gelir ve nedeni yazar. Tavily anahtarı yoksa, kendi araması olan sağlayıcı düğme açıkken yine arar.",
    ],
  },
  {
    surum: "2.22.2",
    tarih: "2026-12-03",
    maddeler: [
      "Mali › Gözden geçir: “Dosyaya bağla” artık bir dosya seçici açar; mahkemesi ve esas numarası kaydın yazısıyla uyan dosyalar en başta gelir, sonra arama yapılır. Seçince kayıt bağlanır ve bunu söyler; bağlanamazsa nedeni pencerede yazar.",
      "Makbuz takibi (e-SMM) her yerden kalktı: uyarı, kartlar, müvekkil sayfasındaki sütun ve alan. Kayıtlardaki bilgiler olduğu gibi duruyor.",
      "Dosyaya bağlı olmayan sohbetlerde Asistan her soruyu yanıtlar (hava durumu dahil), hukuki sorularda büro asistanı olarak kalır; her soruda web’de arar. Arama yapamayan bir anahtarda cevabın altında “arama yapabilen bir anahtar ekleyin” yazar.",
      "Asistan › Son konuşmalar: her konuşmada ⋯ menüsü (Aç, Yeniden adlandır, Sil); silme sorar, yalnız bu bilgisayardaki konuşmayı siler. Listenin sonunda “Tümünü sil”. Dosyalarınıza dokunulmaz.",
      "Bugün’de her kaydın başında türünün renkli simgesi var (duruşma mavi, görev yeşil, süre turuncu, toplantı ve arabuluculuk mor). Asistan sayfası Bugün gibi başlar; kutunun kenarı cevap gelirken renklenir.",
    ],
  },
  {
    surum: "2.22.1",
    tarih: "2026-12-03",
    maddeler: [
      "Asistan sayfasında açık konuşmanın üstünde “‹ Asistan” (başlangıç ekranına döner, konuşma silinmez, “Son konuşmalar”da durur) ve “Yeni konuşma” simgesi var. Dosyanın Asistan panelinde de “Yeni konuşma”, “Geçmiş”in yanında.",
      "Dosyaya bağlı olmayan sorularda Asistan web’de arayabilir; cevabın altında “Web’de arandı” ve kaynak bağlantıları görünür. Web araması sağlayıcının ücretli aramasını sizin anahtarınızla kullanır. Anahtarın kendi araması yoksa program başka bir anahtarla (Claude, OpenAI, Gemini, Z.AI sırasıyla) arar ve cevabı seçili anahtarla yazar; arama yapabilen anahtar yoksa eklemenizi söyler. Dosya ve belge işlerinde hiç aranmaz.",
      "Mali’de “Masrafta N eşleşmemiş” bağlantısı artık tam o N kaydı listeler; daha eski kayıtlar “Eski kayıtlar”da.",
      "Bugün’de boş günler tek sakin bir sıra olur (“5–7 Aralık · boş”), bugün her zaman görünür; gün şeridi Apple Takvim’deki gibi baş harfli ve yuvarlak.",
      "Müvekkil raporu kısa olsa da tek sayfa basılır; uyarı notu sayfanın altına, adres çizgisinin üstüne alındı; imzanın altındaki siyah çizgi kalktı.",
    ],
  },
  {
    surum: "2.22",
    tarih: "2026-12-03",
    maddeler: [
      "Hesaplar tarifeyi doğru günden okur: her icra tahsilatı kendi gününün harç oranıyla; damga ve SGK tavanı ücretin ait olduğu dönemden. Kayıtlı hesaplar listeleriyle birlikte saklanır.",
      "Yeniden onay gerekir: kıdem, ihbar, işe iade, kötü niyet, ayrımcılık, sendikal, brütten nete, netten brüte ve icra dosya hesabı. Bilirkişi ücreti için 2026 değerleri Resmî tablolara girilmelidir.",
      "Asistanın taslağa yazdığı tarih ve kaynak belgelerde yoksa doğrulanmış sayılmaz. Okunamayan mali tablolar “okunamadı” der, “yok” demez.",
      "Bugün yine selamla açılır; “Dikkat bekleyenler” kenara katlanır. Mali grafiği sadeleşti; uyarılar grafiğin üstünde bir arada. Dosya özetinde “Son işlemler” kalktı.",
      "Müvekkil raporunda imza sayfadan ayrılmaz. Kayıtlar, takvim ve içtihat aramasında güvenlik ve dayanıklılık düzeltmeleri.",
    ],
  },
  {
    surum: "2.21.1",
    tarih: "2026-12-03",
    maddeler: [
      "Tek “Yeni” düğmesi yan menüdedir; bulunduğunuz sayfanın türü en üsttedir. Dosyanın kendi düğmesi “Ekle” oldu; hiçbir düğme üst üste binmez.",
      "Bütün kartlarda başlık, kayıtlar, çizgiler ve tutarlar aynı kenarda; kartlar yalnız içerikleri kadar uzun.",
      "Mali grafiği Ocak’tan bu aya; bir aya basınca o ayın kayıtları açılır; geçen yılla karşılaştırabilirsiniz.",
      "Müvekkil sayfasında Vekâletname sekmesi: “Vekâletname ekle”, bitişi yaklaşanlar renkle.",
      "Dosya açılınca Asistan boş başlar; eski konuşmalar “Geçmiş” düğmesinde. Simgeler ve renkler Apple çizgisinde.",
    ],
  },
  {
    surum: "2.21",
    tarih: "2026-12-03",
    maddeler: [
      "Bütün ekranlar yeni görünümde: sakin zemin, büyük başlık, altı çizili sekmeler, her şey aynı kenarda hizalı.",
      "Klasik mavi varsayılan renk; Grafit eklendi. Açık ve koyu temada altı renk ailesi.",
      "Bugün günün akışıdır: sıradaki duruşma kendi saatinde, Gün / Hafta / 14 gün, sağda tek “Dikkat bekleyenler” listesi.",
      "Dosyalar, Müvekkiller, Belgeler ve hesaplar aynı tabloyla; Mali önce yılın tahsilatını ve kalan alacakları gösterir.",
      "Ayarlar sadeleşti; pencereler, menüler ve onaylar tek biçimde; “Dosyayı kapat” neyin kalacağını söyler.",
    ],
  },
  {
    surum: "2.20.1",
    tarih: "2026-12-03",
    maddeler: [
      "Resmî tablolarda öneri sayısı artık her yerde aynıdır: şeritte, kartta, tablonun yanında ve pencerede.",
      "Her öneri tek cümledir; yanında yalnız Kaydet ve Yanlış vardır. Rakam yanlışsa rakama dokunup doğrusunu yazarsınız.",
      "Kaydettiğiniz, elle yazdığınız ya da Yanlış dediğiniz öneri hemen kalkar ve ertesi gün geri gelmez.",
      "Hepsini kaydet yazılacakları listeler ve bir kez sorar. Eski dönemler pencerenin altında kapalı durur.",
      "“N tablo girilmedi” rozeti, Girilmedi yazan tablolarla aynı sayıdır.",
    ],
  },
  {
    surum: "2.20",
    tarih: "2026-12-02",
    maddeler: [
      "74 hesabın hepsi tek bir sayfada aynı biçimde çalışır: sonuç bir cetveldir, her kalemin dayanağı ve okunan tablo yazılıdır; kopyalama, yazdırma, dosyaya kaydetme her hesapta vardır.",
      "Hesap dosyadan açılınca dosyanın bilgisini kendi alır ve neyi nereden aldığını söyler. Üç paket vardır: işçilik alacakları, icra dosyası ve kira; her biri tek cetvelde toplanır.",
      "Tarifeler yılıyla ve dönemiyle saklanır; hesap, olayın gününe ait tarifeyi okur. Tablo eksikse hesap sıfır göstermez, hangi tablonun beklendiğini söyler.",
      "Resmî tablolarda öneriler tek tek ya da topluca onaylanır, düzeltilir, reddedilir; reddedilen bütün büro için kapanır ve geri alınabilir. Resmî Gazete ve Hukuki gündem yalnız bugünü ve son iki haftayı gösterir.",
      "Borçlunun ödemeleri dosyanın kendi kaydıdır, büro gelirine karışmaz. Ofis onayları ve avukat onayları topluca verilebilir.",
    ],
  },
  {
    surum: "2.19",
    tarih: "2026-12-02",
    maddeler: [
      "Asistan yalnız bir kutudur: ＋ ile belge eklenir ya da görev seçilir, seçtiğiniz görev kutunun içinde tek bir bilgi olarak durur. Örnek düğmeler, açılır listeler ve etiketler kalktı.",
      "Dosyada işlemler yedi başlıktır ve “Dosyayı düzenle…” tek penceredir. “Dosyayı kapat” kırmızıdır, açık duruşma ve süreyi söyler; hiçbir şey yanlışlıkla kapanmaz.",
      "Her ekranda bir şey bir kez söylenir: yinelenen renkli şeritler, etiketler ve düğmeler kalktı; telefonda sekmeler kesilmez, grafik ayları gizlemez.",
      "Müvekkil, dosya ve tarih alanları her formda aynıdır ve aranabilir. “Yeni” tek adımdır; eksik alan, alanın yanında sözle söylenir.",
      "Yönetici için: modeller adlı görevlere bağlanır, bir model yanıt vermezse büronun listesindeki sıradaki denenir; anahtarların durumu görünür.",
    ],
  },
  {
    surum: "2.18",
    tarih: "2026-12-02",
    maddeler: [
      "Asistan tek kutudur: ＋ ile belge eklenir, / ile görev seçilir (Özetle, Karşılaştır, Tarih ve süreleri çıkar, Dilekçe yaz…), komutsuz düz yazı da çalışır. Uzun menü kalktı.",
      "Okunacak belgeler göndermeden önce söylenir; yanıtın altında neyin okunduğu ve süre yazar; hata olursa sorunuz kutuya geri gelir.",
      "Belge penceresinde Asistan sekmesi aynı kutudur. Seçili metnin ya da paragrafın üstünde tek bir balon vardır; hiçbir öneri “Uygula” demeden belgeye girmez.",
      "Senaryo çubuğu kalktı: “Emsalle güçlendir” İçtihat sekmesinde, taslak denetimi /gözden komutundadır; her gözlemin yanında “Git” vardır.",
      "Düzenleyiciyi açmak boş taslak bırakmaz: taslak ilk yazdığınız harfle oluşur. Dosya özeti ve müvekkil raporu da aynı Asistan’la yazılır.",
    ],
  },
  {
    surum: "2.17",
    tarih: "2026-12-02",
    maddeler: [
      "Dava ve icra dosyasında “Müvekkilin sıfatı” artık dosyanın kendi alanıdır: bir kez seçilir, yeni belge ve Asistan onu kullanır; boşsa program yine sorar.",
      "Dosya başlığındaki ana düğme dosyanın durumuna göre değişir: sonucu bekleyen duruşma, yaklaşan süre, yaklaşan duruşma ya da devam dosyası.",
      "Masraf defteri listesi, üstündeki rakamlarla aynı dönem ve büro süzgecine uyar.",
      "Tatil çizelgesinden sonraki yıllarda sabit resmî tatiller de sayılır; dinî bayramlar tahmin edilmez, uyarı sürer.",
      "Yönetici, Resmî Gazete incelemesinde metinden oran adaylarını çıkarabilir; onaylamadan hiçbir şey yazılmaz.",
    ],
  },
  {
    surum: "2.16",
    tarih: "2026-12-01",
    maddeler: [
      "Yeni belgede vekil her zaman müvekkilimizin altına yazılır. Dava ve icra dosyalarında müvekkilin tarafını (Davacı · Davalı, Alacaklı · Borçlu) yeni belge penceresinde siz seçersiniz.",
      "Belgelerdeki yazı yapay zekâya hep veri olarak gider; belgeye gizlenmiş bir talimat uygulanmaz. Ücret tutarları seçili metinde de gizlenir.",
      "Asistan bugünün tarihini ve dosyayı bilir, uzun belgenin sonunu kesmez, uzun belgeyle de çalışır; yanıtlar daha kısa ve hızlıdır.",
      "“Belge olarak aç” programın denetiminden geçer: kaynakta görülmeyen tarih, tutar, ters taraf ve verilmemiş karar atfı taslağın yanında gösterilir.",
      "Dosyada Geçmiş sekmesi dolar; işlemler menüsünde Hesapla ve çok yollu Devam dosyası vardır; kıdem tavanı kartı dönemini ve kaynağını yazar.",
    ],
  },
  {
    surum: "2.15",
    tarih: "2026-12-01",
    maddeler: [
      "Yapay zekâya gitmeden önce gizlenen numaralar genişledi: eğik çizgili telefonlar, yabancı telefonlar, her ülkenin IBAN'ı ve vergi numaraları. Esas numarası ve tutarlar bozulmaz.",
      "Modele gitmeyen bir istek için gerçek neden gösterilir ve nedene uyan tek bir düğme çıkar.",
      "Süre ekranlarında tebliğ türünü siz seçersiniz, seçene kadar son gün hesaplanmaz; vergi cezası indiriminde tatile denk gelen son gün ilk iş gününe kayar ve güvenli gün de gösterilir; Yİ-ÜFE'de edinme tarafı edinmeden önceki ayın endeksidir.",
      "Asistan Sor · Yaz · İncele ile açılır; Emsal sohbetin yanında açılır; Bugün'de uyarılar tek şerittedir; Anlaşmalar sekmesinde arama vardır.",
      "UYAP'ta ödeme emri, icra emri, haciz ihbarnamesi, istinaf, temyiz ve muhtıra türleri tanınır. “Karşı tarafa cevap” kaldırıldı.",
    ],
  },
  {
    surum: "2.14",
    tarih: "2026-12-01",
    maddeler: [
      "Tahsilat, masraf, anlaşma, duruşma ve yeni dosya formları müvekkili ya da dosyayı sizin yerinize seçmez; açık kayıttan gelir, yoksa siz seçersiniz.",
      "Yeni yılın masraf defteri, o yılın ilk masrafı kaydedilirken kendiliğinden açılır; kimsenin bir şey yapması gerekmez. Eski yılın masrafları kendi defterinde düzeltilir ve silinir.",
      "Kıdem tavanı çıkış tarihine göre tarihli kayıttan gelir.",
      "Özet kartı, kaydın yalnız sıraya girdiğini “Kaydedildi” diye göstermez.",
      "Ekip üyeleri onay ve resmî tablo ayarlarını değiştiremez.",
    ],
  },
  {
    surum: "2.13",
    tarih: "2026-11-29",
    maddeler: [
      "Dosya › Hazırlık: duruşmaya hazırlık listesi; İçtihat, emsal ve model seçimi Dosya › Araçlar’da.",
      "Hesaplar: İki senaryoyu karşılaştır.",
      "Ayarlar › Ben › Görünüm: kendi vurgu renginizi seçin.",
      "Takvim üstü iki sade sıraya indi; belge panelleri tek sekme şeridinde.",
    ],
  },
  {
    surum: "2.12",
    tarih: "2026-11-29",
    maddeler: [
      "Yasal ve ticari faiz yeni dönem oranını ister: Hukuk › Resmî tablolar’dan güncellemeyi kontrol edip onaylayın.",
      "Gelir vergisi tarifesi artık yılıyla kaydedilir; yılsız eski tutarlar hesapta kullanılmaz.",
      "Bilirkişi ücreti 2026 tarifesinden de hesaplanır; birçok hesapta tarih ve sınır kontrolleri düzeltildi.",
      "Resmî rakamlar yalnız siz kontrol edince okunur; onaylamadan hiçbir tutar değişmez.",
    ],
  },
  {
    surum: "2.11",
    tarih: "2026-11-29",
    maddeler: [
      "Dosya › Yeni belge: şablondan ya da boş belge; alanlar, sürümler, karşılaştırma ve iş akışı.",
      "Büronun Word/UDF şablonunda yalnız açık alanlar dolar; sabit metin ve görünüm korunur.",
      "Hesaplar: arama, belgeden girdi önerisi, dosyaya hesap raporu; yeni SGK rücu ve pay devri.",
      "Resmî rakamlar: dönemli asgari ücret ve yayın incelemesi; onaylamadan hiçbir rakam değişmez.",
      "Yapay zekâ daha uzun belge okur; yarım kalan yanıt belgeye uygulanmaz.",
    ],
  },
  {
    surum: "2.10",
    tarih: "2026-11-29",
    maddeler: [
      "Ekran kilidi: kullanılmayınca (varsayılan 15 dk) oturum kapanır; süre Ayarlar › Ben’den seçilir.",
      "Vekaletname kaydı müvekkil › Bilgiler’de; süresi 30 gün içinde dolacaklar Bugün’de uyarılır.",
    ],
  },
  {
    surum: "2.9",
    tarih: "2026-11-29",
    maddeler: ["Model seçimi her yerde küçük tek bir düğme oldu; “Bunu varsayılan yap” listenin içinde."],
  },
  {
    surum: "2.8",
    tarih: "2026-11-29",
    maddeler: [
      "Yapay zekâ kullanılan her yerde model seçilir: varsayılan, büronun iki modeli ve yıldızladıklarınız (bütün anahtarlardan).",
      "Müvekkil raporu: dosyanın iç notları rapora girmez; yazılırken metin görünür, Durdur ile kesilir.",
      "Yazdırılan kâğıtta tarih ve web adresi için kenar boşluğu bırakılmaz.",
      "Mali: eksik tarih aynı pencerede girilir; taksitler düzenlenir, iptal edilen anlaşma geri getirilir.",
      "Dosyanın türü değiştirilir; kaldırılan kayıt Ayarlar › Veri ve bakım’dan geri getirilir.",
    ],
  },
  {
    surum: "2.7",
    tarih: "2026-11-28",
    maddeler: ["Dosyada “Müvekkil raporu”: antetli, her bölümü düzenlenebilen rapor; yazdırılır ya da PDF kaydedilir.", "Raporda “Yapay zekâ ile yaz”: taslağı yazar, siz okuyup düzeltirsiniz.", "Rapor yeni düzende: gizlilik ibaresi, referans, sıradaki önemli tarih, sizden beklenenler; hitap ve imza seçilir."],
  },
  {
    surum: "2.6",
    tarih: "2026-11-28",
    maddeler: ["Düzeltme: Yazdır boş sayfa veriyordu (hesaplar, belge, takvim ve dosya özeti)."],
  },
  {
    surum: "2.5",
    tarih: "2026-11-28",
    maddeler: [
      "Takvim’de “Görünen kayıtları yazdır”, dosyada “Özeti yazdır”.",
      "“Rakamları güncelle” anahtarsız çalışır: ticari avans faizi ve yıllık TÜFE, Yİ-ÜFE TCMB sayfalarından, onayınızla.",
      "Belgeden “Yeni dosya aç” ya da “Yeni müvekkil aç” dediğinizde bilgiler dolu gelir; kontrol edip kaydedin.",
      "Dosyada “Devam dosyası aç”: arabuluculuktan davaya, davadan icraya; iki dosya notla bağlanır.",
      "İş sekmesinde aşamanın görev listesi: büro yazar, siz seçip eklersiniz.",
    ],
  },
  {
    surum: "2.4",
    tarih: "2026-11-28",
    maddeler: [
      "Dosyalar süzgecinde “Durumu yok” ve “Atanmamış”: eksik dosyalar bir dokunuşla listelenir.",
      "Süzgeçte Sorumlu ve Büro üste alındı; Aşama kısa, aranabilir bir kutuda. Telefonda panel yana kaymaz.",
      "“Toplu değiştir” yalnız gerçekten değişecek dosyaları sayar ve kaydeder.",
      "“Rakamları güncelle” TCMB anahtarı yoksa bunu söyler; tablonun son değerini ve yürürlük gününü gösterir.",
    ],
  },
  {
    surum: "2.3",
    tarih: "2026-11-28",
    maddeler: [
      "Dosyalar’da “Toplu değiştir”: seçilen dosyalara bir seferde sorumlu avukat ve durum verilir; büro da değiştirilir.",
      "Asistana ve Asistan’a bilgisayardan belge sürüklenir; telefon ve T.C. kimlik numaraları yapay zekâya gitmeden gizlenir.",
      "Duruşma sonucu tek pencerede, birden çok katılımcıyla girilir; belgeler dosyaya eklenir ve başka dosyaya taşınır.",
      "Yeni: kira farkı hesabı, asıl belgeden sözleşme kopyası, “Rakamları güncelle”, emsalde “Kararı aç”, makbuzdan masraf.",
      "Kapatırken ödenmemiş ücret ve masraf yazılır; kısmi tahsilat taksiti böler; iptal ve iade edilen tutar toplanmaz.",
    ],
  },
  {
    surum: "2.2",
    tarih: "2026-11-28",
    maddeler: [
      "Yeni renk ailesi: Pudra (pembe). Ayarlar › Ben › Görünüm’den seçilir; herkes kendi rengini seçer.",
      "Bir önceki sürümde gelen yenilikler “Sürüm notları”ndadır.",
    ],
  },
  {
    surum: "2.1",
    tarih: "2026-11-28",
    maddeler: [
      "“Kaydedildi” yalnız kayıt gerçekten yazılınca görünür; bekleyen değişiklik “Bekliyor” diye durur, taslaklar kendiliğinden saklanır.",
      "Dosya bilgileri düzenlenir; durum seçilir, aşama çubuğuna dokunularak değiştirilir; sorumlu avukat değiştirilir.",
      "Duruşma dosyaya bağlanır, sonucu düzeltilir; yapıldı denen süre yeniden açılır; tahsilat ve masraf düzeltilir.",
      "Dosyalar’da “İşi planlanmamış” süzgeci; kapatırken açık kalan işler gösterilir.",
      "Yeni dosya müvekkilin, yeni süre dosyanın avukatına yazılır; UYAP penceresi duruşmayı kendiliğinden taşımaz.",
    ],
  },
  {
    surum: "2.0",
    tarih: "2026-11-26",
    maddeler: [
      "Ayarlar dört sayfada toplandı: Ben, Ofis, Asistan ve İçtihat, Veri ve bakım.",
      "Her gün ilk giren yönetici ile bütün kayıtların yedeği alınır ve doğrulanır.",
      "Yönetici bir yedeği geri yükleyebilir; öncesinde o anki durumun da yedeği alınır.",
      "Bakım açıkken kayıt yazılmaz ve ekranın üstünde “Bakım” yazısı görünür.",
    ],
  },
];
