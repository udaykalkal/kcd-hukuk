import { katla } from "../../cekirdek/katla";
import type { TurIs } from "./turKur";

/** One entry of a folder tree as the caller found it (names and dates, no content). */
export interface KlasorOgesi {
  id: string;
  ad: string;
  tur: "dosya" | "klasor";
  /** ISO date of the last change. */
  tarih?: string;
  mime?: string;
  cocuklar?: readonly KlasorOgesi[];
}

export interface OnerilenBelge {
  id: string;
  ad: string;
  tarih: string;
  /** 1 decisions and minutes · 2 petitions · 3 reports and contracts · 4 service papers · 5 receipts, annexes and the rest. */
  katman: 1 | 2 | 3 | 4 | 5;
}

const OKUNUR = /\.(?:pdf|docx?|udf|txt|rtf|odt)$/i;
const GOOGLE_BELGE = "application/vnd.google-apps.document";
/** "şablon", "şablonu", "Şablonlar": in a file or sub-folder name. */
const SABLON_ADI = /(?<![a-z])sablon/;

const KATMANLAR: { katman: 1 | 2 | 3 | 4; re: RegExp }[] = [
  { katman: 1, re: /(?<![a-z])(?:karar|ilam|hukum|tutana[kg]|zabit|celse|gerekceli)/ },
  { katman: 2, re: /(?<![a-z])(?:dilekce|cevap|itiraz|beyan|ihtarname|ihtar|talep|istinaf|temyiz|savunma|iddianame)/ },
  { katman: 3, re: /(?<![a-z])(?:bilirkisi|rapor|sozlesme|protokol|kira|vekaletname)/ },
  { katman: 4, re: /(?<![a-z])(?:teblig|tebligat|mazbata|davetiye|odeme\s+emri|zarf|barkod|uets)/ },
];

const katmanBul = (ad: string): 1 | 2 | 3 | 4 | 5 => KATMANLAR.find((k) => k.re.test(katla(ad)))?.katman ?? 5;
const sirala = (a: OnerilenBelge, b: OnerilenBelge): number => a.katman - b.katman || (a.tarih < b.tarih ? 1 : a.tarih > b.tarih ? -1 : 0);

/** How many documents each job proposes: a summary reads twelve, the others eight. */
const SINIR = (is: TurIs): number => (is === "ozetle" ? 12 : 8);
const TEBLIGAT_AYIRMA = 2;

/**
 * Proposed documents together with how many readable non-template documents were left out (2.35 Y1).
 * If service papers (tier 4) would be cut, up to 2 places go to the newest of them, taking the places of the lowest-ranked
 * other entries; the limit stays 8 / 12 and display order stays tier, then newest.
 */
export function klasorOnerisiOzeti(agac: readonly KlasorOgesi[], is: TurIs): { belgeler: OnerilenBelge[]; kalan: number } {
  const dosyalar: KlasorOgesi[] = [];
  const topla = (liste: readonly KlasorOgesi[]): void => {
    for (const o of liste) {
      // a template is not one of the case's papers: it is read only when the lawyer picks it
      if (SABLON_ADI.test(katla(o.ad))) continue;
      if (o.tur === "dosya") dosyalar.push(o);
      else topla(o.cocuklar ?? []);
    }
  };
  topla(agac);
  const sirali = dosyalar
    .filter((o) => OKUNUR.test(o.ad) || o.mime === GOOGLE_BELGE)
    .map((o) => ({ id: o.id, ad: o.ad, tarih: o.tarih ?? "", katman: katmanBul(o.ad) }))
    .sort(sirala);
  const sinir = SINIR(is);
  if (sirali.length <= sinir) return { belgeler: sirali, kalan: 0 };
  const ilk = sirali.slice(0, sinir);
  const tebligatlar = sirali.filter((b) => b.katman === 4);
  const hedef = Math.min(TEBLIGAT_AYIRMA, tebligatlar.length);
  const mevcut = ilk.filter((b) => b.katman === 4).length;
  const belgeler = mevcut < hedef
    ? [...sirali.filter((b) => b.katman !== 4).slice(0, sinir - hedef), ...tebligatlar.slice(0, hedef)].sort(sirala)
    : ilk;
  return { belgeler, kalan: sirali.length - belgeler.length };
}

/**
 * The folder's documents in the order they should be read: decisions and minutes, then petitions, then expert reports and
 * contracts, then service papers, then receipts and annexes; newest first inside a tier. Kinds the program cannot read are
 * skipped. The folder's own files and those of every sub-folder given. Pure; the tree is given in, nothing is fetched.
 */
export function onerilenKlasorBelgeleri(agac: readonly KlasorOgesi[], is: TurIs): OnerilenBelge[] {
  return klasorOnerisiOzeti(agac, is).belgeler;
}
