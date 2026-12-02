/**
 * C-baglam, the data (release 2.20, task 20-K-02): for every calculator of the catalogue, what the file knows for each of its
 * fields. Copied from `docs/denetim/plan/2.20-ENVANTER.md` section B3 and checked by a loop test against the real field
 * lists of `hesapKatalogu()`.
 *
 * Kinds:
 * - `kesin`: an exact fact of the file; the screen may put it in the field at open, with its source line.
 * - `kural`: a fact worked out from the file by a fixed rule (a word table, the client's side); only offered.
 * - `liste`: rows of a record the file has (expense rows, debtor payments, tebligat); offered as a list, never summed silently.
 * - `secim`: the lawyer's choice or a decision (a day of calculation, a start of interest, a legal question); NEVER offered.
 * - `yok`: the file holds no such fact; the reason is written here.
 *
 * Not mapped, on purpose: the icra file's own "VEKALET ÜCRETİ" cell (the office's own fee income, never an input of a debtor's
 * calculation) and the Gelir "tahsilat" (the office's fee income, not the debtor's payments).
 */
export type KesinKaynak = "icraAcilis" | "icraAlacak" | "icraKesinlesenYaDaAlacak" | "davaDegeri";
export type KuralAdi = "harcMahkeme" | "vekaletMahkeme" | "kiraDavaTarihi" | "arbTur" | "arbSonuc" | "anaparaDosya" | "tarafEtiketi";
export type ListeAdi = "masrafIcra" | "masrafHarc" | "masrafBilirkisi" | "masrafKesif" | "masrafTanik" | "masrafPaylastirma" | "tebligat" | "borcluOdemesi";

export type BaglamKurali =
  | { tur: "kesin"; kaynak: KesinKaynak }
  | { tur: "kural"; kural: KuralAdi }
  | { tur: "liste"; liste: ListeAdi }
  | { tur: "secim"; neden: string }
  | { tur: "yok"; neden: string };

export interface HesapBaglamTanimi {
  /** The reason for every field of this calculator that has no entry of its own below (nothing in the file can fill it). */
  varsayilan: string;
  /** The fields with an entry of their own, by the field's `ad` in the catalogue. */
  alanlar: Readonly<Record<string, BaglamKurali>>;
}

const k = (kaynak: KesinKaynak): BaglamKurali => ({ tur: "kesin", kaynak });
const r = (kural: KuralAdi): BaglamKurali => ({ tur: "kural", kural });
const l = (liste: ListeAdi): BaglamKurali => ({ tur: "liste", liste });
const s = (neden: string): BaglamKurali => ({ tur: "secim", neden });
const y = (neden: string): BaglamKurali => ({ tur: "yok", neden });

// the reasons that repeat
const GUN = "Hesap günü avukatın kararıdır; dosyadan alınmaz.";
const FAIZ_BAS = "Faizin başladığı gün hukuki bir değerlendirmedir (temerrüt); dosyadan alınmaz.";
const ODEME = "Ödeme günü avukatın kararıdır; dosyadan alınmaz.";
const KONTROL = "Kontrol edilecek gün avukatın kararıdır; dosyadan alınmaz.";
const FAIZ_TUR = "Faiz türü ve oranı hukuki bir değerlendirmedir; dosyadan alınmaz.";
const SECIM = "Avukatın seçimi; dosyadan alınmaz.";
const TAMAM = "Hukuki yardımın tamamlandığı gün tarifeyi belirleyen bir karardır; dosyadan alınmaz.";

const IS_YOK = "yok: dosyada işçinin işe giriş-çıkış tarihi, ücreti ve çalışma düzeni tutulmuyor";
const CEZA_YOK = "yok: soruşturma kaydında suç tarihi, ceza süresi ve sanığın yaşı tutulmuyor";
const ISLEM_YOK = "yok: dosyada işleme ait tutar ve tarih tutulmuyor";

