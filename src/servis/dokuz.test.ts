import { describe, expect, it } from "vitest";
import { baslikNorm } from "../cekirdek/metin";
import { DAVA_ALAN, DURUSMA_ALAN, ICRA_ALAN, MUVEKKIL_ALAN } from "../sema/listeler";
import { GOREV_ALAN, SURE_ALAN, TEBLIGAT_ALAN } from "../sema/kayitlar";
import { digerAdlar, durusmaGorunen, gorevGorunen, sureGorunen, tebligGorunen } from "./goster";

const LISTELER = [DAVA_ALAN, ICRA_ALAN, DURUSMA_ALAN, MUVEKKIL_ALAN, GOREV_ALAN, SURE_ALAN, TEBLIGAT_ALAN];

describe("D-04a harita", () => {
  it("gives every declared field one heading", () => {
    for (const liste of LISTELER) {
      const baslik = liste.flatMap((a) => a.basliklar.map((b) => baslikNorm(b)));
      expect(new Set(baslik).size).toBe(baslik.length);
      expect(liste.every((a) => a.alan && a.basliklar.length > 0)).toBe(true);
    }
    expect(ICRA_ALAN.some((a) => a.alan === "alacak")).toBe(true);
    expect(DAVA_ALAN.some((a) => a.alan === "davaDegeri")).toBe(true);
  });
});

describe("D-03 görünür alanlar", () => {
  it("shows the hearing, görev, süre and tebligat lines", () => {
    expect(durusmaGorunen({ dosya: "D-0009", lehe: "Lehe", onceki: "E-0001" })).toBe("D-0009 · Lehe · E-0001");
    expect(gorevGorunen({ atayan: "A1", olusturma: "01.01.2026", tamamlanma: "02.01.2026" })).toContain("A1");
    expect(sureGorunen({ baslangic: "01.02.2026", kaynak: "elle", kim: "A1", neZaman: "02.02.2026" })).toContain("Elle belirlendi");
    expect(tebligGorunen("evet")).toBe("Evraktan kontrol edildi");
    expect(digerAdlar("  ikinci  ")).toBe("ikinci");
  });
});
