import { describe, expect, it } from "vitest";
import type { Plan as KayitPlan } from "../alan/kayit/tipler";
import type { SurePlan } from "../alan/sure/plan";
import { PLAN_ANAHTAR, type Plan } from "../veri/plan";

/** A süre plan and a kayıt plan must both be the one Plan (docs/MIMARI.md §3). */
function ortak(p: Plan): string {
  return `${p.komutId}:${p.adimlar.length}:${p.kirli.length}`;
}

describe("tek Plan", () => {
  it("süre ve kayıt aynı Plan alanlarını taşır", () => {
    const sure = {
      komutId: "s",
      ad: "sureBelirle",
      kim: "AY",
      at: "2026-11-22T10:00:00",
      adimlar: [],
      kirli: [],
      uyarilar: [],
    } satisfies SurePlan;
    const kayit = {
      komutId: "k",
      ad: "gorevEkle",
      kim: "AY",
      at: "2026-11-22T10:00:00",
      adimlar: [],
      kirli: [],
    } satisfies KayitPlan;
    expect(ortak(sure)).toBe("s:0:0");
    expect(ortak(kayit)).toBe("k:0:0");
    for (const anahtar of PLAN_ANAHTAR) {
      expect(anahtar in sure).toBe(true);
      expect(anahtar in kayit).toBe(true);
    }
  });
});
