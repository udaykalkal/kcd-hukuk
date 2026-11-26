// Fixes after the office-approval check (26.11.2026): iş (yıllık izin yer altı, işe iade, sendikal, mesai), destek / sürekli iş göremezlik
// iskonto yöntemi, sigorta limiti poliçe tarihi. Figures worked by hand in docs/devir/hesap-dogrulama/is-a.md and is-b.md.
import { describe, expect, it } from "vitest";
import type { Kurus } from "../../../cekirdek/para";
import { digerHesap } from "../digerIndeks";
import { isCezaHesabi } from "../isCezaIndeks";
import type { Cikti, Hesap } from "../isCezaKit";
import { rantDegeri } from "../is/destek";
import { iseIade } from "../is/iseIade";
import { fazlaMesai, tatilCalismasi } from "../is/mesai";
import { sendikal } from "../is/ozel";
import { yillikIzin } from "../is/izin";
import { sigortaLimiti } from "../tazminat/trafik";

const k = (tl: number): Kurus => Math.round(tl * 100) as Kurus;
function ok(h: Hesap | undefined): Cikti {
  if (!h) throw new Error("hesap yok");
  if (!h.ok) throw new Error(h.metin);
  return h;
}
const form = (id: string, g: Record<string, string>): Hesap => (isCezaHesabi(id) ?? digerHesap(id))?.hesapla(g) as Hesap;
const uyar = (h: Hesap, parca: string): boolean => ok(h).uyarilar.some((u) => u.includes(parca));

describe("yıllık izin: yer altında +4 gün (4857 m.53)", () => {
  const g = { giris: "2020-01-01", cikis: "2023-06-30", aylik: k(30_000), kullanilan: 0 };
  it("3 tam yıl × 14 gün = 42; yer altında 3 × 18 = 54", () => {
    expect(ok(yillikIzin(g)).deger.hak).toBe(42);
    expect(ok(yillikIzin({ ...g, yerAlti: true })).deger.hak).toBe(54);
  });
  it("kart: 'Yer altında çalıştı' evet olunca 54 gün; boşken 42", () => {
    const f = { giris: "2020-01-01", cikis: "2023-06-30", aylik: "30.000,00" };
    expect(ok(form("yillikizin", f)).deger.hak).toBe(42);
    expect(ok(form("yillikizin", { ...f, yerAlti: "evet" })).deger.hak).toBe(54);
  });
});

describe("işe iade, sendikal, mesai: uyarı ve atıf", () => {
  it("işe iade: 7036'dan beri dava tarihindeki ücret notu görünür", () => {
    expect(uyar(iseIade({ aylik: k(30_000), bosta: 4000, baslatilmadi: false, baslatmamaAy: 0 }), "dava tarihindeki ücret")).toBe(true);
  });
  it("sendikal tazminat m.25/4 atfı (25/5 değil)", () => {
    const h = ok(sendikal({ aylik: k(10_000), ay: 12_000, damga: 7_590 }));
    expect(h.dayanak.join(" ")).toContain("m.25/4");
    expect(h.dayanak.join(" ")).not.toContain("25/5");
    expect(h.satirlar.some((s) => s.kural === "6356 m.25/4")).toBe(true);
  });
  it("fazla mesai ve hafta tatili: aynı 7,5 saat iki kez sayılamaz uyarısı", () => {
    expect(uyar(fazlaMesai({ aylik: k(45_000), haftalikSaat: 7500, hafta: 4, aylikSaat: 225, zam: 50000 }), "2025/10180")).toBe(true);
    expect(uyar(tatilCalismasi({ aylik: k(30_000), gun1000: 1000, carpan: 1500, tur: "hafta", aciklama: "x" }), "2025/10180")).toBe(true);
  });
});

