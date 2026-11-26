import type { Kurus } from "../../../cekirdek/para";
import { oku, oranlaK, red, tlMetni, yuzdeAl, yuzdeMetni, type Hesap, type HesapTanim } from "../isCezaKit";
import { cikti } from "./ortak";

export interface FazlaMesaiGirdi {
  /** Aylık brüt ücret the hourly pay is taken from. */
  aylik: Kurus;
  /** Weekly overtime hours, thousandths (7,5 → 7500). */
  haftalikSaat: number;
  hafta: number;
  /** Monthly working hours the pay is divided by (45 × 5 = 225). */
  aylikSaat: number;
  /** Zam, yüzde binde (50 → 50 000). */
  zam: number;
  /** Hakkaniyet indirimi, yüzde binde. */
  indirim?: number | undefined;
}

/** 4857 m.41: weekly work above 45 hours is paid at the hourly wage plus the zam. */
export function fazlaMesai(g: FazlaMesaiGirdi): Hesap {
  if (g.aylikSaat <= 0) return red("Aylık çalışma saati sıfırdan büyük olmalı.");
  if (g.aylik <= 0) return red("Aylık brüt ücret sıfırdan büyük olmalı.");
  if (g.haftalikSaat <= 0 || g.hafta <= 0) return red("Fazla çalışma saati ve hafta sayısı sıfırdan büyük olmalı.");
  if ((g.indirim ?? 0) > 100_000) return red("Hakkaniyet indirimi yüzü geçemez.");
  const saatlik = oranlaK(g.aylik, 1, g.aylikSaat);
  const toplamSaat1000 = g.haftalikSaat * g.hafta;
  const brutTam = oranlaK(g.aylik * toplamSaat1000, 100000 + g.zam, g.aylikSaat * 1000 * 100000);
  const indirim = g.indirim ? (yuzdeAl(brutTam, g.indirim) ?? (0 as Kurus)) : (0 as Kurus);
  const brut = (brutTam - indirim) as Kurus;
  const saatMetni = `${Math.floor(toplamSaat1000 / 1000)}${toplamSaat1000 % 1000 ? `,${String(toplamSaat1000 % 1000).padStart(3, "0").replace(/0+$/, "")}` : ""}`;
  return cikti({
    sonuc: {
      baslik: "Fazla mesai ücreti",
      buyuk: tlMetni(brut),
      alt: `${saatMetni} saat · brüt`,
      kalemler: [
        { ad: "Fazla çalışma ücreti", deger: tlMetni(brutTam) },
        ...(indirim ? [{ ad: `Hakkaniyet indirimi (${yuzdeMetni(g.indirim ?? 0)})`, deger: `-${tlMetni(indirim)}` }] : []),
        { ad: "Brüt tutar", deger: tlMetni(brut) },
      ],
    },
    satirlar: [
      { ne: `Saatlik ücret ${tlMetni(g.aylik)} ÷ ${g.aylikSaat} = ${tlMetni(saatlik)}`, kural: "4857 m.32, m.63" },
      { ne: `Toplam fazla çalışma: haftada ${g.haftalikSaat / 1000} saat × ${g.hafta} hafta = ${saatMetni} saat`, kural: "4857 m.41" },
      { ne: `Zamlı saatlik ücret: saatlik ücret × (1 + ${yuzdeMetni(g.zam)})`, kural: g.zam === 25000 ? "4857 m.41/4" : "4857 m.41/3" },
      { ne: `${saatMetni} saat × ${tlMetni(saatlik)} × ${(100000 + g.zam) / 100000} = ${tlMetni(brutTam)}`, kural: "4857 m.41" },
      ...(indirim ? [{ ne: `Hakkaniyet indirimi ${yuzdeMetni(g.indirim ?? 0)}: ${tlMetni(indirim)}; kalan ${tlMetni(brut)}`, kural: "Yargıtay uygulaması" }] : []),
    ],
    dayanak: ["4857 sayılı İş Kanunu m.41, m.63"],
    uyarilar: [
      "Fazla çalışmanın varlığı ve süresi tanık, puantaj ve bordro kayıtlarıyla ispatlanır; bordroda ödenen tutarlar ayrıca düşülür.",
      "Aynı 7,5 saat hem fazla mesai hem hafta tatili ücreti olarak iki kez hesaplanamaz (Yargıtay 9. HD 2025/10180 E., 2026/1424 K.). Aynı saatleri iki kalemde birden istemediğinizi kontrol edin.",
      "Yıllık 270 saati aşan fazla çalışma yasaktır; ücret yine de ödenir (4857 m.41; Fazla Çalışma Yönetmeliği).",
    ],
    deger: { saatlik, brut, indirim },
  });
}

