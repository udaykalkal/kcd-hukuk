import { sonucYok } from "../gizli";
import type { Kurus } from "../../../cekirdek/para";
import { oku, oranlaK, red, sureHesapla, sureMetni, tlMetni, trTarih, yuzdeAl, yuzdeMetni, type Hesap, type HesapTanim } from "../isCezaKit";
import { CIKIS_ALANI, cikti, ucretSart, DAMGA_ALANI, GIRIS_ALANI, GIYDIRILMIS_ALANI } from "./ortak";

export interface KidemGirdi {
  giris: string;
  cikis: string;
  /** Giydirilmiş aylık brüt ücret. */
  aylik: Kurus;
  /** The ceiling in force on the day the contract ended. */
  tavan: Kurus;
  /** Damga vergisi, yüzde binde. */
  damga: number;
}

/** One month's pay for every full year, a twelfth of it for each month and a 365th for each day. */
export function kidem(g: KidemGirdi): Hesap {
  if (g.giris > g.cikis) return red("Çıkış tarihi giriş tarihinden önce olamaz.");
  const u0 = ucretSart(g.aylik);
  if (u0) return u0;
  const s = sureHesapla(g.giris, g.cikis);
  if (s.yil < 1) return red("Bir yıldan az çalışma için kıdem tazminatı doğmaz (1475 m.14).");
  const ucret = (g.aylik < g.tavan ? g.aylik : g.tavan) as Kurus;
  const tavanda = g.aylik > g.tavan;
  const pay = s.yil * 4380 + s.ay * 365 + s.gun * 12;
  const brut = oranlaK(ucret, pay, 4380);
  const damga = yuzdeAl(brut, g.damga) ?? (0 as Kurus);
  const net = (brut - damga) as Kurus;
  return cikti({
    sonuc: {
      baslik: "Kıdem tazminatı",
      buyuk: tlMetni(net),
      alt: `Brüt ${tlMetni(brut)} · damga vergisi ${tlMetni(damga)}`,
      kalemler: [
        { ad: "Brüt kıdem tazminatı", deger: tlMetni(brut) },
        { ad: "Damga vergisi", deger: tlMetni(damga) },
        { ad: "Net kıdem tazminatı", deger: tlMetni(net) },
      ],
    },
    satirlar: [
      { ne: `Çalışma süresi ${trTarih(g.giris)} – ${trTarih(g.cikis)}: ${sureMetni(s.yil, s.ay, s.gun)} (giriş ve çıkış günü dahil)`, kural: "1475 m.14" },
      { ne: `Giydirilmiş aylık brüt ücret ${tlMetni(g.aylik)}; tavan ${tlMetni(g.tavan)}${tavanda ? " — tavan uygulandı" : " — tavanın altında"}`, kural: "1475 m.14/son" },
      { ne: `Esas alınan aylık tutar ${tlMetni(ucret)}`, kural: "her tam yıl için 30 günlük ücret" },
      { ne: `${s.yil} yıl × ${tlMetni(ucret)} + ${s.ay} ay × ${tlMetni(ucret)} ÷ 12 + ${s.gun} gün × ${tlMetni(ucret)} ÷ 365 = ${tlMetni(brut)}`, kural: "1475 m.14" },
      { ne: `Damga vergisi ${yuzdeMetni(g.damga)} × ${tlMetni(brut)} = ${tlMetni(damga)}`, kural: "488 sayılı Kanun, (1) sayılı tablo" },
      { ne: `Net tutar ${tlMetni(brut)} − ${tlMetni(damga)} = ${tlMetni(net)}; gelir vergisi ve SGK kesintisi yoktur`, kural: "193 sayılı Kanun m.25/7" },
    ],
    dayanak: ["1475 sayılı İş Kanunu m.14 (halen yürürlükte)", "Kıdem tazminatı tavanı tablosu; damga vergisi oranı tablosu"],
    uyarilar: [
      ...(tavanda ? ["Ücret tavanın üzerinde; tavan, sözleşmenin sona erdiği günde geçerli olan tutardır."] : []),
      "Hakkın doğup doğmadığı (feshin türü, bir yıl şartı, haklı neden) ayrıca değerlendirilir.",
      "Süre kesirleri için ay ÷ 12 ve gün ÷ 365 uygulaması esas alınmıştır.",
    ],
    deger: { brut, damga, net, yil: s.yil, ay: s.ay, gun: s.gun },
  });
}

/** The half-year of the stored severance ceiling (docs/hesap-onay: 01.07.2026 – 31.12.2026). */
const TAVAN_DONEMI: readonly [string, string] = ["2026-07-01", "2026-12-31"];

export const kidemTanim: HesapTanim = {
  id: "kidem",
  grup: "İş hukuku",
  ad: "Kıdem tazminatı",
  ne: "Çalışma süresi, tavan ve damga vergisiyle brüt ve net kıdem tazminatı.",
  alanlar: [
    GIRIS_ALANI,
    CIKIS_ALANI,
    GIYDIRILMIS_ALANI,
    { ad: "tavan", etiket: "Kıdem tazminatı tavanı", tur: "para", not: "Çıkış tarihinde geçerli tavan", tablo: { ad: "kidem-tavani", baslik: "Kıdem tazminatı tavanı", deger: "Kıdem tazminatı tavanı", donem: "cikis" } },
    DAMGA_ALANI,
    { ad: "tavanOnay", etiket: "Yazdığım tavan, çıkış tarihinde geçerli tutardır (güncel dönem dışındaki çıkışlarda)", tur: "evet", istege: true },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const cikis = d.tarih("cikis");
    const sonuc = kidem({ giris: d.tarih("giris"), cikis, aylik: d.para("aylik"), tavan: d.para("tavan"), damga: d.sayi("damga") });
    // F08: only the current ceiling is stored; for another half-year the lawyer has to type the one in force then
    if (sonuc.ok && (cikis < TAVAN_DONEMI[0] || cikis > TAVAN_DONEMI[1]) && !d.evet("tavanOnay")) return sonucYok(`Kayıtlı tavan ${trTarih(TAVAN_DONEMI[0])} – ${trTarih(TAVAN_DONEMI[1])} dönemine aittir ve çıkış tarihi bu dönemin dışında. O tarihte geçerli tavanı yazıp onay kutusunu işaretlerseniz hesap yapılır.`);
    return sonuc;
  },
};
