import type { Kurus } from "../../../cekirdek/para";
import { oku, oranlaK, red, tlMetni, type Alan, type Hesap, type HesapTanim } from "../isCezaKit";
import { cikti } from "./ortak";

export interface GiydirilmisGirdi {
  ciplak: Kurus;
  yol?: Kurus | undefined;
  yemek?: Kurus | undefined;
  prim?: Kurus | undefined;
  /** Paid once or a few times a year; a twelfth of the yearly total belongs to the month. */
  yillik?: Kurus | undefined;
  diger?: Kurus | undefined;
}

/** Çıplak ücret plus the regular benefits, by month; the yearly payments count as a twelfth. */
export function giydirilmis(g: GiydirilmisGirdi): Hesap {
  const yillikAy = g.yillik ? oranlaK(g.yillik, 1, 12) : (0 as Kurus);
  const kalemler = [
    { ad: "Çıplak ücret", k: g.ciplak },
    { ad: "Yol", k: g.yol ?? (0 as Kurus) },
    { ad: "Yemek", k: g.yemek ?? (0 as Kurus) },
    { ad: "Aylık prim", k: g.prim ?? (0 as Kurus) },
    { ad: "Yıllık ödemelerin onikide biri", k: yillikAy },
    { ad: "Diğer düzenli ödemeler", k: g.diger ?? (0 as Kurus) },
  ].filter((x) => x.k > 0 || x.ad === "Çıplak ücret");
  const aylik = kalemler.reduce((t, x) => (t + x.k) as Kurus, 0 as Kurus);
  const gunluk = oranlaK(aylik, 1, 30);
  return cikti({
    sonuc: { baslik: "Giydirilmiş brüt ücret", buyuk: tlMetni(aylik), alt: `Günlük ${tlMetni(gunluk)}`, kalemler: kalemler.map((x) => ({ ad: x.ad, deger: tlMetni(x.k) })) },
    satirlar: [
      ...kalemler.map((x) => ({ ne: `${x.ad}: ${tlMetni(x.k)}`, ...(x.ad.startsWith("Yıllık") ? { kural: "yıllık toplam ÷ 12" } : {}) })),
      { ne: `Giydirilmiş aylık brüt ücret: ${tlMetni(aylik)}`, kural: "4857 m.32; Yargıtay uygulaması" },
      { ne: `Günlük ücret (aylık ÷ 30): ${tlMetni(gunluk)}`, kural: "1475 m.14" },
    ],
    dayanak: ["Kıdem ve ihbar tazminatı giydirilmiş (çıplak ücret ve para ile ölçülebilen düzenli ödemeler dahil) brüt ücretle hesaplanır (1475 m.14, 4857 m.17)."],
    uyarilar: ["Hakkın ücret sayılıp sayılmadığı ve ödemenin düzenli olup olmadığı dosyadaki belgelere göre değerlendirilir."],
    deger: { aylik, gunluk },
  });
}

const PARA = (ad: string, etiket: string, istege = true, not?: string): Alan => ({ ad, etiket, tur: "para", ...(istege ? { istege } : {}), ...(not ? { not } : {}) });

export const giydirilmisTanim: HesapTanim = {
  id: "giydirilmis",
  grup: "İş hukuku",
  ad: "Giydirilmiş ücret",
  ne: "Çıplak ücret ile düzenli ödemelerden aylık ve günlük giydirilmiş ücret.",
  alanlar: [
    PARA("ciplak", "Aylık çıplak brüt ücret", false),
    PARA("yol", "Aylık yol yardımı"),
    PARA("yemek", "Aylık yemek yardımı"),
    PARA("prim", "Aylık düzenli prim"),
    PARA("yillik", "Yıllık ikramiye ve benzeri toplam", true, "Bir yılda ödenenlerin toplamı; onikide biri alınır"),
    PARA("diger", "Diğer aylık düzenli ödemeler"),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    if (d.para("ciplak") <= 0) return red("Çıplak ücret sıfırdan büyük olmalı.");
    return giydirilmis({ ciplak: d.para("ciplak"), yol: d.paraO("yol"), yemek: d.paraO("yemek"), prim: d.paraO("prim"), yillik: d.paraO("yillik"), diger: d.paraO("diger") });
  },
};
