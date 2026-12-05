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
  tur: "degisti" | "rol" | "eksik" | "fazla" | "bicim";
}

/** A paragraph put back to the template where the open parts could not be told for certain: the lawyer looks at it by hand. */
export interface BelirsizNot {
  id: string;
  yer: string;
  /** What the paragraph said before Düzelt (the suggestion to look at). */
  mevcut: string;
  belirsiz: true;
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
  /** The open parts themselves, as written in the template. */
  isaretler: string[];
  /** Nothing fixed in it: the lawyer (or the Agent) may write any number of paragraphs here. */
  acik: boolean;
  re: RegExp;
}

function kalipla(par: SablonPar): Kalip {
  const duz = bosluklariDuzelt(par.metin);
  const parcalar = duz.split(ACIK);
  const isaretler = duz.match(ACIK) ?? [];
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
  return { par, parcalar, isaretler, acik, re: new RegExp(`^${govde}$`) };
}

const metinUyar = (k: Kalip, d: SablonPar) => k.re.test(bosluklariDuzelt(d.metin));
const tamUyar = (k: Kalip, d: SablonPar) => metinUyar(k, d) && d.rol === k.par.rol;

const EN_AZ_IZ = 8;

/** Where every start of `s` lies in `m` between `bas` and `son` (the whole of `s` inside). */
function yerler(m: string, s: string, bas: number, son: number): number[] {
  const r: number[] = [];
  for (let i = m.indexOf(s, bas); i >= 0 && i + s.length <= son; i = m.indexOf(s, i + 1)) r.push(i);
  return r;
}

/** The fixed start was rewritten: where it ends is found by its longest surviving tail. null = not to be found for certain. */
function baslangicBul(m: string, f0: string): number | null {
  for (let u = f0.length; u >= EN_AZ_IZ; u -= 1) {
    const s = f0.slice(f0.length - u);
    if (s.trim().length < EN_AZ_IZ) break;
    const y = yerler(m, s, 0, m.length);
    if (y.length === 1) return (y[0] as number) + s.length;
    if (y.length > 1) return null;
  }
  return null;
}

/** The fixed ending was rewritten: where it begins is found by its longest surviving start, at a word start. null = not for certain. */
function sonBul(m: string, fn: string, bas: number): number | null {
  for (let u = fn.length; u >= EN_AZ_IZ; u -= 1) {
    const s = fn.slice(0, u);
    if (s.trim().length < EN_AZ_IZ) break;
    const y = yerler(m, s, bas, m.length).filter((i) => i === bas || m[i - 1] === " ");
    if (y.length === 1) return y[0] as number;
    if (y.length > 1) return null;
  }
  return null;
}

/** What the open parts of the draft paragraph hold, by the fixed pieces around them; null when that cannot be told for certain. */
function acikDegerler(k: Kalip, d: SablonPar): string[] | null {
  const m = bosluklariDuzelt(d.metin);
  const f = k.parcalar.map((p) => p.trim());
  const n = f.length;
  const f0 = f[0] as string;
  const fn = f[n - 1] as string;
  let bas = 0;
  if (f0 !== "") {
    // a number in the fixed start may have been changed ("3." for "2."): any number is taken for it
    const e = new RegExp(`^${kacis(f0).replace(/\d+/g, "\\d+")}`).exec(m);
    const son = e ? e[0].length : baslangicBul(m, f0);
    if (son === null) return null;
    bas = son;
  }
  let bit = m.length;
  if (fn !== "") {
    if (m.endsWith(fn) && m.length - fn.length >= bas) bit = m.length - fn.length;
    else {
      const x = sonBul(m, fn, bas);
      if (x === null) return null;
      bit = x;
    }
  }
  if (bit < bas) return null;
  const degerler: string[] = [];
  let konum = bas;
  for (let i = 1; i < n - 1; i += 1) {
    const s = f[i] as string;
    if (s === "") return null;
    const y = yerler(m, s, konum, bit);
    if (y.length !== 1) return null;
    degerler.push(m.slice(konum, y[0]).trim());
    konum = (y[0] as number) + s.length;
  }
  degerler.push(m.slice(konum, bit).trim());
  return degerler;
}

interface Geri {
  metin: string;
  belirsiz: boolean;
}

/**
 * The fixed text put back in a paragraph; the value in each open part stays. Where the open parts cannot be told for
 * certain after a rewrite, nothing is guessed: the template's paragraph comes back and the caller is told.
 */
