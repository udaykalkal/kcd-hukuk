import type { YazimTuru } from "../yazim";

/** How one sheet field becomes a record field. `varsayilan` (the field's own type, from the schema) is used where nothing is said. */
export type Islem =
  | { i: "varsayilan" }
  | { i: "hic" }
  | { i: "duz" }
  | { i: "isMetni" }
  | { i: "ekip" }
  /** Who or what wrote the line (a person of the team, a script, a former user): placed when the rules can, otherwise kept as typed, never a question. */
  | { i: "yazan" }
  /** A description of related files: record numbers, or a court and esas, or text. */
  | { i: "bagliDosya" }
  | { i: "ekipListe" }
  | { i: "drive" }
  | { i: "driveVeyaMetin" }
  | { i: "etiketler" }
  | { i: "adListesi" }
  | { i: "vergiNo" }
  | { i: "odeyen" }
  | { i: "paraBirimi" }
  | { i: "secim"; liste: readonly string[]; esanlam?: Readonly<Record<string, string>> }
  | { i: "bag"; koleksiyonlar: readonly string[]; tek?: boolean }
  | { i: "bagHerhangi" }
  | { i: "bagMuvekkilDosya" }
  /** A name typed where a number should be: used only when the row has no link, and then looked up among the müvekkiller. */
  | { i: "tembelAd"; bag: string };

export type Alan = Islem & { hedef?: string; varsayilan?: string };

export interface KaynakSekme {
  /** The tab kind word. */
  tur: string;
  /** Constant fields every record of this tab gets (`tur: "dava"`). */
  ek?: Readonly<Record<string, string>>;
  /** The dosya's kind where a writing rule depends on it. */
  dosyaTuru?: string;
  /** Overrides for this tab only. */
  alanlar?: Readonly<Record<string, Alan>>;
}

export interface Spec {
  koleksiyon: string;
  yazim?: YazimTuru;
  kaynaklar: readonly KaynakSekme[];
  /** The schema field that holds the record number. */
  idAlan: string;
  /** `ilk`: a repeated number keeps its first row; `cogalt`: an append-only log, a repeated number gets a suffix. */
  tekrar: "ilk" | "cogalt";
  alanlar: Readonly<Record<string, Alan>>;
  /** The currency of the money fields: a constant, or the sheet field holding it. */
  para?: { sabit: string } | { alan: string };
}

export const GOREV_DURUMLARI = ["Açık", "Tamamlandı", "İptal"] as const;
export const SURE_DURUMLARI = ["Onaylandı", "Yapıldı", "İptal"] as const;
export const TEBLIGAT_DURUMLARI = ["Okunmadı", "Okunuyor", "Onay bekliyor", "Onaylandı", "Yoksayıldı"] as const;
export const ESMM = ["Kesildi", "Kesilmedi", "Gerekmez"] as const;
