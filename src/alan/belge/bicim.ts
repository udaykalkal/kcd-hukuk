// Formatting of the paper (docs/PLAN.md 5.4g): inline runs, paragraph format and the editing operations on a list of
// paragraphs. Pure: every function takes paragraphs (and a selection) and returns new ones. `metin` is always the plain text
// the rest of the program reads; `parcalar` (runs) is the same text cut into pieces that carry marks.

export type Hiza = "sol" | "orta" | "sag" | "iki";
export type Girinti = 0 | 1 | 2 | 3;
export type ListeTuru = "madde" | "numara";
export type Isaret = "k" | "i" | "a";

/** A piece of a paragraph with the same marks: kalın (k), italik (i), altı çizili (a). */
export interface Parca {
  metin: string;
  k?: true;
  i?: true;
  a?: true;
}

/** The optional format fields of a paragraph. All absent on drafts written before the editor knew them. */
export interface BicimAlanlari {
  hiza?: Hiza;
  girinti?: Girinti;
  liste?: ListeTuru;
  parcalar?: Parca[];
}

export interface BicimliParagraf extends BicimAlanlari {
  metin: string;
}

/** A paragraph of a draft: the text, the format fields, an id and a role. */
export interface YapiParagraf extends BicimliParagraf {
  id: string;
  rol: string;
  /** Set when the lawyer chose the style: the writers then use `rol` instead of guessing the role from the text. */
  rolSecildi?: true;
}

export interface Konum {
  /** Index of the paragraph. */
  p: number;
  /** Offset into its plain text. */
  o: number;
}
export interface Secim {
  bas: Konum;
  son: Konum;
}

export const ISARETLER: readonly Isaret[] = ["k", "i", "a"];
const FORMAT_ANAHTARLARI = ["hiza", "girinti", "liste", "parcalar", "rolSecildi"] as const;

// ---------------------------------------------------------------- runs

function kopya(x: Parca, metin = x.metin): Parca {
  return { metin, ...(x.k ? { k: true as const } : {}), ...(x.i ? { i: true as const } : {}), ...(x.a ? { a: true as const } : {}) };
}
const ayni = (a: Parca, b: Parca): boolean => !!a.k === !!b.k && !!a.i === !!b.i && !!a.a === !!b.a;
const isaretli = (x: Parca): boolean => !!(x.k || x.i || x.a);

/** Merges neighbours with equal marks, drops empty pieces; `undefined` when nothing is marked (the paragraph then has no runs). */
export function parcalariDuzelt(parcalar: readonly Parca[]): Parca[] | undefined {
  const sonuc: Parca[] = [];
  for (const x of parcalar) {
    if (x.metin === "") continue;
    const son = sonuc[sonuc.length - 1];
    if (son && ayni(son, x)) son.metin += x.metin;
    else sonuc.push(kopya(x));
  }
  return sonuc.some(isaretli) ? sonuc : undefined;
}

/** The runs of a paragraph: its own, or its whole text as one unmarked piece. */
export function parcalarDizisi(p: BicimliParagraf): Parca[] {
  return p.parcalar ?? (p.metin === "" ? [] : [{ metin: p.metin }]);
}

/** Does the paragraph keep its invariant: the runs, joined, are the text? */
export function parcalarTutarli(p: BicimliParagraf): boolean {
  return p.parcalar === undefined || p.parcalar.map((x) => x.metin).join("") === p.metin;
}

/** The paragraph with these runs: `metin` is rebuilt from them and the runs are normalised. */
function yaz<P extends BicimliParagraf>(p: P, parcalar: readonly Parca[]): P {
  const { parcalar: eski, ...kalan } = p;
  void eski;
  const duz = parcalariDuzelt(parcalar);
  return { ...kalan, metin: parcalar.map((x) => x.metin).join(""), ...(duz ? { parcalar: duz } : {}) } as unknown as P;
}

/** The part of the runs between two offsets. */
export function parcaKes(parcalar: readonly Parca[], bas: number, son: number): Parca[] {
  const sonuc: Parca[] = [];
  let yer = 0;
  for (const x of parcalar) {
    const a = Math.max(bas, yer);
    const b = Math.min(son, yer + x.metin.length);
    if (a < b) sonuc.push(kopya(x, x.metin.slice(a - yer, b - yer)));
    yer += x.metin.length;
  }
  return sonuc;
}

