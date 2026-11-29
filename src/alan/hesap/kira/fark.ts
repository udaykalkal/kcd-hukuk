import type { Kurus } from "../../../cekirdek/para";
import { ayEkle, cikti, gunEkle, oku, red, tabloYok, tlMetni, trTarih, yilEkle, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";
import { donemFaizi, oranSatirlari, PARA, SECIM, TARIH } from "../ortakDiger";

export interface KiraFarkiGirdi {
  /** The first day of the rent period the court fixed the rent for. */
  donemBasi: string;
  davaTarihi: string;
  /** A written notice of increase to the tenant, when there was one. */
  bildirim?: string;
  artisSarti: boolean;
  eskiKira: Kurus;
  yeniKira: Kurus;
  kesinlesme: string;
  /** A day in the last month the difference is counted for. */
  sonAy: string;
  /** The day of default: a demand's term after finality, the enforcement or the lawsuit. Empty: no interest. */
  temerrut: string;
  faizBitis: string;
  /** The contract fixes the rent's day: months after finality are then in default from that day. */
  vadeli: boolean;
  oranlar: readonly { a: string; b: number }[];
  tablo: string;
  yasalOranlar?: readonly { a: string; b: number }[];
}

const AY_AZAMI = 120;

/** TBK m.345: does the determined rent bind from this period? */
function donemBaglarMi(g: KiraFarkiGirdi): boolean {
  const sinir = gunEkle(g.donemBasi, -30);
  const sonu = gunEkle(yilEkle(g.donemBasi, 1), -1);
  if (g.davaTarihi <= sinir) return true;
  if (g.davaTarihi > sonu) return false;
  return g.artisSarti || (g.bildirim !== undefined && g.bildirim !== "" && g.bildirim <= sinir);
}

/** The difference between the determined rent and what was paid, month by month, and interest from default (publish 1.20). */
export function kiraFarki(g: KiraFarkiGirdi): Hesap {
  if (g.eskiKira < 0 || g.yeniKira <= g.eskiKira) return red("Belirlenen kira, ödenen kiradan büyük olmalıdır.");
  if (g.sonAy < g.donemBasi) return red("Son ay, dönem başlangıcından önce olamaz.");
  if (g.temerrut && g.temerrut < g.kesinlesme) return red("Kira farkı karar kesinleşmeden istenemez; temerrüt tarihi kesinleşmeden önce olamaz.");
  const aylar: string[] = [];
  for (let n = 0; n <= AY_AZAMI && ayEkle(g.donemBasi, n) <= g.sonAy; n++) aylar.push(ayEkle(g.donemBasi, n));
  if (aylar.length > AY_AZAMI) return red("En çok on yıllık fark hesaplanır.");
  const aylik = (g.yeniKira - g.eskiKira) as Kurus;
  const once = aylar.filter((a) => a <= g.kesinlesme);
  const sonra = aylar.filter((a) => a > g.kesinlesme);
  const birikmis = (aylik * once.length) as Kurus;
  const fark = (aylik * aylar.length) as Kurus;

  const satirlar: Satir[] = aylar.map((a) => ({ ne: `${trTarih(a)} ayı: ${tlMetni(g.yeniKira)} − ${tlMetni(g.eskiKira)} = fark ${tlMetni(aylik)}${a <= g.kesinlesme ? " (kesinleşmeyle istenebilir)" : ""}` }));
  satirlar.push({ ne: `Kesinleşme ${trTarih(g.kesinlesme)}: o güne kadar biriken ${once.length} ayın farkı ${tlMetni(birikmis)}; sonraki ${sonra.length} ay ${tlMetni((fark - birikmis) as Kurus)}`, kural: "İBK 12.11.1979, 1979/1-3" });

  // each piece of principal with the day its interest starts
  const parcalar: { ana: Kurus; bas: string; ne: string }[] = [];
  if (g.temerrut && birikmis > 0) parcalar.push({ ana: birikmis, bas: g.temerrut, ne: "Biriken fark" });
  for (const a of sonra) {
    const bas = g.vadeli ? a : g.temerrut && a <= g.temerrut ? g.temerrut : "";
    if (bas) parcalar.push({ ana: aylik, bas, ne: `${trTarih(a)} ayı` });
  }
  let faiz = 0;
  for (const p of parcalar) {
    if (p.bas >= g.faizBitis) continue;
    const f = donemFaizi(p.ana, p.bas, g.faizBitis, g.oranlar, g.tablo, g.yasalOranlar);
    if (!f.ok) return f.eksikTablo ? tabloYok(f.eksikTablo) : red(f.metin);
    faiz += f.faiz;
    satirlar.push({ ne: `${p.ne}: ${tlMetni(p.ana)} için ${trTarih(p.bas)} – ${trTarih(g.faizBitis)} arası ${f.gun} gün, faiz ${tlMetni(f.faiz)}` });
  }
  const toplam = (fark + faiz) as Kurus;

  const uyarilar = [
    "Her ayın kirası dönem başlangıcının gününde istenebilir sayıldı. Tutarları aynı esasla (brüt ya da net) girin; işyeri kirasında stopaj ve KDV ayrıca değerlendirilir. Yapılmış kısmi ödemeler ayrıca mahsup edilmelidir.",
    "Alacak davasından önce arabuluculuk dava şartıdır (6325 sayılı Kanun m.18/B).",
    "Kesinleşen farkın istenmesine rağmen ödenmemesi, koşulları varsa tahliye sebebi olabilir.",
  ];
  if (!donemBaglarMi(g)) uyarilar.unshift("TBK m.345 şartı görünmüyor: dava, dönem başından 30 gün önce açılmamış ve süresinde bildirim ya da artış şartı yok. Belirlenen kira izleyen dönemden bağlayabilir; karardaki başlangıcı kontrol edin.");
  if (!g.temerrut) uyarilar.unshift(g.vadeli ? "Temerrüt tarihi girilmedi: biriken fark için faiz hesaplanmadı." : "Temerrüt tarihi girilmedi: faiz hesaplanmadı.");
  if (g.faizBitis > yilEkle(g.kesinlesme, 5)) uyarilar.unshift("Kesinleşmeden itibaren beş yıl geçiyor: kira alacağında zamanaşımı (TBK m.147) ayrıca denetlenmelidir.");

  return cikti({
    sonuc: {
      baslik: "Kira farkı",
      buyuk: tlMetni(toplam),
      alt: `${aylar.length} ay · fark ${tlMetni(fark)} · faiz ${tlMetni(faiz as Kurus)}`,
      kalemler: [
        { ad: "Kesinleşmeye kadar biriken fark", deger: tlMetni(birikmis) },
        { ad: "Sonraki ayların farkı", deger: tlMetni((fark - birikmis) as Kurus) },
        { ad: "Faiz", deger: tlMetni(faiz as Kurus) },
        { ad: "Toplam", deger: tlMetni(toplam) },
      ],
    },
    satirlar,
    dayanak: [
      "6098 sayılı TBK m.345 (kararın etkisi), m.117 (temerrüt)",
      "Kira farkı karar kesinleşmeden istenemez: İBK 12.11.1979, 1979/1-3; YHGK 21.11.2012, E.2012/256 K.2012/829; Yargıtay 3. HD 13.06.2019, E.2017/7339",
      "Temerrüt: ihtar; yoksa takip ya da dava tarihi (Yargıtay 3. HD 26.02.2025, E.2024/1803)",
      `${g.tablo} tablosu (3095 sayılı Kanun)`,
    ],
    uyarilar,
    deger: { ay: aylar.length, fark, birikmis, faiz, toplam },
  });
}

export const kiraFarkiTanim: HesapTanim = {
  id: "kirafarki",
  grup: "Kira ve taşınmaz",
  ad: "Kira farkı (tespit kararı sonrası)",
  ne: "Belirlenen kira ile ödenen kira arasındaki aylık fark ve temerrütten itibaren faizi.",
  alanlar: [
    TARIH("donemBasi", "Kararın belirlediği kiranın başladığı gün"),
    TARIH("davaTarihi", "Tespit davasının tarihi"),
    TARIH("bildirim", "Artış için yazılı bildirim tarihi (varsa)", { istege: true }),
    SECIM("artisSarti", "Sözleşmede artış şartı", [["yok", "Yok"], ["var", "Var"]]),
    PARA("eskiKira", "Ödenen aylık kira"),
    PARA("yeniKira", "Belirlenen aylık kira"),
    TARIH("kesinlesme", "Kararın kesinleştiği gün"),
    TARIH("sonAy", "Farkın hesaplanacağı son ay (o aydan bir gün)"),
    TARIH("temerrut", "Temerrüt tarihi: ihtar süresinin sonu, takip ya da dava", { istege: true }),
    TARIH("faizBitis", "Faiz hesap günü"),
    SECIM("vadeli", "Sözleşmede kira günü belli mi (sonraki aylar kendi gününden faiz alır)", [["hayir", "Hayır"], ["evet", "Evet"]]),
    SECIM("faiz", "Faiz türü", [["yasal", "Yasal faiz"], ["avans", "Ticari avans faizi"]]),
    { ad: "yasal", etiket: "Yasal faiz oranları", tur: "liste", istege: true, tablo: { ad: "yasal-faiz", baslik: "Yasal faiz", deger: "*" }, not: "Her satır: GG.AA.YYYY oran" },
    { ad: "avans", etiket: "Ticari avans faizi oranları", tur: "liste", istege: true, tablo: { ad: "ticari-avans", baslik: "Ticari avans faizi", deger: "*" }, not: "Her satır: GG.AA.YYYY oran" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const avans = d.sec("faiz") === "avans";
    const tablo = avans ? "Ticari avans faizi" : "Yasal faiz";
    const temerrut = g.temerrut ? d.tarih("temerrut") : "";
    const vadeli = d.sec("vadeli") === "evet";
    const metin = d.metin(avans ? "avans" : "yasal");
    const gerekli = temerrut !== "" || vadeli;
    if (gerekli && !metin.trim()) return tabloYok(tablo);
    const oranlar = metin.trim() ? oranSatirlari(metin) : [];
    if (!oranlar) return red("Oran satırları okunamadı; her satır GG.AA.YYYY ve oran olmalı.");
    const yasalOranlar = avans ? oranSatirlari(d.metin("yasal")) : [];
    if (!yasalOranlar) return red("Yasal faiz oranı satırlarını kontrol edin.");
    return kiraFarki({
      yasalOranlar,
      donemBasi: d.tarih("donemBasi"),
      davaTarihi: d.tarih("davaTarihi"),
      ...(g.bildirim ? { bildirim: d.tarih("bildirim") } : {}),
      artisSarti: d.sec("artisSarti") === "var",
      eskiKira: d.para("eskiKira"),
      yeniKira: d.para("yeniKira"),
      kesinlesme: d.tarih("kesinlesme"),
      sonAy: d.tarih("sonAy"),
      temerrut,
      faizBitis: d.tarih("faizBitis"),
      vadeli,
      oranlar,
      tablo,
    });
  },
};
