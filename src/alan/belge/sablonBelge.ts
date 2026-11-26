import { gorunenEsas, gorunenTaraf } from "../yazim";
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

const KUCUK = (s: string) => s.toLocaleLowerCase("tr").replace(/[ıİ]/g, "i").replace(/[şŞ]/g, "s").replace(/[çÇ]/g, "c").replace(/[ğĞ]/g, "g").replace(/[öÖ]/g, "o").replace(/[üÜ]/g, "u").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

type Bilinen = "muvekkil" | "karsi" | "mahkeme" | "esas" | "vekil" | "tarih" | "konu";
const AD_HARITASI: Record<string, Bilinen> = {
  muvekkil: "muvekkil", "muvekkil adi": "muvekkil",
  "karsi taraf": "karsi", karsi: "karsi",
  mahkeme: "mahkeme",
  "esas no": "esas", esas: "esas", "dosya no": "esas",
  vekil: "vekil",
  tarih: "tarih", bugun: "tarih",
  konu: "konu",
};
const ETIKET: Record<Bilinen, string> = { muvekkil: "müvekkil", karsi: "karşı taraf", mahkeme: "mahkeme", esas: "esas no", vekil: "vekil", tarih: "tarih", konu: "konu" };

const gunMetni = (iso: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
};

function degerler(d: KagitDosya, bugun: string): Record<Bilinen, string> {
  return { muvekkil: gorunenTaraf(d.muvekkil).trim(), karsi: gorunenTaraf(d.karsi).trim(), mahkeme: d.merci.trim(), esas: gorunenEsas(d.esas).trim(), vekil: d.sorumlu.trim(), tarih: gunMetni(bugun), konu: d.konu.trim() };
}

export interface SablonIcerigi {
  paragraflar: Paragraf[];
  /** The template's own paragraphs, every open part marked: what the "Şablona uygun" check compares the draft with. */
  kalip: { id: string; rol: Paragraf["rol"]; metin: string }[];
  /** The names the program filled from the dosya. */
  doldurulan: string[];
  /** The open parts left for the lawyer, by name. */
  acik: string[];
}

const ROL: Record<Rol, Paragraf["rol"]> = { baslik: "baslik", tarih: "govde", taraf: "taraf", bolum: "bolum", govde: "govde", madde: "madde", ek: "ek", imza: "imza", bos: "govde" };
const isaret = (etiket: string) => `[DOLDURULACAK: ${etiket}]`;

/**
 * A template's text as a draft: lines become paragraphs (blank ones dropped, roles read as in the editor); each open part is
 * replaced by the dosya's fact when its name is a known one and the fact exists (exactly, no model), else it becomes a
 * `[DOLDURULACAK: ad]` mark. No wording is changed.
 */
export function sablondanTaslakIcerigi(metin: string, dosya: KagitDosya, bugun: string): SablonIcerigi {
  const satirlar = metin.replace(/\r/g, "").split("\n").map((s) => s.replace(/ /g, " ").trimEnd()).filter((s) => s.trim() !== "");
  const ham = satirlar.length ? satirlar : [""];
  const roller = paragrafRolleri(ham.map((m) => ({ metin: m })));
  const v = degerler(dosya, bugun);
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
      const bilinen = AD_HARITASI[KUCUK(p.etiket)];
      const etiket = bilinen ? ETIKET[bilinen] : p.etiket;
      const deger = bilinen ? v[bilinen] : "";
      metinSon += sabit + (deger || isaret(etiket));
      kalipSon += sabit + isaret(etiket);
      if (deger) doldurulan.add(etiket);
      else acik.add(etiket);
    }
    metinSon += satir.slice(imlec);
    kalipSon += satir.slice(imlec);
    const rol = ROL[roller[i] ?? "govde"];
    paragraflar.push({ id: `p${i + 1}`, rol, metin: metinSon });
    kalip.push({ id: `p${i + 1}`, rol, metin: kalipSon });
  });
  return { paragraflar, kalip, doldurulan: [...doldurulan], acik: [...acik] };
}
