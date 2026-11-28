import { describe, expect, it } from "vitest";
import type { Kurus } from "../../../cekirdek/para";
import { isCezaHesabi } from "../isCezaIndeks";
import { cezaBol, type Cikti, type Hesap } from "../isCezaKit";
import { destekTanim } from "../is/destek";
import { adliParaCezasi, adliParayiHapseCevir, hapisiAdliParayaCevir } from "./adliPara";
import { cezaBelirle } from "./belirleme";
import { ertelemeKosullari } from "./erteleme";
import { donemGunu, infazTarihleri, mahsup, takvimEkle, tekerrur } from "./infaz";
import { onOdeme } from "./onOdeme";
import { cezaZamanasimi, davaZamanasimi } from "./zamanasimi";

const k = (tl: number): Kurus => Math.round(tl * 100) as Kurus;
function ok(h: Hesap): Cikti {
  if (!h.ok) throw new Error(h.metin);
  return h;
}
const d = (h: Hesap, ad: string): number => ok(h).deger[ad] as number;
const s = (yil: number, ay: number, gun: number) => ({ yil, ay, gun });

describe("cezanın belirlenmesi (TCK 61 sırası)", () => {
  it("temel ceza → artırım → teşebbüs → takdiri indirim; her adımda gün kesri atılır", () => {
    const h = cezaBelirle({ tur: "sureli", alt: s(1, 0, 0), ust: s(5, 0, 0), temel: s(3, 6, 0), artirim: { pay: 1, payda: 2 }, tesebbus: true, tesebbusOran: { pay: 1, payda: 4 }, takdiri: { pay: 1, payda: 6 } });
    // bağımsız: 1260 → 1890 → 1417,5 → 1417 → 1180,83 → 1180
    let a = 1260;
    a = Math.floor((a * 3) / 2);
    a = Math.floor((a * 3) / 4);
    a = Math.floor((a * 5) / 6);
    expect(d(h, "gun")).toBe(a);
    expect(d(h, "gun")).toBe(1180);
    expect(ok(h).sonuc.buyuk).toBe("3 yıl 3 ay 10 gün hapis");
    expect(ok(h).satirlar.map((x) => x.kural).filter(Boolean)).toEqual(["TCK m.61/1-3", "TCK m.61 (nitelikli hal)", "TCK m.35/2", "TCK m.62/1"]);
  });
  it("zincirleme suç dörtte bir ile dörtte üç arası; dışı reddedilir", () => {
    expect(d(cezaBelirle({ tur: "sureli", temel: s(1, 0, 0), zincirleme: { pay: 1, payda: 2 } }), "gun")).toBe(540);
    expect(cezaBelirle({ tur: "sureli", temel: s(1, 0, 0), zincirleme: { pay: 1, payda: 8 } }).ok).toBe(false);
    expect(cezaBelirle({ tur: "sureli", temel: s(1, 0, 0), zincirleme: { pay: 4, payda: 5 } }).ok).toBe(false);
  });
  it("yardım eden: yarısı, en çok sekiz yıl", () => {
    expect(d(cezaBelirle({ tur: "sureli", temel: s(10, 0, 0), istirak: true }), "gun")).toBe(5 * 360);
    expect(d(cezaBelirle({ tur: "sureli", temel: s(20, 0, 0), istirak: true }), "gun")).toBe(8 * 360);
  });
  it("yaş küçüklüğü: on iki – on beş yarısı (en çok 9 yıl), on beş – on sekiz üçte bir indirim (en çok 15 yıl)", () => {
    expect(d(cezaBelirle({ tur: "sureli", temel: s(6, 0, 0), yas: "12" }), "gun")).toBe(3 * 360);
    expect(d(cezaBelirle({ tur: "sureli", temel: s(6, 0, 0), yas: "15" }), "gun")).toBe(4 * 360);
    expect(d(cezaBelirle({ tur: "sureli", temel: s(30, 0, 0), yas: "12" }), "gun")).toBe(9 * 360);
    expect(d(cezaBelirle({ tur: "sureli", temel: s(30, 0, 0), yas: "15" }), "gun")).toBe(15 * 360);
  });
  it("müebbet: teşebbüste 10 – 18 yıl, takdiri indirimde yirmi beş yıl; ağırlaştırılmış müebbet takdiri indirimde müebbet olur", () => {
    expect(d(cezaBelirle({ tur: "muebbet", tesebbus: true, tesebbusSure: s(12, 0, 0) }), "gun")).toBe(12 * 360);
    expect(cezaBelirle({ tur: "muebbet", tesebbus: true, tesebbusSure: s(9, 0, 0) }).ok).toBe(false);
    expect(d(cezaBelirle({ tur: "muebbet", takdiri: { pay: 1, payda: 6 } }), "gun")).toBe(25 * 360);
    expect(ok(cezaBelirle({ tur: "agir", takdiri: { pay: 1, payda: 6 } })).sonuc.buyuk).toBe("Müebbet hapis");
    expect(cezaBelirle({ tur: "muebbet", artirim: { pay: 1, payda: 2 } }).ok).toBe(false);
    expect(d(cezaBelirle({ tur: "agir", yas: "15", yasSure: s(20, 0, 0) }), "gun")).toBe(20 * 360);
    expect(cezaBelirle({ tur: "agir", yas: "15", yasSure: s(30, 0, 0) }).ok).toBe(false);
  });
  it("takdiri indirim altıda birden fazla olamaz; sınır dışı temel ceza reddedilir", () => {
    expect(cezaBelirle({ tur: "sureli", temel: s(3, 0, 0), takdiri: { pay: 1, payda: 4 } }).ok).toBe(false);
    expect(cezaBelirle({ tur: "sureli", alt: s(1, 0, 0), ust: s(5, 0, 0), temel: s(6, 0, 0) }).ok).toBe(false);
  });
  it("form: yıl ay gün yazımları", () => {
    const h = isCezaHesabi("cezabelirleme")?.hesapla({ tur: "sureli", temel: "3 yıl 6 ay", artirim: "1/2" }) as Hesap;
    expect(ok(h).sonuc.buyuk).toBe("5 yıl 3 ay hapis");
    const k2 = isCezaHesabi("cezabelirleme")?.hesapla({ tur: "sureli", temel: "3-6-15" }) as Hesap;
    expect(d(k2, "gun")).toBe(3 * 360 + 6 * 30 + 15);
  });
  it("gün/ay/yıl bölme geri toplamla aynıdır", () => {
    for (let g = 1; g < 4000; g += 37) {
      const b = cezaBol(g);
      expect(b.yil * 360 + b.ay * 30 + b.gun).toBe(g);
    }
  });
});

