import { describe, expect, it } from "vitest";
import { adresOku, adresYaz, bosDurum } from "./takvimAdres";

const B = "2026-11-25";

describe("takvim address", () => {
  it("the plain screen is #takvim and reads back as this week, Benim, every kind", () => {
    expect(adresYaz(bosDurum(B), B)).toBe("#takvim");
    expect(adresOku("#takvim", B)).toEqual(bosDurum(B));
  });
  it("a state with everything round-trips", () => {
    const d = { g: "ay" as const, t: "2026-12-03", k: "herkes" as const, turler: ["durusma" as const, "sure" as const], burolar: ["Konya"], sorumlular: ["AY", "SK"] };
    const h = adresYaz(d, B);
    expect(h).toBe("#takvim?g=ay&t=2026-12-03&k=herkes&tur=durusma&tur=sure&buro=Konya&sorumlu=AY&sorumlu=SK");
    expect(adresOku(h, B)).toEqual(d);
  });
  it("today's date is not written, and a missing date means today", () => {
    expect(adresYaz({ ...bosDurum(B), g: "liste" }, B)).toBe("#takvim?g=liste");
    expect(adresOku("#takvim?g=liste", B).t).toBe(B);
  });
  it("nonsense falls back to the plain values", () => {
    expect(adresOku("#takvim?g=yil&t=2026-02-30&k=x&tur=foo", B)).toEqual(bosDurum(B));
  });
});
