import { describe, expect, it } from "vitest";
import type { Kurus } from "../cekirdek/para";
import { hazirla, type Istek } from "./hazirla";

// 05.12.2026: a fee amount and an 11-digit number are hidden from the model, and come back into the answer like a phone number.
const k = (n: number) => n as Kurus;

function govde(parca: Partial<Istek> = {}) {
  const s = hazirla({ is: "cevap", soru: "Özetle", belgeler: [], gizlenecekTutarlar: [], simdi: "23.11.2026 10:00", kim: "AY", ...parca });
  if (!s.ok) throw new Error(s.kod);
  return s.deger;
}
const belge = (metin: string, ad = "x.pdf") => [{ id: "d", ad, metin, isaretli: true }];

describe("hidden amounts and 11-digit numbers come back", () => {
  it("an amount that equals an office fee is not sent and is shown again in the answer, each spelling as written", () => {
    const h = govde({ belgeler: belge("Talep 50.000 TL, ikinci yerde 50.000,00 TL."), gizlenecekTutarlar: [k(5_000_000)] });
    expect(h.govde.istem).not.toContain("50.000");
    expect(h.govde.istem).toContain("Talep [TUTAR-1] TL, ikinci yerde [TUTAR-2] TL.");
    expect(h.geri("Talep [TUTAR-1] TL ([TUTAR-2] TL).")).toBe("Talep 50.000 TL (50.000,00 TL).");
    expect(h.iz).toContain("Gelir tutarı gizlendi: 2");
  });

  it("two spellings that differ only in their dots never share a label", () => {
    const h = govde({ belgeler: belge("A 50000.00 TL; B 5.000.000 TL"), gizlenecekTutarlar: [k(5_000_000), k(500_000_000)] });
    expect(h.geri(h.govde.istem)).toContain("A 50000.00 TL; B 5.000.000 TL");
  });

  it("an 11-digit number that is no identity number is not sent and comes back", () => {
    const h = govde({ belgeler: belge("PTT takip no 27300000001 ile gönderildi. Yine 27300000001.") });
    expect(h.govde.istem).not.toContain("27300000001");
    expect(h.govde.istem).toContain("PTT takip no [NUMARA-1] ile gönderildi. Yine [NUMARA-1].");
    expect(h.geri("Takip no [NUMARA-1]")).toBe("Takip no 27300000001");
    expect(h.iz).toContain("11 haneli no gizlendi: 2");
  });

  it("a very small fee never breaks another label", () => {
    const h = govde({ belgeler: belge("IBAN TR33 0006 1005 1978 6457 8413 26 ve 1 TL"), gizlenecekTutarlar: [k(100)] });
    expect(h.govde.istem).toContain("IBAN [IBAN-1] ve [TUTAR-1] TL");
    expect(h.geri("[IBAN-1] [TUTAR-1]")).toBe("TR33 0006 1005 1978 6457 8413 26 1");
  });

  it("the new labels are not counted among the personal data that was masked", () => {
    const h = govde({ belgeler: belge("50.000 TL, no 27300000001"), gizlenecekTutarlar: [k(5_000_000)] });
    expect(h.maske).toEqual({});
    expect(h.iz).not.toContain("Maskelenen");
  });
});
