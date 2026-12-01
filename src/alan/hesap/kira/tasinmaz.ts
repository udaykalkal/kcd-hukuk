import type { Kurus } from "../../../cekirdek/para";
import { cikti, oku, oranlaK, red, tabloYok, tlMetni, trTarih, yilEkle, yuzdeAl, yuzdeMetni, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";
import { dilimliVergi, donemFaizi, oranSatirlari, PARA, SECIM, TABLO_ORAN, TABLO_PARA, TARIH } from "../ortakDiger";

// ---------------------------------------------------------------- tapu harcı

export interface TapuHarciGirdi {
  satis: Kurus;
  /** Emlak vergisi değeri ya da değerleme; the higher one is the base. */
  deger?: Kurus | undefined;
  hisse?: { pay: number; payda: number } | undefined;
  alici: number;
  satici: number;
}

/** 492 sayılı Harçlar Kanunu m.57 ve (4) sayılı tarife, matrah m.63/2: a rate on the declared value from each side. */
export function tapuHarci(g: TapuHarciGirdi): Hesap {
  if (g.satis <= 0) return red("Satış bedeli sıfırdan büyük olmalıdır.");
  const matrahTam = Math.max(g.satis, g.deger ?? 0) as Kurus;
  const hisse = g.hisse ?? { pay: 1, payda: 1 };
  if (hisse.pay > hisse.payda) return red("Hisse oranı birden büyük olamaz.");
  const matrah = oranlaK(matrahTam, hisse.pay, hisse.payda);
  const alici = yuzdeAl(matrah, g.alici) ?? (0 as Kurus);
  const satici = yuzdeAl(matrah, g.satici) ?? (0 as Kurus);
  const toplam = (alici + satici) as Kurus;
  const satirlar: Satir[] = [
    { ne: `Harca esas değer: satış bedeli ${tlMetni(g.satis)}${g.deger ? ` ile değer ${tlMetni(g.deger)}'den yüksek olanı` : ""} = ${tlMetni(matrahTam)}`, kural: "492 sayılı Kanun m.63/2 (matrah en az emlak vergi değeri)" },
    ...(g.hisse ? [{ ne: `Hisse ${hisse.pay}/${hisse.payda}: harca esas tutar ${tlMetni(matrah)}` }] : []),
    { ne: `Alıcı harcı ${tlMetni(matrah)} × ${yuzdeMetni(g.alici)} = ${tlMetni(alici)}`, kural: "492 sayılı Kanun m.57, (4) sayılı tarife" },
    { ne: `Satıcı harcı ${tlMetni(matrah)} × ${yuzdeMetni(g.satici)} = ${tlMetni(satici)}`, kural: "492 sayılı Kanun m.57, (4) sayılı tarife" },
  ];
  return cikti({
    sonuc: { baslik: "Tapu harcı", buyuk: tlMetni(toplam), alt: `Alıcı ${tlMetni(alici)} · satıcı ${tlMetni(satici)}`, kalemler: [{ ad: "Alıcı harcı", deger: tlMetni(alici) }, { ad: "Satıcı harcı", deger: tlMetni(satici) }, { ad: "Toplam", deger: tlMetni(toplam) }] },
    satirlar,
    dayanak: ["492 sayılı Harçlar Kanunu m.57 ve (4) sayılı tarife (tapu ve kadastro işlemleri), matrah için m.63/2", "Tapu harcı oranları tablosu"],
    uyarilar: ["Bu araç yalnız tapu harcını hesaplar; döner sermaye ücreti ve diğer giderler dahil değildir.", "Bölünme, ifraz, ipotek ve miras intikali gibi işlemlerde başka oran ya da maktu harç uygulanır."],
    deger: { matrah, alici, satici, toplam },
  });
}

const TH = "tapu-harci";
const THB = "Tapu harcı oranları";

export const tapuHarciTanim: HesapTanim = {
  id: "tapuharci",
  grup: "Kira ve taşınmaz",
  ad: "Tapu harcı",
  ne: "Satışta alıcı ve satıcı için tapu harcı.",
  alanlar: [
    PARA("satis", "Satış bedeli"),
    PARA("deger", "Emlak vergisi ya da değerleme değeri", { istege: true, not: "Girilirse yüksek olan esas alınır" }),
    { ad: "hisse", etiket: "Devredilen hisse", tur: "kesir", istege: true, not: "Örnek 1/2; boşsa tamamı" },
    TABLO_ORAN("alici", "Alıcı harç oranı (%)", TH, THB, "Alıcı harç oranı", { not: "Yüzde yazılır: binde 20 → 2" }),
    TABLO_ORAN("satici", "Satıcı harç oranı (%)", TH, THB, "Satıcı harç oranı", { not: "Yüzde yazılır: binde 20 → 2" }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return tapuHarci({ satis: d.para("satis"), deger: d.paraO("deger"), hisse: d.kesirO("hisse"), alici: d.sayi("alici"), satici: d.sayi("satici") });
  },
};

// ---------------------------------------------------------------- değer artış kazancı

export interface DegerArtisKazanciGirdi {
  edinme: string;
  satis: string;
  edinmeBedeli: Kurus;
  satisBedeli: Kurus;
  /** Edinme ve satış giderleri. */
  gider: Kurus;
  /** Yİ-ÜFE of the edinme month and of the month before the sale, in thousandths. */
  endeksEdinme: number;
  endeksSatis: number;
  istisna: Kurus;
  /** Gelir vergisi tarifesi: three-four upper limits and five rates. */
  siniri: readonly number[];
  oran: readonly number[];
  /** Same year's other income taxed in the tariff first. */
  diger: Kurus;
}

/** GVK mük. m.80–81 and m.103: gain of an immovable sold within five years, cost indexed by Yİ-ÜFE when it rose 10 % or more. */
export function degerArtisKazanci(g: DegerArtisKazanciGirdi): Hesap {
  if (g.satis < g.edinme) return red("Satış tarihi edinme tarihinden önce olamaz.");
  if (g.endeksEdinme <= 0 || g.endeksSatis <= 0) return red("Yİ-ÜFE endeks değerleri sıfırdan büyük olmalıdır.");
  const bes = yilEkle(g.edinme, 5);
  if (g.satis > bes) {
    return cikti({
      sonuc: { baslik: "Değer artışı kazancı", buyuk: "Vergi doğmaz", alt: `Edinmeden itibaren beş yıl ${trTarih(bes)} tarihinde dolmuştur` },
      satirlar: [{ ne: `Edinme ${trTarih(g.edinme)}, satış ${trTarih(g.satis)}: beş yıl geçtikten sonra satılan taşınmazın kazancı vergiye tabi değildir`, kural: "GVK mük. m.80/1" }],
      dayanak: ["193 sayılı GVK mük. m.80"],
      uyarilar: ["Edinme tarihi tapudaki tescil tarihidir; miras ve bağışta ayrı kurallar vardır."],
      deger: { vergi: 0 },
    });
  }
  const artis = Math.round(((g.endeksSatis - g.endeksEdinme) / g.endeksEdinme) * 100_000);
  // ten percent is tested on the exact ratio (integers), not on the rounded figure shown: 9,9999 % is below it
  const endeksle = g.endeksSatis * 10 >= g.endeksEdinme * 11;
  const maliyet = endeksle ? oranlaK(g.edinmeBedeli, g.endeksSatis, g.endeksEdinme) : g.edinmeBedeli;
  const kazanc = (g.satisBedeli - maliyet - g.gider) as Kurus;
  const satirlar: Satir[] = [
    { ne: `Edinme ${trTarih(g.edinme)}, satış ${trTarih(g.satis)}: beş yıl dolmamıştır (${trTarih(bes)} son gün)`, kural: "GVK mük. m.80/1" },
    { ne: `Yİ-ÜFE artışı ${(g.endeksSatis / 1000).toFixed(3)} ÷ ${(g.endeksEdinme / 1000).toFixed(3)}: yüzde ${(artis / 1000).toFixed(2)}${endeksle ? " (on ve üzeri: endeksleme yapılır)" : " (on altında: endeksleme yapılmaz)"}; satış ayından önceki ayın endeksi (GVK mük. m.81, elden çıkarıldığı ay hariç)`, kural: "GVK mük. m.81/2" },
    { ne: endeksle ? `Endekslenmiş maliyet ${tlMetni(g.edinmeBedeli)} × endeks oranı = ${tlMetni(maliyet)}` : `Maliyet bedeli ${tlMetni(g.edinmeBedeli)}`, kural: "GVK mük. m.81" },
    { ne: `Kazanç ${tlMetni(g.satisBedeli)} − ${tlMetni(maliyet)}${g.gider ? ` − giderler ${tlMetni(g.gider)}` : ""} = ${tlMetni(kazanc)}`, kural: "GVK mük. m.81/1" },
  ];
  if (kazanc <= 0) {
    return cikti({ sonuc: { baslik: "Değer artışı kazancı", buyuk: "Kazanç yok", alt: "Maliyet satış bedelinden düşük değil" }, satirlar, dayanak: ["193 sayılı GVK mük. m.80–81"], uyarilar: ["Zarar başka gelirden indirilemez."], deger: { vergi: 0 } });
  }
  const matrah = Math.max(0, kazanc - g.istisna) as Kurus;
  satirlar.push({ ne: `Yıllık istisna ${tlMetni(g.istisna)} düşülür → vergiye tabi kazanç ${tlMetni(matrah)}`, kural: "GVK mük. m.80/son" });
  const yuklu = dilimliVergi(g.diger + matrah, g.siniri, g.oran).vergi;
  const onceki = g.diger > 0 ? dilimliVergi(g.diger, g.siniri, g.oran).vergi : (0 as Kurus);
  const vergi = (yuklu - onceki) as Kurus;
  satirlar.push({ ne: `Gelir vergisi tarifesi uygulanır: ${g.diger ? `aynı yıl diğer gelir ${tlMetni(g.diger)} ile birlikte ${tlMetni(yuklu)} − ${tlMetni(onceki)}` : tlMetni(vergi)} = ${tlMetni(vergi)}`, kural: "GVK m.103" });
  return cikti({
    sonuc: { baslik: "Değer artışı kazancı", buyuk: tlMetni(vergi), alt: `Vergiye tabi kazanç ${tlMetni(matrah)}`, kalemler: [{ ad: "Endekslenmiş maliyet", deger: tlMetni(maliyet) }, { ad: "Kazanç", deger: tlMetni(kazanc) }, { ad: "İstisna", deger: tlMetni(g.istisna) }, { ad: "Gelir vergisi", deger: tlMetni(vergi) }] },
    satirlar,
    dayanak: ["193 sayılı GVK mük. m.80 (kazanç), m.81 (endeksleme), m.103 (tarife)", "Gelir vergisi tarifesi (ücret dışı), değer artışı kazancı istisnası tabloları; Yİ-ÜFE endeksleri girilir"],
    uyarilar: [
      "Endeksleme edinme bedeline uygulanmıştır; edinme ve satış giderleri endekslenmeden düşülmüştür. Giderlerin kapsamını mali müşavirle denetleyin.",
      "Satış tarafı: satıştan önceki ayın Yİ-ÜFE endeksi (GVK mük. m.81: elden çıkarıldığı ay hariç). Edinme ayının endeksi için hangi ayın alınacağı mali müşavirle teyit edilmelidir; endeksler TÜİK yayımıdır.",
      "Arsa ve arazi satışları ile istisna ve beyan koşulları ayrıca incelenmelidir; vergi ödeme zamanı ve beyan süreleri bu hesaba dahil değildir.",
    ],
    deger: { maliyet, kazanc, matrah, vergi },
  });
}

const GV = "gelir-vergisi-ucret-disi";
const GVB = "Gelir vergisi tarifesi (ücret dışı)";

export const degerArtisKazanciTanim: HesapTanim = {
  id: "degerartiskazanci",
  grup: "Kira ve taşınmaz",
  ad: "Değer artışı kazancı",
  ne: "Beş yıl içinde satılan taşınmazda Yİ-ÜFE endeksli kazanç ve gelir vergisi.",
  alanlar: [
    TARIH("edinme", "Edinme tarihi"),
    TARIH("satis", "Satış tarihi"),
    PARA("edinmeBedeli", "Edinme bedeli"),
    PARA("satisBedeli", "Satış bedeli"),
    PARA("gider", "Edinme ve satış giderleri", { istege: true }),
    { ad: "endeksEdinme", etiket: "Edinme ayının Yİ-ÜFE endeksi", tur: "sayi", not: "TÜİK endeksi, örnek 1.234,56 yerine 1234,56" },
    { ad: "endeksSatis", etiket: "Satıştan önceki ayın Yİ-ÜFE endeksi", tur: "sayi" },
    TABLO_PARA("istisna", "Yıllık değer artışı kazancı istisnası", "deger-artis-istisna", "Değer artışı kazancı istisnası", "Yıllık istisna tutarı"),
    PARA("diger", "Aynı yılın diğer gelir vergisi matrahı", { istege: true, not: "Tarifenin üst dilimini belirler" }),
    TABLO_PARA("s1", "1. dilim üst sınırı", GV, GVB, "1. dilim üst sınırı"),
    TABLO_PARA("s2", "2. dilim üst sınırı", GV, GVB, "2. dilim üst sınırı"),
    TABLO_PARA("s3", "3. dilim üst sınırı", GV, GVB, "3. dilim üst sınırı"),
    TABLO_PARA("s4", "4. dilim üst sınırı", GV, GVB, "4. dilim üst sınırı"),
    TABLO_ORAN("o1", "1. dilim oranı (%)", GV, GVB, "1. dilim oranı"),
    TABLO_ORAN("o2", "2. dilim oranı (%)", GV, GVB, "2. dilim oranı"),
    TABLO_ORAN("o3", "3. dilim oranı (%)", GV, GVB, "3. dilim oranı"),
    TABLO_ORAN("o4", "4. dilim oranı (%)", GV, GVB, "4. dilim oranı"),
    TABLO_ORAN("o5", "5. dilim oranı (%)", GV, GVB, "5. dilim oranı"),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return degerArtisKazanci({
      edinme: d.tarih("edinme"),
      satis: d.tarih("satis"),
      edinmeBedeli: d.para("edinmeBedeli"),
      satisBedeli: d.para("satisBedeli"),
      gider: d.paraO("gider") ?? (0 as Kurus),
      endeksEdinme: d.sayi("endeksEdinme"),
      endeksSatis: d.sayi("endeksSatis"),
      istisna: d.para("istisna"),
      diger: d.paraO("diger") ?? (0 as Kurus),
      siniri: [d.para("s1"), d.para("s2"), d.para("s3"), d.para("s4")],
      oran: [d.sayi("o1"), d.sayi("o2"), d.sayi("o3"), d.sayi("o4"), d.sayi("o5")],
    });
  },
};

// ---------------------------------------------------------------- kamulaştırma bedeli faizi

export interface KamulastirmaGirdi {
  bedel: Kurus;
  baslangic: string;
  bitis: string;
  oranlar: readonly { a: string; b: number }[];
  tablo: string;
}

/** Interest on a kamulaştırma bedel (or the increase awarded) by rate periods from the day the court's decision names. */
export function kamulastirmaFaizi(g: KamulastirmaGirdi): Hesap {
  const f = donemFaizi(g.bedel, g.baslangic, g.bitis, g.oranlar, g.tablo);
  if (!f.ok) return f.eksikTablo ? tabloYok(f.eksikTablo) : red(f.metin);
  const toplam = (g.bedel + f.faiz) as Kurus;
  return cikti({
    sonuc: { baslik: "Kamulaştırma bedeli faizi", buyuk: tlMetni(f.faiz), alt: `${f.gun} gün · anapara ve faiz ${tlMetni(toplam)}`, kalemler: [{ ad: "Anapara", deger: tlMetni(g.bedel) }, { ad: "Faiz", deger: tlMetni(f.faiz) }, { ad: "Toplam", deger: tlMetni(toplam) }] },
    satirlar: [
      { ne: `Faiz başlangıcı ${trTarih(g.baslangic)}, sonu ${trTarih(g.bitis)}; ${g.tablo} oranları dönem dönem uygulanır` },
      ...f.donemler.map((d) => ({ ne: `${trTarih(d.baslangic)} – ${trTarih(d.bitis)}: ${tlMetni(g.bedel)} × ${d.gun} gün × ${yuzdeMetni(d.oran)} ÷ 365 = ${tlMetni(d.faiz)}` })),
      { ne: `Faiz toplamı ${tlMetni(f.faiz)}` },
    ],
    dayanak: ["2942 sayılı Kamulaştırma Kanunu (bedelin ödenmesi ve faiz hükümleri); faizin türü ve başlangıcı mahkeme kararına göre", `${g.tablo} tablosu`],
    uyarilar: ["Faizin başlangıç günü ve türü (yasal faiz ya da kamu bankalarının mevduat faizi) kararda yazılıdır; kararla çelişirse karar esas alınır.", "Kısmi ödemeler ve bankaya yatırılan bedel faizi kesmesi ayrıca hesaplanmalıdır."],
    deger: { faiz: f.faiz, toplam, gun: f.gun },
  });
}

export const kamulastirmaTanim: HesapTanim = {
  id: "kamulastirma",
  grup: "Kira ve taşınmaz",
  ad: "Kamulaştırma bedeli faizi",
  ne: "Bedel ya da artırılan bedel üzerinden dönem dönem faiz.",
  alanlar: [
    PARA("bedel", "Kamulaştırma bedeli (ya da artış tutarı)"),
    TARIH("baslangic", "Faiz başlangıcı"),
    TARIH("bitis", "Faiz sonu"),
    SECIM("faiz", "Faiz türü", [
      ["yasal", "Yasal faiz"],
      ["mevduat", "Kamu bankaları bir yıllık mevduat faizi"],
    ]),
    { ad: "yasal", etiket: "Yasal faiz oranları", tur: "liste", istege: true, tablo: { ad: "yasal-faiz", baslik: "Yasal faiz", deger: "*" }, not: "Her satır: GG.AA.YYYY oran" },
    { ad: "mevduat", etiket: "Kamu bankaları mevduat faizi oranları", tur: "liste", istege: true, tablo: { ad: "kamu-mevduat-faizi", baslik: "Kamu bankaları bir yıllık mevduat faizi", deger: "*" }, not: "Her satır: GG.AA.YYYY oran" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const mevduat = d.sec("faiz") === "mevduat";
    const ad = mevduat ? "Kamu bankaları bir yıllık mevduat faizi" : "Yasal faiz";
    const metin = d.metin(mevduat ? "mevduat" : "yasal");
    if (!metin.trim()) return tabloYok(ad);
    const oranlar = oranSatirlari(metin);
    if (!oranlar) return red("Oran satırları okunamadı; her satır GG.AA.YYYY ve oran olmalı.");
    return kamulastirmaFaizi({ bedel: d.para("bedel"), baslangic: d.tarih("baslangic"), bitis: d.tarih("bitis"), oranlar, tablo: ad });
  },
};