function isaretAyarla(x: Parca, anahtar: Isaret, deger: boolean): Parca {
  const { [anahtar]: eski, ...kalan } = x;
  void eski;
  return deger ? { ...kalan, [anahtar]: true } : kalan;
}

/** Sets or clears one mark over a range of one paragraph's characters. */
export function isaretYaz<P extends BicimliParagraf>(p: P, bas: number, son: number, anahtar: Isaret, deger: boolean): P {
  if (bas >= son) return p;
  const r = parcalarDizisi(p);
  return yaz(p, [...parcaKes(r, 0, bas), ...parcaKes(r, bas, son).map((x) => isaretAyarla(x, anahtar, deger)), ...parcaKes(r, son, Infinity)]);
}

/** Is every character of the range carrying the mark? An empty range is not. */
export function isaretTam(p: BicimliParagraf, bas: number, son: number, anahtar: Isaret): boolean {
  if (bas >= son) return false;
  const kes = parcaKes(parcalarDizisi(p), bas, son);
  return kes.reduce((s, x) => s + x.metin.length, 0) === son - bas && kes.every((x) => x[anahtar] === true);
}

/** The piece that holds the character at `sira`. */
function karakterParcasi(p: BicimliParagraf, sira: number): Parca | undefined {
  return parcaKes(parcalarDizisi(p), sira, sira + 1)[0];
}

/** Replaces the plain text but keeps the marks where the old and new text agree (a common start and end); new text takes the marks beside it. */
export function metinDegistirKoru<P extends BicimliParagraf>(p: P, yeni: string): P {
  const eski = p.metin;
  if (eski === yeni) return p;
  let a = 0;
  while (a < eski.length && a < yeni.length && eski[a] === yeni[a]) a++;
  let b = 0;
  while (b < eski.length - a && b < yeni.length - a && eski[eski.length - 1 - b] === yeni[yeni.length - 1 - b]) b++;
  const r = parcalarDizisi(p);
  const sol = parcaKes(r, 0, a);
  const sag = parcaKes(r, eski.length - b, Infinity);
  const komsu = karakterParcasi(p, a < eski.length - b ? a : Math.max(0, a - 1)) ?? { metin: "" };
  const orta = yeni.slice(a, yeni.length - b);
  return yaz(p, [...sol, ...(orta === "" ? [] : [kopya(komsu, orta)]), ...sag]);
}

/** Replaces the plain text and drops every mark of the paragraph (the Agent rewrote it). */
export function metinDegistirDuz<P extends BicimliParagraf>(p: P, yeni: string): P {
  if (p.metin === yeni && p.parcalar === undefined) return p;
  return yaz(p, yeni === "" ? [] : [{ metin: yeni }]);
}

/** Cuts one paragraph in two at an offset; both halves keep their runs and every other field of the paragraph. */
export function paragrafBol<P extends BicimliParagraf>(p: P, o: number): [P, P] {
  const r = parcalarDizisi(p);
  return [yaz(p, parcaKes(r, 0, o)), yaz(p, parcaKes(r, o, Infinity))];
}

/** Joins two paragraphs: the first one's fields stay (the second one's when the first is empty). */
export function paragrafBirlestir<P extends BicimliParagraf>(a: P, b: P): P {
  return yaz(a.metin === "" ? b : a, [...parcalarDizisi(a), ...parcalarDizisi(b)]);
}

// ---------------------------------------------------------------- selection

export function secimBosMu(s: Secim): boolean {
  return s.bas.p === s.son.p && s.bas.o === s.son.o;
}

/** The selection with its start before its end and every offset inside the paragraphs. */
export function secimDuzelt(par: readonly BicimliParagraf[], s: Secim): Secim {
  const yerlestir = (k: Konum): Konum => {
    const p = Math.min(Math.max(k.p, 0), Math.max(par.length - 1, 0));
    return { p, o: Math.min(Math.max(k.o, 0), par[p]?.metin.length ?? 0) };
  };
  const a = yerlestir(s.bas);
  const b = yerlestir(s.son);
  return a.p > b.p || (a.p === b.p && a.o > b.o) ? { bas: b, son: a } : { bas: a, son: b };
}

