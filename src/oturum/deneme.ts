import { denemeMi } from "../alan/deneme/kural";
import type { Magaza } from "./baglan";

/** The setting that shows the test records (AYARLAR, default off). */
export const DENEME_AYARI = "denemeKayitlariGoster";

export const denemeGosteriliyor = (m: Magaza | null): boolean => m?.baglanti?.ayarlar[DENEME_AYARI] === true;

const onbellek = new WeakMap<Magaza, Magaza>();

/**
 * The store as the screens see it: test records (docs/PLAN.md U1) and everything tied to them are left out, unless the
 * setting shows them. This is the ONE place; `useOturum` hands screens this view. The session's own store, which commands
 * plan against, is untouched, so writes and the import are not affected. Nothing is deleted anywhere.
 */
export function denemeGizle(m: Magaza | null): Magaza | null {
  if (!m || denemeGosteriliyor(m)) return m;
  const eski = onbellek.get(m);
  if (eski) return eski;
  let degisti = false;
  const dosyalar: Magaza["dosyalar"] = {};
  for (const [rol, d] of Object.entries(m.dosyalar)) {
    let dd = d;
    const tablolar = d.tablolar.map((t) => {
      if (!t.okuma) return t;
      const kalan = t.okuma.kayitlar.filter((k) => !denemeMi(k));
      if (kalan.length === t.okuma.kayitlar.length) return t;
      degisti = true;
      return { ...t, okuma: { ...t.okuma, kayitlar: kalan } };
    });
    if (tablolar.some((t, i) => t !== d.tablolar[i])) dd = { ...d, tablolar };
    dosyalar[rol] = dd;
  }
  const sonuc = degisti ? { ...m, dosyalar } : m;
  onbellek.set(m, sonuc);
  return sonuc;
}
