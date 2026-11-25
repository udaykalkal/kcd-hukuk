import type { AtlananSatir, EslesmemisTur, Baglanamayan, BosKoleksiyon, Denetim, DosyaKazandi, KismiEslesme, OlasiCift, Degisiklik, KimlikCakismasi, KopukBaglanti, KoleksiyonRaporu, OkunmayanSekme, Rapor, Soru, Yinelenen } from "./tip";
import { trKarsilastir } from "../../cekirdek/sirala";

/** Rules that only change how a value is stored: counted, not listed among the corrections. */
export const BICIM_KURALLARI: readonly string[] = ["tarih", "saat", "para", "sayi", "drive", "kayitNo"];

/** The kinds of "kept as typed", in the lawyer's words. */
export const BIRAKILDI_ADI: Readonly<Record<string, string>> = {
  ekipDisi: "Ekipte olmayan kişi",
  ayMetni: "Okunamayan ay",
  ekipBirdenCok: "Ekipte birden çok kişiye uyan ad",
  listeDisi: "Listede olmayan değer",
  esasDegil: "Esas numarası olmayan yazı",
  esasYazi: "Esas no yanında yazı",
  cokluEsas: "Birden çok esas numarası",
  telefon: "Telefon numarası olmayan yazı",
  eposta: "E-posta olmayan yazı",
  kayitNo: "Kayıt numarası olmayan yazı",
  kaynakNotu: "Metinde kaynak notu",
  ikiKisiTekAdda: "İki kişi tek adda (ve / &)",
  yazim: "Türkçe mi yabancı belli olmayan sözcük",
  gecersizTarih: "Var olmayan gün",
  tarihMetni: "Tarih olmayan yazı",
  tarihYok: "Tarihi olmayan duruşma (iş olarak alındı)",
  muvekkilEtiketi: "Müvekkile bağlanmayan etiket",
};

const TURLER: readonly (readonly [RegExp, string])[] = [
  [/numaralanmış|ad var gibi|tek adda|Tire çift/, "İki kişi olabilecek ad"],
  [/Ekip listesinde böyle bir kişi yok/, "Ekipte olmayan kişi"],
  [/Birden çok kişiye uyuyor/, "Ekipte birden çok kişiye uyan ad"],
  [/Numaranın yanında başka yazı/, "Esas no yanında yazı"],
  [/esas ve karar ayrı/, "Esas ve karar aynı hücrede"],
  [/YYYY\/N biçiminde değil/, "Esas no biçimi tanınmadı"],
  [/listede yok/, "Listede olmayan değer"],
  [/Telefon|Türkiye dışı/, "Telefon numarası"],
  [/e-posta/, "E-posta biçimi"],
  [/Müvekkil numarası yok/, "Numarasız müvekkil adı"],
  [/Birden çok kayıt numarası/, "Birden çok numara yazılmış"],
  [/Kayıt numarası okunamadı|Kayıt numarası harf/, "Okunamayan kayıt numarası"],
  [/Tarih okunamadı|Saat okunamadı|Tarih ve saat|tarihi yok/, "Okunamayan tarih ya da saat"],
  [/Tutar okunamadı|Sayı okunamadı/, "Okunamayan tutar"],
  [/Evet \/ Hayır/, "Evet / Hayır sütununda başka söz"],
  [/Drive bağlantısı/, "Drive bağlantısı okunamadı"],
  [/Türkçe mi yabancı/, "Türkçe mi yabancı belli olmayan sözcük"],
  [/Kaynak notu/, "Metinde kaynak notu"],
];

/** The kind of a question from its words. */
export function soruTuru(soru: string): string {
  const adli = Object.values(BIRAKILDI_ADI).find((a) => a === soru);
  if (adli) return adli;
  return TURLER.find(([desen]) => desen.test(soru))?.[1] ?? soru;
}

/** Collects what the conversion changed, asked and skipped, in the order it happened (so the report is the same every time). */
export class Toplayici {
  readonly koleksiyonlar: Record<string, KoleksiyonRaporu> = {};
  readonly yinelenenler: Yinelenen[] = [];
  readonly kimlikCakismalari: KimlikCakismasi[] = [];
  readonly kopukBaglantilar: KopukBaglanti[] = [];
  readonly atlananlar: AtlananSatir[] = [];
  readonly donusumler: Record<string, number> = {};
  readonly bicimCevirileri: Record<string, number> = {};
  readonly varsayilanlar: Record<string, number> = {};
  readonly okunmayanSekmeler: OkunmayanSekme[] = [];
  readonly bosKoleksiyonlar: BosKoleksiyon[] = [];
  private readonly kismi = new Map<string, KismiEslesme>();
  private readonly ciftler = new Map<string, OlasiCift>();
  private readonly yazanlar = new Map<string, number>();
  readonly eslesmeYontemleri: Record<string, number> = {};
  eslesmemis: Record<string, EslesmemisTur> = {};
  otomatikBaglanan: Record<string, { satir: number; toplam: Record<string, number> }> = {};
  eslesmemisDosyayaBagli: Record<string, number> = {};
  readonly baglanamayanlar: Baglanamayan[] = [];
  readonly dosyaKazandilar: DosyaKazandi[] = [];
  denetimler: Denetim[] = [];
  tarihiOnarilan: Rapor["tarihiOnarilan"] = { satirlar: [], toplam: {} };
  sadeceAy: Rapor["sadeceAy"] = { satir: 0, toplam: {} };
  readonly tarihAyUyusmuyor: Rapor["tarihAyUyusmuyor"] = [];
  baglanti: Record<string, { bagli: number; toplam: number; eslesmemis?: number }> = {};
  readonly bagliOzeti = { numara: 0, mahkemeEsas: 0, esas: 0, metin: 0 };