/** The part of each selected paragraph that is inside the selection. */
function dilimler(par: readonly BicimliParagraf[], s: Secim): { p: number; bas: number; son: number }[] {
  const sonuc: { p: number; bas: number; son: number }[] = [];
  for (let i = s.bas.p; i <= s.son.p; i++) sonuc.push({ p: i, bas: i === s.bas.p ? s.bas.o : 0, son: i === s.son.p ? s.son.o : (par[i]?.metin.length ?? 0) });
  return sonuc;
}

const KELIME = /[\p{L}\p{N}_]/u;
/** The word around an offset, or null when the offset is not in or beside a word. */
function kelimeAraligi(metin: string, o: number): [number, number] | null {
  let a = o;
  let b = o;
  while (a > 0 && KELIME.test(metin[a - 1] ?? "")) a--;
  while (b < metin.length && KELIME.test(metin[b] ?? "")) b++;
  return a < b ? [a, b] : null;
}

function paragraflariDegistir<P extends BicimliParagraf>(par: readonly P[], s: Secim, f: (p: P, dilim: { bas: number; son: number }) => P): P[] {
  const alt = secimDuzelt(par, s);
  const dil = new Map(dilimler(par, alt).map((d) => [d.p, d]));
  return par.map((p, i) => {
    const d = dil.get(i);
    return d ? f(p, d) : p;
  });
}

/** Which marks are on at the selection: all of its characters carry them (at a caret: the character before it does). */
export function isaretDurumu(par: readonly BicimliParagraf[], s0: Secim): Record<Isaret, boolean> {
  const s = secimDuzelt(par, s0);
  const durum: Record<Isaret, boolean> = { k: false, i: false, a: false };
  if (par.length === 0) return durum;
  if (secimBosMu(s)) {
    const p = par[s.bas.p];
    const x = p ? karakterParcasi(p, Math.max(0, s.bas.o - 1)) : undefined;
    for (const a of ISARETLER) durum[a] = x?.[a] === true;
    return durum;
  }
  const d = dilimler(par, s).filter((x) => x.son > x.bas);
  for (const a of ISARETLER) durum[a] = d.length > 0 && d.every((x) => isaretTam(par[x.p] as BicimliParagraf, x.bas, x.son, a));
  return durum;
}

/** Toggles a mark over the selection: off when every character has it, else on. A caret toggles the word it is in. */
export function isaretUygula<P extends BicimliParagraf>(par: readonly P[], s0: Secim, anahtar: Isaret): P[] {
  const s = secimDuzelt(par, s0);
  let hedef = s;
  if (secimBosMu(s)) {
    const aralik = kelimeAraligi(par[s.bas.p]?.metin ?? "", s.bas.o);
    if (!aralik) return [...par];
    hedef = { bas: { p: s.bas.p, o: aralik[0] }, son: { p: s.bas.p, o: aralik[1] } };
  }
  const d = dilimler(par, hedef).filter((x) => x.son > x.bas);
  const ac = !d.every((x) => isaretTam(par[x.p] as BicimliParagraf, x.bas, x.son, anahtar));
  return paragraflariDegistir(par, hedef, (p, x) => isaretYaz(p, x.bas, x.son, anahtar, ac));
}

function alanAyarla<P extends BicimliParagraf>(p: P, alan: "hiza" | "girinti" | "liste", deger: unknown): P {
  const { [alan]: eski, ...kalan } = p;
  void eski;
  return (deger === undefined ? kalan : { ...kalan, [alan]: deger }) as unknown as P;
}

export function hizaUygula<P extends BicimliParagraf>(par: readonly P[], s: Secim, hiza: Hiza): P[] {
  return paragraflariDegistir(par, s, (p) => (p.hiza === hiza ? p : alanAyarla(p, "hiza", hiza)));
}

