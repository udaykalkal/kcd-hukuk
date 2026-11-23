import { hucreYaz, type Defter } from "../google/kopya";
import { postaTaslagi, type PostaTaslagi } from "../google/sonra";
import type { Yanit } from "../cekirdek/yanit";

export interface TakvimOneri {
  id: string;
  tur: "tasindi" | "silindi" | "yeni";
  kayit: string;
}

/** Three proposal kinds. "Kalsın" drops that id. Nothing is written here. */
export function kutuKur(oneri: readonly TakvimOneri[], kalsin: readonly string[]): TakvimOneri[] {
  const birak = new Set(kalsin);
  return oneri.filter((o) => !birak.has(o.id));
}

export function oneriKabul(defter: Defter, oneri: TakvimOneri, once: string, komutId: string, sonra: string): Yanit<string> {
  return hucreYaz(defter, once, komutId, oneri.kayit, "takvim", sonra);
}

export function gizliTakvim<T extends { takvim: string }>(olaylar: readonly T[], gizli: readonly string[]): T[] {
  const kapali = new Set(gizli);
  return olaylar.filter((o) => !kapali.has(o.takvim));
}

/** One draft on the first connect of a day. A repeat the same day sends nothing. */
export function sabahTaslagi(bugun: string, son: string, acik: boolean): PostaTaslagi | null {
  if (!acik || bugun === son) return null;
  return postaTaslagi("Sabah özeti", bugun);
}

export const AYAR_GIZLI = ["E-posta gönderim yolu"] as const;

export function ayarGorunur(ad: string): boolean {
  return !AYAR_GIZLI.includes(ad as (typeof AYAR_GIZLI)[number]);
}

export const KABUK_YOK = ["satir-sil", "pin-giris", "tek-bilgisayar"] as const;

export function kabukVar(ad: string): boolean {
  return !KABUK_YOK.includes(ad as (typeof KABUK_YOK)[number]);
}