describe("adli para cezası", () => {
  it("gün × miktar, sınırlar ve taksit", () => {
    expect(d(adliParaCezasi(90, k(150)), "toplam")).toBe(k(13500));
    expect(adliParaCezasi(4, k(150)).ok).toBe(false);
    expect(adliParaCezasi(731, k(150)).ok).toBe(false);
    expect(adliParaCezasi(100, k(99)).ok).toBe(false);
    expect(adliParaCezasi(100, k(501)).ok).toBe(false);
    const t = ok(adliParaCezasi(100, k(100), 6));
    expect(t.satirlar[1]?.ne).toContain("5 taksit");
    expect(adliParaCezasi(100, k(100), 3).ok).toBe(false);
  });
  it("hapisten çevirme: her gün hapis bir gün adli para", () => {
    expect(d(hapisiAdliParayaCevir(180, k(100)), "toplam")).toBe(k(18000));
  });
  it("ödenmeyen kısım tam gün olarak hapse çevrilir; artan tutar kalır; üç yıl sınırı", () => {
    const h = adliParayiHapseCevir(100, k(100), k(3050));
    expect(d(h, "gun")).toBe(69);
    expect(d(h, "artan")).toBe(k(50));
    const uzun = adliParayiHapseCevir(730, k(500), k(0));
    expect(d(uzun, "gun")).toBe(730);
    expect(adliParayiHapseCevir(100, k(100), k(20000)).ok).toBe(false);
  });
});

