import type { IkonAd } from "../../app/Ikon";
import type { KonusmaDosyasi } from "../asistan/AsistanKonusma";

/** How a save to Drive is written into the draft's history; the next file's version is counted from these lines. */
export const DRIVE_IZI = "Drive'a kaydedildi";
export const SEKME = ["kontrol", "belge"] as const;
export type PanelSekme = (typeof SEKME)[number] | "agent" | "ictihat";
export type Sekme = PanelSekme | "paper";
/** Four tabs at most (19-UA-03): Kontrol holds the fields to fill, Belge holds the versions and the workflow. */
export const SEKME_AD: Record<PanelSekme, string> = { agent: "Asistan", ictihat: "İçtihat", kontrol: "Kontrol", belge: "Belge" };
export const SEKME_IKON: Record<PanelSekme, IkonAd> = { agent: "spark", ictihat: "ictihat", kontrol: "check", belge: "file" };

/** The Agent that works on this draft with the lawyer: the dosya's own conversation, the same one the dosya page shows. */
export interface BelgeAgent {
  simdi: Date;
  dosya: KonusmaDosyasi;
}

/** The small line of news above the paper: an error or a confirmation, with at most one button. */
export type Ileti = { hata: boolean; metin: string; eylem?: { ad: string; yap: () => void } } | null;
/** The window that is open over the document window, if any. */
export type Pencere = "drive" | "sunuldu" | "dosyala" | "sureler" | null;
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
