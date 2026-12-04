import { gorunenEsas, gorunenTaraf } from "../yazim";
import { karsiTarafta } from "./belgeTurleri";
import type { KagitDosya } from "./kagit";

/** What the caller knows beyond the file record: the last service, the open deadline's last day, the office. */
export interface EkSablonBaglami {
  sonTeblig?: string;
  acikSureSonGun?: string;
  buroAdi?: string;
  baroSicil?: string;
  buroAdres?: string;
}

/** A field name folded to plain lower-case letters and single spaces (`{{Karşı Taraf}}` and `karsi taraf` are one name). */
export function etiketKatla(s: string): string {
  return s
    .toLocaleLowerCase("tr")
    .replace(/[ıİ]/g, "i")
    .replace(/[şŞ]/g, "s")
    .replace(/[çÇ]/g, "c")
    .replace(/[ğĞ]/g, "g")
    .replace(/[öÖ]/g, "o")
    .replace(/[üÜ]/g, "u")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const gunTr = (iso: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
};

/** Names that say which side a person is on: without the client's side on the record they would be a guess. */
const YANA_BAGLI: ReadonlySet<string> = new Set(["davaci", "davaci adi", "davali", "davali adi", "alacakli", "borclu", "musteki", "katilan", "supheli", "sanik", "basvurucu", "basvuran", "muhatap"]);

/**
 * The known-field dictionary of a template: folded field name → the file's fact, with the client's procedural side respected
 * (a Davalı client is `davali`, the other side `davaci`; the same for alacaklı / borçlu, müşteki / şüpheli, başvuran / muhatap).
 * A fact the file does not have is left out: the program never invents a value. With no side on the record, neither party is
 * called davacı, davalı or the like: those gaps stay open for whoever reads the papers.
 */
export function bilinenAlanlar(dosya: KagitDosya, bugun: string, ek: EkSablonBaglami = {}): Record<string, string> {
  const biz = gorunenTaraf(dosya.muvekkil).trim();
  const karsi = gorunenTaraf(dosya.karsi).trim();
  const ters = karsiTarafta(dosya.sifat);
  // [first named party, second named party]: ours takes the slot of our side
  const sira: [string, string] = ters ? [karsi, biz] : [biz, karsi];
  const [davaci, davali] = sira;
  const esas = gorunenEsas(dosya.esas).trim();
  const merci = dosya.merci.trim();
  const vekil = dosya.sorumlu.trim();
  const konu = dosya.konu.trim();
  const tarih = gunTr(bugun);

  const ham: Record<string, string> = {
    muvekkil: biz,
    "muvekkil adi": biz,
    "karsi taraf": karsi,
    karsi,
    davaci,
    "davaci adi": davaci,
    davali,
    "davali adi": davali,
    alacakli: davaci,
    borclu: davali,
    musteki: davaci,
    katilan: davaci,
    supheli: davali,
    sanik: davali,
    basvurucu: davaci,
    basvuran: davaci,
    muhatap: davali,
    kesideci: biz,
    mahkeme: merci,
    merci,
    "icra dairesi": merci,
    "icra mudurlugu": merci,
    savcilik: merci,
    "arabuluculuk burosu": merci,
    esas,
    "esas no": esas,
    "dosya no": esas,
    "sorusturma no": esas,
    konu,
    "dava konusu": konu,
    vekil,
    mudafi: vekil,
    avukat: vekil,
    tarih,
    bugun: tarih,
    ...(ek.sonTeblig ? { "teblig tarihi": gunTr(ek.sonTeblig), "son teblig": gunTr(ek.sonTeblig) } : {}),
    ...(ek.acikSureSonGun ? { "son gun": gunTr(ek.acikSureSonGun) } : {}),
    ...(ek.buroAdi ? { buro: ek.buroAdi, "hukuk burosu": ek.buroAdi } : {}),
    ...(ek.baroSicil ? { "baro sicil": ek.baroSicil, "sicil no": ek.baroSicil } : {}),
    ...(ek.buroAdres ? { "buro adresi": ek.buroAdres } : {}),
  };
  const yanBelli = dosya.sifat.trim() !== "";
  return Object.fromEntries(Object.entries(ham).filter(([ad, v]) => v !== "" && (yanBelli || !YANA_BAGLI.has(ad))));
}
