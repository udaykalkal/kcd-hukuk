import { katla } from "../../cekirdek/katla";

/**
 * Notes about one kind of paper (a suretyship, a release, a settlement offer…) given to the model only when the paper being asked
 * for is that kind (decision D5): they used to be long lines in the general drafting instructions. These are exactly the rows B1 to B10
 * of the list waiting for a lawyer's yes; a row nobody has confirmed is still passed, marked "(doğrulanacak)". Pure.
 */

export interface BelgeNotu {
  id: string;
  /** The kind of paper the note concerns, in words. */
  tur: string;
  /** Words in the lawyer's request that call the note (Turkish letters optional). */
  anahtarSozler: readonly string[];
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
];

/** True when the folded text holds the folded word as the start of a word. */
const sozVar = (katli: string, soz: string): boolean => new RegExp(`(?<![a-z0-9])${katla(soz).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}`).test(katli);

/** The rows a request calls, in the order of the list. `soru` is what the lawyer wrote, `tur` the kind of paper (`BelgeTuruNo` or empty). */
export function belgeNotlariSatirlari(soru: string, tur: string, baglam?: NotBaglami, satirlar: readonly BelgeNotu[] = BELGE_NOTLARI): BelgeNotu[] {
  const k = katla(soru);
  return satirlar.filter((n) => {
    const turde = (n.turler ?? []).includes(tur);
    const sozde = n.anahtarSozler.some((s) => sozVar(k, s));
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
