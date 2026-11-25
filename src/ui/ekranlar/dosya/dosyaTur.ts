import type { DosyaTur } from "../../../alan/dosya/sorgular";
import type { Sekme } from "./listeAdres";

/** The words of each kind of dosya on its page. */
export const TUR_AD: Record<DosyaTur, string> = {
  dava: "Dava",
  icra: "İcra takibi",
  sorusturma: "Soruşturma",
  arabuluculuk: "Arabuluculuk",
};

/** The Dosyalar list tab that holds each kind: the crumb's second step leads back to it. */
export const LISTE_SEKME: Record<DosyaTur, Exclude<Sekme, "Müvekkiller">> = {
  dava: "Davalar",
  icra: "İcra",
  sorusturma: "Soruşturma",
  arabuluculuk: "Arabuluculuk",
};

export const KARSI: Record<DosyaTur, string> = {
  dava: "Karşı taraf",
  icra: "Borçlu",
  sorusturma: "Karşı taraf",
  arabuluculuk: "Karşı taraf",
};

export const MERCI: Record<DosyaTur, string> = {
  dava: "Mahkeme",
  icra: "İcra dairesi",
  sorusturma: "Savcılık",
  arabuluculuk: "Arabuluculuk bürosu",
};
