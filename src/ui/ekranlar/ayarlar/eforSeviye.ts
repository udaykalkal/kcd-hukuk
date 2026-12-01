/**
 * The plain effort levels a person sees, and the one place that maps them onto the effort values a model supports.
 * "İşe göre" fixes nothing: the relay picks the effort by the job (a short edit runs lighter than a long draft). It is the default.
 */
export type EforSeviyesi = "ise" | "hizli" | "dengeli" | "derin";

export const EFOR_SEVIYELERI: readonly { id: EforSeviyesi; ad: string }[] = [
  { id: "ise", ad: "İşe göre" },
  { id: "hizli", ad: "Hızlı" },
  { id: "dengeli", ad: "Dengeli" },
  { id: "derin", ad: "Derin" },
];

/** The order the relay's effort values rise in; a value it does not know sorts last. */
const SIRA = ["low", "medium", "high", "xhigh", "max"];
const sirala = (eforlar: readonly string[]): string[] => [...eforlar].sort((a, b) => (SIRA.indexOf(a) + 1 || 99) - (SIRA.indexOf(b) + 1 || 99));

/**
 * The effort value a level stands for among the values the model supports: İşe göre none (""), Hızlı the lowest, Derin the highest,
 * Dengeli "medium" (else the middle one). An empty list means the model has no effort setting: "".
 */
export function eforDegeri(seviye: EforSeviyesi, eforlar: readonly string[]): string {
  const s = sirala(eforlar);
  if (seviye === "ise" || s.length === 0) return "";
  if (seviye === "hizli") return s[0] as string;
  if (seviye === "derin") return s[s.length - 1] as string;
  return s.includes("medium") ? "medium" : (s[Math.floor((s.length - 1) / 2)] as string);
}

/** The level a stored effort value shows as. Nothing stored fixes nothing: İşe göre. */
export function eforSeviyesi(deger: string, eforlar: readonly string[]): EforSeviyesi {
  if (!deger) return "ise";
  const s = sirala(eforlar);
  if (deger === eforDegeri("hizli", s)) return "hizli";
  if (deger === eforDegeri("derin", s)) return "derin";
  return deger === eforDegeri("dengeli", s) ? "dengeli" : SIRA.indexOf(deger) <= SIRA.indexOf("medium") ? "dengeli" : "derin";
}

/** A model with no effort setting shows no effort choice: no values offered, no model chosen, or one that only ranks or embeds text. */
export function eforVarMi(model: string, eforlar: readonly string[]): boolean {
  return eforlar.length > 0 && model !== "" && !/rerank|embed/i.test(model);
}
