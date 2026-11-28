import { describe, expect, it } from "vitest";
import { kapanisParasi } from "./kapanisParasi";

const veri = (dosya: string, durum: string[], bakiye: number | null) => ({
  anlasmalar: [{ dosya, taksitler: durum.map((d) => ({ durum: d })) }],
  masraf: bakiye === null ? null : { bakiye },
});

describe("kapanisParasi", () => {
  it("names the unpaid fee instalments of this file and the client's uncovered expenses", () => {
    expect(kapanisParasi(veri("D-0001", ["Ödendi", "Gecikti", "Bekliyor"], -125_050), "D-0001")).toEqual(["2 ödenmemiş ücret taksiti", "müvekkilin masraf hesabında 1.250,50 TL açık"]);
  });
  it("counts an agreement that names no file, not one of another file", () => {
    expect(kapanisParasi(veri("", ["Bekliyor"], 0), "D-0001")).toEqual(["1 ödenmemiş ücret taksiti"]);
    expect(kapanisParasi(veri("D-0002", ["Bekliyor"], 500), "D-0001")).toEqual([]);
  });
  it("says nothing without money data", () => {
    expect(kapanisParasi(null, "D-0001")).toEqual([]);
  });
});
