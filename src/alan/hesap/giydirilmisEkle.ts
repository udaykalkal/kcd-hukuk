import { kurusOku, liraMetni, type Kurus } from "../../cekirdek/para";
import { giydirilmis } from "./is/giydirilmis";

/**
 * The giydirilmiş ücret adder (decision D-4b, release 2.20): beside every field that asks an "aylık giydirilmiş brüt ücret" the
 * lawyer may add çıplak ücret, yol, yemek, prim, yıllık ikramiye and other regular payments; the sum is the engine's own
 * `giydirilmis` and fills that field. The screen draws the adder; this is the data and the arithmetic.
 *
 * The fields below are the ones of the catalogue whose label says "giydirilmiş" (a loop test over all 74 keeps this list equal to
 * the catalogue): a new calculator with such a field fails that test until it is listed here.
 */
export const GIYDIRILMIS_ALANLARI: readonly { id: string; alan: string }[] = [
  { id: "kidem", alan: "aylik" },
  { id: "ihbar", alan: "aylik" },
  { id: "iseiade", alan: "aylik" },
  { id: "kotuniyet", alan: "aylik" },
];

export const giydirilmisAlanlari = (): readonly { id: string; alan: string }[] => GIYDIRILMIS_ALANLARI;

/** The field of this calculator that takes the sum, or null when it has none. */
export const giydirilmisAlani = (hesapId: string): string | null => GIYDIRILMIS_ALANLARI.find((x) => x.id === hesapId)?.alan ?? null;

export interface GiydirilmisGirisi {
  ciplak: string;
  yol?: string;
  yemek?: string;
  prim?: string;
  yillik?: string;
  diger?: string;
}

export type GiydirilmisSonucu = { ok: true; aylik: string; gunluk: string } | { ok: false; metin: string };

const para = (ham: string | undefined): Kurus | null | "hata" => {
  const t = (ham ?? "").trim();
  if (!t) return null;
  const k = kurusOku(t.replace(/\s*(?:TL|₺)\s*$/iu, ""));
  return k.ok && k.deger >= 0 ? k.deger : "hata";
};

/** The sum as the field's own writing (`38.000,00`); the çıplak ücret must be more than zero, a blank benefit counts as none. */
export function giydirilmisEkle(g: GiydirilmisGirisi): GiydirilmisSonucu {
  const ciplak = para(g.ciplak);
  if (ciplak === null || ciplak === "hata" || ciplak <= 0) return { ok: false, metin: "Çıplak ücret sıfırdan büyük bir tutar olmalı." };
  const ek: Partial<Record<"yol" | "yemek" | "prim" | "yillik" | "diger", Kurus>> = {};
  const adlar = { yol: "Yol yardımı", yemek: "Yemek yardımı", prim: "Aylık prim", yillik: "Yıllık ödemeler", diger: "Diğer ödemeler" } as const;
  for (const alan of ["yol", "yemek", "prim", "yillik", "diger"] as const) {
    const k = para(g[alan]);
    if (k === "hata") return { ok: false, metin: `${adlar[alan]} okunamadı; tutarı 1.250,00 gibi yazın.` };
    if (k !== null) ek[alan] = k;
  }
  const h = giydirilmis({ ciplak, ...ek });
  if (!h.ok) return { ok: false, metin: h.metin };
  const aylik = h.deger.aylik;
  const gunluk = h.deger.gunluk;
  if (aylik === undefined || gunluk === undefined) return { ok: false, metin: "Toplam hesaplanamadı." };
  return { ok: true, aylik: liraMetni(aylik as Kurus), gunluk: liraMetni(gunluk as Kurus) };
}
