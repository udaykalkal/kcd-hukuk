// Cases where a tool gave a confident wrong answer (audit of 27.11.2026: F01, F03, F04, F07, F08, F22, F23, F34, N-11).
// Until the full rule is signed by a lawyer, no result is shown for them (owner's decision, 28.11.2026).
import { red, type Red } from "./isCezaKit";

/** The refusal of a case the tool does not yet decide correctly: why, and what stays to be done. */
export const sonucYok = (neden: string): Red => red(`${neden} Bu durum için sonuç gösterilmiyor; avukat kendisi değerlendirmeli.`);
