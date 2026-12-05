import { emekliNumaralar } from "../veri/oku";
import type { Deger } from "../cekirdek/kayit";
import { TUR } from "../sema/tur";
import type { OfisFotografi, OfisIzgara } from "../alan/dosya/sorgular";
import type { Magaza, TabloIcerik } from "./baglan";
import { uygulamaCanli } from "./sureDepo";
import { masrafRolleri, masrafYili } from "./masrafRolleri";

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

/**
 * The expense grids of every year (`masraf:<year>`), newest first, under one heading row. Each row carries its year in a last
 * column headed YIL. Undefined when no expense ledger was read.
 */
function masrafIzgarasi(m: Magaza): string[][] | undefined {
  let baslik: string[] | undefined;
  const govde: string[][] = [];
  for (const rol of masrafRolleri(m)) {
    const g = bul(m, rol, TUR.masraf);
    if (!g || g.length === 0) continue;
    baslik ??= [...(g[0] ?? []), "YIL"];
    const yil = masrafYili(rol);
    // a sheet trims trailing blanks, so a short row is padded to the heading's width before the year is added
    const genislik = (g[0] ?? []).length;
    for (const satir of g.slice(1)) govde.push([...satir.slice(0, genislik), ...Array<string>(Math.max(0, genislik - satir.length)).fill(""), yil]);
  }
  return baslik ? [baslik, ...govde] : undefined;
}

/** A tab of the program's own file as two grids under its heading row: the live rows, and the removed ones (their rows stay in the tab). */
function ayrikIzgara(m: Magaza, tur: string): { canli: string[][]; kaldirilan: string[][] } | undefined {
  const t = m.dosyalar.uygulama?.tablolar.find((x) => x.sekme.tur === tur && x.hata === null);
  if (!t) return undefined;
  const canli = uygulamaCanli(m);
  const gitti = new Set((t.okuma?.kayitlar ?? []).filter((k) => !canli(k)).map((k) => k.satir));
  const [baslik, ...govde] = izgara(t);
  if (!baslik) return { canli: [], kaldirilan: [] };
  // the grid starts at the heading row, so body row `i` is sheet row heading + 1 + i
  const gittiMi = (i: number): boolean => gitti.has(t.sekme.baslikSatiri + 1 + i);
  return { canli: [baslik, ...govde.filter((_, i) => !gittiMi(i))], kaldirilan: [baslik, ...govde.filter((_, i) => gittiMi(i))] };
}

/** The süre grid as the screens see it: live rows only. The retired rows travel apart, under the same heading row. */
function sureIzgaralari(m: Magaza): Pick<OfisIzgara, "sureler" | "geriAlinanSureler"> | undefined {
  const g = ayrikIzgara(m, TUR.sure);
  if (!g) return undefined;
  return g.canli.length === 0 ? { sureler: [] } : { sureler: g.canli, geriAlinanSureler: g.kaldirilan };
}

/** Every BİTEN tab of the hearing file under one heading row (the first tab's). */
function bitenIzgarasi(m: Magaza): string[][] {
  let baslik: string[] | undefined;
  const govde: string[][] = [];
  for (const t of m.dosyalar.durusma?.tablolar ?? []) {
    if (t.sekme.tur !== TUR.biten || t.hata !== null) continue;
    const [b, ...g] = izgara(t);
    if (!b) continue;
    baslik ??= b;
    govde.push(...g);
  }
  return baslik ? [baslik, ...govde] : [];
}

interface Onbellek {
  foto: OfisFotografi;
  /** The same picture for the old callers: the retired numbers as an array. Built with it, once. */
  eski: OfisIzgara;
}

const onbellek = new WeakMap<Magaza, Onbellek>();
let kurulum = 0;

/** How many pictures were built so far (a test counts it to see that a list builds one picture, not fifty). */
export const fotografKurulumSayisi = (): number => kurulum;

function kur(m: Magaza): Onbellek {
  kurulum++;
  const masraf = masrafIzgarasi(m);
  const foto: OfisFotografi = {
    davalar: bul(m, "dosya", TUR.dava) ?? [],
    icra: bul(m, "dosya", TUR.icra) ?? [],
    sorusturma: bul(m, "dosya", TUR.sorusturma) ?? [],
    arabuluculuk: bul(m, "dosya", TUR.arabuluculuk) ?? [],
    muvekkiller: bul(m, "muvekkil", TUR.muvekkil) ?? [],
    durusmalar: bul(m, "durusma", TUR.durusma) ?? [],
    emekli: new Set(emekliler(m)),
    masrafYillari: masrafRolleri(m).map((r) => Number(masrafYili(r))).filter((y) => Number.isFinite(y)),
    bitenDurusmalar: bitenIzgarasi(m),
  };
  const gorevler = bul(m, "uygulama", TUR.gorev);
  const notlar = bul(m, "uygulama", TUR.not);
  const emsaller = ayrikIzgara(m, TUR.emsal)?.canli;
  const sureler = sureIzgaralari(m);
  const ozetler = bul(m, "uygulama", TUR.ozet);
  const tebligat = bul(m, "uygulama", TUR.tebligat);
  const belgeler = bul(m, "uygulama", TUR.belge);
  if (sureler) Object.assign(foto, sureler);
  if (ozetler) foto.ozetler = ozetler;
  if (gorevler) foto.gorevler = gorevler;
  if (notlar) foto.notlar = notlar;
  if (emsaller) foto.emsaller = emsaller;
  if (masraf) foto.masraf = masraf;
  if (tebligat) foto.tebligatlar = tebligat;
  if (belgeler) foto.belgeKayitlari = belgeler;
  const { emekli, masrafYillari: _y, bitenDurusmalar: _b, tebligatlar: _t, belgeKayitlari: _k, ...ortak } = foto;
  return { foto, eski: { ...ortak, emekli: [...emekli] } };
}

function al(m: Magaza | null): Onbellek | null {
  if (!m || m.durum !== "bagli") return null;
  let o = onbellek.get(m);
  if (!o) {
    o = kur(m);
    onbellek.set(m, o);
  }
  return o;
}

/**
 * The office picture, cached per store object: the same store gives the very same object, a new store gives a new picture.
 * `null` until a connection has been made: every screen then shows its empty start (K-028).
 */
export function ofisFotografi(m: Magaza | null): OfisFotografi | null {
  return al(m)?.foto ?? null;
}

