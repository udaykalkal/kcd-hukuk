import { tarihOku } from "../../cekirdek/tarih";
import { durumTonu, siradakiOge } from "./sorguListe";
import type { AlanBaslik } from "../../sema/baslik";
import { ARABULUCULUK_ALAN, DAVA_ALAN, DURUSMA_ALAN, ICRA_ALAN, MUVEKKIL_ALAN, SORUSTURMA_ALAN } from "../../sema/listeler";
import { birlestirildiMi } from "../../sema/durumlar";
import { tabloOku } from "../../sema/oku";

export interface OfisIzgara {
  davalar: string[][];
  icra: string[][];
  sorusturma: string[][];
  arabuluculuk: string[][];
  muvekkiller: string[][];
  durusmalar: string[][];
  /** Kayıt numbers found in a SİLİNENLER KCD NO column. Names are not stored. */
  emekli?: readonly string[];
  gorevler?: string[][];
  notlar?: string[][];
  emsaller?: string[][];
  /** MASRAF DEFTERİ when that grid was in the read. Absent means it was not read. */
  masraf?: string[][];
  /** SÜRELER and ÖZET of the office's own records, when those grids were in the read. Absent means not read. */
  sureler?: string[][];
  /** Rows of retired (undone) süreler, same headings: never shown, only used to know the program's own sentences. */
  geriAlinanSureler?: string[][];
  ozetler?: string[][];
}

/**
 * The one cached picture of the office (C-3.1): everything `OfisIzgara` holds, plus every expense year, the finished
 * hearings, the tebligat and belge grids, and the retired set built once as a Set.
 */
export interface OfisFotografi extends Omit<OfisIzgara, "emekli"> {
  /** Kayıt numbers retired by a SİLİNENLER log (and not brought back), built once. */
  emekli: ReadonlySet<string>;
  /** The years of the expense ledgers that were read, newest first. */
  masrafYillari: number[];
  /** The hearings of the BİTEN tabs (finished), under one heading row; the live `durusmalar` never holds them. */
  bitenDurusmalar: string[][];
  /** TEBLİGAT rows when that grid was in the read. */
  tebligatlar?: string[][];
  /** BELGE KAYITLARI rows when that grid was in the read. */
  belgeKayitlari?: string[][];
}

export type ListeTuru = "dava" | "icra" | "sorusturma" | "arabuluculuk" | "muvekkil" | "durusma";

export type ListeDurumu =
  | { durum: "okunmadi" }
  | { durum: "okundu"; satirlar: Record<string, string>[] }
  | { durum: "salt_okunur"; neden: "yinelenen"; baslik: string };

const ALAN: Record<ListeTuru, readonly AlanBaslik[]> = {
  dava: DAVA_ALAN,
  icra: ICRA_ALAN,
  sorusturma: SORUSTURMA_ALAN,
  arabuluculuk: ARABULUCULUK_ALAN,
  muvekkil: MUVEKKIL_ALAN,
  durusma: DURUSMA_ALAN,
};

/** A missing grid was not read. A repeated heading was read and stays read-only (MIMARI §6). */
export function listeDurumu(tur: ListeTuru, grid: string[][] | undefined): ListeDurumu {
  if (!grid || grid.length === 0) return { durum: "okunmadi" };
  const ilk = grid[0];
  if (!ilk) return { durum: "okunmadi" };
  const s = tabloOku(ilk, grid.slice(1), ALAN[tur]);
  if (!s.ok) return { durum: "salt_okunur", neden: "yinelenen", baslik: s.baslik };
  return { durum: "okundu", satirlar: s.deger.satirlar };
}

function liste(grid: string[][] | undefined, tur: ListeTuru): Record<string, string>[] {
  const d = listeDurumu(tur, grid);
  return d.durum === "okundu" ? d.satirlar : [];
}

/** A number in SİLİNENLER is retired even when its source row is still in the grid. */
function gorunen(satirlar: Record<string, string>[], emekli?: readonly string[]): Record<string, string>[] {
  if (!emekli || emekli.length === 0) return satirlar;
  const kume = new Set<string>();
  for (const no of emekli) {
    const n = no.trim();
    if (n) kume.add(n);
  }
  if (kume.size === 0) return satirlar;
  return satirlar.filter((s) => !kume.has((s.kayit ?? "").trim()));
}

/** A dosya merged into another (DURUM Birleştirildi) is kept in the sheet and left out of the lists. */
const birlesmedi = (s: Record<string, string>): boolean => !birlestirildiMi(s.durum ?? "");

export function davaSatirlari(grid: string[][] | undefined, emekli?: readonly string[]): Record<string, string>[] {
  return gorunen(liste(grid, "dava"), emekli).filter(birlesmedi);
}