/** Moves the indent of the selected paragraphs by `fark` steps (0 to 3). */
export function girintiUygula<P extends BicimliParagraf>(par: readonly P[], s: Secim, fark: -1 | 1): P[] {
  return paragraflariDegistir(par, s, (p) => {
    const yeni = Math.min(3, Math.max(0, (p.girinti ?? 0) + fark)) as Girinti;
    return yeni === (p.girinti ?? 0) ? p : alanAyarla(p, "girinti", yeni === 0 ? undefined : yeni);
  });
}

/** Makes the selected paragraphs a list of that kind, or takes them out of it when they all are already. */
export function listeUygula<P extends BicimliParagraf>(par: readonly P[], s0: Secim, tur: ListeTuru): P[] {
  const s = secimDuzelt(par, s0);
  const hepsi = dilimler(par, s).every((d) => par[d.p]?.liste === tur);
  return paragraflariDegistir(par, s, (p) => alanAyarla(p, "liste", hepsi ? undefined : tur));
}

/** The style (role) of the selected paragraphs, marked as chosen by the lawyer. */
export function rolUygula<P extends YapiParagraf>(par: readonly P[], s: Secim, rol: P["rol"]): P[] {
  return paragraflariDegistir(par, s, (p) => (p.rol === rol && p.rolSecildi ? p : { ...p, rol, rolSecildi: true as const }));
}

/** Biçimi temizle: no marks in the selection (the whole paragraph at a caret), no alignment, indent or list on its paragraphs. */
export function bicimiTemizle<P extends BicimliParagraf>(par: readonly P[], s0: Secim): P[] {
  const s = secimDuzelt(par, s0);
  const imlec = secimBosMu(s);
  return paragraflariDegistir(par, s, (p, d) => {
    let y = p;
    if (p.parcalar) y = yaz(p, imlec ? [{ metin: p.metin }] : [...parcaKes(p.parcalar, 0, d.bas), ...parcaKes(p.parcalar, d.bas, d.son).map((x) => ({ metin: x.metin })), ...parcaKes(p.parcalar, d.son, Infinity)]);
    for (const a of ["hiza", "girinti", "liste"] as const) if (y[a] !== undefined) y = alanAyarla(y, a, undefined);
    return y;
  });
}

// ---------------------------------------------------------------- editing

export interface Sonuc<P> {
  par: P[];
  secim: Secim;
}

/** Deletes the selected range; the paragraphs at its two ends become one (the last one's fields when the first is left empty). */
export function sil<P extends BicimliParagraf>(par: readonly P[], s0: Secim): Sonuc<P> {
  const s = secimDuzelt(par, s0);
  const a = par[s.bas.p];
  const b = par[s.son.p];
  if (!a || !b || secimBosMu(s)) return { par: [...par], secim: s };
  const sol = parcaKes(parcalarDizisi(a), 0, s.bas.o);
  const sag = parcaKes(parcalarDizisi(b), s.son.o, Infinity);
  const temel = s.bas.p !== s.son.p && sol.length === 0 ? b : a;
  return { par: [...par.slice(0, s.bas.p), yaz(temel, [...sol, ...sag]), ...par.slice(s.son.p + 1)], secim: { bas: s.bas, son: s.bas } };
}

/** Types text over the selection: the text takes the marks of the character before the caret (or after it at a paragraph's start). */
export function metinEkle<P extends BicimliParagraf>(par: readonly P[], s: Secim, metin: string): Sonuc<P> {
  const { par: p1, secim } = sil(par, s);
  const p = p1[secim.bas.p];
  if (!p || metin === "") return { par: p1, secim };
  const o = secim.bas.o;
  const komsu = karakterParcasi(p, o > 0 ? o - 1 : 0) ?? { metin: "" };
  const r = parcalarDizisi(p);
  const yeni = yaz(p, [...parcaKes(r, 0, o), kopya(komsu, metin), ...parcaKes(r, o, Infinity)]);
  const son = { p: secim.bas.p, o: o + metin.length };
  return { par: p1.map((x, i) => (i === secim.bas.p ? yeni : x)), secim: { bas: son, son } };
}

