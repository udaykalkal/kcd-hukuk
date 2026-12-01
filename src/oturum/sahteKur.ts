import { SABIT, type Satir } from "../alan/dosya/sahteDepo";
import type { Deger } from "../cekirdek/kayit";
import { depoSahte } from "../google/depo.sahte";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import type { SahteTakvim } from "../google/takvim.sahte";
import { GOREV_ALAN, SURE_ALAN, TEBLIGAT_ALAN } from "../sema/kayitlar";
import { ARABULUCULUK_ALAN, DAVA_ALAN, DURUSMA_ALAN, ICRA_ALAN, MUVEKKIL_ALAN, SORUSTURMA_ALAN } from "../sema/listeler";
import type { AlanBaslik } from "../sema/baslik";
import veri from "./sahteOfis.json";
import { anahtarKasasiSahte } from "./sahteAnahtarKasasi";
import { oturumKur, type Oturum, type OturumKaynagi } from "./oturum";
import { masrafDefteriAcSahte } from "./sahteDefterAc";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA, sahteOfisKur } from "./sahteOfis";

/** The made-up office with the fixed store of in its dosya, müvekkil and duruşma files, for the session tests. */
export type Izgara = Record<string, Deger[][]>;

function grid(alanlar: readonly AlanBaslik[], satirlar: Satir[], eksik: string[] = []): Deger[][] {
  const s = alanlar.filter((a) => !a.basliklar.some((b) => b.includes("<")) && !eksik.includes(a.alan));
  return [s.map((a) => a.basliklar[0] ?? ""), ...satirlar.map((r) => s.map((a) => r[a.alan] ?? ""))];
}

/** The door as it is, and every year it is asked for remembered in `kayit` (a test counts the asks). */
const sayili = <T extends (yil: number) => Promise<unknown>>(f: T, kayit?: number[]): T => (kayit ? (((yil: number) => { kayit.push(yil); return f(yil); }) as T) : f);

export interface Kurulum {
  sheets: SahteSheets;
  o: Oturum;
  /** All cells of the three command files, tab by tab. */
  goruntu(): Izgara;
}

