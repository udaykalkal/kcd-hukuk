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
  it("R-40: without money data it says the money could not be read, never 'nothing owed'", () => {
    expect(kapanisParasi(null, "D-0001")).toEqual(["mali kayıtlar okunamadı; kapatmadan önce Mali'ye bakın"]);
  });
  it("R-15 / R-40: an agreements tab that was not read, or no masraf ledger, is named", () => {
    expect(kapanisParasi({ ...veri("D-0001", [], 0), anlasmaOkundu: false }, "D-0001")).toEqual(["ücret anlaşmaları okunamadı; kapatmadan önce Mali'ye bakın"]);
    expect(kapanisParasi(veri("D-0001", ["Bekliyor"], null), "D-0001")).toEqual(["masraf hesabı okunamadı; kapatmadan önce Mali'ye bakın", "1 ödenmemiş ücret taksiti"]);
  });
});
