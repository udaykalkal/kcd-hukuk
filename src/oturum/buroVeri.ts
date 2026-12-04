/** What the büro switch reads from the records this session holds. */
import { buroIcinde, ilkBuro, type BuroDisi, type BuroDurumu } from "../alan/buro/sorgular";
import { kayitAnahtari } from "../cekirdek/kayit";
import { baslikNorm } from "../cekirdek/metin";
import { TUR } from "../sema/tur";
import type { Magaza, TabloIcerik } from "./baglan";

export interface BuroSecenegi {
  kod: string;
  ad: string;
  renk: string;
  ana: boolean;
}

/** The büros a lawyer can work in: the ones that are not switched off. */
export const acikBurolar = (m: Magaza | null): BuroSecenegi[] =>
  (m?.baglanti?.burolar ?? []).filter((b) => !b.kapali).map((b) => ({ kod: b.kod, ad: b.ad, renk: b.renk, ana: b.ana }));

/** The switch as it counts now: with fewer than two open büros, or a code that is no longer open, nothing is chosen. */
export function buroDurumu(m: Magaza | null, secili: string): BuroDurumu {
  const acik = acikBurolar(m);
  const tum = m?.baglanti?.burolar ?? [];
  return { secili: acik.length > 1 && acik.some((b) => b.kod === secili) ? secili : "", ana: m?.baglanti?.anaBuro ?? "", kodlar: tum.map((b) => b.kod) };
}

/** The büro cell of every dosya and client, by record number. */
export interface BuroHucreleri {
  dosya: ReadonlyMap<string, string>;
  muvekkil: ReadonlyMap<string, string>;
}

// every marked row asks: the records are walked once per store, not once per row
const hucreOnbellek = new WeakMap<Magaza, BuroHucreleri>();
const disiOnbellek = new WeakMap<Magaza, Map<string, BuroDisi>>();

export function buroHucreleri(m: Magaza): BuroHucreleri {
  const eski = hucreOnbellek.get(m);
  if (eski) return eski;
  const topla = (rol: string, turler: readonly string[]): Map<string, string> => {
    const out = new Map<string, string>();
    for (const t of m.dosyalar[rol]?.tablolar ?? ([] as TabloIcerik[])) {
      if (!turler.includes(t.sekme.tur)) continue;
      for (const k of t.okuma?.kayitlar ?? []) out.set(kayitAnahtari(k.kayitNo), k.alanlar.buro?.ham ?? "");
    }
    return out;
  };
  const yeni = { dosya: topla("dosya", [TUR.dava, TUR.icra, TUR.sorusturma, TUR.arabuluculuk]), muvekkil: topla("muvekkil", [TUR.muvekkil]) };
  hucreOnbellek.set(m, yeni);
  return yeni;
}

const BOS: BuroDisi = { dosya: new Set(), muvekkil: new Set() };

export function buroDisi(m: Magaza | null, d: BuroDurumu): BuroDisi {
  if (!m || !d.secili) return BOS;
  let secimler = disiOnbellek.get(m);
  if (!secimler) disiOnbellek.set(m, (secimler = new Map()));
  const eski = secimler.get(d.secili);
  if (eski) return eski;
  const h = buroHucreleri(m);
  const disinda = (x: ReadonlyMap<string, string>): Set<string> => new Set([...x].filter(([, hucre]) => !buroIcinde(hucre, d)).map(([no]) => no));
  const yeni = { dosya: disinda(h.dosya), muvekkil: disinda(h.muvekkil) };
  secimler.set(d.secili, yeni);
  return yeni;
}

/**
 * The büro a new paper is drafted for: the file's own, else the one chosen in the switch. Null with fewer than two open
 * büros, or with neither a file nor a choice. The name is the one the büro's documents print, else the büro's own.
 */
export function taslakBurosu(m: Magaza | null, dosyaNo: string | undefined, secili: string): { kod: string; ad: string } | null {
  if (!m?.baglanti || acikBurolar(m).length < 2) return null;
  const burolar = m.baglanti.burolar;
  const istenen = dosyaNo ? ilkBuro(buroHucreleri(m).dosya.get(kayitAnahtari(dosyaNo))) || m.baglanti.anaBuro : buroDurumu(m, secili).secili;
  const b = istenen ? (burolar.find((x) => baslikNorm(x.kod) === baslikNorm(istenen)) ?? (dosyaNo ? burolar.find((x) => x.ana) : undefined)) : undefined;
  if (!b) return null;
  const profil = m.baglanti.ayarlar[`buroProfili.${b.kod}`];
  const tamAd = profil && typeof profil === "object" && !Array.isArray(profil) ? (profil as Record<string, unknown>).tamAd : "";
  return { kod: b.kod, ad: (typeof tamAd === "string" && tamAd.trim()) || b.ad };
}
