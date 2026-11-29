import type { Kurus } from "../../../cekirdek/para";
import { oku, red, tlMetni, yarimUzak, yuzdeAl, yuzdeMetni, type Alan, type Hesap, type HesapTanim } from "../isCezaKit";
import { cikti } from "./ortak";

export interface BordroTablo {
  /** Upper limits of the first four gelir vergisi brackets, kuruş. */
  dilimSiniri: readonly [Kurus, Kurus, Kurus, Kurus];
  /** Rates of the five brackets, yüzde binde. */
  dilimOrani: readonly [number, number, number, number, number];
  sgk: number;
  issizlik: number;
  damga: number;
  /** Monthly ceiling the SGK and işsizlik shares are taken on. */
  sgkTavan: Kurus;
  aylikAsgari?: readonly Kurus[] | undefined;
  /** Brüt asgari ücret; its gelir vergisi and damga vergisi are exempt. */
  asgari: Kurus;
  istisna: boolean;
}

export interface BordroAy {
  ay: number;
  brut: Kurus;
  sgk: Kurus;
  issizlik: Kurus;
  matrah: Kurus;
  kumulatif: Kurus;
  gvHam: Kurus;
  gvIstisna: Kurus;
  gv: Kurus;
  damga: Kurus;
  damgaIstisna: Kurus;
  net: Kurus;
}

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

/** Tax on a cumulative base through the brackets, rounded once. */
export function gelirVergisi(kum: number, t: BordroTablo): Kurus {
  let toplam = 0n;
  let alt = 0;
  for (let i = 0; i < 5; i++) {
    const ust = i < 4 ? (t.dilimSiniri[i] as number) : Number.POSITIVE_INFINITY;
    const parca = Math.max(0, Math.min(kum, ust) - alt);
    toplam += BigInt(parca) * BigInt(t.dilimOrani[i] as number);
    alt = ust;
    if (kum <= ust) break;
  }
  return (yarimUzak(toplam, 100_000n) ?? 0) as Kurus;
}

function payKesinti(brut: Kurus, t: BordroTablo): { sgk: Kurus; issizlik: Kurus } {
  const esas = (brut < t.sgkTavan ? brut : t.sgkTavan) as Kurus;
  return { sgk: yuzdeAl(esas, t.sgk) ?? (0 as Kurus), issizlik: yuzdeAl(esas, t.issizlik) ?? (0 as Kurus) };
}

function asgariMatrah(t: BordroTablo): Kurus {
  const k = payKesinti(t.asgari, t);
  return (t.asgari - k.sgk - k.issizlik) as Kurus;
}

/** One month: the person's cumulative base so far (before this month) and the month number decide the tax. */
export function bordroAyi(brut: Kurus, ay: number, oncekiKum: Kurus, t: BordroTablo): BordroAy {
  const { sgk, issizlik } = payKesinti(brut, t);
  const matrah = (brut - sgk - issizlik) as Kurus;
  const kumulatif = (oncekiKum + matrah) as Kurus;
  const gvHam = (gelirVergisi(kumulatif, t) - gelirVergisi(oncekiKum, t)) as Kurus;
  let gvIstisna = 0 as Kurus;
  let damgaIstisna = 0 as Kurus;
  if (t.istisna) {
    const tutar = t.aylikAsgari?.[ay - 1] ?? t.asgari;
    const am = asgariMatrah({ ...t, asgari: tutar });
    const once = t.aylikAsgari ? t.aylikAsgari.slice(0, ay - 1).reduce((sum, asgari) => sum + asgariMatrah({ ...t, asgari }), 0) : (ay - 1) * am;
    gvIstisna = (gelirVergisi(once + am, t) - gelirVergisi(once, t)) as Kurus;
    damgaIstisna = yuzdeAl(tutar, t.damga) ?? (0 as Kurus);
  }
  const gv = Math.max(0, gvHam - gvIstisna) as Kurus;
  const damgaHam = yuzdeAl(brut, t.damga) ?? (0 as Kurus);
  const damga = Math.max(0, damgaHam - damgaIstisna) as Kurus;
  const net = (brut - sgk - issizlik - gv - damga) as Kurus;
  return { ay, brut, sgk, issizlik, matrah, kumulatif, gvHam, gvIstisna: Math.min(gvHam, gvIstisna) as Kurus, gv, damga, damgaIstisna: Math.min(damgaHam, damgaIstisna) as Kurus, net };
}

