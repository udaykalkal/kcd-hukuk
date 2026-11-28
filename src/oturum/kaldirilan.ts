import { kayitAnahtari } from "../cekirdek/kayit";
import type { Magaza } from "./baglan";
import { depoKur } from "./komutlar";
import { TUR } from "../sema/tur";

export interface Kaldirilan {
  tur: "dosya" | "muvekkil";
  no: string;
  ad: string;
  tarih: string;
  kim: string;
  neden: string;
}

/** The removed files and clients that can be brought back, newest first, with who removed each and why. */
export function kaldirilanlar(m: Magaza): Kaldirilan[] {
  const d = depoKur(m);
  if (!d.ok) return [];
  return (d.deger.kaldirilan ?? []).map((x) => {
    const log = (x.tur === "dosya" ? m.dosyalar.dosya : m.dosyalar.muvekkil)?.tablolar.find((t) => t.sekme.tur === TUR.silinen)?.okuma?.kayitlar ?? [];
    const son = [...log].reverse().find((k) => kayitAnahtari(String(k.alanlar.kayit?.ham ?? "")) === kayitAnahtari(x.kayit.kayitNo));
    const yazi = (r: typeof son, alan: string) => String(r?.alanlar[alan]?.ham ?? "");
    const ham = (alan: string) => String(x.kayit.alanlar[alan]?.ham ?? "");
    return { tur: x.tur, no: x.kayit.kayitNo, ad: [ham(x.tur === "dosya" ? "muvekkil" : "ad"), ham("karsi")].filter(Boolean).join(" – "), tarih: yazi(son, "tarih"), kim: yazi(son, "silen"), neden: yazi(son, "neden") };
  }).reverse();
}
