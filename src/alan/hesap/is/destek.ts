import type { Kurus } from "../../../cekirdek/para";
import { oku, red, tlMetni, yarimUzak, yuzdeAl, yuzdeMetni, type Alan, type Hesap, type HesapTanim } from "../isCezaKit";
import { cikti } from "./ortak";

/** Life table rows: age → remaining years in months (so 38,4 years is 461 months). */
export interface YasamSatiri {
  yas: number;
  ay: number;
}

/** Lines such as `35;38,4` or `35 38,4`. Returns null when a line cannot be read. */
export function yasamTablosuOku(metin: string): YasamSatiri[] | null {
  const sonuc: YasamSatiri[] = [];
  for (const satir of metin.split(/\r?\n/)) {
    const s = satir.trim();
    if (!s) continue;
    const m = /^(\d{1,3})\s*[;\t ]\s*(\d{1,3})(?:[,.](\d{1,3}))?$/.exec(s);
    if (!m) return null;
    const yil = Number(m[2]) + Number((m[3] ?? "0").padEnd(3, "0")) / 1000;
    sonuc.push({ yas: Number(m[1]), ay: Math.round(yil * 12) });
  }
  return sonuc.length ? sonuc.sort((a, b) => a.yas - b.yas) : null;
}

/** Remaining months at an age, between two rows in a straight line; null outside the table. */
export function kalanOmurAy(tablo: readonly YasamSatiri[], yas: number): number | null {
  const tam = tablo.find((r) => r.yas === yas);
  if (tam) return tam.ay;
  const alt = [...tablo].reverse().find((r) => r.yas < yas);
  const ust = tablo.find((r) => r.yas > yas);
  if (!alt || !ust) return null;
  return Math.round(alt.ay + ((ust.ay - alt.ay) * (yas - alt.yas)) / (ust.yas - alt.yas));
}

/**
 * Progressive annuity factor: a yearly payment that grows by `artis` every year and is discounted by `iskonto`,
 * paid at the end of each year, with a last part-year in months. Exact fractions, no floating point.
 * `artis` and `iskonto` are yüzde binde. The factor is returned as numerator over denominator.
 */
export function rantKatsayisi(ay: number, artis: number, iskonto: number, ilkYilIskontosuz = false): { pay: bigint; payda: bigint } {
  const tam = Math.floor(ay / 12);
  const kesir = ay % 12;
  const A = BigInt(100_000 + artis);
  const I = BigInt(100_000 + iskonto);
  // sum over t = 1..N of A^(t-1) / I^t, plus the part-year as kesir/12 of the next term
  let pay = 0n;
  for (let t = 1; t <= tam; t++) pay += A ** BigInt(t - 1) * I ** BigInt(tam + 1 - t);
  pay = pay * 12n + A ** BigInt(tam) * BigInt(kesir);
  // ilkYilIskontosuz: the first year is not discounted (term t is A^(t-1) / I^(t-1)), which is the year-end sum multiplied by I.
  if (ilkYilIskontosuz) return { pay, payda: I ** BigInt(tam) * 12n };
  return { pay: pay * 100_000n, payda: I ** BigInt(tam + 1) * 12n };
}

export interface RantGirdi {
  /** Yearly amount of the loss at the start, kuruş. */
  yillik: Kurus;
  /** Months of the active period (full pay) and of the passive period that follows. */
  aktifAy: number;
  toplamAy: number;
  /** The passive-period amount as a share of the active one, yüzde binde. */
  pasifOran: number;
  artis: number;
  iskonto: number;
  /** Method: false = every year paid at its end and discounted (default); true = first year not discounted (Yargıtay 4. HD E.2023/5274 K.2025/15493). */
  ilkYilIskontosuz?: boolean;
}

