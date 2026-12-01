/**
 * The context contract of the forms (R 8-A): a form starts on the client or file of the record that is open, and on nothing
 * otherwise. It is never filled with the first one of a list, and it cannot be saved until a record is chosen.
 */
export type SecimTuru = "muvekkil" | "dosya";

/** The sentence a form shows (as the reason its save button is closed) while no record is chosen. */
export const SECIM_ISTEGI: Readonly<Record<SecimTuru, string>> = { muvekkil: "Müvekkil seçin.", dosya: "Dosya seçin." };

/** What a form starts with: the open record's number, or empty. Never a record that merely comes first. */
export function baslangicSecimi(baglam: string | null | undefined): string {
  return (baglam ?? "").trim();
}

/** Empty when a record is chosen, else the sentence that says one must be. */
export function secimEksik(tur: SecimTuru, secim: string | null | undefined): string {
  return baslangicSecimi(secim) === "" ? SECIM_ISTEGI[tur] : "";
}
