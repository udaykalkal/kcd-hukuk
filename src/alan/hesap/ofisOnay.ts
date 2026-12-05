import { SURE_AILELERI, ailenin } from "../../cekirdek/sure/onayAilesi";
import { DIGER_HESAPLAR } from "./digerIndeks";
import { HESAP_MODULLERI } from "./dizin";
import { IS_CEZA_HESAPLARI } from "./isCezaIndeks";
import { hesapKatalogu } from "./sorguKatalog";
import { GIYDIRILMIS_ALANLARI } from "./giydirilmisEkle";
import { AAUT_DILIM, AAUT_MAKTU, ARB_DILIM, DAMGA, GIDER, HARC, ICRA_HARC, KAMU_GECIKME, TANIK } from "./usul/tablolar";

/** The office-wide settings keys: the approvals (id → who and when) and the append-only history of changes. */
export { OFIS_ONAY_ANAHTARI } from "../../cekirdek/sure/onayAilesi";
export const OFIS_ONAY_GECMIS_ANAHTARI = "ofisOnayGecmis";
export const GECMIS_SINIRI = 200;

export interface OnayKaydi {
  kim: string;
  zaman: string;
  /** One line of what was checked, when the approval came with one (the bulk import always writes it). */
  not?: string;
}
export type OnayHaritasi = Record<string, OnayKaydi>;

export interface GecmisSatiri {
  id: string;
  ne: "onay" | "geri";
  kim: string;
  zaman: string;
  /** The note of the approval, cut to its first 100 characters (the history keeps 200 lines in one cell). */
  not?: string;
}

export interface OnayKalemi {
  /** The calculator's registry id, or "sure:<family>" for a deadline-rule family. Never changes. */
  id: string;
  grup: string;
  ad: string;
  /** One line of what it works out (the registry's own words). */
  ne: string;
  /** One line: the figure or the answer the office has to give, and where it is entered. */
  kontrol: string;
  /** The Resmî tablolar tables whose figure must exist before the office can approve; empty when none. */
  rakam: readonly string[];
  /** A package (20-K-15): the calculators it is made of; it can be approved only when each of them is approved. */
  parcalar?: readonly string[];
}

/**
 * Release 2.20 changed what these calculators print or ask (20-K-15): an approval given BEFORE `gun` does not count for them.
 * `ne` is the reason shown ("2.20'de hesap değişti: <ne>"). Data: the day is the first day an approval of the changed calculator counts.
 */
export const DEGISEN_GUN = "2026-12-02"; // yil-izinli: the first day an approval of a calculator changed in release 2.20 counts (data)
/** The first day an approval of a calculator changed in release 2.22 counts: the day 2.22 is published (data; set it to the publish day). */
export const DEGISEN_GUN_2_22 = "2026-12-03"; // yil-izinli: data, see the line above
const GIYD = "aylık giydirilmiş ücret için isteğe bağlı ekleme alanı";
const DAMGA_GUNU = "damga vergisi ve SGK tavanı ücretin ait olduğu günün tarifesinden okunur";

/** What changed, in which release, and the first day an approval of the changed calculator counts. */
export interface DegisenHesap {
  ne: string;
  /** "2.20" or "2.22": the release that changed it, for the sentence shown. */
  surum: string;
  gun: string;
}
const v20 = (ne: string): DegisenHesap => ({ ne, surum: "2.20", gun: DEGISEN_GUN });
const v222 = (ne: string): DegisenHesap => ({ ne, surum: "2.22", gun: DEGISEN_GUN_2_22 });
export const DEGISEN_HESAPLAR: Readonly<Record<string, DegisenHesap>> = {
  "icra-dosya": v222("her tahsilatın tahsil harcı kendi gününün oranıyla hesaplanır"),
  "icra-vekalet": v20("tarife günü hukuki yardımın tamamlandığı gün"),
  vekalet: v20("tarife günü karar günü"),
  "karsi-vekalet": v20("tarife günü karar günü"),
  mahsup: v20("ev hapsi günleri ayrı sorulur, iki gün bir sayılır (CMK m.109/6)"),
  erteleme: v20("12 yaş altı için cevap veriliyor (TCK m.31/1)"),
  sermayegider: v20("damga vergisi istisnası seçilebiliyor"),
  miras: v20("üçüncü zümre için büyük ana-baba satırları sorulur"),
  saklipay: v20("üçüncü zümre için büyük ana-baba satırları sorulur"),
  ...Object.fromEntries(GIYDIRILMIS_ALANLARI.map((x) => [x.id, v20(GIYD)])),
  // 2.22 (R-4, D6): the stamp-duty rate and the SGK ceiling follow the wage period, not the day the button is pressed
  kidem: v222(DAMGA_GUNU),
  ihbar: v222(DAMGA_GUNU),
  iseiade: v222(DAMGA_GUNU),
  kotuniyet: v222(DAMGA_GUNU),
  ayrimcilik: v222(DAMGA_GUNU),
  sendikal: v222(DAMGA_GUNU),
  bruttennete: v222("SGK tavanı ve damga vergisi bordro yılının ayından okunur"),
  nettenbrute: v222("SGK tavanı ve damga vergisi bordro yılının ayından okunur"),
};