export function icraSatirlari(grid: string[][] | undefined, emekli?: readonly string[]): Record<string, string>[] {
  return gorunen(liste(grid, "icra"), emekli).filter(birlesmedi);
}

/** The listed clients: a merged one (DURUM Birleştirildi) is kept in the sheet and left out here, the one place the lists read. */
export function muvekkilSatirlari(grid: string[][] | undefined, emekli?: readonly string[]): Record<string, string>[] {
  return gorunen(liste(grid, "muvekkil"), emekli).filter((s) => !birlestirildiMi(s.durum ?? ""));
}

export function durusmaSatirlari(grid: string[][] | undefined, emekli?: readonly string[]): Record<string, string>[] {
  return gorunen(liste(grid, "durusma"), emekli);
}

export function sorusturmaSatirlari(grid: string[][] | undefined, emekli?: readonly string[]): Record<string, string>[] {
  return gorunen(liste(grid, "sorusturma"), emekli).filter(birlesmedi);
}

export function arabuluculukSatirlari(grid: string[][] | undefined, emekli?: readonly string[]): Record<string, string>[] {
  return gorunen(liste(grid, "arabuluculuk"), emekli).filter(birlesmedi);
}

export type DosyaTur = "dava" | "icra" | "sorusturma" | "arabuluculuk";

const TURLER: readonly DosyaTur[] = ["dava", "icra", "sorusturma", "arabuluculuk"];

function turSatirlari(okuma: OfisIzgara, tur: DosyaTur): Record<string, string>[] {
  const emekli = okuma.emekli;
  if (tur === "dava") return davaSatirlari(okuma.davalar, emekli);
  if (tur === "icra") return icraSatirlari(okuma.icra, emekli);
  if (tur === "sorusturma") return sorusturmaSatirlari(okuma.sorusturma, emekli);
  return arabuluculukSatirlari(okuma.arabuluculuk, emekli);
}

export function dosyaBul(okuma: OfisIzgara | null, no: string): { tur: DosyaTur; satir: Record<string, string> } | null {
  if (!okuma || !no) return null;
  for (const tur of TURLER) {
    const satir = turSatirlari(okuma, tur).find((r) => r.kayit === no);
    if (satir) return { tur, satir };
  }
  return null;
}

export function muvekkilBul(okuma: OfisIzgara | null, no: string): Record<string, string> | null {
  if (!okuma || !no) return null;
  return muvekkilSatirlari(okuma.muvekkiller, okuma.emekli).find((r) => r.kayit === no) ?? null;
}

/** Hearings whose case kayıt no is the one on the row. The hearing's own kayıt no is a different column. */
export function durusmaDosya(satirlar: readonly Record<string, string>[], dosyaNo: string): Record<string, string>[] {
  if (!dosyaNo) return [];
  return satirlar.filter((s) => s.dosya === dosyaNo);
}

/** Hearings on one Istanbul day, earliest time first. */
export function durusmaGun(satirlar: readonly Record<string, string>[], iso: string): Record<string, string>[] {
  return satirlar
    .filter((s) => {
      const t = tarihOku(s.tarih ?? "");
      return t.ok && t.deger === iso;
    })
    .sort((a, b) => (a.saat ?? "").localeCompare(b.saat ?? ""));
}

/** Hearings on or after an Istanbul day. */
export function durusmaSonra(satirlar: readonly Record<string, string>[], iso: string): Record<string, string>[] {
  return satirlar
    .filter((s) => {
      const t = tarihOku(s.tarih ?? "");
      return t.ok && t.deger >= iso;
    })
    .sort((a, b) => {
      const ta = tarihOku(a.tarih ?? "");
      const tb = tarihOku(b.tarih ?? "");
      const ga = ta.ok ? ta.deger : "";
      const gb = tb.ok ? tb.deger : "";
      return ga === gb ? (a.saat ?? "").localeCompare(b.saat ?? "") : ga.localeCompare(gb);
    });
}

/** The kayıt nos in a MÜVEKKİL NO cell: main client first, split on space, `;`, `,` or a new line. */
export function baglantiNolari(hucre: string | undefined): string[] {
  return (hucre ?? "").split(/[\s;,]+/).map((t) => t.trim().toUpperCase()).filter(Boolean);
}

/**
 * The dosyalar of one client, linked by the client's kayıt no (docs/KARARLAR.md Y-02), never by the name: two clients
 * may share a name and a client may be renamed. A dosya with several clients lists under each of them.
 */
export function muvekkilinDosyalari(okuma: OfisIzgara | null, muvekkilNo: string): { tur: DosyaTur; satir: Record<string, string> }[] {
  const no = muvekkilNo.trim().toUpperCase();
  if (!okuma || !no) return [];
  const bulunan: { tur: DosyaTur; satir: Record<string, string> }[] = [];
  for (const tur of TURLER) {
    for (const satir of turSatirlari(okuma, tur)) {
      if (baglantiNolari(satir.muvekkilNo).includes(no)) bulunan.push({ tur, satir });
    }
  }
  return bulunan;
}

