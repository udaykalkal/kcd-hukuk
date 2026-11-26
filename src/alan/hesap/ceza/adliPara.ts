import type { Kurus } from "../../../cekirdek/para";
import { cezaBol, cezaGun, cikti, oku, red, sureMetni, tlMetni, type Hesap, type HesapTanim } from "../isCezaKit";

const GUN_ALT = 5;
const GUN_UST = 730;
const MIKTAR_ALT = 10_000 as Kurus;
const MIKTAR_UST = 50_000 as Kurus;
const HAPSE_UST = 3 * 360;

/** TCK m.52: the whole days × the amount of one day (100 – 500 TL). */
export function adliParaCezasi(gun: number, miktar: Kurus, taksit?: number): Hesap {
  if (gun < GUN_ALT || gun > GUN_UST) return red("Adli para cezası beş günden az, yedi yüz otuz günden fazla olamaz (TCK m.52/1).");
  if (miktar < MIKTAR_ALT || miktar > MIKTAR_UST) return red("Bir gün karşılığı miktar yüz ile beş yüz lira arasındadır (TCK m.52/2).");
  const toplam = (gun * miktar) as Kurus;
  const uyarilar = ["Karar yazısında tam gün sayısı ile bir gün karşılığı miktar ayrı ayrı gösterilir (TCK m.52/3)."];
  const kalemler = [{ ad: "Gün sayısı", deger: `${gun} gün` }, { ad: "Bir gün karşılığı", deger: tlMetni(miktar) }, { ad: "Adli para cezası", deger: tlMetni(toplam) }];
  const satirlar = [{ ne: `${gun} gün × ${tlMetni(miktar)} = ${tlMetni(toplam)}`, kural: "TCK m.52/1" }];
  if (taksit !== undefined) {
    if (taksit < 4) return red("Taksit sayısı dörtten az olamaz (TCK m.52/4).");
    const pay = Math.floor(toplam / taksit);
    const ilk = toplam - pay * (taksit - 1);
    satirlar.push({ ne: `${taksit} taksit: ${taksit - 1} taksit ${tlMetni(pay as Kurus)}, son taksit ${tlMetni(ilk as Kurus)}`, kural: "TCK m.52/4" });
    kalemler.push({ ad: "Taksit", deger: `${taksit} × ${tlMetni(pay as Kurus)}` });
    uyarilar.push("Taksit süresi iki yılı, mehil süresi bir yılı geçemez.");
  }
  return cikti({
    sonuc: { baslik: "Adli para cezası", buyuk: tlMetni(toplam), alt: `${gun} gün × ${tlMetni(miktar)}`, kalemler },
    satirlar,
    dayanak: ["TCK m.52"],
    uyarilar,
    deger: { toplam, gun, miktar },
  });
}

/** TCK m.50: a short prison term turned into a fine, one day of prison for one day of fine. */
export function hapisiAdliParayaCevir(hapisGun: number, miktar: Kurus): Hesap {
  if (hapisGun <= 0) return red("Hapis süresi girilmedi.");
  if (miktar < MIKTAR_ALT || miktar > MIKTAR_UST) return red("Bir gün karşılığı miktar yüz ile beş yüz lira arasındadır (TCK m.52/2).");
  const s = cezaBol(hapisGun);
  const toplam = (hapisGun * miktar) as Kurus;
  const uyarilar = ["Seçenek yaptırıma çevirmenin koşulları (kısa süreli hapis, TCK m.50/1-3) ayrıca değerlendirilir."];
  if (hapisGun > 360) uyarilar.push("Bir yıldan uzun hapis cezası kural olarak kısa süreli sayılmaz; taksirli suçlarda m.50/4 uygulanabilir.");
  if (hapisGun > GUN_UST) uyarilar.push("Çevrilen gün sayısı yedi yüz otuzu aşıyor.");
  return cikti({
    sonuc: { baslik: "Hapisten adli para cezasına çevirme", buyuk: tlMetni(toplam), alt: `${hapisGun} gün × ${tlMetni(miktar)}` },
    satirlar: [
      { ne: `Hapis ${sureMetni(s.yil, s.ay, s.gun)} = ${hapisGun} gün`, kural: "TCK m.49 (yıl 12 ay, ay 30 gün)" },
      { ne: `Her gün hapis için bir gün adli para cezası: ${hapisGun} gün × ${tlMetni(miktar)} = ${tlMetni(toplam)}`, kural: "TCK m.50/1-a" },
    ],
    dayanak: ["TCK m.50/1-a, m.52"],
    uyarilar,
    deger: { toplam, gun: hapisGun },
  });
}

