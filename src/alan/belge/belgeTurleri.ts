import { BELGE_BASLIK } from "../../sema/yazi";
import type { DosyaTuru, KagitDosya, Paragraf } from "./kagit";

/**
 * The kinds of paper the new-document dialog offers: one typed list. Each kind has its own skeleton (headings and
 * [DOLDURULACAK: ...] marks only, no legal conclusions). A kind with `kalipVar` also gets a fixed pattern, so the
 * "Şablona uygun" check works for it.
 */

export type BelgeTuruNo =
  | "dava-dilekcesi"
  | "cevap-dilekcesi"
  | "beyan-dilekcesi"
  | "itiraz-dilekcesi"
  | "sorusturma-dilekcesi"
  | "ihtarname"
  | "sozlesme"
  | "bos-sayfa" | "rapor" | "karsilastirma" | "delil" | "ek" | "yazisma";

/** The heading a kind sits under in the dialog. */
export type BelgeGrubu = "Dava" | "İcra" | "Soruşturma" | "Her dosyada";
export const BELGE_GRUPLARI: readonly BelgeGrubu[] = ["Dava", "İcra", "Soruşturma", "Her dosyada"];

/** The two sides as the skeleton needs them (computed from the dosya by the caller). */
export interface Taraflar {
  bir: string;
  iki: string;
  unvan: string;
  adBir: string;
  adIki: string;
}

/** Everything a skeleton builder may use. */
export interface IskeletBaglam {
  dosya: KagitDosya;
  taraf: Taraflar;
  /** The court / daire / savcılık heading line (or its gap mark). */
  mahkeme: string;
  /** `[DOLDURULACAK: etiket]` */
  bos: (etiket: string) => string;
  /** The value, or a gap mark when it is empty. */
  dolu: (deger: string, etiket: string) => string;
  /** The dosya number line text ("2026/41 E." or a gap mark). */
  esas: string;
}

export interface BelgeTuru {
  id: BelgeTuruNo;
  /** The name shown and stored in `Taslak.sablon`. */
  ad: string;
  /** One line on what you get. */
  kisa: string;
  grup: BelgeGrubu;
  /** The dosya türleri this kind applies to. */
  dosyaTurleri: readonly DosyaTuru[];
  dosyaGerekli: boolean;
  /** A fixed pattern is kept for the "Şablona uygun" check. */
  kalipVar: boolean;
  /** When set, the skeleton's labels follow this dosya türü whatever the chosen dosya says. */
  zorlaTur?: DosyaTuru;
  iskelet: (b: IskeletBaglam) => Paragraf[];
}

const TUM: readonly DosyaTuru[] = ["dava", "icra", "sorusturma", "arabuluculuk"];

const p = (id: string, rol: Paragraf["rol"], metin: string): Paragraf => ({ id, rol, metin });

function maddeler(b: IskeletBaglam, adet: number, etiketler: readonly string[]): Paragraf[] {
  return Array.from({ length: adet }, (_, i) => p(`a${i + 1}`, "madde", `${i + 1}. ${b.bos(etiketler[i] ?? "açıklama")}`));
}

function imza(b: IskeletBaglam): Paragraf {
  return p("imza", "imza", `${b.taraf.unvan}\n${b.dolu(b.dosya.sorumlu, "vekil")}`);
}

