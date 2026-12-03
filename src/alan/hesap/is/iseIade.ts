import type { Kurus } from "../../../cekirdek/para";
import { oku, oranlaK, red, tlMetni, yuzdeAl, yuzdeMetni, type Hesap, type HesapTanim } from "../isCezaKit";
import { cikti, DAMGA_ALANI, UCRET_GUNU_ALANI, ucretSart } from "./ortak";

export interface IseIadeGirdi {
  /** Giydirilmiş aylık brüt ücret. */
  aylik: Kurus;
  /** Months the worker waited without work until the decision became final, thousandths. */
  bosta: number;
  /** Other monthly rights the worker lost in that time (not already in the giydirilmiş ücret). */
  digerAylik?: Kurus | undefined;
  /** The worker applied within one month and the employer did not take him back. */
  baslatilmadi: boolean;
  /** Işe başlatmama tazminatı, months, thousandths (4 to 8). */
  baslatmamaAy: number;
  damga?: number | undefined;
}

/** 4857 m.21: up to four months' pay for the idle time, and four to eight months if the worker is not taken back. */
export function iseIade(g: IseIadeGirdi): Hesap {
  const u0 = ucretSart(g.aylik);
  if (u0) return u0;
  if (g.bosta < 0) return red("Boşta geçen süre eksi olamaz.");
  const bostaUygulanan = Math.min(g.bosta, 4000);
  const aylikToplam = ((g.aylik as number) + ((g.digerAylik as number | undefined) ?? 0)) as Kurus;
  const bostaTutar = oranlaK(aylikToplam, bostaUygulanan, 1000);
  let tazminat = 0 as Kurus;
  if (g.baslatilmadi) {
    if (g.baslatmamaAy < 4000 || g.baslatmamaAy > 8000) return red("İşe başlatmama tazminatı dört ile sekiz aylık ücret arasındadır (4857 m.21/1).");
    tazminat = oranlaK(g.aylik, g.baslatmamaAy, 1000);
  }
  const damgaB = g.damga === undefined ? (0 as Kurus) : (yuzdeAl(bostaTutar, g.damga) ?? (0 as Kurus));
  const damgaT = g.damga === undefined ? (0 as Kurus) : (yuzdeAl(tazminat, g.damga) ?? (0 as Kurus));
  const toplam = (bostaTutar + tazminat) as Kurus;
  const aylarMetni = (m: number) => String(m / 1000).replace(".", ",");
  return cikti({
    sonuc: {
      baslik: "İşe iade alacakları",
      buyuk: tlMetni(toplam),
      alt: g.baslatilmadi ? "Boşta geçen süre ücreti ve işe başlatmama tazminatı · brüt" : "Boşta geçen süre ücreti ve diğer haklar · brüt",
      kalemler: [
        { ad: "Boşta geçen süre ücreti ve diğer haklar", deger: tlMetni(bostaTutar) },
        ...(g.baslatilmadi ? [{ ad: "İşe başlatmama tazminatı", deger: tlMetni(tazminat) }] : []),
        { ad: "Toplam brüt", deger: tlMetni(toplam) },
        ...(g.damga === undefined ? [] : [{ ad: "Damga vergisi (toplam)", deger: tlMetni((damgaB + damgaT) as Kurus) }]),
      ],
    },
    satirlar: [
      { ne: `Boşta geçen süre ${aylarMetni(g.bosta)} ay${g.bosta > 4000 ? "; en çok dört ay ödenir" : ""}: ${aylarMetni(bostaUygulanan)} ay`, kural: "4857 m.21/3" },
      { ne: `${aylarMetni(bostaUygulanan)} ay × ${tlMetni(aylikToplam)} = ${tlMetni(bostaTutar)}`, kural: "4857 m.21/3" },
      ...(g.baslatilmadi
        ? [{ ne: `İşe başlatmama tazminatı ${aylarMetni(g.baslatmamaAy)} ay × ${tlMetni(g.aylik)} = ${tlMetni(tazminat)}`, kural: "4857 m.21/1, m.21/5" }]
        : [{ ne: "İşçi işe başlatıldığı için işe başlatmama tazminatı yoktur", kural: "4857 m.21/2" }]),
      ...(g.damga === undefined ? [] : [{ ne: `Damga vergisi ${yuzdeMetni(g.damga)}: ${tlMetni((damgaB + damgaT) as Kurus)}`, kural: "488 sayılı Kanun" }]),
    ],
    dayanak: ["4857 sayılı İş Kanunu m.21", "Gelir vergisi, SGK primi ve damga vergisi kesintileri bordro hesabıyla ayrıca bulunur."],
    uyarilar: [
      "Boşta geçen süre ücreti ve diğer haklar için en çok dört ay ödenir.",
      "İşe başlatmama tazminatının kaç ay olacağını mahkeme takdir eder; feshin geçersizliği kararıyla birlikte belirlenir.",
      "7036 sayılı Kanundan beri işe iade davasında tutarları mahkeme, dava tarihindeki ücret üzerinden belirler (4857 m.21). Aylık ücreti dava tarihine göre girin; fesih tarihindeki ücret farklıysa dava tarihindekini esas alın.",
      ...(g.damga === undefined ? ["Damga vergisi oranı girilmediği için kesinti gösterilmedi."] : []),
    ],
    deger: { bosta: bostaTutar, tazminat, toplam },
  });
}

export const iseIadeTanim: HesapTanim = {
  id: "iseiade",
  grup: "İş hukuku",
  ad: "İşe iade",
  ne: "Boşta geçen süre ücreti, diğer haklar ve işe başlatmama tazminatı.",
  alanlar: [
    { ad: "aylik", etiket: "Aylık giydirilmiş brüt ücret", tur: "para" },
    { ad: "bosta", etiket: "Boşta geçen süre (ay)", tur: "sayi", not: "En çok 4 ay ödenir" },
    { ad: "digerAylik", etiket: "Aylık diğer haklar", tur: "para", istege: true, not: "Giydirilmiş ücrete girmeyen aylık haklar" },
    { ad: "baslatilmadi", etiket: "İşçi başvurdu, işveren işe başlatmadı", tur: "evet", varsayilan: "evet" },
    { ad: "baslatmamaAy", etiket: "İşe başlatmama tazminatı (ay)", tur: "sayi", istege: true, varsayilan: "4", not: "4 ile 8 arası" },
    { ...DAMGA_ALANI, istege: true },
    UCRET_GUNU_ALANI,
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const baslatilmadi = d.evet("baslatilmadi");
    if (baslatilmadi && !d.var("baslatmamaAy")) return red("İşe başlatmama tazminatı (ay) girilmedi.");
    return iseIade({ aylik: d.para("aylik"), bosta: d.sayi("bosta"), digerAylik: d.paraO("digerAylik"), baslatilmadi, baslatmamaAy: d.sayiO("baslatmamaAy") ?? 0, damga: d.sayiO("damga") });
  },
};
