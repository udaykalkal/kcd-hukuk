import type { Kurus } from "../../../cekirdek/para";
import { ayEkle, gunEkle, oku, oranlaK, red, sureHesapla, sureMetni, tlMetni, trTarih, yuzdeAl, yuzdeMetni, type Alan, type Hesap, type HesapTanim } from "../isCezaKit";
import { CIKIS_ALANI, cikti, ucretSart, DAMGA_ALANI, GIRIS_ALANI, GIYDIRILMIS_ALANI, GV_ORANI_ALANI } from "./ortak";

/** True on the one day where the text of m.17 allows both 4 and 6 weeks: service of exactly one and a half years. */
export const tamBirBucukYil = (giris: string, cikis: string): boolean => gunEkle(cikis, 1) === ayEkle(giris, 18);
export const BIR_BUCUK_YIL_UYARISI = "Karar (olgulara göre; avukat sonradan değiştirebilir): Hizmet süresi tam bir buçuk yıl: 4857 m.17 metnini düz okuyunca bu sınırda 6 hafta alındı; Çalışma Bakanlığı SSS yanıtı 4 hafta diyor. Gerekirse 4 hafta ile karşılaştırın.";

/** 4857 m.17: the notice period in weeks by the length of service. */
export function ihbarHafta(giris: string, cikis: string): number {
  const son = gunEkle(cikis, 1);
  if (son < ayEkle(giris, 6)) return 2;
  if (son < ayEkle(giris, 18)) return 4;
  // "üç yıldan fazla" (4857 m.17): exactly three years is still six weeks.
  if (son <= ayEkle(giris, 36)) return 6;
  return 8;
}

export interface IhbarGirdi {
  giris: string;
  cikis: string;
  aylik: Kurus;
  damga: number;
  /** Gelir vergisi dilimi, yüzde binde; undefined shows no income-tax line. */
  gv?: number | undefined;
  /** A longer notice period fixed by the contract, in weeks. */
  sozlesmeHafta?: number | undefined;
}

export function ihbar(g: IhbarGirdi): Hesap {
  if (g.giris > g.cikis) return red("Çıkış tarihi giriş tarihinden önce olamaz.");
  const u0 = ucretSart(g.aylik);
  if (u0) return u0;
  const s = sureHesapla(g.giris, g.cikis);
  const yasal = ihbarHafta(g.giris, g.cikis);
  const hafta = g.sozlesmeHafta !== undefined && g.sozlesmeHafta > yasal ? g.sozlesmeHafta : yasal;
  const gun = hafta * 7;
  const gunluk = oranlaK(g.aylik, 1, 30);
  const brut = oranlaK(g.aylik, gun, 30);
  const damga = yuzdeAl(brut, g.damga) ?? (0 as Kurus);
  const gv = g.gv === undefined ? (0 as Kurus) : (yuzdeAl(brut, g.gv) ?? (0 as Kurus));
  const net = (brut - damga - gv) as Kurus;
  return cikti({
    sonuc: {
      baslik: "İhbar tazminatı",
      buyuk: tlMetni(net),
      alt: `Brüt ${tlMetni(brut)} · ${hafta} haftalık ihbar süresi`,
      kalemler: [
        { ad: "Brüt ihbar tazminatı", deger: tlMetni(brut) },
        { ad: "Damga vergisi", deger: tlMetni(damga) },
        ...(g.gv === undefined ? [] : [{ ad: `Gelir vergisi (${yuzdeMetni(g.gv)})`, deger: tlMetni(gv) }]),
        { ad: "Net ihbar tazminatı", deger: tlMetni(net) },
      ],
    },
    satirlar: [
      { ne: `Çalışma süresi ${trTarih(g.giris)} – ${trTarih(g.cikis)}: ${sureMetni(s.yil, s.ay, s.gun)}`, kural: "4857 m.17" },
      { ne: `Bildirim süresi: ${yasal} hafta${hafta !== yasal ? `; sözleşmedeki ${hafta} hafta esas alındı` : ""}`, kural: "4857 m.17/1" },
      { ne: `${hafta} hafta × 7 = ${gun} gün`, kural: "4857 m.17/2" },
      { ne: `Günlük giydirilmiş ücret ${tlMetni(g.aylik)} ÷ 30 = ${tlMetni(gunluk)}`, kural: "4857 m.17" },
      { ne: `${gun} gün × ${tlMetni(g.aylik)} ÷ 30 = ${tlMetni(brut)}`, kural: "4857 m.17" },
      { ne: `Damga vergisi ${yuzdeMetni(g.damga)}: ${tlMetni(damga)}`, kural: "488 sayılı Kanun" },
      ...(g.gv === undefined ? [] : [{ ne: `Gelir vergisi ${yuzdeMetni(g.gv)}: ${tlMetni(gv)}`, kural: "193 sayılı Kanun" }]),
    ],
    dayanak: ["4857 sayılı İş Kanunu m.17", "Damga vergisi oranı tablosu"],
    uyarilar: [
      ...(tamBirBucukYil(g.giris, g.cikis) ? [BIR_BUCUK_YIL_UYARISI] : []),
      "İhbar süresi verilmediyse veya peşin ödenmediyse doğar; feshin türü ayrıca değerlendirilir.",
      ...(g.gv === undefined ? ["Gelir vergisi, kümülatif matraha göre bordro hesabıyla bulunur; burada gösterilmedi."] : ["Gelir vergisi dilimi yazılan oranla alındı; gerçek kesinti kümülatif matraha göre değişir."]),
    ],
    deger: { hafta, gun, brut, damga, gv, net },
  });
}

export const ihbarAlanlari: readonly Alan[] = [
  GIRIS_ALANI,
  CIKIS_ALANI,
  GIYDIRILMIS_ALANI,
  { ad: "sozlesmeHafta", etiket: "Sözleşmedeki ihbar süresi (hafta)", tur: "tam", istege: true, not: "Yasal süreden uzunsa yazın" },
  DAMGA_ALANI,
  GV_ORANI_ALANI,
];

export const ihbarTanim: HesapTanim = {
  id: "ihbar",
  grup: "İş hukuku",
  ad: "İhbar tazminatı",
  ne: "Çalışma süresine göre ihbar süresi ve brüt, net ihbar tazminatı.",
  alanlar: ihbarAlanlari,
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return ihbar({ giris: d.tarih("giris"), cikis: d.tarih("cikis"), aylik: d.para("aylik"), damga: d.sayi("damga"), gv: d.sayiO("gv"), sozlesmeHafta: d.tamO("sozlesmeHafta") });
  },
};
