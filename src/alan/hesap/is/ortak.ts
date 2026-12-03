import { red, type Alan, type Red } from "../isCezaKit";

export { cikti } from "../isCezaKit";

/** Fields that several iş hukuku calculators share. */
export const DAMGA_ALANI: Alan = {
  ad: "damga",
  etiket: "Damga vergisi oranı (%)",
  tur: "yuzde",
  tablo: { ad: "sgk-parametreleri", baslik: "Damga vergisi oranı", deger: "Damga vergisi oranı" },
};

/** The day the wage belongs to, for the stamp-duty rate of a compensation that has no exit day in its form (release 2.22, R-4). Empty: today's rate. */
export const UCRET_GUNU_ALANI: Alan = {
  ad: "ucretGunu",
  etiket: "Ücretin ait olduğu gün",
  tur: "tarih",
  istege: true,
  not: "Boşsa bugünün damga vergisi oranı; ücretin ait olduğu günü yazarsanız o günün oranı okunur",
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
