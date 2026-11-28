import { describe, expect, it } from "vitest";
import type { Kurus } from "../../../cekirdek/para";
import { IS_CEZA_HESAPLARI, isCezaHesabi } from "../isCezaIndeks";
import { ayEkle, gunEkle, gunFarki, sureHesapla, type Cikti, type Hesap } from "../isCezaKit";
import { bordroAyi, bruttenNete, gelirVergisi, nettenBrute, type BordroTablo } from "./bordro";
import { kalanOmurAy, rantDegeri, rantKatsayisi, yasamTablosuOku } from "./destek";
import { fazlaMesai, tatilCalismasi } from "./mesai";
import { giydirilmis } from "./giydirilmis";
import { ihbar, ihbarHafta } from "./ihbar";
import { iseIade } from "./iseIade";
import { izinGunu, yillikIzin } from "./izin";
import { kidem } from "./kidem";
import { ayrimcilik, kotuNiyet, sendikal } from "./ozel";

const k = (tl: number): Kurus => Math.round(tl * 100) as Kurus;
function ok(h: Hesap): Cikti {
  if (!h.ok) throw new Error(h.metin);
  return h;
}
const d = (h: Hesap, ad: string): number => ok(h).deger[ad] as number;

describe("tarih kiti", () => {
  it("süreyi yıl, ay ve gün olarak, iki ucu dahil verir; tanım özellikleriyle bağımsız denetlenir", () => {
    const ciftler: [string, string][] = [["2015-03-01", "2026-02-28"], ["2018-01-15", "2025-09-20"], ["2020-01-31", "2020-03-30"], ["2019-02-28", "2024-02-29"], ["2020-02-29", "2021-02-28"]];
    for (const [b, c] of ciftler) {
      const s = sureHesapla(b, c);
      const son = gunEkle(c, 1);
      expect(gunEkle(ayEkle(b, s.toplamAy), s.gun)).toBe(son);
      expect(ayEkle(b, s.toplamAy + 1) > son).toBe(true);
      expect(ayEkle(b, s.toplamAy) <= son).toBe(true);
      expect(s.yil * 12 + s.ay).toBe(s.toplamAy);
    }
    expect(sureHesapla("2015-03-01", "2026-02-28")).toMatchObject({ yil: 11, ay: 0, gun: 0 });
    expect(sureHesapla("2018-01-15", "2025-09-20")).toMatchObject({ yil: 7, ay: 8, gun: 6 });
    expect(gunFarki("2024-02-28", "2024-03-01")).toBe(2);
  });
});

describe("giydirilmiş ücret", () => {
  it("çıplak ücret ve düzenli ödemeleri toplar; yıllık ödeme onikide biridir", () => {
    const h = giydirilmis({ ciplak: k(30000), yol: k(1500), yemek: k(2400), yillik: k(36000) });
    expect(d(h, "aylik")).toBe(k(30000 + 1500 + 2400 + 36000 / 12));
    expect(d(h, "gunluk")).toBe(k(36900 / 30));
  });
  it("onikiye bölmeyi bir kez yuvarlar", () => {
    expect(d(giydirilmis({ ciplak: k(10000), yillik: k(1000) }), "aylik")).toBe(Math.round((10000 + 1000 / 12) * 100));
  });
  it("yalnız çıplak ücretle günlük ücret otuza bölünür", () => {
    expect(d(giydirilmis({ ciplak: k(20000) }), "gunluk")).toBe(k(20000 / 30));
  });
});

const TAVAN = k(53919.68); // deneme verisi: hesabın girdisi, bir tablo değeri değil
const DAMGA = 759;