/** The format a new paragraph made by Enter gets: in a list the same list; otherwise a plain body paragraph. */
function sonrakiParagraf<P extends YapiParagraf>(p: P, id: string, r: readonly Parca[]): P {
  const sade = temelAl(p);
  const listede = p.liste !== undefined;
  const ayniRol = p.rol === "govde";
  const kalan: Record<string, unknown> = { ...sade, id, rol: listede ? p.rol : "govde", metin: "" };
  if (listede) {
    kalan.liste = p.liste;
    if (p.girinti) kalan.girinti = p.girinti;
    if (p.rolSecildi) kalan.rolSecildi = true;
  }
  if ((listede || ayniRol) && p.hiza) kalan.hiza = p.hiza;
  if (!listede && ayniRol && p.girinti) kalan.girinti = p.girinti;
  return yaz(kalan as unknown as P, r);
}

/** The paragraph without its format fields. */
function temelAl<P extends BicimliParagraf>(p: P): Record<string, unknown> {
  const kalan: Record<string, unknown> = { ...(p as unknown as Record<string, unknown>) };
  for (const a of FORMAT_ANAHTARLARI) delete kalan[a];
  return kalan;
}

/**
 * Enter: the selected range is deleted, then the paragraph is cut at the caret and the second half becomes a body paragraph (the
 * same list when inside one). Enter at a paragraph's start puts an empty paragraph above it; Enter on an empty list item leaves the list.
 */
export function enter<P extends YapiParagraf>(par: readonly P[], s: Secim, yeniId: string): Sonuc<P> {
  const { par: p1, secim } = sil(par, s);
  const i = secim.bas.p;
  const p = p1[i];
  if (!p) return { par: p1, secim };
  const o = secim.bas.o;
  const konum = (p: number, o: number): Secim => ({ bas: { p, o }, son: { p, o } });
  if (p.liste !== undefined && p.metin === "") {
    return { par: p1.map((x, j) => (j === i ? (alanAyarla(alanAyarla(x, "liste", undefined), "girinti", undefined)) : x)), secim };
  }
  if (o === 0 && p.metin !== "") {
    const bos = sonrakiParagraf(p, yeniId, []);
    // the empty paragraph above keeps the paragraph's own look, the text paragraph stays as it is
    const ust = { ...bos, rol: p.rol, ...(p.rolSecildi ? { rolSecildi: true as const } : {}), ...(p.hiza ? { hiza: p.hiza } : {}), ...(p.girinti ? { girinti: p.girinti } : {}), ...(p.liste ? { liste: p.liste } : {}) } as P;
    return { par: [...p1.slice(0, i), ust, ...p1.slice(i)], secim: konum(i + 1, 0) };
  }
  const [ilk, ikinci] = paragrafBol(p, o);
  const yeni = sonrakiParagraf(p, yeniId, parcalarDizisi(ikinci));
  return { par: [...p1.slice(0, i), ilk, yeni, ...p1.slice(i + 1)], secim: konum(i + 1, 0) };
}

/** Backspace where the browser would cut the text itself: a range, or the start of a paragraph (leaves a list, or joins the one above). Null when there is nothing special to do. */
export function geriSil<P extends BicimliParagraf>(par: readonly P[], s0: Secim): Sonuc<P> | null {
  const s = secimDuzelt(par, s0);
  if (!secimBosMu(s)) return sil(par, s);
  const i = s.bas.p;
  const p = par[i];
  if (!p || s.bas.o !== 0) return null;
  if (p.liste !== undefined) return { par: par.map((x, j) => (j === i ? alanAyarla(x, "liste", undefined) : x)) as P[], secim: s };
  const onceki = par[i - 1];
  if (!onceki) return null;
  const son = { p: i - 1, o: onceki.metin.length };
  return { par: [...par.slice(0, i - 1), paragrafBirlestir(onceki, p), ...par.slice(i + 1)], secim: { bas: son, son } };
}

