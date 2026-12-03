import type { Kurus } from "../../../cekirdek/para";
import { cikti, oku, red, tabloYok, tlMetni, yuzdeMetni, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";
import { dilimliVergi, PARA, SECIM, TABLO_ORAN, TABLO_PARA, TARIH } from "../ortakDiger";

export type IntikalTuru = "miras" | "bagis";
export type MirasciSinifi = "es-furu" | "es-furusuz" | "diger";

export interface VerasetTarifesi {
  /** The upper limits of all brackets but the last, cumulative (VİVK m.16 gives the brackets as widths; the office types their running totals). The statute has four limits. */
  siniri: readonly Kurus[];
  /** One more rate than limits, yüzde binde (the statute has five: 1-3-5-7-10 % for veraset, 10-15-20-25-30 % for ivazsız intikal). */
  oran: readonly number[];
}

export interface VerasetGirdi {
  tur: IntikalTuru;
  /** Value of what passes to this person (TMK/VİVK m.10 values). */
  deger: Kurus;
  /** Debts and funeral costs taken off (VİVK m.9). */
  indirim: Kurus;
  sinif: MirasciSinifi;
  tarife: VerasetTarifesi;
  /** Exemption, kuruş, for the class that applies (0 when none). */
  istisna: Kurus;
  /** VİVK m.16 last paragraph: a gift between parent, child and spouse is taxed at half the ivazsız rates. Ignored for miras. */
  yakin?: boolean;
}

/** Veraset ve intikal vergisi on one person's share: matrah after exemption, then the progressive tariff. */
export function verasetVergisi(g: VerasetGirdi): Hesap {
  if (g.deger <= 0) return red("İntikal eden malın değeri sıfırdan büyük olmalıdır.");
  const net = Math.max(0, g.deger - g.indirim);
  const matrah = Math.max(0, net - g.istisna) as Kurus;
  const yari = g.tur === "bagis" && g.yakin === true;
  const oranlar = yari ? g.tarife.oran.map((o) => o / 2) : g.tarife.oran;
  const { vergi, dilimler } = dilimliVergi(matrah, g.tarife.siniri, oranlar);
  const tarifeAdi = g.tur === "miras" ? "I sayılı tarife (veraset yoluyla intikal)" : "II sayılı tarife (ivazsız intikal)";
  const satirlar: Satir[] = [
    { ne: `İntikal eden değer ${tlMetni(g.deger)}${g.indirim ? ` − borç ve giderler ${tlMetni(g.indirim)}` : ""} = ${tlMetni(net as Kurus)}`, kural: "VİVK m.9, m.10" },
    { ne: g.istisna ? `İstisna ${tlMetni(g.istisna)} düşülür → vergiye tabi matrah ${tlMetni(matrah)}` : `İstisna uygulanmaz → vergiye tabi matrah ${tlMetni(matrah)}`, kural: g.tur === "miras" ? "VİVK m.4/b" : "VİVK m.4/d" },
    ...(yari ? [{ ne: "Ana, baba, eş ya da çocuğa ivazsız intikalde ivazsız tarifedeki oranların yarısı uygulanır", kural: "VİVK m.16 son fıkra" }] : []),
    ...dilimler.map((d, i) => ({ ne: `${i + 1}. dilim: ${tlMetni(d.tutar)} × ${yuzdeMetni(d.oran)} = ${tlMetni(d.vergi)}`, kural: tarifeAdi })),
    { ne: `Hesaplanan vergi ${tlMetni(vergi)}` },
  ];
  return cikti({
    sonuc: {
      baslik: "Veraset ve intikal vergisi",
      buyuk: tlMetni(vergi),
      alt: matrah === 0 ? "Matrah istisna içinde kaldı; vergi doğmaz" : `Matrah ${tlMetni(matrah)}`,
      kalemler: [
        { ad: "Net intikal", deger: tlMetni(net as Kurus) },
        { ad: "İstisna", deger: tlMetni(g.istisna) },
        { ad: "Vergiye tabi matrah", deger: tlMetni(matrah) },
      ],
    },
    satirlar,
    dayanak: ["7338 sayılı Veraset ve İntikal Vergisi Kanunu m.4 (istisnalar), m.16 (tarifeler), m.10 (değerleme)", "Veraset ve intikal vergisi tarifesi (yıllık)"],
    uyarilar: [
      "21.05.2026 tarihli 7582 sayılı Kanunla VİVK m.16'ya eklenen hüküm (GVK mük. m.20/D istisnasından yararlananlarda miras vergisi oranı %1) bu hesapta uygulanmaz. Bu istisnadan yararlanan bir mirasçı varsa vergiyi ayrıca kontrol edin.",
      ...(yari ? [] : g.tur === "bagis" ? ["Bu bağışta verenle ilişki ana, baba, eş ya da çocuk olarak işaretlenmedi; öyleyse ivazsız tarifenin oranları tam uygulandı."] : []),
      "İstisna tutarları ve tarife dilimleri her yıl yeniden değerleme oranıyla artar; intikalin gerçekleştiği yılın tutarları tabloda olmalıdır.",
      "Vergi her mirasçı ya da bağışlanan için ayrı hesaplanır; birden fazla kişi varsa her biri için ayrı çalıştırın.",
      "Beyanname ve ödeme süreleri ile kuru mülkiyet, kültür varlığı ve benzeri istisnalar bu hesaba katılmamıştır.",
    ],
    deger: { matrah, vergi, net },
  });
}

const T = "veraset-tarifesi";
const B = "Veraset ve intikal vergisi tarifesi";

export const verasetTanim: HesapTanim = {
  id: "veraset",
  grup: "Aile ve miras",
  ad: "Veraset ve intikal vergisi",
  ne: "Bir mirasçının ya da bağışlananın payına düşen vergi.",
  alanlar: [
    SECIM("tur", "İntikalin türü", [
      ["miras", "Veraset yoluyla (miras)"],
      ["bagis", "Ivazsız (bağış, hibe)"],
    ]),
    SECIM("yakinlik", "Verenle ilişki (yalnız bağışta)", [
      ["bos", "Seçilmedi (miras için gerekmez)"],
      ["diger", "Başka biri (tam oran)"],
      ["yakin", "Ana, baba, eş ya da çocuk (oranın yarısı)"],
    ], { istege: true, not: "VİVK m.16: bu kişiler arasındaki bağışta ivazsız tarifenin oranlarının yarısı uygulanır" }),
    SECIM("sinif", "Mirasçı", [
      ["es-furu", "Eş ya da altsoy (altsoy var)"],
      ["es-furusuz", "Eş (altsoy yok)"],
      ["diger", "Diğer mirasçı"],
    ]),
    PARA("deger", "İntikal eden malın değeri", { not: "Bu kişinin payına düşen, VİVK değerleriyle" }),
    PARA("indirim", "İndirilecek borç ve cenaze giderleri", { istege: true }),
    TARIH("intikalGunu", "İntikal günü (ölüm ya da bağış günü)", { istege: true, not: "Boşsa bugünün tarifesi; intikalin gerçekleştiği günü yazarsanız o günün tarifesi okunur" }),
    TABLO_PARA("miras1", "Miras 1. dilim üst sınırı", T, B, "Miras 1. dilim üst sınırı", { istege: true }),
    TABLO_PARA("miras2", "Miras 2. dilim üst sınırı", T, B, "Miras 2. dilim üst sınırı", { istege: true }),
    TABLO_PARA("miras3", "Miras 3. dilim üst sınırı", T, B, "Miras 3. dilim üst sınırı", { istege: true }),
    TABLO_PARA("miras4", "Miras 4. dilim üst sınırı", T, B, "Miras 4. dilim üst sınırı", { istege: true }),
    TABLO_ORAN("mo1", "Miras 1. dilim oranı (%)", T, B, "Miras 1. dilim oranı", { istege: true }),
    TABLO_ORAN("mo2", "Miras 2. dilim oranı (%)", T, B, "Miras 2. dilim oranı", { istege: true }),
    TABLO_ORAN("mo3", "Miras 3. dilim oranı (%)", T, B, "Miras 3. dilim oranı", { istege: true }),
    TABLO_ORAN("mo4", "Miras 4. dilim oranı (%)", T, B, "Miras 4. dilim oranı", { istege: true }),
    TABLO_ORAN("mo5", "Miras 5. dilim oranı (%)", T, B, "Miras 5. dilim oranı", { istege: true }),
    TABLO_PARA("bagis1", "Bağış 1. dilim üst sınırı", T, B, "Bağış 1. dilim üst sınırı", { istege: true }),
    TABLO_PARA("bagis2", "Bağış 2. dilim üst sınırı", T, B, "Bağış 2. dilim üst sınırı", { istege: true }),
    TABLO_PARA("bagis3", "Bağış 3. dilim üst sınırı", T, B, "Bağış 3. dilim üst sınırı", { istege: true }),
    TABLO_PARA("bagis4", "Bağış 4. dilim üst sınırı", T, B, "Bağış 4. dilim üst sınırı", { istege: true }),
    TABLO_ORAN("bo1", "Bağış 1. dilim oranı (%)", T, B, "Bağış 1. dilim oranı", { istege: true }),
    TABLO_ORAN("bo2", "Bağış 2. dilim oranı (%)", T, B, "Bağış 2. dilim oranı", { istege: true }),
    TABLO_ORAN("bo3", "Bağış 3. dilim oranı (%)", T, B, "Bağış 3. dilim oranı", { istege: true }),
    TABLO_ORAN("bo4", "Bağış 4. dilim oranı (%)", T, B, "Bağış 4. dilim oranı", { istege: true }),
    TABLO_ORAN("bo5", "Bağış 5. dilim oranı (%)", T, B, "Bağış 5. dilim oranı", { istege: true }),
    TABLO_PARA("istEs", "Eş ve altsoy miras istisnası (kişi başı)", T, B, "Eş ve altsoy miras istisnası", { istege: true }),
    TABLO_PARA("istEsYalniz", "Altsoy yoksa eşin miras istisnası", T, B, "Altsoy yoksa eşin miras istisnası", { istege: true }),
    TABLO_PARA("istBagis", "İvazsız intikal istisnası", T, B, "İvazsız intikal istisnası", { istege: true }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const tur = d.sec("tur") as IntikalTuru;
    const sinif = d.sec("sinif") as MirasciSinifi;
    const m = tur === "miras";
    const gerekli = m ? ["miras1", "miras2", "miras3", "miras4", "mo1", "mo2", "mo3", "mo4", "mo5"] : ["bagis1", "bagis2", "bagis3", "bagis4", "bo1", "bo2", "bo3", "bo4", "bo5", "istBagis"];
    if (m && sinif === "es-furu") gerekli.push("istEs");
    if (m && sinif === "es-furusuz") gerekli.push("istEsYalniz");
    if (gerekli.some((a) => !d.var(a))) return tabloYok(B);
    const yakinlik = d.sec("yakinlik");
    if (!m && yakinlik !== "yakin" && yakinlik !== "diger") return red("Bağışta verenle ilişkiyi seçin: ana, baba, eş, çocuk arasında vergi oranlarının yarısı alınır (VİVK m.16).");
    const istisna = m ? (sinif === "es-furu" ? d.para("istEs") : sinif === "es-furusuz" ? d.para("istEsYalniz") : (0 as Kurus)) : d.para("istBagis");
    return verasetVergisi({
      tur,
      sinif,
      deger: d.para("deger"),
      indirim: d.paraO("indirim") ?? (0 as Kurus),
      istisna,
      yakin: yakinlik === "yakin",
      tarife: m
        ? { siniri: [d.para("miras1"), d.para("miras2"), d.para("miras3"), d.para("miras4")], oran: [d.sayi("mo1"), d.sayi("mo2"), d.sayi("mo3"), d.sayi("mo4"), d.sayi("mo5")] }
        : { siniri: [d.para("bagis1"), d.para("bagis2"), d.para("bagis3"), d.para("bagis4")], oran: [d.sayi("bo1"), d.sayi("bo2"), d.sayi("bo3"), d.sayi("bo4"), d.sayi("bo5")] },
    });
  },
};