describe("destek ve sürekli iş göremezlik: iskonto yöntemi (Yargıtay 4. HD E.2023/5274 K.2025/15493)", () => {
  const baz = { yillik: k(120_000), aktifAy: 240, toplamAy: 240, pasifOran: 100_000, artis: 10_000, iskonto: 10_000 };
  it("120.000 yıllık, 20 yıl, artış = iskonto = %10: yıl sonu 2.181.818,18; ilk yıl iskontosuz 2.400.000,00", () => {
    expect(rantDegeri(baz)).toBe(k(2_181_818.18));
    expect(rantDegeri({ ...baz, ilkYilIskontosuz: true })).toBe(k(2_400_000));
  });
  it("faizsiz ve artışsız hesapta iki yöntem aynıdır; %3 iskontoda ilk yıl iskontosuz = yıl başı ödemeli rant (1.054.333,07)", () => {
    const b = { yillik: k(120_000), aktifAy: 120, toplamAy: 120, pasifOran: 100_000, artis: 0, iskonto: 0 };
    expect(rantDegeri({ ...b, ilkYilIskontosuz: true })).toBe(rantDegeri(b));
    expect(rantDegeri({ ...b, iskonto: 3000, ilkYilIskontosuz: true })).toBe(k(1_054_333.07));
  });
  const D = { gelir: "30.000,00", destekOrani: "20", olenYas: "40", destekYas: "38", yasam: "38;38\n40;36\n60;20", aktifYas: "60", pasifOran: "100", artis: "10", iskonto: "10" };
  it("kart: yöntem seçimi sonucu değiştirir; 'yöntemleri karşılaştır' iki sonucu yan yana gösterir", () => {
    const a = ok(form("destek", D));
    const b = ok(form("destek", { ...D, yontem: "ilk-yil" }));
    expect(b.deger.zarar).toBeGreaterThan(a.deger.zarar as number);
    const c = ok(form("destek", { ...D, karsilastir: "evet" }));
    const adlar = c.sonuc.kalemler?.map((x) => x.ad).join("|") ?? "";
    expect(adlar).toContain("Karşılaştırma: Yıl sonu iskontosu");
    expect(adlar).toContain("Karşılaştırma: İlk yıl iskontosuz");
    expect(c.deger.zarar).toBe(a.deger.zarar);
    expect(a.sonuc.kalemler?.some((x) => x.ad.startsWith("Karşılaştırma"))).toBe(false);
  });
  it("kart: sürekli iş göremezlikte de aynı seçim ve karşılaştırma var", () => {
    const S = { gelir: "40.000,00", maluliyet: "25", yas: "40", yasam: "38;38\n40;36\n60;20", aktifYas: "60", pasifOran: "100", artis: "10", iskonto: "10" };
    const a = ok(form("surekliisgoremezlik", S));
    const b = ok(form("surekliisgoremezlik", { ...S, yontem: "ilk-yil", karsilastir: "evet" }));
    expect(b.deger.zarar).toBeGreaterThan(a.deger.zarar as number);
    expect(b.sonuc.kalemler?.filter((x) => x.ad.startsWith("Karşılaştırma")).length).toBe(2);
  });
});

describe("sigorta limiti: poliçe tarihi ve çelişki uyarısı", () => {
  const g = { zarar: k(600_000), karsiKusur: 100_000, limit: k(400_000), limitAdi: "Araç başına maddi hasar limiti", onceki: 0 as Kurus };
  it("sonuç değişmez (aşan 200.000); SEDDK çelişkisi uyarısı her sonuçta görünür", () => {
    const h = ok(sigortaLimiti(g));
    expect(h.deger.asan).toBe(k(200_000));
    expect(uyar(h, "SEDDK")).toBe(true);
  });
  it("poliçe tarihi satırda görünür; 2026'dan önceki poliçede ayrıca işaretlenir", () => {
    const e = ok(sigortaLimiti({ ...g, policeTarihi: "2025-10-01" }));
    expect(e.satirlar.some((s) => s.ne.includes("01.10.2025") && s.ne.includes("2026 limiti uyarısına"))).toBe(true);
    const y = ok(sigortaLimiti({ ...g, policeTarihi: "2026-03-01" }));
    expect(y.satirlar.some((s) => s.ne.includes("01.03.2026") && !s.ne.includes("2026 limiti uyarısına"))).toBe(true);
  });
  it("kaza başına sakatlanma ve ölüm limiti düşük güven uyarısı taşır; kart tarihi okur", () => {
    expect(uyar(sigortaLimiti({ ...g, dusukGuven: true }), "düşük güven")).toBe(true);
    expect(uyar(sigortaLimiti(g), "düşük güven")).toBe(false);
    const h = ok(form("sigortalimiti", { limit: "kazaKisi", zarar: "600.000,00", kusur: "100", police: "2026-02-01", "l-kazaKisi": "400.000,00" }));
    expect(uyar(h, "düşük güven")).toBe(true);
    expect(h.satirlar.some((s) => s.ne.includes("01.02.2026"))).toBe(true);
  });
});
