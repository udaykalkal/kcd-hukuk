import { hesapKatalogu } from "./sorguKatalog";

/**
 * The counts of release 2.20 (`araclar/hesapSayim.mjs` prints them). One entry per feature; `say` is missing while the
 * task that builds the feature is not done: the script then prints "0 / n (not built)" and exits 1.
 * Each task of the release adds its own counter here, and it counts by looping over the catalogue: never a subset.
 */
export interface Sayim {
  ozellik: string;
  n: number;
  toplam: number;
  /** The ids (or table names) that are missing. */
  eksik: string[];
  yapildi: boolean;
}

interface Sayac {
  ozellik: string;
  toplam: number;
  say?: () => string[];
}

/** Features whose counter is written by a later task are listed here with no `say`. */
const SAYACLAR: Sayac[] = [
  {
    ozellik: "katalog",
    toplam: 74,
    say: () => hesapKatalogu().filter((h) => !h.paket && !(h.ad && h.grup && h.alanlar.length > 0 && Array.isArray(h.tablolar))).map((h) => h.id),
  },
  { ozellik: "baglam", toplam: 74 },
  { ozellik: "tek-okuma", toplam: 74 },
  { ozellik: "sonuc", toplam: 74 },
  { ozellik: "kayit-donemi", toplam: 74 },
  { ozellik: "cetvel", toplam: 74 },
  { ozellik: "dosya-yolculugu", toplam: 74 },
  { ozellik: "gecici-deger", toplam: 74 },
  { ozellik: "paket", toplam: 3 },
  { ozellik: "tablo", toplam: 22 },
];

/** A counter registered by a later task (or its test): `say` returns the ids still missing. */
export function sayacKaydet(ozellik: string, say: () => string[]): void {
  const s = SAYACLAR.find((x) => x.ozellik === ozellik);
  if (!s) throw new Error(`Unknown feature ${ozellik}`);
  s.say = say;
}

export function sayimlar(): Sayim[] {
  return SAYACLAR.map((s) => {
    if (!s.say) return { ozellik: s.ozellik, n: 0, toplam: s.toplam, eksik: [], yapildi: false };
    const eksik = s.say();
    return { ozellik: s.ozellik, n: s.toplam - eksik.length, toplam: s.toplam, eksik, yapildi: true };
  });
}
