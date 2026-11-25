import type { Kurus } from "../../../cekirdek/para";
import { cikti, kesirOku, oku, oranlaK, red, tlMetni, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";
import { PARA, SECIM } from "../ortakDiger";

export interface EsMallari {
  /** Edinilmiş mallar toplamı (TMK m.219). */
  edinilmis: Kurus;
  /** Eklenecek değerler (TMK m.229). */
  eklenecek: Kurus;
  /** Edinilmiş mallara ilişkin borçlar (TMK m.231). */
  borc: Kurus;
}

export const artikDeger = (e: EsMallari): Kurus => Math.max(0, e.edinilmis + e.eklenecek - e.borc) as Kurus;

export interface KatilmaGirdi {
  davaci: EsMallari;
  davali: EsMallari;
  /** Kusurlu eşin diğerinin artık değerinden alacağı pay (varsayılan 1/2). */
  kusurlu: "yok" | "davaci" | "davali";
  kusurluPay: { pay: number; payda: number };
}

/** TMK m.231 (artık değer), m.236 (artık değerin yarısı), alacaklar takas edilir. */
export function katilmaAlacagi(g: KatilmaGirdi): Hesap {
  const a = artikDeger(g.davaci);
  const b = artikDeger(g.davali);
  const yarim = { pay: 1, payda: 2 };
  const kPay = g.kusurluPay;
  if (kPay.pay > kPay.payda) return red("Kusurlu eşin payı artık değerin tamamından fazla olamaz.");
  // davacının davalının artık değerinden payı, davalının davacının artık değerinden payı
  const davaciPay = g.kusurlu === "davaci" ? kPay : yarim;
  const davaliPay = g.kusurlu === "davali" ? kPay : yarim;
  const davaciAlacak = oranlaK(b, davaciPay.pay, davaciPay.payda);
  const davaliAlacak = oranlaK(a, davaliPay.pay, davaliPay.payda);
  const net = (davaciAlacak - davaliAlacak) as Kurus;
  const satirlar: Satir[] = [
    { ne: `Davacı eş: ${tlMetni(g.davaci.edinilmis)} + eklenecek ${tlMetni(g.davaci.eklenecek)} − borç ${tlMetni(g.davaci.borc)} = artık değer ${tlMetni(a)}`, kural: "TMK m.229, m.231" },
    { ne: `Davalı eş: ${tlMetni(g.davali.edinilmis)} + eklenecek ${tlMetni(g.davali.eklenecek)} − borç ${tlMetni(g.davali.borc)} = artık değer ${tlMetni(b)}`, kural: "TMK m.229, m.231" },
    { ne: `Davacının alacağı: davalının artık değeri ${tlMetni(b)} × ${davaciPay.pay}/${davaciPay.payda} = ${tlMetni(davaciAlacak)}`, kural: "TMK m.236/1" },
    { ne: `Davalının alacağı: davacının artık değeri ${tlMetni(a)} × ${davaliPay.pay}/${davaliPay.payda} = ${tlMetni(davaliAlacak)}`, kural: "TMK m.236/1" },
    { ne: `Alacaklar takas edilir: ${tlMetni(davaciAlacak)} − ${tlMetni(davaliAlacak)} = ${tlMetni(net)}`, kural: "TMK m.236/1" },
  ];
  const buyuk = net > 0 ? `${tlMetni(net)} davacı lehine` : net < 0 ? `${tlMetni(-net as Kurus)} davalı lehine` : "Alacak doğmaz";
  return cikti({
    sonuc: {
      baslik: "Katılma alacağı",
      buyuk,
      alt: "Her eşin diğerinin artık değerinin yarısı üzerindeki hakkı takas edildikten sonra kalan",
      kalemler: [
        { ad: "Davacının artık değeri", deger: tlMetni(a) },
        { ad: "Davalının artık değeri", deger: tlMetni(b) },
        { ad: "Davacının alacağı", deger: tlMetni(davaciAlacak) },
        { ad: "Davalının alacağı", deger: tlMetni(davaliAlacak) },
      ],
    },
    satirlar,
    dayanak: ["4721 sayılı TMK m.218–241: edinilmiş mallara katılma rejimi (artık değer m.231, katılma alacağı m.236)"],
    uyarilar: [
      "Kişisel mallar (TMK m.220) hesaba alınmaz; edinilmiş mal değerleri tasfiye günündeki değerdir (TMK m.232).",
      "Değer eksilmesi göz önüne alınmaz; borçlar edinilmiş mallardan fazlaysa artık değer sıfırdır.",
      ...(g.kusurlu !== "yok" ? ["Zina veya hayata kast nedeniyle boşanmada hâkim kusurlu eşin payını azaltabilir (TMK m.236/2); girilen pay hâkimin takdirine göre değişir."] : []),
    ],
    deger: { davaciArtik: a, davaliArtik: b, davaciAlacak, davaliAlacak, net },
  });
}

const esAlanlari = (on: string, ad: string): ReturnType<typeof PARA>[] => [
  PARA(`${on}e`, `${ad}: edinilmiş mallar toplamı`),
  PARA(`${on}k`, `${ad}: eklenecek değerler`, { istege: true, not: "Karşılıksız kazandırmalar ve devredilen edinilmiş mallar (TMK m.229)" }),
  PARA(`${on}b`, `${ad}: edinilmiş mallara ilişkin borçlar`, { istege: true }),
];

export const katilmaTanim: HesapTanim = {
  id: "katilma",
  grup: "Aile ve miras",
  ad: "Katılma alacağı",
  ne: "Eşlerin artık değerleri ve takas sonrası katılma alacağı.",
  alanlar: [
    ...esAlanlari("d", "Davacı eş"),
    ...esAlanlari("v", "Davalı eş"),
    SECIM("kusurlu", "Payı azaltılacak kusurlu eş", [
      ["yok", "Yok (her biri yarısı)"],
      ["davaci", "Davacı eş"],
      ["davali", "Davalı eş"],
    ]),
    { ad: "kusurluPay", etiket: "Kusurlu eşin pay oranı", tur: "kesir", varsayilan: "1/2", istege: true, not: "Örnek 1/4; yalnız kusurlu eş seçilmişse kullanılır" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const sifir = 0 as Kurus;
    const kesir = d.var("kusurluPay") ? kesirOku(d.metin("kusurluPay")) : { pay: 1, payda: 2 };
    if (!kesir) return red("Kusurlu eşin pay oranı okunamadı.");
    return katilmaAlacagi({
      davaci: { edinilmis: d.para("de"), eklenecek: d.paraO("dk") ?? sifir, borc: d.paraO("db") ?? sifir },
      davali: { edinilmis: d.para("ve"), eklenecek: d.paraO("vk") ?? sifir, borc: d.paraO("vb") ?? sifir },
      kusurlu: d.sec("kusurlu") as KatilmaGirdi["kusurlu"],
      kusurluPay: kesir,
    });
  },
};

export interface DegerArtisPayiGirdi {
  /** Malın katkı sırasındaki edinme (ya da iyileştirme öncesi) bedeli. */
  bedel: Kurus;
  /** Katkıyı yapan eşin katkısı. */
  katki: Kurus;
  /** Katkı karşılığında eşin geri aldığı tutar. */
  karsilik: Kurus;
  /** Tasfiye günündeki değer. */
  deger: Kurus;
}

/** TMK m.227: katkı oranı × tasfiyedeki değer; değer kaybında katkının başlangıçtaki değeri. */
export function degerArtisPayi(g: DegerArtisPayiGirdi): Hesap {
  const net = (g.katki - g.karsilik) as Kurus;
  if (g.bedel <= 0) return red("Malın edinme bedeli sıfırdan büyük olmalıdır.");
  if (net <= 0) return red("Karşılığı düşülünce katkı kalmıyor; değer artış payı doğmaz.");
  if (net > g.bedel) return red("Katkı malın bedelinden fazla olamaz.");
  const artti = g.deger >= g.bedel;
  const alacak = artti ? oranlaK(g.deger, net, g.bedel) : net;
  const artisKismi = (alacak - net) as Kurus;
  const satirlar: Satir[] = [
    { ne: `Karşılıksız katkı ${tlMetni(g.katki)} − karşılığında alınan ${tlMetni(g.karsilik)} = ${tlMetni(net)}`, kural: "TMK m.227/1" },
    { ne: `Katkı oranı ${tlMetni(net)} ÷ mal bedeli ${tlMetni(g.bedel)}`, kural: "TMK m.227/1" },
    artti
      ? { ne: `Alacak = tasfiye değeri ${tlMetni(g.deger)} × katkı oranı = ${tlMetni(alacak)} (değer artışından payı ${tlMetni(artisKismi)})`, kural: "TMK m.227/1" }
      : { ne: `Mal değer kaybetmiş (${tlMetni(g.deger)} < ${tlMetni(g.bedel)}): katkının başlangıçtaki değeri ${tlMetni(net)} esas alınır`, kural: "TMK m.227/1 son cümle" },
  ];
  return cikti({
    sonuc: {
      baslik: "Değer artış payı",
      buyuk: tlMetni(alacak),
      alt: artti ? `Katkı ${tlMetni(net)}, değer artışından pay ${tlMetni(artisKismi)}` : `Değer kaybı: katkı ${tlMetni(net)} olarak kalır`,
      kalemler: [
        { ad: "Katkı (net)", deger: tlMetni(net) },
        { ad: "Değer artışından pay", deger: tlMetni(artisKismi) },
        { ad: "Toplam alacak", deger: tlMetni(alacak) },
      ],
    },
    satirlar,
    dayanak: ["4721 sayılı TMK m.227 (değer artış payı)"],
    uyarilar: [
      "Eşler yazılı anlaşmayla payı değiştirebilir veya vazgeçebilir (TMK m.227/3).",
      "Mal önceden elden çıkarılmışsa alacak hâkimce hakkaniyete göre belirlenir (TMK m.227/2).",
      "Katkının zamanı ve miktarı ayrıca ispat edilir; kredi geri ödemeleri için bilirkişi hesabı gerekebilir.",
    ],
    deger: { net, alacak, artisKismi },
  });
}

export const degerArtisPayiTanim: HesapTanim = {
  id: "degerartispayi",
  grup: "Aile ve miras",
  ad: "Değer artış payı",
  ne: "Eşin diğerinin malına katkısı oranında, tasfiye günündeki değere göre alacağı.",
  alanlar: [
    PARA("bedel", "Malın edinme bedeli", { not: "Katkının yapıldığı sıradaki bedel" }),
    PARA("katki", "Katkıyı yapan eşin katkısı"),
    PARA("karsilik", "Katkı karşılığında geri alınan tutar", { istege: true }),
    PARA("deger", "Malın tasfiye günündeki değeri"),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return degerArtisPayi({ bedel: d.para("bedel"), katki: d.para("katki"), karsilik: d.paraO("karsilik") ?? (0 as Kurus), deger: d.para("deger") });
  },
};
