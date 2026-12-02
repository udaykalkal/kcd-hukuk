import { RESMI_TABLOLAR } from "../alan/hukuk/sorgular";

/**
 * Made-up settings of the FAKE show layer for the screens of release 2.20 (UB-2): official tables in several row shapes, so the one
 * editor can be looked at (a rate by day, a yearly figure beside an undated one, a dated tariff, a period), and office approvals in all
 * three states: approved today, approved BEFORE 2.20 for a calculator that changed since (it needs a new yes), and not approved. One
 * legal row (A1) already carries a lawyer's yes. Rows are `[ANAHTAR, DEĞER]` of the Bağlantı file's AYARLAR tab. `?sahte=vitrin` only.
 */
const ilkAd = (tablo: string): string => RESMI_TABLOLAR.find((t) => t.ad === tablo)?.degerler?.[0]?.ad ?? "";
const tablo = (satirlar: { a: string; b: number }[]): string => JSON.stringify({ v: 1, satirlar, elle: null, gecmis: [{ z: "01.07.2026 09:00", kim: "AY", ne: "Eklendi (kurgu veri)" }] });

export const ONAY_AYARLARI: readonly (readonly [string, string])[] = [
  ["resmiTablo.yasal-faiz", tablo([{ a: "2025-01-01", b: 24000 }, { a: "2026-07-01", b: 37000 }])],
  ["resmiTablo.ticari-avans", tablo([{ a: "2026-07-01", b: 37000 }])],
  ["resmiTablo.kdv-oranlari", tablo([{ a: ilkAd("kdv-oranlari"), b: 20000 }])],
  ["resmiTablo.aaut-maktu", tablo([{ a: `2026-01-01 – 2026-12-31 · ${ilkAd("aaut-maktu")}`, b: 2000000 }])],
  ["resmiTablo.asgari-ucret", tablo([{ a: "2026-01-01 – 2026-12-31", b: 2807550 }])],
  [
    "ofisOnay",
    JSON.stringify({
      ihbar: { kim: "AY", zaman: "2026-12-01T09:00:00.000Z" },
      yillikizin: { kim: "AY", zaman: "2026-12-01T09:05:00.000Z" },
      vekalet: { kim: "AY", zaman: "2026-11-20T10:00:00.000Z" },
      mahsup: { kim: "AY", zaman: "2026-11-20T10:05:00.000Z" },
    }),
  ],
  ["hukukiSatirOnayi", JSON.stringify({ A1: { kim: "AY", zaman: "2026-12-01T09:30:00.000Z" } })],
];