describe("kıdem tazminatı", () => {
  it("tam yıllar, tavanın altında: ücret × yıl", () => {
    const h = kidem({ giris: "2015-03-01", cikis: "2026-02-28", aylik: k(30000), tavan: TAVAN, damga: DAMGA });
    expect(d(h, "brut")).toBe(k(330000));
    expect(d(h, "damga")).toBe(Math.round(330000 * 0.00759 * 100));
    expect(d(h, "net")).toBe(d(h, "brut") - d(h, "damga"));
  });
  it("tavan uygulanır", () => {
    const h = kidem({ giris: "2015-03-01", cikis: "2026-02-28", aylik: k(80000), tavan: TAVAN, damga: DAMGA });
    expect(d(h, "brut")).toBe(Math.round(53919.68 * 11 * 100));
    expect(ok(h).uyarilar[0]).toContain("tavan");
  });
  it("yıl, ay ve gün kesirleri (ay ÷ 12, gün ÷ 365) bağımsız hesapla aynıdır", () => {
    const h = kidem({ giris: "2018-01-15", cikis: "2025-09-20", aylik: k(25000), tavan: TAVAN, damga: DAMGA });
    const beklenen = 25000 * (7 + 8 / 12 + 6 / 365);
    expect(Math.abs(d(h, "brut") - beklenen * 100)).toBeLessThan(1);
  });
  it("bir yıldan az çalışmada hak doğmaz, ters tarih reddedilir", () => {
    expect(kidem({ giris: "2025-03-01", cikis: "2025-12-31", aylik: k(30000), tavan: TAVAN, damga: DAMGA }).ok).toBe(false);
    expect(kidem({ giris: "2025-03-01", cikis: "2024-12-31", aylik: k(30000), tavan: TAVAN, damga: DAMGA }).ok).toBe(false);
  });
});

describe("ihbar tazminatı", () => {
  it("süre dilimleri 2, 4, 6 ve 8 hafta", () => {
    expect(ihbarHafta("2020-01-01", "2020-03-31")).toBe(2);
    expect(ihbarHafta("2020-01-01", "2020-06-30")).toBe(4);
    expect(ihbarHafta("2020-01-01", "2021-06-30")).toBe(6);
    expect(ihbarHafta("2020-01-01", "2022-06-30")).toBe(6);
    expect(ihbarHafta("2020-01-01", "2022-12-31")).toBe(6); // tam 3 yıl: "üç yıldan fazla" değil
    expect(ihbarHafta("2020-01-01", "2023-01-01")).toBe(8);
    expect(ihbarHafta("2015-01-01", "2026-06-30")).toBe(8);
  });
  it("yedi yıl: sekiz hafta = 56 gün; günlük × gün ile bağımsız aynıdır", () => {
    const h = ihbar({ giris: "2019-01-01", cikis: "2026-06-30", aylik: k(30000), damga: DAMGA });
    expect(d(h, "gun")).toBe(56);
    expect(d(h, "brut")).toBe(k((30000 / 30) * 56));
    expect(d(h, "net")).toBe(d(h, "brut") - d(h, "damga"));
  });
  it("sözleşmedeki uzun süre esas alınır; gelir vergisi dilimi yazılırsa düşülür", () => {
    const h = ihbar({ giris: "2019-01-01", cikis: "2026-06-30", aylik: k(30000), damga: DAMGA, sozlesmeHafta: 10, gv: 15000 });
    expect(d(h, "hafta")).toBe(10);
    expect(d(h, "gv")).toBe(Math.round(k(30000 / 30) * 70 * 0.15));
  });
});

describe("kötü niyet, ayrımcılık ve sendikal tazminat", () => {
  it("kötü niyet tazminatı ihbar tazminatının üç katıdır", () => {
    const i = ihbar({ giris: "2019-01-01", cikis: "2026-06-30", aylik: k(30000), damga: DAMGA });
    expect(d(kotuNiyet({ giris: "2019-01-01", cikis: "2026-06-30", aylik: k(30000), damga: DAMGA }), "brut")).toBe(3 * d(i, "brut"));
  });
  it("tam bir buçuk yılda kötü niyet tazminatı da ihbar süresi sınırını uyarır", () => {
    const uyari = (cikis: string): string => ok(kotuNiyet({ giris: "2024-01-01", cikis, aylik: k(30000), damga: DAMGA })).uyarilar.join(" ");
    expect(uyari("2025-06-30")).toMatch(/tam bir buçuk yıl/);
    expect(uyari("2025-07-01")).not.toMatch(/tam bir buçuk yıl/);
  });
  it("ayrımcılık en çok dört ay", () => {
    expect(d(ayrimcilik({ aylik: k(20000), ay: 3500, damga: DAMGA }), "tazminat")).toBe(k(70000));
    expect(ayrimcilik({ aylik: k(20000), ay: 5000, damga: DAMGA }).ok).toBe(false);
    expect(d(ayrimcilik({ aylik: k(20000), ay: 4000, yoksun: k(5000), damga: DAMGA }), "yoksun")).toBe(k(5000));
  });
  it("sendikal tazminat bir yıldan az olamaz", () => {
    expect(sendikal({ aylik: k(20000), ay: 11000, damga: DAMGA }).ok).toBe(false);
    expect(d(sendikal({ aylik: k(20000), ay: 12000, damga: DAMGA }), "tazminat")).toBe(k(240000));
    expect(d(sendikal({ aylik: k(20000), ay: 15500, damga: DAMGA }), "tazminat")).toBe(k(310000));
  });
});

