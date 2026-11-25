import { describe, expect, it } from "vitest";
import { SURE_KURALLARI } from "../../../cekirdek/sure";
import { kuralGruplari, sureHesabi, type SureIstegi } from "./sureHesabi";

const ist = (p: Partial<SureIstegi> = {}): SureIstegi => ({ kuralId: "hmk_istinaf", tebligat: "fiziki", gun: "", n: "", birim: "gun", ivedi: false, tutuklu: false, ...p });

describe("kuralGruplari", () => {
  it("puts every rule in a law group, in the order HMK İİK İYUK CMK İş TBK AYM", () => {
    const g = kuralGruplari();
    expect(g.map((x) => x.kanun)).toEqual(["HMK", "İİK", "İYUK", "CMK", "İş Kanunu", "TBK", "AYM"]);
    expect(g.reduce((n, x) => n + x.kurallar.length, 0)).toBe(SURE_KURALLARI.length);
  });
  it("narrows by the name or the legal basis and drops empty groups", () => {
    const g = kuralGruplari("istinaf");
    expect(g.every((x) => x.kurallar.every((k) => `${k.ad} ${k.dayanak}`.toLocaleLowerCase("tr").includes("istinaf")))).toBe(true);
    expect(g.map((x) => x.kanun)).toContain("HMK");
    expect(kuralGruplari("zzzz")).toEqual([]);
  });
});

describe("sureHesabi", () => {
  it("a blank day stays quiet", () => {
    expect(sureHesabi(ist(), "2026-11-25").durum).toBe("bos");
  });
  it("a day that cannot be read asks for GG.AA.YYYY", () => {
    const g = sureHesabi(ist({ gun: "abc" }), "2026-11-25");
    expect(g.durum).toBe("hata");
    expect(g.metin).toContain("GG.AA.YYYY");
  });
  it("gives the last day and the engine's arithmetic, one line each", () => {
    const g = sureHesabi(ist({ gun: "02.03.2026" }), "2026-03-02");
    expect(g.durum).toBe("tamam");
    expect(g.son).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
    expect(g.adimlar.length).toBeGreaterThan(1);
    expect(g.adimlar[0]).toContain("Tebliğ");
    expect(g.girdi?.kuralId).toBe("hmk_istinaf");
  });
  it("an electronic notice adds the fifth-day step", () => {
    const g = sureHesabi(ist({ gun: "02.03.2026", tebligat: "uets" }), "2026-03-02");
    expect(g.adimlar.some((a) => a.startsWith("UETS"))).toBe(true);
  });
  it("a rule with no fixed period asks for the number on the document", () => {
    const kesin = SURE_KURALLARI.find((k) => k.n === null);
    if (!kesin) return;
    expect(sureHesabi(ist({ kuralId: kesin.id, gun: "02.03.2026" }), "2026-03-02").durum).toBe("hata");
    expect(sureHesabi(ist({ kuralId: kesin.id, gun: "02.03.2026", n: "10" }), "2026-03-02").durum).toBe("tamam");
  });
});