/** The months from `ilkAy` to December, each with its own brüt. */
export function bruttenNete(brutlar: readonly Kurus[], ilkAy: number, onceki: Kurus, t: BordroTablo): BordroAy[] {
  const sonuc: BordroAy[] = [];
  let kum = onceki;
  brutlar.forEach((brut, i) => {
    const a = bordroAyi(brut, ilkAy + i, kum, t);
    sonuc.push(a);
    kum = a.kumulatif;
  });
  return sonuc;
}

/** For each month the smallest brüt whose net reaches the target (net grows with brüt). */
export function nettenBrute(net: Kurus, ilkAy: number, onceki: Kurus, t: BordroTablo): BordroAy[] {
  const sonuc: BordroAy[] = [];
  let kum = onceki;
  for (let ay = ilkAy; ay <= 12; ay++) {
    let alt = net as number;
    let ust = (net as number) * 3 + 100;
    while (alt < ust) {
      const orta = Math.floor((alt + ust) / 2);
      if (bordroAyi(orta as Kurus, ay, kum, t).net >= net) ust = orta;
      else alt = orta + 1;
    }
    const a = bordroAyi(alt as Kurus, ay, kum, t);
    sonuc.push(a);
    kum = a.kumulatif;
  }
  return sonuc;
}

function topla(aylar: readonly BordroAy[], k: (a: BordroAy) => number): Kurus {
  return aylar.reduce((t, a) => t + k(a), 0) as Kurus;
}

function bordroCikti(baslik: string, aylar: readonly BordroAy[], t: BordroTablo, buyukMetin: string, alt: string, notlar: string[]): Hesap {
  const brut = topla(aylar, (a) => a.brut);
  const net = topla(aylar, (a) => a.net);
  const sgk = topla(aylar, (a) => a.sgk + a.issizlik);
  const gv = topla(aylar, (a) => a.gv);
  const damga = topla(aylar, (a) => a.damga);
  return cikti({
    sonuc: {
      baslik,
      buyuk: buyukMetin,
      alt,
      kalemler: [
        { ad: "Toplam brüt", deger: tlMetni(brut) },
        { ad: "SGK ve işsizlik primi (işçi payı)", deger: tlMetni(sgk) },
        { ad: "Gelir vergisi", deger: tlMetni(gv) },
        { ad: "Damga vergisi", deger: tlMetni(damga) },
        { ad: "Toplam net", deger: tlMetni(net) },
      ],
    },
    satirlar: [
      { ne: `SGK işçi payı ${yuzdeMetni(t.sgk)}, işsizlik ${yuzdeMetni(t.issizlik)}; aylık prim tavanı ${tlMetni(t.sgkTavan)}`, kural: "5510 m.81, 4447 m.51" },
      ...aylar.map((a) => ({
        ne: `${AYLAR[a.ay - 1]}: brüt ${tlMetni(a.brut)} − SGK ${tlMetni(a.sgk)} − işsizlik ${tlMetni(a.issizlik)} = matrah ${tlMetni(a.matrah)}; kümülatif ${tlMetni(a.kumulatif)}; gelir vergisi ${tlMetni(a.gvHam)}${a.gvIstisna ? ` − istisna ${tlMetni(a.gvIstisna)}` : ""} = ${tlMetni(a.gv)}; damga ${tlMetni(a.damga)}; net ${tlMetni(a.net)}`,
        kural: "193 sayılı Kanun m.103",
      })),
    ],
    dayanak: ["193 sayılı Gelir Vergisi Kanunu m.103 (tarife) ve m.23/1-18 (asgari ücret istisnası)", "5510 sayılı Kanun m.81; 4447 sayılı Kanun m.51", "Gelir vergisi tarifesi (ücret), SGK ve damga oranları, asgari ücret tabloları"],
    uyarilar: [...notlar, "Engelli indirimi, özel sağlık sigortası ve diğer indirimler dikkate alınmadı."],
    deger: { brut, net, sgk, gv, damga },
  });
}

