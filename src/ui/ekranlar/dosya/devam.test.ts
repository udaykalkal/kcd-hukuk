import { describe, expect, it } from "vitest";
import { devamBilgisi, devamYollari } from "./devam";

describe("devamBilgisi (publish 1.33, 2.16)", () => {
  // 2.16 replaces the old expectation: the new file also starts with the previous court and number
  it("starts the next kind with the same client, other side and lawyer, linked to this file, and carrying the previous number", () => {
    expect(devamBilgisi("arabuluculuk", { kayit: "D-7", karsi: "Deniz A.Ş.", sorumlu: "AY", esas: "1/1" }, "M-1")).toEqual({ tur: "dava", muvekkil: "M-1", karsi: "Deniz A.Ş.", sorumlu: "AY", devam: "D-7", oncekiEsas: "1/1" });
    expect(devamBilgisi("dava", { kayit: "D-8" }, "")).toEqual({ tur: "icra", konu: "İlamlı icra takibi", devam: "D-8" });
  });

  it("offers every path that makes sense for a kind of file: more than one", () => {
    const etiketler = (tur: Parameters<typeof devamYollari>[0]) => devamYollari(tur, { kayit: "X-1" }, "").map((y) => y.etiket);
    expect(etiketler("arabuluculuk")).toEqual(["Dava aç (arabuluculuk sonrası)"]);
    expect(etiketler("dava")).toEqual(["İlamlı icra takibi", "İstinaf / temyiz takibi"]);
    expect(etiketler("icra")).toEqual(["İtirazın iptali davası", "İcra ceza soruşturması"]);
    expect(etiketler("sorusturma")).toEqual(["Ceza davası"]);
  });

  it("dava → ilamlı icra: the subject, the previous court and number come along; icra and dava are different kinds", () => {
    const [icra, istinaf] = devamYollari("dava", { kayit: "D-8", karsi: "Ece İnşaat", sorumlu: "AY", merci: "İstanbul 3. Asliye Ticaret Mahkemesi", esas: "2026/412", konu: "Alacak" }, "M-2");
    expect(icra?.on).toEqual({ tur: "icra", muvekkil: "M-2", karsi: "Ece İnşaat", sorumlu: "AY", devam: "D-8", konu: "İlamlı icra takibi", oncekiMerci: "İstanbul 3. Asliye Ticaret Mahkemesi", oncekiEsas: "2026/412", oncekiKonu: "Alacak" });
    // the appeal stays a dava: its subject names the stage and keeps the old subject; the court is a new one, so none is carried as the court
    expect(istinaf?.on).toMatchObject({ tur: "dava", konu: "İstinaf / temyiz: Alacak", oncekiMerci: "İstanbul 3. Asliye Ticaret Mahkemesi", oncekiEsas: "2026/412" });
  });

  it("the converted side: a claimant becomes the creditor in the enforcement file, a mediation applicant the claimant, a complainant the intervening party", () => {
    expect(devamYollari("arabuluculuk", { kayit: "A-1", sifat: "Başvurucu" }, "")[0]?.on.taraf).toBe("Davacı");
    expect(devamYollari("arabuluculuk", { kayit: "A-1", sifat: "Karşı taraf" }, "")[0]?.on.taraf).toBe("Davalı");
    expect(devamYollari("sorusturma", { kayit: "S-1", sifat: "Müşteki" }, "")[0]?.on.taraf).toBe("Katılan");
    expect(devamYollari("sorusturma", { kayit: "S-1", sifat: "Şüpheli" }, "")[0]?.on.taraf).toBe("Sanık");
    expect(devamYollari("icra", { kayit: "İ-1", sifat: "Alacaklı" }, "")[0]?.on.taraf).toBe("Davacı");
    expect(devamYollari("icra", { kayit: "İ-1", sifat: "Borçlu" }, "")[0]?.on.taraf).toBe("Davalı");
    // a file that records no side carries none (never guessed)
    expect(devamYollari("dava", { kayit: "D-9" }, "")[0]?.on.taraf).toBeUndefined();
  });
});
