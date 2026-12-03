import type { Kurus } from "../../../cekirdek/para";
import { cikti, oku, red, tabloYok, tlMetni, yarimUzak, yuzdeMetni, type Alan, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";
import { dilimliVergi, PARA, SECIM, TABLO_ORAN, TABLO_PARA, TARIH } from "../ortakDiger";

/* Rates are "yüzde binde" integers (20 % = 20000), the same unit as every other table. No rate, bracket or cap lives in this file:
   they all come from Resmî tablolar ("kdv-oranlari", "stopaj-oranlari", "gelir-vergisi"). */

const bol = (pay: bigint, payda: bigint): Kurus => (yarimUzak(pay, payda) ?? 0) as Kurus;
/** amount × rate (yüzde binde), rounded half away from zero to the kuruş. */
const oranla = (tutar: number, oran: number): Kurus => bol(BigInt(tutar) * BigInt(oran), 100_000n);
const kesirliMi = (v: { pay: number; payda: number }): boolean => v.pay <= v.payda;

export const KDV_TABLO = "kdv-oranlari";
export const KDV_BASLIK = "KDV oranları";
export const STOPAJ_TABLO = "stopaj-oranlari";
export const STOPAJ_BASLIK = "Stopaj oranları";

// ---------------------------------------------------------------- KDV

export interface KdvKalem {
  tutar: Kurus;
  /** yüzde binde */
  oran: number;
}

export interface KdvGirdi {
  /** haric: the amounts are before KDV (add); dahil: the amounts include KDV (take it out). */
  yon: "haric" | "dahil";
  kalemler: readonly KdvKalem[];
  /** KDV tevkifatı, pay/payda (for example 5/10). */
  tevkifat?: { pay: number; payda: number } | undefined;
}

/**
 * KDVK m.28 rates (from the table), m.27 / m.1: KDV = matrah × rate. Extracting: matrah = included ÷ (1 + rate), KDV = included − matrah.
 * Each line is rounded once to the kuruş (half away from zero). KDV tevkifatı (KDV GUT 2.1.3): the buyer withholds the stated part of the KDV.
 */
export function kdvHesapla(g: KdvGirdi): Hesap {
  const kalemler = g.kalemler.filter((k) => k.tutar > 0);
  if (kalemler.length === 0) return red("En az bir tutar sıfırdan büyük olmalıdır.");
  if (g.tevkifat && (!kesirliMi(g.tevkifat) || g.tevkifat.pay === 0)) return red("Tevkifat oranı sıfırdan büyük ve en çok 10/10 olmalıdır.");
  const sat: Satir[] = [];
  let matrah = 0;
  let kdv = 0;
  for (const k of kalemler) {
    let m: Kurus;
    let v: Kurus;
    if (g.yon === "haric") {
      m = k.tutar;
      v = oranla(m, k.oran);
      sat.push({ ne: `${tlMetni(m)} × ${yuzdeMetni(k.oran)} = ${tlMetni(v)} KDV`, kural: "3065 sayılı KDV Kanunu m.28" });
    } else {
      m = bol(BigInt(k.tutar) * 100_000n, 100_000n + BigInt(k.oran));
      v = (k.tutar - m) as Kurus;
      sat.push({ ne: `${tlMetni(k.tutar)} ÷ (1 + ${yuzdeMetni(k.oran)}) = ${tlMetni(m)} matrah; KDV ${tlMetni(v)}`, kural: "3065 sayılı KDV Kanunu m.28" });
    }
    matrah += m;
    kdv += v;
  }
  const dahil = matrah + kdv;
  const tevkif = g.tevkifat ? bol(BigInt(kdv) * BigInt(g.tevkifat.pay), BigInt(g.tevkifat.payda)) : (0 as Kurus);
  const kalemlerSon = [{ ad: "KDV hariç tutar", deger: tlMetni(matrah as Kurus) }, { ad: "KDV", deger: tlMetni(kdv as Kurus) }, { ad: "KDV dahil tutar", deger: tlMetni(dahil as Kurus) }];
  if (g.tevkifat) {
    sat.push({ ne: `Tevkifat ${g.tevkifat.pay}/${g.tevkifat.payda}: ${tlMetni(kdv as Kurus)} × ${g.tevkifat.pay}/${g.tevkifat.payda} = ${tlMetni(tevkif)} alıcı tarafından beyan edilir`, kural: "KDV Genel Uygulama Tebliği 2.1.3" });
    kalemlerSon.push({ ad: "Alıcının tevkif ettiği KDV", deger: tlMetni(tevkif) }, { ad: "Satıcıya ödenecek", deger: tlMetni((dahil - tevkif) as Kurus) });
  }
  return cikti({
    sonuc: { baslik: "KDV", buyuk: tlMetni(kdv as Kurus), alt: "Hesaplanan KDV", kalemler: kalemlerSon },
    satirlar: sat,
    dayanak: ["3065 sayılı KDV Kanunu m.28 (oranlar)", `${KDV_BASLIK} tablosu`],
    uyarilar: [
      ...(kalemler.length > 1 ? ["Her oran ayrı kuruşa yuvarlanır; fatura tek oranlı hesaplanırsa son kuruşta fark çıkabilir."] : []),
      ...(g.tevkifat ? ["Tevkifatın uygulanıp uygulanmadığı ve oranı işin niteliğine ve alıcının sıfatına bağlıdır; burada yazdığınız oran kullanıldı, tebliğdeki alt sınır (KDV dahil bedel) kontrol edilmedi."] : []),
      "İstisna, muafiyet ve özel matrah şekilleri bu hesaba katılmadı.",
    ],
    deger: { matrah, kdv, dahil, tevkif },
  });
}

const kdvOran = (ad: string, etiket: string, deger: string): Alan => TABLO_ORAN(ad, etiket, KDV_TABLO, KDV_BASLIK, deger, { istege: true });

export const kdvTanim: HesapTanim = {
  id: "kdv",
  grup: "Vergi ve idare",
  ad: "KDV hesabı",
  ne: "KDV ekleme ya da ayırma; birden çok oran ve isteğe bağlı tevkifat.",
  alanlar: [
    SECIM("yon", "İşlem", [["haric", "KDV hariç tutara KDV ekle"], ["dahil", "KDV dahil tutardan KDV'yi ayır"]]),
    PARA("t1", "Genel oranlı tutar", { istege: true }),
    PARA("t2", "1. indirimli oranlı tutar", { istege: true, not: "Yalnız bu orandaki tutar varsa" }),
    PARA("t3", "2. indirimli oranlı tutar", { istege: true, not: "Yalnız bu orandaki tutar varsa" }),
    { ad: "tevkifat", etiket: "Tevkifat oranı", tur: "kesir", istege: true, not: "Varsa yazın, örnek 5/10" },
    TARIH("islemGunu", "İşlem günü", { istege: true, not: "Boşsa bugünün tarifesi; işlemin yapıldığı günü yazarsanız o günün tarifesi okunur" }),
    kdvOran("o1", "Genel KDV oranı (%)", "Genel KDV oranı"),
    kdvOran("o2", "1. indirimli KDV oranı (%)", "1. indirimli KDV oranı"),
    kdvOran("o3", "2. indirimli KDV oranı (%)", "2. indirimli KDV oranı"),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const kalemler: KdvKalem[] = [];
    for (const [t, r] of [["t1", "o1"], ["t2", "o2"], ["t3", "o3"]] as const) {
      const tutar = d.paraO(t);
      if (tutar === undefined || tutar === 0) continue;
      if (!d.var(r)) return tabloYok(KDV_BASLIK);
      kalemler.push({ tutar, oran: d.sayi(r) });
    }
    return kdvHesapla({ yon: d.sec("yon") as "haric" | "dahil", kalemler, tevkifat: d.kesirO("tevkifat") });
  },
};

// ---------------------------------------------------------------- serbest meslek makbuzu

export type MakbuzYonu = "brut" | "kdvdahil" | "net";

export interface MakbuzGirdi {
  /** brut: KDV-free gross; kdvdahil: the total written on the receipt; net: what is left after stopaj, KDV not counted. */
  yon: MakbuzYonu;
  tutar: Kurus;
  /** yüzde binde */
  stopaj: number;
  /** yüzde binde; undefined = no KDV on the receipt */
  kdv?: number | undefined;
  tevkifat?: { pay: number; payda: number } | undefined;
}

/**
 * Serbest meslek makbuzu: stopaj is GVK m.94/2-b on the gross, without KDV; KDV is on the same gross; the client pays
 * gross + KDV − stopaj − KDV tevkifatı. From a net the gross is net ÷ (1 − stopaj rate); from a total with KDV it is total ÷ (1 + KDV rate).
 */
export function serbestMeslekMakbuzu(g: MakbuzGirdi): Hesap {
  if (g.tutar <= 0) return red("Tutar sıfırdan büyük olmalıdır.");
  if (g.stopaj < 0 || g.stopaj >= 100_000) return red("Stopaj oranı sıfır ile yüzde yüz arasında olmalıdır.");
  if (g.tevkifat && (!kesirliMi(g.tevkifat) || g.tevkifat.pay === 0)) return red("Tevkifat oranı sıfırdan büyük ve en çok 10/10 olmalıdır.");
  if (g.tevkifat && g.kdv === undefined) return red("Tevkifat için KDV hesaplanması gerekir.");
  if (g.yon === "kdvdahil" && g.kdv === undefined) return red("KDV dahil tutardan hesap için KDV oranı gerekir.");
  const kdvOr = g.kdv ?? 0;
  const sat: Satir[] = [];
  let brut: Kurus;
  if (g.yon === "brut") brut = g.tutar;
  else if (g.yon === "kdvdahil") {
    brut = bol(BigInt(g.tutar) * 100_000n, 100_000n + BigInt(kdvOr));
    sat.push({ ne: `${tlMetni(g.tutar)} ÷ (1 + ${yuzdeMetni(kdvOr)}) = ${tlMetni(brut)} brüt ücret`, kural: "3065 sayılı KDV Kanunu m.28" });
  } else {
    brut = bol(BigInt(g.tutar) * 100_000n, 100_000n - BigInt(g.stopaj));
    sat.push({ ne: `${tlMetni(g.tutar)} ÷ (1 − ${yuzdeMetni(g.stopaj)}) = ${tlMetni(brut)} brüt ücret`, kural: "193 sayılı GVK m.94/2-b" });
  }
  const stopaj = oranla(brut, g.stopaj);
  const kdv = g.kdv === undefined ? (0 as Kurus) : oranla(brut, kdvOr);
  const tevkif = g.tevkifat ? bol(BigInt(kdv) * BigInt(g.tevkifat.pay), BigInt(g.tevkifat.payda)) : (0 as Kurus);
  const makbuz = (brut + kdv) as Kurus;
  const odenecek = (brut + kdv - stopaj - tevkif) as Kurus;
  const net = (brut - stopaj) as Kurus;
  sat.push({ ne: `Stopaj: ${tlMetni(brut)} × ${yuzdeMetni(g.stopaj)} = ${tlMetni(stopaj)} (KDV hariç brüt üzerinden)`, kural: "193 sayılı GVK m.94/2-b" });
  if (g.kdv !== undefined) sat.push({ ne: `KDV: ${tlMetni(brut)} × ${yuzdeMetni(kdvOr)} = ${tlMetni(kdv)}`, kural: "3065 sayılı KDV Kanunu m.28" });
  if (g.tevkifat) sat.push({ ne: `KDV tevkifatı ${g.tevkifat.pay}/${g.tevkifat.payda}: ${tlMetni(kdv)} × ${g.tevkifat.pay}/${g.tevkifat.payda} = ${tlMetni(tevkif)}`, kural: "KDV Genel Uygulama Tebliği 2.1.3" });
  sat.push({ ne: `Müvekkilin ödeyeceği: ${tlMetni(brut)} + ${tlMetni(kdv)} − ${tlMetni(stopaj)}${g.tevkifat ? ` − ${tlMetni(tevkif)}` : ""} = ${tlMetni(odenecek)}` });
  const kalemler = [{ ad: "Brüt ücret", deger: tlMetni(brut) }, { ad: "Stopaj", deger: tlMetni(stopaj) }, { ad: "Stopaj sonrası net", deger: tlMetni(net) }];
  if (g.kdv !== undefined) kalemler.push({ ad: "KDV", deger: tlMetni(kdv) }, { ad: "Makbuz toplamı", deger: tlMetni(makbuz) });
  if (g.tevkifat) kalemler.push({ ad: "Tevkif edilen KDV", deger: tlMetni(tevkif) });
  return cikti({
    sonuc: { baslik: "Serbest meslek makbuzu", buyuk: tlMetni(odenecek), alt: "Müvekkilin ödeyeceği tutar", kalemler },
    satirlar: sat,
    dayanak: ["193 sayılı GVK m.94/2-b (serbest meslek kazançlarında stopaj)", "3065 sayılı KDV Kanunu m.28", `${STOPAJ_BASLIK} ve ${KDV_BASLIK} tabloları`],
    uyarilar: [
      "Stopajı yalnız stopaj yapmak zorunda olan ödeyiciler keser; ödeyici bu kapsamda değilse stopaj sıfır alınmalıdır.",
      ...(g.yon === "net" && oranla(brut, g.stopaj) !== brut - g.tutar ? ["Bir kuruşluk yuvarlama farkı olabilir: net tutar istenen tutardan bir kuruş farklı çıktı."] : []),
      ...(g.tevkifat ? ["Serbest meslek makbuzunda KDV tevkifatının uygulanıp uygulanmadığı ve oranı alıcıya ve işe bağlıdır; yazdığınız oran kullanıldı."] : []),
    ],
    deger: { brut, stopaj, kdv, tevkif, makbuz, odenecek, net },
  });
}

export const serbestMeslekTanim: HesapTanim = {
  id: "serbestmeslek",
  grup: "Vergi ve idare",
  ad: "Serbest meslek makbuzu ve stopaj",
  ne: "Brüt ücretten ya da istenen netten stopaj, KDV ve tevkifat.",
  alanlar: [
    SECIM("yon", "Elinizdeki tutar", [
      ["brut", "Brüt ücret (KDV hariç)"],
      ["kdvdahil", "Makbuz toplamı (KDV dahil)"],
      ["net", "Stopaj sonrası net ücret (KDV hariç)"],
    ]),
    PARA("tutar", "Tutar"),
    SECIM("kdvVar", "KDV", [["evet", "KDV hesaplansın"], ["hayir", "KDV yok"]]),
    { ad: "tevkifat", etiket: "KDV tevkifat oranı", tur: "kesir", istege: true, not: "Varsa yazın, örnek 5/10" },
    TARIH("islemGunu", "İşlem günü", { istege: true, not: "Boşsa bugünün tarifesi; işlemin yapıldığı günü yazarsanız o günün tarifesi okunur" }),
    TABLO_ORAN("stopaj", "Serbest meslek stopaj oranı (%)", STOPAJ_TABLO, STOPAJ_BASLIK, "Serbest meslek stopaj oranı"),
    TABLO_ORAN("kdv", "Genel KDV oranı (%)", KDV_TABLO, KDV_BASLIK, "Genel KDV oranı", { istege: true }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const kdvIstenir = d.sec("kdvVar") === "evet";
    if (kdvIstenir && !d.var("kdv")) return tabloYok(KDV_BASLIK);
    return serbestMeslekMakbuzu({ yon: d.sec("yon") as MakbuzYonu, tutar: d.para("tutar"), stopaj: d.sayi("stopaj"), kdv: kdvIstenir ? d.sayi("kdv") : undefined, tevkifat: kdvIstenir ? d.kesirO("tevkifat") : undefined });
  },
};

// ---------------------------------------------------------------- gelir vergisi (yıllık tarife)

export type GelirTuru = "ucret" | "ucret-disi";

export interface GelirVergisiGirdi {
  yil: number;
  /** GVK m.103 has two tariffs: ücret (3rd limit higher) and ücret dışı (serbest meslek, kira, değer artışı). Default ücret dışı. */
  tur?: GelirTuru;
  matrah: Kurus;
  siniri: readonly [Kurus, Kurus, Kurus, Kurus];
  oran: readonly [number, number, number, number, number];
}

/** GVK m.103: the annual tax on a base through the five brackets of the tariff of the year. */
export function gelirVergisiHesapla(g: GelirVergisiGirdi): Hesap {
  if (g.matrah <= 0) return red("Matrah sıfırdan büyük olmalıdır.");
  if (g.siniri.some((s, i) => s <= 0 || (i > 0 && s <= (g.siniri[i - 1] as number)))) return red("Tarifedeki dilim sınırları artan sırada olmalıdır.");
  const r = dilimliVergi(g.matrah, g.siniri, g.oran);
  const sat: Satir[] = r.dilimler.map((d, i) => ({ ne: `${i + 1}. dilim: ${tlMetni(d.tutar)} × ${yuzdeMetni(d.oran)} = ${tlMetni(d.vergi)}`, kural: "193 sayılı GVK m.103" }));
  const son = r.dilimler[r.dilimler.length - 1];
  return cikti({
    sonuc: {
      baslik: `${g.yil} yılı gelir vergisi`,
      buyuk: tlMetni(r.vergi),
      alt: son ? `Son dilim ${yuzdeMetni(son.oran)}` : "Yıllık tarife",
      kalemler: [{ ad: "Gelir vergisi matrahı", deger: tlMetni(g.matrah) }, { ad: "Hesaplanan vergi", deger: tlMetni(r.vergi) }, { ad: "Matrahtan kalan", deger: tlMetni((g.matrah - r.vergi) as Kurus) }],
    },
    satirlar: sat,
    dayanak: ["193 sayılı GVK m.103 (tarife)", "Gelir vergisi tarifesi tablosu"],
    uyarilar: [
      `Tarife, Resmî tablolar'da yazılı olandır; ${g.yil} yılının tarifesi olup olmadığını kontrol edin.`,
      "Matrah, indirim ve istisnalar düşüldükten sonraki tutardır; kümülatif (aylık) hesap için bordro hesabını kullanın.",
      g.tur === "ucret"
        ? "Bu hesap ÜCRET tarifesiyle yapıldı (GVK m.103; üçüncü dilim üst sınırı ücret dışı tarifeden yüksektir). Serbest meslek, kira ve değer artışı kazancı için 'Ücret dışı' seçin."
        : "Bu hesap ÜCRET DIŞI tarifeyle yapıldı (serbest meslek, kira, değer artışı; GVK m.103). Ücret geliri için üçüncü dilim üst sınırı daha yüksek olan ücret tarifesini seçin.",
    ],
    deger: { vergi: r.vergi, matrah: g.matrah, kalan: g.matrah - r.vergi },
  });
}

export const GV_UCRET = { tablo: "gelir-vergisi", baslik: "Gelir vergisi tarifesi (ücret)" } as const;
export const GV_DISI = { tablo: "gelir-vergisi-ucret-disi", baslik: "Gelir vergisi tarifesi (ücret dışı)" } as const;

/** The nine tariff fields (four limits, five rates) of one of the two tables, under the given name prefix, all optional on the form (the chosen table is checked when calculating). */
function gvAlanlari(on: string, t: { tablo: string; baslik: string }): Alan[] {
  const e = { istege: true } as const;
  return [
    ...[1, 2, 3, 4].map((i) => TABLO_PARA(`${on}s${i}`, `${i}. dilim üst sınırı`, t.tablo, t.baslik, `${i}. dilim üst sınırı`, e)),
    ...[1, 2, 3, 4, 5].map((i) => TABLO_ORAN(`${on}o${i}`, `${i}. dilim oranı (%)`, t.tablo, t.baslik, `${i}. dilim oranı`, e)),
  ];
}

export const gelirVergisiTanim: HesapTanim = {
  id: "gelirvergisi",
  grup: "Vergi ve idare",
  ad: "Gelir vergisi (yıllık tarife)",
  ne: "Yıllık gelir vergisi matrahından dilimli tarifeyle vergi.",
  alanlar: [
    { ad: "yil", etiket: "Vergi yılı", tur: "tam", not: "Örnek 2026" }, // yil-izinli: an example shown beside the year field, not a rule
    PARA("matrah", "Yıllık gelir vergisi matrahı"),
    SECIM("gelirTuru", "Gelir türü", [
      ["ucret-disi", "Ücret dışı (serbest meslek, kira, değer artışı)"],
      ["ucret", "Ücret"],
    ], { not: "GVK m.103'ün iki tarifesi var; üçüncü dilim üst sınırı farklıdır" }),
    ...gvAlanlari("", GV_DISI),
    ...gvAlanlari("u", GV_UCRET),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const yil = d.tam("yil");
    if (yil < 1990 || yil > 2100) return red("Vergi yılı okunamadı.");
    const tur = d.sec("gelirTuru") as GelirTuru;
    const on = tur === "ucret" ? "u" : "";
    const adlar = [`${on}s1`, `${on}s2`, `${on}s3`, `${on}s4`, `${on}o1`, `${on}o2`, `${on}o3`, `${on}o4`, `${on}o5`];
    if (adlar.some((a) => !d.var(a))) return tabloYok((tur === "ucret" ? GV_UCRET : GV_DISI).baslik);
    return gelirVergisiHesapla({
      yil,
      tur,
      matrah: d.para("matrah"),
      siniri: [d.para(`${on}s1`), d.para(`${on}s2`), d.para(`${on}s3`), d.para(`${on}s4`)],
      oran: [d.sayi(`${on}o1`), d.sayi(`${on}o2`), d.sayi(`${on}o3`), d.sayi(`${on}o4`), d.sayi(`${on}o5`)],
    });
  },
};