const PARA = (ad: string, etiket: string, deger: string, baslik: string, tabloAd: string): Alan => ({ ad, etiket, tur: "para", tablo: { ad: tabloAd, baslik, deger } });
const ORAN = (ad: string, etiket: string, deger: string, baslik: string, tabloAd: string): Alan => ({ ad, etiket, tur: "yuzde", tablo: { ad: tabloAd, baslik, deger } });

const TABLO_ALANLARI: readonly Alan[] = [
  PARA("s1", "1. dilim üst sınırı", "1. dilim üst sınırı", "Gelir vergisi tarifesi (ücret)", "gelir-vergisi"),
  PARA("s2", "2. dilim üst sınırı", "2. dilim üst sınırı", "Gelir vergisi tarifesi (ücret)", "gelir-vergisi"),
  PARA("s3", "3. dilim üst sınırı", "3. dilim üst sınırı", "Gelir vergisi tarifesi (ücret)", "gelir-vergisi"),
  PARA("s4", "4. dilim üst sınırı", "4. dilim üst sınırı", "Gelir vergisi tarifesi (ücret)", "gelir-vergisi"),
  ORAN("o1", "1. dilim oranı (%)", "1. dilim oranı", "Gelir vergisi tarifesi (ücret)", "gelir-vergisi"),
  ORAN("o2", "2. dilim oranı (%)", "2. dilim oranı", "Gelir vergisi tarifesi (ücret)", "gelir-vergisi"),
  ORAN("o3", "3. dilim oranı (%)", "3. dilim oranı", "Gelir vergisi tarifesi (ücret)", "gelir-vergisi"),
  ORAN("o4", "4. dilim oranı (%)", "4. dilim oranı", "Gelir vergisi tarifesi (ücret)", "gelir-vergisi"),
  ORAN("o5", "5. dilim oranı (%)", "5. dilim oranı", "Gelir vergisi tarifesi (ücret)", "gelir-vergisi"),
  ORAN("sgk", "SGK işçi payı (%)", "İşçi SGK payı", "SGK ve damga oranları", "sgk-parametreleri"),
  ORAN("issizlik", "İşsizlik sigortası işçi payı (%)", "İşsizlik sigortası işçi payı", "SGK ve damga oranları", "sgk-parametreleri"),
  ORAN("damga", "Damga vergisi oranı (%)", "Damga vergisi oranı", "SGK ve damga oranları", "sgk-parametreleri"),
  PARA("tavan", "SGK aylık prim tavanı", "SGK aylık prim tavanı", "SGK ve damga oranları", "sgk-parametreleri"),
  PARA("asgari", "Brüt asgari ücret", "Brüt asgari ücret", "Asgari ücret", "asgari-ucret"),
];

const ORTAK_ALANLAR: readonly Alan[] = [
  {
    ad: "ilkAy",
    etiket: "Hesabın başladığı ay",
    tur: "secim",
    varsayilan: "1",
    secenekler: AYLAR.map((a, i) => ({ deger: String(i + 1), etiket: a })),
  },
  { ad: "onceki", etiket: "Önceki ayların gelir vergisi matrahı", tur: "para", istege: true, not: "Ocak dışında başlıyorsa yıl başından beri toplam" },
  { ad: "istisna", etiket: "Asgari ücret istisnası uygulansın", tur: "evet", varsayilan: "evet" },
  ...TABLO_ALANLARI,
];

