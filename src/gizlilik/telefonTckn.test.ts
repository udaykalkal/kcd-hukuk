import { describe, expect, it } from "vitest";
import { hazirla, type Istek } from "./hazirla";

/**
 * Publish 1.1: phone numbers and T.C. identity numbers are the office's sensitive part; no way of writing them may leave
 * for a model. All numbers here are made up (10000000146 passes the T.C. checksum).
 */
const git = (parca: Partial<Istek>) => {
  const s = hazirla({ is: "cevap", soru: "Özetle", belgeler: [], gizlenecekTutarlar: [], simdi: "28.11.2026 10:00", kim: "AY", kapi: "k1", ...parca });
  if (!s.ok) throw new Error(s.kod);
  return s.deger;
};
const belge = (metin: string, ad = "Belge.pdf") => [{ id: "d1", ad, metin, isaretli: true }];
const rakam = (s: string) => s.replace(/\D/g, "");

const TCKN = ["10000000146", "(10000000146)", "Müvekkil 10000000146 numaralı", "100 000 001 46", "100000001 46", "1 0000 0001 46", "100-000-001-46", "10000000\t146", "Kimlik No'su 10000000146."];
const TELEFON = [
  "5000000001", "Telefon: 5000000001", "212 000 00 01", "2120000001", "(212) 000 00 01", "212-000-00-01", "500 0000001", "(500) 000 0001", "532 000 00 01",
  "0500/000 00 01", "+90 500 000 00 01", "90 500 000 00 01", "0500 000 00 01", "05000000001", "500 000 00 01", "0 500 000 00 01", "0500–000–00–01", "Tel.:2120000001,",
  // 04.12.2026 audit: the 00 form of a foreign number, and unusual grouping
  "0044 20 7946 0958", "00442079460958", "0044-20-7946-0958", "0532 00 000 01", "532-0000-001", "5 3 2 0 0 0 0 0 0 1", "0 5 3 2 0 0 0 0 0 0 1", "05 32 000 00 01", "+90 532 00 000 01",
];

describe("every way of writing a T.C. number or a phone stays here", () => {
  it.each([...TCKN, ...TELEFON])("%s", (yazim) => {
    const sir = rakam(yazim).slice(-9);
    const d = git({ soru: `Bak: ${yazim}`, belgeler: belge(`Satır ${yazim} son.`) });
    expect(rakam(String(d.govde.istem).replace(/28\.11\.2026/g, ""))).not.toContain(sir);
  });

  it("takes no amount, date, page range, case or register number for one of them", () => {
    const metin = "5.320.000.001,00 TL; 05.12.2026 - 07.12.2026; 2026-12-04 05 Aralık; 04 05 06; 5 100 200 300; 12 345 678 901 TL; 00123456789012345; dosya 2024/532 0000; 530 sayılı; 2024 2025 2026.";
    expect(String(git({ belgeler: belge(metin) }).govde.istem)).toContain(metin);
  });

  it("gives a bare T.C. number back in the answer", () => {
    const d = git({ belgeler: belge("Davacı 10000000146 numaralıdır.") });
    expect(String(d.govde.istem)).toContain("[TCKN-1]");
    expect(d.geri("[TCKN-1]")).toBe("10000000146");
  });

  it("masks them in the names of the open document and the template too", () => {
    const d = git({ acikBelge: { ad: "Vekalet 10000000146", metin: "x" }, sablon: { ad: "Şablon 0500 000 00 01", metin: "y" } });
    expect(rakam(String(d.govde.istem))).not.toContain("0000000146");
    expect(rakam(String(d.govde.istem))).not.toContain("000000001");
  });

  it("leaves ordinary numbers of a petition as they are", () => {
    const metin = "Esas 2024/123456, 12.03.2024, 1.250.000,00 TL, 25000000,00 TL, TBK m.344, 31.07.2026, MERSİS 0123456789012345, 3095 sayılı, sayfa 12 - 14.";
    const d = git({ belgeler: belge(metin) });
    expect(String(d.govde.istem)).toContain(metin);
  });
});