export function rantDegeri(g: RantGirdi): Kurus {
  const aktifAy = Math.min(g.aktifAy, g.toplamAy);
  const top = rantKatsayisi(g.toplamAy, g.artis, g.iskonto, g.ilkYilIskontosuz === true);
  const akt = rantKatsayisi(aktifAy, g.artis, g.iskonto, g.ilkYilIskontosuz === true);
  const R = BigInt(g.pasifOran);
  const U = 100_000n;
  // Y × [ aktif × (1 − r) + r × toplam ]  with r = pasifOran / 100 000
  const pay = BigInt(g.yillik) * (akt.pay * top.payda * (U - R) + R * top.pay * akt.payda);
  return (yarimUzak(pay, U * akt.payda * top.payda) ?? 0) as Kurus;
}

const YASAM_ALANI: Alan = {
  ad: "yasam",
  etiket: "Yaşam tablosu (yaş ve kalan ömür)",
  tur: "liste",
  not: "Her satıra yaş ve kalan ömür yıl olarak, örnek 35;38,4. PMF 1931 veya TRH 2010 tablosundan",
};

const RANT_ALANLARI: readonly Alan[] = [
  { ad: "aktifYas", etiket: "Aktif dönemin biteceği yaş", tur: "tam", varsayilan: "60" },
  { ad: "pasifOran", etiket: "Pasif dönemde gelir oranı (%)", tur: "yuzde", varsayilan: "100", not: "Pasif dönemde gelirin aktif döneme oranı" },
  { ad: "artis", etiket: "Yıllık gelir artış oranı (%)", tur: "yuzde", not: "Progresif rant artışı" },
  { ad: "iskonto", etiket: "Yıllık iskonto (teknik faiz) oranı (%)", tur: "yuzde", not: "Peşin sermaye değeri için" },
  { ad: "kusur", etiket: "Müterafik kusur indirimi (%)", tur: "yuzde", istege: true },
  { ad: "sgk", etiket: "SGK peşin sermaye değerli gelir", tur: "para", istege: true, not: "Mahsup edilecek tutar" },
  {
    ad: "yontem",
    etiket: "İskonto yöntemi",
    tur: "secim",
    varsayilan: "ilk-yil",
    secenekler: [
      { deger: "ilk-yil", etiket: "İlk yıl iskontosuz (Yargıtay yöntemi, varsayılan)" },
      { deger: "yil-sonu", etiket: "Yıl sonu iskontosu" },
    ],
    not: "Varsayılan: Yargıtay 4. HD E.2023/5274 K.2025/15493. Yaşam tablosu ve oranlar elle yazılır; bu seçim yalnız iskontonun hangi yıldan başladığını belirler",
  },
  { ad: "karsilastir", etiket: "Yöntemleri karşılaştır", tur: "evet", not: "İşaretlenirse iki yöntemin sonucu yan yana gösterilir" },
  {
    ad: "sira",
    etiket: "Mahsup sırası",
    tur: "secim",
    varsayilan: "once-mahsup",
    secenekler: [
      { deger: "once-mahsup", etiket: "Önce SGK mahsubu, sonra kusur indirimi" },
      { deger: "once-kusur", etiket: "Önce kusur indirimi, sonra SGK mahsubu" },
    ],
  },
];

export interface TazminatGirdi extends RantGirdi {
  kusur?: number | undefined;
  sgk?: Kurus | undefined;
  onceMahsup: boolean;
  karsilastir?: boolean;
}

function tazminatNet(zarar: Kurus, g: TazminatGirdi): { net: Kurus; kusurTutar: Kurus; sgk: Kurus } {
  const sgk = g.sgk ?? (0 as Kurus);
  if (g.onceMahsup) {
    const kalan = Math.max(0, zarar - sgk) as Kurus;
    const kusurTutar = g.kusur ? (yuzdeAl(kalan, g.kusur) ?? (0 as Kurus)) : (0 as Kurus);
    return { net: (kalan - kusurTutar) as Kurus, kusurTutar, sgk };
  }
  const kusurTutar = g.kusur ? (yuzdeAl(zarar, g.kusur) ?? (0 as Kurus)) : (0 as Kurus);
  return { net: Math.max(0, zarar - kusurTutar - sgk) as Kurus, kusurTutar, sgk };
}

