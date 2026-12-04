import { zincirGerekliMi, type KullaniciIsi } from "./zincirKurali";

/**
 * One function decides every turn (02-ASISTAN.md section 5). Pure. Every door (the Asistan page, the file panel, the document
 * window, the selection bubble, the summary card, the client report, a protected template) calls it and only draws what it returns.
 */

export type TurIs = KullaniciIsi;
export type TurYeri = "sayfa" | "dosya" | "belge" | "secimBalonu" | "ozetKart" | "muvekkilRaporu" | "korunanSablon";
export type YanitHedefi = "konusma" | "belgeKarti" | "imlec" | "secim" | "formAlani";
export type TurKipi = "duz" | "belge" | "yapili";
export type MotorIs = "cevap" | "ozet" | "rapor" | "yaz" | "duzenle" | "eksik" | "arastir" | "eposta" | "takvim" | "emsal" | "gozden";
export type TurRapor = "Durum" | "İnceleme" | "Karşılaştır" | "Kronoloji";
export type TurEylem = "dosyaSec" | "belgeSec" | "ikiBelgeSec" | "yaziYaz";

export interface TurGirdisi {
  yer: TurYeri;
  /** The file the turn is about, or null (the general chat). `klasor`: the folder holds documents / is empty / is not linked. */
  dosya: { tur: string; klasor: "dolu" | "bos" | "bagli_degil"; klasorBelgeSayisi: number } | null;
  /** The document open in the editor, or null. */
  belge: { gorunur: boolean; sunuldu: boolean; korunan: boolean; sablonlu: boolean } | null;
  secimVar: boolean;
  is: TurIs;
  raporTuru?: "Durum" | "İnceleme" | "Kronoloji";
  /** What will be read: ticked documents, files added from the computer, decisions added, the characters of all of it, the names of the documents that will be shortened. */
  kaynak: { secilen: number; ek: number; kararlar: number; kaynakKarakter: number; kesikAdlar: readonly string[] };
  sablon: "duz" | "korunan" | null;
  /** "" = "İşe göre". */
  sabitEfor: string;
  /** The text in the box. */
  yazi: string;
  /** How many versions the selection bubble asks for. */
  secenekSayisi?: number;
}

export type TurKarari =
  | {
      izinli: true;
      motorIs: MotorIs;
      rapor?: TurRapor;
      kip: TurKipi;
      hedef: YanitHedefi;
      efor: "low" | "medium" | "high";
      /** The typed text, or the job's own sentence; never "bu dosya" without a file. */
      soru: string;
      /** The folder's ranked documents are to be proposed before sending. */
      klasordenOner: boolean;
      /** Two-call drafting applies. */
      zincir: boolean;
      /** No chat thread to answer in: summary card, client report, protected-template fields, selection bubble. */
      tekAtim: boolean;
      /** The answer goes outside the office (client e-mail, status report, client report). */
      disMetin: boolean;
      /** "İmlece ekle" may be offered: the answer is a paper and a document is on screen and not filed. */
      imlec: boolean;
      /** A protected template was chosen for a petition: the editor opens, no model is called. */
      korunanSablonAc?: true;
      uyari?: string;
      /** In a file whose folder holds documents, nothing of it is read this turn: the model is told, the box says so (2.22.4). */
      klasorOkunmadi?: true;
    }
  | { izinli: false; eksik: string; eylem?: TurEylem };

const ORTA: ReadonlySet<TurIs> = new Set(["duzenle", "eposta", "takvim", "arastir", "emsal"]);
const KLASORDEN: ReadonlySet<TurIs> = new Set(["ozetle", "eksik", "takvim", "arastir", "dilekce"]);
/** A job that proposes the folder's documents itself; the others keep reading what an earlier task of the conversation read (2.22.4). */
export const klasorIsi = (is: TurIs): boolean => KLASORDEN.has(is);
const KIP: Record<TurIs, TurKipi> = { sor: "duz", ozetle: "duz", karsilastir: "duz", takvim: "yapili", eksik: "duz", arastir: "duz", gozden: "yapili", emsal: "yapili", dilekce: "belge", eposta: "belge", rapor: "duz", duzenle: "belge" };
const MOTOR: Record<TurIs, MotorIs> = { sor: "cevap", ozetle: "ozet", karsilastir: "rapor", takvim: "takvim", eksik: "eksik", arastir: "arastir", gozden: "gozden", emsal: "emsal", dilekce: "yaz", eposta: "eposta", rapor: "rapor", duzenle: "duzenle" };