function tabloOku(d: { para: (a: string) => Kurus; sayi: (a: string) => number; evet: (a: string) => boolean }): BordroTablo {
  return {
    dilimSiniri: [d.para("s1"), d.para("s2"), d.para("s3"), d.para("s4")],
    dilimOrani: [d.sayi("o1"), d.sayi("o2"), d.sayi("o3"), d.sayi("o4"), d.sayi("o5")],
    sgk: d.sayi("sgk"),
    issizlik: d.sayi("issizlik"),
    damga: d.sayi("damga"),
    sgkTavan: d.para("tavan"),
    asgari: d.para("asgari"),
    istisna: d.evet("istisna"),
  };
}

function bordroUyari(ilkAy: number, onceki: Kurus | undefined): string[] {
  return ilkAy > 1 && onceki === undefined ? ["Önceki ayların matrahı yazılmadığı için sıfır alındı; Ocak dışında başlıyorsa gerçek kümülatif matrah yazılmalı."] : [];
}

export const bruttenNeteTanim: HesapTanim = {
  id: "bruttennete",
  grup: "İş hukuku",
  ad: "Brütten nete bordro",
  ne: "Aylık brüt ücretten SGK, gelir vergisi (kümülatif), damga ve asgari ücret istisnasıyla net ücret.",
  alanlar: [{ ad: "brut", etiket: "Aylık brüt ücret", tur: "para" }, ...ORTAK_ALANLAR],
  hesapla(g, aylikAsgari) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const brut = d.para("brut");
    if (brut <= 0) return red("Brüt ücret sıfırdan büyük olmalı.");
    if (aylikAsgari && (aylikAsgari.length !== 12 || aylikAsgari.some(v => !Number.isSafeInteger(v) || v <= 0))) return red("Aylık asgari ücret dönemi eksik.");
    const t = { ...tabloOku(d), aylikAsgari };
    const ilk = d.tam("ilkAy");
    const onceki = d.paraO("onceki");
    const aylar = bruttenNete(Array.from({ length: 13 - ilk }, () => brut), ilk, onceki ?? (0 as Kurus), t);
    const a0 = aylar[0] as BordroAy;
    return bordroCikti("Brütten nete", aylar, t, tlMetni(a0.net), `İlk ay net ücret · ${AYLAR[ilk - 1]}`, bordroUyari(ilk, onceki));
  },
};

export const nettenBruteTanim: HesapTanim = {
  id: "nettenbrute",
  grup: "İş hukuku",
  ad: "Netten brüte bordro",
  ne: "İstenen aylık net ücreti verecek brüt ücret, ay ay.",
  alanlar: [{ ad: "net", etiket: "Aylık net ücret", tur: "para" }, ...ORTAK_ALANLAR],
  hesapla(g, aylikAsgari) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const net = d.para("net");
    if (net <= 0) return red("Net ücret sıfırdan büyük olmalı.");
    if (aylikAsgari && (aylikAsgari.length !== 12 || aylikAsgari.some(v => !Number.isSafeInteger(v) || v <= 0))) return red("Aylık asgari ücret dönemi eksik.");
    const t = { ...tabloOku(d), aylikAsgari };
    const ilk = d.tam("ilkAy");
    const onceki = d.paraO("onceki");
    const aylar = nettenBrute(net, ilk, onceki ?? (0 as Kurus), t);
    const a0 = aylar[0] as BordroAy;
    const sapma = aylar.some((a) => a.net !== net);
    return bordroCikti("Netten brüte", aylar, t, tlMetni(a0.brut), `İlk ay brüt ücret · ${AYLAR[ilk - 1]}`, [
      ...bordroUyari(ilk, onceki),
      ...(sapma ? ["Bazı aylarda net tutar, istenen tutarı en fazla bir kuruş aşabilir."] : []),
      "Gelir vergisi dilimi değiştikçe aylık brüt tutar yükselir.",
    ]);
  },
};
