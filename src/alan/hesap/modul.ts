import { type Kurus } from "../../cekirdek/para";
import { gunAl, hata, paraAl, tamAl, yuzdeAl3, type HesapDonus, type TabloOkuma } from "./ortak";

export type AlanTuru = "para" | "tarih" | "yuzde" | "tam" | "secim" | "onay" | "metin";

export interface Secenek {
  id: string;
  ad: string;
}

export interface AlanTanimi {
  ad: string;
  etiket: string;
  tur: AlanTuru;
  secenekler?: readonly Secenek[];
  varsayilan?: string;
  not?: string;
  /** Shown only while this returns true (the other fields of the form are passed). */
  gorunur?: (alanlar: Record<string, string>) => boolean;
}

export interface ListeTanimi {
  ad: string;
  etiket: string;
  /** The button that adds a row. */
  ekle: string;
  sutunlar: readonly { ad: string; etiket: string; tur: Exclude<AlanTuru, "onay">; secenekler?: readonly Secenek[] }[];
}

export interface Girdi {
  alanlar: Record<string, string>;
  /** Each row is the cells of the list's columns, in order. */
  listeler: Record<string, string[][]>;
}

export interface HesapModulu {
  id: string;
  grup: "Usul ve genel" | "İcra ve iflas";
  ad: string;
  /** One line of what it works out; no legal figure in it. */
  ne: string;
  alanlar: readonly AlanTanimi[];
  listeler?: readonly ListeTanimi[];
  /** Resmî tablolar names the calculator reads, for the "kullanılan tablolar" lines. */
  tablolar: readonly string[];
  hesapla(g: Girdi, okuma: TabloOkuma, bugun: string): HesapDonus;
}

/** Reads the typed cells; the first unreadable one is named plainly. */
export function okuyucu(g: Girdi) {
  let ilkHata: string | null = null;
  const dus = (m: string): null => {
    ilkHata ??= m;
    return null;
  };
  const al = <T,>(v: T | null | "hata", etiket: string, ornek: string): T | null => (v === "hata" ? dus(`${etiket} yazın, örnek ${ornek}`) : v);
  return {
    metin: (ad: string): string => g.alanlar[ad] ?? "",
    onay: (ad: string): boolean => g.alanlar[ad] === "1",
    para: (ad: string, etiket: string, sifir = false): Kurus | null => al(paraAl(g.alanlar[ad], sifir), etiket, "250.000,00"),
    yuzde: (ad: string, etiket: string): number | null => al(yuzdeAl3(g.alanlar[ad]), etiket, "24 ya da 36,5"),
    tam: (ad: string, etiket: string, alt = 0): number | null => al(tamAl(g.alanlar[ad], alt), etiket, "3"),
    gun: (ad: string, etiket: string): string | null => al(gunAl(g.alanlar[ad]), etiket, "14.03.2025"),
    /** One cell of a row, read the same ways. */
    hucre: {
      para: (v: string | undefined, etiket: string): Kurus | null => al(paraAl(v), etiket, "250.000,00"),
      gun: (v: string | undefined, etiket: string): string | null => al(gunAl(v), etiket, "14.03.2025"),
      tam: (v: string | undefined, etiket: string): number | null => al(tamAl(v), etiket, "3"),
    },
    satirlar: (ad: string): string[][] => (g.listeler[ad] ?? []).filter((s) => s.some((h) => h.trim() !== "")),
    /** The error of the form, if any cell could not be read. */
    hata: (): HesapDonus | null => (ilkHata === null ? null : hata(ilkHata)),
  };
}
