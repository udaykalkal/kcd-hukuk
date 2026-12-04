import type { IkonAd } from "../../app/Ikon";
import type { KonusmaDosyasi } from "../asistan/AsistanKonusma";

/** How a save to Drive is written into the draft's history; the next file's version is counted from these lines. */
export const DRIVE_IZI = "Drive'a kaydedildi";
export const SEKME = ["kontrol", "belge"] as const;
export type PanelSekme = (typeof SEKME)[number] | "agent" | "ictihat";
export type Sekme = PanelSekme | "paper";
/** Four tabs at most (19-UA-03): Kontrol holds the fields to fill, Sürümler holds the versions; the workflow parts are sheets of the ⋯ menu. */
export const SEKME_AD: Record<PanelSekme, string> = { agent: "Asistan", ictihat: "İçtihat", kontrol: "Kontrol", belge: "Sürümler" };
export const SEKME_IKON: Record<PanelSekme, IkonAd> = { agent: "spark", ictihat: "ictihat", kontrol: "check", belge: "file" };

/** The Agent that works on this draft with the lawyer: the dosya's own conversation, the same one the dosya page shows. */
export interface BelgeAgent {
  simdi: Date;
  dosya: KonusmaDosyasi;
  /** The page already runs this dosya's conversation (2.24): the window starts none of its own, gives it a place in the Asistan tab and hands it what the İçtihat tab sends. */
  sayfaninki?: { yer: (el: HTMLDivElement | null) => void; istem: (i: BelgeIstemi) => void };
}

/** A decision sent to the Asistan from the window: the sentence and the source join its box, once per `n`. */
export interface BelgeIstemi { n: number; yazi: string; karar: { ad: string; metin: string } }

/** The small line of news above the paper: an error or a confirmation, with at most one button. */
export type Ileti = { hata: boolean; metin: string; eylem?: { ad: string; yap: () => void } } | null;
/** The window that is open over the document window, if any. */
export type Pencere = "drive" | "sunuldu" | "dosyala" | "sureler" | IsAkisiPenceresi | null;
/** The small sheets of the ⋯ menu's "Belge işlemleri": each holds exactly the fields of one part of the old workflow tab. */
export type IsAkisiPenceresi = "tur" | "inceleme" | "bagli" | "ekler" | "karsilastir" | "notlar";
export const ISAKISI_AD: Record<IsAkisiPenceresi, string> = { tur: "Belge türü ve durumu", inceleme: "İnceleme olarak kaydet", bagli: "Bağlı yeni belge oluştur", ekler: "Ekleri sırala ve paketle", karsilastir: "İki belgeyi karşılaştır", notlar: "Kaynaklı inceleme notları" };
/** What the document window knows of its dosya (the fields the checks and the Drive name need). */
export interface BelgeDosyaBilgisi {
  kayitNo?: string;
  muvekkil?: string;
  tur?: string;
  karsi?: string;
  mahkeme?: string;
  esas?: string;
  konu?: string;
  sifat?: string;
}