function incelemeTuru(id:BelgeTuruNo,ad:string,kisa:string,bolumler:string[]):BelgeTuru {
  return {id,ad,kisa,grup:"Her dosyada",dosyaTurleri:TUM,dosyaGerekli:false,kalipVar:false,
    iskelet:b=>[p("baslik","baslik",ad),...bolumler.flatMap((bolum,i)=>[
      p("bolum-"+i,"bolum",bolum),p("icerik-"+i,"govde",b.bos(bolum.toLocaleLowerCase("tr"))),
    ])]};
}
export const BELGE_TURLERI: readonly BelgeTuru[] = [
  {
    id: "dava-dilekcesi",
    ad: "Dava dilekçesi",
    kisa: "Mahkeme başlığı, taraflar, açıklamalar, hukuki sebepler, deliller ve sonuç.",
    grup: "Dava",
    dosyaTurleri: ["dava"],
    dosyaGerekli: true,
    kalipVar: true,
    zorlaTur: "dava",
    iskelet: (b) => [
      p("mahkeme", "baslik", b.mahkeme),
      p("dosya", "taraf", `DOSYA NO: ${b.esas}`),
      p("taraf1", "taraf", `${b.taraf.bir}: ${b.taraf.adBir}`),
      p("vekil", "taraf", `VEKİLİ: ${b.dolu(b.dosya.sorumlu, "vekil")}`),
      p("taraf2", "taraf", `${b.taraf.iki}: ${b.taraf.adIki}`),
      p("konu", "taraf", `KONU: ${b.dolu(b.dosya.konu, "konu")}`),
      p("acik", "bolum", BELGE_BASLIK.aciklamalar),
      ...maddeler(b, 3, ["açıklama", "açıklama", "ilgili tarih"]),
      p("sebep-b", "bolum", BELGE_BASLIK.hukuki),
      p("sebep", "govde", b.bos("hukuki sebepler")),
      p("delil-b", "bolum", BELGE_BASLIK.deliller),
      p("delil", "govde", b.bos("deliller")),
      p("sonuc-b", "bolum", BELGE_BASLIK.sonucIstem),
      p("sonuc", "govde", b.bos("sonuç ve istem")),
      imza(b),
    ],
  },
  {
    id: "cevap-dilekcesi",
    ad: "Cevap dilekçesi",
    kisa: "Davalı olarak cevaplar: taraflar, cevaplarımız, hukuki sebepler, deliller, sonuç.",
    grup: "Dava",
    dosyaTurleri: ["dava"],
    dosyaGerekli: true,
    kalipVar: true,
    zorlaTur: "dava",
    iskelet: (b) => [
      p("mahkeme", "baslik", b.mahkeme),
      p("dosya", "taraf", `DOSYA NO: ${b.esas}`),
      p("taraf1", "taraf", `${b.taraf.iki}: ${b.taraf.adIki}`),
      p("vekil", "taraf", `VEKİLİ: ${b.dolu(b.dosya.sorumlu, "vekil")}`),
      p("taraf2", "taraf", `${b.taraf.bir}: ${b.taraf.adBir}`),
      p("konu", "taraf", `KONU: ${b.bos("konu")}`),
      p("acik", "bolum", BELGE_BASLIK.cevaplar),
      ...maddeler(b, 3, ["cevap", "cevap", "cevap"]),
      p("sebep-b", "bolum", BELGE_BASLIK.hukuki),
      p("sebep", "govde", b.bos("hukuki sebepler")),
      p("delil-b", "bolum", BELGE_BASLIK.deliller),
      p("delil", "govde", b.bos("deliller")),
      p("sonuc-b", "bolum", BELGE_BASLIK.sonucIstem),
      p("sonuc", "govde", b.bos("sonuç ve istem")),
      imza(b),
    ],
  },
  {
    id: "beyan-dilekcesi",
    ad: "Beyan dilekçesi",
    kisa: "Kısa dilekçe: başlık, dosya no, sunan, konu, açıklamalar, sonuç.",
    grup: "Dava",
    dosyaTurleri: ["dava", "icra"],
    dosyaGerekli: true,
    kalipVar: true,
    iskelet: (b) => [
      p("mahkeme", "baslik", b.mahkeme),
      p("dosya", "taraf", `DOSYA NO: ${b.esas}`),
      p("taraf1", "taraf", `SUNAN: ${b.dolu(b.dosya.muvekkil, "müvekkil")}`),
      p("vekil", "taraf", `VEKİLİ: ${b.dolu(b.dosya.sorumlu, "vekil")}`),
      p("konu", "taraf", `KONU: ${b.bos("konu")}`),
      p("acik", "bolum", BELGE_BASLIK.aciklamalar),
      ...maddeler(b, 2, ["açıklama", "açıklama"]),
      p("sonuc-b", "bolum", BELGE_BASLIK.sonuc),
      p("sonuc", "govde", b.bos("sonuç")),
      imza(b),
    ],
  },
  {
    id: "itiraz-dilekcesi",
    ad: "İtiraz dilekçesi",
    kisa: "İcra dairesine: alacaklı, borçlu, itiraz nedenleri, sonuç.",
    grup: "İcra",
    dosyaTurleri: ["icra"],
    dosyaGerekli: true,
    kalipVar: true,
    zorlaTur: "icra",
    iskelet: (b) => [
      p("mahkeme", "baslik", b.mahkeme),
      p("dosya", "taraf", `DOSYA NO: ${b.esas}`),
      p("taraf1", "taraf", `${b.taraf.bir}: ${b.taraf.adBir}`),
      p("taraf2", "taraf", `${b.taraf.iki}: ${b.taraf.adIki}`),
      p("vekil", "taraf", `VEKİLİ: ${b.dolu(b.dosya.sorumlu, "vekil")}`),
      p("konu", "taraf", `KONU: ${b.bos("itiraz konusu")}`),
      p("acik", "bolum", BELGE_BASLIK.itiraz),
      ...maddeler(b, 3, ["itiraz nedeni", "itiraz nedeni", "itiraz nedeni"]),
      p("sonuc-b", "bolum", BELGE_BASLIK.sonucIstem),
      p("sonuc", "govde", b.bos("sonuç ve istem")),
      imza(b),
    ],
  },
  {
    id: "sorusturma-dilekcesi",
    ad: "Soruşturma dilekçesi",
    kisa: "Savcılığa: müşteki, şüpheli, olay, deliller, netice ve talep.",
    grup: "Soruşturma",
    dosyaTurleri: ["sorusturma"],
    dosyaGerekli: true,
    kalipVar: true,
    zorlaTur: "sorusturma",
    iskelet: (b) => [
      p("mahkeme", "baslik", b.mahkeme),
      p("dosya", "taraf", `SORUŞTURMA NO: ${b.esas}`),
      p("taraf1", "taraf", `${b.taraf.bir}: ${b.taraf.adBir}`),
      p("taraf2", "taraf", `${b.taraf.iki}: ${b.taraf.adIki}`),
      p("vekil", "taraf", `VEKİLİ: ${b.dolu(b.dosya.sorumlu, "vekil")}`),
      p("konu", "taraf", `KONU: ${b.dolu(b.dosya.konu, "konu")}`),
      p("acik", "bolum", BELGE_BASLIK.olay),
      ...maddeler(b, 2, ["olay", "olay"]),
      p("delil-b", "bolum", BELGE_BASLIK.deliller),
      p("delil", "govde", b.bos("deliller")),
      p("sonuc-b", "bolum", BELGE_BASLIK.netice),
      p("sonuc", "govde", b.bos("neticeye ilişkin talep")),
      imza(b),
    ],
  },
  {
    id: "ihtarname",
    ad: "İhtarname",
    kisa: "Keşideci, muhatap, açıklamalar ve ihtar; mahkeme başlığı yok.",
    grup: "Her dosyada",
    dosyaTurleri: TUM,
    dosyaGerekli: false,
    kalipVar: true,
    iskelet: (b) => [
      p("baslik", "baslik", BELGE_BASLIK.ihtarname),
      p("noter", "taraf", `NOTERLİK: ${b.bos("noterlik")}`),
      p("taraf1", "taraf", `KEŞİDECİ: ${b.dolu(b.dosya.muvekkil, "müvekkil")}`),
      p("vekil", "taraf", `VEKİLİ: ${b.dolu(b.dosya.sorumlu, "vekil")}`),
      p("taraf2", "taraf", `MUHATAP: ${b.dolu(b.dosya.karsi, "muhatap")}`),
      p("konu", "taraf", `KONU: ${b.dolu(b.dosya.konu, "konu")}`),
      p("acik", "bolum", BELGE_BASLIK.aciklamalar),
      ...maddeler(b, 3, ["açıklama", "açıklama", "ilgili tarih"]),
      p("sonuc-b", "bolum", BELGE_BASLIK.ihtar),
      p("sonuc", "govde", b.bos("ihtar")),
      p("imza", "imza", `Keşideci vekili\n${b.dolu(b.dosya.sorumlu, "vekil")}`),
    ],
  },
  {
    id: "sozlesme",
    ad: "Sözleşme",
    kisa: "Taraflar, konu, bedel ve ödeme, süre, genel hükümler ve iki imza bloğu.",
    grup: "Her dosyada",
    dosyaTurleri: TUM,
    dosyaGerekli: false,
    kalipVar: true,
    iskelet: (b) => [
      p("baslik", "baslik", BELGE_BASLIK.sozlesme),
      p("taraflar-b", "bolum", BELGE_BASLIK.taraflar),
      p("taraf1", "taraf", `BİRİNCİ TARAF: ${b.dolu(b.dosya.muvekkil, "birinci taraf")}`),
      p("taraf2", "taraf", `İKİNCİ TARAF: ${b.dolu(b.dosya.karsi, "ikinci taraf")}`),
      p("konu-b", "bolum", BELGE_BASLIK.konu),
      p("konu", "govde", b.bos("sözleşmenin konusu")),
      p("bedel-b", "bolum", BELGE_BASLIK.bedel),
      p("bedel", "govde", b.bos("bedel ve ödeme şekli")),
      p("sure-b", "bolum", BELGE_BASLIK.sure),
      p("sure", "govde", b.bos("süre")),
      p("genel-b", "bolum", BELGE_BASLIK.genel),
      p("genel", "govde", b.bos("genel hükümler")),
      p("imza1", "imza", `Birinci taraf\n${b.dolu(b.dosya.muvekkil, "birinci taraf")}`),
      p("imza2", "imza", `İkinci taraf\n${b.dolu(b.dosya.karsi, "ikinci taraf")}`),
    ],
  },
  incelemeTuru("rapor","Rapor / görüş","Müvekkil veya iç inceleme için kaynaklı rapor.",["Muhatap ve inceleme tarihi","Soru ve kapsam","Bulgular ve kaynaklar","Değerlendirme","Sonuç"]),
  incelemeTuru("karsilastirma","Karşılaştırma","İki sürümün farkları ve müzakere kararları.",["Karşılaştırılan sürümler","Önemli değişiklikler","Önerilen tutum"]),
  incelemeTuru("delil","Delil incelemesi","Asıl belgeye bağlı kaynak ve inceleme notları.",["Kaynak ve tarih","İlgili bölüm","İnceleme notu"]),
  incelemeTuru("ek","Ek dosyası","Sıralı ek listesi, kaynak ve sayfa kontrolü.",["Ek sırası ve kaynaklar","Sayfa aralıkları"]),
  incelemeTuru("yazisma","Yazışma","Muhatap, konu ve ekleriyle yazı taslağı.",["Muhatap","Konu","Metin","Ekler"]),
  {
    id: "bos-sayfa",
    ad: "Boş sayfa",
    kisa: "Hiçbir iskelet yok; yalnız boş bir paragraf. Şablona uygun denetimi yapılmaz.",
    grup: "Her dosyada",
    dosyaTurleri: TUM,
    dosyaGerekli: false,
    kalipVar: false,
    iskelet: () => [p("p1", "govde", "")],
  },
];

