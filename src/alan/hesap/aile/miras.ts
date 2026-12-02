import { sonucYok } from "../gizli";
import type { Kurus } from "../../../cekirdek/para";
import { cikti, oku, oranlaK, red, tlMetni, type Degerler, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";
import { kes, kesCarp, kesMetni, kesTopla, PARA, SECIM, type Kes } from "../ortakDiger";

export type EbeveynDurumu = "sag" | "olu-altsoy" | "olu-yok";

export interface MirasGirdi {
  es: boolean;
  /** Altsoy kolları: sağ çocuklar ile ölmüş çocukların her biri (TMK m.495). */
  altsoy: number;
  anne: EbeveynDurumu;
  baba: EbeveynDurumu;
  /** Ölmüş anne ya da babanın altsoyu (kardeşler) kol sayısı. */
  anneAltsoy: number;
  babaAltsoy: number;
  /** Sağ büyük ana-baba sayısı, anne tarafı ve baba tarafı (0–2). */
  buyukAnne: number;
  buyukBaba: number;
  /**
   * The grandparents one by one (TMK m.497), when the form's third-zümre box is filled: it replaces the two counts above.
   * Each of the four is alive, dead with descendants (`kol` = their number of lines) or dead without.
   */
  ucuncu?: UcuncuZumre;
}

export interface BuyukKisi {
  durum: EbeveynDurumu;
  /** For a dead grandparent with descendants: the number of lines (a living child, or a dead child's line) that take the share. */
  kol: number;
}
/** The two sides of the third zümre: each is [büyükanne, büyükbaba]. */
export interface UcuncuZumre {
  anne: readonly [BuyukKisi, BuyukKisi];
  baba: readonly [BuyukKisi, BuyukKisi];
}

export interface Mirasci {
  ad: string;
  pay: Kes;
  /** altsoy, ebeveyn, es, diger: the saklı pay rule that applies. */
  tur: "altsoy" | "anne" | "baba" | "es" | "diger";
  kural: string;
}

export interface MirasSonuc {
  zumre: string;
  paylar: Mirasci[];
  satirlar: Satir[];
}

const TAM = kes(1, 1);

function ebeveynKisi(durum: EbeveynDurumu, altsoy: number): boolean {
  return durum === "sag" || (durum === "olu-altsoy" && altsoy > 0);
}

/** TMK m.495–499 and m.501: who inherits, and the share of each (fractions of the whole tereke). */
export function yasalPaylar(g: MirasGirdi): MirasSonuc {
  const paylar: Mirasci[] = [];
  const satirlar: Satir[] = [];
  const bol = (toplam: Kes, n: number, ad: string, tur: Mirasci["tur"], kural: string): void => {
    for (let i = 0; i < n; i++) paylar.push({ ad: n > 1 ? `${ad} ${i + 1}` : ad, pay: kes(toplam.p, toplam.q * n), tur, kural });
  };
  if (g.altsoy > 0) {
    const es = g.es ? kes(1, 4) : kes(0, 1);
    const alt = g.es ? kes(3, 4) : TAM;
    satirlar.push({ ne: `Birinci zümre (altsoy): ${g.altsoy} kol mirası eşit paylaşır${g.es ? "; sağ kalan eş dörtte bir alır" : ""}`, kural: "TMK m.495, m.499/1" });
    if (g.es) paylar.push({ ad: "Sağ kalan eş", pay: es, tur: "es", kural: "TMK m.499" });
    bol(alt, g.altsoy, "Altsoy kolu", "altsoy", "TMK m.495");
    return { zumre: "Birinci zümre", paylar, satirlar };
  }
  const anneVar = ebeveynKisi(g.anne, g.anneAltsoy);
  const babaVar = ebeveynKisi(g.baba, g.babaAltsoy);
  if (anneVar || babaVar) {
    const zumre = g.es ? kes(1, 2) : TAM;
    satirlar.push({ ne: `İkinci zümre (ana, baba ve altsoyu)${g.es ? "; sağ kalan eş yarısını alır" : ""}`, kural: "TMK m.496, m.499/2" });
    if (g.es) paylar.push({ ad: "Sağ kalan eş", pay: kes(1, 2), tur: "es", kural: "TMK m.499" });
    const yarim = anneVar && babaVar ? kesCarp(zumre, kes(1, 2)) : zumre;
    const taraf = (var_: boolean, durum: EbeveynDurumu, alt: number, ad: string, tur: "anne" | "baba"): void => {
      if (!var_) return;
      if (durum === "sag") paylar.push({ ad, pay: yarim, tur, kural: "TMK m.496" });
      else bol(yarim, alt, `${ad} tarafı altsoy kolu`, "diger", "TMK m.496/2");
    };
    taraf(anneVar, g.anne, g.anneAltsoy, "Anne", "anne");
    taraf(babaVar, g.baba, g.babaAltsoy, "Baba", "baba");
    if (anneVar !== babaVar) satirlar.push({ ne: "Ana ya da babadan biri ölmüş ve altsoyu yoksa payı diğerine geçer", kural: "TMK m.496/3" });
    return { zumre: "İkinci zümre", paylar, satirlar };
  }
  const uc = g.ucuncu ? ucuncuPaylar(g.ucuncu) : null;
  if (uc ? uc.length > 0 : g.buyukAnne > 0 || g.buyukBaba > 0) {
    const zumre = g.es ? kes(1, 4) : TAM;
    satirlar.push({ ne: `Üçüncü zümre (büyük ana ve büyük babalar${uc ? " ile altsoyları" : ""})${g.es ? "; sağ kalan eş dörtte üçünü alır" : ""}`, kural: "TMK m.497, m.499/3" });
    if (g.es) paylar.push({ ad: "Sağ kalan eş", pay: kes(3, 4), tur: "es", kural: "TMK m.499" });
    if (uc) {
      const taraflar = new Set(uc.map((x) => x.taraf));
      const tarafPayi = taraflar.size === 2 ? kes(1, 2) : TAM;
      if (taraflar.size === 1) satirlar.push({ ne: `${[...taraflar][0]} tarafında büyük ana-baba ya da altsoyu yok; karşı tarafın payı bütün üçüncü zümre payıdır`, kural: "TMK m.497" });
      else satirlar.push({ ne: "Üçüncü zümre mirasının yarısı anne tarafına, yarısı baba tarafına düşer", kural: "TMK m.497" });
      for (const x of uc) paylar.push({ ad: x.ad, pay: kesCarp(kesCarp(zumre, tarafPayi), x.pay), tur: "diger", kural: x.kural });
      return { zumre: "Üçüncü zümre", paylar, satirlar };
    }
    const iki = g.buyukAnne > 0 && g.buyukBaba > 0;
    const anne = iki ? kesCarp(zumre, kes(1, 2)) : zumre;
    bol(anne, g.buyukAnne, "Anne tarafı büyük ana-baba", "diger", "TMK m.497");
    bol(iki ? kesCarp(zumre, kes(1, 2)) : zumre, g.buyukBaba, "Baba tarafı büyük ana-baba", "diger", "TMK m.497");
    return { zumre: "Üçüncü zümre", paylar, satirlar };
  }
  if (g.es) {
    satirlar.push({ ne: "Zümre mirasçısı yoktur; sağ kalan eş mirasın tamamını alır", kural: "TMK m.499/son" });
    paylar.push({ ad: "Sağ kalan eş", pay: TAM, tur: "es", kural: "TMK m.499" });
    return { zumre: "Yalnız eş", paylar, satirlar };
  }
  satirlar.push({ ne: "Yasal mirasçı yoktur; miras Devlete geçer", kural: "TMK m.501" });
  return { zumre: "Mirasçı yok", paylar, satirlar };
}

/** One heir of the third zümre: the share inside its own side (a fraction of that side's half), with its article. */
interface UcuncuMirasci {
  taraf: "Anne" | "Baba";
  ad: string;
  /** Fraction of the side's share. */
  pay: Kes;
  kural: string;
}

type TarafSonucu = UcuncuMirasci[] | "belirsiz";

/**
 * One side (anne or baba) of the third zümre (TMK m.497). Each of the two grandparents takes half of the side; a dead
 * grandparent's half goes to his or her descendants (equally by lines); a dead grandparent with no descendants leaves the
 * half to the other grandparent of the side. When both are dead and only one of them has descendants the text is not settled
 * for this tool: `belirsiz`.
 */
function tarafPaylari(taraf: "Anne" | "Baba", t: readonly [BuyukKisi, BuyukKisi]): TarafSonucu {
  const adlar = [`${taraf} tarafı büyükanne`, `${taraf} tarafı büyükbaba`] as const;
  const liste: UcuncuMirasci[] = [];
  const sag = t.map((k) => k.durum === "sag");
  const altsoylu = t.map((k) => k.durum === "olu-altsoy" && k.kol > 0);
  const bos = t.map((k) => k.durum === "olu-yok" || (k.durum === "olu-altsoy" && k.kol <= 0));
  const ekle = (i: 0 | 1, yariya: Kes): void => {
    const k = t[i] as BuyukKisi;
    if (k.durum === "sag") liste.push({ taraf, ad: adlar[i], pay: yariya, kural: "TMK m.497" });
    else for (let n = 1; n <= k.kol; n++) liste.push({ taraf, ad: `${adlar[i]} altsoyu, kol ${n}`, pay: kes(yariya.p, yariya.q * k.kol), kural: "TMK m.497" });
  };
  const sayi = (sag[0] ? 1 : 0) + (sag[1] ? 1 : 0);
  if (sayi === 2) {
    ekle(0, kes(1, 2));
    ekle(1, kes(1, 2));
  } else if (sayi === 1) {
    const sagI = sag[0] ? 0 : 1;
    const oteki = (1 - sagI) as 0 | 1;
    if (altsoylu[oteki]) {
      ekle(sagI as 0 | 1, kes(1, 2));
      ekle(oteki, kes(1, 2));
    } else ekle(sagI as 0 | 1, TAM);
  } else if (altsoylu[0] && altsoylu[1]) {
    ekle(0, kes(1, 2));
    ekle(1, kes(1, 2));
  } else if (altsoylu[0] !== altsoylu[1] && (bos[0] || bos[1])) {
    return "belirsiz";
  }
  return liste;
}

/** The heirs of the third zümre with their shares of the whole zümre (sides already weighed); `belirsiz` branches give none here. */
function ucuncuPaylar(u: UcuncuZumre): { taraf: "Anne" | "Baba"; ad: string; pay: Kes; kural: string }[] {
  const a = tarafPaylari("Anne", u.anne);
  const b = tarafPaylari("Baba", u.baba);
  return [...(a === "belirsiz" ? [] : a), ...(b === "belirsiz" ? [] : b)];
}

const topla = (l: Kes[]): Kes => l.reduce((a, b) => kesTopla(a, b), kes(0, 1));

/**
 * Each share's amount. When the shares make up the whole, the kuruş the divisions leave over go one each to the shares that
 * lost the most (the earlier first), so the amounts add up to the estate exactly.
 */
export function kurusuDagit(tutar: number, paylar: readonly { p: number; q: number }[]): Kurus[] {
  const T = BigInt(tutar);
  const parca = paylar.map((x, i) => ({ i, taban: (T * BigInt(x.p)) / BigInt(x.q), artik: Number((T * BigInt(x.p)) % BigInt(x.q)) / x.q }));
  const butun = paylar.reduce((a, x) => a + x.p / x.q, 0);
  if (Math.abs(butun - 1) > 1e-9) return paylar.map((x) => oranlaK(tutar, x.p, x.q));
  let kalan = Number(T - parca.reduce((a, x) => a + x.taban, 0n));
  const ek = new Set<number>();
  for (const x of [...parca].sort((a, b) => b.artik - a.artik || a.i - b.i)) if (kalan > 0) { ek.add(x.i); kalan--; }
  return parca.map((x) => (Number(x.taban) + (ek.has(x.i) ? 1 : 0)) as Kurus);
}

export function mirasPaylari(g: MirasGirdi, tereke?: Kurus): Hesap {
  const s = yasalPaylar(g);
  if (s.paylar.length === 0) return red("Yasal mirasçı bulunmuyor; miras Devlete geçer (TMK m.501).");
  const toplam = topla(s.paylar.map((p) => p.pay));
  const tutarlar = tereke !== undefined ? kurusuDagit(tereke, s.paylar.map((p) => p.pay)) : [];
  const kalemler = s.paylar.map((p, i) => ({ ad: p.ad, deger: tereke !== undefined ? `${kesMetni(p.pay)} · ${tlMetni(tutarlar[i] as Kurus)}` : kesMetni(p.pay) }));
  const satirlar: Satir[] = [
    ...s.satirlar,
    ...s.paylar.map((p, i) => ({ ne: `${p.ad}: ${kesMetni(p.pay)}${tereke !== undefined ? ` × ${tlMetni(tereke)} = ${tlMetni(tutarlar[i] as Kurus)}` : ""}`, kural: p.kural })),
    { ne: `Payların toplamı ${kesMetni(toplam)}` },
  ];
  return cikti({
    sonuc: { baslik: "Yasal miras payları", buyuk: s.zumre, alt: `${s.paylar.length} mirasçı`, kalemler },
    satirlar,
    dayanak: ["4721 sayılı TMK m.495–501 (yasal mirasçılar ve payları), m.499 (sağ kalan eş)"],
    uyarilar: [
      "Ölmüş mirasçının yerine geçen altsoy kolları (TMK m.495/2, m.496/2) bu hesapta tek kol olarak sayılır; kol içindeki bölüşüm ayrıca yapılır.",
      ...(g.ucuncu ? ["Üçüncü zümrede ölmüş büyükanne ya da büyükbabanın altsoyu kol sayısıyla girildi; kol içindeki bölüşüm ayrıca yapılır."] : ["Üçüncü zümrede ölmüş büyük ana ya da babanın altsoyu hesaba katılmamıştır."]),
      "Saklı pay, tenkis, ölüme bağlı tasarruflar ve mal rejimi tasfiyesi bu hesabın dışındadır.",
    ],
    deger: { toplamPay: toplam.p, toplamPayda: toplam.q, mirasci: s.paylar.length },
  });
}

const DURUM: readonly [string, string][] = [
  ["sag", "Sağ"],
  ["olu-altsoy", "Ölmüş, altsoyu var"],
  ["olu-yok", "Ölmüş, altsoyu yok"],
];

const BUYUK_DURUM: readonly [string, string][] = [["", "Seçin"], ...DURUM];
const BUYUKLER = [
  ["anneBuyukanne", "Anne tarafı büyükanne"],
  ["anneBuyukbaba", "Anne tarafı büyükbaba"],
  ["babaBuyukanne", "Baba tarafı büyükanne"],
  ["babaBuyukbaba", "Baba tarafı büyükbaba"],
] as const;
/** The third-zümre box (TMK m.497): each grandparent alive / dead with descendants (and their number of lines) / dead without. Fill all four to use it. */
function UCUNCU_ALANLARI() {
  return BUYUKLER.flatMap(([ad, etiket]) => [
    SECIM(ad, etiket, BUYUK_DURUM, { varsayilan: "", istege: true, not: ad === "anneBuyukanne" ? "Altsoy ve ana-baba zümresi yoksa dört büyükanne-büyükbabanın durumunu da seçin; bu kutular yukarıdaki iki sayının yerini alır" : "" }),
    { ad: `${ad}Kol`, etiket: `${etiket}: altsoyunun kol sayısı`, tur: "tam" as const, istege: true, not: "Yaşayan çocuk ve her ölmüş çocuğun kolu bir kol sayılır (amca, hala, dayı, teyze ve altsoyları)", gorunur: (g: Readonly<Record<string, string | undefined>>) => g[ad] === "olu-altsoy" },
  ]);
}

export const MIRAS_ALANLARI = [
  { ad: "es", etiket: "Sağ kalan eş var", tur: "evet" as const },
  { ad: "altsoy", etiket: "Altsoy kolu sayısı", tur: "tam" as const, varsayilan: "0", not: "Sağ çocuk ve her bir ölmüş çocuğun kolu" },
  SECIM("anne", "Anne", DURUM, { varsayilan: "olu-yok" }),
  SECIM("baba", "Baba", DURUM, { varsayilan: "olu-yok" }),
  { ad: "anneAltsoy", etiket: "Anne tarafı altsoy kolu sayısı", tur: "tam" as const, varsayilan: "0", istege: true },
  { ad: "babaAltsoy", etiket: "Baba tarafı altsoy kolu sayısı", tur: "tam" as const, varsayilan: "0", istege: true },
  { ad: "buyukAnne", etiket: "Sağ büyük ana-baba (anne tarafı)", tur: "tam" as const, varsayilan: "0", istege: true, not: "0 ile 2 arası" },
  { ad: "buyukBaba", etiket: "Sağ büyük ana-baba (baba tarafı)", tur: "tam" as const, varsayilan: "0", istege: true, not: "0 ile 2 arası" },
  ...UCUNCU_ALANLARI(),
];

function miras(d: Degerler): MirasGirdi | string {
  const n = (ad: string): number => d.tamO(ad) ?? 0;
  if (n("altsoy") > 30 || n("anneAltsoy") > 30 || n("babaAltsoy") > 30) return "Kol sayısı çok büyük; kontrol edin.";
  if (n("buyukAnne") > 2 || n("buyukBaba") > 2) return "Bir tarafta en çok iki büyük ana-baba olabilir.";
  const durumlar = BUYUKLER.map(([ad]) => d.sec(ad));
  let ucuncu: UcuncuZumre | undefined;
  if (durumlar.some((x) => x !== "")) {
    if (durumlar.some((x) => x === "")) return "Üçüncü zümre için dört büyükanne-büyükbabanın durumunu da seçin.";
    if (BUYUKLER.some(([ad]) => n(`${ad}Kol`) > 30)) return "Kol sayısı çok büyük; kontrol edin.";
    const k = (ad: (typeof BUYUKLER)[number][0]): BuyukKisi => ({ durum: d.sec(ad) as EbeveynDurumu, kol: d.sec(ad) === "olu-altsoy" ? n(`${ad}Kol`) : 0 });
    ucuncu = { anne: [k("anneBuyukanne"), k("anneBuyukbaba")], baba: [k("babaBuyukanne"), k("babaBuyukbaba")] };
  }
  return {
    ...(ucuncu ? { ucuncu } : {}),
    es: d.evet("es"),
    altsoy: n("altsoy"),
    anne: d.sec("anne") as EbeveynDurumu,
    baba: d.sec("baba") as EbeveynDurumu,
    anneAltsoy: n("anneAltsoy"),
    babaAltsoy: n("babaAltsoy"),
    buyukAnne: n("buyukAnne"),
    buyukBaba: n("buyukBaba"),
  };
}

/**
 * The third zümre cannot be answered: the reason, or null. With the four grandparents given one by one only one branch is left
 * open (both dead on one side, one with descendants and one without: whose share the second one's half becomes is not settled
 * for this tool); with the old two counts any case but "all four alive" stays open.
 */
function ucuncuZumreBelirsiz(g: MirasGirdi): string | null {
  if (g.altsoy !== 0 || ebeveynKisi(g.anne, g.anneAltsoy) || ebeveynKisi(g.baba, g.babaAltsoy)) return null;
  if (g.ucuncu) {
    for (const [taraf, t] of [["Anne", g.ucuncu.anne], ["Baba", g.ucuncu.baba]] as const) {
      if (tarafPaylari(taraf, t) === "belirsiz") return `${taraf} tarafında büyükanne ve büyükbaba ikisi de ölmüş; biri altsoylu, öbürü altsoysuz. Altsoysuz ölenin yarı payının kime kalacağı (TMK m.497) bu hesapta kesinleşmemiştir; sonuç gösterilmiyor.`;
      if (t.some((k) => k.durum === "olu-altsoy" && k.kol <= 0)) return `${taraf} tarafında “ölmüş, altsoyu var” seçtiğiniz büyükanne ya da büyükbabanın altsoyunun kol sayısını yazın.`;
    }
    return null;
  }
  return g.buyukAnne === 2 && g.buyukBaba === 2 ? null : UCUNCU_ZUMRE;
}
const UCUNCU_ZUMRE = "Altsoy ve ana-baba zümresi yoksa büyükanne ve büyükbabanın altsoyu (amca, hala, dayı, teyze ve çocukları) mirasçı olabilir. Dört büyükanne-büyükbabanın durumunu (sağ, ölmüş altsoyu var, ölmüş altsoyu yok) aşağıdaki kutulardan seçin (TMK m.497, m.499).";

export const mirasTanim: HesapTanim = {
  id: "miras",
  grup: "Aile ve miras",
  ad: "Yasal miras payları",
  ne: "Sağ kalan mirasçılara göre zümre ve her mirasçının payı.",
  alanlar: [...MIRAS_ALANLARI, PARA("tereke", "Tereke değeri", { istege: true, not: "Girilirse her payın tutarı da gösterilir" })],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const m = miras(o.d);
    if (typeof m === "string") return red(m);
    const belirsiz = ucuncuZumreBelirsiz(m);
    if (belirsiz) return sonucYok(belirsiz);
    return mirasPaylari(m, o.d.paraO("tereke"));
  },
};