describe("fazla mesai, hafta tatili ve genel tatil", () => {
  const g = { aylik: k(30000), haftalikSaat: 10000, hafta: 52, aylikSaat: 225, zam: 50000 };
  it("haftada 10 saat × 52 hafta, yüzde 50 zamlı", () => {
    expect(d(fazlaMesai(g), "brut")).toBe(k(104000));
  });
  it("hafta hafta toplayan bağımsız döngüyle aynıdır", () => {
    let t = 0;
    for (let i = 0; i < 52; i++) t += 10 * (30000 / 225) * 1.5;
    expect(Math.abs(d(fazlaMesai(g), "brut") - t * 100)).toBeLessThanOrEqual(1);
  });
  it("yüzde 25 zam ve hakkaniyet indirimi", () => {
    expect(d(fazlaMesai({ ...g, zam: 25000 }), "brut")).toBe(Math.round(((30000 * 520 * 1.25) / 225) * 100));
    expect(d(fazlaMesai({ ...g, indirim: 30000 }), "brut")).toBe(k(104000 * 0.7));
  });
  it("kesirli saat ve aylık saat sıfır", () => {
    expect(d(fazlaMesai({ ...g, haftalikSaat: 7500, hafta: 4 }), "brut")).toBe(k((30000 / 225) * 30 * 1.5));
    expect(fazlaMesai({ ...g, aylikSaat: 0 }).ok).toBe(false);
  });
  it("hafta tatili: gün × günlük × 1,5; genel tatil: ücret ödendiyse ek bir gün, ödenmediyse iki gün", () => {
    expect(d(tatilCalismasi({ aylik: k(30000), gun1000: 4000, carpan: 1500, tur: "hafta", aciklama: "x" }), "brut")).toBe(k(6000));
    expect(d(tatilCalismasi({ aylik: k(30000), gun1000: 3000, carpan: 1000, tur: "ubgt", aciklama: "x" }), "brut")).toBe(k(3000));
    expect(d(tatilCalismasi({ aylik: k(30000), gun1000: 3000, carpan: 2000, tur: "ubgt", aciklama: "x" }), "brut")).toBe(k(6000));
    expect(d(tatilCalismasi({ aylik: k(30000), gun1000: 500, carpan: 1000, tur: "ubgt", aciklama: "x" }), "brut")).toBe(k(500));
  });
});

describe("yıllık izin", () => {
  it("hizmet yılına göre 14, 20 ve 26 gün", () => {
    expect([1, 5, 6, 14, 15, 30].map(izinGunu)).toEqual([14, 14, 20, 20, 26, 26]);
  });
  it("on bir yıl: 70 + 120 gün; kullanılan düşülür", () => {
    const h = yillikIzin({ giris: "2015-01-01", cikis: "2025-12-31", aylik: k(30000), kullanilan: 150 });
    expect(d(h, "hak")).toBe(190);
    expect(d(h, "kalan")).toBe(40);
    expect(d(h, "brut")).toBe(k(40000));
  });
  it("on sekiz yaşından küçük ve elli yaşından büyükte en az yirmi gün", () => {
    const h = yillikIzin({ giris: "2017-01-01", cikis: "2019-12-31", aylik: k(30000), kullanilan: 0, dogum: "2000-06-01" });
    expect(d(h, "hak")).toBe(20 + 20 + 14); // 2. izin hakkı günü 18 yaşında: "onsekiz ve daha küçük" dahil
    const yasli = yillikIzin({ giris: "2020-01-01", cikis: "2021-12-31", aylik: k(30000), kullanilan: 0, dogum: "1970-01-01" });
    expect(d(yasli, "hak")).toBe(40);
  });
  it("bir yıldan az çalışana izin hakkı doğmaz; kullanılan fazlaysa sıfır", () => {
    expect(yillikIzin({ giris: "2025-06-01", cikis: "2025-12-31", aylik: k(30000), kullanilan: 0 }).ok).toBe(false);
    expect(d(yillikIzin({ giris: "2020-01-01", cikis: "2021-12-31", aylik: k(30000), kullanilan: 99 }), "kalan")).toBe(0);
  });
});

