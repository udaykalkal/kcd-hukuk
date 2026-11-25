import { denemeMi } from "../alan/deneme/kural";
import type { Sorun, TabloOkuma } from "../veri/oku";
import type { Magaza, TabloIcerik } from "./baglan";

/** The setting that shows the test records (AYARLAR, default off). */
export const DENEME_AYARI = "denemeKayitlariGoster";

export const denemeGosteriliyor = (m: Magaza | null): boolean => m?.baglanti?.ayarlar[DENEME_AYARI] === true;

const onbellek = new WeakMap<Magaza, Magaza>();

/** A finding that points at a hidden row (by its sheet row or its number). */
function gizliSorun(s: Sorun, satirlar: ReadonlySet<number>, nolar: ReadonlySet<string>): boolean {
  if (s.tur === "numarasiz_satir") return satirlar.has(s.satir);
  if ("kayitNo" in s) return nolar.has(s.kayitNo);
  return false;
}

/** One tab without its test rows: the parsed records, the numberless ones, the findings about them AND the raw grid. */
function tabloGizle(t: TabloIcerik): { tablo: TabloIcerik; satirlar: Set<number>; nolar: Set<string> } | null {
  const o = t.okuma;
  if (!o) return null;
  const satirlar = new Set<number>();
  const nolar = new Set<string>();
  for (const k of [...o.kayitlar, ...(o.numarasizKayitlar ?? [])]) {
    if (!denemeMi(k)) continue;
    satirlar.add(k.satir);
    if (k.kayitNo) nolar.add(k.kayitNo);
  }
  if (satirlar.size === 0) return null;
  const okuma: TabloOkuma = {
    ...o,
    kayitlar: o.kayitlar.filter((k) => !denemeMi(k)),
    sorunlar: o.sorunlar.filter((s) => !gizliSorun(s, satirlar, nolar)),
    ...(o.numarasizKayitlar ? { numarasizKayitlar: o.numarasizKayitlar.filter((k) => !satirlar.has(k.satir)) } : {}),
  };
  return { tablo: { ...t, okuma, ham: t.ham ? t.ham.filter((_, i) => !satirlar.has(i + 1)) : t.ham }, satirlar, nolar };
}

/**
 * The store as the screens see it: test records (docs/PLAN.md U1) and everything tied to them are left out, unless the
 * setting shows them. This is the ONE place; `useOturum` hands screens this view. The session's own store, which commands
 * plan against, is untouched, so writes and the import are not affected. Nothing is deleted anywhere.
 * The raw grid (`ham`) goes with the records: the row lists of the screens (`ofisIzgara`) are built from the grid.
 */
export function denemeGizle(m: Magaza | null): Magaza | null {
  if (!m || denemeGosteriliyor(m)) return m;
  const eski = onbellek.get(m);
  if (eski) return eski;
  let degisti = false;
  const dosyalar: Magaza["dosyalar"] = {};
  const gizli: { rol: string; tablo: string; satirlar: Set<number>; nolar: Set<string> }[] = [];
  for (const [rol, d] of Object.entries(m.dosyalar)) {
    const tablolar = d.tablolar.map((t) => {
      const g = tabloGizle(t);
      if (!g) return t;
      degisti = true;
      gizli.push({ rol, tablo: t.sekme.ad, satirlar: g.satirlar, nolar: g.nolar });
      return g.tablo;
    });
    dosyalar[rol] = tablolar.some((t, i) => t !== d.tablolar[i]) ? { ...d, tablolar } : d;
  }
  const sonuc = degisti
    ? { ...m, dosyalar, sorunlar: m.sorunlar.filter((x) => !gizli.some((g) => g.rol === x.rol && g.tablo === x.tablo && gizliSorun(x.sorun, g.satirlar, g.nolar))) }
    : m;
  onbellek.set(m, sonuc);
  return sonuc;
}
