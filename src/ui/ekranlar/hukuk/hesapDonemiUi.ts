import { hesapDonemiEskidiMi, hesapTuru, type HesapOkuma } from "../../../alan/hukuk/sorgular";
import type { depoKur } from "../../../oturum/komutlar";

/** The core's own reading of what a saved calculation stored (`src/alan/hukuk/hesapDonemi.ts`), handed on to the screens of Hukuk. */
export { hesapTuru };
export type Okuma = HesapOkuma;

type Depo = Extract<ReturnType<typeof depoKur>, { ok: true }>["deger"];

/** The table whose period was replaced since the note was saved, or null (unknown, unchanged, or the table can no longer answer). */
export function eskiyenTablo(depo: Depo, tur: string): string | null {
  return hesapDonemiEskidiMi(depo, { tur })?.tablo ?? null;
}
