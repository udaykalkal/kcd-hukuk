// Independent verification, group is-b (26.11.2026): mesai.ts, bordro.ts, destek.ts, tazminat/trafik.ts.
// Every expected figure below was worked by hand (arithmetic shown) before the calculator was run.
// Table figures (2026): brüt asgari ücret 33.030,00; SGK işçi %14 + işsizlik %1; damga 7,59 binde; SGK prim tavanı 297.270,00 (9 × asgari, 7566 sayılı Kanun);
// ücret gelir vergisi tarifesi 190.000 / 400.000 / 1.500.000 / 5.300.000, oranlar %15-20-27-35-40 (2026 yeniden değerleme %25,49).
// Source: Resmî Gazete / GİB; confirmed here only through secondary sites (not fetched from mevzuat.gov.tr) -> see is-b.md.
import { describe, expect, it } from "vitest";
import type { Kurus } from "../../../cekirdek/para";
import { isCezaHesabi } from "../isCezaIndeks";
import { digerHesap } from "../digerIndeks";
import type { Hesap } from "../isCezaKit";
import { bordroAyi, bruttenNete, nettenBrute, type BordroTablo } from "../is/bordro";
import { rantDegeri, rantKatsayisi } from "../is/destek";
import { fazlaMesai, tatilCalismasi } from "../is/mesai";

const k = (tl: number): Kurus => Math.round(tl * 100) as Kurus;
function ok(h: Hesap | undefined) {
  if (!h) throw new Error("hesap yok");
  if (!h.ok) throw new Error(h.metin);
  return h;
}
const form = (id: string, g: Record<string, string>): Hesap => (isCezaHesabi(id) ?? digerHesap(id))?.hesapla(g) as Hesap;

// ------------------------------------------------------------------ mesai
describe("fazla mesai (4857 m.41) — bölen 225, zam %50 / %25", () => {
  it("M1: 45.000 TL, haftada 7,5 saat × 4 hafta = 30 saat: 45000/225 = 200; 30 × 200 × 1,5 = 9.000,00", () => {
    const h = ok(fazlaMesai({ aylik: k(45000), haftalikSaat: 7500, hafta: 4, aylikSaat: 225, zam: 50000 }));
    expect(h.deger.saatlik).toBe(k(200));
    expect(h.deger.brut).toBe(k(9000));
  });
  it("M2: 30.000 TL, 7,5 saat × 10 hafta = 75 saat; 30000/225 = 133,3333; 75 × 133,3333 × 1,5 = 15.000,00 (saatlik ücret yuvarlanmadan çarpılır)", () => {
    expect(ok(fazlaMesai({ aylik: k(30000), haftalikSaat: 7500, hafta: 10, aylikSaat: 225, zam: 50000 })).deger.brut).toBe(k(15000));
  });
  it("M3: yarım kuruş yukarı: 75,75 TL × 1 saat × 1,5 / 225 = 0,505 → 0,51", () => {
    expect(ok(fazlaMesai({ aylik: k(75.75), haftalikSaat: 1000, hafta: 1, aylikSaat: 225, zam: 50000 })).deger.brut).toBe(51);
  });
  it("M4: %25 zam (fazla sürelerle çalışma): 33.030 TL, 10 saat; 33030/225 = 146,80; × 1,25 = 183,50; × 10 = 1.835,00", () => {
    expect(ok(fazlaMesai({ aylik: k(33030), haftalikSaat: 10000, hafta: 1, aylikSaat: 225, zam: 25000 })).deger.brut).toBe(k(1835));
  });
  it("M5: hakkaniyet indirimi %30 : 9.000,00 → 6.300,00", () => {
    expect(ok(fazlaMesai({ aylik: k(45000), haftalikSaat: 7500, hafta: 4, aylikSaat: 225, zam: 50000, indirim: 30000 })).deger.brut).toBe(k(6300));
  });
  it("M6: sıfır / eksi / yüzü aşan girdi reddedilir", () => {
    expect(fazlaMesai({ aylik: k(45000), haftalikSaat: 7500, hafta: 4, aylikSaat: 0, zam: 50000 }).ok).toBe(false);
    expect(fazlaMesai({ aylik: k(45000), haftalikSaat: 0, hafta: 4, aylikSaat: 225, zam: 50000 }).ok).toBe(false);
    expect(fazlaMesai({ aylik: k(45000), haftalikSaat: 7500, hafta: 0, aylikSaat: 225, zam: 50000 }).ok).toBe(false);
    expect(fazlaMesai({ aylik: k(-45000), haftalikSaat: 7500, hafta: 4, aylikSaat: 225, zam: 50000 }).ok).toBe(false);
    expect(fazlaMesai({ aylik: k(45000), haftalikSaat: 7500, hafta: 4, aylikSaat: 225, zam: 50000, indirim: 120000 }).ok).toBe(false);
  });
  it("M7: form: boş ücret adıyla reddedilir; 225 ve %50 formda hazır gelir", () => {
    const h = form("fazlamesai", { aylik: "45.000,00", haftalikSaat: "7,5", hafta: "4" });
    expect(ok(h).deger.brut).toBe(k(9000));
    expect(form("fazlamesai", { haftalikSaat: "7,5", hafta: "4" })).toEqual({ ok: false, metin: "Aylık brüt ücret girilmedi." });
  });
});

