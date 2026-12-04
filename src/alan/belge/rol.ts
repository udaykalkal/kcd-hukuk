import type { BicimAlanlari, Hiza } from "./bicim";

export type Rol ="baslik" | "tarih" | "taraf" | "bolum" | "govde" | "madde" | "ek" | "imza" | "bos";

export interface Paragraf extends BicimAlanlari {
  metin: string;
  /** A heading tag (H1–H4) the editor gave the line. */
  etiket?: string;
  /** The style the lawyer chose; the writers use it only together with `rolSecildi`. */
  rol?: Rol;
  rolSecildi?: true;
}

const ETIKETLER = ["DOSYA NO", "ESAS NO", "KARAR NO", "TAKİP NO", "TAKIP NO", "DAVACI", "DAVALI", "VEKİLİ", "VEKILI", "KONU", "TALEP EDEN", "KARŞI TARAF", "İHTAR EDEN", "İHTAR OLUNAN", "MUHATAP", "ALACAKLI", "BORÇLU", "SANIK", "MÜŞTEKİ", "ŞİKAYETÇİ", "ŞÜPHELİ", "KATILAN", "HÜKÜMLÜ", "SUÇA SÜRÜKLENEN ÇOCUK"]; // katman: baslik-degil
const MAKAM = /(MAHKEMESİ|HAKİMLİĞİ|BAŞKANLIĞI|MÜDÜRLÜĞÜ|NOTERLİĞİ|SAVCILIĞI|DAİRESİ|KURULU|KOMİSYONU)(?:['’](?:NE|NA|E|A))?$/;
const TARIH = /^\d{1,2}[./]\d{1,2}[./]\d{4}$/;
const IMZA = /^(Av\.\s|.*\sVekili$|Saygılarımla|İmza$)/;
const MADDE = /^(\d+\s*[-.)]|[a-zçğıöşü]\)|[IVXL]+\.)\s*\S/;

const tr = (s: string) => s.toLocaleUpperCase("tr");
/** All capitals, at least three letters. */
const buyuk = (s: string): boolean => {
  const harf = s.replace(/[^\p{L}]/gu, "");
  return harf.length >= 3 && tr(s) === s;
};

/** A line the first pass would take for a heading: a heading tag, or a short all-capitals line without closing punctuation. */
const baslikGibi = (p: Paragraf | undefined): boolean => {
  if (!p) return false;
  const m = p.metin.trim();
  return /^H[1-4]$/.test(p.etiket ?? "") || (m !== "" && buyuk(m) && m.length < 80 && !/[.,;:]$/.test(m));
};

/** The alignment each role has in the saved file (Word and UDF), and so on the paper on screen when the paragraph has none of its own. */
export const ROL_HIZASI: Readonly<Record<Rol, Hiza>> = {
  baslik: "orta",
  tarih: "sag",
  taraf: "sol",
  bolum: "orta",
  govde: "iki",
  madde: "iki",
  ek: "sol",
  imza: "sag",
  bos: "sol",
};

/** The role each paragraph is saved with: the lawyer's own choice of style when there is one, else the role read from the text. */
export function etkinRoller(paragraflar: readonly Paragraf[]): Rol[] {
  const okunan = paragrafRolleri(paragraflar);
  return paragraflar.map((p, i) => (p.rolSecildi && p.rol ? (p.metin === "" ? "bos" : p.rol) : (okunan[i] ?? "govde")));
}

/** The role of every paragraph of a legal text: the first rule that fits, then four repairs. */
export function paragrafRolleri(paragraflar: readonly Paragraf[]): Rol[] {
  const n = paragraflar.length;
  const roller: Rol[] = paragraflar.map((p, i) => {
    const m = p.metin.trim();
    if (m === "") return "bos";
    const up = buyuk(m);
    if (ETIKETLER.some((e) => tr(m).startsWith(`${e}:`) || tr(m).startsWith(`${e} :`))) return "taraf";
    if (i < 6 && up && MAKAM.test(m)) return "baslik";
    if (TARIH.test(m)) return i < 4 ? "tarih" : "imza";
    if (i >= n - 8 && IMZA.test(m)) return "imza";
    if (i >= n - 3 && !m.startsWith("[DOLDURULACAK") && !baslikGibi(paragraflar[i - 1]) && m.length <= 45 && !/[.,;:!?]$/.test(m) && !MADDE.test(m) && !up) return "imza";
    if (/^H[1-4]$/.test(p.etiket ?? "") || (up && m.length < 80 && !/[.,;]$/.test(m))) return i < 3 && m.length < 40 && !m.includes(":") ? "baslik" : "bolum";
    if (MADDE.test(m)) return "madde";
    return "govde";
  });
  const ekler = paragraflar.findIndex((p) => /^EKLER?\s*:$/.test(tr(p.metin.trim())));
  if (ekler >= 0) {
    roller[ekler] = "bolum";
    for (let i = ekler + 1; i < n; i++) if (!["imza", "bos", "tarih"].includes(roller[i] ?? "")) roller[i] = "ek";
  }
  for (let i = 1; i < n; i++) if (roller[i] === "baslik" && roller.slice(0, i).includes("taraf")) roller[i] = "bolum";
  for (let i = 0; i < n; i++) {
    if (roller[i] !== "imza") continue;
    if (roller.slice(i + 1).some((r) => r === "govde" || r === "madde" || r === "taraf")) roller[i] = buyuk(paragraflar[i]?.metin.trim() ?? "") ? "bolum" : "govde";
  }
  return roller;
}
