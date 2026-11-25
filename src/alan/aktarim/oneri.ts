import { baslikNorm } from "../../cekirdek/metin";
import { temizAd } from "./eslesme";
import type { Oneri } from "./tip";

/** What the suggestion needs to know. One implementation, used by the import and by the program's list of unmatched rows. */
export interface OneriBaglami {
  /** The müvekkiller a typed name is a whole-word part of (company kind left out). */
  kismiAra: (ad: string) => readonly { id: string; ad: string }[];
  /** The müvekkiller whose name holds every word of a typed name (two words or more), in any order. Optional. */
  kelimeAra?: (ad: string) => readonly { id: string; ad: string }[];
  /** The dosyalar that have this name as a party (the karşı taraf left out), each with its müvekkil. */
  tarafDosyalari: (ad: string) => readonly { dosya: string; muvekkil: string }[];
  /** Two müvekkil records whose names are alike (possible duplicates). */
  ciftVar: (a: string, b: string) => boolean;
}

/** Titles and suffixes that make no different client. */
const UNVAN = new Set(["bey", "hn", "hanim", "sube", "subesi", "sayin", "mr", "mrs", "dr", "av", "avukat", "abla", "abi"]);

/** Whether a typed name carries a title ("Ali Bey", "Deniz Hn."): such a name is a person's, not a client's whole name. */
export const unvanVarMi = (ad: string): boolean => temizAd(ad).split(" ").some((w) => UNVAN.has(w));

/** The folded name a party or label is compared by: no company kind, no title or suffix. */
export const etiketAnahtari = (ad: string): string => {
  const t = temizAd(ad).split(" ").filter((w) => w !== "" && !UNVAN.has(w)).join(" ");
  return t === "" ? temizAd(ad) : t;
};

/** The folded key of a typed name for grouping rows that differ only in spelling, case or Turkish letters. */
export const yaziAnahtari = (ad: string): string => baslikNorm(ad).toLowerCase();

/**
 * The program's suggestion for a name that fits no müvekkil by number or by exact name, or nothing. In order: a whole-word part that
 * fits exactly one müvekkil; a party (not the karşı taraf) of exactly one dosya; a group of müvekkil records that are likely the
 * same client (the lowest number). It is never applied; a person decides.
 */
export function oneriBul(etiket: string, b: OneriBaglami): Oneri | undefined {
  if (etiket.trim() === "") return undefined;
  const adaylar = b.kismiAra(etiket);
  if (adaylar.length === 1 && adaylar[0]) return { muvekkil: adaylar[0].id, neden: "kismi", aciklama: "adın bir bölümü" };
  const taraf = b.tarafDosyalari(etiket);
  const dosyalar = [...new Set(taraf.map((t) => t.dosya))];
  if (dosyalar.length === 1 && taraf[0]) return { muvekkil: taraf[0].muvekkil, neden: "taraf", aciklama: `${dosyalar[0]} dosyasının tarafı` };
  if (adaylar.length >= 2 && adaylar.every((a, i) => adaylar.every((c, j) => i >= j || b.ciftVar(a.id, c.id)))) {
    const en = [...adaylar].sort((x, y) => Number(x.id.replace(/\D/g, "")) - Number(y.id.replace(/\D/g, "")))[0];
    if (en) return { muvekkil: en.id, neden: "ciftGrup", aciklama: `olası çift kayıtlar: ${adaylar.map((a) => a.id).join(", ")} (en küçük numara)` };
  }
  const kelime = b.kelimeAra?.(etiket) ?? [];
  if (kelime.length === 1 && kelime[0]) return { muvekkil: kelime[0].id, neden: "kismi", aciklama: "adın bütün kelimeleri" };
  return undefined;
}