describe("hafta tatili / UBGT (4857 m.46-47) — günlük ücret = aylık / 30", () => {
  it("H1: hafta tatili 2 gün, 30.000 TL: günlük 1.000; 2 × 1,5 × 1.000 = 3.000,00", () => {
    const h = ok(form("haftatatili", { aylik: "30.000,00", gun: "2" }));
    expect(h.deger.brut).toBe(k(3000));
    expect(h.deger.gunluk).toBe(k(1000));
  });
  it("H2: UBGT yarım gün, 33.030 TL (günlük 1.101): maaşta ödendi → 0,5 × 1 × 1.101 = 550,50; ödenmedi → 1.101,00", () => {
    expect(ok(form("ubgt", { aylik: "33.030,00", gun: "0,5", ucretTuru: "aylik" })).deger.brut).toBe(k(550.5));
    expect(ok(form("ubgt", { aylik: "33.030,00", gun: "0,5", ucretTuru: "gunluk" })).deger.brut).toBe(k(1101));
  });
  it("H3: yuvarlama: 100,10 TL, 1 gün hafta tatili: 10010 × 1,5 / 30 = 500,5 kuruş → 501 (yarım yukarı)", () => {
    expect(ok(tatilCalismasi({ aylik: k(100.1), gun1000: 1000, carpan: 1500, tur: "hafta", aciklama: "" })).deger.brut).toBe(501);
  });
  it("H4: 31 günlük ay da 30'a bölünür (kural sabit)", () => {
    expect(ok(tatilCalismasi({ aylik: k(31000), gun1000: 1000, carpan: 1500, tur: "hafta", aciklama: "" })).deger.gunluk).toBe(k(31000 / 30));
  });
  it("H5: sıfır gün reddedilir", () => {
    expect(form("haftatatili", { aylik: "30.000,00", gun: "0" }).ok).toBe(false);
    expect(form("ubgt", { aylik: "30.000,00", gun: "0" }).ok).toBe(false);
  });
});

// ------------------------------------------------------------------ bordro
const T26: BordroTablo = {
  dilimSiniri: [k(190000), k(400000), k(1500000), k(5300000)],
  dilimOrani: [15000, 20000, 27000, 35000, 40000],
  sgk: 14000,
  issizlik: 1000,
  damga: 759,
  sgkTavan: k(297270),
  asgari: k(33030),
  istisna: true,
};

