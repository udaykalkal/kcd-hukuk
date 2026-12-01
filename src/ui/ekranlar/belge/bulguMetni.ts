import type { KontrolBulgusu, KontrolTuru } from "../../../alan/belge/sorgular";

/** The word a lawyer reads in front of a finding of the checker. */
export const BULGU_TURU: Readonly<Record<KontrolTuru, string>> = {
  sifat_ters: "Taraf sıfatı",
  tutum: "Kabul / ret",
  atif: "Karar atfı",
  olgu: "Olgu",
  alinti: "Alıntı",
  etiket: "Boş ya da bozuk alan",
  mevzuat: "Mevzuat",
  uygulama_dili: "Büro kayıt kodu",
  eski_sablon_sizintisi: "Eski örnekten kalmış",
};

/** One line for a finding: "Karar atfı: E. 2021/4567 K. 2022/890 · Bu karar … uydurma olabilir." */
export const bulguSatiri = (b: Pick<KontrolBulgusu, "tur" | "metin" | "aciklama">): string => `${BULGU_TURU[b.tur]}: ${b.metin ? b.metin + " · " : ""}${b.aciklama}`;
