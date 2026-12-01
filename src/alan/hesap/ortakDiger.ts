import { ticariTemerrutDonemleri, yasalFaizDonemleri } from "../hukuk/ticariFaiz";
import type { Kurus } from "../../cekirdek/para";
import { tarihOku } from "../../cekirdek/tarih";
import { faizHesapla, type FaizDonemi } from "../hukuk/faiz";
import { yarimUzak, type Alan } from "./isCezaKit";

// ---------------------------------------------------------------- fractions (heirs, shares)

export interface Kes {
  p: number;
  q: number;
}
const ebob = (a: number, b: number): number => (b === 0 ? a : ebob(b, a % b));
export function kes(p: number, q: number): Kes {
  const g = ebob(Math.abs(p), q) || 1;
  return { p: p / g, q: q / g };
}
export const kesTopla = (a: Kes, b: Kes): Kes => kes(a.p * b.q + b.p * a.q, a.q * b.q);
export const kesCarp = (a: Kes, b: Kes): Kes => kes(a.p * b.p, a.q * b.q);
export const kesMetni = (a: Kes): string => (a.q === 1 ? String(a.p) : `${a.p}/${a.q}`);

// ---------------------------------------------------------------- tariffs (progressive brackets)

export interface Dilim {
  ust: number | null;
  oran: number;
  tutar: Kurus;
  vergi: Kurus;
}

/** Tax on a base through brackets: `siniri` are the upper limits of all but the last bracket, `oran` the rates (yüzde binde), one more than the limits. */
export function dilimliVergi(matrah: number, siniri: readonly number[], oran: readonly number[]): { vergi: Kurus; dilimler: Dilim[] } {
  let alt = 0;
  let toplam = 0n;
  const dilimler: Dilim[] = [];
  for (let i = 0; i < oran.length; i++) {
    const ust = i < siniri.length ? (siniri[i] as number) : Number.POSITIVE_INFINITY;
    const parca = Math.max(0, Math.min(matrah, ust) - alt);
    const ham = BigInt(parca) * BigInt(oran[i] as number);
    toplam += ham;
    if (parca > 0) dilimler.push({ ust: Number.isFinite(ust) ? ust : null, oran: oran[i] as number, tutar: parca as Kurus, vergi: (yarimUzak(ham, 100_000n) ?? 0) as Kurus });
    alt = ust;
    if (matrah <= ust) break;
  }
  return { vergi: (yarimUzak(toplam, 100_000n) ?? 0) as Kurus, dilimler };
}

// ---------------------------------------------------------------- rate tables as typed lines

/** "01.01.2024 24" per line → rows `{a: ISO, b: yüzde binde}`; null when a line cannot be read. */
export function oranSatirlari(metin: string): { a: string; b: number }[] | null {
  const sonuc: { a: string; b: number }[] = [];
  for (const satir of metin.split("\n")) {
    const s = satir.trim();
    if (!s) continue;
    const m = /^(\d{2}\.\d{2}\.\d{4})\s+(\d+)(?:,(\d{1,3}))?$/.exec(s);
    if (!m) return null;
    const t = tarihOku(m[1] as string);
    if (!t.ok) return null;
    sonuc.push({ a: t.deger, b: Number(m[2]) * 1000 + Number((m[3] ?? "").padEnd(3, "0")) });
  }
  return sonuc;
}

const FAIZ_HATASI: Record<string, string> = {
  oran_oncesi: "Başlangıç tarihi, tablodaki ilk oranın yürürlük tarihinden önce.",
  tarih_sirasi: "Bitiş tarihi başlangıç tarihinden sonra olmalıdır.",
  resmi_deger_yok: "Faiz oranı tablosu girilmedi · yönetici girer",
};

/** Simple interest by rate periods (the one the faiz page uses). */
export function donemFaizi(ana: Kurus, bas: string, bit: string, oranlar: readonly { a: string; b: number }[], tablo: string, yasal: readonly { a: string; b: number }[] = []): { ok: true; faiz: Kurus; donemler: FaizDonemi[]; gun: number } | { ok: false; metin: string; eksikTablo?: string } {
  const secim = tablo === "Ticari avans faizi" ? ticariTemerrutDonemleri(bas, bit, oranlar, yasal) : tablo === "Yasal faiz" ? yasalFaizDonemleri(bas, bit, oranlar) : { oranlar };
  if ("hata" in secim) return { ok: false, metin: secim.hata };
  const s = faizHesapla(ana, bas, bit, secim.oranlar, tablo);
  if (s.ok) return { ok: true, faiz: s.deger.faiz, donemler: s.deger.donemler, gun: s.deger.gun };
  return { ok: false, metin: FAIZ_HATASI[s.kod] ?? "Faiz hesaplanamadı; tutarı ve tarihleri kontrol edin.", ...(s.kod === "resmi_deger_yok" ? { eksikTablo: tablo } : {}) };
}

// ---------------------------------------------------------------- field shorthands

export const PARA = (ad: string, etiket: string, ek: Partial<Alan> = {}): Alan => ({ ad, etiket, tur: "para", ...ek });
/** One note under the two Yİ-ÜFE fields of the value-increase calculators: both indexes are of the month before (2.15). */
export const YIUFE_NOTU = "Her iki endeks de bir önceki ayındır: satıştan önceki ay ve edinmeden önceki ay (GVK mük. m.81; Gelir İdaresi değer artışı kazancı rehberi). Endeksler TÜİK yayımıdır.";
export const TARIH = (ad: string, etiket: string, ek: Partial<Alan> = {}): Alan => ({ ad, etiket, tur: "tarih", ...ek });
export const ORAN = (ad: string, etiket: string, ek: Partial<Alan> = {}): Alan => ({ ad, etiket, tur: "yuzde", ...ek });
export const SECIM = (ad: string, etiket: string, secenekler: readonly [string, string][], ek: Partial<Alan> = {}): Alan => ({
  ad,
  etiket,
  tur: "secim",
  varsayilan: secenekler[0]?.[0] ?? "",
  secenekler: secenekler.map(([deger, e]) => ({ deger, etiket: e })),
  ...ek,
});
export const TABLO_PARA = (ad: string, etiket: string, tablo: string, baslik: string, deger: string, ek: Partial<Alan> = {}): Alan => ({ ad, etiket, tur: "para", tablo: { ad: tablo, baslik, deger }, ...ek });
export const TABLO_ORAN = (ad: string, etiket: string, tablo: string, baslik: string, deger: string, ek: Partial<Alan> = {}): Alan => ({ ad, etiket, tur: "yuzde", tablo: { ad: tablo, baslik, deger }, ...ek });