/** The fake office with the fixed store of in its dosya, müvekkil and duruşma files. */
export async function kur(eksik: { icra?: string[] } = {}, sarmal?: (s: SahteSheets) => SahteSheets, ek: { dava?: Satir[]; gorev?: Satir[]; simdi?: string; biten?: Satir[]; takvim?: SahteTakvim; yonetici?: boolean; yedek?: OturumKaynagi["yedek"]; numaraAyir?: OturumKaynagi["numaraAyir"]; masrafDefteriAc?: OturumKaynagi["masrafDefteriAc"] | null; masrafDefteriCagri?: number[]; simdikiKisi?: OturumKaynagi["simdikiKisi"] } = {}): Promise<Kurulum> {
  const sheets = sheetsSahte();
  sahteOfisKur(sheets);
  const idler = veri as unknown as Record<string, { ad: string; sekmeler: Izgara; idler: Record<string, number> }>;
  const koy = (id: string, degis: Izgara) => {
    const d = idler[id];
    if (!d) throw new Error(id);
    sheets.dosyaKur(id, d.ad, { ...d.sekmeler, ...degis }, { sekmeIdleri: d.idler });
  };
  koy(SAHTE_DOSYA.dosya as string, {
    DAVALAR: grid(DAVA_ALAN, ek.dava ?? SABIT.dava), // katman: baslik-degil
    "İCRA": grid(ICRA_ALAN, SABIT.icra, eksik.icra), // katman: baslik-degil
    "SORUŞTURMA": grid(SORUSTURMA_ALAN, []), // katman: baslik-degil
    ARABULUCULUK: grid(ARABULUCULUK_ALAN, []), // katman: baslik-degil
  });
  koy(SAHTE_DOSYA.muvekkil as string, { "MÜVEKKİLLER": grid(MUVEKKIL_ALAN, SABIT.muvekkil) }); // katman: baslik-degil
  koy(SAHTE_DOSYA.durusma as string, { "DURUŞMALAR": grid(DURUSMA_ALAN, SABIT.durusma), "BİTEN 2026": grid(DURUSMA_ALAN, ek.biten ?? []) }); // katman: baslik-degil
  koy(SAHTE_DOSYA.uygulama as string, { "SÜRELER": grid(SURE_ALAN, []), "TEBLİGAT": grid(TEBLIGAT_ALAN, []), ...(ek.gorev ? { "GÖREVLER": grid(GOREV_ALAN, ek.gorev) } : {}) }); // katman: baslik-degil
  const kaynak = sarmal ? sarmal(sheets) : sheets;
  let n = 0;
  // the clock moves on a little at every reading, as it would in use
  let saat = 0;
  const o = oturumKur({ depo: depoSahte(), sheets: async () => kaynak, simdi: () => new Date(new Date(ek.simdi ?? "2026-11-23T07:00:00Z").getTime() + 3000 * saat++), uuid: () => `u${++n}`, takvim: async () => ek.takvim ?? null, ...(ek.numaraAyir ? { numaraAyir: ek.numaraAyir } : {}), ...(ek.masrafDefteriAc === null ? {} : { masrafDefteriAc: ek.masrafDefteriAc ?? sayili(masrafDefteriAcSahte(sheets, SAHTE_BAGLANTI_DOSYASI, () => new Date(ek.simdi ?? "2026-11-23T07:00:00Z")), ek.masrafDefteriCagri) }), ...(ek.yedek ? { yedek: ek.yedek } : {}), ...(ek.simdikiKisi ? { simdikiKisi: ek.simdikiKisi } : {}), ...(ek.yonetici !== undefined ? { anahtarKasasi: anahtarKasasiSahte({ yonetici: ek.yonetici }) } : {}) });
  await o.ac();
  await o.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await o.baglan();
  await o.kisiSec("ayse@example.test", "gizli1");
  const goruntu = (): Izgara => {
    const c: Izgara = {};
    for (const [rol, sekmeler] of [[SAHTE_DOSYA.dosya, ["DAVALAR", "İCRA", "SORUŞTURMA", "ARABULUCULUK", "SİLİNENLER"]], [SAHTE_DOSYA.muvekkil, ["MÜVEKKİLLER", "SİLİNENLER"]], [SAHTE_DOSYA.durusma, ["DURUŞMALAR", "BİTEN 2026"]], [SAHTE_DOSYA.uygulama, ["SÜRELER", "TEBLİGAT"]]] as const) { // katman: baslik-degil
      for (const s of sekmeler) c[`${rol}/${s}`] = sheets.hucreler(rol as string, s);
    }
    return c;
  };
  return { sheets, o, goruntu };
}

/** Cell by cell: where the cells of two views differ, by tab, row and heading. */
export function fark(once: Izgara, sonra: Izgara): string[] {
  const cikti: string[] = [];
  for (const [ad, onceki] of Object.entries(once)) {
    const sonraki = sonra[ad] ?? [];
    const baslik = sonraki[0] ?? onceki[0] ?? [];
    const sat = Math.max(onceki.length, sonraki.length);
    for (let r = 0; r < sat; r++) {
      const w = Math.max(onceki[r]?.length ?? 0, sonraki[r]?.length ?? 0);
      for (let c = 0; c < w; c++) {
        const a = String(onceki[r]?.[c] ?? "");
        const b = String(sonraki[r]?.[c] ?? "");
        if (a !== b) cikti.push(`${ad.split("/")[1]} r${r + 1} ${String(baslik[c] ?? c)}: "${a}" → "${b}"`);
      }
    }
  }
  return cikti.filter((x) => !x.includes("SON GÜNCELLEME")).sort(); // katman: baslik-degil
}
