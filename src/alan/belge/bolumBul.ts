/**
 * Where a named section of a petition stands (2.24): "sonuç ve isteme … ekle" is aimed at the words under that heading.
 * Pure; the paper is given as the texts of its paragraphs.
 */
import { katla } from "../../cekirdek/katla";
import { paragrafRolleri } from "./rol";

export type BolumAdi = "sonuc" | "deliller" | "hukuki" | "aciklamalar" | "konu";

const BASLIK: Readonly<Record<BolumAdi, RegExp>> = {
  sonuc: /^(?:sonuc(?: ve| ?-?u)? (?:istem|talep)[a-z]*|netice(?: ve| ?-?i)? (?:talep|istem)[a-z]*|talep sonucu)/,
  deliller: /^(?:hukuki )?deliller(?:imiz)?(?![a-z])|^delil(?![a-z])/,
  hukuki: /^hukuki (?:sebepler|sebep|nedenler|neden|dayanaklar|dayanak)(?![a-z])/,
  aciklamalar: /^aciklama(?:lar)?(?:imiz)?(?![a-z])/,
  konu: /^(?:dava )?konu(?:su)?(?![a-z])/,
};
const NUMARA = /^(?:\d{1,2}|[IVX]{1,4}|[A-ZÇĞİÖŞÜ])\s*[-.)]\s*/u;
const EKLER = /^ekler?\s*:?/;

/** The words after the heading on its own line; null when the line is not that heading. */
function basliktanSonra(satir: string, ad: BolumAdi): string | null {
  const s = satir.trim().replace(NUMARA, "");
  const m = BASLIK[ad].exec(katla(s));
  if (!m) return null;
  const etiket = s.slice(0, m[0].length);
  const kalan = s.slice(m[0].length).trim();
  // a sentence that merely begins with the word is not a heading: capitals, a colon, or a short line of its own
  if (!(etiket === etiket.toLocaleUpperCase("tr") || kalan.startsWith(":") || (s.length <= 40 && !/[.,;]$/.test(s)))) return null;
  return kalan.replace(/^:/, "").trim();
}

/** The first and last paragraph of the section's words: under its heading (or with it, when they share a line) up to the next heading or the signature. */
export function bolumBul(metinler: readonly string[], ad: BolumAdi): { bas: number; son: number } | null {
  const h = metinler.findIndex((m) => basliktanSonra(m, ad) !== null);
  if (h < 0) return null;
  const roller = paragrafRolleri(metinler.map((metin) => ({ metin })));
  const biter = (i: number) => {
    const rol = roller[i];
    if (rol === "imza" || rol === "tarih" || rol === "taraf" || EKLER.test(katla((metinler[i] as string).trim()))) return true;
    if ((Object.keys(BASLIK) as BolumAdi[]).some((b) => b !== ad && basliktanSonra(metinler[i] as string, b) !== null)) return true;
    // the explanations carry headings of their own
    return ad !== "aciklamalar" && (rol === "bolum" || rol === "baslik");
  };
  let bas = basliktanSonra(metinler[h] as string, ad) ? h : h + 1;
  let son = h;
  while (son + 1 < metinler.length && !biter(son + 1)) son += 1;
  const bos = (i: number) => (metinler[i] as string).trim() === "";
  while (son >= bas && bos(son)) son -= 1;
  while (bas <= son && bos(bas)) bas += 1;
  return bas <= son ? { bas, son } : null;
}
