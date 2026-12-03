import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { digerHesap } from "../alan/hesap/digerIndeks";
import { hesapModulu } from "../alan/hesap/dizin";
import { isCezaHesabi } from "../alan/hesap/isCezaIndeks";
import { sahteGirdi } from "../alan/hesap/sahteHesapGirdi";
import { tabloSayisiMetni } from "../alan/hesap/tabloOkumaci";
import { SAHTE_YENI_YIL, sahteTabloDeposu, sahteTabloSatirlari, sahteYeniTarifeSatirlari } from "../alan/hesap/sahteTablolar";
import type { HesapTanimi } from "../alan/hesap/sorguKatalog";
import { hesapYurut } from "../alan/hesap/hesapYurut";
import { tabloOkumaci } from "../alan/hesap/tabloOkumaci";
import { RESMI_TABLOLAR } from "../alan/hukuk/tablolar";
import { hesapNotu, hesapNotunuCoz } from "../alan/hesap/kayitNotu";
import { hesapDonemiEskidiMi, hesapDonemiOku, hesapOkumasiYokMu } from "../alan/hukuk/hesapDonemi";
import { TARIFE_TABLOLARI } from "../alan/hukuk/tarifeSatiri";
import { tabloDegeri } from "../alan/hukuk/tablolar";
import { geciciSatiri, hesapSonucu } from "../alan/hesap/sonuc";
import { liraMetni } from "../cekirdek/para";
import { eskiGenel, eskiGorunum, eskiModul, eskiSayfa } from "./sahteHesapEskiYol";

/**
 * 20-K-03, the safety net: for each of the 74 calculators one fixed input and today's FULL printed result, read with the
 * made-up tables the old way (what the screens did before every read went through `tabloDegeri`). The files are in
 * `src/alan/hesap/altin/<id>.json`. `HESAP_ALTIN_YAZ=1 npx vitest run src/servis/hesapAltin.test.ts` writes them; a normal run
 * compares. A golden file is changed only by a task that says a printed figure changes.
 */
export const BUGUN = "2026-11-23";
export const ALTIN_KLASOR = fileURLToPath(new URL("../alan/hesap/altin/", import.meta.url));
const yol = (id: string): string => `${ALTIN_KLASOR}${id}.json`;

/** Today's way: the screens' own table reading (copied in `sahteHesapEskiYol.ts`). */
export function eskiYolSonucu(h: HesapTanimi): unknown {
  const depo = sahteTabloDeposu();
  const g = eskiGorunum(depo);
  const girdi = sahteGirdi(h);
  if (h.ekran === "MOD") {
    const m = hesapModulu(h.id);
    if (!m) throw new Error("no module");
    return { girdi, sonuc: eskiModul(m, girdi, g, BUGUN) };
  }
  if (h.ekran === "GEN") {
    const t = isCezaHesabi(h.id) ?? digerHesap(h.id);
    if (!t) throw new Error("no calculator");
    const { ham, sonuc } = eskiGenel(t, girdi.alanlar, g, BUGUN);
    return { girdi: girdi.alanlar, ham, sonuc };
  }
  return { girdi: girdi.alanlar, sonuc: eskiSayfa(h.id as "asgari" | "bilirkisi", girdi.alanlar, g, BUGUN) };
}

