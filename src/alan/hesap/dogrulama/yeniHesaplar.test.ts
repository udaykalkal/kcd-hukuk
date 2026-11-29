import { describe, expect, it } from "vitest";
import { sgkRucu } from "../is/sgkRucu";
import { payDevri } from "../ticaret/payDevri";
const sgk = { psd: "100.000", kusur: "40", zarar: "80.000", odeme: "10.000", tahsil: "1.000" };
const satis = {
  tur: "limited",
  alisGun: "2022-06-01",
  satisGun: "2026-06-01",
  alis: "100.000",
  satis: "200.000",
  onceEndeks: "100",
  sonEndeks: "110",
  istisna: "10.000",
  onceMatrah: "95.000",
  yilTeyit: "evet",
  s1: "100.000",
  s2: "200.000",
  s3: "300.000",
  s4: "400.000",
  o1: "10",
  o2: "20",
  o3: "30",
  o4: "40",
  o5: "50",
};
describe("SGK ve pay devri · sentetik kabul örnekleri", () => {
  it.each([
    ["isveren", 3500000],
    ["ucuncu", 2300000],
    ["ilam", 1900000],
  ])("%s için kalan anapara", (yol, kalan) => {
    const r = sgkRucu.hesapla({ ...sgk, yol: String(yol), hukum: "20.000" });
    expect(r.ok && r.deger.kalan).toBe(kalan);
  });
  it("requires the employer ceiling and rejects excess allocation", () => {
    expect(sgkRucu.hesapla({ ...sgk, yol: "isveren", zarar: "" }).ok).toBe(false);
    expect(sgkRucu.hesapla({ ...sgk, yol: "ucuncu", kusur: "101" }).ok).toBe(false);
  });
  it("indexes at exactly ten percent and calculates marginal income tax", () => {
    const r = payDevri.hesapla(satis);
    expect(r.ok && r.deger.matrah).toBe(8000000);
    expect(r.ok && r.deger.vergi).toBe(1550000);
    const alt = payDevri.hesapla({ ...satis, sonEndeks: "109,999" });
    expect(alt.ok && alt.deger.matrah).toBe(9000000);
  });
  it("applies the share-certificate holding exemption only after the anniversary", () => {
    const g = { ...satis, tur: "senet", satisGun: "2024-06-01" };
    const exact = payDevri.hesapla(g);
    expect(exact.ok && exact.deger.matrah).toBe(9000000);
    const sonrasi = payDevri.hesapla({ ...g, satisGun: "2024-06-02", islem: "350" });
    expect(sonrasi.ok && sonrasi.deger.toplam).toBe(35000);
  });
  it("withholds tax until the chosen tariff year is confirmed", () => {
    expect(payDevri.hesapla({ ...satis, yilTeyit: "hayir" }).ok).toBe(false);
    expect(payDevri.hesapla({ ...satis, o5: "" }).ok).toBe(false);
    expect(payDevri.hesapla({ ...satis, tur: "ozel", belgeHarc: "" }).ok).toBe(false);
  });
});