export const HESAP_BAGLAMI: Readonly<Record<string, HesapBaglamTanimi>> = {
  // ---- Usul ve genel (module forms)
  "faiz-kismi": {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: {
      ana: r("anaparaDosya"),
      masraf: l("masrafIcra"),
      baslangic: s(FAIZ_BAS),
      bitis: s(GUN),
      tur: s(FAIZ_TUR),
      oran: s(FAIZ_TUR),
      odemeler: l("borcluOdemesi"),
    },
  },
  harc: {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: {
      tur: s("Harç türü avukatın seçimidir; dosyadan alınmaz."),
      mahkeme: r("harcMahkeme"),
      deger: k("davaDegeri"),
      bedensel: y("yok: dosyanın türü ve konusu serbest metindir; ölüm ya da cismani zarar davası olup olmadığı işaretlenmez"),
      yatan: l("masrafHarc"),
    },
  },
  gider: {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: {
      taraf: y("yok: taraf sayısı serbest metindir (karşı taraf adları); sayı olarak tutulmuyor"),
      bilirkisi: l("masrafBilirkisi"),
      kesif: l("masrafKesif"),
      tanik: l("masrafTanik"),
      diger: y("yok: diğer giderlerin neler olduğu dosyada ayrıca tutulmuyor"),
    },
  },
  vekalet: {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: {
      is: s("İşin türü (nispi ya da maktu) avukatın seçimidir; dosyadan alınmaz."),
      yer: r("vekaletMahkeme"),
      kabul: r("tarafEtiketi"),
      ret: r("tarafEtiketi"),
      seriToplam: y("yok: seri dava bilgisi dosyada tutulmuyor"),
      seriSira: y("yok: seri dava bilgisi dosyada tutulmuyor"),
      yardimGunu: s("Karar günü tarifeyi belirleyen bir karardır; dosyadan alınmaz."),
    },
  },
  "karsi-vekalet": {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: { yer: r("vekaletMahkeme"), kabul: r("tarafEtiketi"), ret: r("tarafEtiketi"), yardimGunu: s("Karar günü tarifeyi belirleyen bir karardır; dosyadan alınmaz.") },
  },
  "arabuluculuk-dilimli": {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: {
      anlasma: r("arbSonuc"),
      uyusmazlik: r("arbTur"),
      tutar: y("yok: arabuluculuk kaydında anlaşma tutarı tutulmuyor (gelirdeki anlaşma büronun kendi ücretidir)"),
      taraf: y("yok: taraf sayısı serbest metindir; sayı olarak tutulmuyor"),
    },
  },
  tanik: {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: {
      tanik: y("yok: duruşma kayıtlarında tanık sayısı tutulmuyor"),
      gun: y("yok: duruşma kayıtlarında tanığın kaç gün geldiği tutulmuyor"),
      gider: l("masrafTanik"),
    },
  },
  damga: {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: {
      tur: s(SECIM),
      tutar: s("Damga vergisinin tutarı sözleşme bedeli ya da hüküm değeridir; dosyada yalnız dava değeri vardır, avukat seçer."),
    },
  },
  "kamu-gecikme": {
    varsayilan: "yok: dosyada amme alacağı, vade ve ödeme bilgisi tutulmuyor",
    alanlar: { odeme: s(ODEME) },
  },
  // ---- İcra ve iflas (module forms)
  "icra-dosya": {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: {
      ana: k("icraAlacak"),
      tur: s(FAIZ_TUR),
      oran: s(FAIZ_TUR),
      faizBas: s(FAIZ_BAS),
      takip: k("icraAcilis"),
      hesap: s(GUN),
      masraf: l("masrafIcra"),
      vekalet: y("yok: icra dosyasındaki “vekâlet ücreti” büronun kendi geliridir; borçlunun ödeyeceği vekâlet ücreti için “Tarifeye göre hesapla” kullanılır"),
      vekaletTarife: s("Tarifeye göre hesaplama avukatın isteğiyle açılır; kendiliğinden açılmaz."),
      yardimGunu: s(TAMAM),
      odendiSure: s("Borcun ödeme süresinde ödenip ödenmediği hukuki bir değerlendirmedir; dosyadan alınmaz."),
      acilis: s(SECIM),
      evre: s("Evre avukatın seçimidir; dosyadan alınmaz."),
      tahsilat: l("borcluOdemesi"),
    },
  },
  "icra-vekalet": {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: { takip: k("icraKesinlesenYaDaAlacak"), yardimGunu: s(TAMAM), odendi: s("Borcun ödeme süresinde ödenip ödenmediği hukuki bir değerlendirmedir; dosyadan alınmaz.") },
  },
  "tahsil-harci": {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: { tutar: l("borcluOdemesi"), evre: s("Evre avukatın seçimidir; dosyadan alınmaz.") },
  },
  "nafaka-kira": {
    varsayilan: "yok: dosyada nafaka ya da kira alacağının aylık tutarı ve ödenmeyen ay bilgisi tutulmuyor",
    alanlar: { tur: s(SECIM), faiz: s(FAIZ_TUR), oran: s(FAIZ_TUR), takip: k("icraAcilis"), hesap: s(GUN) },
  },
  ihale: {
    varsayilan: "yok: dosyada ihale bilgisi tutulmuyor",
    alanlar: { artirma: s(SECIM), masraf: l("masrafPaylastirma"), kdv: s("KDV oranı satılan malın türüne bağlıdır; avukat seçer.") },
  },
  "sira-cetveli": {
    varsayilan: "yok: dosyada dağıtılacak tutar ve alacaklı listesi tutulmuyor",
    alanlar: { masraf: l("masrafPaylastirma") },
  },
  // ---- the three packages (20-K-08): the icra package is offered the same facts as the icra calculators
  "iscilik-paketi": {
    varsayilan: IS_YOK,
    alanlar: {
      kidemIste: s(SECIM), ihbarIste: s(SECIM), izinIste: s(SECIM), mesaiIste: s(SECIM), tatilIste: s(SECIM), ubgtIste: s(SECIM), mesaiUcreti: s(SECIM),
      harcIste: s(SECIM), harcTuru: s(SECIM), giderIste: s(SECIM), vekaletIste: s(SECIM),
      bilirkisi: l("masrafBilirkisi"), kesif: l("masrafKesif"), tanik: l("masrafTanik"),
    },
  },
  "icra-paketi": {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: {
      ana: k("icraAlacak"),
      tur: s(FAIZ_TUR),
      oran: s(FAIZ_TUR),
      faizBas: s(FAIZ_BAS),
      takip: k("icraAcilis"),
      hesap: s(GUN),
      masraf: l("masrafIcra"),
      vekalet: y("yok: icra dosyasındaki “vekâlet ücreti” büronun kendi geliridir; borçlunun ödeyeceği vekâlet ücreti için tarifeye göre ekleme seçilir"),
      vekaletTarife: s("Tarifeye göre ekleme avukatın isteğiyle açılır; kendiliğinden açılmaz."),
      yardimGunu: s(TAMAM),
      odendi: s("Borcun ödeme süresinde ödenip ödenmediği hukuki bir değerlendirmedir; dosyadan alınmaz."),
      takipMiktari: k("icraKesinlesenYaDaAlacak"),
      acilis: s(SECIM),
      evre: s("Evre avukatın seçimidir; dosyadan alınmaz."),
      tahsilat: l("borcluOdemesi"),
      harcIste: s(SECIM),
      harcTuru: s(SECIM),
      harcDeger: s("Dava değeri avukatın seçimidir; dosyadan alınmaz."),
    },
  },
  "kira-paketi": {
    varsayilan: "yok: dosyada kira bedelleri, kesinleşme ve temerrüt tarihleri tutulmuyor",
    alanlar: { davaTarihi: r("kiraDavaTarihi"), artisSarti: s(SECIM), vadeli: s(SECIM), faiz: s(FAIZ_TUR), faizBitis: s(GUN), kiraTuru: s(SECIM) },
  },
  // ---- Hesapla page
  bilirkisi: {
    varsayilan: "yok: dosyada bilirkişi görevlendirmesinin ücret ve karar bilgisi tutulmuyor",
    alanlar: { mod: s(SECIM), kisi: s(SECIM), merci: s("Görevlendiren merci listesi mahkeme adından güvenle eşlenemez; avukat seçer."), rapor: s(SECIM), odeme: s(SECIM), gider: l("masrafBilirkisi") },
  },
  asgari: { varsayilan: ISLEM_YOK, alanlar: {} },
  // ---- İş hukuku
  kidem: { varsayilan: IS_YOK, alanlar: {} },
  ihbar: { varsayilan: IS_YOK, alanlar: {} },
  fazlamesai: { varsayilan: IS_YOK, alanlar: { zam: s(SECIM) } },
  haftatatili: { varsayilan: IS_YOK, alanlar: {} },
  ubgt: { varsayilan: IS_YOK, alanlar: { ucretTuru: s(SECIM) } },
  yillikizin: { varsayilan: IS_YOK + "; müvekkil kaydında doğum tarihi alanı da yok", alanlar: {} },
  giydirilmis: { varsayilan: IS_YOK, alanlar: {} },
  bruttennete: { varsayilan: IS_YOK, alanlar: { ilkAy: s(SECIM), istisna: s(SECIM) } },
  nettenbrute: { varsayilan: IS_YOK, alanlar: { ilkAy: s(SECIM), istisna: s(SECIM) } },
  iseiade: { varsayilan: IS_YOK, alanlar: { baslatilmadi: s("İşverenin işe başlatıp başlatmadığı hukuki bir değerlendirmedir; dosyadan alınmaz.") } },
  kotuniyet: { varsayilan: IS_YOK, alanlar: {} },
  ayrimcilik: { varsayilan: IS_YOK, alanlar: {} },
  sendikal: { varsayilan: IS_YOK, alanlar: {} },
  destek: { varsayilan: "yok: dosyada ölenin geliri, yaşları ve destek bilgisi tutulmuyor", alanlar: { yontem: s(SECIM), karsilastir: s(SECIM), sira: s(SECIM) } },
  surekliisgoremezlik: { varsayilan: "yok: dosyada kazazedenin geliri, yaşı ve maluliyet oranı tutulmuyor", alanlar: { yontem: s(SECIM), karsilastir: s(SECIM), sira: s(SECIM) } },
  sgkrucu: { varsayilan: "yok: dosyada SGK gelirinin değeri, zarar ve kusur bilgisi tutulmuyor", alanlar: { yol: s(SECIM) } },
  // ---- Ceza
  cezabelirleme: { varsayilan: CEZA_YOK, alanlar: { tur: s(SECIM) } },
  adliparacezasi: { varsayilan: CEZA_YOK, alanlar: { islem: s(SECIM) } },
  erteleme: { varsayilan: CEZA_YOK, alanlar: { tarih: s("Karar tarihi duruşma kaydından alınmaz; ara kararlar karar tarihi değildir, avukat yazar.") } },
  davazamanasimi: { varsayilan: CEZA_YOK, alanlar: { cins: s(SECIM), yas: s(SECIM), kontrol: s(KONTROL) } },
  cezazamanasimi: { varsayilan: CEZA_YOK, alanlar: { cins: s(SECIM), yas: s(SECIM), kontrol: s(KONTROL) } },
  infaztarihleri: { varsayilan: CEZA_YOK, alanlar: { tur: s(SECIM), grup: s(SECIM), ds: s(SECIM) } },
  mahsup: { varsayilan: CEZA_YOK, alanlar: { evHapsi: s(SECIM) } },
  tekerrur: { varsayilan: CEZA_YOK, alanlar: {} },
  onodeme: { varsayilan: CEZA_YOK, alanlar: { tur: s(SECIM) } },
  // ---- Aile
  nafaka: { varsayilan: "yok: dosyada nafakanın tutarı ve artış tarihi tutulmuyor", alanlar: { endeks: s("Artış oranının dayanağı hukuki bir değerlendirmedir; dosyadan alınmaz.") } },
  katilma: { varsayilan: "yok: dosyada eşlerin mal varlığı bilgisi tutulmuyor", alanlar: { kusurlu: s(SECIM) } },
  degerartispayi: { varsayilan: "yok: dosyada malın bedeli, katkı ve değer bilgisi tutulmuyor", alanlar: {} },
  miras: { varsayilan: "yok: dosyada mirasçıların kimler olduğu ve terekenin değeri tutulmuyor", alanlar: {} },
  saklipay: { varsayilan: "yok: dosyada mirasçıların kimler olduğu, terekenin değeri ve tasarruflar tutulmuyor", alanlar: {} },
  veraset: { varsayilan: "yok: dosyada intikal eden malın değeri ve mirasçı bilgisi tutulmuyor", alanlar: { tur: s(SECIM), yakinlik: s(SECIM), sinif: s(SECIM) } },
  // ---- Kira
  kiraartisi: { varsayilan: "yok: dosyada kira bedeli ve yenileme tarihi tutulmuyor", alanlar: { kiraTuru: s(SECIM) } },
  kiratespiti: { varsayilan: "yok: dosyada kira bedeli, emsal kira ve tarihler tutulmuyor", alanlar: {} },
  kirafarki: {
    varsayilan: "yok: dosyada kira bedelleri, kesinleşme ve temerrüt tarihleri tutulmuyor",
    alanlar: { davaTarihi: r("kiraDavaTarihi"), artisSarti: s(SECIM), vadeli: s(SECIM), faiz: s(FAIZ_TUR), faizBitis: s(GUN) },
  },
  ecrimisil: { varsayilan: "yok: dosyada işgal tarihleri ve ecrimisil bedeli tutulmuyor", alanlar: {} },
  tahliye: { varsayilan: "yok: dosyada kira başlangıcı ve tahliye bildirimi tutulmuyor", alanlar: { tur: s(SECIM), kiraTuru: s(SECIM) } },
  tapuharci: { varsayilan: ISLEM_YOK, alanlar: {} },
  degerartiskazanci: { varsayilan: ISLEM_YOK, alanlar: {} },
  kamulastirma: { varsayilan: ISLEM_YOK, alanlar: { faiz: s(FAIZ_TUR), bitis: s("Faiz sonu avukatın kararıdır; dosyadan alınmaz.") } },
  // ---- Tazminat
  degerkaybi: { varsayilan: "yok: dosyada araç değerleri ve onarım bedeli tutulmuyor", alanlar: {} },
  mahrumiyet: { varsayilan: "yok: dosyada araç kullanım bilgisi ve onarım süresi tutulmuyor", alanlar: { kalem: s(SECIM) } },
  kusur: { varsayilan: "yok: dosyada zarar tutarı ve kusur oranları tutulmuyor", alanlar: {} },
  sigortalimiti: { varsayilan: "yok: dosyada zarar tutarı, kusur ve poliçe bilgisi tutulmuyor", alanlar: { limit: s(SECIM) } },
  // ---- Ticaret ve vergi
  paydevri: { varsayilan: ISLEM_YOK, alanlar: { tur: s(SECIM), yilTeyit: s(SECIM) } },
  nisap: { varsayilan: "yok: dosyada şirketin sermayesi ve toplantı bilgisi tutulmuyor", alanlar: { konu: s(SECIM) } },
  cagri: { varsayilan: "yok: dosyada şirket toplantısının tarihi tutulmuyor", alanlar: { sirket: s(SECIM), yon: s(SECIM) } },
  yedekakce: { varsayilan: "yok: dosyada şirketin kârı, sermayesi ve yedek akçesi tutulmuyor", alanlar: {} },
  sermayegider: { varsayilan: "yok: dosyada artırılan sermaye ve işlem giderleri tutulmuyor", alanlar: { damga: s("Damga vergisi istisnası avukatın kararıdır; formdaki “Damga vergisi istisnası uygulanıyor” anahtarı ile seçilir.") } },
  ceksenet: { varsayilan: "yok: dosyada çek ya da senedin tutarı ve tarihleri tutulmuyor", alanlar: { tur: s(SECIM), faiz: s(FAIZ_TUR) } },
  konkordato: { varsayilan: "yok: dosyada mühlet kararlarının tarihleri tutulmuyor", alanlar: {} },
  markapatent: { varsayilan: "yok: dosyada marka ya da patent başvurusunun bilgileri tutulmuyor", alanlar: { tur: s(SECIM) } },
  vergigecikme: { varsayilan: "yok: dosyada vergi alacağı, vade ve ödeme bilgisi tutulmuyor", alanlar: { tur: s(SECIM), odeme: s(ODEME), oranDegisti: s(SECIM) } },
  vergicezasi: {
    varsayilan: "yok: dosyada vergi ve ceza tutarları tutulmuyor",
    alanlar: { tebligat: l("tebligat"), vade: s("Ödeme vadesi hukuki bir hesaptır; dosyadan alınmaz.") },
  },
  idaridava: {
    varsayilan: "yok: dosyada böyle bir bilgi tutulmuyor",
    alanlar: { tur: s("Mahkeme türü avukatın seçimidir; dosyadan alınmaz."), tebligat: l("tebligat"), uets: s("Elektronik tebligat durumu avukatın bilgisidir; dosyadan alınmaz.") },
  },
  kdv: { varsayilan: ISLEM_YOK, alanlar: { yon: s(SECIM) } },
  serbestmeslek: { varsayilan: ISLEM_YOK, alanlar: { yon: s(SECIM), kdvVar: s(SECIM) } },
  gelirvergisi: { varsayilan: "yok: dosyada gelir vergisi matrahı tutulmuyor", alanlar: { gelirTuru: s(SECIM) } },
};
