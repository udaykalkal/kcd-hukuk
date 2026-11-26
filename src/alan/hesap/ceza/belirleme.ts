import { cezaBol, cezaGun, cikti, oku, red, sureMetni, type Alan, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";

export type CezaTuru = "sureli" | "muebbet" | "agir";

export interface Ceza {
  tur: CezaTuru;
  /** Days, year = 360 and month = 30. Meaningful for `sureli` only. */
  gun: number;
}

type Kesir = { pay: number; payda: number };
type Sure = { yil: number; ay: number; gun: number };

export interface BelirlemeGirdi {
  tur: CezaTuru;
  alt?: Sure | undefined;
  ust?: Sure | undefined;
  temel?: Sure | undefined;
  artirim?: Kesir | undefined;
  indirim?: Kesir | undefined;
  tesebbus?: boolean | undefined;
  tesebbusOran?: Kesir | undefined;
  tesebbusSure?: Sure | undefined;
  istirak?: boolean | undefined;
  istirakSure?: Sure | undefined;
  zincirleme?: Kesir | undefined;
  yas?: "yok" | "12" | "15" | undefined;
  yasSure?: Sure | undefined;
  takdiri?: Kesir | undefined;
}

const YIL = 360;

export function cezaMetni(c: Ceza): string {
  if (c.tur === "muebbet") return "Müebbet hapis";
  if (c.tur === "agir") return "Ağırlaştırılmış müebbet hapis";
  const s = cezaBol(c.gun);
  return `${sureMetni(s.yil, s.ay, s.gun)} hapis`;
}

const kesirMetni = (k: Kesir): string => `${k.pay}/${k.payda}`;
const sureYaz = (s: Sure): string => sureMetni(s.yil, s.ay, s.gun);

/** Fractions of a day are dropped after each step (the result is rounded down). */
const artir = (gun: number, k: Kesir): number => Math.floor((gun * (k.payda + k.pay)) / k.payda);
const indir = (gun: number, k: Kesir): number => Math.floor((gun * (k.payda - k.pay)) / k.payda);

function aralik(s: Sure | undefined, altYil: number, ustYil: number, ad: string): number | string {
  if (!s) return `${ad} girilmedi.`;
  const g = cezaGun(s);
  if (g < altYil * YIL || g > ustYil * YIL) return `${ad} ${altYil} ile ${ustYil} yıl arasında olmalı.`;
  return g;
}

/** The order of TCK 61: temel ceza, artırım, indirim, teşebbüs, iştirak, zincirleme suç, yaş, takdiri indirim. */
export function cezaBelirle(g: BelirlemeGirdi): Hesap {
  const satirlar: Satir[] = [];
  const uyarilar: string[] = [];
  let c: Ceza = { tur: g.tur, gun: 0 };

  if (g.tur === "sureli") {
    if (!g.temel) return red("Temel ceza girilmedi.");
    c = { tur: "sureli", gun: cezaGun(g.temel) };
    if (g.alt && g.ust) {
      if (c.gun < cezaGun(g.alt) || c.gun > cezaGun(g.ust)) return red("Temel ceza, kanundaki alt ve üst sınırın dışında.");
      satirlar.push({ ne: `Kanuni sınırlar ${sureYaz(g.alt)} – ${sureYaz(g.ust)}; takdir edilen temel ceza ${cezaMetni(c)}`, kural: "TCK m.61/1-3" });
    } else {
      satirlar.push({ ne: `Temel ceza ${cezaMetni(c)}`, kural: "TCK m.61" });
    }
  } else {
    satirlar.push({ ne: `Temel ceza ${cezaMetni(c)}`, kural: "TCK m.61" });
  }

  const oranHata = (adim: string): Hesap => red(`${adim} aşamasında ${c.tur === "agir" ? "ağırlaştırılmış müebbet" : "müebbet"} hapse oran uygulanamaz; ilgili maddenin özel hükmüyle verilecek süreyi ayrıca yazın.`);

  if (g.artirim) {
    if (c.tur !== "sureli") return oranHata("Artırım");
    const once = c.gun;
    c = { tur: "sureli", gun: artir(c.gun, g.artirim) };
    satirlar.push({ ne: `Artırım: ${cezaMetni({ tur: "sureli", gun: once })} × ${kesirMetni(g.artirim)} eklenir → ${cezaMetni(c)}`, kural: "TCK m.61 (nitelikli hal)" });
  }

  if (g.indirim) {
    if (c.tur !== "sureli") return oranHata("İndirim");
    if (g.indirim.pay > g.indirim.payda) return red("İndirim oranı birden büyük olamaz.");
    const once = c.gun;
    c = { tur: "sureli", gun: indir(c.gun, g.indirim) };
    satirlar.push({ ne: `İndirim: ${cezaMetni({ tur: "sureli", gun: once })} × ${kesirMetni(g.indirim)} düşülür → ${cezaMetni(c)}` });
  }

  if (g.tesebbus) {
    if (c.tur === "sureli") {
      const k = g.tesebbusOran;
      if (!k) return red("Teşebbüste indirim oranı girilmedi.");
      if (k.pay * 4 < k.payda || k.pay * 4 > 3 * k.payda) return red("Teşebbüste indirim, cezanın dörtte birinden dörtte üçüne kadardır (TCK m.35/2).");
      const once = c.gun;
      c = { tur: "sureli", gun: indir(c.gun, k) };
      satirlar.push({ ne: `Teşebbüs: ${cezaMetni({ tur: "sureli", gun: once })} × ${kesirMetni(k)} indirilir → ${cezaMetni(c)}`, kural: "TCK m.35/2" });
    } else {
      const r = c.tur === "agir" ? aralik(g.tesebbusSure, 14, 21, "Teşebbüste verilecek ceza") : aralik(g.tesebbusSure, 10, 18, "Teşebbüste verilecek ceza");
      if (typeof r !== "number") return red(r);
      c = { tur: "sureli", gun: r };
      satirlar.push({ ne: `Teşebbüs: müebbet yerine ${cezaMetni(c)}`, kural: "TCK m.35/2" });
    }
  }

  if (g.istirak) {
    if (c.tur === "sureli") {
      const once = c.gun;
      const yarim = Math.floor(c.gun / 2);
      const sinir = 8 * YIL;
      c = { tur: "sureli", gun: Math.min(yarim, sinir) };
      satirlar.push({ ne: `Yardım eden: ${cezaMetni({ tur: "sureli", gun: once })} yarıya indirilir${yarim > sinir ? "; sekiz yılı geçemez" : ""} → ${cezaMetni(c)}`, kural: "TCK m.39/1" });
    } else {
      const r = c.tur === "agir" ? aralik(g.istirakSure, 15, 20, "Yardım edene verilecek ceza") : aralik(g.istirakSure, 10, 15, "Yardım edene verilecek ceza");
      if (typeof r !== "number") return red(r);
      c = { tur: "sureli", gun: r };
      satirlar.push({ ne: `Yardım eden: müebbet yerine ${cezaMetni(c)}`, kural: "TCK m.39/1" });
    }
  }

  if (g.zincirleme) {
    if (c.tur !== "sureli") return oranHata("Zincirleme suç");
    const k = g.zincirleme;
    if (k.pay * 4 < k.payda || k.pay * 4 > 3 * k.payda) return red("Zincirleme suçta artırım dörtte birinden dörtte üçüne kadardır (TCK m.43/1).");
    const once = c.gun;
    c = { tur: "sureli", gun: artir(c.gun, k) };
    satirlar.push({ ne: `Zincirleme suç: ${cezaMetni({ tur: "sureli", gun: once })} × ${kesirMetni(k)} artırılır → ${cezaMetni(c)}`, kural: "TCK m.43/1" });
    uyarilar.push("Zincirleme suç hükümleri kasten öldürme, kasten yaralama, işkence ve yağma suçlarında uygulanmaz (TCK m.43/3).");
  }

  if (g.yas && g.yas !== "yok") {
    const on2 = g.yas === "12";
    if (c.tur === "sureli") {
      const once = c.gun;
      const yeni = on2 ? Math.floor(c.gun / 2) : indir(c.gun, { pay: 1, payda: 3 });
      const sinir = (on2 ? 9 : 15) * YIL;
      c = { tur: "sureli", gun: Math.min(yeni, sinir) };
      satirlar.push({ ne: `${on2 ? "On iki yaşını doldurmuş, on beşini doldurmamış" : "On beş yaşını doldurmuş, on sekizini doldurmamış"}: ${cezaMetni({ tur: "sureli", gun: once })} ${on2 ? "yarıya" : "üçte bir"} indirilir${yeni > sinir ? `; ${sinir / YIL} yılı geçemez` : ""} → ${cezaMetni(c)}`, kural: on2 ? "TCK m.31/2" : "TCK m.31/3" });
    } else {
      const agir = c.tur === "agir";
      const [a, u] = on2 ? (agir ? [13, 18] : [10, 12]) : agir ? [19, 27] : [15, 18];
      const r = aralik(g.yasSure, a, u, "Yaşa göre verilecek ceza");
      if (typeof r !== "number") return red(r);
      c = { tur: "sureli", gun: r };
      satirlar.push({ ne: `Yaş küçüklüğü: müebbet yerine ${cezaMetni(c)}`, kural: on2 ? "TCK m.31/2" : "TCK m.31/3" });
    }
    uyarilar.push("TCK m.31/4 (7593 sayılı Kanunla eklenen fıkra) bazı suçlarda üçüncü fıkra hükümlerinin uygulanmamasına izin verir; yürürlük tarihi ve kapsamı ayrıca doğrulanmalıdır.");
  }

  if (g.takdiri) {
    const k = g.takdiri;
    if (c.tur === "agir") {
      c = { tur: "muebbet", gun: 0 };
      satirlar.push({ ne: "Takdiri indirim: ağırlaştırılmış müebbet yerine müebbet hapis", kural: "TCK m.62/1" });
    } else if (c.tur === "muebbet") {
      c = { tur: "sureli", gun: 25 * YIL };
      satirlar.push({ ne: "Takdiri indirim: müebbet yerine yirmi beş yıl hapis", kural: "TCK m.62/1" });
    } else {
      if (k.pay * 6 > k.payda) return red("Takdiri indirim, cezanın altıda birine kadardır (TCK m.62/1).");
      const once = c.gun;
      c = { tur: "sureli", gun: indir(c.gun, k) };
      satirlar.push({ ne: `Takdiri indirim: ${cezaMetni({ tur: "sureli", gun: once })} × ${kesirMetni(k)} indirilir → ${cezaMetni(c)}`, kural: "TCK m.62/1" });
    }
  }

  if (c.tur === "sureli") {
    if (c.gun <= 0) return red("Sonuçta ceza sıfıra indi; girdileri kontrol edin.");
    if (c.gun <= YIL) uyarilar.push("Bir yıl veya daha az hapis cezası kısa süreli hapis sayılır; seçenek yaptırımlar için TCK m.50 incelenmelidir.");
    if (c.gun <= 2 * YIL) uyarilar.push("İki yıl veya daha az hapis cezasında erteleme ve hükmün açıklanmasının geri bırakılması koşulları ayrıca değerlendirilir.");
  }
  if (satirlar.length >= 3) uyarilar.push("Adımların sırası (özellikle m.31, 43 ve 62) mahkemenin ve Yargıtay içtihadının sıralamasına göre değişebilir; hükümdeki sıra esas alınmalıdır.");
  uyarilar.push("Süre hesabında yıl 12 ay (360 gün), ay 30 gün alınır; gün kesirleri her adımda atılır. Bu mahkeme uygulamasıdır, kanun metninde yazmaz; infaz hesabında ise yıl 365 gün alınır.");

  const son = cezaMetni(c);
  return cikti({
    sonuc: { baslik: "Cezanın belirlenmesi", buyuk: son, ...(c.tur === "sureli" ? { alt: `Toplam ${c.gun} gün` } : {}) },
    satirlar,
    dayanak: ["TCK m.61 (cezanın belirlenmesi sırası); m.31, 35, 39, 43, 62"],
    uyarilar,
    deger: { gun: c.gun, tur: c.tur === "sureli" ? 0 : c.tur === "muebbet" ? 1 : 2 },
  });
}

const SURE_NOTU = "Örnek 3 yıl 6 ay 15 gün";
const SURE = (ad: string, etiket: string, istege = true, not?: string): Alan => ({ ad, etiket, tur: "sure", ...(istege ? { istege } : {}), not: not ?? SURE_NOTU });
const KESIR = (ad: string, etiket: string, not: string): Alan => ({ ad, etiket, tur: "kesir", istege: true, not });

export const belirlemeTanim: HesapTanim = {
  id: "cezabelirleme",
  grup: "Ceza",
  ad: "Cezanın belirlenmesi",
  ne: "Temel cezadan başlayarak artırım, indirim, teşebbüs, iştirak, zincirleme suç, yaş ve takdiri indirim.",
  alanlar: [
    {
      ad: "tur",
      etiket: "Kanundaki ceza",
      tur: "secim",
      varsayilan: "sureli",
      secenekler: [
        { deger: "sureli", etiket: "Süreli hapis" },
        { deger: "muebbet", etiket: "Müebbet hapis" },
        { deger: "agir", etiket: "Ağırlaştırılmış müebbet hapis" },
      ],
    },
    SURE("alt", "Kanundaki alt sınır"),
    SURE("ust", "Kanundaki üst sınır"),
    SURE("temel", "Takdir edilen temel ceza", true, "Süreli hapiste yazılır. Örnek 3 yıl 6 ay 15 gün"),
    KESIR("artirim", "Artırım oranı", "Örnek 1/2"),
    KESIR("indirim", "İndirim oranı", "Örnek 1/4"),
    { ad: "tesebbus", etiket: "Teşebbüs var", tur: "evet" },
    KESIR("tesebbusOran", "Teşebbüste indirim", "1/4 ile 3/4 arası"),
    SURE("tesebbusSure", "Teşebbüste müebbet yerine verilecek ceza", true),
    { ad: "istirak", etiket: "Yardım eden", tur: "evet" },
    SURE("istirakSure", "Yardım edene müebbet yerine verilecek ceza", true),
    KESIR("zincirleme", "Zincirleme suçta artırım", "1/4 ile 3/4 arası"),
    {
      ad: "yas",
      etiket: "Yaş küçüklüğü",
      tur: "secim",
      varsayilan: "yok",
      secenekler: [
        { deger: "yok", etiket: "Yok" },
        { deger: "12", etiket: "12 – 15 yaş" },
        { deger: "15", etiket: "15 – 18 yaş" },
      ],
    },
    SURE("yasSure", "Yaşa göre müebbet yerine verilecek ceza", true),
    KESIR("takdiri", "Takdiri indirim", "En çok 1/6"),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const tur = d.sec("tur") as CezaTuru;
    return cezaBelirle({
      tur,
      alt: d.sureO("alt"),
      ust: d.sureO("ust"),
      temel: d.sureO("temel"),
      artirim: d.kesirO("artirim"),
      indirim: d.kesirO("indirim"),
      tesebbus: d.evet("tesebbus"),
      tesebbusOran: d.kesirO("tesebbusOran"),
      tesebbusSure: d.sureO("tesebbusSure"),
      istirak: d.evet("istirak"),
      istirakSure: d.sureO("istirakSure"),
      zincirleme: d.kesirO("zincirleme"),
      yas: d.sec("yas") as "yok" | "12" | "15",
      yasSure: d.sureO("yasSure"),
      takdiri: d.kesirO("takdiri"),
    });
  },
};
