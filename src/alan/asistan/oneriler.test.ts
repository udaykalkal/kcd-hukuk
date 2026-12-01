import { describe, expect, it } from "vitest";
import { oneriler } from "./oneriler";

describe("oneriler: the three suggestions of an empty conversation", () => {
  const dosya = { dosyaVar: true, durusmaGunSonra: null, acikSure: null } as const;
  it("a hearing within three days: the preparation summary comes first", () => {
    for (const gun of [0, 1, 3]) expect(oneriler({ ...dosya, durusmaGunSonra: gun })[0], String(gun)).toMatchObject({ etiket: "Duruşma hazırlığı özeti", is: "ozetle" });
  });
  it("no hearing soon: the file summary", () => {
    expect(oneriler(dosya)[0]).toMatchObject({ etiket: "Dosyayı özetle", is: "ozetle" });
    expect(oneriler({ ...dosya, durusmaGunSonra: 4 })[0]).toMatchObject({ etiket: "Dosyayı özetle" });
    expect(oneriler({ ...dosya, durusmaGunSonra: -2 })[0]).toMatchObject({ etiket: "Dosyayı özetle" });
  });
  it("an open deadline: its own petition", () => {
    expect(oneriler({ ...dosya, acikSure: "Cevap" })[1]).toMatchObject({ etiket: "Cevap dilekçesi", is: "dilekce" });
    expect(oneriler({ ...dosya, acikSure: "İstinaf" })[1]).toMatchObject({ etiket: "İstinaf dilekçesi" });
    expect(oneriler(dosya)[1]).toMatchObject({ etiket: "Eksikleri bul", is: "eksik" });
  });
  it("always three, with no repeats, each carrying a sentence for the box", () => {
    for (const d of [dosya, { ...dosya, durusmaGunSonra: 2, acikSure: "Cevap" }]) {
      const l = oneriler(d);
      expect(l).toHaveLength(3);
      expect(new Set(l.map((x) => x.etiket)).size).toBe(3);
      for (const x of l) expect(x.soru.length).toBeGreaterThan(5);
    }
  });
  it("the general chat: three example questions, none about 'this file'", () => {
    const l = oneriler({ dosyaVar: false, durusmaGunSonra: null, acikSure: null });
    expect(l).toHaveLength(3);
    for (const x of l) {
      expect(x.is).toBe("sor");
      expect(x.soru).not.toMatch(/bu\s+dosya/iu);
    }
  });
});
