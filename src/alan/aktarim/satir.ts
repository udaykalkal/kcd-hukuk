import type { AktarimBuro, AktarimEkip } from "./tip";
import type { Toplayici } from "./toplayici";

/** A link a record holds, kept to see afterwards whether it points to a record. */
export interface BagKaydi {
  alan: string;
  hedefler: string[];
  koleksiyonlar: string[];
  /** `false` where the target may rightly be gone (an activity line about a removed record). */
  kontrol: boolean;
}

export interface SatirBaglami {
  ekip: readonly AktarimEkip[];
  burolar: readonly AktarimBuro[];
  topla: Toplayici;
  /** The id a link's text points to once collisions kept their tags. */
  kimlikSon: (token: string) => string;
  /** Folded müvekkil name → the ids that carry it. */
  muvekkilAdlari: ReadonlyMap<string, readonly string[]>;
  /** The müvekkil records of each dosya, for a label that fits several müvekkiller. */
  dosyaMuvekkilleri: ReadonlyMap<string, readonly string[]>;
  /** The müvekkiller a typed name is a whole-word part of (company tail left out): the weaker match. */
  muvekkilKismi: (ad: string) => readonly { id: string; ad: string }[];
}

export interface SatirSonucu {
  alanlar: Record<string, unknown>;
  ham: Record<string, string>;
  baglar: BagKaydi[];
}

/** Text with single spaces inside each line and no empty line runs; the words are not touched. */
export const duzMetin = (s: string): string =>
  s
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[\t  ]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
