import { useSyncExternalStore } from "react";
import type { KontrolBulgusu, KontrolSonucu, Taslak } from "../../../alan/belge/sorgular";

/** A finding of the checker, linked to the draft paragraph that holds the flagged words (null: it belongs to the paper as a whole). */
export interface DogrulanacakBulgu extends KontrolBulgusu {
  paragrafId: string | null;
}

/** What the program's checker said about one draft: its findings and the lawyer's checks that were split off the paper. */
export interface DogrulanacakKaydi {
  bulgular: DogrulanacakBulgu[];
  notlar: string[];
}

type TaslakOzeti = Pick<Taslak, "id" | "paragraflar">;

/**
 * The findings live beside the draft, never inside it: the draft's own record (an engine type) has no place for them, and the
 * paper must stay what the lawyer types. They are shown, nothing is blocked and nothing is corrected by them.
 */
const kayitlar = new Map<string, DogrulanacakKaydi>();
const dinleyici = new Set<() => void>();
const duyur = (): void => dinleyici.forEach((f) => f());

const bosluksuz = (s: string): string => s.replace(/\s+/g, " ").trim();

/**
 * Keeps the checker's answer for a draft that was just opened from `temizMetin`. The checker numbers the non-empty lines of the clean
 * text; the draft's paragraphs are blocks between blank lines, so a finding is linked by finding the flagged line (or words) in a
 * paragraph, not by the number.
 */
export function dogrulanacakKur(t: TaslakOzeti, kontrol: Pick<KontrolSonucu, "kontrolNotlari" | "bulgular">, temizMetin: string): DogrulanacakKaydi {
  const satirlar = temizMetin.split(/\r?\n+/).map(bosluksuz).filter((s) => s !== "");
  const bul = (b: KontrolBulgusu): string | null => {
    if (b.paragraf < 1) return null;
    const satir = satirlar[b.paragraf - 1] ?? "";
    const sira = [satir.slice(0, 80), bosluksuz(b.metin)].filter((x) => x !== "");
    for (const parca of sira) {
      const p = t.paragraflar.find((x) => bosluksuz(x.metin).includes(parca));
      if (p) return p.id;
    }
    return null;
  };
  const kayit: DogrulanacakKaydi = { bulgular: kontrol.bulgular.map((b) => ({ ...b, paragrafId: bul(b) })), notlar: [...kontrol.kontrolNotlari] };
  if (kayit.bulgular.length === 0 && kayit.notlar.length === 0) {
    if (kayitlar.delete(t.id)) duyur();
    return kayit;
  }
  kayitlar.set(t.id, kayit);
  duyur();
  return kayit;
}

export const dogrulanacakOku = (id: string): DogrulanacakKaydi | undefined => kayitlar.get(id);

/** The record kept with a draft comes back with it. */
export function dogrulanacakGeriKoy(id: string, kayit: DogrulanacakKaydi): void {
  kayitlar.set(id, kayit);
  duyur();
}

export function dogrulanacakSil(id: string): void {
  if (kayitlar.delete(id)) duyur();
}

export function dogrulanacakTemizle(): void {
  if (kayitlar.size === 0) return;
  kayitlar.clear();
  duyur();
}

/**
 * The findings that still apply: one linked to a paragraph stands while that paragraph still holds the flagged words, so a lawyer
 * who rewrites the sentence clears it by working. A finding of the paper as a whole stays.
 */
export function canliBulgular(t: TaslakOzeti, kayit: DogrulanacakKaydi | undefined): DogrulanacakBulgu[] {
  if (!kayit) return [];
  return kayit.bulgular.filter((b) => {
    if (!b.paragrafId) return true;
    const p = t.paragraflar.find((x) => x.id === b.paragrafId);
    if (!p) return false;
    const aranan = bosluksuz(b.metin);
    return aranan === "" || bosluksuz(p.metin).includes(aranan);
  });
}

/** Both counts of the chip and of the gate: the yellow ones the lawyer should verify, and the red ones that are shown before a file leaves. */
export function bulguSayilari(bulgular: readonly KontrolBulgusu[]): { dogrulanacak: number; kirmizi: number } {
  return { dogrulanacak: bulgular.filter((b) => b.seviye !== "bilgi").length, kirmizi: bulgular.filter((b) => b.seviye === "hata").length };
}

const bos: DogrulanacakKaydi | undefined = undefined;
/** The findings of a draft; the screen draws again when they change. */
export function useDogrulanacak(id: string): DogrulanacakKaydi | undefined {
  return useSyncExternalStore(
    (f) => {
      dinleyici.add(f);
      return () => void dinleyici.delete(f);
    },
    () => kayitlar.get(id) ?? bos,
    () => bos,
  );
}