describe("erteleme ve HAGB", () => {
  const temel = { ceza: 1 * 360 + 8 * 30, adliPara: false, yas: 30, oncekiMahkumiyet: false, oncekiKasitli: false, kanaat: true, zararGiderildi: true, haricSuc: false };
  it("bir yıl sekiz ay: ikisi de mümkün", () => {
    const h = ok(ertelemeKosullari(temel));
    expect(h.deger).toMatchObject({ erteleme: 1, hagb: 1 });
  });
  it("iki yıldan uzun ceza ertelenmez; yaşlı ya da çocuk için üç yıl", () => {
    expect(d(ertelemeKosullari({ ...temel, ceza: 2 * 360 + 30 }), "erteleme")).toBe(0);
    expect(d(ertelemeKosullari({ ...temel, ceza: 2 * 360 + 30, yas: 66 }), "erteleme")).toBe(1);
    expect(d(ertelemeKosullari({ ...temel, ceza: 2 * 360 + 30, yas: 17 }), "erteleme")).toBe(1);
    expect(d(ertelemeKosullari({ ...temel, ceza: 3 * 360 + 1, yas: 17 }), "erteleme")).toBe(0);
  });
  it("önceki mahkûmiyet, kanaat ve zarar giderilmesi", () => {
    expect(d(ertelemeKosullari({ ...temel, oncekiMahkumiyet: true }), "erteleme")).toBe(0);
    expect(d(ertelemeKosullari({ ...temel, kanaat: false }), "erteleme")).toBe(0);
    expect(d(ertelemeKosullari({ ...temel, zararGiderildi: false }), "hagb")).toBe(0);
    expect(d(ertelemeKosullari({ ...temel, zararGiderildi: false }), "erteleme")).toBe(1);
    expect(d(ertelemeKosullari({ ...temel, oncekiKasitli: true }), "hagb")).toBe(0);
    expect(d(ertelemeKosullari({ ...temel, haricSuc: true }), "hagb")).toBe(0);
  });
  it("adli para cezası: HAGB mümkün, erteleme değil", () => {
    const h = ertelemeKosullari({ ...temel, ceza: 0, adliPara: true });
    expect(h.ok && h.deger).toMatchObject({ erteleme: 0, hagb: 1 });
  });
  it("form: adli para işaretlenmeden hapis cezası girilmezse sorar", () => {
    const f = isCezaHesabi("erteleme");
    expect(f?.hesapla({ yas: "30", kanaat: "evet" }).ok).toBe(false);
    expect(f?.hesapla({ ceza: "1 yıl 8 ay", yas: "30", kanaat: "evet", zarar: "evet" }).ok).toBe(true);
  });
});

