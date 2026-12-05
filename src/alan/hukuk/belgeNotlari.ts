import { katla } from "../../cekirdek/katla";
import { BELGE_TURLERI_TUMU, belgeTuruBul } from "../belge/belgeTurleri";

/**
 * Notes about one kind of paper (a suretyship, a release, a settlement offer…) given to the model only when the paper being asked
 * for is that kind (decision D5): they used to be long lines in the general drafting instructions. These are exactly the rows B1 to B22
 * of the list waiting for a lawyer's yes; a row nobody has confirmed is still passed, marked "(doğrulanacak)". Pure.
 */

export interface BelgeNotu {
  id: string;
  /** The kind of paper the note concerns, in words. */
  tur: string;
  /** Words in the lawyer's request that call the note (Turkish letters optional). */
  anahtarSozler: readonly string[];
  /** Words that, when in the request, take the place of the note's own words ("ihtiyati haciz" is not a plain attachment request). */
  haric?: readonly string[];
  /** Kinds of paper (`BelgeTuruNo`) for which the note is given whatever the request says. */
  turler?: readonly string[];
  /** The note needs both a kind (`turler`) and a word (`anahtarSozler`). */
  ikisiBirden?: boolean;
  /** The note is also called by the file: its kind and the client's side. */
  baglamda?: { dosyaTurleri: readonly string[]; siftaylar: readonly string[] };
  not: string;
  kaynak: string;
  avukatOnayi: string | null;
}

/** What the caller knows of the file; only B9 looks at it. */
export interface NotBaglami {
  dosyaTuru?: string;
  sifat?: string;
}

const DILEKCELER = ["dava-dilekcesi", "cevap-dilekcesi", "beyan-dilekcesi", "itiraz-dilekcesi"] as const;

