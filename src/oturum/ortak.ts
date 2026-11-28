import { emekliNumaralar } from "../veri/oku";
import type { Deger } from "../cekirdek/kayit";
import { TUR } from "../sema/tur";
import type { OfisIzgara } from "../alan/dosya/sorgular";
import type { Magaza, TabloIcerik } from "./baglan";
import { sureCanli } from "./sureDepo";

/**
 * The raw string grids the screens still read, taken from this session's store. Until each slice moves to the
 * parsed records, this is the one bridge: it replaces the development-only read cache, so nothing is read from disk.
 * The grid starts at the tab's own heading row (NOTLAR keeps its KVKK line above it).
 */
function izgara(t: TabloIcerik): string[][] {
  const ham = t.ham ?? [];
  return ham.slice(Math.max(0, t.sekme.baslikSatiri - 1)).map((r) => r.map((h: Deger) => (h === null || h === undefined ? "" : String(h))));
}

function bul(m: Magaza, rol: string, tur: string): string[][] | undefined {
  const t = m.dosyalar[rol]?.tablolar.find((x) => x.sekme.tur === tur && x.hata === null);
  return t ? izgara(t) : undefined;
}

/** Every kayıt no a SİLİNENLER tab has retired (and not brought back), in any bound file (docs/MIMARI.md §4). */
function emekliler(m: Magaza): string[] {
  return [...new Set(Object.values(m.dosyalar).flatMap((d) => d.tablolar.flatMap((t) => (t.sekme.tur === TUR.silinen && t.okuma ? [...emekliNumaralar(t.okuma)] : []))))];
}

/** The süre grid as the screens see it: live rows only. The retired rows travel apart, under the same heading row. */
function sureIzgaralari(m: Magaza): Pick<OfisIzgara, "sureler" | "geriAlinanSureler"> | undefined {
  const t = m.dosyalar.uygulama?.tablolar.find((x) => x.sekme.tur === TUR.sure && x.hata === null);
  if (!t) return undefined;
  const canli = sureCanli(m);
  const gitti = new Set((t.okuma?.kayitlar ?? []).filter((k) => !canli(k)).map((k) => k.satir));
  const [baslik, ...govde] = izgara(t);
  if (!baslik) return { sureler: [] };
  // the grid starts at the heading row, so body row `i` is sheet row heading + 1 + i
  const emekliMi = (i: number): boolean => gitti.has(t.sekme.baslikSatiri + 1 + i);
  return { sureler: [baslik, ...govde.filter((_, i) => !emekliMi(i))], geriAlinanSureler: [baslik, ...govde.filter((_, i) => emekliMi(i))] };
}

/** `null` until a connection has been made: every screen then shows its empty start (K-028). */
export function ofisIzgara(m: Magaza | null): OfisIzgara | null {
  if (!m || m.durum !== "bagli") return null;
  const cikti: OfisIzgara = {
    davalar: bul(m, "dosya", TUR.dava) ?? [],
    icra: bul(m, "dosya", TUR.icra) ?? [],
    sorusturma: bul(m, "dosya", TUR.sorusturma) ?? [],
    arabuluculuk: bul(m, "dosya", TUR.arabuluculuk) ?? [],
    muvekkiller: bul(m, "muvekkil", TUR.muvekkil) ?? [],
    durusmalar: bul(m, "durusma", TUR.durusma) ?? [],
    emekli: emekliler(m),
  };
  const gorevler = bul(m, "uygulama", TUR.gorev);
  const notlar = bul(m, "uygulama", TUR.not);
  const emsaller = bul(m, "uygulama", TUR.emsal);
  const masraf = bul(m, "masraf:2026", TUR.masraf);
  const sureler = sureIzgaralari(m);
  const ozetler = bul(m, "uygulama", TUR.ozet);
  if (sureler) Object.assign(cikti, sureler);
  if (ozetler) cikti.ozetler = ozetler;
  if (gorevler) cikti.gorevler = gorevler;
  if (notlar) cikti.notlar = notlar;
  if (emsaller) cikti.emsaller = emsaller;
  if (masraf) cikti.masraf = masraf;
  return cikti;
}
