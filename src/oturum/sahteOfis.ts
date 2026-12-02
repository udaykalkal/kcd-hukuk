import type { Deger } from "../cekirdek/kayit";
import type { SahteSheets } from "../google/sheets.sahte";
import baglanti from "./sahteBaglanti.json";
import veri from "./sahteOfis.json";
import maliKatman from "./sahteMali.json";
import vitrinKatman from "./sahteVitrin.json";
import { buyukKatman } from "./sahteBuyuk";
import { SAHTE_SABLON_KLASOR } from "./sahteBelgeler";
import { HESAP_EK } from "./sahteHesapEk";
import { ONAY_AYARLARI } from "./sahteOnayEk";
import { VITRIN_AYARLAR, VITRIN_EK } from "./sahteVitrinEk";

interface SahteDosyaTanimi {
  ad: string;
  sekmeler: Record<string, Deger[][]>;
  idler: Record<string, number>;
}

/** The made-up office the tests and the browser journeys run on: invented people, the real binding shape (K-267). */
export const SAHTE_BAGLANTI_DOSYASI = "baglantiDosyasiId000001";

type MaliKatmani = Record<string, Record<string, Record<string, string>[]>>;

/**
 * The money layer of the made-up office: five more clients (one pair of likely duplicates, two clients that share a first word), 12 tahsilat
 * rows and 8 masraf rows shaped like the real ones: with a müvekkil number, with a name that fits one client, a name that fits two, a generic
 * word, a name that fits none, a row with no TARİH and AY "Şubat 2026", and one in dollars. Rows are keyed by heading and added under the
 * tab's own headings. Without it the Gelir and Masraf tabs are empty, which the tests that write the first row rely on.
 */
function maliKatmaniUygula(id: string, sekmeler: Record<string, Deger[][]>): Record<string, Deger[][]> {
  const katman = (maliKatman as MaliKatmani)[id];
  if (!katman) return sekmeler;
  const cikti = { ...sekmeler };
  for (const [sekme, satirlar] of Object.entries(katman)) {
    const g = sekmeler[sekme];
    const baslik = g?.[0];
    if (!g || !baslik) continue;
    cikti[sekme] = [...g, ...satirlar.map((r) => baslik.map((b) => r[String(b)] ?? ""))];
  }
  return cikti;
}

/** "@+N" is the day N days from `bugun` as GG.AA.YYYY, "@@+N" the same as YYYY-AA-GG (the way the program writes a task's date); what follows (" 10:30") stays. */
function vitrinTarihi(deger: string, bugun: Date): string {
  const m = /^(@@?)([+-]\d+)(.*)$/.exec(deger);
  if (!m) return deger;
  const g = new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() + Number(m[2]));
  const iki = (n: number) => String(n).padStart(2, "0");
  return (m[1] === "@@" ? `${g.getFullYear()}-${iki(g.getMonth() + 1)}-${iki(g.getDate())}` : `${iki(g.getDate())}.${iki(g.getMonth() + 1)}.${g.getFullYear()}`) + (m[3] ?? "");
}

/**
 * The show layer (`sahteVitrin.json`, `?sahte=vitrin` only): more files, a week of hearings, tasks, a meeting and deadlines dated from
 * today, so every screen has something to look at. A tab that has only its key heading gets the headings its rows use.
 */
