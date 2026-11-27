import { describe, expect, it } from "vitest";
import { adimMetni, hesapMi, SURE_KURALLARI, sureHesapla, type TebligTuru } from "./index";

/** The five days of an e-tebligat (UETS) belong only to a period that starts with service. */
const BASKA = ["hmk_tedbir_itiraz", "iik_sikayet", "iik_ihtiyati_haciz", "aym_bireysel", "ise_iade_dava"];
const IKISI = ["hmk_kesin", "iik_menfi_tespit", "iyuk_45_2", "iyuk_20a_ivedi", "iyuk_dava", "iyuk_vergi", "cmk_itiraz"];

function hesap(kuralId: string, tebligat: TebligTuru) {
  const s = sureHesapla({ kuralId, baslangic: "2026-11-02", tebligat, bugun: "2026-11-01", n: 7, birim: "gun" });
  if (!hesapMi(s)) throw new Error(s.kod);
  return s;
}

describe("the event a period starts with", () => {
  it("4857 m. 20/1: son tutanak 02.11.2026 gives 16.11.2026, also when UETS is passed", () => {
    for (const tur of ["fiziki", "uets"] as const) {
      const s = hesap("ise_iade_dava", tur);
      expect(s, tur).toMatchObject({ teblig: "2026-11-02", kanuni: "2026-11-16", guvenli: "2026-11-16" });
      expect(s.uyarilar.map((u) => u.kod)).not.toContain("uets_ulasma_gunu");
      expect(s.adimlar.map((a) => a.kod)).not.toContain("uets");
      expect(s.adimlar.map(adimMetni).join(" | ")).toContain("Son tutanak günü 02.11.2026");
      expect(s.adimlar.map(adimMetni).join(" | ")).not.toContain("Tebliğ");
    }
  });

  it("every rule states its starting event, and the classes are these", () => {
    for (const k of SURE_KURALLARI) expect(k.olay, k.id).toMatch(/gün/);
    expect(SURE_KURALLARI.filter((k) => k.baslar === "baska").map((k) => k.id)).toEqual(BASKA);
    expect(SURE_KURALLARI.filter((k) => k.baslar === "ikisi").map((k) => k.id)).toEqual(IKISI);
    expect(SURE_KURALLARI.filter((k) => k.baslar === "teblig")).toHaveLength(21);
  });

  it("a period that starts with another event never takes the UETS days", () => {
    for (const id of BASKA) expect(hesap(id, "uets"), id).toEqual(hesap(id, "fiziki"));
  });

  it("a period that starts with service, or may, still counts UETS from the fifth day", () => {
    for (const k of SURE_KURALLARI) {
      if (BASKA.includes(k.id)) continue;
      const s = hesap(k.id, "uets");
      expect(s.teblig, k.id).toBe("2026-11-07");
      expect(s.adimlar.map(adimMetni).join(" | "), k.id).toContain("Tebliğ 07.11.2026");
    }
  });
});