describe("dava ve ceza zamanaşımı", () => {
  const ekle = (iso: string, yil: number): string => `${Number(iso.slice(0, 4)) + yil}${iso.slice(4)}`;
  it("beş yıla kadar hapis: sekiz yıl", () => {
    const h = davazamanasimiGirdi("2018-01-01", "sureli", 5 * 360, "yok");
    expect(d(h, "dolum")).toBe(gun(ekle("2018-01-01", 8)) - 1);
  });
  function davazamanasimiGirdi(baslangic: string, cins: "agir" | "muebbet" | "sureli" | "adlipara", ustGun: number, yas: "yok" | "12" | "15", kesilmeler: string[] = [], durma = 0, kontrol?: string): Hesap {
    return davaZamanasimi({ baslangic, cins, ustGun, yas, kesilmeler, durma, kontrol });
  }
  const gun = (iso: string): number => Math.round(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000);
  it("süreler: ağırlaştırılmış müebbet 30, müebbet 25, yirmi yıl ve üstü 20, beş ile yirmi arası 15", () => {
    const y = (cins: "agir" | "muebbet" | "sureli", ust: number) => d(davazamanasimiGirdi("2000-01-01", cins, ust, "yok"), "dolum");
    expect(y("agir", 0)).toBe(gun("2030-01-01") - 1);
    expect(y("muebbet", 0)).toBe(gun("2025-01-01") - 1);
    expect(y("sureli", 20 * 360)).toBe(gun("2020-01-01") - 1);
    expect(y("sureli", 10 * 360)).toBe(gun("2015-01-01") - 1);
    expect(y("sureli", 5 * 360 + 1)).toBe(gun("2015-01-01") - 1);
  });
  it("yaş: on iki – on beş yarısı, on beş – on sekiz üçte ikisi", () => {
    expect(d(davazamanasimiGirdi("2018-01-01", "sureli", 5 * 360, "12"), "dolum")).toBe(gun("2022-01-01") - 1);
    expect(d(davazamanasimiGirdi("2018-01-01", "sureli", 5 * 360, "15"), "dolum")).toBe(gun("2023-05-01") - 1);
  });
  it("kesilme süreyi yeniden başlatır ama en çok yarısı kadar uzatır", () => {
    // 8 yıl: kesilme 2022-05-10 → 2030-05-10; tavan 2018-01-01 + 12 yıl = 2030-01-01
    expect(d(davazamanasimiGirdi("2018-01-01", "sureli", 5 * 360, "yok", ["2022-05-10"]), "dolum")).toBe(gun("2030-01-01") - 1);
    // erken kesilme: 2019-03-01 → 2027-03-01 (tavandan önce)
    expect(d(davazamanasimiGirdi("2018-01-01", "sureli", 5 * 360, "yok", ["2018-06-01", "2019-03-01"]), "dolum")).toBe(gun("2027-03-01") - 1);
  });
  it("duran süre eklenir; kontrol günü doldu mu söyler", () => {
    const h = davazamanasimiGirdi("2018-01-01", "sureli", 5 * 360, "yok", [], 100, "2026-04-10");
    expect(d(h, "dolum")).toBe(gun("2026-01-01") + 100 - 1);
    expect(d(h, "doldu")).toBe(0);
    expect(d(davazamanasimiGirdi("2018-01-01", "sureli", 5 * 360, "yok", [], 100, "2026-04-11"), "doldu")).toBe(1);
    expect(d(davazamanasimiGirdi("2018-01-01", "sureli", 5 * 360, "yok", [], 0, "2025-12-31"), "doldu")).toBe(0);
    expect(d(davazamanasimiGirdi("2018-01-01", "sureli", 5 * 360, "yok", [], 0, "2026-01-01"), "doldu")).toBe(1);
  });
  it("kesilme başlangıçtan önce olamaz", () => {
    expect(davazamanasimiGirdi("2018-01-01", "sureli", 5 * 360, "yok", ["2017-01-01"]).ok).toBe(false);
  });
  it("ceza zamanaşımı: beş yıla kadar 10, beş yıldan fazla 20, yirmi yıl ve üstü 24, müebbet 30, ağırlaştırılmış 40", () => {
    const y = (cins: "agir" | "muebbet" | "sureli" | "adlipara", gunSayisi: number, yas: "yok" | "12" | "15" = "yok") => d(cezaZamanasimi({ baslangic: "2000-01-01", cins, gun: gunSayisi, yas }), "dolum");
    expect(y("sureli", 4 * 360)).toBe(gun("2010-01-01") - 1);
    expect(y("sureli", 6 * 360)).toBe(gun("2020-01-01") - 1);
    expect(y("sureli", 20 * 360)).toBe(gun("2024-01-01") - 1);
    expect(y("muebbet", 0)).toBe(gun("2030-01-01") - 1);
    expect(y("agir", 0)).toBe(gun("2040-01-01") - 1);
    expect(y("adlipara", 0)).toBe(gun("2010-01-01") - 1);
    expect(y("sureli", 6 * 360, "12")).toBe(gun("2010-01-01") - 1);
    expect(y("sureli", 6 * 360, "15")).toBe(gun("2013-05-01") - 1);
  });
  it("form: kesilme satırları okunur; okunamayan satır adıyla bildirilir", () => {
    const f = isCezaHesabi("davazamanasimi");
    const h = f?.hesapla({ baslangic: "2018-01-01", cins: "sureli", ust: "5 yıl", yas: "yok", kesilmeler: "10.05.2022\n01.06.2019" }) as Hesap;
    expect(d(h, "dolum")).toBe(gun("2030-01-01") - 1);
    const kotu = f?.hesapla({ baslangic: "2018-01-01", cins: "sureli", ust: "5 yıl", yas: "yok", kesilmeler: "bir gün" });
    expect(kotu).toEqual({ ok: false, metin: "Kesilme tarihi okunamadı: bir gün" });
  });
});