/** 5275 m.106: the part not paid, in whole days of prison (at most three years). */
export function adliParayiHapseCevir(gun: number, miktar: Kurus, odenen: Kurus): Hesap {
  if (gun < GUN_ALT || gun > GUN_UST) return red("Gün sayısı geçersiz.");
  if (miktar < MIKTAR_ALT || miktar > MIKTAR_UST) return red("Bir gün karşılığı miktar yüz ile beş yüz lira arasındadır.");
  const toplam = (gun * miktar) as Kurus;
  if (odenen > toplam) return red("Ödenen tutar adli para cezasından büyük olamaz.");
  const kalan = (toplam - odenen) as Kurus;
  const tamGun = Math.floor(kalan / miktar);
  const artan = (kalan - tamGun * miktar) as Kurus;
  const hapis = Math.min(tamGun, HAPSE_UST);
  const s = cezaBol(hapis);
  return cikti({
    sonuc: { baslik: "Adli para cezasının hapse çevrilmesi", buyuk: sureMetni(s.yil, s.ay, s.gun), alt: `Ödenmeyen ${tlMetni(kalan)}` },
    satirlar: [
      { ne: `Adli para cezası ${gun} gün × ${tlMetni(miktar)} = ${tlMetni(toplam)}`, kural: "TCK m.52/1" },
      { ne: `Ödenmeyen kısım ${tlMetni(toplam)} − ${tlMetni(odenen)} = ${tlMetni(kalan)}`, kural: "5275 m.106/3" },
      { ne: `${tlMetni(kalan)} ÷ ${tlMetni(miktar)} = ${tamGun} tam gün${artan ? `; artan ${tlMetni(artan)} hapse çevrilmez` : ""}`, kural: "5275 m.106/3, m.106/11" },
      ...(tamGun > HAPSE_UST ? [{ ne: `Hapis süresi üç yılı geçemez; ${HAPSE_UST} gün alındı`, kural: "5275 m.106/7" }] : []),
    ],
    dayanak: ["5275 sayılı Kanun m.106"],
    uyarilar: [
      "Hükümlü, hapse girmeden önce kamuya yararlı işte çalıştırılır; iki saat çalışma bir gün hapse karşılık gelir (m.106/3).",
      "Hapis yattığı veya çalıştığı günlere karşılık gelmeyen parayı ödeyen hükümlü çıkar (m.106/8).",
      "Suç tarihinde çocuk olan hükümlüye verilen adli para cezası hapse çevrilemez (m.106/4); birden fazla ilamda çevrilen hapis toplamı beş yılı geçemez (m.106/7).",
      ...(artan ? ["Artan tutar 6183 sayılı Kanuna göre tahsil edilir (m.106/11)."] : []),
    ],
    deger: { gun: hapis, kalan, artan },
  });
}

export const adliParaTanim: HesapTanim = {
  id: "adliparacezasi",
  grup: "Ceza",
  ad: "Adli para cezası",
  ne: "Gün × miktar, hapisten çevirme ve ödenmeyen kısmın hapse çevrilmesi.",
  alanlar: [
    {
      ad: "islem",
      etiket: "Hesap",
      tur: "secim",
      varsayilan: "hesapla",
      secenekler: [
        { deger: "hesapla", etiket: "Gün sayısı × bir gün karşılığı" },
        { deger: "hapisten", etiket: "Hapisten adli para cezasına çevirme" },
        { deger: "hapse", etiket: "Ödenmeyen kısmın hapse çevrilmesi" },
      ],
    },
    { ad: "gun", etiket: "Adli para cezası (gün)", tur: "tam", istege: true, not: "5 ile 730 arası" },
    { ad: "miktar", etiket: "Bir gün karşılığı miktar", tur: "para", not: "100 ile 500 lira arası" },
    { ad: "hapis", etiket: "Hapis cezası", tur: "sure", istege: true, not: "Örnek 8 ay 15 gün" },
    { ad: "odenen", etiket: "Ödenen tutar", tur: "para", istege: true },
    { ad: "taksit", etiket: "Taksit sayısı", tur: "tam", istege: true, not: "En az 4" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const islem = d.sec("islem");
    if (islem === "hapisten") {
      const h = d.sureO("hapis");
      return h ? hapisiAdliParayaCevir(cezaGun(h), d.para("miktar")) : red("Hapis cezası girilmedi.");
    }
    if (!d.var("gun")) return red("Adli para cezası (gün) girilmedi.");
    if (islem === "hapse") return adliParayiHapseCevir(d.tam("gun"), d.para("miktar"), d.paraO("odenen") ?? (0 as Kurus));
    return adliParaCezasi(d.tam("gun"), d.para("miktar"), d.tamO("taksit"));
  },
};

