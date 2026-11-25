import type { AtlananSatir, Degisiklik, KimlikCakismasi, KopukBaglanti, KoleksiyonRaporu, OkunmayanSekme, Rapor, Soru, Yinelenen } from "./tip";

/** Collects what the conversion changed, asked and skipped, in the order it happened (so the report is the same every time). */
export class Toplayici {
  readonly koleksiyonlar: Record<string, KoleksiyonRaporu> = {};
  readonly yinelenenler: Yinelenen[] = [];
  readonly kimlikCakismalari: KimlikCakismasi[] = [];
  readonly kopukBaglantilar: KopukBaglanti[] = [];
  readonly atlananlar: AtlananSatir[] = [];
  readonly donusumler: Record<string, number> = {};
  readonly varsayilanlar: Record<string, number> = {};
  readonly okunmayanSekmeler: OkunmayanSekme[] = [];

  private kol(ad: string): KoleksiyonRaporu {
    return (this.koleksiyonlar[ad] ??= { sayi: 0, degisiklikler: [], sorular: [] });
  }

  degisiklik(koleksiyon: string, id: string, alan: string, eski: string, yeni: string, kural: string): void {
    if (eski === yeni) return;
    const d: Degisiklik = { id, alan, eski, yeni, kural };
    this.kol(koleksiyon).degisiklikler.push(d);
  }

  soru(koleksiyon: string, id: string, alan: string, deger: string, soru: string, oneri?: string[]): void {
    const s: Soru = { id, alan, deger, soru, ...(oneri && oneri.length > 1 ? { oneri } : {}) };
    this.kol(koleksiyon).sorular.push(s);
  }

  donusum(tur: string): void {
    this.donusumler[tur] = (this.donusumler[tur] ?? 0) + 1;
  }

  varsayilan(anahtar: string): void {
    this.varsayilanlar[anahtar] = (this.varsayilanlar[anahtar] ?? 0) + 1;
  }

  sayi(koleksiyon: string, n: number): void {
    this.kol(koleksiyon).sayi = n;
  }

  rapor(sayilar: Record<string, number>): Rapor {
    for (const ad of Object.keys(sayilar)) this.kol(ad).sayi = sayilar[ad] ?? 0;
    let degisiklik = 0;
    let soru = 0;
    for (const k of Object.values(this.koleksiyonlar)) {
      degisiklik += k.degisiklikler.length;
      soru += k.sorular.length;
    }
    return {
      sayilar,
      koleksiyonlar: this.koleksiyonlar,
      yinelenenler: this.yinelenenler,
      kimlikCakismalari: this.kimlikCakismalari,
      kopukBaglantilar: this.kopukBaglantilar,
      atlananlar: this.atlananlar,
      donusumler: this.donusumler,
      varsayilanlar: this.varsayilanlar,
      okunmayanSekmeler: this.okunmayanSekmeler,
      toplam: { degisiklik, soru, kopukBaglanti: this.kopukBaglantilar.length, yinelenen: this.yinelenenler.length, atlanan: this.atlananlar.length, kimlikCakismasi: this.kimlikCakismalari.length },
    };
  }
}
