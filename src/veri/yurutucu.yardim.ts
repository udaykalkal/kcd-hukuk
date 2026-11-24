import type { Deger, KayitNo } from "../cekirdek/kayit";
import type { SheetsPlug } from "../google/sheets";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import { DAVA_ALAN } from "../sema/listeler";
import { SILINEN_ALAN, SILINEN_SEKME_AD } from "../sema/silinen";
import { TUR } from "../sema/tur";
import type { Adim, Plan } from "./plan";
import type { SekmeBaglami, YurutucuBaglami } from "./yurutucu";

/** Two fake files with the same tabs, and the plan helpers the executor tests share. */
export const A = "dosyaA0000000001";
export const B = "dosyaB0000000001";
export const DAVA = 11;
export const SIL = 12;
export const no = (s: string) => s as KayitNo;
const baslik = (...alanlar: string[]): string[] => alanlar.map((a) => DAVA_ALAN.find((x) => x.alan === a)?.basliklar[0] ?? "");
export const BASLIK = baslik("kayit", "muvekkil", "durum", "davaDegeri", "guncelleme", "esas");
export const SIL_BASLIK = SILINEN_ALAN.map((a) => a.basliklar[0] ?? "");

function sb(dosyaId: string, sekmeId: number, ad: string, alanlar: SekmeBaglami["alanlar"], kayitAlani = "kayit"): SekmeBaglami {
  return { dosyaId, sekmeId, ad, baslikSatiri: 1, veriBaslangici: 2, alanlar, kayitAlani };
}
export const baglam: YurutucuBaglami = {
  sekme: (d, id) => (id === DAVA && (d === A || d === B) ? sb(d, DAVA, TUR.dava, DAVA_ALAN) : id === SIL ? sb(d, SIL, SILINEN_SEKME_AD, SILINEN_ALAN) : null),
  silinen: (d) => sb(d, SIL, SILINEN_SEKME_AD, SILINEN_ALAN),
};

export function satirlar(): Deger[][] {
  return [BASLIK, ["D-0001", "Ada", "Derdest", "1.000,00", "", "2026/1"], ["D-0002", "Ali", "Derdest", "2.000,00", "", "2026/2"], ["D-0003", "Ayşe", "Kapandı", "", "", ""]];
}

export function kur(): SahteSheets {
  const f = sheetsSahte();
  const tablar = () => ({ [TUR.dava]: satirlar(), [SILINEN_SEKME_AD]: [SIL_BASLIK] });
  const idler = { [TUR.dava]: DAVA, [SILINEN_SEKME_AD]: SIL };
  f.dosyaKur(A, "A", tablar(), { sekmeIdleri: idler });
  f.dosyaKur(B, "B", tablar(), { sekmeIdleri: idler });
  return f;
}

export function plan(adimlar: Adim[], ad = "deneme"): Plan {
  return { komutId: "k1", ad, kim: "AY", at: "2026-11-23T10:00", adimlar, kirli: [] };
}
export const yaz = (dosya: string, kayit: string, ...h: [string, Deger, Deger][]): Adim => ({ tur: "yaz", ref: { dosya, sekmeId: DAVA, kayitNo: no(kayit) }, hucreler: h.map(([alan, once, sonra]) => ({ alan, once, sonra })) });
export const hucreAl = (f: SahteSheets, dosya: string, sekme: string, satir: number, sutun: number): Deger => f.hucreler(dosya, sekme)[satir - 1]?.[sutun - 1] ?? "";

/** Counts every written range (`yazlar`) and every write request sent to the service (`istekler`). */
export function sayac(f: SahteSheets): { plug: SheetsPlug; yazlar: string[]; istekler: string[][] } {
  const yazlar: string[] = [];
  const istekler: string[][] = [];
  return {
    yazlar,
    istekler,
    plug: {
      ...f,
      yaz: async (d, a, v) => { yazlar.push(a); istekler.push([a]); return f.yaz(d, a, v); },
      yazCok: async (d, l) => { yazlar.push(...l.map((x) => x.aralik)); istekler.push(l.map((x) => x.aralik)); return f.yazCok(d, l); },
    },
  };
}
