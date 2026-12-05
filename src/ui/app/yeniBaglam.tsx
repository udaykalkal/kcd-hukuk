import { createContext, useContext } from "react";

/** The record a screen is on when it opens "Yeni": the form then starts with that dosya or müvekkil chosen. */
export interface YeniBaglami {
  dosya?: string;
  muvekkil?: string;
  /** The Drive id of an office template to start from ("Bununla yaz"). */
  sablon?: string;
  /** A date the Asistan found in an answer ("GG.AA.YYYY") and the line it stood in: the deadline form starts with the day filled; nothing is chosen for the lawyer. */
  sure?: { tarih: string; baslik: string };
  /** What a sentence to the Asistan already said about the record ("yarına görev ekle: müvekkili ara"); nothing is saved until the lawyer saves it. */
  ilk?: { metin?: string; tarih?: string; saat?: string; tutar?: string; aciklama?: string };
  /** What a new file or client starts filled in with (from a draft, or from the file it follows on). */
  on?: YeniOn;
}

export interface YeniOn {
  tur?: string;
  muvekkil?: string;
  mahkeme?: string;
  esas?: string;
  karsi?: string;
  sorumlu?: string;
  /** A new client's name. */
  ad?: string;
  /** The file the new one follows on: both get a note that links them. */
  devam?: string;
  /** What the new file is about (a follow-on file starts with the earlier subject or the name of the next stage). */
  konu?: string;
  /** The earlier file's court and number: shown to the lawyer and written in the linking note; the new court is a new one. */
  oncekiMerci?: string;
  oncekiEsas?: string;
  oncekiKonu?: string;
  /** The side the client holds in the new file (Alacaklı, Davacı, Sanık…), carried only when the earlier file recorded one. */
  taraf?: string;
}

export interface YeniErisimi {
  /** Opens the Yeni window on one kind (empty: the lawyer picks), with the record already chosen when given. */
  ac: (kalem?: string, baglam?: YeniBaglami) => void;
}

/** What `Kabuk` provides; a screen drawn on its own (a test, a gallery) gets a hook that does nothing. */
export const YeniBaglam = createContext<YeniErisimi>({ ac: () => undefined });

/** The one way a screen opens the Yeni window ("Duruşma ekle", "Masraf ekle" on a dosya page and the like). */
export const useYeni = (): YeniErisimi => useContext(YeniBaglam);