const SOZ = {
  ikiBelge: "Karşılaştırmak için tam iki belge seçin.",
  belgeSec: "Önce okunacak en az bir belge seçin.",
  dosyaSec: "Bunun için önce bir dosya seçin ya da bir belge ekleyin.",
  taslakSec: "Gözden geçirilecek açık bir taslak ya da bir belge seçin.",
  secimSec: "Düzenlemek istediğiniz paragrafı ya da metni seçin.",
  sunuldu: "Sunuldu olarak işaretlenmiş belge düzenlenemez.",
  sorun: "Sorunuzu yazın.",
  ara: "Ne arayacağınızı yazın.",
  yaz: "Ne yazılacağını kısaca yazın.",
} as const;

/** The job's own sentence when the box is empty. It says "bu dosya" only when there is a file. */
function varsayilanSoru(g: TurGirdisi): string {
  const dosya = g.dosya !== null;
  switch (g.is) {
    case "ozetle": return dosya ? "Okunan belgeleri ve bu dosyanın bugünkü durumunu özetle." : "Okunan belgeleri özetle.";
    case "karsilastir": return "Seçilen iki metni madde madde karşılaştır; değişiklikleri ve hukuki etkilerini göster.";
    case "takvim": return "Okunan belgelerdeki tüm tarihleri, tebliğ günlerini ve süre ifadelerini çıkar.";
    case "eksik": return dosya ? "Bu dosyada eksik görünen belgeleri, belirsiz bilgileri ve çelişkileri saptayarak listele." : "Okunan belgelerde eksik görünen bilgileri ve çelişkileri saptayarak listele.";
    case "gozden": return "Açık olan taslağı eksik bölüm, iç çelişki ve dayanaksız iddia yönünden gözden geçir.";
    case "emsal": return "Bu konuda emsal karar araştırması yap.";
    case "duzenle": return "Seçili metni anlamı ve olguları değiştirmeden daha iyi bir anlatımla yeniden yaz.";
    case "rapor": {
      const tur = g.raporTuru ?? "Durum";
      if (tur === "Kronoloji") return dosya ? "Bu dosyanın olaylarını tarih sırasıyla bir kronoloji olarak yaz." : "Okunan belgelerdeki olayları tarih sırasıyla bir kronoloji olarak yaz.";
      if (tur === "İnceleme") return dosya ? "Bu dosyayı ve okunan belgeleri hukuki yönden inceleyen bir rapor yaz." : "Okunan belgeleri hukuki yönden inceleyen bir rapor yaz.";
      return dosya ? "Bu dosyanın bugünkü durumunu müvekkile gönderilebilecek bir durum raporu olarak yaz." : "Okunan belgelerin durumunu müvekkile gönderilebilecek bir durum raporu olarak yaz.";
    }
    default: return "";
  }
}

