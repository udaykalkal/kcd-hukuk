import { describe, expect, it } from "vitest";
import { davaSatirlari, durusmaDosya, durusmaGun, durusmaSatirlari, durusmaSonra, listeDurumu, muvekkilSatirlari } from "./sorgular";

const SATIR = [
  { tarih: "22.11.2026", saat: "14:00", dosya: "D-0002", mahkeme: "İkinci" },
  { tarih: "22.11.2026", saat: "09:30", dosya: "D-0001", mahkeme: "Birinci" },
  { tarih: "23.11.2026", saat: "11:00", dosya: "D-0001", mahkeme: "Üçüncü" },
];

describe("yinelenen başlık", () => {
  it("keeps the tab read-only and does not report an empty unread list", () => {
    const baslik = ["KCD NO", "DURUM", "KCD NO"];
    const okunmamis = listeDurumu("dava", undefined);
    expect(okunmamis).toEqual({ durum: "okunmadi" });
    for (const grid of [ [baslik], [baslik, ["D-0001", "Derdest", "D-0001"]] ]) {
      const tekrar = listeDurumu("dava", grid);
      expect(tekrar).toEqual({ durum: "salt_okunur", neden: "yinelenen", baslik: "KCD NO" });
      expect(tekrar).not.toEqual([]);
    }
  });
});

describe("duruşma bağları", () => {
  it("keeps a hearing on its case and off the esas column", () => {
    expect(durusmaDosya(SATIR, "D-0001").map((s) => s.mahkeme)).toEqual(["Birinci", "Üçüncü"]);
    expect(durusmaDosya(SATIR, "D-0009")).toEqual([]);
  });

  it("lists one day earliest first, and the days from today on", () => {
    expect(durusmaGun(SATIR, "2026-11-22").map((s) => s.saat)).toEqual(["09:30", "14:00"]);
    expect(durusmaSonra(SATIR, "2026-11-23").map((s) => s.mahkeme)).toEqual(["Üçüncü"]);
  });
});

const DURUSMA = ["TARİH", "SAAT", "KCD NO", "DOSYA KCD NO", "DAVACI", "DAVALI", "MAHKEME"];

describe("emekli kayıt", () => {
  it("hides a retired kayıt even when the source row is still in the grid", () => {
    const davalar = [["KCD NO", "DURUM"], ["D-0001", "Derdest"], ["D-0009", "Derdest"]];
    expect(davaSatirlari(davalar, ["D-0001"]).map((s) => s.kayit)).toEqual(["D-0009"]);
    const muvekkiller = [["KCD NO", "AD / UNVAN"], ["M-0001", "Bir"], ["M-0002", "İki"]];
    expect(muvekkilSatirlari(muvekkiller, ["M-0001"]).map((s) => s.kayit)).toEqual(["M-0002"]);
  });

  it("keeps an empty party cell empty and drops only a retired hearing", () => {
    const grid = [
      DURUSMA,
      ["19.11.2026", "10:00", "E-0001", "D-0001", "", "", "Birinci"],
      ["23.11.2026", "11:00", "E-0002", "D-0001", "", "", "İkinci"],
    ];
    const acik = durusmaSatirlari(grid, ["E-0001"]);
    expect(acik.map((s) => s.kayit)).toEqual(["E-0002"]);
    expect(acik[0]?.davaci).toBe("");
    expect(acik[0]?.davali).toBe("");
    expect(durusmaGun(acik, "2026-11-19")).toEqual([]);
    expect(durusmaSonra(acik, "2026-11-22").map((s) => s.kayit)).toEqual(["E-0002"]);
    expect(durusmaGun(durusmaSatirlari(grid), "2026-11-19").map((s) => s.kayit)).toEqual(["E-0001"]);
  });
});
