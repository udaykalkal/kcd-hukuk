import type { Kurus } from "../../../cekirdek/para";
import { cikti, oku, red, tabloYok, tlMetni, trTarih, yuzdeAl, yuzdeMetni, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";
import { ORAN, PARA, SECIM, TABLO_PARA, TARIH } from "../ortakDiger";

const KUSUR_UYARISI = "Kusur oranları trafik kazası tespit tutanağı, kusur bilirkişi raporu ya da mahkeme kararına göre girilir.";

// ---------------------------------------------------------------- araç değer kaybı

export interface DegerKaybiGirdi {
  /** Aracın kaza günündeki hasarsız piyasa değeri. */
  hasarsiz: Kurus;
  /** Onarılmış hâliyle piyasa değeri. */
  onarilmis: Kurus;
  /** Karşı tarafın kusuru, yüzde binde. */
  karsiKusur: number;
  /** Onarım bedeli (bilgi için; değer kaybı bunun üzerinden hesaplanmaz). */
  onarim?: Kurus | undefined;
}

/** Piyasa farkı yöntemi: the difference between the market values of the vehicle without damage and after repair, times the other party's fault. */
export function aracDegerKaybi(g: DegerKaybiGirdi): Hesap {
  if (g.hasarsiz <= 0 || g.onarilmis <= 0) return red("Hasarsız ve onarılmış araç değerleri sıfırdan büyük olmalıdır.");
  if (g.onarilmis > g.hasarsiz) return red("Onarılmış değer hasarsız değerden büyük olamaz.");
  if (g.karsiKusur > 100_000) return red("Kusur oranı yüzde yüzü geçemez.");
  const fark = (g.hasarsiz - g.onarilmis) as Kurus;
  const alacak = yuzdeAl(fark, g.karsiKusur) ?? (0 as Kurus);
  const satirlar: Satir[] = [
    { ne: `Hasarsız piyasa değeri ${tlMetni(g.hasarsiz)} − onarılmış piyasa değeri ${tlMetni(g.onarilmis)} = değer kaybı ${tlMetni(fark)}`, kural: "Yargıtay piyasa farkı yöntemi" },
    { ne: `Karşı tarafın kusuru ${yuzdeMetni(g.karsiKusur)}: ${tlMetni(fark)} × ${yuzdeMetni(g.karsiKusur)} = ${tlMetni(alacak)}`, kural: "TBK m.52 (kusur indirimi)" },
  ];
  if (g.onarim) satirlar.push({ ne: `Onarım bedeli ${tlMetni(g.onarim)} ayrı kalemdir; değer kaybına eklenmedi` });
  return cikti({
    sonuc: { baslik: "Araç değer kaybı", buyuk: tlMetni(alacak), alt: `Değer kaybı ${tlMetni(fark)} · kusur ${yuzdeMetni(g.karsiKusur)}`, kalemler: [{ ad: "Hasarsız değer", deger: tlMetni(g.hasarsiz) }, { ad: "Onarılmış değer", deger: tlMetni(g.onarilmis) }, { ad: "Değer kaybı", deger: tlMetni(fark) }] },
    satirlar,
    dayanak: ["6098 sayılı TBK m.49–52 (haksız fiil ve tazminat); 2918 sayılı KTK m.85, m.91", "Yargıtay'ın piyasa farkı (rayiç değer farkı) yöntemi"],
    uyarilar: [
      "Hasarsız ve onarılmış değerler bilirkişi ya da emsal ilanlarla kaza tarihine göre belirlenir.",
      "Sigorta Genel Şartları'ndaki formül yalnız karşılaştırma içindir; mahkeme çoğu kez piyasa farkını esas alır.",
      KUSUR_UYARISI,
    ],
    deger: { fark, alacak },
  });
}

export const degerKaybiTanim: HesapTanim = {
  id: "degerkaybi",
  grup: "Tazminat",
  ad: "Araç değer kaybı",
  ne: "Hasarsız ve onarılmış piyasa değeri farkı ile kusura göre alacak.",
  alanlar: [
    PARA("hasarsiz", "Hasarsız araç değeri (kaza günü)"),
    PARA("onarilmis", "Onarılmış araç değeri"),
    ORAN("kusur", "Karşı tarafın kusur oranı (%)"),
    PARA("onarim", "Onarım bedeli", { istege: true, not: "Yalnız bilgi; hesaba katılmaz" }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return aracDegerKaybi({ hasarsiz: d.para("hasarsiz"), onarilmis: d.para("onarilmis"), karsiKusur: d.sayi("kusur"), onarim: d.paraO("onarim") });
  },
};

// ---------------------------------------------------------------- araç mahrumiyeti

export interface MahrumiyetGirdi {
  kalem: "ozel" | "ticari";
  /** Günlük emsal kira (özel kullanım) ya da günlük net kazanç (ticari). */
  gunluk: Kurus;
  /** Aracın kullanılmaması sebebiyle yapılmayan günlük giderler (yakıt, bakım). */
  tasarruf: Kurus;
  /** Makul onarım ya da temin süresi, gün. */
  gun: number;
  /** Zarar görenin kendi kaynaklı gecikmesi, gün. */
  gecikme: number;
  karsiKusur: number;
}

/** Araç mahrumiyeti: the reasonable period × the daily net amount × the other party's fault. */
export function aracMahrumiyeti(g: MahrumiyetGirdi): Hesap {
  if (g.gunluk <= 0) return red("Günlük bedel sıfırdan büyük olmalıdır.");
  if (g.gun <= 0) return red("Süre en az bir gün olmalıdır.");
  if (g.gecikme >= g.gun) return red("Davacı kaynaklı gecikme toplam süreden küçük olmalıdır.");
  if (g.tasarruf < 0) return red("Yapılmayan giderler eksi olamaz.");
  if (g.karsiKusur > 100_000) return red("Kusur oranı yüzde yüzü geçemez.");
  const gunluk = Math.max(0, g.gunluk - g.tasarruf) as Kurus;
  const gun = g.gun - g.gecikme;
  const toplam = (gunluk * gun) as Kurus;
  const alacak = yuzdeAl(toplam, g.karsiKusur) ?? (0 as Kurus);
  const satirlar: Satir[] = [
    { ne: `Günlük ${g.kalem === "ozel" ? "emsal kira" : "net kazanç"} ${tlMetni(g.gunluk)}${g.tasarruf ? ` − yapılmayan günlük giderler ${tlMetni(g.tasarruf)}` : ""} = günlük net ${tlMetni(gunluk)}`, kural: "TBK m.51, m.114 (zararın hesabı)" },
    { ne: `Süre ${g.gun} gün${g.gecikme ? ` − davacı kaynaklı gecikme ${g.gecikme} gün` : ""} = ${gun} gün`, kural: "makul süre" },
    { ne: `${tlMetni(gunluk)} × ${gun} gün = ${tlMetni(toplam)}` },
    { ne: `Karşı tarafın kusuru ${yuzdeMetni(g.karsiKusur)} → ${tlMetni(alacak)}`, kural: "TBK m.52" },
  ];
  return cikti({
    sonuc: { baslik: "Araç mahrumiyet bedeli", buyuk: tlMetni(alacak), alt: `${gun} gün × ${tlMetni(gunluk)}`, kalemler: [{ ad: "Günlük net", deger: tlMetni(gunluk) }, { ad: "Süre", deger: `${gun} gün` }, { ad: "Toplam", deger: tlMetni(toplam) }] },
    satirlar,
    dayanak: ["6098 sayılı TBK m.49–52", "2918 sayılı KTK m.85; Yargıtay uygulamasındaki araç mahrumiyeti ilkeleri"],
    uyarilar: ["Makul süre onarım için gereken süredir; bilirkişi, servis giriş-çıkış kayıtları ve parça temini belirleyicidir.", "Ticari araçta kazanç kaybı belgelenmelidir; ikame araç temin edilmişse bedel bununla sınırlıdır.", KUSUR_UYARISI],
    deger: { gunluk, gun, toplam, alacak },
  });
}

export const mahrumiyetTanim: HesapTanim = {
  id: "mahrumiyet",
  grup: "Tazminat",
  ad: "Araç mahrumiyeti",
  ne: "Onarım süresince araçtan yoksun kalma bedeli.",
  alanlar: [
    SECIM("kalem", "Araç kullanımı", [
      ["ozel", "Özel kullanım (emsal kira)"],
      ["ticari", "Ticari kullanım (kazanç kaybı)"],
    ]),
    PARA("gunluk", "Günlük emsal kira ya da net kazanç"),
    PARA("tasarruf", "Yapılmayan günlük giderler", { istege: true, not: "Yakıt, bakım gibi" }),
    { ad: "gun", etiket: "Makul onarım süresi (gün)", tur: "tam" },
    { ad: "gecikme", etiket: "Davacı kaynaklı gecikme (gün)", tur: "tam", istege: true },
    ORAN("kusur", "Karşı tarafın kusur oranı (%)"),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return aracMahrumiyeti({ kalem: d.sec("kalem") as "ozel" | "ticari", gunluk: d.para("gunluk"), tasarruf: d.paraO("tasarruf") ?? (0 as Kurus), gun: d.tam("gun"), gecikme: d.tamO("gecikme") ?? 0, karsiKusur: d.sayi("kusur") });
  },
};

// ---------------------------------------------------------------- kusura göre paylaştırma

export interface KusurGirdi {
  zarar: Kurus;
  /** Zarar görenin kusuru ve diğer tarafların kusurları, yüzde binde. */
  zararGoren: number;
  taraflar: { ad: string; kusur: number }[];
  /** Ödenmiş ya da sigortaca karşılanmış tutar. */
  odenen: Kurus;
}

/** Müterafik kusur: the damage is shared by fault; every fault-bearing party is liable for the injured person's share together (TBK m.52, 61, 62). */
export function kusuraGorePaylastirma(g: KusurGirdi): Hesap {
  const toplam = g.zararGoren + g.taraflar.reduce((a, t) => a + t.kusur, 0);
  if (g.taraflar.length > 0 && toplam !== 100_000) return red(`Kusur oranlarının toplamı yüzde yüz olmalı (girilen ${yuzdeMetni(toplam)}).`);
  if (g.zarar <= 0) return red("Zarar tutarı sıfırdan büyük olmalıdır.");
  if (g.zararGoren > 100_000) return red("Kusur oranı yüzde yüzü geçemez.");
  if (g.odenen < 0) return red("Ödenmiş tutar eksi olamaz.");
  const indirim = yuzdeAl(g.zarar, g.zararGoren) ?? (0 as Kurus);
  const talep = (g.zarar - indirim) as Kurus;
  const kalan = Math.max(0, talep - g.odenen) as Kurus;
  const satirlar: Satir[] = [
    { ne: `Zarar ${tlMetni(g.zarar)}; zarar görenin kusuru ${yuzdeMetni(g.zararGoren)} → kusur indirimi ${tlMetni(indirim)}`, kural: "TBK m.52/1" },
    { ne: `Talep edilebilecek tutar ${tlMetni(g.zarar)} − ${tlMetni(indirim)} = ${tlMetni(talep)}` },
    ...(g.odenen ? [{ ne: `Ödenmiş tutar ${tlMetni(g.odenen)} düşülür → kalan ${tlMetni(kalan)}` }] : []),
    ...g.taraflar.map((t) => ({ ne: `${t.ad}: kusur ${yuzdeMetni(t.kusur)} → iç ilişkide payı ${tlMetni(yuzdeAl(g.zarar, t.kusur) ?? (0 as Kurus))}`, kural: "TBK m.61, 62" })),
  ];
  return cikti({
    sonuc: { baslik: "Kusura göre tazminat", buyuk: tlMetni(g.odenen ? kalan : talep), alt: `Kusur indirimi ${tlMetni(indirim)}`, kalemler: [{ ad: "Zarar", deger: tlMetni(g.zarar) }, { ad: "Kusur indirimi", deger: tlMetni(indirim) }, { ad: "Talep edilebilecek", deger: tlMetni(talep) }] },
    satirlar,
    dayanak: ["6098 sayılı TBK m.52 (zarar görenin kusuru), m.61–62 (birden çok sorumlu)"],
    uyarilar: ["Kusurlu tarafların zarar görene karşı müteselsil sorumluluğu iç ilişkideki payları değiştirmez (TBK m.61); rücu hesabı ayrıca yapılır.", KUSUR_UYARISI],
    deger: { indirim, talep, kalan },
  });
}

export const kusurTanim: HesapTanim = {
  id: "kusur",
  grup: "Tazminat",
  ad: "Kusura göre paylaştırma",
  ne: "Zarar görenin kusuru indirimi ve tarafların iç paylaşımı.",
  alanlar: [
    PARA("zarar", "Toplam zarar"),
    ORAN("zararGoren", "Zarar görenin kusur oranı (%)"),
    ORAN("k1", "1. tarafın kusur oranı (%)", { istege: true }),
    ORAN("k2", "2. tarafın kusur oranı (%)", { istege: true }),
    PARA("odenen", "Ödenmiş ya da sigortaca karşılanan tutar", { istege: true }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const taraflar: { ad: string; kusur: number }[] = [];
    if (d.var("k1")) taraflar.push({ ad: "1. taraf", kusur: d.sayi("k1") });
    if (d.var("k2")) taraflar.push({ ad: "2. taraf", kusur: d.sayi("k2") });
    return kusuraGorePaylastirma({ zarar: d.para("zarar"), zararGoren: d.sayi("zararGoren"), taraflar, odenen: d.paraO("odenen") ?? (0 as Kurus) });
  },
};

// ---------------------------------------------------------------- sigorta limiti

export interface SigortaLimitiGirdi {
  zarar: Kurus;
  karsiKusur: number;
  limit: Kurus;
  limitAdi: string;
  /** Aynı limitten önceden ödenen. */
  onceki: Kurus;
  /** Poliçenin başlangıç tarihi (ISO); the limit in force depends on it. */
  policeTarihi?: string | undefined;
  /** The limit figure comes from a single secondary source (kaza başına sakatlanma ve ölüm). */
  dusukGuven?: boolean;
}

/** The insurer pays the injured person's loss (after fault) up to the policy limit left; the rest falls on the driver and operator. */
export function sigortaLimiti(g: SigortaLimitiGirdi): Hesap {
  if (g.zarar <= 0) return red("Zarar tutarı sıfırdan büyük olmalıdır.");
  if (g.karsiKusur > 100_000) return red("Kusur oranı yüzde yüzü geçemez.");
  if (g.onceki < 0) return red("Önceden ödenen tutar eksi olamaz.");
  const talep = yuzdeAl(g.zarar, g.karsiKusur) ?? (0 as Kurus);
  const kalanLimit = Math.max(0, g.limit - g.onceki) as Kurus;
  const sigorta = Math.min(talep, kalanLimit) as Kurus;
  const asan = (talep - sigorta) as Kurus;
  const satirlar: Satir[] = [
    { ne: `Zarar ${tlMetni(g.zarar)} × karşı kusur ${yuzdeMetni(g.karsiKusur)} = ${tlMetni(talep)}`, kural: "TBK m.52" },
    { ne: `${g.limitAdi} ${tlMetni(g.limit)}${g.onceki ? ` − daha önce ödenen ${tlMetni(g.onceki)} = kalan limit ${tlMetni(kalanLimit)}` : ""}`, kural: "KTK m.91, Zorunlu Mali Sorumluluk Sigortası Genel Şartları" },
    ...(g.policeTarihi ? [{ ne: `Poliçe başlangıç tarihi ${trTarih(g.policeTarihi)}${g.policeTarihi < "2026-01-01" ? "; 01.01.2026'dan önce başlamış poliçe: aşağıdaki 2026 limiti uyarısına bakın" : ""}` }] : []),
    { ne: `Sigortacının sorumluluğu ${tlMetni(sigorta)}${asan > 0 ? `; limiti aşan ${tlMetni(asan)} sürücü, işleten ya da kasko sigortacısından istenir` : "; zarar limit içinde kalıyor"}`, kural: "KTK m.85, m.91" },
  ];
  return cikti({
    sonuc: { baslik: "Sigorta sorumluluğu", buyuk: tlMetni(sigorta), alt: asan > 0 ? `Limiti aşan ${tlMetni(asan)}` : "Zarar limit içinde", kalemler: [{ ad: "Kusura göre talep", deger: tlMetni(talep) }, { ad: "Kalan limit", deger: tlMetni(kalanLimit) }, { ad: "Limiti aşan", deger: tlMetni(asan) }] },
    satirlar,
    dayanak: ["2918 sayılı KTK m.85, m.91", "Trafik sigortası limitleri tablosu (poliçe başlangıç tarihindeki limit)"],
    uyarilar: [
      "Karar (olgulara göre; avukat sonradan değiştirebilir): SEDDK duyurusu 2026 limitlerinin yürürlükteki tüm poliçelere ek prim alınmadan uygulanacağını söylediği için hesap, tabloya girilen 2026 limitini poliçe tarihine bakmadan uygular. Bu aracın ikincil kaynağı yalnız 01.01.2026 sonrası düzenlenen poliçeleri sayıyor; poliçeniz daha eskiyse bu farkı dilekçede ve notlarda belirtin. Poliçe tarihi alanı bu not için durur.",
      ...(g.dusukGuven ? ["Kaza başına sakatlanma ve ölüm limiti yalnız tek bir ikincil kaynaktan alınmıştır (düşük güven); poliçe ve Genel Şartlarla doğrulamadan dava dilekçesine yazmayın."] : []),
      "Limit poliçenin başlangıç tarihindeki tutardır; tablodaki değerin o döneme ait olduğunu denetleyin.", "Sigortacı temerrüdü ve faiz başlangıcı (başvurudan sonraki sekizinci iş günü) ayrıca değerlendirilir.", KUSUR_UYARISI],
    deger: { talep, sigorta, asan, kalanLimit },
  });
}

const TS = "trafik-sigorta-limitleri";
const TSB = "Trafik sigortası limitleri";
const LIMITLER: readonly [string, string][] = [
  ["arac", "Araç başına maddi hasar limiti"],
  ["kaza", "Kaza başına maddi hasar limiti"],
  ["kisi", "Kişi başına sakatlanma ve ölüm limiti"],
  ["kazaKisi", "Kaza başına sakatlanma ve ölüm limiti"],
];

export const sigortaLimitiTanim: HesapTanim = {
  id: "sigortalimiti",
  grup: "Tazminat",
  ad: "Sigorta limiti",
  ne: "Zorunlu trafik sigortası limitine göre sigortacının ve limit aşımının payı.",
  alanlar: [
    SECIM("limit", "Limit türü", LIMITLER),
    PARA("zarar", "Zarar tutarı"),
    ORAN("kusur", "Karşı tarafın kusur oranı (%)"),
    PARA("onceki", "Aynı limitten önceden ödenen", { istege: true }),
    TARIH("kazaGunu", "Kaza günü", { istege: true, not: "Boşsa bugünün limitleri; kazanın günü yazılırsa o günün limiti okunur" }),
    TARIH("police", "Poliçe başlangıç tarihi", { istege: true, not: "SEDDK 2026 limitini tüm poliçelere uygular; tarih yalnız nota yazılır" }),
    ...LIMITLER.map(([ad, etiket]) => TABLO_PARA(`l-${ad}`, etiket, TS, TSB, etiket, ad === "kazaKisi" ? { istege: true, not: "DÜŞÜK güven: tek ikincil kaynak; poliçeyle doğrulayın" } : { istege: true })),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const sec = d.sec("limit");
    const ad = LIMITLER.find(([k]) => k === sec)?.[1] ?? "";
    if (!d.var(`l-${sec}`)) return tabloYok(TSB);
    return sigortaLimiti({ zarar: d.para("zarar"), karsiKusur: d.sayi("kusur"), limit: d.para(`l-${sec}`), limitAdi: ad, onceki: d.paraO("onceki") ?? (0 as Kurus), policeTarihi: d.tarihO("police"), dusukGuven: sec === "kazaKisi" });
  },
};