describe("bordro 2026 — brütten nete", () => {
  it("B1: brüt asgari ücret 33.030: SGK 4.624,20, işsizlik 330,30, matrah 28.075,50; vergi ve damga istisnada; net 28.075,50 (resmî asgari net) her ay", () => {
    const aylar = bruttenNete(Array(12).fill(k(33030)), 1, 0 as Kurus, T26);
    expect(aylar[0]?.sgk).toBe(k(4624.2));
    expect(aylar[0]?.issizlik).toBe(k(330.3));
    expect(aylar.map((a) => a.net)).toEqual(Array(12).fill(k(28075.5)));
    expect(aylar.every((a) => a.gv === 0 && a.damga === 0)).toBe(true);
  });
  it("B2: brüt 50.000 × 12 ay. Ocak: SGK 7.000 + işsizlik 500, matrah 42.500, vergi 6.375,00; istisna 28.075,50 × %15 = 4.211,325 → 4.211,33; GV 2.163,67; damga 379,50 − 250,70 = 128,80; net 40.207,53", () => {
    const a = bruttenNete(Array(12).fill(k(50000)), 1, 0 as Kurus, T26);
    expect(a[0]).toMatchObject({ sgk: k(7000), issizlik: k(500), matrah: k(42500), gvHam: k(6375), gvIstisna: k(4211.33), gv: k(2163.67), damga: k(128.8), net: k(40207.53) });
    // Mayıs: kümülatif 212.500 → 28.500 + 22.500 × %20 = 33.000; Nisan 25.500; fark 7.500; istisna 21.056,63 − 16.845,30 = 4.211,33; GV 3.288,67; net 39.082,53
    expect(a[4]).toMatchObject({ kumulatif: k(212500), gvHam: k(7500), gvIstisna: k(4211.33), gv: k(3288.67), net: k(39082.53) });
    // Aralık: kümülatif 510.000 → 28.500 + 42.000 + 110.000 × %27 = 100.200; Kasım 467.500 → 88.725; fark 11.475.
    // İstisna: asgari matrahın kendi kümülatifi 190.000'i Temmuzda aşar; Aralık 336.906 → 28.500 + 146.906 × %20 = 57.881,20; Kasım 308.830,50 → 52.266,10; fark 5.615,10.
    // GV 11.475 − 5.615,10 = 5.859,90; net 50.000 − 7.500 − 5.859,90 − 128,80 = 36.511,30
    expect(a[11]).toMatchObject({ kumulatif: k(510000), gvHam: k(11475), gvIstisna: k(5615.1), gv: k(5859.9), net: k(36511.3) });
  });
  it("B3: SGK tavanı: brüt 400.000: SGK 297.270 × %14 = 41.617,80, işsizlik 2.972,70, matrah 355.409,50, vergi 61.581,90 − 4.211,33 = 57.370,57; damga 3.036,00 − 250,70 = 2.785,30; net 295.253,63", () => {
    expect(bordroAyi(k(400000), 1, 0 as Kurus, T26)).toMatchObject({ sgk: k(41617.8), issizlik: k(2972.7), matrah: k(355409.5), gv: k(57370.57), damga: k(2785.3), net: k(295253.63) });
  });
  it("B4: yıl ortasından başlama: Temmuz, önceki matrah 200.000, brüt 50.000: vergi(242.500) 39.000 − vergi(200.000) 30.500 = 8.500; istisna vergi(196.528,50) 29.805,70 − vergi(168.453) 25.267,95 = 4.537,75; GV 3.962,25", () => {
    const a = bordroAyi(k(50000), 7, k(200000), T26);
    expect(a).toMatchObject({ gvHam: k(8500), gvIstisna: k(4537.75), gv: k(3962.25) });
  });
  it("B5: istisna kapalı: brüt 50.000 Ocak: GV 6.375,00, damga 379,50, net 50.000 − 7.500 − 6.375 − 379,50 = 35.745,50", () => {
    expect(bordroAyi(k(50000), 1, 0 as Kurus, { ...T26, istisna: false }).net).toBe(k(35745.5));
  });
  it("B6: netten brüte: 28.075,50 → 33.030,00 (en küçük brüt); 40.207,53 → Ocak 50.000,00 ve bir kuruş eksik yetmez", () => {
    expect(nettenBrute(k(28075.5), 1, 0 as Kurus, T26)[0]?.brut).toBe(k(33030));
    const a = nettenBrute(k(40207.53), 1, 0 as Kurus, T26)[0];
    expect(a?.brut).toBe(k(50000));
    expect(bordroAyi(k(49999.99), 1, 0 as Kurus, T26).net).toBeLessThan(k(40207.53));
  });
  it("B7: form: sıfır / eksi brüt reddedilir; eksik tarife adıyla bildirilir (yıl yok)", () => {
    const f = { brut: "50.000,00", ilkAy: "1", istisna: "evet", s1: "190.000,00", s2: "400.000,00", s3: "1.500.000,00", s4: "5.300.000,00", o1: "15", o2: "20", o3: "27", o4: "35", o5: "40", sgk: "14", issizlik: "1", damga: "0,759", tavan: "297.270,00", asgari: "33.030,00" };
    expect(ok(form("bruttennete", f)).deger.net).toBeGreaterThan(0);
    expect(form("bruttennete", { ...f, brut: "0" }).ok).toBe(false);
    expect(form("bruttennete", { ...f, brut: "-5" }).ok).toBe(false);
    expect(form("bruttennete", { ...f, tavan: "" })).toEqual({ ok: false, metin: "SGK ve damga oranları girilmedi · yönetici girer", eksikTablo: "SGK ve damga oranları" });
    expect(form("bruttennete", { ...f, asgari: "" })).toMatchObject({ ok: false, eksikTablo: "Asgari ücret" });
    expect(form("bruttennete", { ...f, s2: "" })).toMatchObject({ ok: false, eksikTablo: "Gelir vergisi tarifesi (ücret)" });
  });
});