/** The calculators each package is made of (its parts run through `hesapSonucu`). */
export const PAKET_PARCALARI: Readonly<Record<string, readonly string[]>> = {
  "iscilik-paketi": ["giydirilmis", "kidem", "ihbar", "yillikizin", "fazlamesai", "haftatatili", "ubgt", "harc", "gider", "vekalet"],
  "icra-paketi": ["icra-dosya", "icra-vekalet", "harc"],
  "kira-paketi": ["kiraartisi", "kirafarki"],
};

/** The fields of law in the order of the Hesapla index; the deadline rules come last. */
export const ONAY_GRUPLARI = ["Paketler", "Usul ve genel", "İcra ve iflas", "İş hukuku", "Ceza", "Aile ve miras", "Kira ve taşınmaz", "Tazminat", "Ticaret", "Vergi ve idare", "Süre hesabı"] as const;

const GENEL = "Programın gösterdiği çalışılmış örneği, elinizdeki gerçek bir hesapla ya da kanun metniyle karşılaştırın.";
const AAUT_KONTROL = "Yeni AAÜT'nin maktu tutarlarını ve nispi dilimlerini Resmî tablolar'a girin; çıkan ücreti Resmî Gazete'deki tarifeyle karşılaştırın.";

/** What the office checks, by calculator; a calculator not listed here uses the general line. */
const KONTROL: Record<string, string> = {
  sgkrucu: "5510 m.21 kapsamındaki işveren ve üçüncü kişi için ayrı cetvel kurun. PSD tavanını, kusuru ve tahsilatı dosya belgeleriyle karşılaştırın.",
  paydevri: "İki yılın dolduğu gün ve ertesi gün için ayrı örnek kurun. Ücret dışı tarife, endeks, kalan istisna ve giderleri devir yılına göre karşılaştırın.",
  asgari: "Ücret değişiminden önceki ve sonraki günleri ayrı hesaplayın. Brüt tutarı ilgili dönemin ÇSGB yayınıyla karşılaştırın.",
  bilirkisi: "Görevlendirme tarihini, tarifeyi, varsa merci kararını ve gider belgelerini kontrol edin.",
  vekalet: AAUT_KONTROL,
  "karsi-vekalet": AAUT_KONTROL,
  "icra-vekalet": AAUT_KONTROL,
  harc: "Başvurma harcının üç satırını (sulh hukuk, asliye, bölge adliye ve Yargıtay), nispi oranı (binde 68,31 = 6,831), maktu, istinaf ve temyiz harcını Resmî tablolar'a yazın; yetkili tarife ekiyle karşılaştırın. Peşin harç dörtte bir, ölüm ve cismani zararda yirmide bir hesaplanır; onay kutusunu bilerek işaretleyin.",
  gider: "PTT tebligat ücretini ve 'diğer iş ve işlemler' tutarını (28.10.2025: 530 TL) Resmî tablolar'a yazın; formül 5 × taraf sayısı × PTT ücreti + diğer işlemler. Tarife her Ekim'de yenilenir; Resmî Gazete'den yeni tarifeyi kontrol edin.",
  tanik: "Günlük ücretin alt ve üst sınırını (130 - 200 TL) Resmî tablolar'a yazın; hâkim bu aralıkta belirler. Yol, konaklama ve beslenme gerçek gider olarak yazılır, kilometre tutarı yoktur. Yeni yıl tarifesini Resmî Gazete'den kontrol edin.",
  "arabuluculuk-dilimli": "Dilim yüzdelerini, 9.000 TL ve 13.000 TL (ticari, ortaklığın giderilmesi) asgari tutarlarını ve anlaşma olmayan durumda uyuşmazlık türüne göre Birinci Kısım tutarlarını Resmî tablolar'a tarifenin ekinden yazın. Ek saat bu hesapta yok.",
  "tahsil-harci": "Üç evrenin tahsil harcı oranını (4,55 / 9,10 / 11,38) Resmî tablolar'a yazın; cezaevi harcı borçluya yüklenmez, bu hesapta yoktur.",
  "icra-dosya": "Tahsil harcı oranlarını, başvurma harcını ve peşin harç oranını (binde 5 = 0,5) Resmî tablolar'a yazın; borçlunun toplam borcunu icra dairesinin dökümüyle karşılaştırın. Cezaevi harcı borca eklenmez.",
  damga: "Sözleşme, karar (binde 9,48 = 0,948) ve ihale kararı (binde 5,69 = 0,569) oranlarını ve yıllık azami tutarı Resmî tablolar'a yazın; DVK (1) sayılı tabloyla karşılaştırın. Kira, taahhütname, beyanname bu hesapta yok.",
  ihale: "Birinci ve ikinci artırmanın asgari bedelini İİK 114 (16.07.2026 değişikliği) metniyle karşılaştırın; ihale kararı damga oranını Resmî tablolar'a yazın.",
  "kamu-gecikme": "2026 gecikme zammı aylık oranını ve hangi tarihten geçerli olduğunu Resmî tablolar'a girin; bir tahsilat makbuzuyla kuruşu karşılaştırın.",
  vergigecikme: "2026 aylık oranı ve geçerlilik tarihini Resmî tablolar'a girin; günlük oranın 6 ondalığa yuvarlanıp yuvarlanmadığını gerçek bir makbuzla doğrulayın.",
  kidem: "Kıdem tazminatı tavanını dönemiyle (başlangıç ve bitiş günü) Resmî tablolar'a girin (genelge ya da Resmî Gazete'den).",
  ihbar: "Tam 1,5 yıllık hizmette program 6 hafta alır (4857 m.17 düz okunuş); Bakanlık SSS 4 hafta diyor. Büro uygulamanız farklıysa not edin.",
  fazlamesai: "Saatlik ücret böleni 225 ve aylık gün sayısı 30'u Yargıtay uygulamasıyla doğrulayın.",
  haftatatili: "Hafta tatili ve UBGT ücretinde '+1 gün / 2 gün' ayrımını (İş Kanunu m.47) doğrulayın.",
  ubgt: "Ücret türü seçimi: aylık ücretlide +1 gün (varsayılan), günlük ya da saatlik ücretlide +2 gün. Büronun bordro uygulamasıyla karşılaştırın.",
  destek: "Varsayılan yöntem Yargıtay yöntemidir (ilk yıl iskontosuz); yıl sonu yöntemi seçilebilir. Mahkemenizin kabul ettiği yaşam tablosunu, teknik faiz ve artış oranını yazın; SGK mahsup sırası alandan seçilir.",
  surekliisgoremezlik: "Yaşam tablosu ve teknik faiz oranını, bilirkişi raporlarında kullanılanla karşılaştırın.",
  infaztarihleri: "Yıl ve ay sayımı (takvim mi, 30 günlük ay mı), tahliye günü ve 4.6.2025 sınırının hangi suç ve tarihlere uygulandığını gerçek bir infaz cetveliyle doğrulayın.",
  sigortalimiti: "SEDDK metnine göre 2026 limitleri yürürlükteki tüm poliçelere uygulanır; hesap tabloya girilen 2026 limitini kullanır. Kaza başına sakatlanma ve ölüm limiti tek ikincil kaynaktan geliyor (düşük güven): ofis girer ve poliçeyle doğrular.",
  veraset: "Ana, baba, eş, çocuk arasındaki bağışta oranların yarısı alınır (VİVK m.16): ekrandaki ilişki seçimini kontrol edin. Dört üst sınırı TOPLAMLI olarak (3.000.000, 10.000.000, 25.000.000, 55.000.000) ve beş oranı Resmî tablolar'a girin; önce borç, sonra istisna sırasını doğrulayın.",
  kdv: "Genel ve indirimli KDV oranlarını Resmî tablolar'a girin; tevkifat oranını ve fatura alt sınırını büronun alışkanlığına göre doğrulayın.",
  serbestmeslek: "Serbest meslek stopaj oranını Resmî tablolar'a girin; KDV tevkifat oranını (örnek 5/10) ve fatura alt sınırını doğrulayın.",
  gelirvergisi: "Gelir vergisi dilimlerini ve oranlarını Resmî tablolar'a İKİ tarife olarak girin: ücret dışı (serbest meslek, kira, değer artışı; 2026 üçüncü sınır 1.000.000) ve ücret (1.500.000). Yıl değişince ikisini de güncelleyin.",
};

