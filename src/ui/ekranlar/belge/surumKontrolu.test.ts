import { describe, expect, it } from "vitest";
import { surumleriKontrolEt } from "./surumKontrolu";

const KAYNAK = ["Davacı Ahmet Yılmaz 12.500,00 TL ödemiştir."];

describe("surumleriKontrolEt: which kinds of finding refuse a rewritten version", () => {
  it("keeps a version that cites a statute, with a calm note; refuses an invented amount and an invented decision number", () => {
    const r = surumleriKontrolEt(
      ["Ahmet Yılmaz 12.500,00 TL ödemiştir; TBK m. 117 uyarınca temerrüt oluşmuştur.", "Ahmet Yılmaz 99.999,00 TL ödemiştir.", "Ahmet Yılmaz ödemiştir (E. 2021/4567 K. 2022/890)."],
      KAYNAK,
    );
    expect(r.kalan.map((s) => s.metin)).toEqual(["Ahmet Yılmaz 12.500,00 TL ödemiştir; TBK m. 117 uyarınca temerrüt oluşmuştur."]);
    expect(r.kalan[0]?.sakin[0]).toContain("Mevzuat: TBK m. 117");
    expect(r.reddedilen).toHaveLength(2);
  });

  it("refuses a version that turns the client's side round (the client written under the other side's label)", () => {
    const dosya = { muvekkil: "Ayşe Yılmaz", sifat: "Davalı", karsi: "Ali Veli" };
    const kaynak = ["Davalı Ayşe Yılmaz, davacı Ali Veli."];
    const r = surumleriKontrolEt(["DAVACI: Ayşe Yılmaz\nDAVALI: Ali Veli", "DAVACI: Ali Veli\nDAVALI: Ayşe Yılmaz"], kaynak, dosya);
    expect(r.kalan.map((s) => s.metin)).toEqual(["DAVACI: Ali Veli\nDAVALI: Ayşe Yılmaz"]);
    expect(r.reddedilen[0]?.metin).toBe("DAVACI: Ayşe Yılmaz\nDAVALI: Ali Veli");
  });

  it("a hint alone (a paragraph number, a statute) never refuses", () => {
    const r = surumleriKontrolEt(["Ahmet Yılmaz ödemiştir; bkz. TBK m. 117, TMK m. 2 ve HMK m. 119."], KAYNAK);
    expect(r.reddedilen).toEqual([]);
    expect(r.kalan[0]?.sakin.length).toBeGreaterThan(0);
  });
});