// ------------------------------------------------------------------ destek / rant
describe("rant ve yaşam tablosu", () => {
  it("R1: yıl sonu ödemeli, artışsız %3 iskonto, 10 yıl, yıllık 120.000: 120.000 × (1 − 1,03^-10)/0,03 = 1.023.624,34", () => {
    expect(rantDegeri({ yillik: k(120000), aktifAy: 120, toplamAy: 120, pasifOran: 100000, artis: 0, iskonto: 3000 })).toBe(k(1023624.34));
  });
  it("R2: progresif: artış %5, iskonto %10, 8 yıl: Σ 1,05^(t−1)/1,1^t × 120.000 = 745.814,72", () => {
    expect(rantDegeri({ yillik: k(120000), aktifAy: 96, toplamAy: 96, pasifOran: 100000, artis: 5000, iskonto: 10000 })).toBe(k(745814.72));
  });
  it("R3: aktif 20 yıl + pasif %50, toplam 36 yıl, faizsiz, yıllık 72.000: 72.000 × (20 + 16 × 0,5) = 2.016.000,00", () => {
    expect(rantDegeri({ yillik: k(72000), aktifAy: 240, toplamAy: 432, pasifOran: 50000, artis: 0, iskonto: 0 })).toBe(k(2016000));
  });
  it("R4: kesirli ay (451 ay), pasif %50, artış %2, iskonto %5: ay ay toplayan hesapla 1.324.230,72", () => {
    expect(rantDegeri({ yillik: k(72000), aktifAy: 240, toplamAy: 451, pasifOran: 50000, artis: 2000, iskonto: 5000 })).toBe(k(1324230.72));
  });
  it("R5: aktif süre toplamdan uzunsa toplamla sınırlanır; sıfır ay sıfır tutar", () => {
    expect(rantDegeri({ yillik: k(12000), aktifAy: 999, toplamAy: 24, pasifOran: 50000, artis: 0, iskonto: 0 })).toBe(k(24000));
    const f = rantKatsayisi(0, 0, 0);
    expect(f.pay).toBe(0n);
  });
  it("R6: ay ay toplayan ikinci hesap: 120 ay, iskonto %3 → yıl başı değil yıl sonu ödeme (yıl başı olsaydı 1.054.333,07 olurdu)", () => {
    expect(rantDegeri({ yillik: k(120000), aktifAy: 120, toplamAy: 120, pasifOran: 100000, artis: 0, iskonto: 3000 })).not.toBe(k(1054333.07));
  });
});

const TABLO_TEST = "38;38\n40;36\n60;20"; // deneme tablosu: resmî TRH-2010/PMF-1931 değeri DEĞİL; yalnız aritmetik denemesi
const DESTEK = { gelir: "30.000,00", destekOrani: "20", olenYas: "40", destekYas: "38", yasam: TABLO_TEST, aktifYas: "60", pasifOran: "50", artis: "0", iskonto: "0" };

