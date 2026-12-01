import { useMemo } from "react";
import { dosyaBul, type DosyaTur } from "../../../alan/dosya/sorgular";
import { kurusOku, liraMetni } from "../../../cekirdek/para";
import { tarihOku } from "../../../cekirdek/tarih";
import { ofisFotografi } from "../../../oturum/ortak";
import { useSorgu } from "../../kancalar";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";

type Alan = { ad: string; etiket: string; tur: string };
export interface DosyaDegeri {
  ad: string;
  deger: string;
  /** "Dosya İ-0007 · Takip tarihi": the calculator prints it as "Kaynak · …". */
  kaynak: string;
}

const katla = (s: string): string => s.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i").replace(/\s+/g, " ").trim();

/**
 * Which field of the calculator takes which fact of the file. Only a field that asks for exactly that fact is filled: a date such as
 * "Hesap günü" or "Faizin başladığı gün" is the lawyer's choice and never taken from the file.
 */
const ESLEME: readonly { etiket: readonly string[]; tur: DosyaTur; alan: string; ad: string; para: boolean }[] = [
  { etiket: ["takip gunu", "takip tarihi"], tur: "icra", alan: "acilis", ad: "Takip tarihi", para: false },
  { etiket: ["dava tarihi"], tur: "dava", alan: "acilis", ad: "Dava tarihi", para: false },
  { etiket: ["asil alacak", "takip miktari"], tur: "icra", alan: "alacak", ad: "Alacak tutarı", para: true },
  { etiket: ["dava ya da hukum degeri"], tur: "dava", alan: "davaDegeri", ad: "Dava değeri", para: true },
];

/** What the file knows that the calculator asks for, in the form's own writing (money `1.000,00`, a day `2026-11-12`). */
export function dosyaDegerleri(alanlar: readonly Alan[], dosya: { kayit: string; tur: DosyaTur; satir: Readonly<Record<string, string>> } | null): DosyaDegeri[] {
  if (!dosya) return [];
  return alanlar.flatMap((a) => {
    const e = ESLEME.find((x) => x.tur === dosya.tur && x.etiket.includes(katla(a.etiket)) && a.tur === (x.para ? "para" : "tarih"));
    const ham = (e ? dosya.satir[e.alan] ?? "" : "").trim();
    if (!e || !ham) return [];
    let deger = "";
    if (e.para) {
      const k = kurusOku(ham.replace(/\s*(?:TL|₺)\s*$/iu, ""));
      if (k.ok && k.deger >= 0) deger = liraMetni(k.deger);
    } else {
      const d = tarihOku(ham);
      if (d.ok) deger = d.deger;
    }
    return deger ? [{ ad: a.ad, deger, kaynak: `Dosya ${dosya.kayit} · ${e.ad}` }] : [];
  });
}

/** The dosya an address names (`#hukuk?s=hesap&modul=…&dosya=D-0001`); empty when it names none. */
export const adresteDosya = (hash: string): string => new URLSearchParams(hash.split("?")[1] ?? "").get("dosya")?.trim() ?? "";

/**
 * The starting values of a calculator opened from a dosya: the fields the file knows, and where each came from. Read once, when the
 * calculator opens (what the lawyer then types is never overwritten).
 */
export function useDosyaBaslangici(alanlar: readonly Alan[]): { alanlar: Record<string, string>; kaynaklar: Record<string, string> } {
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const no = adresteDosya(location.hash);
  return useMemo(() => {
    const b = no ? dosyaBul(okuma, no) : null;
    const r = dosyaDegerleri(alanlar, b ? { kayit: no, tur: b.tur, satir: b.satir } : null);
    return { alanlar: Object.fromEntries(r.map((x) => [x.ad, x.deger])), kaynaklar: Object.fromEntries(r.map((x) => [x.ad, x.kaynak])) };
    // read when the calculator opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [no, okuma === null]);
}
