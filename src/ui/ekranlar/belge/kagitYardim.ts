import type { MutableRefObject, ReactNode } from "react";
import type { BicimliParagraf, Oneri, Paragraf, Secim } from "../../../alan/belge/sorgular";
import type { AgentAkisi, AgentIslemleri } from "./BelgeParagraf";
import type { SecimDurum, SecimIslemleri } from "./SecimAgent";

export type Sonuc = { par: Paragraf[]; secim: Secim };

export const STILLER: readonly (readonly [Paragraf["rol"], string])[] = [
  ["baslik", "Başlık"],
  ["bolum", "Bölüm başlığı"],
  ["govde", "Gövde"],
  ["madde", "Madde"],
  ["ek", "Ek"],
  ["imza", "İmza"],
];


/** What the pages around the paper (the Agent, the İçtihat tab) may do to it: put paragraphs in, take the last one back. */
export interface KagitIslemleri {
  /**
   * Puts paragraphs where the caret is: they replace the selected words when there are some, else go in at the caret,
   * else (the paper was never touched) at its end. `nokta` is a drop point on the screen: the caret goes there first.
   * One undo step. False when the paper cannot be edited.
   */
  ekle(par: readonly BicimliParagraf[], secenek?: { hedef?: Secim; nokta?: { x: number; y: number }; /** A single inline piece gets a space before it when the caret follows a word. */ bosluk?: boolean; /** Selected words stay: the piece goes in after them instead of replacing them. */ secimSonrasi?: boolean; sonra?: (par: Paragraf[], yeniId: () => string) => Paragraf[] }): boolean;
  geriAl(): void;
  /** The words selected in the paper now (or last), "" when none. */
  secilen(): string;
  hedef(): Secim;
  /** Puts `yeni` over exactly these words (one undo step); the words' new place, null when the paper cannot be edited. */
  secimiDegistir(s: Secim, yeni: string): Secim | null;
  /** The text of the paragraph that holds the caret (or last held it). */
  imlecMetni(): string;
}


let kimlikSayaci = 0;
let adimSayaci = 0;
/** The next number for an outside edit's undo group (each is its own undo step). */
export const yeniAdim = (): number => (adimSayaci += 1);
/** A paragraph id nobody used in this paper (ids of removed paragraphs are not handed out again in this session). */
export function idUretici(par: readonly Paragraf[]): () => string {
  const kullanilan = new Set(par.map((p) => p.id));
  return () => {
    let id = "";
    do {
      kimlikSayaci += 1;
      id = `e${kimlikSayaci}`;
    } while (kullanilan.has(id));
    kullanilan.add(id);
    return id;
  };
}

export const imlec = (p: number, o: number): Secim => ({ bas: { p, o }, son: { p, o } });
export const ayniSecim = (a: Secim | null, b: Secim | null): boolean => a === b || (!!a && !!b && a.bas.p === b.bas.p && a.bas.o === b.bas.o && a.son.p === b.son.p && a.son.o === b.son.o);

/** What the paper is given by the document window. */
export interface KagitOzellikleri {
  taslakId: string;
  paragraflar: readonly Paragraf[];
  oneri: Oneri | undefined;
  duzenlenebilir: boolean;
  modelli: boolean;
  /** The paragraph the Agent is rewriting now, and how far it is. */
  akisId: string | null;
  akis: AgentAkisi | null;
  hata: { id: string; metin: string } | null;
  islem: AgentIslemleri;
  /** The paragraphs after an edit made here. */
  onDegis(par: Paragraf[]): void;
  /** The paragraph that holds the caret (null when the paper lost focus). */
  onOdak(id: string | null): void;
  /** Asks the paper to show a paragraph (and put the caret in it when `odakla`). */
  odakIste: { id: string; odakla: boolean; n: number } | null;
  /** Filled with the paper's own commands for the panels beside it. */
  islemRef?: MutableRefObject<KagitIslemleri | null>;
  /** A decision dragged from the İçtihat tab was dropped on the paper at this point. */
  onKararBirak?: ((veri: string, nokta: { x: number; y: number }) => void) | undefined;
  /** The person's last Agent instructions, newest first. */
  talimatGecmisi?: readonly string[];
  /** For a draft that came from a şablon: how far it has left it; null when the check is not shown. */
  sablon?: { sapma: number; donuldu: boolean; notlar: { yer: string; mevcut: string }[]; onDuzelt(): void; onGeriAl(): void } | null;
  /** More of the Agent bar, drawn under the paragraph's own Agent card. */
  ek?: ReactNode;
  asistanAlani?: HTMLElement | null | undefined;
  onAsistan?(): void;
  /** The Agent over selected words: its state and commands (absent without a model). */
  secimAgent?: { durum: SecimDurum; islem: SecimIslemleri } | undefined;
}
