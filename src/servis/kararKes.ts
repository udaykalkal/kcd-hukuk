import { akilliKes } from "../gizlilik/kes";

/** Characters of a decision's text a summary reads. */
const OZET_SINIRI = 20_000;

/** A long decision for its summary: the beginning, the paragraphs that touch the question and the end, where the ruling is. */
export const kararOzetiMetni = (metin: string, soru: string): string => akilliKes(metin, OZET_SINIRI, soru);