function metniGeriKur(k: Kalip, d: SablonPar): Geri {
  if (k.parcalar.length < 2) return { metin: k.par.metin, belirsiz: false };
  const degerler = acikDegerler(k, d);
  if (degerler === null) return { metin: k.par.metin, belirsiz: true };
  let o = k.parcalar[0] as string;
  degerler.forEach((v, i) => {
    o += (v !== "" ? v : (k.isaretler[i] ?? "")) + (k.parcalar[i + 1] as string);
  });
  return { metin: o, belirsiz: false };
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
function yuru<P extends SablonPar>(sablon: readonly SablonPar[], taslak: readonly P[], duzelt: boolean): { sapmalar: Sapma[]; cikti: P[]; belirsiz: BelirsizNot[] } {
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
  const belirsiz: BelirsizNot[] = [];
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
        if (t === "tam") {
          const sabitKosular = k.isaretler.length===0;
          if ((d.hiza ?? "") !== (k.par.hiza ?? "") || (d.girinti ?? 0)!==(k.par.girinti ?? 0) || d.liste!==k.par.liste || (sabitKosular && JSON.stringify(d.parcalar ?? [])!==JSON.stringify(k.par.parcalar ?? []))) {
            sapmalar.push({yer:yer(),beklenen:k.par.metin,bulunan:d.metin,tur:"bicim"});
            const duzelmis={...d};
            delete duzelmis.hiza;delete duzelmis.girinti;delete duzelmis.liste;
            if(k.par.hiza)duzelmis.hiza=k.par.hiza;
            if(k.par.girinti)duzelmis.girinti=k.par.girinti;
            if(k.par.liste)duzelmis.liste=k.par.liste;
            if(sabitKosular){delete duzelmis.parcalar;if(k.par.parcalar)duzelmis.parcalar=k.par.parcalar;}
            cikti.push(duzelmis);
          } else cikti.push(d);
        }
        else {
          sapmalar.push({ yer: yer(), beklenen: k.par.metin, bulunan: d.metin, tur: t });
          const geri = t === "rol" ? null : metniGeriKur(k, d);
          const metinli = geri ? metinDegistirDuz(d, geri.metin) : d;
          cikti.push({ ...metinli, rol: k.par.rol } as P);
          if (geri?.belirsiz) belirsiz.push({ id: d.id, yer: `Paragraf ${cikti.length}`, mevcut: d.metin, belirsiz: true });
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
  return { sapmalar, cikti: duzelt ? cikti : [...taslak], belirsiz };
}

/**
 * Does the draft still follow its şablon? The fixed paragraphs of the template (everything that is not a
 * "[DOLDURULACAK: …]" part) must stand in the draft with the same words, role and order; the open parts may hold anything.
 */
export function sablonaUygunMu(sablonParagraflari: readonly SablonPar[], taslakParagraflari: readonly SablonPar[]): SablonSonucu {
  const { sapmalar } = yuru(sablonParagraflari, taslakParagraflari, false);
  return { uygun: sapmalar.length === 0, sapmalar };
}

/**
 * The pattern that has something to guard: one with at least one marked place. A template that marks none has no fixed
 * text: a paper written from it only took it as an example, and may be changed freely.
 */
export function sabitKalip<P extends SablonPar>(kalip: readonly P[] | undefined): readonly P[] | undefined {
  return kalip?.some((p) => p.metin.search(ACIK) >= 0) ? kalip : undefined;
}

/**
 * Would a change take the draft further from its şablon than it already is? True when fixed words, or the form of a fixed
 * paragraph, that still stand are given up, or one more paragraph stands where the template has none. A paragraph that had
 * already left the template, such as one the lawyer added, may be reworded.
 */
export function sablondanUzaklasir(kalip: readonly SablonPar[] | undefined, once: readonly SablonPar[], sonra: readonly SablonPar[]): boolean {
  const k = sabitKalip(kalip);
  if (!k) return false;
  const say = (taslak: readonly SablonPar[]) => {
    const n = new Map<string, number>();
    const art = (ad: string) => n.set(ad, (n.get(ad) ?? 0) + 1);
    for (const s of sablonaUygunMu(k, taslak).sapmalar) {
      if (s.beklenen) art(`yer ${s.beklenen}`);
      if (s.tur === "degisti" || s.tur === "eksik") art(`söz ${s.beklenen}`);
      if (s.bulunan) art("taslak");
    }
    return n;
  };
  const eski = say(once);
  return [...say(sonra)].some(([ad, n]) => n > (eski.get(ad) ?? 0));
}

/** The draft with the template's fixed text put back at the places that left it; what was written in the open parts stays. */
export function sablonaGeriDon<P extends SablonPar>(sablonParagraflari: readonly SablonPar[], taslakParagraflari: readonly P[]): P[] {
  return yuru(sablonParagraflari, taslakParagraflari, true).cikti;
}

/** Same as `sablonaGeriDon`, and also says which paragraphs need a look by hand (`belirsiz`), with the text they had. */
export function sablonaDuzelt<P extends SablonPar>(sablonParagraflari: readonly SablonPar[], taslakParagraflari: readonly P[]): { paragraflar: P[]; belirsiz: BelirsizNot[] } {
  const { cikti, belirsiz } = yuru(sablonParagraflari, taslakParagraflari, true);
  return { paragraflar: cikti, belirsiz };
}

/**
 * The template of a draft as a pattern: what came from the dosya (names, numbers, the court) is open, because the lawyer
 * may correct it; the labels, headings and numbering are fixed.
 */
export function sablonKalibi(paragraflar: readonly SablonPar[]): SablonPar[] {
  return paragraflar.map((p) => {
    if (p.rol === "baslik" && p.id === "mahkeme") return { id: p.id, rol: p.rol, metin: "[DOLDURULACAK: mahkeme]" };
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
