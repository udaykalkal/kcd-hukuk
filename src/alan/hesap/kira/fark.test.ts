import { describe, expect, it } from "vitest";
import type { Kurus } from "../../../cekirdek/para";
import { donemFaizi } from "../ortakDiger";
import { kiraFarki, type KiraFarkiGirdi } from "./fark";

/** Publish 1.20, made-up figures: the rent difference after a rent-determination decision. */
const k = (lira: number) => (lira * 100) as Kurus;
const oranlar = [{ a: "2024-06-01", b: 24_000 }];
const g: KiraFarkiGirdi = { donemBasi: "2025-01-01", davaTarihi: "2024-11-01", artisSarti: false, eskiKira: k(12_000), yeniKira: k(20_000), kesinlesme: "2025-06-15", sonAy: "2025-08-01", temerrut: "2025-07-01", faizBitis: "2025-12-31", vadeli: true, oranlar, tablo: "Yasal faiz" };
const ok = (x: Partial<KiraFarkiGirdi> = {}) => { const s = kiraFarki({ ...g, ...x }); if (!s.ok) throw new Error(s.metin); return s; };
const faiz = (ana: number, bas: string) => { const f = donemFaizi(k(ana), bas, "2025-12-31", oranlar, "Yasal faiz"); if (!f.ok) throw new Error(f.metin); return f.faiz; };

describe("kiraFarki", () => {
  it("adds the months up and runs interest only from default, later months from their due day", () => {
    const s = ok();
    expect(s.deger.ay).toBe(8);
    expect(s.deger.fark).toBe(k(64_000));
    expect(s.deger.birikmis).toBe(k(48_000));
    expect(s.deger.faiz).toBe(faiz(48_000, "2025-07-01") + faiz(8_000, "2025-07-01") + faiz(8_000, "2025-08-01"));
    expect(s.deger.toplam).toBe(k(64_000) + (s.deger.faiz ?? 0));
    expect(s.satirlar.filter((x) => x.ne.includes("fark 8.000,00"))).toHaveLength(8);
  });

  it("without a fixed due day, later months bear interest only once in default", () => {
    // July was already due on the day of default; August fell due after it and has no day of its own
    expect(ok({ vadeli: false }).deger.faiz).toBe(faiz(48_000, "2025-07-01") + faiz(8_000, "2025-07-01"));
  });

  it("no default, no interest, and it says so", () => {
    const s = ok({ temerrut: "", vadeli: false });
    expect(s.deger.faiz).toBe(0);
    expect(s.uyarilar.join(" ")).toContain("faiz hesaplanmadı");
  });

  it("refuses default before the decision is final, and a rent that is not higher", () => {
    expect(kiraFarki({ ...g, temerrut: "2025-06-01" }).ok).toBe(false);
    expect(kiraFarki({ ...g, yeniKira: k(12_000) }).ok).toBe(false);
    expect(kiraFarki({ ...g, sonAy: "2024-12-01" }).ok).toBe(false);
  });

  it("warns when the case looks too late for this period (TBK m.345) and after five years", () => {
    expect(ok({ davaTarihi: "2024-12-15" }).uyarilar.join(" ")).toContain("TBK m.345");
    expect(ok({ davaTarihi: "2024-12-15", artisSarti: true }).uyarilar.join(" ")).not.toContain("şartı görünmüyor");
    expect(ok({ davaTarihi: "2024-12-15", bildirim: "2024-11-20" }).uyarilar.join(" ")).not.toContain("şartı görünmüyor");
    expect(ok({ faizBitis: "2030-07-01", temerrut: "", vadeli: false }).uyarilar.join(" ")).toContain("zamanaşımı");
  });
});