  kismiEslesme(ad: string, muvekkil: string, muvekkilAdi: string): void {
    const k = `${ad}\u0000${muvekkil}`;
    const var_ = this.kismi.get(k);
    if (var_) var_.sayi++;
    else this.kismi.set(k, { ad, muvekkil, muvekkilAdi, sayi: 1 });
  }

  /** A value kept exactly as typed, with the kind of case: counted and listed, nobody is asked. */
  birak(koleksiyon: string, id: string, alan: string, deger: string, tur: string): void {
    this.soru(koleksiyon, id, alan, deger, BIRAKILDI_ADI[tur] ?? tur);
  }

  /** Two müvekkil records a label fitted (`etiket` given), or whose names are alike (`etiket` absent). */
  olasiCift(a: { id: string; ad: string }, b: { id: string; ad: string }, etiket?: string): void {
    const [x, y] = a.id < b.id ? [a, b] : [b, a];
    const k = `${x.id}\u0000${y.id}`;
    const c = this.ciftler.get(k) ?? { muvekkiller: [x.id, y.id] as [string, string], adlar: [x.ad, y.ad] as [string, string], etiketler: [], sebep: etiket === undefined ? "ad" : "etiket" };
    if (etiket !== undefined) {
      const e = c.etiketler.find((z) => z.ad === etiket);
      if (e) e.sayi++;
      else c.etiketler.push({ ad: etiket, sayi: 1 });
      if (c.sebep === "ad") c.sebep = "ikisi";
    } else if (c.sebep === "etiket") c.sebep = "ikisi";
    this.ciftler.set(k, c);
  }

  ciftVarMi(a: string, b: string): boolean {
    const [x, y] = a < b ? [a, b] : [b, a];
    // only a pair whose NAMES are alike counts: a label that fits both is no proof that they are one client
    const c = this.ciftler.get(`${x}\u0000${y}`);
    return c !== undefined && c.sebep !== "etiket";
  }

  ekipDisiYazan(deger: string): void {
    this.yazanlar.set(deger, (this.yazanlar.get(deger) ?? 0) + 1);
  }

  private kol(ad: string): KoleksiyonRaporu {
    return (this.koleksiyonlar[ad] ??= { sayi: 0, degisiklikler: [], sorular: [] });
  }

  degisiklik(koleksiyon: string, id: string, alan: string, eski: string, yeni: string, kural: string): void {
    if (eski === yeni) return;
    if (BICIM_KURALLARI.includes(kural)) {
      this.bicimCevirileri[kural] = (this.bicimCevirileri[kural] ?? 0) + 1;
      return;
    }
    const d: Degisiklik = { id, alan, eski, yeni, kural };
    this.kol(koleksiyon).degisiklikler.push(d);
  }

  soru(koleksiyon: string, id: string, alan: string, deger: string, soru: string, oneri?: string[]): void {
    const s: Soru = { id, tur: soruTuru(soru), alan, deger, soru, ...(oneri && oneri.length > 1 ? { oneri } : {}) };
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
      bicimCevirileri: this.bicimCevirileri,
      donusumler: this.donusumler,
      varsayilanlar: this.varsayilanlar,
      okunmayanSekmeler: this.okunmayanSekmeler,
      bosKoleksiyonlar: this.bosKoleksiyonlar,
      eslesmeYontemleri: this.eslesmeYontemleri,
      eslesmemis: this.eslesmemis,
      otomatikBaglanan: this.otomatikBaglanan,
      eslesmemisDosyayaBagli: this.eslesmemisDosyayaBagli,
      baglanamayanlar: this.baglanamayanlar,
      dosyaKazandilar: this.dosyaKazandilar,
      denetimler: this.denetimler,
      tarihiOnarilan: this.tarihiOnarilan,
      sadeceAy: this.sadeceAy,
      tarihAyUyusmuyor: this.tarihAyUyusmuyor,
      baglanti: this.baglanti,
      olasiCiftMuvekkiller: [...this.ciftler.values()].sort((a, b) => b.etiketler.reduce((t, e) => t + e.sayi, 0) - a.etiketler.reduce((t, e) => t + e.sayi, 0) || (a.muvekkiller[0] < b.muvekkiller[0] ? -1 : 1)),
      kismiEslesmeler: [...this.kismi.values()].sort((a, b) => b.sayi - a.sayi || trKarsilastir(a.ad, b.ad)),
      ekipDisiYazanlar: [...this.yazanlar.entries()].map(([deger, sayi]) => ({ deger, sayi })).sort((a, b) => b.sayi - a.sayi || trKarsilastir(a.deger, b.deger)),
      bagliOzeti: this.bagliOzeti,
      toplam: { degisiklik, soru, kopukBaglanti: this.kopukBaglantilar.length, yinelenen: this.yinelenenler.length, atlanan: this.atlananlar.length, kimlikCakismasi: this.kimlikCakismalari.length, olasiCift: this.ciftler.size, baglanamayan: this.baglanamayanlar.length },
    };
  }
}
