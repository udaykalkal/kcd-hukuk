import type { Kurus } from "../../../cekirdek/para";
import { cezaGun, cikti, oku, red, tlMetni, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";

export type OnOdemeTuru = "adlipara-maktu" | "adlipara-alt" | "hapis" | "ikisi";

const GUNLUK = 10_000 as Kurus;

export interface OnOdemeGirdi {
  tur: OnOdemeTuru;
  /** Maktu amount, or the lower limit of the adli para cezası. */
  adliPara?: Kurus | undefined;
  /** Lower limit of the hapis cezası, in days (month = 30). */
  hapisAltGun?: number | undefined;
  /** Upper limit of the hapis cezası, in days. */
  hapisUstGun?: number | undefined;
  /** The law gives either hapis or adli para, only one of them. */
  seciminlik: boolean;
  giderler: Kurus;
  /** An ön ödeme was made within the last five years for an offence that is not taksirli. */
  tekrar: boolean;
  taksit: boolean;
}

/** TCK m.75: the sum to be paid so that no public case is opened. */
export function onOdeme(g: OnOdemeGirdi): Hesap {
  const satirlar: Satir[] = [];
  if (g.hapisUstGun !== undefined && g.hapisUstGun > 180 && g.tur !== "adlipara-maktu" && g.tur !== "adlipara-alt") return red("Hapis cezasının üst sınırı altı ayı aşıyorsa ön ödeme yapılamaz (TCK m.75/1).");
  const tumHapis = g.tur === "hapis" || g.tur === "ikisi";
  if (tumHapis && g.hapisUstGun === undefined && (g.hapisAltGun ?? 0) > 180) return red("Hapis cezasının alt sınırı altı ayı aşıyorsa ön ödeme yapılamaz (TCK m.75/1).");
  let temel = 0 as Kurus;
  const adli = g.adliPara ?? (0 as Kurus);
  const hapisTutar = ((g.hapisAltGun ?? 0) * GUNLUK) as Kurus;
  if (g.tur === "adlipara-maktu" || g.tur === "adlipara-alt") {
    if (adli <= 0) return red("Adli para cezası tutarı girilmedi.");
    temel = adli;
    satirlar.push({ ne: `${g.tur === "adlipara-maktu" ? "Adli para cezası maktu" : "Adli para cezasının alt sınırı"}: ${tlMetni(adli)}`, kural: "TCK m.75/1-a" });
  } else if (g.tur === "hapis") {
    if (!g.hapisAltGun) return red("Hapis cezasının alt sınırı girilmedi.");
    temel = hapisTutar;
    satirlar.push({ ne: `Hapis cezasının alt sınırı ${g.hapisAltGun} gün × ${tlMetni(GUNLUK)} = ${tlMetni(hapisTutar)}`, kural: "TCK m.75/1-b" });
  } else {
    if (!g.hapisAltGun) return red("Hapis cezasının alt sınırı girilmedi.");
    if (adli <= 0) return red("Adli para cezasının alt sınırı girilmedi.");
    if (g.seciminlik) {
      temel = adli;
      satirlar.push({ ne: `Hapis ve adli para cezasından yalnız biri uygulanabildiğinden adli para cezasının alt sınırı esas alınır: ${tlMetni(adli)}`, kural: "TCK m.75/4" });
    } else {
      temel = (hapisTutar + adli) as Kurus;
      satirlar.push({ ne: `Hapis alt sınırı ${g.hapisAltGun} gün × ${tlMetni(GUNLUK)} = ${tlMetni(hapisTutar)}; adli para alt sınırı ${tlMetni(adli)}; toplam ${tlMetni(temel)}`, kural: "TCK m.75/1-c" });
    }
  }
  let toplam = temel;
  if (g.tekrar) {
    toplam = (temel + Math.round(temel / 2)) as Kurus;
    satirlar.push({ ne: `Beş yıl içinde tekrar: miktar yarı oranında artırılır → ${tlMetni(toplam)}`, kural: "TCK m.75/1" });
  }
  const genel = (toplam + g.giderler) as Kurus;
  if (g.giderler) satirlar.push({ ne: `Soruşturma giderleri ${tlMetni(g.giderler)} eklenir → ${tlMetni(genel)}`, kural: "TCK m.75/1" });
  const kalemler = [{ ad: "Ön ödeme tutarı", deger: tlMetni(toplam) }, ...(g.giderler ? [{ ad: "Soruşturma giderleri", deger: tlMetni(g.giderler) }] : []), { ad: "Ödenecek toplam", deger: tlMetni(genel) }];
  if (g.taksit) {
    const bir = Math.floor(genel / 3);
    const son = genel - 2 * bir;
    satirlar.push({ ne: `Üç eşit taksit, birer ay ara ile: ${tlMetni(bir as Kurus)}, ${tlMetni(bir as Kurus)}, ${tlMetni(son as Kurus)}`, kural: "TCK m.75/1" });
    kalemler.push({ ad: "Taksit", deger: `3 × ${tlMetni(bir as Kurus)}` });
  }
  return cikti({
    sonuc: { baslik: "Ön ödeme", buyuk: tlMetni(genel), alt: "Ödeme için tebliğden sonra on gün vardır", kalemler },
    satirlar,
    dayanak: ["TCK m.75"],
    uyarilar: [
      "Ön ödeme yalnız adli para cezasını gerektiren veya hapis cezasının üst sınırı altı ayı aşmayan suçlarda, uzlaşma kapsamı dışında yapılır.",
      "Tebliğ üzerine on gün içinde ödenir; taksit isteği de on gün içinde yapılır ve taksitler süresinde ödenmezse ön ödeme hükümsüz kalır.",
      "Beş yıl içinde tekrar uygulanan artırım taksirli suçlarda yapılmaz.",
    ],
    deger: { temel, genel },
  });
}

export const onOdemeTanim: HesapTanim = {
  id: "onodeme",
  grup: "Ceza",
  ad: "Ön ödeme",
  ne: "Kamu davası açılmaması için ödenecek tutar ve taksitleri.",
  alanlar: [
    {
      ad: "tur",
      etiket: "Suçun cezası",
      tur: "secim",
      varsayilan: "adlipara-alt",
      secenekler: [
        { deger: "adlipara-maktu", etiket: "Yalnız adli para cezası (maktu)" },
        { deger: "adlipara-alt", etiket: "Yalnız adli para cezası (alt ve üst sınırlı)" },
        { deger: "hapis", etiket: "Hapis cezası (üst sınır altı ayı aşmaz)" },
        { deger: "ikisi", etiket: "Hapis ve adli para cezası" },
      ],
    },
    { ad: "adliPara", etiket: "Adli para cezası (maktu ya da alt sınır)", tur: "para", istege: true },
    { ad: "hapisAlt", etiket: "Hapis cezasının alt sınırı", tur: "sure", istege: true, not: "Örnek 1 ay" },
    { ad: "hapisUst", etiket: "Hapis cezasının üst sınırı", tur: "sure", istege: true, not: "Örnek 6 ay" },
    { ad: "seciminlik", etiket: "Hapis ya da adli paradan yalnız biri uygulanır", tur: "evet" },
    { ad: "giderler", etiket: "Soruşturma giderleri", tur: "para", istege: true },
    { ad: "tekrar", etiket: "Son beş yılda ön ödemeden yararlanıldı (taksirli suç değil)", tur: "evet" },
    { ad: "taksit", etiket: "Üç taksit istendi", tur: "evet" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return onOdeme({
      tur: d.sec("tur") as OnOdemeTuru,
      adliPara: d.paraO("adliPara"),
      hapisAltGun: d.var("hapisAlt") ? cezaGun(d.sure("hapisAlt")) : undefined,
      hapisUstGun: d.var("hapisUst") ? cezaGun(d.sure("hapisUst")) : undefined,
      seciminlik: d.evet("seciminlik"),
      giderler: d.paraO("giderler") ?? (0 as Kurus),
      tekrar: d.evet("tekrar"),
      taksit: d.evet("taksit"),
    });
  },
};