/** The other dosyalar a dosya can be merged with: the same kind, the same clients, not merged, not the dosya itself. */
export function dosyaBirlestirmeAdaylari(okuma: OfisIzgara | null, no: string): Record<string, string>[] {
  const b = dosyaBul(okuma, no);
  if (!okuma || !b) return [];
  const musteri = (r: Record<string, string>): string => baglantiNolari(r.muvekkilNo).sort().join("+");
  return turSatirlari(okuma, b.tur).filter((r) => r.kayit !== no && musteri(r) === musteri(b.satir));
}

/** A dosya that was merged into another: the lists leave it out, its number still opens a page that says where it went ("→ D-0042 ile birleştirildi"). */
export function birlesmisDosyaBul(okuma: OfisIzgara | null, no: string): { hedef: string } | null {
  if (!okuma || !no) return null;
  const grid = { dava: okuma.davalar, icra: okuma.icra, sorusturma: okuma.sorusturma, arabuluculuk: okuma.arabuluculuk };
  for (const tur of TURLER) {
    const satir = liste(grid[tur], tur).find((r) => r.kayit === no && birlestirildiMi(r.durum ?? ""));
    if (satir) return { hedef: [...(satir.not ?? "").matchAll(/→\s*(D-\d+)\s+ile birleştirildi/g)].pop()?.[1] ?? "" };
  }
  return null;
}

/** What a screen asks about a status word: is it closed, is a client passive. */
export { dosyaGrubu, kapandiMi, pasifMi, type DosyaGrubu } from "../../sema/durumlar";

/** The dosya rows of one kind, for a screen that has to pick one. */
export const dosyaSatirlari = turSatirlari;

/**
 * A client row that was merged into another (DURUM Birleştirildi): the lists leave it out, but its number still opens a page
 * that says where it went. The target is read from the note the merge wrote ("→ M-0042 ile birleştirildi").
 */
export function birlesmisBul(okuma: OfisIzgara | null, no: string): { ad: string; hedef: string } | null {
  if (!okuma || !no) return null;
  const d = listeDurumu("muvekkil", okuma.muvekkiller);
  const satir = d.durum === "okundu" ? d.satirlar.find((r) => r.kayit === no && birlestirildiMi(r.durum ?? "")) : undefined;
  if (!satir) return null;
  const hedef = [...(satir.not ?? "").matchAll(/→\s*(M-\d+)\s+ile birleştirildi/g)].pop()?.[1] ?? "";
  return { ad: satir.ad ?? "", hedef };
}

/**
 * The rows of the Müvekkiller list: each client with the number of its running dosyalar (`suren`: durum still Derdest, not on
 * appeal, decided or closed), the day of the nearest hearing or süre among them (`sonraki`, written as the dosya list reads
 * it) and, when the masraf ledger was read, the balance in kuruş (`bakiye`). Linked by the client's kayıt no, never by name
 * (Y-02). `zaman` is the day with the hour; `bakiyeler` is keyed by the upper-case kayıt no.
 */
export function muvekkilListesi(okuma: OfisIzgara | null, zaman: string, bakiyeler: ReadonlyMap<string, number> | null): Record<string, string>[] {
  if (!okuma) return [];
  const suren = new Map<string, { adet: number; gun: number; iso: string }>();
  for (const tur of TURLER) {
    for (const satir of turSatirlari(okuma, tur)) {
      if (durumTonu(satir.durum) !== "gok") continue;
      const o = siradakiOge(satir, "", zaman);
      for (const no of new Set(baglantiNolari(satir.muvekkilNo))) {
        const x = suren.get(no) ?? { adet: 0, gun: Infinity, iso: "" };
        x.adet += 1;
        if (o.iso !== null && o.gun !== null && o.gun >= 0 && o.gun < x.gun) {
          x.gun = o.gun;
          x.iso = o.iso;
        }
        suren.set(no, x);
      }
    }
  }
  return muvekkilSatirlari(okuma.muvekkiller, okuma.emekli).map((m) => {
    const no = (m.kayit ?? "").trim().toUpperCase();
    const x = suren.get(no);
    const bakiye = bakiyeler?.get(no);
    return {
      ...m,
      suren: String(x?.adet ?? 0),
      ...(x && x.iso ? { sonraki: `${x.iso.slice(8, 10)}.${x.iso.slice(5, 7)}.${x.iso.slice(0, 4)}` } : {}),
      ...(bakiye === undefined ? {} : { bakiye: String(bakiye) }),
    };
  });
}

export { dosyaGecmisi, sonOlaylar, type GecmisSatiri } from "./gecmis";
