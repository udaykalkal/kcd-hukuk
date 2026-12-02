/**
 * Source marks of an answer ([B1], [B2], [K1]) and the quote each one stands for (20-UA-01).
 * Pure. The marks are numbered by the engine in the order the sources went into the request; the screen rebuilds that
 * order from what it sent and what the answer says was read. Nothing here is invented: the passage is cut from the
 * source text, around the first place a quoted phrase of the answer occurs in it; with no such place only the name shows.
 */

export interface Kaynak {
  /** "B1", "B2" … the engine's label of the read source. */
  etiket: string;
  ad: string;
  /** "K1", "K2" … for an added decision, besides its B label. */
  takma?: string;
  /** The text that was read. Kept in memory for this session only; never written to the device. */
  metin?: string;
}

/** One mark or a group of marks inside square brackets: [B1], [B1, B2], [K1]. */
export const ISARET_DESENI = /\[([BK]\d{1,2}(?:\s*[,;]\s*[BK]\d{1,2})*)\]/g;

export const isaretKimligi = (s: string) => s.trim().toUpperCase();

/** The sources of one turn, in the engine's order. */
export function kaynaklariKur(p: {
  /** Documents of the office that were ticked, in order. */
  belgeler: readonly { id: string; ad: string }[];
  /** Files of the computer and decisions, in the order they were sent; `belge` is true for a file. */
  ekler: readonly { ad: string; metin: string; belge?: true }[];
  /** Ids the answer says were read (office documents `id`, files of the computer `ek<n>`). */
  okunanIdler: readonly string[];
  /** Names left out because they did not fit. */
  sigmayan: readonly string[];
  /** What was read from the office's documents, by id. */
  metinler: ReadonlyMap<string, string>;
}): Kaynak[] {
  const okundu = new Set(p.okunanIdler);
  const sigmadi = new Set(p.sigmayan);
  const sira: { ad: string; metin: string | undefined; karar: boolean }[] = [];
  for (const b of p.belgeler) if (okundu.has(b.id)) sira.push({ ad: b.ad, metin: p.metinler.get(b.id), karar: false });
  p.ekler.forEach((e, i) => {
    if (e.belge ? okundu.has(`ek${i}`) : !sigmadi.has(e.ad)) sira.push({ ad: e.ad, metin: e.metin, karar: e.belge !== true });
  });
  let k = 0;
  return sira.map((s, i) => ({
    etiket: `B${i + 1}`,
    ad: s.ad,
    ...(s.karar ? { takma: `K${++k}` } : {}),
    ...(s.metin ? { metin: s.metin } : {}),
  }));
}

export function kaynagiBul(kaynaklar: readonly Kaynak[] | undefined, isaret: string): Kaynak | undefined {
  const k = isaretKimligi(isaret);
  return kaynaklar?.find((x) => x.etiket === k || x.takma === k);
}

/** The marks that open something: their identifiers as written in the answer (upper case). */
export function bilinenIsaretler(kaynaklar: readonly Kaynak[] | undefined): ReadonlySet<string> {
  return new Set((kaynaklar ?? []).flatMap((k) => [k.etiket, ...(k.takma ? [k.takma] : [])]));
}

// ---- finding the passage

/** Lower case, one space for any run of white space, one kind of quote; one output character for every input character. */
function duzle(metin: string): { d: string; yer: number[] } {
  let d = "";
  const yer: number[] = [];
  let bosluk = true;
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i]!;
    if (/\s/.test(c)) {
      if (!bosluk) { d += " "; yer.push(i); bosluk = true; }
      continue;
    }
    bosluk = false;
    const n = /[“”„"«»]/.test(c) ? '"' : /[‘’']/.test(c) ? "'" : c.toLocaleLowerCase("tr").charAt(0) || c;
    d += n;
    yer.push(i);
  }
  return { d, yer };
}

/** The phrases the answer put in quotation marks on the lines that carry the mark. */
export function alintilar(yanit: string, isaret: string): string[] {
  const kimlik = isaretKimligi(isaret);
  const cikti: string[] = [];
  for (const satir of yanit.replace(/\r\n?/g, "\n").split("\n")) {
    const var1 = [...satir.matchAll(new RegExp(ISARET_DESENI.source, "g"))].some((m) => (m[1] ?? "").split(/[,;]/).some((x) => isaretKimligi(x) === kimlik));
    if (!var1) continue;
    for (const m of satir.matchAll(/[“„"«]([^“”„"«»\n]{12,400})[”"»]/g)) cikti.push((m[1] ?? "").trim());
  }
  return cikti;
}

export interface Parca { once: string; alinti: string; sonra: string }

const KENAR = 170;

/** The passage around the first place a quoted phrase occurs in the read text; null when none occurs (never a made-up line). */
export function pasajBul(yanit: string, isaret: string, metin: string | undefined): Parca | null {
  if (!metin) return null;
  const { d, yer } = duzle(metin);
  for (const a of alintilar(yanit, isaret)) {
    const aranan = duzle(a.replace(/\.\.\.|…/g, " ")).d.trim();
    if (aranan.length < 8) continue;
    const i = d.indexOf(aranan);
    if (i < 0) continue;
    const bas = yer[i]!;
    const son = (yer[i + aranan.length - 1] ?? metin.length - 1) + 1;
    let b0 = Math.max(0, bas - KENAR);
    let s0 = Math.min(metin.length, son + KENAR);
    if (b0 > 0) { const k = metin.slice(b0, bas).search(/\s/); b0 = k >= 0 ? b0 + k + 1 : b0; }
    if (s0 < metin.length) { const k = metin.slice(son, s0).lastIndexOf(" "); s0 = k > 0 ? son + k : s0; }
    return { once: (b0 > 0 ? "…" : "") + metin.slice(b0, bas), alinti: metin.slice(bas, son), sonra: metin.slice(son, s0) + (s0 < metin.length ? "…" : "") };
  }
  return null;
}
