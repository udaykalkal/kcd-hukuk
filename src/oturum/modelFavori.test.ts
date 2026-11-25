import { describe, expect, it } from "vitest";
import { favoriAdlandir, favoriDegistir, favoriGecerli, favoriMi, favorileriOku, favorileriYaz } from "./modelFavori";

const bellek = (): Storage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) } as Storage;
};

describe("model favourites", () => {
  it("star toggles on and off, per key", () => {
    let l = favoriDegistir([], "kendi:1", "m");
    expect(favoriMi(l, "kendi:1", "m")).toBe(true);
    expect(favoriMi(l, "ofis:2", "m")).toBe(false);
    l = favoriDegistir(l, "kendi:1", "m");
    expect(l).toEqual([]);
  });
  it("a short name is trimmed, cut and may be taken back; non-favourites are untouched", () => {
    let l = favoriDegistir([], "kendi:1", "m");
    l = favoriAdlandir(l, "kendi:1", "m", "  Hızlı ");
    expect(l[0]?.ad).toBe("Hızlı");
    expect(favoriAdlandir(l, "kendi:1", "baska", "x")).toEqual(l);
    expect(favoriAdlandir(l, "kendi:1", "m", " ")[0]).toEqual({ anahtar: "kendi:1", model: "m" });
    expect(favoriAdlandir(l, "kendi:1", "m", "x".repeat(40))[0]?.ad?.length).toBe(24);
  });
  it("those of a removed key drop out", () => {
    const l = [{ anahtar: "kendi:1", model: "a" }, { anahtar: "kendi:9", model: "b" }];
    expect(favoriGecerli(l, ["kendi:1"])).toEqual([l[0]]);
  });
  it("is kept per person: another person on the same device sees their own", () => {
    const d = bellek();
    expect(favorileriYaz(d, "ayse@example.test", [{ anahtar: "kendi:1", model: "m", ad: "Hızlı" }])).toBe(true);
    expect(favorileriOku(d, "AYSE@example.test")).toEqual([{ anahtar: "kendi:1", model: "m", ad: "Hızlı" }]);
    expect(favorileriOku(d, "ali@example.test")).toEqual([]);
  });
  it("broken or refused storage gives an empty list and false", () => {
    expect(favorileriOku({ getItem: () => "{bozuk" }, "a")).toEqual([]);
    expect(favorileriOku({ getItem: () => JSON.stringify([1, { anahtar: "k", model: "" }]) }, "a")).toEqual([]);
    expect(favorileriYaz({ setItem: () => { throw new Error("dolu"); } }, "a", [])).toBe(false);
  });
});
