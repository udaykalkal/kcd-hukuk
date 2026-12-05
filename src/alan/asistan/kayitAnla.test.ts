import { describe, expect, it } from "vitest";
import { kayitAnla } from "./kayitAnla";

describe("2.35 Y3: kayitAnla amount, nearest year, yesterday, and narrow takvime exception", () => {
  it("keeps tutar and tarih for Tahsilat", () => {
    expect(kayitAnla("5000 TL tahsilat ekle", "2026-12-05")).toEqual({ kalem: "Tahsilat", tutar: "5000" });
    expect(kayitAnla("1 Aralık 5.000 TL tahsilat kaydet", "2026-12-05")).toEqual({
      kalem: "Tahsilat",
      tarih: "2026-12-01",
      tutar: "5.000",
    });
  });

  it("uses nearest occurrence to today for Masraf and Tahsilat; next occurrence for calendar items", () => {
    expect(kayitAnla("1 Aralık 500 TL harç masrafı ekle", "2026-12-05")).toEqual({
      kalem: "Masraf",
      tarih: "2026-12-01",
      tutar: "500",
      aciklama: "harç masrafı",
    });
    expect(kayitAnla("28 Aralık 500 TL harç masrafı ekle", "2027-01-05")?.tarih).toBe("2026-12-28");
    expect(kayitAnla("28 Aralık 5000 TL tahsilat ekle", "2027-01-05")?.tarih).toBe("2026-12-28");
    // hearings, deadlines, tasks, meetings keep next occurrence
    expect(kayitAnla("1 Aralık duruşma ekle", "2026-12-05")?.tarih).toBe("2027-12-01");
    expect(kayitAnla("1 Aralık görev ekle: ara", "2026-12-05")?.tarih).toBe("2027-12-01");
  });

  it("supports 'dün' as yesterday for Masraf and Tahsilat only", () => {
    expect(kayitAnla("dün 500 TL harç masrafı ekle", "2026-12-05")?.tarih).toBe("2026-12-04");
    expect(kayitAnla("dün 5000 TL tahsilat ekle", "2026-12-05")?.tarih).toBe("2026-12-04");
    expect(kayitAnla("dün duruşma ekle", "2026-12-05")?.tarih).toBeUndefined();
  });

  it("allows paper words only when ending with 'takvime ekle/kaydet' for calendar items with no paper target", () => {
    expect(kayitAnla("bilirkişi itiraz süresini takvime ekle", "2026-12-05")).toEqual({ kalem: "Süre" });
    expect(kayitAnla("karar duruşması takvime kaydet", "2026-12-05")).toEqual({ kalem: "Duruşma" });
  });

  it("keeps all six paper-editing sentences null", () => {
    const boslar = [
      "dava dilekçesine yargılama gideri ekle",
      "sonuç bölümüne tahsilat talebi ekle",
      "cevap dilekçesine zamanaşımı savunması ve ek süre talebi ekle",
      "ihtarnameye ödeme için süre ekle",
      "dilekçeye bilirkişi itiraz süresini takvime ekle",
      "itiraz süresi ekle",
    ];
    for (const c of boslar) {
      expect(kayitAnla(c, "2026-12-05"), c).toBeNull();
    }
  });

  it("reads a stated day of service without a year as the day nearest today, not next year's", () => {
    expect(kayitAnla("10 Aralık'ta tebliğ edildi süre ekle", "2026-12-15")?.tarih).toBe("2026-12-10");
    expect(kayitAnla("28 Aralık'ta tebliğ edildi süre ekle", "2027-01-05")?.tarih).toBe("2026-12-28");
    // a deadline that is not a service day keeps the next time the day comes
    expect(kayitAnla("10 Aralık cevap süresi ekle", "2026-12-15")?.tarih).toBe("2027-12-10");
  });
});