const AY_METNI = (ay: number): string => `${Math.floor(ay / 12)} yıl ${ay % 12} ay`;

function rantCikti(baslik: string, g: TazminatGirdi, zarar: Kurus, satirlar: { ne: string; kural?: string }[], uyar: string[]): Hesap {
  const { net, kusurTutar, sgk } = tazminatNet(zarar, g);
  const yontemAdi = (ilk: boolean): string => (ilk ? "İlk yıl iskontosuz" : "Yıl sonu iskontosu");
  const karsi = g.karsilastir
    ? [false, true].map((ilk) => {
        const z = rantDegeri({ ...g, ilkYilIskontosuz: ilk });
        return { ad: yontemAdi(ilk), zarar: z, net: tazminatNet(z, g).net };
      })
    : [];
  return cikti({
    sonuc: {
      baslik,
      buyuk: tlMetni(net),
      alt: `Peşin sermaye değeri ${tlMetni(zarar)}`,
      kalemler: [
        { ad: "Peşin sermaye değeri", deger: tlMetni(zarar) },
        ...(sgk ? [{ ad: "SGK peşin sermaye değerli gelir", deger: `-${tlMetni(sgk)}` }] : []),
        ...(kusurTutar ? [{ ad: `Müterafik kusur (${yuzdeMetni(g.kusur ?? 0)})`, deger: `-${tlMetni(kusurTutar)}` }] : []),
        { ad: "Tazminat", deger: tlMetni(net) },
        ...karsi.map((x) => ({ ad: `Karşılaştırma: ${x.ad}`, deger: `${tlMetni(x.zarar)} (net ${tlMetni(x.net)})` })),
      ],
    },
    satirlar: [
      ...satirlar,
      { ne: `İskonto yöntemi: ${yontemAdi(g.ilkYilIskontosuz === true)}`, kural: g.ilkYilIskontosuz ? "Yargıtay 4. HD E.2023/5274 K.2025/15493" : "yıl sonu ödemesi" },
      ...karsi.map((x) => ({ ne: `Karşılaştırma: ${x.ad} yöntemiyle peşin sermaye değeri ${tlMetni(x.zarar)}, mahsuplardan sonra ${tlMetni(x.net)}` })),
      { ne: `İlerleyen yıllarda gelir yılda ${yuzdeMetni(g.artis)} artar, bugüne yılda ${yuzdeMetni(g.iskonto)} ile indirilir`, kural: "progresif rant" },
      { ne: `Aktif dönem ${AY_METNI(Math.min(g.aktifAy, g.toplamAy))}, toplam süre ${AY_METNI(g.toplamAy)}; pasif dönemde gelirin ${yuzdeMetni(g.pasifOran)} kadarı` },
      { ne: `Peşin sermaye değeri ${tlMetni(zarar)}` },
      ...(sgk || kusurTutar ? [{ ne: g.onceMahsup ? "Önce SGK gelirinin peşin değeri düşülür, sonra kusur oranı uygulanır" : "Önce kusur oranı uygulanır, sonra SGK gelirinin peşin değeri düşülür" }] : []),
      { ne: `Tazminat ${tlMetni(net)}` },
    ],
    dayanak: ["6098 sayılı Borçlar Kanunu m.54 ve m.53 (bedensel zarar ve ölüm halinde tazminat)", "Yaşam tablosu: kullanıcının girdiği tablo; progresif rant formülü"],
    uyarilar: [
      "Yargıtay'ın hangi yaşam tablosunu ve hangi teknik faizi uyguladığı daire ve döneme göre değişir; ofis onayı gerekir.",
      `Karar (olgulara göre; avukat sonradan değiştirebilir): varsayılan yöntem Yargıtay yöntemidir (ilk yıl iskontosuz; Yargıtay 4. HD E.2023/5274 K.2025/15493). ${g.ilkYilIskontosuz === true ? "Yıl sonu iskontosu yöntemi alandan seçilebilir; 'Yöntemleri karşılaştır' ikisini yan yana gösterir." : "Bu hesapta yıl sonu iskontosu seçildi; varsayılan Yargıtay yöntemi için seçimi 'İlk yıl iskontosuz' yapın."}`,
      `${g.ilkYilIskontosuz === true ? "İlk yıl iskontosuz alınır, sonraki yıllar bugüne indirilir" : "Yıllık tutarlar yıl sonunda ödenmiş sayılır ve bütün süre bugüne indirilir"}; olay tarihi ile hesap tarihi arasındaki bilinen dönem (gerçekleşmiş zarar, faizle) ve bilinmeyen dönem ayrımı bu hesapta yapılmaz. Bilirkişi yöntemi farklıysa sonuç değişir; ofis onayı gerekir.`,
      ...uyar,
    ],
    deger: { zarar, net, kusurTutar, sgk },
  });
}