/** The Resmî tablolar tables a calculator cannot be approved without. */
const RAKAM: Record<string, readonly string[]> = {
  asgari: ["asgari-ucret"],
  bilirkisi: ["bilirkisi"],
  paydevri: ["gelir-vergisi-ucret-disi", "deger-artis-istisna"],
  vekalet: [AAUT_MAKTU, AAUT_DILIM],
  "karsi-vekalet": [AAUT_MAKTU, AAUT_DILIM],
  "icra-vekalet": [AAUT_MAKTU, AAUT_DILIM],
  harc: [HARC],
  gider: [GIDER],
  tanik: [TANIK],
  "icra-dosya": [ICRA_HARC],
  "arabuluculuk-dilimli": [ARB_DILIM],
  "tahsil-harci": [ICRA_HARC],
  damga: [DAMGA],
  "kamu-gecikme": [KAMU_GECIKME],
  vergigecikme: ["gecikme-zammi"],
  kidem: ["kidem-tavani"],
  veraset: ["veraset-tarifesi"],
  kdv: ["kdv-oranlari"],
  serbestmeslek: ["stopaj-oranlari", "kdv-oranlari"],
  gelirvergisi: ["gelir-vergisi", "gelir-vergisi-ucret-disi"],
};

const SURE_KONTROL: Record<string, string> = {
  "sure:hmk": "Aşağıdaki süre kurallarının gün/hafta sayısını ve adli tatil uygulamasını HMK'dan doğrulayın.",
  "sure:iik": "İİK m.363 ve m.364 süresi 7499 sayılı Kanundan beri iki haftadır. İİK istinafta program ihtiyat için tebliğden sonraki 10. günü güvenli gün gösterir; büronun bunu uygulayacağını doğrulayın.",
  "sure:iyuk": "İdari yargı sürelerini (dava, istinaf, temyiz, ivedi) güncel İYUK metninden doğrulayın.",
  "sure:cmk": "CMK istinaf, temyiz ve itiraz sürelerini güncel metinden doğrulayın.",
  "sure:diger": "İşe iade, işe başlatma, AYM bireysel başvuru ve TBK m.315 sürelerini doğrulayın.",
};

