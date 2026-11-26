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
import { ertelemeKosullari } from "../ceza/erteleme";
import { infazTarihleri, tekerrur } from "../ceza/infaz";
import { cezaZamanasimi, davaZamanasimi } from "../ceza/zamanasimi";
import { tahliyeSureleri } from "../kira/kira";
import { ihbar } from "../is/ihbar";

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
  it("kart: varsayılan Yargıtay yöntemi (ilk yıl iskontosuz); yıl sonu yöntemi seçilebilir; 'yöntemleri karşılaştır' iki sonucu yan yana gösterir", () => {
    const a = ok(form("destek", D));
    const b = ok(form("destek", { ...D, yontem: "ilk-yil" }));
    const y = ok(form("destek", { ...D, yontem: "yil-sonu" }));
    expect(a.deger.zarar).toBe(b.deger.zarar);
    expect(a.deger.zarar).toBeGreaterThan(y.deger.zarar as number);
    expect(a.satirlar.some((s) => s.ne.includes("İlk yıl iskontosuz"))).toBe(true);
    expect(y.satirlar.some((s) => s.ne.includes("Yıl sonu iskontosu"))).toBe(true);
    expect(uyar(a, "varsayılan yöntem Yargıtay")).toBe(true);
    const c = ok(form("destek", { ...D, karsilastir: "evet" }));
    const adlar = c.sonuc.kalemler?.map((x) => x.ad).join("|") ?? "";
    expect(adlar).toContain("Karşılaştırma: Yıl sonu iskontosu");
    expect(adlar).toContain("Karşılaştırma: İlk yıl iskontosuz");
    expect(c.deger.zarar).toBe(a.deger.zarar);
    expect(a.sonuc.kalemler?.some((x) => x.ad.startsWith("Karşılaştırma"))).toBe(false);
  });
  it("kart: sürekli iş göremezlikte de aynı varsayılan, seçim ve karşılaştırma var", () => {
    const S = { gelir: "40.000,00", maluliyet: "25", yas: "40", yasam: "38;38\n40;36\n60;20", aktifYas: "60", pasifOran: "100", artis: "10", iskonto: "10" };
    const a = ok(form("surekliisgoremezlik", S));
    const y = ok(form("surekliisgoremezlik", { ...S, yontem: "yil-sonu" }));
    const b = ok(form("surekliisgoremezlik", { ...S, yontem: "ilk-yil", karsilastir: "evet" }));
    expect(b.deger.zarar).toBe(a.deger.zarar);
    expect(a.deger.zarar).toBeGreaterThan(y.deger.zarar as number);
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

// ---- Owner's decisions by the facts (DEVIR-TELEFON §6A, 26.11.2026): each alternative stays visible as a note ----
const KARAR = "Karar (olgulara göre; avukat sonradan değiştirebilir)";
const gunNo = (iso: string): number => Math.round(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000);
const YIL = 360;
const tum = (h: Hesap): string => JSON.stringify(ok(h));

describe("6A.2 sigorta limiti: SEDDK metni esas, poliçe tarihi ve not durur", () => {
  const g = { zarar: k(600_000), karsiKusur: 100_000, limit: k(400_000), limitAdi: "Araç başına maddi hasar limiti", onceki: 0 as Kurus };
  it("'AVUKAT KARARI GEREKİR' kalktı; karar notu SEDDK'yı esas alır ve ikincil kaynağın farkını yazar", () => {
    const h = ok(sigortaLimiti({ ...g, policeTarihi: "2025-10-01" }));
    expect(h.uyarilar.some((u) => u.includes("AVUKAT KARARI GEREKİR"))).toBe(false);
    const u = h.uyarilar.find((x) => x.startsWith(KARAR)) ?? "";
    expect(u).toContain("SEDDK");
    expect(u).toContain("tüm poliçelere");
    expect(u).toContain("01.01.2026 sonrası");
    expect(h.deger.asan).toBe(k(200_000));
  });
});

describe("6A.3 zamanaşımı ve tekerrür: erken tarih ana, geç tarih not (suç günü ilk gün: CGK 2021/38 E., 2023/256 K.)", () => {
  const dz = (x: Partial<Parameters<typeof davaZamanasimi>[0]>) => davaZamanasimi({ baslangic: "2018-03-15", cins: "sureli", ustGun: 5 * YIL, yas: "yok", kesilmeler: [], durma: 0, ...x });
  it("rapor: 15.03.2018 + 8 yıl: güvenli son gün 14.03.2026; klasik okumayla 15.03.2026 notta", () => {
    const h = dz({});
    expect(ok(h).deger.dolum).toBe(gunNo("2026-03-14"));
    expect(ok(h).sonuc.buyuk).toBe("14.03.2026");
    expect(tum(h)).toContain("15.03.2026");
    expect(h.ok && h.uyarilar.some((u) => u.startsWith(KARAR) && u.includes("15.03.2026"))).toBe(true);
    expect(ok(dz({ kontrol: "2026-03-14" })).deger.doldu).toBe(0);
    expect(ok(dz({ kontrol: "2026-03-15" })).deger.doldu).toBe(1);
  });
  it("rapor: kesilmeli örnek 10.01.2015, üst sınır 7 yıl, kesilme 01.06.2019: güvenli 31.05.2034 (klasik 01.06.2034)", () => {
    const h = dz({ baslangic: "2015-01-10", ustGun: 7 * YIL, kesilmeler: ["2019-06-01"] });
    expect(ok(h).deger.dolum).toBe(gunNo("2034-05-31"));
    expect(tum(h)).toContain("01.06.2034");
  });
  it("ceza zamanaşımı: 31.01.2020 + 10 yıl: güvenli 30.01.2030, klasik 31.01.2030 notta", () => {
    const h = cezaZamanasimi({ baslangic: "2020-01-31", cins: "sureli", gun: 3 * YIL, yas: "yok" });
    expect(ok(h).deger.dolum).toBe(gunNo("2030-01-30"));
    expect(tum(h)).toContain("31.01.2030");
    expect(h.ok && h.uyarilar.some((u) => u.startsWith(KARAR))).toBe(true);
  });
  const baz = { oncekiKesinlesme: "2018-05-10", oncekiInfaz: "2019-05-10", oncekiGun: 6 * YIL, ayniTur: true, yeniSucYas: 30, yabanci: false };
  it("tekerrür 5 yıl: infaz 10.05.2019 → güvenli son gün 09.05.2024; 09.05 uygulanır, 10.05 uygulanmaz ama notta klasik okuma yazılı", () => {
    expect(ok(tekerrur({ ...baz, yeniSuc: "2024-05-09" })).deger.tekerrur).toBe(1);
    const sinir = tekerrur({ ...baz, yeniSuc: "2024-05-10" });
    expect(ok(sinir).deger.tekerrur).toBe(0);
    expect(tum(sinir)).toContain("klasik");
    expect(sinir.ok && sinir.uyarilar.some((u) => u.startsWith(KARAR))).toBe(true);
  });
  it("tekerrür 3 yıl: infaz 10.05.2019, 4 yıllık ceza → güvenli 09.05.2022", () => {
    expect(ok(tekerrur({ ...baz, oncekiGun: 4 * YIL, yeniSuc: "2022-05-09" })).deger.tekerrur).toBe(1);
    expect(ok(tekerrur({ ...baz, oncekiGun: 4 * YIL, yeniSuc: "2022-05-10" })).deger.tekerrur).toBe(0);
  });
});

describe("6A.4-7 tahliye, ihbar, infaz, erteleme: kural durur, karar notu görünür", () => {
  it("tahliye (TBK m.351): edinmeden altı ay; 'AVUKAT KARARI GEREKİR' yerine karar notu", () => {
    const h = ok(tahliyeSureleri({ tur: "yeni-malik", tarih: "2026-01-15", bildirim: "2026-02-01" }));
    expect(h.sonuc.buyuk).toBe("15.07.2026");
    expect(h.uyarilar.some((u) => u.includes("AVUKAT KARARI GEREKİR"))).toBe(false);
    const u = h.uyarilar.find((x) => x.startsWith(KARAR)) ?? "";
    expect(u).toContain("edinme");
    expect(u).toContain("bildirim");
  });
  it("ihbar: tam 1,5 yılda 6 hafta; uyarı karar notu ve Bakanlık SSS'yi (4 hafta) söyler", () => {
    const h = ok(ihbar({ giris: "2025-01-01", cikis: "2026-06-30", aylik: k(30_000), damga: 759 }));
    expect(h.sonuc.alt).toContain("6 haftalık");
    const u = h.uyarilar.find((x) => x.startsWith(KARAR)) ?? "";
    expect(u).toContain("6 hafta");
    expect(u).toContain("4 hafta");
  });
  it("infaz: geçici m.10/6 olan suçta iki tarih de gösterilir, karar notu başta", () => {
    const h = ok(infazTarihleri({ tur: "sureli", ceza: { yil: 10, ay: 0, gun: 0 }, baslangic: "2024-01-01", mahsup: 0, grup: "genel", sucTarihi: "2023-01-01", dsYil: 1 }));
    expect(typeof h.deger.ds).toBe("number");
    expect(typeof h.deger.ds3).toBe("number");
    expect(h.uyarilar.some((u) => u.startsWith(KARAR) && u.includes("iki tarih"))).toBe(true);
  });
  it("erteleme: 65 yaş tamamlanmış (>=65) kabul edilir: 3 yıllık ceza 65'te uygun, 64'te aşıyor; not karar notudur", () => {
    const g = { ceza: 3 * YIL, adliPara: false, oncekiMahkumiyet: false, oncekiKasitli: false, kanaat: true, zararGiderildi: true, haricSuc: false };
    expect(tum(ertelemeKosullari({ ...g, yas: 65 }))).toContain("→ uygun");
    expect(tum(ertelemeKosullari({ ...g, yas: 64 }))).toContain("→ aşıyor");
    const h = ok(ertelemeKosullari({ ...g, yas: 65 }));
    expect(h.uyarilar.some((u) => u.startsWith(KARAR) && u.includes("65 yaşını bitirmiş"))).toBe(true);
  });
});

describe("6A.8 UBGT: bordro türü seçimi (aylık +1 gün, günlük/saatlik +2 gün; varsayılan aylık)", () => {
  const f = { aylik: "33.030,00", gun: "0,5" };
  it("varsayılan aylık: 0,5 gün × 1 × günlük 1.101 = 550,50; günlük/saatlik: ×2 = 1.101,00", () => {
    expect(ok(form("ubgt", f)).deger.brut).toBe(k(550.5));
    expect(ok(form("ubgt", { ...f, ucretTuru: "aylik" })).deger.brut).toBe(k(550.5));
    expect(ok(form("ubgt", { ...f, ucretTuru: "gunluk" })).deger.brut).toBe(k(1101));
  });
  it("seçilmeyen türün sonucu notta yazılı", () => {
    expect(tum(form("ubgt", f))).toContain("günlük");
    expect(uyar(form("ubgt", f), KARAR)).toBe(true);
  });
});
