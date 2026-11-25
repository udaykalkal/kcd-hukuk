/** What every writing rule answers: the form to store, whether it differs from what was given, and a question when the rule cannot decide. */
export interface Yazim {
  deger: string;
  degisti: boolean;
  /** Set (and `deger` left exactly as given) when the rules cannot decide: a person must. */
  soru?: string;
  /** A name that ended in "ve diğerleri" / "vd.": `deger` keeps the note in lower case; the import keeps only the names and sets this flag. */
  veDigerleri?: boolean;
}

/** The text of a görev, toplantı or not with the provenance note cut off into its own field. */
export interface MetinYazim extends Yazim {
  kaynak?: string;
}

export const sonuc = (girdi: string, deger: string): Yazim => ({ deger, degisti: deger !== girdi });

export const soruVer = (girdi: string, soru: string): Yazim => ({ deger: girdi, degisti: false, soru });