export interface SakliGirdi {
  miras: MirasGirdi;
  tereke: Kurus;
  /** Ölüme bağlı ve sağlararası karşılıksız kazandırmalar toplamı (TMK m.505). */
  tasarruf: Kurus;
}

/** TMK m.506: the part of each yasal pay that cannot be disposed of; m.560 vd.: how much must be reduced (tenkis). */
export function sakliPayTenkis(g: SakliGirdi): Hesap {
  const s = yasalPaylar(g.miras);
  if (s.paylar.length === 0) return red("Yasal mirasçı bulunmuyor; saklı pay hesaplanamaz.");
  if (g.tereke <= 0) return red("Tereke değeri sıfırdan büyük olmalıdır.");
  const altsoyVar = g.miras.altsoy > 0;
  const ebeveynZumresi = !altsoyVar && (ebeveynKisi(g.miras.anne, g.miras.anneAltsoy) || ebeveynKisi(g.miras.baba, g.miras.babaAltsoy));
  const sakli = s.paylar.map((p) => {
    let oran: Kes = kes(0, 1);
    let kural = "";
    if (p.tur === "altsoy") [oran, kural] = [kes(1, 2), "TMK m.506/1: yasal payın yarısı"];
    else if (p.tur === "anne" || p.tur === "baba") [oran, kural] = [kes(1, 4), "TMK m.506/2: yasal payın dörtte biri"];
    else if (p.tur === "es") [oran, kural] = altsoyVar || ebeveynZumresi ? [TAM, "TMK m.506/4: altsoy veya ana-baba zümresiyle yasal payın tamamı"] : [kes(3, 4), "TMK m.506/4: diğer hâllerde yasal payın dörtte üçü"];
    return { p, sakli: kesCarp(p.pay, oran), kural };
  });
  const toplam = topla(sakli.map((x) => x.sakli));
  const saklilarK = oranlaK(g.tereke, toplam.p, toplam.q);
  const serbest = (g.tereke - saklilarK) as Kurus;
  const tenkis = Math.max(0, g.tasarruf - serbest) as Kurus;
  const satirlar: Satir[] = [
    ...s.satirlar,
    ...sakli.filter((x) => x.sakli.p > 0).map((x) => ({ ne: `${x.p.ad}: yasal pay ${kesMetni(x.p.pay)} → saklı pay ${kesMetni(x.sakli)} (${tlMetni(oranlaK(g.tereke, x.sakli.p, x.sakli.q))})`, kural: x.kural })),
    { ne: `Saklı payların toplamı ${kesMetni(toplam)} × ${tlMetni(g.tereke)} = ${tlMetni(saklilarK)}` },
    { ne: `Tasarruf edilebilir kısım ${tlMetni(g.tereke)} − ${tlMetni(saklilarK)} = ${tlMetni(serbest)}`, kural: "TMK m.505" },
    tenkis > 0 ? { ne: `Yapılan tasarruflar ${tlMetni(g.tasarruf)} bu kısmı ${tlMetni(tenkis)} aşıyor: aşan kısım tenkise tabidir`, kural: "TMK m.560" } : { ne: `Yapılan tasarruflar ${tlMetni(g.tasarruf)}, tasarruf edilebilir kısmı aşmıyor; tenkis gerekmez`, kural: "TMK m.560" },
  ];
  return cikti({
    sonuc: {
      baslik: "Saklı pay ve tenkis",
      buyuk: tenkis > 0 ? `Tenkis: ${tlMetni(tenkis)}` : "Tenkis gerekmez",
      alt: `Tasarruf edilebilir kısım ${tlMetni(serbest)}`,
      kalemler: [
        { ad: "Saklı payların toplamı", deger: tlMetni(saklilarK) },
        { ad: "Tasarruf edilebilir kısım", deger: tlMetni(serbest) },
        { ad: "Yapılan tasarruflar", deger: tlMetni(g.tasarruf) },
      ],
    },
    satirlar,
    dayanak: ["4721 sayılı TMK m.505 (tasarruf nisabı), m.506 (saklı pay), m.560–571 (tenkis davası, sırası ve süresi)"],
    uyarilar: [
      "Kardeşlerin saklı payı yoktur (5650 sayılı Kanunla kaldırıldı); büyük ana-baba ve altsoyları da saklı paylı değildir.",
      "Tereke, TMK m.507 vd. kurallarına göre mirasbırakanın ölüm günündeki değerlere ve eklenecek kazandırmalara göre hesaplanmalıdır; bu araç girilen toplamı esas alır.",
      "Tenkis davasında kazandırmaların hangi sırayla azaltılacağı ve dava süreleri ayrıca değerlendirilir (TMK m.565, m.571).",
    ],
    deger: { sakliToplam: saklilarK, serbest, tenkis },
  });
}

export const sakliPayTanim: HesapTanim = {
  id: "saklipay",
  grup: "Aile ve miras",
  ad: "Saklı pay ve tenkis",
  ne: "Saklı paylar, tasarruf edilebilir kısım ve tenkise tabi tutar.",
  alanlar: [...MIRAS_ALANLARI, PARA("tereke", "Tereke değeri"), PARA("tasarruf", "Yapılan tasarruflar toplamı", { not: "Vasiyet ve karşılıksız kazandırmalar" })],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const m = miras(o.d);
    if (typeof m === "string") return red(m);
    const belirsiz = ucuncuZumreBelirsiz(m);
    if (belirsiz) return sonucYok(belirsiz);
    return sakliPayTenkis({ miras: m, tereke: o.d.para("tereke"), tasarruf: o.d.para("tasarruf") });
  },
};
