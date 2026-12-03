import type { Kurus } from "../../../cekirdek/para";
import { oku, oranlaK, red, tlMetni, yuzdeAl, yuzdeMetni, type Hesap, type HesapTanim } from "../isCezaKit";
import { cikti, DAMGA_ALANI, GIYDIRILMIS_ALANI, UCRET_GUNU_ALANI, ucretSart } from "./ortak";
import { BIR_BUCUK_YIL_UYARISI, ihbar, ihbarAlanlari, ihbarHafta, tamBirBucukYil } from "./ihbar";

function damgali(brut: Kurus, damga: number): { damga: Kurus; net: Kurus } {
  const d = yuzdeAl(brut, damga) ?? (0 as Kurus);
  return { damga: d, net: (brut - d) as Kurus };
}

/** 4857 m.17/6: bad-faith termination of an indefinite contract outside the job-security scope pays three times the notice pay. */
export function kotuNiyet(g: { giris: string; cikis: string; aylik: Kurus; damga: number }): Hesap {
  const ih = ihbar({ giris: g.giris, cikis: g.cikis, aylik: g.aylik, damga: g.damga });
  if (!ih.ok) return ih;
  const hafta = ihbarHafta(g.giris, g.cikis);
  const ihbarBrut = ih.deger.brut as Kurus;
  const brut = (ihbarBrut * 3) as Kurus;
  const { damga, net } = damgali(brut, g.damga);
  return cikti({
    sonuc: { baslik: "Kötü niyet tazminatı", buyuk: tlMetni(net), alt: `Brüt ${tlMetni(brut)}`, kalemler: [{ ad: "Brüt kötü niyet tazminatı", deger: tlMetni(brut) }, { ad: "Damga vergisi", deger: tlMetni(damga) }, { ad: "Net", deger: tlMetni(net) }] },
    satirlar: [
      { ne: `İhbar süresi ${hafta} hafta; ihbar tazminatı ${tlMetni(ihbarBrut)}`, kural: "4857 m.17/1" },
      { ne: `${tlMetni(ihbarBrut)} × 3 = ${tlMetni(brut)}`, kural: "4857 m.17/6" },
      { ne: `Damga vergisi ${yuzdeMetni(g.damga)}: ${tlMetni(damga)}; net ${tlMetni(net)}`, kural: "488 sayılı Kanun" },
    ],
    dayanak: ["4857 sayılı İş Kanunu m.17/6", "Damga vergisi oranı tablosu"],
    uyarilar: [...(tamBirBucukYil(g.giris, g.cikis) ? [BIR_BUCUK_YIL_UYARISI] : []), "Kötü niyet tazminatı, iş güvencesi hükümlerinin uygulanmadığı işçiler için söz konusudur; ihbar tazminatından ayrıca istenir."],
    deger: { brut, damga, net, hafta },
  });
}

export const kotuNiyetTanim: HesapTanim = {
  id: "kotuniyet",
  grup: "İş hukuku",
  ad: "Kötü niyet tazminatı",
  ne: "İhbar süresinin üç katı ücret tutarında tazminat.",
  alanlar: ihbarAlanlari.filter((a) => !["sozlesmeHafta", "gv"].includes(a.ad)),
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return kotuNiyet({ giris: d.tarih("giris"), cikis: d.tarih("cikis"), aylik: d.para("aylik"), damga: d.sayi("damga") });
  },
};

