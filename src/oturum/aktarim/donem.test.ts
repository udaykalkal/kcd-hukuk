import { describe, expect, it } from "vitest";
import { TUR } from "../../sema/tur";
import { bul, kos, tablo } from "./sahteOfis.test";

/** Tahsilat rows from the year grids have no TARİH, only AY and AY TABLOSU HÜCRESİ: the month is the time information. */

const MUV = tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [{ "KCD NO": "M-0001", "AD / UNVAN": "Kurgu Ltd. Şti." }]);
const TAHSILAT = tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [
  { "KCD NO": "T-0002", AY: "Şubat 2026", "MÜVEKKİL": "Haksan", "NET (TL)": "17.600,00", "BRÜT (TL)": "17.600,00", "e-SMM": "Kesilmedi", "AY TABLOSU HÜCRESİ": "2026!E4:F4" },
  { "KCD NO": "T-0028", AY: "Haziran 2026", "MÜVEKKİL": "APS", "NET (TL)": "11.700,00", "BRÜT (TL)": "11.700,00", "e-SMM": "Kesilmedi", "AY TABLOSU HÜCRESİ": "2026!Q6:R6" },
  { "KCD NO": "T-0003", AY: "Zzz 2026", "MÜVEKKİL": "Haksan", "NET (TL)": "1,00" },
  { "KCD NO": "T-0004", TARİH: "05.03.2026", AY: "Şubat 2026", "MÜVEKKİL": "Haksan", "NET (TL)": "2,00" },
  { "KCD NO": "T-0005", TARİH: "05.03.2025", "MÜVEKKİL NO": "M-0001", "NET (TL)": "4,00" },
]);
const s = kos([MUV, TAHSILAT]);
const t = (id: string) => bul(s, "tahsilatlar", id) as Record<string, unknown> & { kaynak?: { satir: number } };

describe("donem: every tahsilat has the month it belongs to", () => {
  it("a row with only AY gets donem from it and keeps the cell as typed", () => {
    expect(t("T-0002")).toMatchObject({ donem: "2026-02", ayTablosuHucresi: "2026!E4:F4" });
    expect(t("T-0002").tarih).toBeUndefined();
    expect(t("T-0028")).toMatchObject({ donem: "2026-06", ayTablosuHucresi: "2026!Q6:R6" });
  });
  it("a date gives donem too", () => {
    expect(t("T-0005").donem).toBe("2025-03");
  });
  it("an AY that cannot be read is kept as typed and counted", () => {
    expect(t("T-0003")).toMatchObject({ ayMetni: "Zzz 2026" });
    expect(t("T-0003").donem).toBeUndefined();
  });
  it("when TARİH and AY disagree both are kept, donem is from TARİH, and the row is listed", () => {
    expect(t("T-0004")).toMatchObject({ donem: "2026-03", ayDonemi: "2026-02" });
    expect(s.rapor.tarihAyUyusmuyor).toEqual([{ id: "T-0004", tarih: "2026-03-05", ay: "Şubat 2026" }]);
  });
});

describe("sums by year use donem: a row with AY and no date is not 'tarihsiz'", () => {
  it("the index has the 2026 money, no tarihsiz bucket, and the checks agree", () => {
    const o = s.koleksiyonlar.muvekkilOzetleri?.find((x) => x.id === "eslesmemis") as { tahsilat?: { yilaGore?: Record<string, Record<string, number>> } } | undefined;
    const yil = o?.tahsilat?.yilaGore ?? {};
    // only the row whose AY cannot be read (T-0003, 1,00 TL) has no time
    expect(yil.tarihsiz?.TRY).toBe(100);
    expect(yil["2026"]?.TRY).toBe(1760000 + 1170000 + 200);
    expect(s.rapor.denetimler.filter((x) => !x.gecti && x.tur === "engel")).toEqual([]);
  });
  it("the report counts the rows that have only AY, with their total", () => {
    expect(s.rapor.sadeceAy).toEqual({ satir: 2, toplam: { TRY: 1760000 + 1170000 } });
  });
});

describe("the remark carries the month and the other cells that say whose and when", () => {
  it("T-0028: müvekkil, ay, amount, e-SMM, month cell, source", () => {
    expect(t("T-0028").eslesmeNotu).toBe(`Müvekkil: APS · Ay: Haziran 2026 · Tutar: 11.700,00 TL · e-SMM: Kesilmedi · Ay tablosu: 2026!Q6:R6 · Kaynak: KCD Tahsilatlar satır ${t("T-0028").kaynak?.satir}`);
  });
});