/** One row per calculator and per deadline-rule family, grouped as in Hesapla. */
export function onayKalemleri(): OnayKalemi[] {
  const hesaplar: OnayKalemi[] = [...HESAP_MODULLERI, ...IS_CEZA_HESAPLARI, ...DIGER_HESAPLAR,
    {id:"bilirkisi",grup:"Usul ve genel",ad:"Bilirkişi ücreti",ne:"Görevlendirme tarihindeki tarife ve belgeli gider veya özel çalışma tahmini."},
    {id:"asgari",grup:"İş hukuku",ad:"Asgari ücret",ne:"Belirli tarihteki aylık brüt asgari ücretle karşılaştırma."}
  ].map((h) => ({
    id: h.id,
    grup: h.grup,
    ad: h.ad,
    ne: h.ne,
    kontrol: KONTROL[h.id] ?? GENEL,
    rakam: RAKAM[h.id] ?? [],
  }));
  const paketler: OnayKalemi[] = hesapKatalogu().filter((h) => h.paket).map((h) => {
    const parcalar = PAKET_PARCALARI[h.id] ?? [];
    const rakam = [...new Set(parcalar.flatMap((p) => RAKAM[p] ?? []))];
    return { id: h.id, grup: "Paketler", ad: h.ad, ne: h.ne, kontrol: "Paketin her satırını ayrı hesapla karşılaştırın; toplamı elle toplayın. Paket, parçaları onaylanmadan onaylanamaz.", rakam, parcalar };
  });
  const sure: OnayKalemi[] = SURE_AILELERI.map((a) => ({
    id: a.id,
    grup: "Süre hesabı",
    ad: a.ad,
    ne: ailenin(a).map((k) => k.ad).join(" · "),
    kontrol: SURE_KONTROL[a.id] ?? GENEL,
    rakam: [],
  }));
  sure.push({ id: "sure:tatil", grup: "Süre hesabı", ad: "Resmî tatil günleri (2029 sonrası)", ne: "Süre sayımında atlanan resmî ve dini tatiller", kontrol: "Kurban Bayramı 2030'u (13 - 16 Nisan, arife 12 Nisan) Diyanet takvimi yayımlanınca doğrulayın.", rakam: [] });
  const sira = (g: string): number => ONAY_GRUPLARI.indexOf(g as (typeof ONAY_GRUPLARI)[number]);
  return [...hesaplar, ...paketler, ...sure].map((k, i) => ({ k, i })).sort((a, b) => sira(a.k.grup) - sira(b.k.grup) || a.i - b.i).map((x) => x.k);
}