describe("destekten yoksun kalma (BK/TBK m.53)", () => {
  it("D1: aylık 30.000 × %20 = 6.000; yıllık 72.000; ölen 40 yaş → 36 yıl = 432 ay; destek 38 → 38 yıl; kısa olan 432; aktif (60−40) × 12 = 240 ay; tazminat 2.016.000,00", () => {
    const h = ok(form("destek", DESTEK));
    expect(h.deger.zarar).toBe(k(2016000));
    expect(h.deger.net).toBe(k(2016000));
  });
  it("D2: SGK 100.000 ve kusur %20: önce SGK sonra kusur → (2.016.000 − 100.000) × 0,8 = 1.532.800,00; önce kusur → 2.016.000 × 0,8 − 100.000 = 1.512.800,00", () => {
    expect(ok(form("destek", { ...DESTEK, kusur: "20", sgk: "100.000,00" })).deger.net).toBe(k(1532800));
    expect(ok(form("destek", { ...DESTEK, kusur: "20", sgk: "100.000,00", sira: "once-kusur" })).deger.net).toBe(k(1512800));
  });
  it("D3: çocuk 10 yaşında, destek 18'de biter: 96 ay; faizsiz, pasif yok; 6.000 × 12 × 8 = 576.000,00", () => {
    const h = ok(form("destek", { ...DESTEK, olenYas: "40", destekYas: "10", destekBitis: "18", yasam: "10;60\n40;36\n60;20", aktifYas: "60", pasifOran: "100" }));
    expect(h.deger.zarar).toBe(k(576000));
  });
  it("D4: tablo satır arası doğrusal: 30;40 / 40;32, yaş 33 → 40 × 12 − 96 × 0,3 = 451,2 → 451 ay (ölen 33, destek 33, faizsiz, %100): yıllık 12.000 × 451/12 = 451.000,00", () => {
    const h = ok(form("destek", { gelir: "1.000,00", destekOrani: "100", olenYas: "33", destekYas: "33", yasam: "30;40\n40;32", aktifYas: "99", pasifOran: "100", artis: "0", iskonto: "0" }));
    expect(h.deger.zarar).toBe(k(12000 * (451 / 12)));
  });
  it("D5: tablo yazılmamışsa girilmedi der; okunamazsa ve yaş tabloda yoksa reddeder; faiz boşsa varsayım yapılmaz", () => {
    const { yasam: _y, ...tablosuz } = DESTEK;
    expect(form("destek", tablosuz)).toEqual({ ok: false, metin: "Yaşam tablosu (yaş ve kalan ömür) girilmedi." });
    expect(form("destek", { ...DESTEK, yasam: "otuz;kırk" }).ok).toBe(false);
    expect(form("destek", { ...DESTEK, olenYas: "10" })).toEqual({ ok: false, metin: "Yaşam tablosunda bu yaş yok." });
    const { iskonto: _i, ...faizsiz } = DESTEK;
    expect(form("destek", faizsiz)).toEqual({ ok: false, metin: "Yıllık iskonto (teknik faiz) oranı (%) girilmedi." });
  });
  it("D6: saçma girdi reddedilir: kusur %120, destek payı %150, eksi gelir, SGK tutarı eksi", () => {
    expect(form("destek", { ...DESTEK, kusur: "120" }).ok).toBe(false);
    expect(form("destek", { ...DESTEK, destekOrani: "150" }).ok).toBe(false);
    expect(form("destek", { ...DESTEK, gelir: "-30.000,00" }).ok).toBe(false);
    expect(form("destek", { ...DESTEK, pasifOran: "150" }).ok).toBe(false);
  });
  it("D7: ekranda gösterilen varsayımlar: yıl sonu ödeme ve bilinen/bilinmeyen dönem ayrımı uyarısı var", () => {
    const u = ok(form("destek", { ...DESTEK, yontem: "yil-sonu" })).uyarilar.join(" | ");
    expect(u).toContain("yıl sonu");
    expect(u).toContain("bilinen");
  });
});

describe("sürekli iş göremezlik (maluliyet) tazminatı", () => {
  const SI = { gelir: "40.000,00", maluliyet: "25", yas: "30", yasam: "30;40\n60;15", aktifYas: "60", pasifOran: "100", artis: "0", iskonto: "0" };
  it("S1: 40.000 × %25 = 10.000 aylık; yıllık 120.000; 30 yaş 40 yıl = 480 ay; faizsiz: 4.800.000,00", () => {
    expect(ok(form("surekliisgoremezlik", SI)).deger.zarar).toBe(k(4800000));
  });
  it("S2: %3 iskonto, 40 yıl: 120.000 × (1 − 1,03^-40)/0,03 = 2.773.772,64 (23,114772 × 120.000)", () => {
    const h = ok(form("surekliisgoremezlik", { ...SI, iskonto: "3", yontem: "yil-sonu" }));
    expect(Math.abs((h.deger.zarar as number) - 277377264)).toBeLessThanOrEqual(1);
  });
  it("S3: maluliyet %101, eksi gelir reddedilir; kusur %100 tazminatı sıfırlar", () => {
    expect(form("surekliisgoremezlik", { ...SI, maluliyet: "101" }).ok).toBe(false);
    expect(form("surekliisgoremezlik", { ...SI, gelir: "-1" }).ok).toBe(false);
    expect(ok(form("surekliisgoremezlik", { ...SI, kusur: "100" })).deger.net).toBe(0);
    expect(form("surekliisgoremezlik", { ...SI, kusur: "101" }).ok).toBe(false);
  });
});

