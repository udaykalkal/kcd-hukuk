import { describe, expect, it } from "vitest";
import { KANUN_NUMARALARI, KONTROL_KURALLARI, ONAY_BEKLIYOR, kuralBul, onayBekliyorMu } from "./kontrolKurallari";

/** HUKUKI-SATIRLAR.md section A: the rows the checker uses. Exactly these five; a lawyer's yes is written into `avukatOnayi`, never guessed. */
describe("kontrolKurallari: the legal rows the checker relies on (D4)", () => {
  it("holds exactly the rows A1 to A5, each once, each with a source and no approval yet", () => {
    expect(KONTROL_KURALLARI.map((r) => r.id)).toEqual(["A1", "A2", "A3", "A4", "A5"]);
    for (const r of KONTROL_KURALLARI) {
      expect(r.kural.length, r.id).toBeGreaterThan(10);
      expect(r.kaynak.length, r.id).toBeGreaterThan(3);
      expect(r.avukatOnayi, r.id).toBeNull();
      expect(onayBekliyorMu(r), r.id).toBe(true);
    }
    expect(ONAY_BEKLIYOR).toBe("avukat onayı bekliyor");
  });

  it("A1: the eleven law numbers and their short names, and nothing else", () => {
    expect(KANUN_NUMARALARI).toEqual({
      "6098": "TBK", "4721": "TMK", "6100": "HMK", "2004": "İİK", "5237": "TCK", "5271": "CMK",
      "6102": "TTK", "4857": "İş K.", "2577": "İYUK", "6325": "HUAK", "6502": "TKHK",
    });
    expect(kuralBul("A1")?.kural).toContain("6100 sayılı TBK");
  });

  it("A2: Yargıtay civil chambers 13 to 23 are closed, a decision of 2022 or later from one is doubtful", () => {
    const r = kuralBul("A2");
    expect(r).toMatchObject({ id: "A2", enAz: 13, enCok: 23, yil: 2022 });
  });

  it("A3, A4, A5: the appeal periods that changed, with the old period the checker looks for", () => {
    expect(kuralBul("A3")).toMatchObject({ madde: "CMK m.273", yeni: "iki hafta", eskiGun: 7 });
    expect(kuralBul("A4")).toMatchObject({ madde: "İİK m.363", yeni: "iki hafta", eskiGun: 10 });
    expect(kuralBul("A5")).toMatchObject({ madde: "HMK m.361", yeni: "iki hafta", eskiAy: 1 });
  });

  it("a row with a lawyer's approval no longer waits", () => {
    const r = { ...kuralBul("A3")!, avukatOnayi: "evet, Av. A, 02.12.2026" };
    expect(onayBekliyorMu(r)).toBe(false);
  });
});