// Deneme tarifesi: 2025 yılı tarifesinin biçimini taşıyan girdi. Resmî tablo değeri değildir; hesap tabloya girilen değerle çalışır.
const TABLO: BordroTablo = {
  dilimSiniri: [k(158000), k(330000), k(800000), k(4300000)],
  dilimOrani: [15000, 20000, 27000, 35000, 40000],
  sgk: 14000,
  issizlik: 1000,
  damga: 759,
  sgkTavan: k(195041.4),
  asgari: k(26005.5),
  istisna: true,
};

describe("bordro", () => {
  it("gelir vergisi dilimleri bağımsız dilim döngüsüyle aynıdır", () => {
    const bagimsiz = (m: number): number => {
      const sinir = [158000, 330000, 800000, 4300000, Infinity];
      const oran = [0.15, 0.2, 0.27, 0.35, 0.4];
      let t = 0;
      let onceki = 0;
      sinir.forEach((s, i) => {
        if (m > onceki) t += (Math.min(m, s) - onceki) * (oran[i] as number);
        onceki = s;
      });
      return t;
    };
    for (const m of [10000, 158000, 200000, 330000.5, 900000, 5000000]) expect(Math.abs(gelirVergisi(k(m), TABLO) - bagimsiz(m) * 100)).toBeLessThanOrEqual(1);
  });
  it("brüt asgari ücretin neti her ay aynıdır (okul örneği: 26.005,50 → 22.104,67)", () => {
    const aylar = bruttenNete(Array(12).fill(k(26005.5)), 1, 0 as Kurus, TABLO);
    expect(aylar.map((a) => a.net)).toEqual(Array(12).fill(2210467));
    expect(aylar[0]?.sgk).toBe(364077);
    expect(aylar[0]?.issizlik).toBe(26006);
    expect(aylar.every((a) => a.gv === 0 && a.damga === 0)).toBe(true);
  });
  it("yüz bin liralık brüt: yıl boyu bağımsız kümülatif hesapla aynıdır", () => {
    const aylar = bruttenNete(Array(12).fill(k(100000)), 1, 0 as Kurus, TABLO);
    const yuvarla = (x: number) => Math.round(x * 100) / 100;
    const asgariMatrah = 26005.5 - 3640.77 - 260.06;
    const vergi = (m: number) => {
      const s = [158000, 330000, 800000, 4300000, Infinity];
      const o = [0.15, 0.2, 0.27, 0.35, 0.4];
      let t = 0;
      let a = 0;
      s.forEach((u, i) => {
        if (m > a) t += (Math.min(m, u) - a) * (o[i] as number);
        a = u;
      });
      return yuvarla(t);
    };
    const sgk = 14000;
    const issiz = 1000;
    let kum = 0;
    aylar.forEach((a, i) => {
      const matrah = 100000 - yuvarla(100000 * 0.14) - yuvarla(100000 * 0.01);
      const onceki = kum;
      kum += matrah;
      const gv = Math.max(0, yuvarla(vergi(kum) - vergi(onceki)) - yuvarla(vergi((i + 1) * asgariMatrah) - vergi(i * asgariMatrah)));
      const damga = yuvarla(100000 * 0.00759) - yuvarla(26005.5 * 0.00759);
      expect(Math.abs(a.gv - gv * 100)).toBeLessThanOrEqual(1);
      expect(Math.abs(a.damga - damga * 100)).toBeLessThanOrEqual(1);
      expect(a.matrah).toBe(Math.round(matrah * 100));
    });
    void sgk;
    void issiz;
    expect(aylar[0]?.net).toBeGreaterThan(aylar[11]?.net ?? 0);
  });
  it("SGK tavanı aşan brütte prim tavandan alınır; istisna kapalıyken vergi tam çıkar", () => {
    const a = bordroAyi(k(300000), 1, 0 as Kurus, TABLO);
    expect(a.sgk).toBe(Math.round(195041.4 * 0.14 * 100));
    const b = bordroAyi(k(26005.5), 1, 0 as Kurus, { ...TABLO, istisna: false });
    expect(b.gv).toBeGreaterThan(0);
  });
  it("netten brüte: her ay istenen net elde edilir ve bir kuruş eksiği yetmez", () => {
    const aylar = nettenBrute(k(60000), 1, 0 as Kurus, TABLO);
    expect(aylar).toHaveLength(12);
    let kum = 0 as Kurus;
    for (const a of aylar) {
      expect(a.net).toBeGreaterThanOrEqual(k(60000));
      expect(a.net - k(60000)).toBeLessThanOrEqual(1);
      expect(bordroAyi((a.brut - 1) as Kurus, a.ay, kum, TABLO).net).toBeLessThan(k(60000));
      kum = a.kumulatif;
    }
  });
});