const nesne = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

/** The stored map, keeping only well-formed entries. */
export function onayHaritasi(ham: unknown): OnayHaritasi {
  const c: OnayHaritasi = {};
  if (!nesne(ham)) return c;
  for (const [id, v] of Object.entries(ham)) if (nesne(v) && typeof v.kim === "string" && v.kim !== "" && typeof v.zaman === "string" && v.zaman !== "") c[id] = { kim: v.kim, zaman: v.zaman, ...(typeof v.not === "string" && v.not !== "" ? { not: v.not } : {}) };
  return c;
}

/** The stored history, newest first, at most 200. */
export function gecmisOku(ham: unknown): GecmisSatiri[] {
  if (!Array.isArray(ham)) return [];
  const l = ham.flatMap((x): GecmisSatiri[] => (nesne(x) && typeof x.id === "string" && (x.ne === "onay" || x.ne === "geri") && typeof x.kim === "string" && typeof x.zaman === "string" ? [{ id: x.id, ne: x.ne, kim: x.kim, zaman: x.zaman, ...(typeof x.not === "string" && x.not !== "" ? { not: x.not } : {}) }] : []));
  return l.slice(-GECMIS_SINIRI).reverse();
}

/**
 * Is the calculator approved NOW? An approval of a calculator changed in release 2.20 that was given before `DEGISEN_GUN` does
 * not count (the calculator shows "Ofis onayı bekliyor" again).
 */
export const onaylandiMi = (h: OnayHaritasi, id: string): boolean => {
  if (!Object.prototype.hasOwnProperty.call(h, id)) return false;
  const d = DEGISEN_HESAPLAR[id];
  return !(d && istanbulGunu(h[id]?.zaman ?? "") < d.gun);
};

/** The day (ISO) of a stored time in Istanbul: an approval at 01:00 on 02.12 Istanbul time is stored as 01.12 22:00 UTC and belongs to 02.12. */
export function istanbulGunu(zaman: string): string {
  if (/(?:Z|[+-]\d{2}:?\d{2})$/.test(zaman)) {
    const t = Date.parse(zaman);
    if (!Number.isNaN(t)) return new Date(t + 3 * 3_600_000).toISOString().slice(0, 10);
  }
  return zaman.slice(0, 10);
}

/** The reason a once-approved calculator waits again ("2.20'de hesap değişti: …"), or null. */
export function eskiOnayNedeni(h: OnayHaritasi, id: string): string | null {
  const d = DEGISEN_HESAPLAR[id];
  return Object.prototype.hasOwnProperty.call(h, id) && !onaylandiMi(h, id) ? `${d?.surum ?? "2.20"}'de hesap değişti: ${d?.ne ?? ""}` : null;
}

/** The parts of a package that are not approved (empty for a calculator, or when all are). */
export const onaysizParcalar = (k: OnayKalemi, h: OnayHaritasi): string[] => (k.parcalar ?? []).filter((p) => !onaylandiMi(h, p));

/** The tables of the row that hold no figure yet; empty means the office can approve. `var_` says whether a table has its figures. */
export function eksikRakamlar(k: OnayKalemi, var_: (tablo: string) => boolean): string[] {
  return k.rakam.filter((t) => !var_(t));
}

const kucuk = (s: string): string => s.toLocaleLowerCase("tr");

export function suz(l: readonly OnayKalemi[], h: OnayHaritasi, o: { sorgu: string; yalnizBekleyen: boolean }): OnayKalemi[] {
  const q = kucuk(o.sorgu.trim());
  return l.filter((k) => (!o.yalnizBekleyen || !onaylandiMi(h, k.id)) && (!q || kucuk(`${k.ad} ${k.grup} ${k.kontrol} ${k.ne}`).includes(q)));
}

export function sayilar(l: readonly OnayKalemi[], h: OnayHaritasi): { onayli: number; bekleyen: number } {
  const onayli = l.filter((k) => onaylandiMi(h, k.id)).length;
  return { onayli, bekleyen: l.length - onayli };
}