/** Decides one turn. See 02-ASISTAN.md section 5 for the nine rules this function holds. */
export function turKur(g: TurGirdisi): TurKarari {
  const k = g.kaynak;
  const belgeSayisi = k.secilen + k.ek;
  const kaynak = belgeSayisi + k.kararlar;
  const dosyaVar = g.dosya !== null;
  const yazi = g.yazi.trim();
  const imlecVar = g.belge !== null && g.belge.gorunur && !g.belge.sunuldu;
  const kesik = k.kesikAdlar.length ? `Uzun belgenin orta bölümü kısaltılacak: ${k.kesikAdlar.join(", ")}` : undefined;

  // the cards and the report: one shot from known data, answered into a form field
  if (g.yer === "ozetKart" || g.yer === "muvekkilRaporu" || g.yer === "korunanSablon") {
    const ozet = g.yer === "ozetKart";
    const rapor = g.yer === "muvekkilRaporu";
    return {
      izinli: true,
      motorIs: ozet ? "ozet" : rapor ? "cevap" : "yaz",
      kip: ozet ? "duz" : "yapili",
      hedef: "formAlani",
      efor: sabitOku(g.sabitEfor) ?? (ozet ? "high" : "medium"),
      soru: yazi || (ozet ? "Dosyanın özetini yaz." : rapor ? "Dosya bilgilerinden müvekkil raporunun bölümlerini yaz." : "Şablonun açık alanları için öneri üret."),
      klasordenOner: false,
      zincir: false,
      tekAtim: true,
      disMetin: rapor,
      imlec: false,
      ...(kesik ? { uyari: kesik } : {}),
    };
  }

  const korunanAc = g.sablon === "korunan" && g.is === "dilekce";
  const klasordenOner = dosyaVar && g.dosya?.klasor === "dolu" && (g.dosya?.klasorBelgeSayisi ?? 0) > 0 && kaynak === 0 && KLASORDEN.has(g.is);
  const etkin = kaynak + (klasordenOner ? (g.dosya?.klasorBelgeSayisi ?? 0) : 0);
  const yok = (eksik: string, eylem?: TurEylem): TurKarari => (eylem ? { izinli: false, eksik, eylem } : { izinli: false, eksik });

  // what the job needs
  if (g.is === "duzenle") {
    if (!g.belge || !g.belge.gorunur || (!g.secimVar && g.yer !== "secimBalonu")) return yok(SOZ.secimSec);
    if (g.belge.sunuldu) return yok(SOZ.sunuldu);
  }
  if (g.is === "karsilastir" && belgeSayisi !== 2) return yok(SOZ.ikiBelge, "ikiBelgeSec");
  if ((g.is === "ozetle" || g.is === "takvim" || g.is === "arastir") && etkin === 0) return dosyaVar ? yok(SOZ.belgeSec, "belgeSec") : yok(SOZ.dosyaSec, "dosyaSec");
  if (g.is === "eksik" && !dosyaVar && !g.belge && kaynak === 0) return yok(SOZ.dosyaSec, "dosyaSec");
  if (g.is === "gozden" && !g.belge && kaynak === 0) return yok(SOZ.taslakSec, "belgeSec");
  if (g.is === "rapor" && !dosyaVar && !g.belge && kaynak === 0) return yok(SOZ.dosyaSec, "dosyaSec");
  if ((g.is === "arastir" || g.is === "dilekce" || g.is === "eposta" || g.is === "sor") && yazi === "" && !korunanAc) {
    return yok(g.is === "sor" ? SOZ.sorun : g.is === "arastir" ? SOZ.ara : SOZ.yaz, "yaziYaz");
  }

  const hedef: YanitHedefi = korunanAc || g.is === "dilekce" || g.is === "eposta" || g.is === "rapor" ? "belgeKarti" : g.is === "duzenle" ? "secim" : "konusma";
  const kisa = g.is === "dilekce" && /(?:kısa|iki cümle|tek cümle)/iu.test(yazi);
  const otomatik: "medium" | "high" = korunanAc || ORTA.has(g.is) || kisa ? "medium" : g.is === "sor" ? (kaynak <= 1 && k.kaynakKarakter < 20_000 ? "medium" : "high") : "high";
  // 2.22.4: a turn in a file that reads nothing at all says so; a status report goes to the client, so it says it in its own words
  const okunmaz = dosyaVar && !g.belge && kaynak === 0 && etkin === 0 && !korunanAc && g.is !== "emsal";
  const klasorOkunmadi = okunmaz && g.dosya?.klasor === "dolu";
  const uyari = kesik ?? (g.is === "eksik" && dosyaVar && etkin === 0 && !g.belge ? "Yalnız kayıt bilgilerine bakılacak"
    : okunmaz && g.is === "rapor" && (g.raporTuru ?? "Durum") === "Durum" ? "Belge okunmayacak: durum raporu yalnız kayıt bilgilerinden yazılır; göndermeden önce denetleyin"
    : klasorOkunmadi ? "Klasör okunmayacak: yalnız kayıt bilgileri (belge eklemek için ＋)" : undefined);
  const rapor: TurRapor | undefined = g.is === "karsilastir" ? "Karşılaştır" : g.is === "rapor" ? (g.raporTuru ?? "Durum") : undefined;
  const birdenFazla = g.is === "duzenle" && (g.secenekSayisi ?? 1) > 1;
  const disMetin = g.is === "eposta" || (g.is === "rapor" && rapor === "Durum");

  return {
    izinli: true,
    motorIs: MOTOR[g.is],
    ...(rapor ? { rapor } : {}),
    kip: birdenFazla ? "yapili" : KIP[g.is],
    hedef,
    efor: sabitOku(g.sabitEfor) ?? otomatik,
    soru: yazi || varsayilanSoru(g),
    klasordenOner,
    zincir: !korunanAc && zincirGerekliMi({ is: g.is, sablon: g.sablon !== null, belgeSayisi, kaynakKarakter: k.kaynakKarakter, soru: yazi }),
    tekAtim: g.yer === "secimBalonu",
    disMetin,
    // an edit goes back over the words it was asked about: the answer keeps hold of them
    imlec: (hedef === "belgeKarti" || g.is === "duzenle") && imlecVar,
    ...(korunanAc ? { korunanSablonAc: true as const } : {}),
    ...(uyari ? { uyari } : {}),
    ...(klasorOkunmadi ? { klasorOkunmadi: true as const } : {}),
  };
}

const sabitOku = (s: string): "low" | "medium" | "high" | null => (s === "low" || s === "medium" || s === "high" ? s : null);
