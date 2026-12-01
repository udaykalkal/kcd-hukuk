import type { KararParca, KontrolDosyasi, PasajSonucu, Taslak } from "../../../alan/belge/sorgular";
import type { Oturum } from "../../../oturum/oturum";
import type { IctihatPlug } from "../../../servis/ictihat";

// The shapes "Emsalle güçlendir" works with (see EmsalleGuclendir.tsx).

/** What the strengthening needs from the window: the draft as it is now, the paper's selection, and the ways to change the paper. */
export interface GuclendirBaglami {
  oturum: Pick<Oturum, "al" | "modelSor" | "belgeMetni">;
  simdi: string;
  /** The İçtihat service; null when the program is not connected to one. */
  plug: IctihatPlug | null;
  taslak(): Taslak;
  /** The words selected in the paper now (or last), "" when none. */
  secilen(): string;
  /** The paragraph that last held the caret. */
  odakParagraf(): string | null;
  /** The facts the draft's dosya carries, only to check an answer against (never sent). */
  dosyaMetni: string;
  /** The dosya's side and parties, only to check a rewrite against (never sent): a version that turns the client's side round is not shown. */
  kontrolDosyasi?: KontrolDosyasi;
  /** The dosya's own fields, only to derive the search words (the court, the subject, the parties to leave out). */
  dosya?: { konu?: string; mahkeme?: string; tur?: string; taraflar?: string[] };
  /** Puts a version into the paper: over the selection (`secili`), else over the paragraph (`degistir`) or as a new paragraph after the caret (`ekle`). */
  uygula(g: { tur: "degistir" | "ekle"; yeni: string; secili: string; paragrafId: string | null; ne: string }): boolean;
  geriAl(): void;
}

export interface Karar {
  parca: KararParca;
  kimlik: string;
  secili: boolean;
  /** Why it was found: the score and the search words its text holds. */
  neden: string;
  /** The length of the full text, as the search said it. */
  uzunluk: number;
  /** The passages cut from its full text, once it was read. */
  pasaj?: PasajSonucu | undefined;
}

export interface Surum {
  metin: string;
  uygulandi: boolean;
  /** Calm notes under the version (a statute citation to verify). */
  sakin?: string[];
}

/** The court sources of the İçtihat service the search may be narrowed to. */
export const KAYNAK_SECENEK: readonly { id: string; ad: string }[] = [
  { id: "", ad: "Tümü" },
  { id: "yargitay", ad: "Yargıtay" },
  { id: "danistay", ad: "Danıştay" },
  { id: "emsal", ad: "Emsal" },
];

