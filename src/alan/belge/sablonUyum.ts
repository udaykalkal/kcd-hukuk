import { metinDegistirDuz, type BicimliParagraf } from "./bicim";

/** A paragraph as the template check sees it. */
export interface SablonPar extends BicimliParagraf {
  id: string;
  rol: string;
}

/** One place where the draft left the template. */
export interface Sapma {
  /** Where, in the lawyer's words ("Paragraf 3"). */
  yer: string;
  /** What the template says there ("" when nothing should be there). */
  beklenen: string;
  /** What the draft has there ("" when the paragraph is missing). */
  bulunan: string;
  tur: "degisti" | "rol" | "eksik" | "fazla";
}

export interface SablonSonucu {
  uygun: boolean;
  sapmalar: Sapma[];
}

const ACIK = /\[DOLDURULACAK:\s*[^\]]+\]/g;

/** Whitespace of every kind (no-break space included) becomes one space, the ends are trimmed. Case stays: "İ" and "i" differ. */
export function bosluklariDuzelt(s: string): string {
  return s.normalize("NFC").replace(/[\s ]+/g, " ").trim();
}

const kacis = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface Kalip {
  par: SablonPar;
  /** The fixed text between the open parts. */
  parcalar: string[];
  /** Nothing fixed in it: the lawyer (or the Agent) may write any number of paragraphs here. */
  acik: boolean;
  re: RegExp;
}

function kalipla(par: SablonPar): Kalip {
  const parcalar = bosluklariDuzelt(par.metin).split(ACIK);
  const acik = parcalar.every((p) => p.trim() === "");
  const n = parcalar.length;
  const govde = parcalar
    .map((p, k) => {
      let s = p;
      if (k > 0) s = s.replace(/^ /, "");
      if (k < n - 1) s = s.replace(/ $/, "");
      return kacis(s);
    })
    .join("\\s*[\\s\\S]*?\\s*");
  return { par, parcalar, acik, re: new RegExp(`^${govde}$`) };
}

const metinUyar = (k: Kalip, d: SablonPar) => k.re.test(bosluklariDuzelt(d.metin));
const tamUyar = (k: Kalip, d: SablonPar) => metinUyar(k, d) && d.rol === k.par.rol;

/** The fixed text put back in a paragraph; the open value is kept when the draft still shows where it sits. */
function metniGeriKur(k: Kalip, d: SablonPar): string {
  if (k.parcalar.length === 2) {
    const [bas = "", son = ""] = k.parcalar;
    const m = bosluklariDuzelt(d.metin);
    const b = bas.trim();
    const s = son.trim();
    // a number in the fixed start may have been changed ("3." for "2."): any number is taken for it
    const basRe = new RegExp(`^${kacis(b).replace(/\d+/g, "\\d+")}`);
    const basEsle = basRe.exec(m);
    if (basEsle && m.endsWith(s) && m.length >= basEsle[0].length + s.length) {
      const deger = m.slice(basEsle[0].length, m.length - s.length).trim();
      if (deger !== "") return `${bas}${deger}${son}`;
    }
  }
  return k.par.metin;
}

const BEDEL = { rol: 0.5, eksik: 1.3, fazla: 1.5, acikAl: 0.01 } as const;

const ikili = (s: string): Map<string, number> => {
  const h = s.toLocaleLowerCase("tr").replace(/\s+/g, " ").trim();
  const sayi = new Map<string, number>();
  for (let i = 0; i < h.length - 1; i += 1) {
    const x = h.slice(i, i + 2);
    sayi.set(x, (sayi.get(x) ?? 0) + 1);
  }
  return sayi;
};

/** What it costs to call a draft paragraph "the fixed paragraph, changed": little when most letters stayed, more than a deletion when almost none did. */
function degisimBedeli(k: Kalip, d: SablonPar): number {
  const a = ikili(k.parcalar.join(" "));
  const b = ikili(d.metin);
  let ortak = 0;
  let toplam = 0;
  for (const [x, n] of a) ortak += Math.min(n, b.get(x) ?? 0), (toplam += n);
  for (const n of b.values()) toplam += n;
  const benzerlik = toplam === 0 ? 0 : (2 * ortak) / toplam;
  return 0.2 + 2 * (1 - benzerlik);
}

/**
 * Lines the draft up with the template, paragraph by paragraph, at the least cost: a fixed paragraph is found as it was,
 * found changed, or missing; a draft paragraph is open text (under an open template paragraph) or an added one.
 */
