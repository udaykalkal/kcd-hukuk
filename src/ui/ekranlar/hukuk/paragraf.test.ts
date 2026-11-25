import { describe, expect, it } from "vitest";
import { paragraf } from "./paragraf";

describe("paragraf", () => {
  it("title, result, every step on its own line, then the tables", () => {
    const p = paragraf("Faiz", { ok: true, metin: "", buyuk: "10 TL", alt: "30 gün", ikinci: "110 TL", ikinciAlt: "basit faiz", adimlar: ["1. adım", "2. adım"] }, ["Yasal faiz 2026 · yürürlük 01.01.2026"]);
    expect(p.split("\n")).toEqual(["Faiz hesabı", "Sonuç: 10 TL (30 gün)", "Anapara ile toplam: 110 TL (basit faiz)", "1. adım", "2. adım", "Dayanak: Yasal faiz 2026 · yürürlük 01.01.2026"]);
  });
  it("leaves out what is not there", () => {
    expect(paragraf("İnfaz", { ok: true, metin: "", buyuk: "6 ay", adimlar: [] }, [])).toBe("İnfaz hesabı\nSonuç: 6 ay");
  });
});
