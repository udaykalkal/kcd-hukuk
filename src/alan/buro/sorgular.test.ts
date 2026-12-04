import { describe, expect, it } from "vitest";
import type { BugunVeri } from "../bugun/sorgular";
import { buroDisinda, buroIcinde, buroluVeri, ikiBurolu, ilkBuro } from "./sorgular";

const AYH = { secili: "AYH", ana: "KCD", kodlar: ["KCD", "AYH"] };
const KCD = { ...AYH, secili: "KCD" };

describe("which büro a record belongs to", () => {
  it("Hepsi holds everything", () => {
    for (const h of ["KCD", "AYH", "", "XYZ"]) expect(buroIcinde(h, { ...AYH, secili: "" })).toBe(true);
  });
  it("an empty cell, or a code no büro row has, is the main büro's: no record is hidden under every choice", () => {
    for (const h of ["", "  ", "XYZ", undefined]) {
      expect(buroIcinde(h, KCD)).toBe(true);
      expect(buroIcinde(h, AYH)).toBe(false);
    }
  });
  it("a record that names two shows under both and is told apart", () => {
    for (const h of ["KCD+AYH", "KCD, AYH", "ayh ; kcd"]) {
      expect(buroIcinde(h, KCD)).toBe(true);
      expect(buroIcinde(h, AYH)).toBe(true);
      expect(ikiBurolu(h)).toBe(true);
    }
    for (const h of ["KCD", "KCD + kcd", ""]) expect(ikiBurolu(h)).toBe(false);
  });
  it("the first büro of a cell, however the two are joined", () => {
    expect(ilkBuro("AYH+KCD")).toBe("AYH");
    expect(ilkBuro("AYH ; KCD")).toBe("AYH");
    expect(ilkBuro(undefined)).toBe("");
  });
});

describe("the page data of one büro", () => {
  const v = {
    dosyalar: [{ kayitNo: "D-0001" }, { kayitNo: "D-0002" }],
    durusmalar: [{ dosya: "D-0001" }, { dosya: "d-0002" }],
    sureler: [{ dosya: "D-0002" }],
    gorevler: [{ dosya: "" }, { dosya: "D-0002" }],
    muvekkiller: [{ kayitNo: "M-0001" }, { kayitNo: "M-0002" }],
    etkinlikler: [{ dosya: "D-0001" }],
  } as unknown as BugunVeri;
  const disi = { dosya: new Set(["D-0002"]), muvekkil: new Set(["M-0002"]) };

  it("keeps the lines of its dosyalar and the lines of no dosya; the rest is on the other side, every dosya still nameable there", () => {
    const { icinde, disinda } = buroluVeri(v, disi);
    expect(icinde.dosyalar.map((x) => x.kayitNo)).toEqual(["D-0001"]);
    expect(icinde.durusmalar.map((x) => x.dosya)).toEqual(["D-0001"]);
    expect(icinde.sureler).toHaveLength(0);
    expect(icinde.gorevler.map((x) => x.dosya)).toEqual([""]);
    expect(icinde.muvekkiller.map((x) => x.kayitNo)).toEqual(["M-0001"]);
    expect(disinda.durusmalar.map((x) => x.dosya)).toEqual(["d-0002"]);
    expect(disinda.gorevler.map((x) => x.dosya)).toEqual(["D-0002"]);
    expect(disinda.dosyalar.map((x) => x.kayitNo)).toEqual(["D-0002", "D-0001"]);
  });
  it("no number is nobody's", () => {
    expect(buroDisinda(disi.dosya, "")).toBe(false);
    expect(buroDisinda(disi.dosya, null)).toBe(false);
    expect(buroDisinda(disi.dosya, " d-0002 ")).toBe(true);
  });
});