function yuru<P extends SablonPar>(sablon: readonly SablonPar[], taslak: readonly P[], duzelt: boolean): { sapmalar: Sapma[]; cikti: P[] } {
  const kaliplar = sablon.map(kalipla);
  const n = kaliplar.length;
  const m = taslak.length;
  const bedel = (k: Kalip, d: P, t: "tam" | "rol" | "degisti") => (t === "tam" ? 0 : t === "rol" ? BEDEL.rol : degisimBedeli(k, d));
  const durum = (k: Kalip, d: P): "tam" | "rol" | "degisti" => (tamUyar(k, d) ? "tam" : metinUyar(k, d) ? "rol" : "degisti");
  // dp[i][j]: the least cost of lining up template[i..] with draft[j..]
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  const hucre = (i: number, j: number): number => dp[i]?.[j] ?? 0;
  for (let j = m; j >= 0; j -= 1) {
    const son = dp[n];
    if (son) son[j] = j === m ? 0 : hucre(n, j + 1) + BEDEL.fazla;
  }
  for (let i = n - 1; i >= 0; i -= 1) {
    const k = kaliplar[i] as Kalip;
    const satir = dp[i] as number[];
    for (let j = m; j >= 0; j -= 1) {
      if (k.acik) {
        satir[j] = Math.min(hucre(i + 1, j), j < m ? hucre(i, j + 1) + BEDEL.acikAl : Infinity);
        continue;
      }
      const d = taslak[j];
      let en = hucre(i + 1, j) + BEDEL.eksik;
      if (d) {
        const t = durum(k, d);
        en = Math.min(en, hucre(i + 1, j + 1) + bedel(k, d, t), hucre(i, j + 1) + BEDEL.fazla);
      }
      satir[j] = en;
    }
  }

  const sapmalar: Sapma[] = [];
  const cikti: P[] = [];
  const kullanilanId = new Set(taslak.map((p) => p.id));
  let i = 0;
  let j = 0;
  const yer = () => `Paragraf ${Math.min(j + 1, Math.max(m, 1))}`;
  const eps = 1e-9;
  while (i < n || j < m) {
    const k = kaliplar[i];
    const d = taslak[j];
    const simdiki = hucre(i, j);
    if (!k) {
      sapmalar.push({ yer: yer(), beklenen: "", bulunan: (d as P).metin, tur: "fazla" });
      j += 1;
      continue;
    }
    if (k.acik) {
      if (d && Math.abs(hucre(i, j + 1) + BEDEL.acikAl - simdiki) < eps && Math.abs(hucre(i + 1, j) - simdiki) >= eps) {
        cikti.push(d);
        j += 1;
      } else i += 1;
      continue;
    }
    if (d) {
      const t = durum(k, d);
      if (Math.abs(hucre(i + 1, j + 1) + bedel(k, d, t) - simdiki) < eps) {
        if (t === "tam") cikti.push(d);
        else {
          sapmalar.push({ yer: yer(), beklenen: k.par.metin, bulunan: d.metin, tur: t });
          const metinli = t === "rol" ? d : metinDegistirDuz(d, metniGeriKur(k, d));
          cikti.push({ ...metinli, rol: k.par.rol } as P);
        }
        i += 1;
        j += 1;
        continue;
      }
      if (Math.abs(hucre(i, j + 1) + BEDEL.fazla - simdiki) < eps) {
        sapmalar.push({ yer: yer(), beklenen: "", bulunan: d.metin, tur: "fazla" });
        j += 1;
        continue;
      }
    }
    sapmalar.push({ yer: yer(), beklenen: k.par.metin, bulunan: "", tur: "eksik" });
    let id = k.par.id;
    while (kullanilanId.has(id)) id = `s-${id}`;
    kullanilanId.add(id);
    cikti.push({ id, rol: k.par.rol, metin: k.par.metin } as P);
    i += 1;
  }
  return { sapmalar, cikti: duzelt ? cikti : [...taslak] };
}

/**
 * Does the draft still follow its şablon? The fixed paragraphs of the template (everything that is not a
 * "[DOLDURULACAK: …]" part) must stand in the draft with the same words, role and order; the open parts may hold anything.
 */
export function sablonaUygunMu(sablonParagraflari: readonly SablonPar[], taslakParagraflari: readonly SablonPar[]): SablonSonucu {
  const { sapmalar } = yuru(sablonParagraflari, taslakParagraflari, false);
  return { uygun: sapmalar.length === 0, sapmalar };
}

/** The draft with the template's fixed text put back at the places that left it; what was written in the open parts stays. */
export function sablonaGeriDon<P extends SablonPar>(sablonParagraflari: readonly SablonPar[], taslakParagraflari: readonly P[]): P[] {
  return yuru(sablonParagraflari, taslakParagraflari, true).cikti;
}

/**
 * The template of a draft as a pattern: what came from the dosya (names, numbers, the court) is open, because the lawyer
 * may correct it; the labels, headings and numbering are fixed.
 */
export function sablonKalibi(paragraflar: readonly SablonPar[]): SablonPar[] {
  return paragraflar.map((p) => {
    if (p.rol === "baslik") return { id: p.id, rol: p.rol, metin: "[DOLDURULACAK: mahkeme]" };
    if (p.rol === "taraf") {
      const i = p.metin.indexOf(": ");
      return i < 0 ? { id: p.id, rol: p.rol, metin: p.metin } : { id: p.id, rol: p.rol, metin: `${p.metin.slice(0, i + 2)}[DOLDURULACAK: bilgi]` };
    }
    if (p.rol === "imza") {
      const i = p.metin.indexOf("\n");
      return i < 0 ? { id: p.id, rol: p.rol, metin: p.metin } : { id: p.id, rol: p.rol, metin: `${p.metin.slice(0, i + 1)}[DOLDURULACAK: vekil]` };
    }
    return { id: p.id, rol: p.rol, metin: p.metin };
  });
}
