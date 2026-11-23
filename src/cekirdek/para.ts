import { red, tamam, type Sonuc } from "./yanit";

/** Integer kuruş. Lira exists only at the sheet edge and in display formatting (docs/MIMARI.md §5). */
export type Kurus = number & { readonly __b: "kurus" };

const SIFIR = 0 as Kurus;

function parcalardan(isaret: string, tam: string, ondalik: string): Sonuc<Kurus> {
  if (ondalik.length > 2) return red("para_ondalik");
  const deger = Number(tam) * 100 + Number(ondalik.padEnd(2, "0"));
  if (!Number.isSafeInteger(deger)) return red("para_gecersiz");
  return tamam((isaret === "-" && deger !== 0 ? -deger : deger) as Kurus);
}

/**
 * Reads an amount without rounding: a number as the sheet returns it (1250.5), or Turkish text ("1.250,50", "1250,5 TL").
 * More than two decimals is refused, never rounded.
 */
export function kurusOku(girdi: string | number): Sonuc<Kurus> {
  if (typeof girdi === "number") {
    if (!Number.isFinite(girdi)) return red("para_gecersiz");
    const metin = String(Math.abs(girdi));
    if (/e/i.test(metin)) return red("para_gecersiz");
    const [tam = "0", ondalik = ""] = metin.split(".");
    return parcalardan(girdi < 0 ? "-" : "", tam, ondalik);
  }
  const metin = girdi.replace(/[\s\u00a0]/g, "").replace(/(₺|TL)$/i, "");
  const m = /^(-?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/.exec(metin);
  if (!m) return red("para_gecersiz");
  return parcalardan(m[1] ?? "", (m[2] ?? "").replace(/\./g, ""), m[3] ?? "");
}

export function kurusTopla(tutarlar: readonly Kurus[]): Kurus {
  return tutarlar.reduce((a, b) => (a + b) as Kurus, SIFIR);
}

/** "1.250,50" */
export function liraMetni(tutar: Kurus): string {
  const mutlak = Math.abs(tutar);
  const tam = Math.floor(mutlak / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const ondalik = String(mutlak % 100).padStart(2, "0");
  return `${tutar < 0 ? "-" : ""}${tam},${ondalik}`;
}

/** `n` shares that add up to `toplam` exactly: the first `toplam mod n` shares are one kuruş larger. */
export function bol(toplam: Kurus, n: number): Kurus[] {
  if (!Number.isInteger(n) || n < 1) return [];
  const taban = Math.floor(toplam / n);
  const artan = toplam - taban * n;
  return Array.from({ length: n }, (_, i) => (taban + (i < artan ? 1 : 0)) as Kurus);
}

/** A percentage in basis points (2000 = 20 %), integer, rounded half up only at the end. */
export function oranla(tutar: Kurus, bp: number): Kurus {
  return Math.floor((tutar * bp + 5000) / 10000) as Kurus;
}
