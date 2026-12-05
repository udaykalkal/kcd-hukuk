import type { HukukiSoru, Yon } from "../../../alan/belge/sorgular";
import type { EmsalEki, SecilenKarar } from "../belge/BelgeIctihat";
import type { OneriHedefi } from "../belge/sohbetDurum";

/** An open draft the Asistan may write into: "Taslağa uygula" puts an answer into the paper, "Geri al" takes the last one back. */
export interface AcikTaslak {
  /** The id of the open paper: the answer it came from offers no second opening. */
  belge?: string;
  /** `gorunur`: the paper is on screen (absent = yes); `sunuldu`: it is filed (absent = no). */
  baglam?(): { ad: string; metin: string; secilen: string; kayitliSurum?: number; hedef: OneriHedefi; gorunur?: boolean; sunuldu?: boolean; paragraflar?: readonly { id: string; metin: string }[] } | undefined;
  uygula(metin: string, hedef?: OneriHedefi): boolean;
  /** "Belgeyi bununla değiştir": the whole text of the paper is replaced; the old text stays as a version and `geriAl` brings it back. */
  yeniden?(metin: string): boolean;
  /** The caret goes to that paragraph (18-B-06); absent on a handle that cannot jump. */
  git?(paragrafId: string): void;
  geriAl(): boolean | void;
  /** "Taslağa ekle" on an emsal candidate: the künye goes in at the caret. */
  atifEkle?(k: SecilenKarar): boolean;
  /** A passage or the lawyer's summary of an emsal decision goes into the paper. */
  emsalEkle?(k: SecilenKarar, ek: EmsalEki, soru: HukukiSoru | undefined, yon: Yon | undefined): boolean;
}

/** The dosya a conversation belongs to: its kayıt no, a short title and its Drive folder (empty when none is bound). */
export interface KonusmaDosyasi {
  kayitNo: string;
  baslik: string;
  klasor: string;
  /** What "Emsal bul" reads when no draft is open: the dosya's fields, saved Dava özeti and latest notes as one text, and the names that never go into a search. */
  emsal?: { metin: string; adlar: readonly string[] };
  /** The file's notes (the notes list, oldest first, each with its type). What goes to the assistant is filtered here, at the hand-over: a saved calculation and a debtor's payment are never notes (20-UA-04). */
  notlar?: readonly { metin: string; tur?: string }[];
  /** What the empty conversation suggests: days to the next hearing (0 = today) and the name of the nearest open deadline. */
  oneri?: { durusmaGunSonra: number | null; acikSure: string | null; /** "14.12.2026 10:00" or "bugün 14:45". */ durusmaZamani?: string; /** "10.12.2026". */ sureSonGun?: string };
}

/** Where the conversation is drawn: the Asistan page, a file's panel, or the document window's side panel. */
export type KonusmaYeri = "sayfa" | "dosya" | "belge";

export const RAPORLAR = ["Durum", "İnceleme", "Kronoloji"] as const;
export type RaporTuru = (typeof RAPORLAR)[number];

/** The line under the box: what is hidden where (02-ASISTAN.md section 1). */
/** The one short quiet line under the box; the full sentence opens from "Ayrıntı". */
export const GIZLILIK_KISA = "Gelir tutarı, T.C., telefon ve IBAN modele gitmez.";
export const GIZLILIK = "Belgelerdeki gelir tutarları ile telefon, T.C., IBAN ve banka numaraları modele gitmez. Soruya kendi yazdığınız tutar gider. Adlar gider; dosyada “/maskele” tarafların adını gizler.";