function vitrinKatmaniUygula(id: string, sekmeler: Record<string, Deger[][]>, bugun: Date, katmanlar: MaliKatmani = vitrinKatman as MaliKatmani): Record<string, Deger[][]> {
  const katman = katmanlar[id];
  if (!katman) return sekmeler;
  const cikti = { ...sekmeler };
  for (const [sekme, satirlar] of Object.entries(katman)) {
    const g = sekmeler[sekme];
    if (!g?.[0]) continue;
    // a tab may start with a notice line (NOTLAR): its heading row is the first one that holds "KCD NO"
    const h = Math.max(0, g.findIndex((r) => r.includes("KCD NO"))); // katman: baslik-degil
    const baslik = [...(g[h] ?? [])];
    for (const r of satirlar) for (const b of Object.keys(r)) if (!baslik.includes(b)) baslik.push(b);
    const eski = g.slice(h + 1).map((r) => baslik.map((_, i) => r[i] ?? ""));
    cikti[sekme] = [...g.slice(0, h), baslik, ...eski, ...satirlar.map((r) => baslik.map((b) => vitrinTarihi(r[String(b)] ?? "", bugun)))];
  }
  return cikti;
}

/** Fills a fake Sheets plug with the connection file, the six office workbooks and the login workbook. */
/** `buyuk` adds the large office of sahteBuyuk.ts. `haric` leaves some files out, to test a file Google cannot find; `mali` adds the money layer (the browser build has it, the tests ask for it); `vitrin` (today) adds the show layer. */
export function sahteOfisKur(f: SahteSheets, haric: readonly string[] = [], mali = false, vitrin?: Date, buyuk = false): void {
  const baglantiSekmeleri = baglanti as unknown as Record<string, Deger[][]>;
  // the show layer also stores a made-up severance-ceiling table (the settings tab holds ANAHTAR / DEĞER rows)
  const ayarlar = baglantiSekmeleri["AYARLAR"]; // katman: baslik-degil
  f.dosyaKur(SAHTE_BAGLANTI_DOSYASI, "Bağlantı", vitrin && ayarlar ? { ...baglantiSekmeleri, AYARLAR: [...ayarlar, ...VITRIN_AYARLAR.map(([k, v]) => [k, v]), ...ONAY_AYARLARI.map(([k, v]) => [k, v])], ...(baglantiSekmeleri["KLASÖRLER"] ? { "KLASÖRLER": [...(baglantiSekmeleri["KLASÖRLER"] ?? []), ["uygulama şablonları", "KCD", SAHTE_SABLON_KLASOR, "Şablonlar", "VAR"]] } : {}) } : baglantiSekmeleri); // katman: baslik-degil
  for (const [id, d] of Object.entries(veri as Record<string, SahteDosyaTanimi>)) {
    if (haric.includes(id)) continue;
    const sekmeler = mali ? maliKatmaniUygula(id, d.sekmeler) : d.sekmeler;
    const vitrinli = vitrin ? vitrinKatmaniUygula(id, vitrinKatmaniUygula(id, vitrinKatmaniUygula(id, sekmeler, vitrin), vitrin, VITRIN_EK), vitrin, HESAP_EK) : sekmeler; // HESAP_EK: the calculator screens' rows (20-K-17)
    // `buyuk`: a large office (400 dosya, 250 müvekkil, 800 tahsilat) for timing the lists
    f.dosyaKur(id, d.ad, buyuk ? vitrinKatmaniUygula(id, vitrinli, vitrin ?? new Date(), buyukKatman()) : vitrinli, { sekmeIdleri: d.idler });
  }
}

/** Puts the money layer into an office that is already made: the müvekkil, Gelir and Masraf files are made again with it. */
export function sahteMaliEkle(f: SahteSheets): SahteSheets {
  for (const [id, d] of Object.entries(veri as Record<string, SahteDosyaTanimi>)) if (id in maliKatman) f.dosyaKur(id, d.ad, maliKatmaniUygula(id, d.sekmeler), { sekmeIdleri: d.idler });
  return f;
}

/** The fake office's files by role, so a test or a journey can leave one out. */
export const SAHTE_DOSYA: Readonly<Record<string, string>> = {
  muvekkil: "muvekkilListesiId00001",
  dosya: "dosyaListesiId0000001",
  durusma: "durusmaListesiId000001",
  uygulama: "uygulamaKayitlariId0001",
  gelir: "gelirTablosuId00000001",
  masraf: "masraf2026DefteriId0001",
};
