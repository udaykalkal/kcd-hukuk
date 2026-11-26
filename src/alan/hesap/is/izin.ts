import type { Kurus } from "../../../cekirdek/para";
import { oku, oranlaK, red, sureHesapla, sureMetni, tarihGecerli, tlMetni, trTarih, yasHesapla, yilEkle, type Hesap, type HesapTanim } from "../isCezaKit";
import { CIKIS_ALANI, cikti, GIRIS_ALANI, ucretSart } from "./ortak";

/** 4857 m.53: days of leave for the nth completed year of service. */
export function izinGunu(hizmetYili: number): number {
  if (hizmetYili <= 5) return 14;
  if (hizmetYili < 15) return 20;
  return 26;
}

export interface IzinGirdi {
  giris: string;
  cikis: string;
  /** Çıplak aylık brüt ücret. */
  aylik: Kurus;
  kullanilan: number;
  dogum?: string | undefined;
  /** 4857 m.53: four days are added to every year's leave for work done underground. */
  yerAlti?: boolean | undefined;
}

/** Leave earned in every completed year, less what was used, paid at the daily wage. */
export function yillikIzin(g: IzinGirdi): Hesap {
  if (g.giris > g.cikis) return red("Çıkış tarihi giriş tarihinden önce olamaz.");
  const u0 = ucretSart(g.aylik);
  if (u0) return u0;
  if (g.dogum && g.dogum > g.giris) return red("Doğum tarihi işe giriş tarihinden sonra olamaz.");
  const s = sureHesapla(g.giris, g.cikis);
  if (s.yil < 1) return red("Bir yılı doldurmayan işçi yıllık izne hak kazanmaz (4857 m.53).");
  const yillar: { yil: number; gun: number; yasKurali: boolean }[] = [];
  for (let y = 1; y <= s.yil; y++) {
    let gun = izinGunu(y);
    let yasKurali = false;
    if (g.dogum) {
      const yas = yasHesapla(g.dogum, yilEkle(g.giris, y));
      if ((yas <= 18 || yas >= 50) && gun < 20) {
        gun = 20;
        yasKurali = true;
      }
    }
    if (g.yerAlti) gun += 4;
    yillar.push({ yil: y, gun, yasKurali });
  }
  const hak = yillar.reduce((t, x) => t + x.gun, 0);
  const kalan = Math.max(0, hak - g.kullanilan);
  const gunluk = oranlaK(g.aylik, 1, 30);
  const brut = oranlaK(g.aylik, kalan, 30);
  return cikti({
    sonuc: { baslik: "Kullanılmayan yıllık izin ücreti", buyuk: tlMetni(brut), alt: `${kalan} gün · brüt`, kalemler: [{ ad: "Hak edilen izin", deger: `${hak} gün` }, { ad: "Kullanılan izin", deger: `${g.kullanilan} gün` }, { ad: "Kullanılmayan izin", deger: `${kalan} gün` }, { ad: "Brüt ücret", deger: tlMetni(brut) }] },
    satirlar: [
      { ne: `Çalışma süresi ${trTarih(g.giris)} – ${trTarih(g.cikis)}: ${sureMetni(s.yil, s.ay, s.gun)}`, kural: "4857 m.53" },
      ...yillar.map((x) => ({ ne: `${x.yil}. hizmet yılı: ${x.gun} gün${x.yasKurali ? " (18 yaş ve altı veya 50 yaş ve üstü: en az 20 gün)" : ""}${g.yerAlti ? " (yer altı işi: +4 gün dahil)" : ""}`, kural: g.yerAlti ? "4857 m.53/1, m.53/son" : x.yasKurali ? "4857 m.53/2" : "4857 m.53/1" })),
      { ne: `Toplam hak ${hak} gün − kullanılan ${g.kullanilan} gün = ${kalan} gün`, kural: "4857 m.59" },
      { ne: `Günlük ücret ${tlMetni(g.aylik)} ÷ 30 = ${tlMetni(gunluk)}`, kural: "4857 m.32" },
      { ne: `${kalan} gün × ${tlMetni(gunluk)} ≈ ${tlMetni(brut)}`, kural: "4857 m.59" },
    ],
    dayanak: ["4857 sayılı İş Kanunu m.53, m.59"],
    uyarilar: [
      "Tamamlanmayan son hizmet yılı için izin ücreti hesaplanmadı.",
      "Yıllık izin ücreti çıplak brüt ücret üzerinden ödenir; zamanaşımı (beş yıl) ayrıca değerlendirilir.",
    ],
    deger: { hak, kalan, brut, gunluk },
  });
}

export const izinTanim: HesapTanim = {
  id: "yillikizin",
  grup: "İş hukuku",
  ad: "Yıllık izin ücreti",
  ne: "Hizmet yılına göre hak edilen ve kullanılmayan izin ücreti.",
  alanlar: [
    GIRIS_ALANI,
    CIKIS_ALANI,
    { ad: "aylik", etiket: "Aylık çıplak brüt ücret", tur: "para" },
    { ad: "kullanilan", etiket: "Kullanılan izin (gün)", tur: "tam", varsayilan: "0" },
    { ad: "yerAlti", etiket: "Yer altında çalıştı", tur: "evet", not: "Evet ise her hizmet yılının iznine 4 gün eklenir (4857 m.53)" },
    { ad: "dogum", etiket: "Doğum tarihi", tur: "tarih", istege: true, not: "18 yaş ve altı, 50 yaş ve üstü için en az 20 gün" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const dogum = d.tarihO("dogum");
    if (dogum && !tarihGecerli(dogum)) return red("Doğum tarihi okunamadı.");
    return yillikIzin({ giris: d.tarih("giris"), cikis: d.tarih("cikis"), aylik: d.para("aylik"), kullanilan: d.tamO("kullanilan") ?? 0, dogum, yerAlti: d.evet("yerAlti") });
  },
};
