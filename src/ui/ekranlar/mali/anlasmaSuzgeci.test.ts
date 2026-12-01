import { describe, expect, it } from "vitest";
import type { AnlasmaSatiri } from "../../../alan/gelir/sorgular";
import { anlasmaSuz, anlasmaToplami } from "./anlasmaSuzgeci";

const t = (no: string, durum: "Ödendi" | "Gecikti" | "Bekliyor", tutar = 50000) => ({ no, vade: "2026-11-01", tutar: tutar as never, durum, tahsilat: "" });
const A: AnlasmaSatiri[] = [
  { kayitNo: "A-1", muvekkilNo: "M-1", tur: "Taksitli", tutar: 100000 as never, odenenOran: 50, taksitler: [t("1", "Ödendi"), t("2", "Gecikti")] },
  { kayitNo: "A-2", muvekkilNo: "M-2", tur: "Sabit", tutar: 80000 as never, odenenOran: 100, taksitler: [t("1", "Ödendi", 80000)] },
  { kayitNo: "A-3", muvekkilNo: "M-1", tur: "Taksitli", tutar: 60000 as never, odenenOran: 0, taksitler: [t("1", "Bekliyor", 60000)] },
];
const ad = (no: string) => (no === "M-1" ? "Kocabaş" : "Özer");
const kayitlar = (l: AnlasmaSatiri[]) => l.map((a) => a.kayitNo);

describe("2.16 Anlaşmalar: search and four views", () => {
  it("Tümü, Gecikmiş, Açık (late ones included) and Biten", () => {
    expect(kayitlar(anlasmaSuz(A, "", "tumu"))).toEqual(["A-1", "A-2", "A-3"]);
    expect(kayitlar(anlasmaSuz(A, "", "gecikmis"))).toEqual(["A-1"]);
    expect(kayitlar(anlasmaSuz(A, "", "acik"))).toEqual(["A-1", "A-3"]);
    expect(kayitlar(anlasmaSuz(A, "", "biten"))).toEqual(["A-2"]);
  });
  it("the search looks at the number, the client and the kind, in Turkish letters", () => {
    expect(kayitlar(anlasmaSuz(A, "kocabaş", "tumu", ad))).toEqual(["A-1", "A-3"]);
    expect(kayitlar(anlasmaSuz(A, "SABİT", "tumu", ad))).toEqual(["A-2"]);
    expect(kayitlar(anlasmaSuz(A, "a-3", "acik", ad))).toEqual(["A-3"]);
  });
  it("the totals strip adds what is shown", () => {
    expect(anlasmaToplami(anlasmaSuz(A, "", "acik"))).toEqual({ adet: 2, tutar: 160000, odenen: 50000, kalan: 110000 });
  });
});
