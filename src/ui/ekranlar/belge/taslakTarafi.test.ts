import { describe, expect, it } from "vitest";
import type { Taslak } from "../../../alan/belge/sorgular";
import { tarafSorulur, tarafiIsle, taslakTarafi } from "./taslakTarafi";

const T = { surumler: [{ no: 2, kim: "AY", ne: "Madde değişti", zaman: "z" }, { no: 1, kim: "AY", ne: "İlk taslak · Cevap dilekçesi", zaman: "z" }] } as unknown as Taslak;

describe("the side kept with a draft", () => {
  it("is written in the first version's line, read back, and replaced rather than repeated", () => {
    const a = tarafiIsle(T, "Davalı");
    expect(a.surumler.at(-1)?.ne).toBe("İlk taslak · Cevap dilekçesi · Müvekkil: Davalı");
    expect(a.surumler[0]?.ne).toBe("Madde değişti");
    expect(taslakTarafi(a)).toBe("Davalı");
    expect(taslakTarafi(tarafiIsle(a, "Davacı"))).toBe("Davacı");
    expect(tarafiIsle(a, "Davacı").surumler.at(-1)?.ne).toBe("İlk taslak · Cevap dilekçesi · Müvekkil: Davacı");
    expect(taslakTarafi(T)).toBe("");
  });
  it("is asked only for a dava or icra whose side is unknown", () => {
    expect(tarafSorulur({ tur: "dava", sifat: "" })).toBe(true);
    expect(tarafSorulur({ tur: "icra", sifat: " " })).toBe(true);
    expect(tarafSorulur({ tur: "dava", sifat: "Davalı" })).toBe(false);
    expect(tarafSorulur({ tur: "sorusturma", sifat: "" })).toBe(false);
    expect(tarafSorulur({ tur: "arabuluculuk", sifat: "" })).toBe(false);
    expect(tarafSorulur(null)).toBe(false);
  });
});
