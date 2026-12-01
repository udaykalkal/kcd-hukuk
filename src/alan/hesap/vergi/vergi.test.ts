import { describe, expect, it } from "vitest";
import { idariDavaTanim } from "./vergi";

describe("idari dava süresi: today comes from the page, not from a fixed date", () => {
  // vergi mahkemesi, 30 days: service 01.10.2026 → last day 02.11.2026 (the 31st is a Saturday)
  const g = { tur: "vergi", tebligat: "2026-10-01", uets: "hayir" };

  it("service 2026-10-01 and today 2026-11-30: the past-due warning is shown", () => {
    const h = idariDavaTanim.hesapla(g, undefined, "2026-11-30");
    expect(h.ok).toBe(true);
    expect(h.ok ? h.uyarilar.join(" ") : "").toMatch(/GEÇMİŞ/);
  });

  it("the same service with today inside the period gives no past-due warning", () => {
    const h = idariDavaTanim.hesapla(g, undefined, "2026-10-20");
    expect(h.ok).toBe(true);
    expect(h.ok ? h.uyarilar.join(" ") : "").not.toMatch(/GEÇMİŞ/);
  });

  it("without a day it invents no past-due warning", () => {
    const h = idariDavaTanim.hesapla(g);
    expect(h.ok ? h.uyarilar.join(" ") : "").not.toMatch(/GEÇMİŞ/);
  });
});
