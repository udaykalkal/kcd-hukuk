import { liraMetni, type Kurus } from "./para";

const BIRLER = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
const ONLAR = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"];
const BASAMAK: readonly (readonly [number, string])[] = [[1_000_000_000, "milyar"], [1_000_000, "milyon"], [1000, "bin"]];

function uclu(n: number): string[] {
  const y = Math.floor(n / 100);
  return [y > 1 ? BIRLER[y] : "", y ? "yüz" : "", ONLAR[Math.floor((n % 100) / 10)], BIRLER[n % 10]].filter(Boolean) as string[];
}

/** A whole number (0 or more, below a trillion) in Turkish words: "iki yüz on beş". */
export function sayiYazi(n: number): string {
  let kalan = Math.trunc(Math.abs(n));
  if (kalan === 0) return "sıfır";
  const sozler: string[] = [];
  for (const [birim, ad] of BASAMAK) {
    const k = Math.floor(kalan / birim);
    if (k === 0) continue;
    // "bin", never "bir bin"
    sozler.push(...(birim === 1000 && k === 1 ? [] : uclu(k)), ad);
    kalan %= birim;
  }
  return [...sozler, ...uclu(kalan)].join(" ");
}

/** An amount as a contract writes it: "25.000,00 TL (yirmi beş bin Türk Lirası)". */
export function tutarYazi(tutar: Kurus): string {
  const mutlak = Math.abs(tutar);
  const kurus = mutlak % 100;
  return `${liraMetni(tutar)} TL (${sayiYazi(Math.floor(mutlak / 100))} Türk Lirası${kurus ? ` ${sayiYazi(kurus)} kuruş` : ""})`;
}