/** Sanity limits shared by the rent forms: a share or fault above 100 % or a negative amount is a typing error, never a result. */
function rantKontrol(d: { sayi: (a: string) => number; sayiO: (a: string) => number | undefined; paraO: (a: string) => Kurus | undefined; para: (a: string) => Kurus }): Hesap | null {
  if (d.para("gelir") <= 0) return red("Gelir sıfırdan büyük olmalı.");
  if ((d.sayiO("kusur") ?? 0) > 100_000) return red("Müterafik kusur oranı yüzü geçemez.");
  if (d.sayi("pasifOran") > 100_000) return red("Pasif dönem gelir oranı yüzü geçemez.");
  if ((d.paraO("sgk") ?? 0) < 0) return red("SGK peşin sermaye değerli gelir eksi olamaz.");
  return null;
}

function rantOku(d: { sayi: (a: string) => number; sayiO: (a: string) => number | undefined; paraO: (a: string) => Kurus | undefined; sec: (a: string) => string; evet: (a: string) => boolean }) {
  return { artis: d.sayi("artis"), iskonto: d.sayi("iskonto"), pasifOran: d.sayi("pasifOran"), kusur: d.sayiO("kusur"), sgk: d.paraO("sgk"), onceMahsup: d.sec("sira") !== "once-kusur", ilkYilIskontosuz: d.sec("yontem") !== "yil-sonu", karsilastir: d.evet("karsilastir") };
}

/** Loss of support (BK m.53/3): what the deceased gave to the supported person, over the shorter of their two lives. */
export const destekTanim: HesapTanim = {
  id: "destek",
  grup: "İş hukuku",
  ad: "Destekten yoksun kalma",
  ne: "Ölenin desteği ve yaşam tablosuyla peşin sermaye değerli tazminat.",
  alanlar: [
    { ad: "gelir", etiket: "Ölenin aylık net geliri", tur: "para" },
    { ad: "destekOrani", etiket: "Destek payı (%)", tur: "yuzde", not: "Gelirin destek alana ayrılan payı" },
    { ad: "olenYas", etiket: "Ölenin ölüm tarihindeki yaşı", tur: "tam" },
    { ad: "destekYas", etiket: "Destek alanın yaşı", tur: "tam" },
    { ad: "destekBitis", etiket: "Desteğin biteceği yaş", tur: "tam", istege: true, not: "Çocuk için 18, 22 ya da 25; eş için boş" },
    YASAM_ALANI,
    ...RANT_ALANLARI,
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const kontrol = rantKontrol(d);
    if (kontrol) return kontrol;
    if (d.sayi("destekOrani") > 100_000) return red("Destek payı yüzü geçemez.");
    const tablo = yasamTablosuOku(d.metin("yasam"));
    if (!tablo) return red("Yaşam tablosu okunamadı. Her satır: yaş;kalan ömür (yıl).");
    const olenKalan = kalanOmurAy(tablo, d.tam("olenYas"));
    const destekKalan = kalanOmurAy(tablo, d.tam("destekYas"));
    if (olenKalan === null || destekKalan === null) return red("Yaşam tablosunda bu yaş yok.");
    const bitisYas = d.tamO("destekBitis");
    let toplamAy = Math.min(olenKalan, destekKalan);
    if (bitisYas !== undefined) toplamAy = Math.min(toplamAy, Math.max(0, (bitisYas - d.tam("destekYas")) * 12));
    if (toplamAy <= 0) return red("Destek süresi sıfır çıktı; yaşları ve tabloyu kontrol edin.");
    const aylikDestek = yuzdeAl(d.para("gelir"), d.sayi("destekOrani")) ?? (0 as Kurus);
    const r = rantOku(d);
    const aktifAy = Math.max(0, (d.tam("aktifYas") - d.tam("olenYas")) * 12);
    const girdi: TazminatGirdi = { yillik: (aylikDestek * 12) as Kurus, aktifAy, toplamAy, ...r };
    const zarar = rantDegeri(girdi);
    return rantCikti("Destekten yoksun kalma tazminatı", girdi, zarar, [
      { ne: `Ölenin kalan ömrü ${AY_METNI(olenKalan)}, destek alanın kalan ömrü ${AY_METNI(destekKalan)}${bitisYas !== undefined ? `; destek ${bitisYas} yaşında biter` : ""}`, kural: "yaşam tablosu" },
      { ne: `Destek süresi: ${AY_METNI(toplamAy)}` },
      { ne: `Aylık destek ${tlMetni(d.para("gelir"))} × ${yuzdeMetni(d.sayi("destekOrani"))} = ${tlMetni(aylikDestek)}; yıllık ${tlMetni(girdi.yillik)}` },
    ], []);
  },
};