export const fazlaMesaiTanim: HesapTanim = {
  id: "fazlamesai",
  grup: "İş hukuku",
  ad: "Fazla mesai",
  ne: "Haftalık 45 saati aşan çalışmanın zamlı ücreti.",
  alanlar: [
    { ad: "aylik", etiket: "Aylık brüt ücret", tur: "para" },
    { ad: "haftalikSaat", etiket: "Haftalık fazla çalışma (saat)", tur: "sayi", not: "Örnek 7,5" },
    { ad: "hafta", etiket: "Hafta sayısı", tur: "tam" },
    { ad: "aylikSaat", etiket: "Aylık çalışma saati", tur: "tam", varsayilan: "225", not: "Haftalık 45 saat için 225" },
    {
      ad: "zam",
      etiket: "Zam",
      tur: "secim",
      varsayilan: "50",
      secenekler: [{ deger: "50", etiket: "Yüzde 50 (fazla çalışma)" }, { deger: "25", etiket: "Yüzde 25 (fazla sürelerle çalışma)" }],
    },
    { ad: "indirim", etiket: "Hakkaniyet indirimi (%)", tur: "yuzde", istege: true, not: "Tanıkla ispatta uygulanıyorsa" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return fazlaMesai({ aylik: d.para("aylik"), haftalikSaat: d.sayi("haftalikSaat"), hafta: d.tam("hafta"), aylikSaat: d.tam("aylikSaat"), zam: d.tam("zam") * 1000, indirim: d.sayiO("indirim") });
  },
};

/** 4857 m.46, 47: worked weekly rest day or public holiday. */
export function tatilCalismasi(g: { aylik: Kurus; gun1000: number; carpan: number; tur: "hafta" | "ubgt"; aciklama: string }): Hesap {
  if (g.aylik <= 0) return red("Aylık brüt ücret sıfırdan büyük olmalı.");
  const gunluk = oranlaK(g.aylik, 1, 30);
  const brut = oranlaK(g.aylik, g.gun1000 * g.carpan, 30 * 1000 * 1000);
  const gunMetni = String(g.gun1000 / 1000).replace(".", ",");
  const ad = g.tur === "hafta" ? "Hafta tatili ücreti" : "Genel tatil (UBGT) ücreti"; // katman: baslik-degil
  const carpanMetni = String(g.carpan / 1000).replace(".", ",");
  return cikti({
    sonuc: { baslik: ad, buyuk: tlMetni(brut), alt: `${gunMetni} gün · brüt`, kalemler: [{ ad: "Günlük ücret", deger: tlMetni(gunluk) }, { ad: "Brüt tutar", deger: tlMetni(brut) }] },
    satirlar: [
      { ne: `Günlük ücret ${tlMetni(g.aylik)} ÷ 30 = ${tlMetni(gunluk)}`, kural: "4857 m.32" },
      { ne: `${gunMetni} gün × ${carpanMetni} × ${tlMetni(gunluk)} = ${tlMetni(brut)}`, kural: g.tur === "hafta" ? "4857 m.46, 63" : "2429 m.3; 4857 m.47" },
      { ne: g.aciklama },
    ],
    dayanak: g.tur === "hafta" ? ["4857 sayılı İş Kanunu m.46, m.63"] : ["2429 sayılı Ulusal Bayram ve Genel Tatiller Hakkında Kanun m.3", "4857 sayılı İş Kanunu m.47"],
    uyarilar: ["Çalışılan günlerin sayısı puantaj, bordro ve tanıkla ispatlanır; bordroda ödenen tutarlar ayrıca düşülür.", "Aynı 7,5 saat hem fazla mesai hem hafta tatili ücreti olarak iki kez hesaplanamaz (Yargıtay 9. HD 2025/10180 E., 2026/1424 K.). Aynı saatleri iki kalemde birden istemediğinizi kontrol edin.",],
    deger: { gunluk, brut },
  });
}

export const haftaTatiliTanim: HesapTanim = {
  id: "haftatatili",
  grup: "İş hukuku",
  ad: "Hafta tatili ücreti",
  ne: "Hafta tatilinde çalışılan günlerin zamlı ücreti.",
  alanlar: [
    { ad: "aylik", etiket: "Aylık brüt ücret", tur: "para" },
    { ad: "gun", etiket: "Çalışılan hafta tatili günü", tur: "tam" },
    { ad: "zam", etiket: "Zam (%)", tur: "yuzde", varsayilan: "50", not: "Aylık ücretlide hafta tatili ücreti maaşa dahildir; ek ödeme günlük ücretin yüzde 50 zamlısıdır" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    if (d.tam("gun") <= 0) return red("Gün sayısı sıfırdan büyük olmalı.");
    return tatilCalismasi({ aylik: d.para("aylik"), gun1000: d.tam("gun") * 1000, carpan: 1000 + Math.round(d.sayi("zam") / 100), tur: "hafta", aciklama: "Hafta tatili ücreti aylık ücrete dahil olduğundan çalışılan gün için günlük ücret zamlı ödenir." });
  },
};

export const ubgtTanim: HesapTanim = {
  id: "ubgt",
  grup: "İş hukuku",
  ad: "Genel tatil (UBGT) ücreti",
  ne: "Ulusal bayram ve genel tatil günlerinde çalışılan günlerin ücreti.",
  alanlar: [
    { ad: "aylik", etiket: "Aylık brüt ücret", tur: "para" },
    { ad: "gun", etiket: "Çalışılan genel tatil günü", tur: "sayi", not: "Yarım gün için 0,5" },
    {
      ad: "ucretTuru",
      etiket: "Ücret türü (bordro)",
      tur: "secim",
      varsayilan: "aylik",
      secenekler: [
        { deger: "aylik", etiket: "Aylık ücretli (maaşta ödenir: çalışılan gün için +1 gün)" },
        { deger: "gunluk", etiket: "Günlük ya da saatlik ücretli (+2 gün)" },
      ],
      not: "Varsayılan aylık. Büronuzun bordro uygulaması farklıysa seçimi değiştirin",
    },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    if (d.sayi("gun") <= 0) return red("Gün sayısı sıfırdan büyük olmalı.");
    const gunluk = d.sec("ucretTuru") === "gunluk";
    const h = tatilCalismasi({
      aylik: d.para("aylik"),
      gun1000: d.sayi("gun"),
      carpan: gunluk ? 2000 : 1000,
      tur: "ubgt",
      aciklama: gunluk ? "Günlük ya da saatlik ücretlide tatil günü ücreti ödenmediği için çalışılan her gün için iki günlük ücret hesaplanır." : "Aylık ücretlide tatil günü ücreti maaşta ödendiği için çalışılan her gün için ayrıca bir günlük ücret eklenir.",
    });
    if (!h.ok) return h;
    const diger = tatilCalismasi({ aylik: d.para("aylik"), gun1000: d.sayi("gun"), carpan: gunluk ? 1000 : 2000, tur: "ubgt", aciklama: "" });
    const digerBrut = diger.ok ? tlMetni(diger.deger.brut as Kurus) : "";
    return { ...h, uyarilar: [`Karar (olgulara göre; avukat sonradan değiştirebilir): varsayılan ücret türü aylıktır (+1 gün). ${gunluk ? "Bu hesapta günlük/saatlik (+2 gün) seçildi" : "Günlük ya da saatlik ücretlide +2 gün alınır"}; ${gunluk ? "aylık" : "günlük/saatlik"} seçilseydi brüt tutar ${digerBrut} olurdu.`, ...h.uyarilar] };
  },
};
