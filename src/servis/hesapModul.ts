import { kurusOku } from "../cekirdek/para";
import type { TabloOkuma } from "../alan/hesap/ortak";
import type { TabloGorunumu } from "./resmiGirdi";
import { tabloOkumaci, type HesapOkumaci } from "../alan/hesap/tabloOkumaci";
import type { Magaza } from "../oturum/baglan";
import { depoKur } from "../oturum/komutlar";

export { HESAP_MODULLERI, hesapModulu } from "../alan/hesap/dizin";
export type { AlanTanimi, Girdi, HesapModulu, ListeTanimi } from "../alan/hesap/modul";
export type { CiktiSatiri, HesapCikti, HesapDonus } from "../alan/hesap/ortak";

/** "36,5" → 36 500 (yüzde binde). */
function yuzdeOku(m: string): number | undefined {
  const g = /^(\d+)(?:,(\d{1,3}))?$/.exec(m.trim());
  return g ? Number(g[1]) * 1000 + Number((g[2] ?? "").padEnd(3, "0")) : undefined;
}

/** The day a table was marked current, as an ISO day (the screen keeps it as GG.AA.YYYY or ISO). */
function guncelGun(t: TabloGorunumu | undefined): string | null {
  const z = t?.elle?.z ?? "";
  const tr = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(z);
  if (tr) return `${tr[3]}-${tr[2]}-${tr[1]}`;
  return /^\d{4}-\d{2}-\d{2}/.test(z) ? z.slice(0, 10) : null;
}

/**
 * What the calculators read of the office's Resmî tablolar, from the screen's view of them. A table that is not read
 * (not connected) has no value, so each calculator says it is not entered.
 */
export function tabloOkuma(gorunum: readonly TabloGorunumu[] | null): TabloOkuma {
  const bul = (ad: string): TabloGorunumu | undefined => gorunum?.find((t) => t.tanim.ad === ad);
  return {
    deger(tablo, ad) {
      const t = bul(tablo);
      const s = t?.satirlar.find((x) => x.a === ad);
      const tur = t?.tanim.degerler?.find((d) => d.ad === ad)?.tur;
      if (!s || !tur) return undefined;
      if (tur === "yuzde") return yuzdeOku(s.b);
      const k = kurusOku(s.b);
      return k.ok ? k.deger : undefined;
    },
    oranlar(tablo) {
      const t = bul(tablo);
      if (!t || t.tanim.tur !== "oran") return [];
      return t.satirlar.flatMap((s) => {
        const b = yuzdeOku(s.b);
        return b === undefined ? [] : [{ a: s.a, b }];
      });
    },
    tarih: (tablo) => guncelGun(bul(tablo)),
  };
}

/**
 * The one reader of the office tables for a calculation on `gun` (20-K-03): `hesapSonucu` and every screen of release 2.20
 * ask it. Null when the office is not read (no connection yet). `tabloOkuma(gorunum)` above is the old reader of the three
 * screens; it can go when they move.
 */
export function hesapOkumaciKur(m: Magaza | null, gun: string): HesapOkumaci | null {
  if (!m) return null;
  const d = depoKur(m);
  return d.ok ? tabloOkumaci(d.deger, gun) : null;
}
