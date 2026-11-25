import { describe, expect, it } from "vitest";
import { baglantiNolari, dosyaBirlestirmeAdaylari, birlesmisDosyaBul, dosyaBul, dosyaSatirlari, davaSatirlari, durusmaDosya, durusmaGun, durusmaSatirlari, durusmaSonra, listeDurumu, muvekkilListesi, muvekkilinDosyalari, muvekkilSatirlari, type OfisIzgara } from "./sorgular";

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

describe("a client's dosyalar are linked by kayıt no", () => {
  const izgara = (davalar: string[][]): OfisIzgara => ({ davalar, icra: [], sorusturma: [], arabuluculuk: [], muvekkiller: [], durusmalar: [] });
  const BAS = ["KCD NO", "MÜVEKKİL", "MÜVEKKİL NO"];

  it("splits a link cell the way the contract reads it", () => {
    expect(baglantiNolari("m-0037; M-0038")).toEqual(["M-0037", "M-0038"]);
    expect(baglantiNolari("M-0001,\nM-0002 M-0003")).toEqual(["M-0001", "M-0002", "M-0003"]);
    expect(baglantiNolari(undefined)).toEqual([]);
  });

  it("finds a dosya under each of its clients", () => {
    const o = izgara([BAS, ["D-0001", "A", "M-0037; M-0038"], ["D-0002", "B", "M-0038"]]);
    expect(muvekkilinDosyalari(o, "M-0037").map((x) => x.satir.kayit)).toEqual(["D-0001"]);
    expect(muvekkilinDosyalari(o, "m-0038").map((x) => x.satir.kayit)).toEqual(["D-0001", "D-0002"]);
  });

  it("keeps two clients with the same name apart", () => {
    const o = izgara([BAS, ["D-0001", "Ali Yılmaz", "M-0001"], ["D-0002", "Ali Yılmaz", "M-0002"]]);
    expect(muvekkilinDosyalari(o, "M-0001").map((x) => x.satir.kayit)).toEqual(["D-0001"]);
  });

  it("still finds the dosya after the client was renamed", () => {
    const o = izgara([BAS, ["D-0001", "Eski Ad", "M-0001"]]);
    expect(muvekkilinDosyalari(o, "M-0001")).toHaveLength(1);
  });

  it("does not match a client number that is only a prefix of another", () => {
    const o = izgara([BAS, ["D-0001", "A", "M-00011"]]);
    expect(muvekkilinDosyalari(o, "M-0001")).toEqual([]);
  });

  it("finds nothing without a connection or without a number", () => {
    expect(muvekkilinDosyalari(null, "M-0001")).toEqual([]);
    expect(muvekkilinDosyalari(izgara([BAS, ["D-0001", "A", "M-0001"]]), "")).toEqual([]);
  });

  it("hides a retired dosya", () => {
    const o = { ...izgara([BAS, ["D-0001", "A", "M-0001"], ["D-0002", "A", "M-0001"]]), emekli: ["D-0002"] };
    expect(muvekkilinDosyalari(o, "M-0001").map((x) => x.satir.kayit)).toEqual(["D-0001"]);
  });
});

describe("muvekkilListesi", () => {
  const MV = ["KCD NO", "AD / UNVAN", "TÜR", "DURUM"];
  const DV = ["KCD NO", "MÜVEKKİL", "MÜVEKKİL NO", "DURUM", "DURUŞMA TARİHİ"];
  const o: OfisIzgara = {
    davalar: [DV, ["D-0001", "A", "M-0001", "Derdest", "03.12.2026 10:00"], ["D-0002", "A", "M-0001 M-0002", "Derdest", "30.11.2026 09:00"], ["D-0003", "A", "M-0001", "Kapandı", "26.11.2026"], ["D-0004", "A", "M-0001", "İstinaf", ""]],
    icra: [], sorusturma: [], arabuluculuk: [], durusmalar: [],
    muvekkiller: [MV, ["M-0001", "Ali Demir", "Gerçek kişi", "Aktif"], ["M-0002", "Kurgu Ltd", "Tüzel kişi", "Aktif"], ["M-0003", "Boş Müvekkil", "Gerçek kişi", "Aktif"]],
  };
  it("counts the running dosyalar by the client number, takes the nearest day among them and the balance by number", () => {
    const l = muvekkilListesi(o, "2026-11-24T10:00", new Map([["M-0001", -124000]]));
    expect(l.map((m) => [m.kayit, m.suren, m.sonraki ?? "", m.bakiye ?? ""])).toEqual([["M-0001", "2", "30.11.2026", "-124000"], ["M-0002", "1", "30.11.2026", ""], ["M-0003", "0", "", ""]]);
  });
  it("nothing read gives nothing", () => {
    expect(muvekkilListesi(null, "2026-11-24", null)).toEqual([]);
  });
});

describe("merged dosyalar", () => {
  const BAS = ["KCD NO", "DURUM", "MÜVEKKİL NO", "NOTLAR"];
  const izgara = (davalar: string[][], icra: string[][] = []): OfisIzgara => ({ davalar, icra, sorusturma: [], arabuluculuk: [], muvekkiller: [], durusmalar: [] });
  const okuma = izgara([
    BAS,
    ["D-0001", "Derdest", "M-0001", ""],
    ["D-0002", "Derdest", "M-0001", ""],
    ["D-0003", "Derdest", "M-0002", ""],
    ["D-0004", "Birleştirildi", "M-0001", "→ D-0001 ile birleştirildi (23.11.2026, AY)"],
    ["D-0005", "Kapandı", "M-0001", ""],
  ], [BAS, ["D-0006", "Derdest", "M-0001", ""]]);

  it("leaves a merged dosya out of the lists and the finder", () => {
    expect(dosyaSatirlari(okuma, "dava").map((s) => s.kayit)).toEqual(["D-0001", "D-0002", "D-0003", "D-0005"]);
    expect(dosyaBul(okuma, "D-0004")).toBeNull();
  });

  it("offers as partners the other dosyalar of the same kind and the same clients, merged ones left out", () => {
    expect(dosyaBirlestirmeAdaylari(okuma, "D-0001").map((s) => s.kayit)).toEqual(["D-0002", "D-0005"]);
    expect(dosyaBirlestirmeAdaylari(okuma, "D-0003")).toEqual([]);
    expect(dosyaBirlestirmeAdaylari(okuma, "D-9999")).toEqual([]);
  });

  it("tells where a merged dosya went, from the note the merge wrote", () => {
    expect(birlesmisDosyaBul(okuma, "D-0004")).toEqual({ hedef: "D-0001" });
    expect(birlesmisDosyaBul(okuma, "D-0001")).toBeNull();
  });
});