describe("işe iade", () => {
  it("boşta geçen süre en çok dört ay, işe başlatmama tazminatı dört ile sekiz ay", () => {
    const h = iseIade({ aylik: k(30000), bosta: 5000, baslatilmadi: true, baslatmamaAy: 5000 });
    expect(d(h, "bosta")).toBe(k(120000));
    expect(d(h, "tazminat")).toBe(k(150000));
    expect(d(h, "toplam")).toBe(k(270000));
  });
  it("işçi işe başlatıldıysa tazminat yok; dokuz ay reddedilir; kesirli ay", () => {
    expect(d(iseIade({ aylik: k(30000), bosta: 2500, baslatilmadi: false, baslatmamaAy: 0 }), "toplam")).toBe(k(75000));
    expect(iseIade({ aylik: k(30000), bosta: 2000, baslatilmadi: true, baslatmamaAy: 9000 }).ok).toBe(false);
    expect(iseIade({ aylik: k(30000), bosta: 2000, baslatilmadi: true, baslatmamaAy: 3000 }).ok).toBe(false);
  });
  it("diğer haklar boşta geçen süreye eklenir ve damga vergisi gösterilir", () => {
    const h = iseIade({ aylik: k(30000), bosta: 4000, digerAylik: k(2000), baslatilmadi: false, baslatmamaAy: 0, damga: 759 });
    expect(d(h, "bosta")).toBe(k(128000));
    expect(ok(h).sonuc.kalemler?.some((x) => x.ad.startsWith("Damga"))).toBe(true);
  });
});

