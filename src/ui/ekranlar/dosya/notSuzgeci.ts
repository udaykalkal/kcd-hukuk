import { borcluOdemesiMi } from "../../../alan/dosya/sorguBorcluOdemesi";
import { duzNotMu } from "../asistan/notFiltre";

/**
 * A note row with a type before a bar is a record, not a note (`hesap|…` a saved calculation, `borclu-odeme|…` a debtor's
 * payment). One rule in one place (20-UB-07):
 *  - the notes LIST of a file draws a saved calculation with its own marked line and leaves a debtor's payment to its own list;
 *  - whatever LEAVES the page (the precedent search text, the printed summary, the assistant's notes) takes plain notes only.
 */
export const notListesi = <T extends { tur?: string }>(notlar: readonly T[]): T[] => notlar.filter((n) => !borcluOdemesiMi(n.tur ?? ""));
export const duzNotlar = <T extends { tur?: string }>(notlar: readonly T[]): T[] => notlar.filter(duzNotMu);