describe("infaz tarihleri (hukuk bağlayıcısının yöntemiyle karşılaştırıldı)", () => {
  const gun = (iso: string): number => Math.round(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000);
  it("takvim toplamı: tam yıllar takvimle, artan gün gün olarak", () => {
    expect(takvimEkle("2024-12-06", 912)).toBe("2027-06-06");
    expect(takvimEkle("2024-12-06", 1825)).toBe("2029-12-06");
  });
  it("beş yıl, mahsup 40 gün: koşullu 06.06.2027, denetimli serbestlik 06.06.2026, hak ederek 06.12.2029", () => {
    const h = infazTarihleri({ tur: "sureli", ceza: s(5, 0, 0), baslangic: "2025-01-15", mahsup: 40, grup: "genel", sucTarihi: "2024-01-01", dsYil: 1 });
    expect(d(h, "kosullu")).toBe(gun("2027-06-06"));
    expect(d(h, "ds")).toBe(gun("2026-06-06"));
    expect(d(h, "hak")).toBe(gun("2029-12-06"));
    expect(d(h, "hesapBas")).toBe(gun("2024-12-06"));
  });
  it("8 yıl 3 ay 10 gün, suç 2025 sonrası: koşullu 22.12.2029, denetimli serbestlik 22.12.2028, hak ederek 10.02.2034", () => {
    const h = infazTarihleri({ tur: "sureli", ceza: s(8, 3, 10), baslangic: "2026-02-10", mahsup: 100, grup: "genel", sucTarihi: "2025-08-01", dsYil: 1 });
    expect(d(h, "kosulluGun")).toBe(1510);
    expect(d(h, "kosullu")).toBe(gun("2029-12-22"));
    expect(d(h, "ds")).toBe(gun("2028-12-22"));
    expect(d(h, "hak")).toBe(gun("2034-02-10"));
  });
  it("tekerrür: oran üçte iki", () => {
    const h = infazTarihleri({ tur: "sureli", ceza: s(12, 0, 0), baslangic: "2025-03-01", mahsup: 0, grup: "tekerrur", sucTarihi: "2024-03-01", dsYil: 1 });
    expect(d(h, "kosullu")).toBe(gun("2033-03-01"));
    expect(d(h, "ds")).toBe(gun("2032-03-01"));
    expect(d(h, "hak")).toBe(gun("2037-03-01"));
  });
  it("onda bir şartı: koşullu salıverilmeye bir yıldan az kalan kısa cezada denetimli serbestlik kurumda geçmesi gereken sürenin onda birinden önce olamaz", () => {
    const h = infazTarihleri({ tur: "sureli", ceza: s(1, 0, 0), baslangic: "2026-01-01", mahsup: 0, grup: "genel", sucTarihi: "2025-07-01", dsYil: 1 });
    // koşullu 182 gün; ds = max(koşullu − 1 yıl, başlangıç + 18 gün)
    expect(d(h, "ds")).toBe(gun("2026-01-01") + 18);
    const eski = infazTarihleri({ tur: "sureli", ceza: s(1, 0, 0), baslangic: "2026-01-01", mahsup: 0, grup: "genel", sucTarihi: "2024-07-01", dsYil: 1 });
    expect(d(eski, "ds")).toBe(gun("2026-01-01"));
  });
  it("müebbet: yirmi dört yıl, ağırlaştırılmış otuz; tekerrürde 33 ve 39", () => {
    expect(d(infazTarihleri({ tur: "muebbet", baslangic: "2020-01-01", mahsup: 0, grup: "genel", dsYil: 1 }), "kosullu")).toBe(gun("2044-01-01"));
    expect(d(infazTarihleri({ tur: "agir", baslangic: "2020-01-01", mahsup: 0, grup: "genel", dsYil: 1 }), "kosullu")).toBe(gun("2050-01-01"));
    expect(d(infazTarihleri({ tur: "muebbet", baslangic: "2020-01-01", mahsup: 0, grup: "tekerrur", dsYil: 1 }), "kosullu")).toBe(gun("2053-01-01"));
    expect(d(infazTarihleri({ tur: "agir", baslangic: "2020-01-01", mahsup: 0, grup: "orgut", dsYil: 1 }), "kosullu")).toBe(gun("2056-01-01"));
  });
  it("kadın ve çocuk eşiği iki yıl, hasta üç yıl", () => {
    expect(d(infazTarihleri({ tur: "sureli", ceza: s(10, 0, 0), baslangic: "2020-01-01", mahsup: 0, grup: "genel", sucTarihi: "2019-01-01", dsYil: 2 }), "ds")).toBe(gun("2023-01-01"));
    expect(d(infazTarihleri({ tur: "sureli", ceza: s(10, 0, 0), baslangic: "2020-01-01", mahsup: 0, grup: "genel", sucTarihi: "2019-01-01", dsYil: 3 }), "ds")).toBe(gun("2022-01-01"));
  });
});

