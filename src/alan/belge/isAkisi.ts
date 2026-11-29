import type { Taslak } from "./kagit";

export const AKISLAR = {
  dilekce: ["Dilekçe", "Taslak", "Delil ve istem incelemesi", "Onaylandı", "Sunum kaydı"],
  sozlesme: ["Sözleşme", "Taslak", "İç inceleme", "Müzakere", "Onaylandı", "İmzalı nüsha", "Yükümlülük takibi"],
  rapor: ["Rapor / görüş", "Taslak", "Kaynak ve tarih kontrolü", "Onaylandı", "Rapor iletildi"],
  karsilastirma: ["Karşılaştırma", "Kaynak sürümleri", "Madde incelemesi", "Farklar değerlendirildi", "Sonuç raporu"],
  yazisma: ["İhtar / yazışma", "Taslak", "Muhatap ve ek kontrolü", "Onaylandı", "Gönderim kaydı", "Teslim kaydı"],
  delil: ["Delil / asıl belge", "Kaynak kaydı", "Okuma kontrolü", "Delil incelemesi", "İnceleme tamamlandı"],
  ek: ["Ek dosyası", "Ek listesi", "Sıra ve sayfa kontrolü", "Onaylandı", "Sunum kaydı"],
  serbest: ["Serbest belge", "Taslak", "İnceleme", "Onaylandı", "Tamamlandı"],
} as const;

export type BelgeAilesi = keyof typeof AKISLAR;
export interface AkisKaydi {
  aile: BelgeAilesi;
  adim: number;
  kim: string;
  zaman: string;
  belgeOzu: string;
  not: string;
  dosyaIzi?: { ad: string; oz: string; boyut: number };
}
export function belgeAilesi(t: Taslak): BelgeAilesi {
  if (t.aile && Object.hasOwn(AKISLAR, t.aile)) return t.aile;
  const ad = (t.sablon + " " + t.ad).toLocaleLowerCase("tr");
  if (/sözleşme/.test(ad)) return "sozlesme";
  if (/karşılaştır/.test(ad)) return "karsilastirma";
  if (/delil incelemesi/.test(ad)) return "delil";
  if (/ek dosyası/.test(ad)) return "ek";
  if (/rapor|görüş/.test(ad)) return "rapor";
  if (/ihtar|mektup|yazışma/.test(ad)) return "yazisma";
  if (/dilekçe|itiraz|talep/.test(ad)) return "dilekce";
  return "serbest";
}
export function akisIcerigi(t: Taslak) {
  return JSON.stringify([
    t.dosyaNo,
    t.ad,
    t.sablon,
    t.paragraflar,
    t.atiflar ?? [],
    t.asil ?? null,
    t.antet ?? null,
    t.karsilastirma ?? null,
    t.inceleme ?? [],
  ]);
}
