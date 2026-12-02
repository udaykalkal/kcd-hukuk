import type { DosyaDeposu } from "../../../alan/dosya/depo";
import type { KontrolKurali } from "../../../alan/hukuk/kontrolKurallari";
import { onayliBelgeNotlariSec, onayliKontrolKurallari } from "../../../alan/hukuk/sorguOnay";
import { depoKur } from "../../../oturum/komutlar";
import { asistanBaglami } from "../../../servis/asistan";

/**
 * The lawyers' confirmed legal rows for the screens' callers (20-UA-03). With no store (not connected) nothing is returned and the
 * engine uses its plain rows exactly as before; with a store but no stored confirmation the rows equal the plain ones.
 */
export type OfisMagazasi = Parameters<typeof depoKur>[0];

/** The office store of the signed-in session, or null when there is none to read. */
export function onayDeposu(m: OfisMagazasi | null | undefined): DosyaDeposu | null {
  if (!m) return null;
  const d = depoKur(m);
  return d.ok ? d.deger : null;
}

/** The paper checker's rows with the stored confirmations; undefined without a store. */
export function onayliKurallar(depo: DosyaDeposu | null): readonly KontrolKurali[] | undefined {
  return depo ? onayliKontrolKurallari(depo) : undefined;
}

/** What the request of a turn gets from the stored confirmations: the checker's rows, and for "yaz" the drafting notes. */
export function istekOnayi(depo: DosyaDeposu | null, p: { is: string; soru: string; sablonAd: string; dosyaNo: string | undefined; bugun: string }): { kurallar?: readonly KontrolKurali[]; belgeNotlari?: string[] } {
  if (!depo) return {};
  const kurallar = onayliKontrolKurallari(depo);
  if (p.is !== "yaz") return { kurallar };
  // the same inputs the engine's own pick uses: the question, the template's name, the file's kind and the client's side
  const d = p.dosyaNo ? asistanBaglami(depo, undefined, p.bugun, p.dosyaNo, { disMetin: true }).dosya : undefined;
  const notlar = onayliBelgeNotlariSec(depo, p.soru, p.sablonAd, { ...(d?.tur ? { dosyaTuru: d.tur } : {}), ...(d?.sifat ? { sifat: d.sifat } : {}) });
  return { kurallar, belgeNotlari: notlar };
}