/** Delete at the end of a paragraph joins the next one; a range is deleted. Null when the browser can do it. */
export function ileriSil<P extends BicimliParagraf>(par: readonly P[], s0: Secim): Sonuc<P> | null {
  const s = secimDuzelt(par, s0);
  if (!secimBosMu(s)) return sil(par, s);
  const i = s.bas.p;
  const p = par[i];
  const sonraki = par[i + 1];
  if (!p || !sonraki || s.bas.o !== p.metin.length) return null;
  return { par: [...par.slice(0, i), paragrafBirlestir(p, sonraki), ...par.slice(i + 2)], secim: s };
}

/** Inserts pasted paragraphs at the caret (after deleting the selection): the first joins the paragraph's text, the last joins its rest. */
export function yapistir<P extends YapiParagraf>(par: readonly P[], s: Secim, yapistirilan: readonly BicimliParagraf[], yeniId: () => string): Sonuc<P> {
  const { par: p1, secim } = sil(par, s);
  const i = secim.bas.p;
  const p = p1[i];
  const ilk = yapistirilan[0];
  if (!p || !ilk) return { par: p1, secim };
  const o = secim.bas.o;
  const r = parcalarDizisi(p);
  const sol = parcaKes(r, 0, o);
  const sag = parcaKes(r, o, Infinity);
  const bosTemel = p.metin === "";
  const alanlar = (k: BicimliParagraf): Record<string, unknown> => ({ ...(k.hiza ? { hiza: k.hiza } : {}), ...(k.girinti ? { girinti: k.girinti } : {}), ...(k.liste ? { liste: k.liste } : {}) });
  if (yapistirilan.length === 1) {
    const yeni = yaz(bosTemel ? ({ ...p, ...alanlar(ilk) } as P) : p, [...sol, ...parcalarDizisi(ilk), ...sag]);
    const son = { p: i, o: o + ilk.metin.length };
    return { par: p1.map((x, j) => (j === i ? yeni : x)), secim: { bas: son, son } };
  }
  const ilkP = yaz(bosTemel ? ({ ...p, ...alanlar(ilk) } as P) : p, [...sol, ...parcalarDizisi(ilk)]);
  const yeniler = yapistirilan.slice(1).map((k, j, hepsi) => {
    const sonMu = j === hepsi.length - 1;
    const govde = { ...temelAl(p), id: yeniId(), rol: "govde", metin: "", ...alanlar(k) } as unknown as P;
    return yaz(govde, [...parcalarDizisi(k), ...(sonMu ? sag : [])]);
  });
  const sonYeni = yapistirilan[yapistirilan.length - 1] as BicimliParagraf;
  const imlec = { p: i + yeniler.length, o: sonYeni.metin.length };
  return { par: [...p1.slice(0, i), ilkP, ...yeniler, ...p1.slice(i + 1)], secim: { bas: imlec, son: imlec } };
}

/** The selected part as paragraphs (what Copy and Cut put on the clipboard): each keeps its runs and its alignment, indent and list. */
export function secimParagraflari<P extends BicimliParagraf>(par: readonly P[], s0: Secim): P[] {
  const s = secimDuzelt(par, s0);
  if (secimBosMu(s)) return [];
  return dilimler(par, s).map((d) => {
    const p = par[d.p] as P;
    return yaz(p, parcaKes(parcalarDizisi(p), d.bas, d.son));
  });
}

/** Plain pasted text: one paragraph per line, blank lines left out. */
export function duzMetindenParagraflar(metin: string): BicimliParagraf[] {
  const satirlar = metin.split(/\r\n|\r|\n/);
  const dolu = satirlar.filter((s) => s.trim() !== "");
  return (dolu.length ? dolu : [""]).map((m) => ({ metin: m }));
}

/** The prefix a list paragraph shows ("•" or its number), "" for the others. A number counts the paragraphs of one list at one indent. */
export function listeIsaretleri(par: readonly BicimliParagraf[]): string[] {
  const sayac = [0, 0, 0, 0];
  return par.map((p) => {
    if (p.liste === undefined) {
      sayac.fill(0);
      return "";
    }
    const g = p.girinti ?? 0;
    for (let k = g + 1; k < sayac.length; k++) sayac[k] = 0;
    if (p.liste === "madde") {
      sayac[g] = 0;
      return "•";
    }
    sayac[g] = (sayac[g] ?? 0) + 1;
    return `${sayac[g]}.`;
  });
}
