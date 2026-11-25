import { describe, expect, it } from "vitest";
import { muvekkilGorevleri, muvekkilNotlari } from "../kayit/sorgular";
import type { BelgeSatiri } from "./liste";
import { belgeSecenekleri, belgeSirala, belgeSuz, BOS_BELGE_SUZGEC } from "./sorguListe";

const satir = (o: Partial<BelgeSatiri>): BelgeSatiri => ({ kayitNo: "B-1", taslakId: null, ad: "Ad", tur: "dilekçe", dosya: "D-0001", dosyaEtiketi: "Ankara 3. Asliye 2026/11", muvekkil: "Kurgu Ltd", surum: 1, durum: "Taslak", driveId: "x", kim: "AY", neZaman: "23.11.2026 10:00", taslakVar: true, ...o });

const hepsi = [
  satir({ kayitNo: null, taslakId: "b1", ad: "Yeni taslak", durum: "Kaydedilmedi", driveId: null, neZaman: "", surum: null }),
  satir({ kayitNo: "B-1", ad: "Cevap v1.docx" }),
  satir({ kayitNo: "B-2", ad: "İhtarname v1.pdf", tur: "ihtarname", dosya: null, dosyaEtiketi: "Dosyasız", muvekkil: "", kim: "SK", neZaman: "01.11.2026 09:00" }),
  satir({ kayitNo: "B-3", ad: "Dilekçe v2.docx", durum: "Gönderildi", kanal: "UYAP", gonderim: "2026-11-20", surum: 2 }),
];
const adlar = (l: readonly BelgeSatiri[]) => l.map((s) => s.ad);

describe("belge listesi sorguları", () => {
  it("search folds Turkish letters and reads title, dosya, müvekkil and tür", () => {
    expect(adlar(belgeSuz(hepsi, { ...BOS_BELGE_SUZGEC, sorgu: "IHTARNAME" }, "2026-11-23", "AY"))).toEqual(["İhtarname v1.pdf"]);
    expect(adlar(belgeSuz(hepsi, { ...BOS_BELGE_SUZGEC, sorgu: "kurgu" }, "2026-11-23", "AY"))).toEqual(["Yeni taslak", "Cevap v1.docx", "Dilekçe v2.docx"]);
  });

  it("each saved view keeps its own rows", () => {
    const v = (gorunum: "taslaklarim" | "kaydedilmedi" | "drive" | "sunuldu" | "hafta") => adlar(belgeSuz(hepsi, { ...BOS_BELGE_SUZGEC, gorunum }, "2026-11-23", "AY"));
    expect(v("kaydedilmedi")).toEqual(["Yeni taslak"]);
    expect(v("drive")).toEqual(["Cevap v1.docx", "İhtarname v1.pdf"]);
    expect(v("sunuldu")).toEqual(["Dilekçe v2.docx"]);
    expect(v("taslaklarim")).toEqual(["Yeni taslak", "Cevap v1.docx"]);
    // "bu hafta": today and the six days before, plus this session's drafts; the 01.11 row is out
    expect(v("hafta")).toEqual(["Yeni taslak", "Cevap v1.docx", "Dilekçe v2.docx"]);
  });

  it("filters are alternatives inside a group and all must hold between groups; options count under the other filters", () => {
    const f = { ...BOS_BELGE_SUZGEC, tur: ["dilekçe", "ihtarname"], yazan: ["SK"] };
    expect(adlar(belgeSuz(hepsi, f, "2026-11-23", "AY"))).toEqual(["İhtarname v1.pdf"]);
    const tur = belgeSecenekleri(hepsi, { ...BOS_BELGE_SUZGEC, yazan: ["SK"] }, "tur", "2026-11-23", "AY");
    expect(tur).toEqual([{ deger: "dilekçe", adet: 0 }, { deger: "ihtarname", adet: 1 }]);
    // a group the data has no value for offers nothing
    expect(belgeSecenekleri(hepsi, BOS_BELGE_SUZGEC, "kanal", "2026-11-23", "AY")).toEqual([{ deger: "UYAP", adet: 1 }]);
  });

  it("sort by name is Turkish order; the default keeps the incoming order", () => {
    expect(adlar(belgeSirala(hepsi, "ad"))).toEqual(["Cevap v1.docx", "Dilekçe v2.docx", "İhtarname v1.pdf", "Yeni taslak"]);
    expect(adlar(belgeSirala(hepsi, "son"))).toEqual(adlar(hepsi));
  });
});

describe("müvekkil görev and not queries", () => {
  const gorevler = [
    ["KCD NO", "DURUM", "GÖREV", "DOSYA NO", "MÜVEKKİL NO"],
    ["G-1", "Açık", "Dosyadaki iş", "D-0001", ""],
    ["G-2", "Açık", "Müvekkile bağlı iş", "", "M-0001"],
    ["G-3", "Açık", "Başkasının işi", "D-0009", "M-0009"],
  ];
  it("a görev is the client's by its own number or by its dosya, once", () => {
    expect(muvekkilGorevleri(gorevler, "M-0001", ["D-0001"]).map((g) => g.kayit)).toEqual(["G-1", "G-2"]);
    expect(muvekkilGorevleri(gorevler, "m-0001", []).map((g) => g.kayit)).toEqual(["G-2"]);
    expect(muvekkilGorevleri(undefined, "M-0001", ["D-0001"])).toEqual([]);
  });

  it("a retired görev is left out", () => {
    expect(muvekkilGorevleri(gorevler, "M-0001", ["D-0001"], ["G-1"]).map((g) => g.kayit)).toEqual(["G-2"]);
  });

  it("notes are read for the client and its dosyalar, each with the number it hangs on", () => {
    const notlar = [
      ["KCD NO", "TARİH", "KİM", "KAYIT", "KAYIT ADI", "NOT"],
      ["N-1", "2026-11-20", "AY", "M-0001", "", "müvekkil notu"],
      ["N-2", "2026-11-21", "AY", "D-0001", "", "dosya notu"],
      ["N-3", "2026-11-21", "AY", "D-0009", "", "başkası"],
    ];
    expect(muvekkilNotlari(notlar, ["M-0001", "D-0001"]).map((n) => [n.kayit, n.bagli])).toEqual([["N-1", "M-0001"], ["N-2", "D-0001"]]);
  });
});