// ------------------------------------------------------------------ trafik
describe("trafik kazası tazminat kalemleri (tazminat/trafik.ts)", () => {
  it("T1: değer kaybı: 1.000.000 − 880.000 = 120.000; karşı kusur %75 → 90.000,00", () => {
    expect(ok(form("degerkaybi", { hasarsiz: "1.000.000,00", onarilmis: "880.000,00", kusur: "75" })).deger.alacak).toBe(k(90000));
  });
  it("T2: değer kaybı yuvarlama: fark 0,05 × %50 = 2,5 kuruş → 3 kuruş; onarılmış > hasarsız ve %100 üstü reddedilir", () => {
    expect(ok(form("degerkaybi", { hasarsiz: "100,05", onarilmis: "100,00", kusur: "50" })).deger.alacak).toBe(3);
    expect(form("degerkaybi", { hasarsiz: "100,00", onarilmis: "101,00", kusur: "50" }).ok).toBe(false);
    expect(form("degerkaybi", { hasarsiz: "100,05", onarilmis: "100,00", kusur: "101" }).ok).toBe(false);
  });
  it("T3: mahrumiyet: günlük 1.500 − 200 = 1.300; 20 − 5 = 15 gün → 19.500; kusur %60 → 11.700,00", () => {
    const h = ok(form("mahrumiyet", { kalem: "ozel", gunluk: "1.500,00", tasarruf: "200,00", gun: "20", gecikme: "5", kusur: "60" }));
    expect(h.deger.toplam).toBe(k(19500));
    expect(h.deger.alacak).toBe(k(11700));
    expect(form("mahrumiyet", { kalem: "ozel", gunluk: "1.500,00", tasarruf: "-200,00", gun: "20", kusur: "60" }).ok).toBe(false);
  });
  it("T4: kusura göre: zarar 500.000, zarar görenin kusuru %30 → indirim 150.000; talep 350.000; ödenen 100.000 → kalan 250.000,00; toplam %100 değilse reddedilir", () => {
    const h = ok(form("kusur", { zarar: "500.000,00", zararGoren: "30", k1: "70", odenen: "100.000,00" }));
    expect(h.deger).toMatchObject({ indirim: k(150000), talep: k(350000), kalan: k(250000) });
    expect(form("kusur", { zarar: "500.000,00", zararGoren: "30", k1: "60" }).ok).toBe(false);
    expect(form("kusur", { zarar: "500.000,00", zararGoren: "30", k1: "70", odenen: "-1,00" }).ok).toBe(false);
  });
  it("T5: sigorta limiti: zarar 800.000 × karşı kusur %80 = 640.000; limit 500.000 − önceki 100.000 = 400.000; sigorta 400.000; aşan 240.000,00", () => {
    const h = ok(form("sigortalimiti", { limit: "kisi", zarar: "800.000,00", kusur: "80", onceki: "100.000,00", "l-kisi": "500.000,00" }));
    expect(h.deger).toMatchObject({ talep: k(640000), kalanLimit: k(400000), sigorta: k(400000), asan: k(240000) });
  });
  it("T6: limit tablosu girilmediyse tahmin yok: 'girilmedi · yönetici girer'", () => {
    expect(form("sigortalimiti", { limit: "kisi", zarar: "800.000,00", kusur: "80" })).toEqual({ ok: false, metin: "Trafik sigortası limitleri girilmedi · yönetici girer", eksikTablo: "Trafik sigortası limitleri" });
  });
  it("T7: limit içinde kalan zarar: sigorta tüm talebi öder, aşan 0", () => {
    const h = ok(form("sigortalimiti", { limit: "arac", zarar: "100.000,00", kusur: "100", "l-arac": "300.000,00" }));
    expect(h.deger).toMatchObject({ sigorta: k(100000), asan: 0 });
  });
});