describe("mahsup ve tekerrür", () => {
  it("dönem günleri iki ucu dahil; hapisten düşülür", () => {
    expect(donemGunu("2024-03-12", "2024-09-20")).toBe(193);
    const h = mahsup({ donemler: [{ bas: "2024-03-12", bit: "2024-09-20" }, { bas: "2024-01-01", bit: "2024-01-02" }], hapisGun: 3 * 360 + 4 * 30 });
    expect(d(h, "gun")).toBe(195);
    expect(d(h, "kalan")).toBe(3 * 360 + 4 * 30 - 195);
  });
  it("adli para cezasında gün başına 500 lira", () => {
    expect(d(mahsup({ donemler: [{ bas: "2024-01-01", bit: "2024-01-10" }], adliPara: k(20000) }), "kalan")).toBe(k(15000));
    expect(d(mahsup({ donemler: [{ bas: "2024-01-01", bit: "2024-01-10" }], adliPara: k(1000) }), "kalan")).toBe(0);
  });
  it("içiçe dönemler ve ters dönem reddedilir", () => {
    expect(mahsup({ donemler: [{ bas: "2024-01-01", bit: "2024-01-10" }, { bas: "2024-01-05", bit: "2024-01-20" }], hapisGun: 360 }).ok).toBe(false);
    expect(mahsup({ donemler: [{ bas: "2024-02-01", bit: "2024-01-10" }], hapisGun: 360 }).ok).toBe(false);
  });
  it("form: dönem satırı yazımı", () => {
    const h = isCezaHesabi("mahsup")?.hesapla({ donemler: "12.03.2024 - 20.09.2024", hapis: "3 yıl 4 ay", evHapsi: "yok" }) as Hesap;
    expect(d(h, "gun")).toBe(193);
  });
  const t = { oncekiKesinlesme: "2018-01-01", oncekiInfaz: "2020-01-01", oncekiGun: 2 * 360, yeniSuc: "2022-06-01", ayniTur: true, yeniSucYas: 30, yabanci: false };
  it("tekerrür: hüküm kesinleştikten sonra, üç yıl içinde", () => {
    expect(d(tekerrur(t), "tekerrur")).toBe(1);
    expect(d(tekerrur({ ...t, yeniSuc: "2023-06-01" }), "tekerrur")).toBe(0);
    expect(d(tekerrur({ ...t, yeniSuc: "2017-06-01" }), "tekerrur")).toBe(0);
  });
  it("beş yıldan fazla hapiste süre beş yıldır; yaş ve tür kuralları", () => {
    expect(d(tekerrur({ ...t, oncekiGun: 6 * 360, yeniSuc: "2024-06-01" }), "tekerrur")).toBe(1);
    expect(d(tekerrur({ ...t, oncekiGun: 6 * 360, yeniSuc: "2025-06-01" }), "tekerrur")).toBe(0);
    expect(d(tekerrur({ ...t, yeniSucYas: 17 }), "tekerrur")).toBe(0);
    expect(d(tekerrur({ ...t, ayniTur: false }), "tekerrur")).toBe(0);
  });
});