/** The new way: every table read goes through the one reader (`tabloOkumaci` → `tabloDegeri`) with the calculation's day. */
export function yeniYolSonucu(h: HesapTanimi): unknown {
  const girdi = sahteGirdi(h);
  const y = hesapYurut(h.id, girdi, tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
  if (!y) throw new Error("no calculator");
  if (y.tur === "MOD") return { girdi, sonuc: y.sonuc };
  if (y.tur === "GEN") return { girdi: girdi.alanlar, ham: y.ham, sonuc: y.sonuc };
  return { girdi: girdi.alanlar, sonuc: y.sonuc };
}

export function altinOku(id: string): unknown {
  return JSON.parse(readFileSync(yol(id), "utf8")) as unknown;
}

export const json = (x: unknown): unknown => JSON.parse(JSON.stringify(x)) as unknown;
export const altinYolu = yol;

/** What the golden file printed, as lines and rules, whichever engine made it (the shape of the three engines' own answers). */
function altindanSatirlar(g: { sonuc: Record<string, unknown> }): { buyuk: string; alt?: string; ikinci?: string; kalemler: string[]; satirlar: { ne: string; kural?: string }[]; dayanak: string[]; uyarilar: string[] } {
  const s = g.sonuc as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (s.cikti) return { buyuk: s.cikti.buyuk, alt: s.cikti.alt, ikinci: s.cikti.ikinci, kalemler: [], satirlar: s.cikti.satirlar.map((x: { metin: string; kural: string }) => ({ ne: x.metin, kural: x.kural })), dayanak: s.cikti.dayanak, uyarilar: s.cikti.uyarilar };
  if (s.sonuc) return { buyuk: s.sonuc.buyuk, alt: s.sonuc.alt, kalemler: (s.sonuc.kalemler ?? []).map((k: { ad: string; deger: string }) => `${k.ad}|${k.deger}`), satirlar: s.satirlar.map((x: { ne: string; kural?: string }) => ({ ne: x.ne, ...(x.kural ? { kural: x.kural } : {}) })), dayanak: s.dayanak, uyarilar: s.uyarilar };
  return { buyuk: s.buyuk, alt: s.alt, ikinci: s.ikinci, kalemler: [], satirlar: (s.adimlar as string[]).map((x) => ({ ne: x })), dayanak: [], uyarilar: [] };
}

/**
 * 20-K-06: the problems of one calculator's `hesapSonucu` against its golden file (empty list: none). Amounts equal today's
 * printed figures, every step with an amount carries it, every step with a rule names it, `okumalar` names only tables the
 * calculator declares and is not empty when it declares some.
 */
export function sonucSorunlari(h: HesapTanimi): string[] {
  const sorun: string[] = [];
  const g = altinOku(h.id) as { sonuc: Record<string, unknown> };
  const a = altindanSatirlar(g);
  const r = hesapSonucu(h.id, sahteGirdi(h), tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
  if (!r.ok) return [`refused: ${r.metin}`];
  if (r.buyuk !== a.buyuk) sorun.push(`buyuk ${r.buyuk} != ${a.buyuk}`);
  if ((r.alt ?? undefined) !== (a.alt ?? undefined)) sorun.push("alt differs");
  if ((r.ikinci?.buyuk ?? undefined) !== (a.ikinci ?? undefined)) sorun.push("ikinci differs");
  if (JSON.stringify(r.kalemler.map((k) => `${k.ad}|${k.deger}`)) !== JSON.stringify(a.kalemler)) sorun.push("kalemler differ");
  if (JSON.stringify(r.dayanak) !== JSON.stringify(a.dayanak)) sorun.push("dayanak differs");
  if (JSON.stringify(r.uyarilar) !== JSON.stringify(a.uyarilar)) sorun.push("uyarilar differ");
  if (r.adimlar.length !== a.satirlar.length) sorun.push(`steps ${r.adimlar.length} != ${a.satirlar.length}`);
  r.adimlar.forEach((x, i) => {
    const e = a.satirlar[i];
    if (!e) return;
    if (x.no !== i + 1) sorun.push(`step ${i + 1}: no ${x.no}`);
    if (x.ne !== e.ne) sorun.push(`step ${i + 1}: text differs`);
    if (e.kural !== undefined && x.dayanak !== e.kural) sorun.push(`step ${i + 1}: rule not named`);
    const yazili = x.ne.match(/-?\d{1,3}(?:\.\d{3})*,\d{2} TL/g) ?? [];
    if (JSON.stringify(x.tutarlar.map((k) => `${k < 0 ? "-" : ""}${liraMetni(Math.abs(k) as typeof k)} TL`)) !== JSON.stringify(yazili)) sorun.push(`step ${i + 1}: amounts differ from the printed ones`);
    if (yazili.length > 0 && (x.tutar === undefined || !x.tutarlar.includes(x.tutar))) sorun.push(`step ${i + 1}: has an amount, carries none`);
    if (yazili.length === 0 && x.tutar !== undefined) sorun.push(`step ${i + 1}: carries an amount the line does not print`);
  });
  const okunan = new Set(r.okumalar.map((o) => o.tablo));
  for (const t of okunan) if (!h.tablolar.includes(t)) sorun.push(`read ${t}, which the catalogue does not list`);
  if (h.tablolar.length > 0 && okunan.size === 0) sorun.push("declares tables but read none");
  return sorun;
}

/** The second golden set: the same 74 fixtures with the next year's tariff rows entered, calculated on a day of that year. */
export const BUGUN_YENI = `${SAHTE_YENI_YIL}-03-10`;
export const ALTIN_YENI_KLASOR = fileURLToPath(new URL("../alan/hesap/altin2027/", import.meta.url));
export const altinYeniYolu = (id: string): string => `${ALTIN_YENI_KLASOR}${id}.json`;
export function yeniTarifeSonucu(h: HesapTanimi, gun: string): unknown {
  const girdi = sahteGirdi(h);
  const y = hesapYurut(h.id, girdi, tabloOkumaci(sahteTabloDeposu(sahteYeniTarifeSatirlari()), gun), gun);
  if (!y) throw new Error("no calculator");
  if (y.tur === "MOD") return { girdi, sonuc: y.sonuc };
  if (y.tur === "GEN") return { girdi: girdi.alanlar, ham: y.ham, sonuc: y.sonuc };
  return { girdi: girdi.alanlar, sonuc: y.sonuc };
}
export function altinYeniOku(id: string): unknown {
  return JSON.parse(readFileSync(altinYeniYolu(id), "utf8")) as unknown;
}

/** 20-K-04, one table: null when a 2027 row leaves a 2026 day unchanged and a 2027 day uses it; else the reason. */
export function yeniYilSorunu(tablo: string): string | null {
  const satirlar = sahteYeniTarifeSatirlari()[tablo] ?? [];
  const adi = satirlar.map((x) => /^(?:\d{4} · |\d{4}-\d{2}-\d{2} – \d{4}-\d{2}-\d{2} · )(.+)$/.exec(x.a)?.[1]).find((x) => x !== undefined);
  if (!adi) return "no 2027 row";
  const once = tabloDegeri(sahteTabloDeposu(), tablo, "2026-06-15", adi);
  const yeni = sahteTabloDeposu(sahteYeniTarifeSatirlari());
  const a = tabloDegeri(yeni, tablo, "2026-06-15", adi);
  const b = tabloDegeri(yeni, tablo, BUGUN_YENI, adi);
  if (!once) return "2026 read says nothing";
  if (a?.deger !== once.deger) return "2026 moved";
  if (!b || b.deger === once.deger || !b.donem.bas.startsWith(SAHTE_YENI_YIL)) return "2027 does not use its row";
  return null;
}
export const tarifeTablolari = TARIFE_TABLOLARI;

/**
 * 20-K-05: the problems of one calculator's saved note (empty: none). The note reads back to the same calculator and fields;
 * its type column carries what it read, or says it read nothing; and when a row of a table it read is replaced, the stale
 * answer names that table.
 */
export function kayitSorunlari(h: HesapTanimi): string[] {
  const sorun: string[] = [];
  const girdi = sahteGirdi(h);
  const r = hesapSonucu(h.id, girdi, tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
  if (!r.ok) return [`refused: ${r.metin}`];
  const n = hesapNotu(h, girdi.alanlar, r, { listeler: girdi.listeler });
  const geri = hesapNotunuCoz(n.metin);
  if (geri?.id !== h.id) sorun.push("the note does not read back to its calculator");
  for (const a of h.alanlar) {
    const v = (girdi.alanlar[a.ad] ?? "").trim();
    // a list (module form: its rows; general form: its lines of text) must come back as it was typed
    if (a.tur === "liste" && girdi.listeler[a.ad] && JSON.stringify(geri?.listeler?.[a.ad]) !== JSON.stringify(girdi.listeler[a.ad])) sorun.push(`list ${a.ad} lost in the note`);
    if (v && geri && geri.girdi[a.ad] !== v) sorun.push(`${a.tur === "liste" ? "list" : "field"} ${a.ad} lost in the note`);
  }
  const okunan = hesapDonemiOku({ tur: n.tur });
  if (r.okumalar.length === 0) {
    if (!hesapOkumasiYokMu({ tur: n.tur })) sorun.push("reads no table but does not say so");
    return sorun;
  }
  if (JSON.stringify(okunan) !== JSON.stringify(r.okumalar)) sorun.push("the readings are not what the note carries");
  if (hesapDonemiEskidiMi(sahteTabloDeposu(), { tur: n.tur }) !== null) sorun.push("stale before anything changed");
  for (const tablo of new Set(r.okumalar.map((x) => x.tablo))) {
    const eski = sahteTabloSatirlari()[tablo] ?? [];
    const yeni = sahteTabloDeposu({ [tablo]: eski.map((x) => ({ ...x, b: x.b + 1 })) });
    const s = hesapDonemiEskidiMi(yeni, { tur: n.tur });
    if (s?.tablo !== tablo) sorun.push(`a replaced row of ${tablo} is not noticed`);
  }
  return sorun;
}

/** The fixed inputs of the two page calculators when their table-fed fields are visible (özel mode; the asgari fields typed). */
const HES_GECICI_GIRDI: Record<string, Record<string, string>> = {
  bilirkisi: { mod: "ozel", saat: "6" },
  asgari: { brut: "100.000,00", tarih: "2026-03-20" },
};

/**
 * 20-K-09: the problems of one calculator's temporary figures (empty: none). Every table-fed field (the fields the table feeds,
 * and the table values a module's engine reads in this fixture) is overridden with its own current value: the result must
 * still be the same figure and must carry "Resmî tablo yerine bu hesaba özel değer kullanıldı: <ad>"; an unreadable figure
 * is refused by name. A calculator whose tables are rate series takes one flat rate (`<tablo>|oran`).
 */
export function geciciSorunlari(h: HesapTanimi): string[] {
  const sorun: string[] = [];
  const bugun = BUGUN;
  const taze = () => tabloOkumaci(sahteTabloDeposu(), bugun);
  const girdi = h.ekran === "HES" ? { alanlar: { ...(HES_GECICI_GIRDI[h.id] ?? {}) } } : sahteGirdi(h);
  const taban = hesapSonucu(h.id, girdi, taze(), bugun);
  if (!taban.ok) return [`refused: ${taban.metin}`];
  if (taban.geciciDegerler.length > 0) return ["a plain calculation already reports a temporary figure"];
  const dene = (ad: string, g: Parameters<typeof hesapSonucu>[1], ayniFigur: boolean): void => {
    const r = hesapSonucu(h.id, g, taze(), bugun);
    if (!r.ok) return void sorun.push(`${ad}: refused (${r.metin})`);
    if (!r.geciciDegerler.includes(ad) || !r.uyarilar.includes(geciciSatiri(ad))) sorun.push(`${ad}: the note is missing`);
    if (ayniFigur && r.buyuk !== taban.buyuk) sorun.push(`${ad}: the same figure typed in changed the result`);
  };
  let sayi = 0;
  if (h.ekran === "MOD") {
    for (const o of taban.okumalar) {
      const t = RESMI_TABLOLAR.find((x) => x.ad === o.tablo);
      if (!t) continue;
      if (t.tur === "oran") {
        sayi++;
        dene(`${t.baslik} · oran`, { ...girdi, gecici: { [`${o.tablo}|oran`]: "24" } }, false);
      } else if (o.alan && typeof o.deger === "number") {
        sayi++;
        dene(`${t.baslik} · ${o.alan}`, { ...girdi, gecici: { [`${o.tablo}|${o.alan}`]: tabloSayisiMetni(o.tablo, o.alan, o.deger) } }, true);
      }
    }
  } else {
    const y = hesapYurut(h.id, girdi, taze(), bugun);
    const ham = y?.tur === "GEN" ? y.ham : {};
    for (const a of h.alanlar) {
      if (!a.tablo) continue;
      const v = (h.ekran === "GEN" ? ham[a.ad] : { asgari: "28.075,50", tavan: "64.948,77", taban: "2.200,00", saatUcreti: "450,00" }[a.ad]) ?? "";
      if (v.trim() === "" || (a.gorunur && !a.gorunur({ ...girdi.alanlar, ...ham }))) continue;
      sayi++;
      dene(a.etiket, { alanlar: { ...girdi.alanlar, [a.ad]: v } }, h.ekran === "GEN");
    }
  }
  const okunan = taban.okumalar.length;
  // "reads no table" is data: nothing to override; a calculator that read tables must have offered at least one figure
  if (okunan > 0 && sayi === 0) sorun.push("reads a table but offers no temporary figure");
  const bozuk = hesapSonucu(h.id, { ...girdi, gecici: Object.fromEntries(taban.okumalar.filter((o) => o.alan && h.ekran === "MOD").map((o) => [`${o.tablo}|${o.alan}`, "abc"])) }, taze(), bugun);
  if (h.ekran === "MOD" && taban.okumalar.some((o) => o.alan) && bozuk.ok) sorun.push("an unreadable temporary figure was accepted");
  return sorun;
}