export const BELGE_NOTLARI: readonly BelgeNotu[] = [
  {
    id: "B1",
    tur: "Kefalet",
    anahtarSozler: ["kefalet", "kefil", "kefaletname"],
    not: "Kefalet sözleşmesinde azami tutar, kefalet tarihi ve “müteselsil” ibaresi kefilin kendi el yazısıyla yazılmalıdır; metni buna göre kur ve bunu belgenin altındaki kontrol bölümünde avukata hatırlat.",
    kaynak: "TBK m.583",
    avukatOnayi: null,
  },
  {
    id: "B2",
    tur: "İşçi ibranamesi",
    anahtarSozler: ["isci ibranamesi", "ibraname", "ibra belgesi"],
    not: "İşçi ibranamesinde fesihten en az bir ay geçmiş olmalı, her alacak kalemi tek tek yazılmalı ve ödeme banka yoluyla tam olarak yapılmalıdır.",
    kaynak: "TBK m.420",
    avukatOnayi: null,
  },
  {
    id: "B3",
    tur: "Sulh, feragat, kabul, ibra",
    anahtarSozler: ["sulh", "feragat", "kabul beyani", "davayi kabul", "ibra"],
    not: "Sulh, feragat, kabul ve ibra için vekâletnamede özel yetki bulunmalıdır; bunu belgenin altındaki kontrol bölümünde avukata hatırlat.",
    kaynak: "HMK m.74",
    avukatOnayi: null,
  },
  {
    id: "B4",
    tur: "Karşı tarafa sulh ya da ödeme teklifi",
    anahtarSozler: ["sulh", "odeme teklifi", "teklif mektubu", "uzlasma teklifi", "sulh teklifi"],
    not: "Karşı tarafa yöneltilen teklifte müvekkili koruyan kayıtları yaz: teklif meslek kuralları ve sulh görüşmeleri kapsamında gizlidir; hiçbir biçimde ikrar sayılmaz; kabul edilmezse delil olarak ileri sürülemez; belirli bir son tarihe kadar yazılı kabul şartına bağlıdır; kabul edilmezse tüm haklar saklıdır.",
    kaynak: "Avukatlık Meslek Kuralları; uygulama",
    avukatOnayi: null,
  },
  {
    id: "B5",
    tur: "Uzlaşma tutanağı",
    anahtarSozler: ["uzlasma tutanagi", "35/a", "35a"],
    not: "Avukatlar ve taraflarca imzalanan uzlaşma tutanağı mahkeme kararı gücündedir; tutanağı buna uygun düzenle.",
    kaynak: "Avukatlık Kanunu m.35/A",
    avukatOnayi: null,
  },
  {
    id: "B6",
    tur: "Yetki sözleşmesi",
    anahtarSozler: ["yetki sozlesmesi", "yetki anlasmasi", "yetki sarti"],
    not: "Yetki sözleşmesi yalnız tacirler ya da kamu tüzel kişileri arasında geçerlidir.",
    kaynak: "HMK m.17",
    avukatOnayi: null,
  },
  {
    id: "B7",
    tur: "Taşınmaz satış vaadi, kat karşılığı inşaat",
    anahtarSozler: ["satis vaadi", "tasinmaz satis", "tasinmaz devri", "kat karsiligi", "arsa payi karsiligi", "insaat sozlesmesi"],
    not: "Taşınmaz satış vaadi ve kat karşılığı inşaat sözleşmesi noterde resmî şekilde yapılmalıdır; metni ve kontrol bölümünü buna göre kur.",
    kaynak: "TMK m.706, TBK m.237, Noterlik Kanunu m.60 ve m.89",
    avukatOnayi: null,
  },
  {
    id: "B8",
    tur: "Dava dilekçesi (işçilik, ticari para alacağı, tüketici ve kira uyuşmazlıkları)",
    turler: ["dava-dilekcesi"],
    ikisiBirden: true,
    anahtarSozler: ["isci", "isyeri", "ise iade", "kidem", "ihbar tazminat", "fazla mesai", "ticari", "tuketici", "kira", "tahliye"],
    not: "Bu uyuşmazlıklarda arabuluculuk dava şartıdır; dilekçede arabuluculuk son tutanağına yer ver ve dosyada bulunması gerektiğini avukata hatırlat.",
    kaynak: "7036 sayılı Kanun m.3; TTK m.5/A; 6502 sayılı Kanun m.73/A; 6325 sayılı Kanun m.18/B",
    avukatOnayi: null,
  },
  {
    id: "B9",
    tur: "Ceza dosyasında müvekkil şüpheli ya da sanık",
    anahtarSozler: ["mudafi", "mudafii"],
    baglamda: { dosyaTurleri: ["sorusturma"], siftaylar: ["supheli", "sanik"] },
    not: "Müvekkil şüpheli ya da sanık ise avukat “müdafii” olarak anılır, “vekili” olarak değil.",
    kaynak: "CMK m.2",
    avukatOnayi: null,
  },
  {
    id: "B10",
    tur: "Deliller bölümü",
    turler: DILEKCELER,
    anahtarSozler: ["deliller", "delil listesi", "hukuki deliller"],
    not: "“Yemin” delilini yalnız avukat istemişse yaz; çıplak bir “sair deliller” listesi yazma, her delilin neyi ispatlayacağını belirt.",
    kaynak: "HMK m.194; uygulama",
    avukatOnayi: null,
  },
  {
    id: "B11",
    tur: "Mazeret dilekçesi",
    anahtarSozler: ["mazeret"],
    not: "Duruşma gününü ve saatini, özrün ne olduğunu ve dayanağı belgeyi açıkça yaz; yeni duruşma günü iste. Geçerli özrü olmadan gelmeyen tarafın yokluğunda devam edilebilir ya da dosya işlemden kaldırılır; işlemden kaldırılan dava üç ay içinde yenilenmezse açılmamış sayılır.",
    kaynak: "HMK m.147 ve m.150",
    avukatOnayi: null,
  },
  {
    id: "B12",
    tur: "Islah dilekçesi",
    anahtarSozler: ["islah"],
    not: "Islah aynı davada bir kez yapılır ve tahkikat sona erinceye kadar mümkündür. Davanın tamamen ıslahında bildirimden itibaren bir hafta içinde yeni dava dilekçesi verilmelidir; hâkimin belirleyeceği teminat bir hafta içinde yatırılmazsa ıslah yapılmamış sayılır. Davanın tamamını ıslah için vekâletnamede özel yetki gerekir; artırılan istemin harcını kontrol bölümünde avukata hatırlat.",
    kaynak: "HMK m.74 ve m.176-180",
    avukatOnayi: null,
  },
  {
    id: "B13",
    tur: "Cevaba cevap ve ikinci cevap dilekçesi",
    anahtarSozler: ["cevaba cevap", "ikinci cevap", "replik", "duplik"],
    not: "Yazılı yargılamada cevaba cevap, cevap dilekçesinin tebliğinden; ikinci cevap, cevaba cevabın tebliğinden itibaren iki hafta içinde verilir. İddia ve savunma bu dilekçelerle serbestçe genişletilebilir, sonrasında genişletilemez. Basit yargılama usulünde bu dilekçeler verilemez; dosyanın usulünü kontrol bölümünde avukata sor.",
    kaynak: "HMK m.136, m.141, m.317 ve m.319",
    avukatOnayi: null,
  },
  {
    id: "B14",
    tur: "İhtiyati tedbir talebi",
    anahtarSozler: ["ihtiyati tedbir"],
    not: "Tedbir sebebini ve türünü açıkça belirt, esas bakımından haklılığı yaklaşık olarak ispatla ve teminatı ya da teminat alınmaması isteminin gerekçesini yaz. Karar tefhim veya tebliğden itibaren bir hafta içinde uygulatılmalıdır; dava açılmadan alınmışsa uygulama talebinden itibaren iki hafta içinde esas dava açılmalıdır (dava şartı arabuluculukta büroya başvurudan son tutanağa kadar bu süre işlemez).",
    kaynak: "HMK m.389-397; 6325 sayılı Kanun m.18/A",
    avukatOnayi: null,
  },
  {
    id: "B15",
    tur: "İhtiyati haciz talebi",
    anahtarSozler: ["ihtiyati haciz"],
    not: "Alacağın rehinle temin edilmemiş ve vadesi gelmiş bir para borcu olduğunu (vadesi gelmemişse kanundaki hâli) ve alacağı delilleriyle göster; teminatı belirt (alacak ilama dayanıyorsa teminat aranmaz). Karar tarihinden itibaren on gün içinde infaz istenmelidir; takip ya da dava yoksa haczin uygulanmasından (yoklukta ise tutanağın tebliğinden) itibaren yedi gün içinde takip talebinde bulunulmalı ya da dava açılmalıdır.",
    kaynak: "İİK m.257-264",
    avukatOnayi: null,
  },
  {
    id: "B16",
    tur: "Feragat, kabul ve sulh",
    anahtarSozler: ["feragat", "davayi kabul", "kabul beyani", "sulh dilekcesi", "sulh protokolu", "sulh sozlesmesi"],
    not: "Feragat ve kabul kayıtsız şartsız olmalı, kısmi ise vazgeçilen ya da kabul edilen kısım açıkça gösterilmelidir; kabul ve sulh yalnız tarafların serbestçe tasarruf edebileceği davalarda mümkündür. Sulh şarta bağlanabilir ve hüküm kesinleşinceye kadar yapılabilir. Üçü de kesin hüküm gibi sonuç doğurur; metni buna göre açık kur.",
    kaynak: "HMK m.307-315",
    avukatOnayi: null,
  },
  {
    id: "B17",
    tur: "İcra: haciz talebi",
    anahtarSozler: ["haciz talebi", "haciz talep", "haciz istemi"],
    haric: ["ihtiyati haciz"],
    not: "Haciz isteme hakkı ödeme emrinin tebliğinden itibaren bir yıl geçmekle düşer (itiraz, dava ve taksit sözleşmesinde geçen süre sayılmaz); tebliğ tarihini ve takibin kesinleşmesini yaz.",
    kaynak: "İİK m.78",
    avukatOnayi: null,
  },
  {
    id: "B18",
    tur: "İcra: satış talebi",
    anahtarSozler: ["satis talebi", "satis istemi", "satisini talep"],
    not: "Satış hacizden itibaren bir yıl içinde istenir; kıymet takdiri ve satış giderlerinin tamamı (sicile kayıtlı motorlu araçta muhafaza gideri ve talebi de) talep ile birlikte peşin yatırılmazsa satış istenmemiş sayılır.",
    kaynak: "İİK m.106",
    avukatOnayi: null,
  },
  {
    id: "B19",
    tur: "Kıymet takdirine itiraz",
    anahtarSozler: ["kiymet takdir"],
    not: "Raporun tebliğinden itibaren yedi gün içinde, raporu düzenleten icra dairesinin bulunduğu yer icra mahkemesine şikâyet edilir; şikâyet tarihinden itibaren yedi gün içinde gerekli masraf ve ücret yatırılmazsa şikâyet kesin olarak reddedilir. İki tarihi kontrol bölümünde avukata hatırlat.",
    kaynak: "İİK m.128/a",
    avukatOnayi: null,
  },
  {
    id: "B20",
    tur: "Arabuluculuk başvurusu",
    anahtarSozler: ["arabuluculuk basvuru", "arabulucuya basvuru", "arabuluculuk talebi"],
    not: "Dava şartı arabuluculukta başvuru, yetkili mahkemenin bulunduğu yer arabuluculuk bürosuna (büro yoksa görevli yazı işleri müdürlüğüne) yapılır; tarafların elde bulunan iletişim bilgilerini yaz. Büroya başvurudan son tutanağa kadar zamanaşımı durur ve hak düşürücü süre işlemez. Vekilin başvurabilmesi için vekâletnamede özel yetki gerekir.",
    kaynak: "6325 sayılı Kanun m.18/A; HMK m.74",
    avukatOnayi: null,
  },
  {
    id: "B21",
    tur: "Arabuluculuk anlaşma belgesi",
    anahtarSozler: ["anlasma belgesi", "arabuluculuk anlasma"],
    not: "Anlaşmanın kapsamını tek tek yaz. Belgeyi taraflar ve arabulucu imzalar; taraflar, avukatları ve arabulucunun (ticari uyuşmazlıkta avukatlar ve arabulucunun) birlikte imzaladığı belge, kanunun icra edilebilirlik şerhini zorunlu tuttuğu hâller dışında ilam niteliğindedir; kira, ortaklığın giderilmesi, kat mülkiyeti ve komşu hakkı uyuşmazlıklarında şerh zorunludur. Üzerinde anlaşılan hususlarda dava açılamaz.",
    kaynak: "6325 sayılı Kanun m.18 ve m.18/B",
    avukatOnayi: null,
  },
  {
    id: "B22",
    tur: "Yetki belgesi",
    anahtarSozler: ["yetki belgesi"],
    not: "Yetki belgesi yalnız başkasını tevkil yetkisi veren vekâletnameler için düzenlenebilir ve vekâletname hükmündedir; dayanak vekâletnameyi (noter, tarih, yevmiye numarası), yetki veren ve verilen avukatı ve kapsamı yaz.",
    kaynak: "Avukatlık Kanunu m.56; HMK m.74",
    avukatOnayi: null,
  },
];