describe("ön ödeme", () => {
  it("adli para cezasının alt sınırı, soruşturma giderleri ve üç taksit", () => {
    const h = onOdeme({ tur: "adlipara-alt", adliPara: k(2000), seciminlik: false, giderler: k(150), tekrar: false, taksit: true });
    expect(d(h, "genel")).toBe(k(2150));
    expect(ok(h).satirlar.at(-1)?.ne).toContain("Üç eşit taksit");
  });
  it("hapis alt sınırı her gün 100 lira: 2 ay = 60 gün = 6.000", () => {
    expect(d(onOdeme({ tur: "hapis", hapisAltGun: 60, hapisUstGun: 180, seciminlik: false, giderler: k(0), tekrar: false, taksit: false }), "genel")).toBe(k(6000));
  });
  it("hapis ve adli para birlikte toplanır; yalnız biri uygulanırsa adli para", () => {
    const g = { tur: "ikisi" as const, adliPara: k(1000), hapisAltGun: 30, hapisUstGun: 180, giderler: k(0), tekrar: false, taksit: false };
    expect(d(onOdeme({ ...g, seciminlik: false }), "genel")).toBe(k(4000));
    expect(d(onOdeme({ ...g, seciminlik: true }), "genel")).toBe(k(1000));
  });
  it("beş yıl içinde tekrar yarı oranında artırır; altı ayı aşan hapiste ön ödeme yok", () => {
    expect(d(onOdeme({ tur: "adlipara-maktu", adliPara: k(2000), seciminlik: false, giderler: k(0), tekrar: true, taksit: false }), "genel")).toBe(k(3000));
    expect(onOdeme({ tur: "hapis", hapisAltGun: 60, hapisUstGun: 181, seciminlik: false, giderler: k(0), tekrar: false, taksit: false }).ok).toBe(false);
  });
});

describe("destekten yoksun kalma: form", () => {
  it("yaşam tablosu ve kalan ömürle uçtan uca; sonuç bağımsız formülle aynıdır", () => {
    const form = {
      gelir: "50.000,00", destekOrani: "50", olenYas: "35", destekYas: "33", yasam: "30;45,2\n35;40,6\n40;36",
      aktifYas: "60", pasifOran: "100", artis: "0", iskonto: "0", sira: "once-mahsup",
    };
    const h = ok(destekTanim.hesapla(form));
    // kalan ömür: ölen 487 ay, eş 509 ay → 487 ay; yıllık destek 300.000
    expect(h.deger.zarar).toBe(Math.round(300000 * (487 / 12) * 100));
    expect(h.deger.net).toBe(h.deger.zarar);
    const kusurlu = ok(destekTanim.hesapla({ ...form, kusur: "20", sgk: "100.000,00" }));
    // önce SGK, sonra kusur
    expect(kusurlu.deger.net).toBe(Math.round((h.deger.zarar as number) - 10_000_000 - ((h.deger.zarar as number) - 10_000_000) * 0.2));
    const tersi = ok(destekTanim.hesapla({ ...form, kusur: "20", sgk: "100.000,00", sira: "once-kusur" }));
    expect(tersi.deger.net).toBe(Math.round((h.deger.zarar as number) * 0.8 - 10_000_000));
  });
  it("tablo yoksa ya da yaş tabloda değilse söyler", () => {
    expect(destekTanim.hesapla({ gelir: "1", destekOrani: "50", olenYas: "35", destekYas: "33", yasam: "", aktifYas: "60", pasifOran: "100", artis: "0", iskonto: "0" }).ok).toBe(false);
    const h = destekTanim.hesapla({ gelir: "50.000,00", destekOrani: "50", olenYas: "20", destekYas: "33", yasam: "30;45,2\n35;40,6", aktifYas: "60", pasifOran: "100", artis: "0", iskonto: "0" });
    expect(h).toEqual({ ok: false, metin: "Yaşam tablosunda bu yaş yok." });
  });
  it("çocuk için destek bitiş yaşı süreyi keser", () => {
    const h = ok(destekTanim.hesapla({ gelir: "50.000,00", destekOrani: "25", olenYas: "35", destekYas: "10", destekBitis: "18", yasam: "10;70\n35;40,6", aktifYas: "60", pasifOran: "100", artis: "0", iskonto: "0" }));
    expect(h.deger.zarar).toBe(Math.round(150000 * 8 * 100));
  });
});