/** 4857 m.5/6: up to four months' wages, plus the rights the worker lost. */
export function ayrimcilik(g: { aylik: Kurus; ay: number; yoksun?: Kurus | undefined; damga: number }): Hesap {
  const u0 = ucretSart(g.aylik);
  if (u0) return u0;
  if (g.ay <= 0) return red("Ay sayısı sıfırdan büyük olmalı.");
  if (g.ay > 4000) return red("Ayrımcılık tazminatı en çok dört aylık ücret tutarındadır (4857 m.5/6).");
  const tazminat = oranlaK(g.aylik, g.ay, 1000);
  const yoksun = g.yoksun ?? (0 as Kurus);
  const { damga, net } = damgali(tazminat, g.damga);
  return cikti({
    sonuc: { baslik: "Ayrımcılık tazminatı", buyuk: tlMetni(net), alt: `Brüt ${tlMetni(tazminat)}${yoksun ? ` · yoksun bırakılan haklar ${tlMetni(yoksun)} ayrıca` : ""}`, kalemler: [{ ad: "Brüt ayrımcılık tazminatı", deger: tlMetni(tazminat) }, { ad: "Damga vergisi", deger: tlMetni(damga) }, { ad: "Net", deger: tlMetni(net) }, ...(yoksun ? [{ ad: "Yoksun bırakılan haklar (ayrıca)", deger: tlMetni(yoksun) }] : [])] },
    satirlar: [
      { ne: `${tlMetni(g.aylik)} × ${g.ay / 1000} ay = ${tlMetni(tazminat)}`, kural: "4857 m.5/6" },
      { ne: `Damga vergisi ${yuzdeMetni(g.damga)}: ${tlMetni(damga)}; net ${tlMetni(net)}`, kural: "488 sayılı Kanun" },
      ...(yoksun ? [{ ne: `Yoksun bırakıldığı haklar ${tlMetni(yoksun)} ayrıca ödenir`, kural: "4857 m.5/6" }] : []),
    ],
    dayanak: ["4857 sayılı İş Kanunu m.5/6", "Damga vergisi oranı tablosu"],
    uyarilar: ["Kaç aylık ücrete hükmedileceği hâkimin takdirindedir; dört ay üst sınırdır."],
    deger: { tazminat, damga, net, yoksun },
  });
}

export const ayrimcilikTanim: HesapTanim = {
  id: "ayrimcilik",
  grup: "İş hukuku",
  ad: "Ayrımcılık tazminatı",
  ne: "En çok dört aylık ücret tutarında tazminat ve yoksun kalınan haklar.",
  alanlar: [
    { ad: "aylik", etiket: "Aylık ücret", tur: "para" },
    { ad: "ay", etiket: "Tazminat (ay)", tur: "sayi", not: "En çok 4" },
    { ad: "yoksun", etiket: "Yoksun bırakılan haklar", tur: "para", istege: true },
    DAMGA_ALANI,
    UCRET_GUNU_ALANI,
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return ayrimcilik({ aylik: d.para("aylik"), ay: d.sayi("ay"), yoksun: d.paraO("yoksun"), damga: d.sayi("damga") });
  },
};

/** 6356 m.25/4: not less than one year's wages. */
export function sendikal(g: { aylik: Kurus; ay: number; damga: number }): Hesap {
  const u0 = ucretSart(g.aylik);
  if (u0) return u0;
  if (g.ay < 12000) return red("Sendikal tazminat bir yıllık ücretten az olamaz (6356 m.25/4).");
  const tazminat = oranlaK(g.aylik, g.ay, 1000);
  const { damga, net } = damgali(tazminat, g.damga);
  return cikti({
    sonuc: { baslik: "Sendikal tazminat", buyuk: tlMetni(net), alt: `Brüt ${tlMetni(tazminat)}`, kalemler: [{ ad: "Brüt sendikal tazminat", deger: tlMetni(tazminat) }, { ad: "Damga vergisi", deger: tlMetni(damga) }, { ad: "Net", deger: tlMetni(net) }] },
    satirlar: [
      { ne: `${tlMetni(g.aylik)} × ${g.ay / 1000} ay = ${tlMetni(tazminat)}`, kural: "6356 m.25/4" },
      { ne: `Damga vergisi ${yuzdeMetni(g.damga)}: ${tlMetni(damga)}; net ${tlMetni(net)}`, kural: "488 sayılı Kanun" },
    ],
    dayanak: ["6356 sayılı Sendikalar ve Toplu İş Sözleşmesi Kanunu m.25/4", "Damga vergisi oranı tablosu"],
    uyarilar: ["İş sözleşmesi sendikal nedenle feshedilmişse, işe iade hükümleri saklı kalmak üzere bir yıllık ücretten az olmamak üzere ödenir."],
    deger: { tazminat, damga, net },
  });
}

export const sendikalTanim: HesapTanim = {
  id: "sendikal",
  grup: "İş hukuku",
  ad: "Sendikal tazminat",
  ne: "Bir yıllık ücretten az olmamak üzere sendikal tazminat.",
  alanlar: [
    { ...GIYDIRILMIS_ALANI, etiket: "Aylık ücret" },
    { ad: "ay", etiket: "Tazminat (ay)", tur: "sayi", varsayilan: "12", not: "En az 12" },
    DAMGA_ALANI,
    UCRET_GUNU_ALANI,
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return sendikal({ aylik: d.para("aylik"), ay: d.sayi("ay"), damga: d.sayi("damga") });
  },
};
