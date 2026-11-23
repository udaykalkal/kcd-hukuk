import { geriAl, hucreYaz, type Defter } from "../../google/kopya";
import type { Yanit } from "../../cekirdek/yanit";

export function sureKomut(defter: Defter, once: string, komutId: string, kayit: string, deger: string): Yanit<string> {
  if (!deger.trim()) return { durum: "reddedildi", kod: "zorunlu_alan" };
  return hucreYaz(defter, once, komutId, kayit, "sonGun", deger);
}

export function sureGeri(defter: Defter, komutId: string, kayit: string, yazilan: string, once: string): Yanit<string> {
  return geriAl(defter, komutId, kayit, "sonGun", yazilan, once);
}
