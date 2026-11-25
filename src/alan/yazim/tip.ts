/** What every writing rule answers: the form to store, whether it differs from what was given, and a question when the rule cannot decide. */
export interface Yazim {
  deger: string;
  degisti: boolean;
  /** Set (and `deger` left exactly as given) when the rules cannot decide: a person must. */
  soru?: string;
  /** A name that ended in "ve diğerleri" / "vd.": `deger` keeps the note in lower case; the import keeps only the names and sets this flag. */
  veDigerleri?: boolean;
  /**
   * Set (and `deger` left exactly as typed) when the rules keep a value as it is because they cannot make it certain: the kind
   * of case, counted in the report. Nobody is asked.
   */
  birakildi?: string;
  /** Several values found in one cell (parties, phone numbers), each already in its written form. */
  parcalar?: string[];
  /** An esas: the kind its word gave ("Soruşturma", "Değişik iş", "İflas") and the former esas. */
  tur?: string;
  eski?: string;
  /** A date: the day in ISO and the hour found in the same cell. */
  iso?: string;
  saat?: string;
}

/** The text of a görev, toplantı or not with the provenance note cut off into its own field. */
export interface MetinYazim extends Yazim {
  kaynak?: string;
}

export const sonuc = (girdi: string, deger: string): Yazim => ({ deger, degisti: deger !== girdi });

/** A value kept as typed, with the kind of case; counted, never asked. */
export const birak = (girdi: string, tur: string): Yazim => ({ deger: girdi, degisti: false, birakildi: tur });

export const soruVer = (girdi: string, soru: string): Yazim => ({ deger: girdi, degisti: false, soru });
