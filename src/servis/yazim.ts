import { alanYaz, onerilenAdlar, tara, YAZIM_TURLERI, type TaramaSonucu, type YazimTuru } from "../alan/yazim";
import type { Magaza } from "../oturum/baglan";
import { yazimBaglami, yazimKayitlari } from "../oturum/yazimSatir";

export type { Duzeltme, TaramaSonucu, YazimSorusu, YazimTuru } from "../alan/yazim";
export { YAZIM_TUR_ADI, YAZIM_TURLERI } from "../alan/yazim";

const BOS: TaramaSonucu = {
  duzeltmeler: [],
  sorular: [],
  turSayisi: { muvekkil: 0, dosya: 0, durusma: 0, gorev: 0, toplanti: 0, not: 0, sure: 0 },
  alanSayisi: {},
  satirSayisi: { muvekkil: 0, dosya: 0, durusma: 0, gorev: 0, toplanti: 0, not: 0, sure: 0 },
};

/** The deviation count over the store the session holds: every proposed correction and every question. Reads only; nothing is written. */
export function yazimTaramasi(m: Magaza | null): TaramaSonucu {
  if (!m || m.durum !== "bagli") return BOS;
  return tara(yazimKayitlari(m).map((k) => k.satir), yazimBaglami(m));
}

/** What a form shows under a field: how the value will be stored (`deger`, when it differs) and the question when the rules cannot decide. Null when the field has no rule. */
export function yazimOnizle(m: Magaza | null, tur: YazimTuru, alan: string, deger: string, dosyaTuru?: string): { deger: string; degisti: boolean; soru?: string } | null {
  const ekip = m ? yazimBaglami(m).ekip : [];
  const t = deger.trim();
  if (t === "") return null;
  return alanYaz(tur, alan, t, { ekip }, dosyaTuru);
}

/** The separate names proposed for a name that looks like several people. */
export const yazimAdlari = onerilenAdlar;

export const TUM_TURLER: readonly YazimTuru[] = YAZIM_TURLERI;
