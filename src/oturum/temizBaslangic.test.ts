import { describe, expect, it } from "vitest";
import type { EslesmemisSonucu } from "../alan/eslesmemis";
import type { Magaza } from "./baglan";
import { eslesmemisSatiriYeniMi, eslesmemisSayilari, temizBaslangic } from "./temizBaslangic";

const magaza = (ayarlar: Record<string, unknown> | null) => (ayarlar === null ? null : ({ baglanti: { ayarlar } } as unknown as Magaza));

describe("temizBaslangic", () => {
  it("reads the stored office date, else the default", () => {
    expect(temizBaslangic(magaza({ temizBaslangic: "2026-03-01" }))).toBe("2026-03-01");
    expect(temizBaslangic(magaza({}))).toBe("2026-11-26");
    expect(temizBaslangic(magaza({ temizBaslangic: "yarın" }))).toBe("2026-11-26");
    expect(temizBaslangic(null)).toBe("2026-11-26");
  });
});

describe("Eşleşmemiş rows by the start date", () => {
  it("a row is new by its date, else by its month (the month of the start day itself is not enough)", () => {
    expect(eslesmemisSatiriYeniMi({ tarih: "2026-11-26" }, "2026-11-26")).toBe(true);
    expect(eslesmemisSatiriYeniMi({ tarih: "2026-11-25" }, "2026-11-26")).toBe(false);
    expect(eslesmemisSatiriYeniMi({ donem: "2026-12" }, "2026-11-26")).toBe(true);
    expect(eslesmemisSatiriYeniMi({ donem: "2026-11" }, "2026-11-26")).toBe(false);
    expect(eslesmemisSatiriYeniMi({}, "2026-11-26")).toBe(false);
  });
  it("counts the new ones of a kind next to the total", () => {
    const l = { turler: { tahsilat: { satir: 3, toplam: {}, gruplar: [{ satirlar: [{ tarih: "2026-11-30", tutar: { TRY: 1 } }, { tarih: "2025-01-01", tutar: { TRY: 1 } }] }, { satirlar: [{ tarih: "2026-11-26", tutar: { TRY: 1 } }] }] } } } as unknown as EslesmemisSonucu;
    expect(eslesmemisSayilari(l, "tahsilat", "2026-11-26")).toEqual({ toplam: 3, yeni: 2 });
    expect(eslesmemisSayilari(l, "masraf", "2026-11-26")).toEqual({ toplam: 0, yeni: 0 });
    expect(eslesmemisSayilari(null, "masraf", "2026-11-26")).toEqual({ toplam: 0, yeni: 0 });
  });
});