/** Permanent loss of working capacity: the yearly earnings lost to the invalidity rate, over the remaining life. */
export const surekliIsGoremezlikTanim: HesapTanim = {
  id: "surekliisgoremezlik",
  grup: "İş hukuku",
  ad: "Sürekli iş göremezlik tazminatı",
  ne: "İş kazası sonrası maluliyet oranı ve yaşam tablosuyla bedensel zarar tazminatı.",
  alanlar: [
    { ad: "gelir", etiket: "Kazazedenin aylık net geliri", tur: "para" },
    { ad: "maluliyet", etiket: "Sürekli iş göremezlik oranı (%)", tur: "yuzde" },
    { ad: "yas", etiket: "Kazadaki yaş", tur: "tam" },
    YASAM_ALANI,
    ...RANT_ALANLARI,
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    if (d.sayi("maluliyet") > 100_000) return red("İş göremezlik oranı yüzü geçemez.");
    const kontrol = rantKontrol(d);
    if (kontrol) return kontrol;
    const tablo = yasamTablosuOku(d.metin("yasam"));
    if (!tablo) return red("Yaşam tablosu okunamadı. Her satır: yaş;kalan ömür (yıl).");
    const kalan = kalanOmurAy(tablo, d.tam("yas"));
    if (kalan === null) return red("Yaşam tablosunda bu yaş yok.");
    const kayip = yuzdeAl(d.para("gelir"), d.sayi("maluliyet")) ?? (0 as Kurus);
    const r = rantOku(d);
    const aktifAy = Math.max(0, (d.tam("aktifYas") - d.tam("yas")) * 12);
    const girdi: TazminatGirdi = { yillik: (kayip * 12) as Kurus, aktifAy, toplamAy: kalan, ...r };
    const zarar = rantDegeri(girdi);
    return rantCikti("Sürekli iş göremezlik tazminatı", girdi, zarar, [
      { ne: `Kalan ömür ${AY_METNI(kalan)} (${d.tam("yas")} yaş)`, kural: "yaşam tablosu" },
      { ne: `Aylık kayıp ${tlMetni(d.para("gelir"))} × ${yuzdeMetni(d.sayi("maluliyet"))} = ${tlMetni(kayip)}; yıllık ${tlMetni(girdi.yillik)}` },
    ], ["Geçici iş göremezlik dönemi, bakıcı gideri ve manevi tazminat bu hesaba dahil değildir."]);
  },
};

