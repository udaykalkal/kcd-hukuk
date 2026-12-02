import { borcluOdemesiMi } from "../../../alan/dosya/sorguBorcluOdemesi";

/**
 * A row of the notes list carries its type in the type column. Two kinds are records, not notes (20-UA-04): a saved calculation
 * (`hesap|…`, its table period) and a debtor's payment (`borclu-odeme|…`). Neither is ever handed to the assistant as the file's
 * notes: a model is told what the lawyers wrote, not the office's figures.
 */
export const hesapKaydiMi = (tur: string): boolean => tur.startsWith("hesap|");

/** A plain note: no saved calculation, no debtor's payment. */
export const duzNotMu = (n: { tur?: string }): boolean => !hesapKaydiMi(n.tur ?? "") && !borcluOdemesiMi(n.tur ?? "");

/** The notes that may go into the assistant's request, as plain lines. */
export function asistanNotlari(notlar: readonly { metin: string; tur?: string }[]): string[] {
  return notlar.filter(duzNotMu).map((n) => n.metin);
}