/** The names saved drafts used before the kinds were separated. */
const ESKI_ADLAR: Readonly<Record<string, BelgeTuruNo>> = {
  "Dilekçe": "dava-dilekcesi",
  "Talep": "beyan-dilekcesi",
  "İhtarname": "ihtarname",
  "Sözleşme": "sozlesme",
  "Şablonsuz": "bos-sayfa",
};

export const ESKI_SABLON_ADLARI = Object.keys(ESKI_ADLAR);

/** The kind for a name, new or old; undefined for a name nobody knows. */
export function belgeTuruBul(ad: string): BelgeTuru | undefined {
  const no = ESKI_ADLAR[ad];
  return BELGE_TURLERI.find((t) => t.ad === ad || t.id === ad || (no !== undefined && t.id === no));
}

/** The kinds that apply to a dosya türü (all of them when the dosya is not chosen yet). */
export function turlerDosyaIcin(tur: DosyaTuru | null): BelgeTuru[] {
  return BELGE_TURLERI.filter((t) => tur === null || t.dosyaTurleri.includes(tur));
}

/** Why a kind cannot be started yet, in plain Turkish; "" when it can. */
export function baslatmaEksigi(tur: BelgeTuru | undefined, dosyaVar: boolean): string {
  if (!tur) return "Önce belge türünü seçin.";
  if (tur.dosyaGerekli && !dosyaVar) return "Bu tür için önce hangi dosya olduğunu seçin.";
  return "";
}
