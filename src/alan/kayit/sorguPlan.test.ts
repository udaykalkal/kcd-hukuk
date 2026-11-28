import { describe, expect, it } from "vitest";
import { GOREV_ALAN, SURE_ALAN } from "../../sema/kayitlar";
import { isiPlanliDosyalar } from "./sorguPlan";

const grid = (alanlar: typeof GOREV_ALAN, satirlar: Record<string, string>[]) => [alanlar.map((a) => a.basliklar[0] ?? ""), ...satirlar.map((r) => alanlar.map((a) => r[a.alan] ?? ""))];

describe("files with something coming (D21)", () => {
  it("counts a coming hearing, an open deadline and an open task; done, cancelled and past ones do not count", () => {
    const planli = isiPlanliDosyalar({
      gorevler: grid(GOREV_ALAN, [{ kayit: "G-1", dosyaNo: "D-1", durum: "Açık" }, { kayit: "G-2", dosyaNo: "D-2", durum: "Tamamlandı" }]),
      sureler: grid(SURE_ALAN, [{ kayit: "E-1", dosyaNo: "D-3", durum: "Onaylandı" }, { kayit: "E-2", dosyaNo: "D-4", durum: "İptal" }]),
      durusmalar: [{ dosya: "D-5", tarih: "01.12.2026" }, { dosya: "D-6", tarih: "01.01.2026" }],
      bugun: "2026-11-28",
    });
    expect([...planli].sort()).toEqual(["D-1", "D-3", "D-5"]);
  });
});
