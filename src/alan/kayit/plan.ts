import type { Deger, KayitNo, RowRef } from "../../cekirdek/kayit";
import type { Adim, Hucre, KayitKodu, Plan, PlanSonuc, SekmeRef } from "./tipler";

export function reddet(kod: KayitKodu, ...alanlar: string[]): PlanSonuc {
  if (alanlar.length === 0) return { durum: "reddedildi", kod };
  return { durum: "reddedildi", kod, alanlar };
}

export function planKur(plan: Plan): PlanSonuc {
  return { durum: "plan", plan };
}

export function ref(dosya: string, sekmeId: number, kayitNo: KayitNo): RowRef {
  return { dosya, sekmeId, kayitNo };
}

export function sekme(dosya: string, sekmeId: number, ad: string): SekmeRef {
  return { dosya, sekmeId, ad };
}

export function yaz(r: RowRef, hucreler: Hucre[]): Adim {
  return { tur: "yaz", ref: r, hucreler };
}

export function ekle(s: SekmeRef, kayitNo: KayitNo, degerler: Record<string, Deger>): Adim {
  return { tur: "ekle", sekme: s, kayitNo, degerler };
}

export function sil(r: RowRef, neden: string): Adim {
  return { tur: "sil", ref: r, mod: "silinenler", neden };
}

export function hucre(list: Hucre[], alan: string, once: Deger, sonra: Deger): void {
  const o = once ?? null;
  const s = sonra ?? null;
  if (String(o ?? "").trim() === String(s ?? "").trim()) return;
  list.push({ alan, once: o, sonra: s });
}