/** True when the folded text holds the folded word as the start of a word. */
const sozVar = (katli: string, soz: string): boolean => new RegExp(`(?<![a-z0-9])${katla(soz).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}`).test(katli);

/** Resolves the paper kind (`BelgeTuruNo`) from an id/template name (extension stripped) or strictly from request words (2.35 Y2). */
function belgeTuruCoz(soru: string, tur: string): string {
  const taban = tur.trim().replace(/\.(?:docx?|udf|pdf|txt|rtf|odt)$/i, "").trim();
  if (taban) {
    const kTaban = katla(taban);
    const bulunan = belgeTuruBul(taban) ?? BELGE_TURLERI_TUMU.find((t) => katla(t.ad) === kTaban);
    if (bulunan) return bulunan.id;
  }
  const k = katla(soru);
  if (/(?<![a-z])cevap\s+dilekcesi(?![a-z])/.test(k) || /(?<![a-z])dava\s+dilekcesine\s+(?:karsi\s+)?cevap(?![a-z])/.test(k)) return "cevap-dilekcesi";
  if (/(?<![a-z])beyan\s+dilekcesi(?![a-z])/.test(k)) return "beyan-dilekcesi";
  if (/(?<![a-z])itiraz\s+dilekcesi(?![a-z])/.test(k)) return "itiraz-dilekcesi";
  if (/(?<![a-z])dava\s+dilekcesi(?![a-z])/.test(k)) return "dava-dilekcesi";
  return "";
}

