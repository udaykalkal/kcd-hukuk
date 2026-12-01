import { bilinenAlanlar, etiketKatla, type EkSablonBaglami } from "./bilinenAlanlar";
import type { KagitDosya, Paragraf } from "./kagit";
import { paragrafRolleri, type Rol } from "./rol";

/** The kinds of file an office template may be, and the word shown for each. */
export const SABLON_TURLERI = { docx: "Word", gdoc: "Google Docs", udf: "UDF", txt: "Metin" } as const;
export type SablonTuru = keyof typeof SABLON_TURLERI;

const GDOC = "application/vnd.google-apps.document";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** What a Drive file is as a template, or null when it cannot be one. */
export function sablonTuru(ad: string, mime: string): SablonTuru | null {
  if (mime === GDOC) return "gdoc";
  if (/\.docx$/i.test(ad) || mime === DOCX) return "docx";
  if (/\.udf$/i.test(ad)) return "udf";
  if (/\.txt$/i.test(ad) || mime === "text/plain") return "txt";
  return null;
}

/** One open part of a template: where it lies, its name and what was written. */
export interface AcikParca {
  bas: number;
  son: number;
  etiket: string;
  ham: string;
}

// [DOLDURULACAK: x] · {{x}} · <<x>> · «x» · [x] with two letters · a run of three dots/underscores or two ellipses
const ACIK = /\[DOLDURULACAK:\s*([^\]]+)\]|\{\{\s*([^{}]+?)\s*\}\}|<<\s*([^<>]+?)\s*>>|«\s*([^«»]+?)\s*»|\[([^\][]*\p{L}[^\][]*\p{L}[^\][]*|[^\][]*\p{L}\p{L}[^\][]*)\]|(\.{3,}|_{3,}|…{2,})/giu;

export function acikParcalar(metin: string): AcikParca[] {
  const cikti: AcikParca[] = [];
  for (const m of metin.matchAll(new RegExp(ACIK.source, ACIK.flags))) {
    const ad = m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5];
    cikti.push({ bas: m.index, son: m.index + m[0].length, etiket: (ad ?? "boşluk").trim(), ham: m[0] });
  }
  return cikti;
}

// The names the editor shows for the open parts it fills itself (an unlisted name keeps the template's own wording).
const ETIKET: Readonly<Record<string, string>> = {
  muvekkil: "müvekkil", "muvekkil adi": "müvekkil",
  "karsi taraf": "karşı taraf", karsi: "karşı taraf",
  mahkeme: "mahkeme",
  "esas no": "esas no", esas: "esas no", "dosya no": "esas no",
  vekil: "vekil",
  tarih: "tarih", bugun: "tarih",
  konu: "konu",
};

export interface SablonIcerigi {
  paragraflar: Paragraf[];
  /** The template's own paragraphs, every open part marked: what the "Şablona uygun" check compares the draft with. */
  kalip: { id: string; rol: Paragraf["rol"]; metin: string }[];
  /** The names the program filled from the dosya. */
  doldurulan: string[];
  /** The open parts left for the lawyer, by name. */
  acik: string[];
  /** Where each open part left for the lawyer lies in `paragraflar[i].metin` (the offsets a later splice needs). */
  acikYerler: { paragrafIndex: number; bas: number; son: number; etiket: string }[];
}

const ROL: Record<Rol, Paragraf["rol"]> = { baslik: "baslik", tarih: "govde", taraf: "taraf", bolum: "bolum", govde: "govde", madde: "madde", ek: "ek", imza: "imza", bos: "govde" };
const isaret = (etiket: string) => `[DOLDURULACAK: ${etiket}]`;

/**
 * A template's text as a draft: lines become paragraphs (blank ones dropped, roles read as in the editor); each open part is
 * replaced by the dosya's fact when its name is a known one and the fact exists (exactly, no model), else it becomes a
 * `[DOLDURULACAK: ad]` mark. No wording is changed.
 */
export function sablondanTaslakIcerigi(metin: string, dosya: KagitDosya, bugun: string, ek: EkSablonBaglami = {}): SablonIcerigi {
  const satirlar = metin.replace(/\r/g, "").split("\n").map((s) => s.replace(/ /g, " ").trimEnd()).filter((s) => s.trim() !== "");
  const ham = satirlar.length ? satirlar : [""];
  const roller = paragrafRolleri(ham.map((m) => ({ metin: m })));
  const sozluk = bilinenAlanlar(dosya, bugun, ek);
  const acikYerler: SablonIcerigi["acikYerler"] = [];
  const doldurulan = new Set<string>();
  const acik = new Set<string>();
  const paragraflar: Paragraf[] = [];
  const kalip: SablonIcerigi["kalip"] = [];
  ham.forEach((satir, i) => {
    let metinSon = "";
    let kalipSon = "";
    let imlec = 0;
    for (const p of acikParcalar(satir)) {
      const sabit = satir.slice(imlec, p.bas);
      imlec = p.son;
      const ad = etiketKatla(p.etiket);
      const etiket = ETIKET[ad] ?? p.etiket;
      const deger = sozluk[ad] ?? "";
      metinSon += sabit;
      if (deger) {
        metinSon += deger;
        doldurulan.add(etiket);
      } else {
        acikYerler.push({ paragrafIndex: i, bas: metinSon.length, son: metinSon.length + isaret(etiket).length, etiket });
        metinSon += isaret(etiket);
        acik.add(etiket);
      }
      kalipSon += sabit + isaret(etiket);
    }
    metinSon += satir.slice(imlec);
    kalipSon += satir.slice(imlec);
    const rol = ROL[roller[i] ?? "govde"];
    paragraflar.push({ id: `p${i + 1}`, rol, metin: metinSon });
    kalip.push({ id: `p${i + 1}`, rol, metin: kalipSon });
  });
  return { paragraflar, kalip, doldurulan: [...doldurulan], acik: [...acik], acikYerler };
}
