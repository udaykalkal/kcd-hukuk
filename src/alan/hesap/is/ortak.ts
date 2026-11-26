import { red, type Alan, type Red } from "../isCezaKit";

export { cikti } from "../isCezaKit";

/** Fields that several iş hukuku calculators share. */
export const DAMGA_ALANI: Alan = {
  ad: "damga",
  etiket: "Damga vergisi oranı (%)",
  tur: "yuzde",
  tablo: { ad: "sgk-parametreleri", baslik: "Damga vergisi oranı", deger: "Damga vergisi oranı" },
};

export const GV_ORANI_ALANI: Alan = {
  ad: "gv",
  etiket: "Gelir vergisi dilimi (%)",
  tur: "yuzde",
  istege: true,
  not: "Boş bırakılırsa gelir vergisi kesintisi gösterilmez.",
};

export const GIRIS_ALANI: Alan = { ad: "giris", etiket: "İşe giriş tarihi", tur: "tarih" };
export const CIKIS_ALANI: Alan = { ad: "cikis", etiket: "İşten çıkış tarihi", tur: "tarih" };
export const GIYDIRILMIS_ALANI: Alan = {
  ad: "aylik",
  etiket: "Aylık giydirilmiş brüt ücret",
  tur: "para",
  not: "Çıplak ücret ile yol, yemek, prim gibi düzenli ödemelerin toplamı",
};

/** A wage of zero or less has no meaning for any of these calculations. */
export const ucretSart = (aylik: number): Red | null => (aylik > 0 ? null : red("Ücret sıfırdan büyük olmalı."));