describe("rant ve yaşam tablosu", () => {
  it("faizsiz ve artışsız katsayı ay ÷ 12'dir", () => {
    const f = rantKatsayisi(126, 0, 0);
    expect(Number((f.pay * 1000000n) / f.payda) / 1000000).toBeCloseTo(10.5, 6);
  });
  it("yıllık değer: faiz yokken ay sayısı kadar", () => {
    expect(rantDegeri({ yillik: k(120000), aktifAy: 120, toplamAy: 120, pasifOran: 100000, artis: 0, iskonto: 0 })).toBe(k(1200000));
    expect(rantDegeri({ yillik: k(120000), aktifAy: 120, toplamAy: 126, pasifOran: 100000, artis: 0, iskonto: 0 })).toBe(k(1260000));
  });
  it("pasif dönem yarıya iner", () => {
    expect(rantDegeri({ yillik: k(120000), aktifAy: 60, toplamAy: 120, pasifOran: 50000, artis: 0, iskonto: 0 })).toBe(k(900000));
  });
  it("yüzde 5 iskonto, on yıl: yıllık ödemeli bağımsız formülle aynıdır", () => {
    const bagimsiz = ((1 - 1.05 ** -10) / 0.05) * 120000;
    expect(Math.abs(rantDegeri({ yillik: k(120000), aktifAy: 120, toplamAy: 120, pasifOran: 100000, artis: 0, iskonto: 5000 }) - bagimsiz * 100)).toBeLessThanOrEqual(1);
  });
  it("artış ve iskonto eşitse on yıl, on bölü bir buçuk", () => {
    expect(Math.abs(rantDegeri({ yillik: k(120000), aktifAy: 120, toplamAy: 120, pasifOran: 100000, artis: 10000, iskonto: 10000 }) - (120000 * 10 / 1.1) * 100)).toBeLessThanOrEqual(1);
  });
  it("yıl yıl toplayan döngüyle, artış ve iskonto birlikte, kesirli son yıl dahil", () => {
    let t = 0;
    for (let y = 1; y <= 7; y++) t += (120000 * 1.07 ** (y - 1)) / 1.03 ** y;
    t += 0.5 * ((120000 * 1.07 ** 7) / 1.03 ** 8);
    expect(Math.abs(rantDegeri({ yillik: k(120000), aktifAy: 90, toplamAy: 90, pasifOran: 100000, artis: 7000, iskonto: 3000 }) - t * 100)).toBeLessThanOrEqual(2);
  });
  it("yaşam tablosu okunur, satır arası doğrusal bulunur", () => {
    const tablo = yasamTablosuOku("30;45,2\n35 40,6\n\n40;36");
    expect(tablo).not.toBeNull();
    expect(kalanOmurAy(tablo ?? [], 35)).toBe(487);
    expect(kalanOmurAy(tablo ?? [], 33)).toBe(Math.round(542 + ((487 - 542) * 3) / 5));
    expect(kalanOmurAy(tablo ?? [], 29)).toBeNull();
    expect(yasamTablosuOku("otuz;kırk")).toBeNull();
  });
});

describe("hesap tanımları: form alanlarıyla uçtan uca", () => {
  it("her hesabın benzersiz kimliği ve ofis onayı bekleyen etiketi vardır", () => {
    const idler = IS_CEZA_HESAPLARI.map((h) => h.id);
    expect(new Set(idler).size).toBe(idler.length);
    expect(isCezaHesabi("kidem")?.ad).toBe("Kıdem tazminatı");
  });
  it("kıdem formu: tavan tablosu girilmediyse adını söyler ve tahmin etmez", () => {
    const h = isCezaHesabi("kidem")?.hesapla({ giris: "2015-03-01", cikis: "2026-02-28", aylik: "30.000,00", damga: "0,759" });
    expect(h).toEqual({ ok: false, metin: "Kıdem tazminatı tavanı 28.02.2026 girilmedi · yönetici girer", eksikTablo: "Kıdem tazminatı tavanı" });
  });
  it("kıdem formu: değerler yazılınca sonuç verir; okunamayan değer adıyla bildirilir", () => {
    const tam = { giris: "2015-03-01", cikis: "2026-02-28", aylik: "30.000,00", tavan: "53.919,68", damga: "0,759", tavanOnay: "evet" };
    const h = ok(isCezaHesabi("kidem")?.hesapla(tam) as Hesap);
    expect(h.deger.brut).toBe(k(330000));
    const kotu = isCezaHesabi("kidem")?.hesapla({ ...tam, aylik: "otuz" });
    expect(kotu).toEqual({ ok: false, metin: "Aylık giydirilmiş brüt ücret okunamadı." });
  });
  it("brütten nete formu: tablo değerleri tam olmadan çalışmaz, tam olunca asgari ücret neti çıkar", () => {
    const form = {
      brut: "26.005,50", ilkAy: "1", istisna: "evet",
      s1: "158.000,00", s2: "330.000,00", s3: "800.000,00", s4: "4.300.000,00",
      o1: "15", o2: "20", o3: "27", o4: "35", o5: "40",
      sgk: "14", issizlik: "1", damga: "0,759", tavan: "195.041,40", asgari: "26.005,50",
    };
    const h = ok(isCezaHesabi("bruttennete")?.hesapla(form) as Hesap);
    expect(h.sonuc.buyuk).toBe("22.104,67 TL");
    const eksik = isCezaHesabi("bruttennete")?.hesapla({ ...form, o3: "" });
    expect(eksik?.ok).toBe(false);
    expect(eksik && !eksik.ok ? eksik.metin : "").toContain("Gelir vergisi tarifesi");
  });
});