/** The rows a request calls, in the order of the list. `soru` is what the lawyer wrote, `tur` the kind of paper (`BelgeTuruNo`, template name, or empty). */
export function belgeNotlariSatirlari(soru: string, tur: string, baglam?: NotBaglami, satirlar: readonly BelgeNotu[] = BELGE_NOTLARI): BelgeNotu[] {
  const k = katla(soru);
  const cozulenTur = belgeTuruCoz(soru, tur);
  return satirlar.filter((n) => {
    const turde = cozulenTur !== "" && (n.turler ?? []).includes(cozulenTur);
    const aranan = (n.haric ?? []).reduce((m, s) => m.split(katla(s)).join(" "), k);
    const sozde = n.anahtarSozler.some((s) => sozVar(aranan, s));
    if (n.ikisiBirden) return turde && sozde;
    if (turde || sozde) return true;
    if (n.baglamda && baglam?.dosyaTuru && baglam.sifat) {
      return n.baglamda.dosyaTurleri.includes(katla(baglam.dosyaTuru)) && n.baglamda.siftaylar.includes(katla(baglam.sifat));
    }
    return false;
  });
}

/**
 * The notes that fit a request, each as one line for the model: the kind of paper, the note and its source; a row no lawyer has
 * confirmed ends with "(doğrulanacak)". The result goes into `Istek.belgeNotlari`.
 */
export function belgeNotlariSec(soru: string, tur: string, baglam?: NotBaglami, satirlar: readonly BelgeNotu[] = BELGE_NOTLARI): string[] {
  return belgeNotlariSatirlari(soru, tur, baglam, satirlar).map((n) => `${n.tur}: ${n.not} (${n.kaynak})${n.avukatOnayi?.trim() ? "" : " (doğrulanacak)"}`);
}
