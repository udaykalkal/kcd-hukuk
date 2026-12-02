import { tarihOku } from "../../../cekirdek/tarih";
import { ayEkle, cezaGun, cikti, gunEkle, gunFarki, oku, red, sureMetni, trTarih, type Alan, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";

export type CezaCinsi = "agir" | "muebbet" | "sureli" | "adlipara";
export type YasGrubu = "yok" | "12" | "15";

const YIL_GUN = 360;

/** TCK m.66/1: years by the upper limit of the penalty the law gives the offence. */
export function davaSuresiYil(cins: CezaCinsi, ustGun: number): number {
  if (cins === "agir") return 30;
  if (cins === "muebbet") return 25;
  if (cins === "adlipara") return 8;
  if (ustGun >= 20 * YIL_GUN) return 20;
  if (ustGun > 5 * YIL_GUN) return 15;
  return 8;
}

/** TCK m.68/1: years by the pronounced penalty. */
export function cezaSuresiYil(cins: CezaCinsi, gun: number): number {
  if (cins === "agir") return 40;
  if (cins === "muebbet") return 30;
  if (cins === "adlipara") return 10;
  if (gun >= 20 * YIL_GUN) return 24;
  if (gun > 5 * YIL_GUN) return 20;
  return 10;
}

/** Whole months after the age rule: half for 12 – 15, two thirds for 15 – 18 (TCK m.66/2, m.68/2). */
function aySayisi(yil: number, yas: YasGrubu): number {
  const ay = yil * 12;
  if (yas === "12") return ay / 2;
  if (yas === "15") return (ay * 2) / 3;
  return ay;
}

/** Whole months as "5 yıl 4 ay" (never a decimal like 5,333 yıl). */
const yilAy = (ay: number): string => sureMetni(Math.floor(ay / 12), ay % 12, 0);

const YAS_ADI: Record<YasGrubu, string> = { yok: "", "12": " (12 – 15 yaş: sürenin yarısı)", "15": " (15 – 18 yaş: sürenin üçte ikisi)" };

export interface DavaGirdi {
  baslangic: string;
  cins: CezaCinsi;
  /** Upper limit of the penalty in the offence's article, in days. */
  ustGun: number;
  yas: YasGrubu;
  kesilmeler: string[];
  /** Days the period stood still (TCK m.67/1). */
  durma: number;
  kontrol?: string | undefined;
}

export function davaZamanasimi(g: DavaGirdi): Hesap {
  const yil = davaSuresiYil(g.cins, g.ustGun);
  const ay = aySayisi(yil, g.yas);
  const kesilmeler = [...g.kesilmeler].sort();
  if (kesilmeler.some((k) => k < g.baslangic)) return red("Kesilme tarihi, zamanaşımının başladığı günden önce olamaz.");
  const sade = gunEkle(ayEkle(g.baslangic, ay), g.durma);
  const satirlar: Satir[] = [
    { ne: `Süre: ${yil} yıl${YAS_ADI[g.yas]}${g.yas !== "yok" ? ` = ${yilAy(ay)}` : ""}`, kural: g.yas === "yok" ? "TCK m.66/1" : "TCK m.66/1-2" },
    { ne: `Başlangıç ${trTarih(g.baslangic)} + ${yilAy(ay)} = ${trTarih(ayEkle(g.baslangic, ay))}`, kural: "TCK m.66/6" },
    ...(g.durma ? [{ ne: `Duran süre ${g.durma} gün eklenir → ${trTarih(sade)}`, kural: "TCK m.67/1" }] : []),
  ];
  // N-11: an interruption can only restart a period that is still running
  let acik = gunEkle(sade, -1);
  for (const k of kesilmeler) {
    if (k > acik) return red(`Kesilme sebeplerinin tarihleri: ${trTarih(k)} tarihi, zamanaşımının dolduğu günden (${trTarih(acik)}) sonraya düşüyor. Kesilme yalnız işlemekte olan süreyi yeniden başlatır; süre dolduktan sonra kesilme olmaz. Tarihi kontrol edin.`, "kesilmeler");
    const yeni = gunEkle(ayEkle(k, ay), g.durma);
    const sinir = gunEkle(ayEkle(g.baslangic, ay + ay / 2), g.durma);
    acik = gunEkle(yeni < sinir ? yeni : sinir, -1);
  }
  let gec = sade;
  if (kesilmeler.length) {
    const son = kesilmeler[kesilmeler.length - 1] as string;
    const yeniden = gunEkle(ayEkle(son, ay), g.durma);
    const ust = gunEkle(ayEkle(g.baslangic, ay + ay / 2), g.durma);
    gec = yeniden < ust ? yeniden : ust;
    satirlar.push(
      { ne: `Kesilme sebepleri: ${kesilmeler.map(trTarih).join(", ")}; süre son kesilmeden (${trTarih(son)}) yeniden işler`, kural: "TCK m.67/2-3" },
      { ne: `Yeniden işleyen süre ${trTarih(son)} + ${yilAy(ay)} = ${trTarih(yeniden)}`, kural: "TCK m.67/3" },
      { ne: `Kesilme, süreyi en çok yarısı kadar uzatır: ${trTarih(g.baslangic)} + ${yilAy(ay * 1.5)} = ${trTarih(ust)}`, kural: "TCK m.67/4" },
      { ne: `Dolum günü ikisinden önce olanıdır: ${trTarih(gec)}`, kural: "TCK m.67/4" },
    );
  }
  // owner's decision (26.11.2026): the offence day counts as day 1 (CGK 2021/38 E., 2023/256 K.), so the safe last day is one day earlier
  const dolum = gunEkle(gec, -1);
  satirlar.push({ ne: `Güvenli son gün ${trTarih(dolum)} (başlangıç günü ilk gün sayılır); klasik okumayla son gün ${trTarih(gec)}`, kural: "CGK 2021/38 E., 2023/256 K." });
  let kontrolSatiri = "";
  let doldu = 0;
  if (g.kontrol) {
    doldu = g.kontrol > dolum ? 1 : 0;
    const fark = gunFarki(g.kontrol, dolum);
    kontrolSatiri = doldu ? `${trTarih(g.kontrol)} itibarıyla zamanaşımı dolmuştur (${-fark} gün önce)` : `${trTarih(g.kontrol)} itibarıyla zamanaşımı dolmamıştır; ${fark + 1} gün kalmıştır`;
    satirlar.push({ ne: kontrolSatiri });
  }
  return cikti({
    sonuc: { baslik: "Dava zamanaşımı", buyuk: trTarih(dolum), alt: kontrolSatiri || "Dolum günü", kalemler: [{ ad: "Süre", deger: yilAy(ay) }, { ad: "Kesilme", deger: kesilmeler.length ? `${kesilmeler.length} kez` : "Yok" }, { ad: "Klasik okumayla son gün", deger: trTarih(gec) }] },
    satirlar,
    dayanak: ["TCK m.66 (dava zamanaşımı), m.67 (durma ve kesilme)", "Yargıtay CGK 04.05.2023, 2021/38 E., 2023/256 K."],
    uyarilar: [
      "Süre, dolum gününün bitmesiyle tamamlanmış sayılır; bu gün dahil süre işler.",
      `Karar (olgulara göre; avukat sonradan değiştirebilir): Yargıtay Ceza Genel Kurulu 04.05.2023, 2021/38 E., 2023/256 K. kararına göre suçun işlendiği gün süreye dahildir; bu yüzden güvenli son gün ${trTarih(dolum)} gösterildi. Klasik okumayla (başlangıç günü sayılmaz) son gün ${trTarih(gec)} olur; sınır günde erken tarihi esas alın.`,
      "Dava zamanaşımı süresi, dosyadaki delillere göre suçun nitelikli halleri de gözetilerek belirlenir (TCK m.66/3).",
      "Zamanaşımının başladığı gün suçun türüne göre değişir (tamamlanmış suçta işlendiği gün, zincirleme suçta son suçun günü, çocuğa karşı üstsoy suçunda çocuğun on sekiz yaşını bitirdiği gün).",
      "Kesilmeye yol açan sebepler: şüpheli veya sanığın ifadesi ya da sorgusu, tutuklama, iddianame, mahkûmiyet kararı.",
    ],
    deger: { dolum: gunFarki("1970-01-01", dolum), doldu },
  });
}

export interface CezaZamanGirdi {
  baslangic: string;
  cins: CezaCinsi;
  gun: number;
  yas: YasGrubu;
  kontrol?: string | undefined;
}

export function cezaZamanasimi(g: CezaZamanGirdi): Hesap {
  const yil = cezaSuresiYil(g.cins, g.gun);
  const ay = aySayisi(yil, g.yas);
  const gec = ayEkle(g.baslangic, ay);
  const dolum = gunEkle(gec, -1);
  const satirlar: Satir[] = [
    { ne: `Süre: ${yil} yıl${YAS_ADI[g.yas]}${g.yas !== "yok" ? ` = ${yilAy(ay)}` : ""}`, kural: "TCK m.68/1-2" },
    { ne: `Başlangıç ${trTarih(g.baslangic)} + ${yilAy(ay)} = ${trTarih(gec)}`, kural: "TCK m.68/5" },
    { ne: `Güvenli son gün ${trTarih(dolum)} (başlangıç günü ilk gün sayılır); klasik okumayla son gün ${trTarih(gec)}`, kural: "CGK 2021/38 E., 2023/256 K." },
  ];
  let kontrolSatiri = "";
  if (g.kontrol) {
    const doldu = g.kontrol > dolum;
    const fark = gunFarki(g.kontrol, dolum);
    kontrolSatiri = doldu ? `${trTarih(g.kontrol)} itibarıyla ceza zamanaşımı dolmuştur` : `${trTarih(g.kontrol)} itibarıyla ceza zamanaşımı dolmamıştır; ${fark + 1} gün kalmıştır`;
    satirlar.push({ ne: kontrolSatiri });
  }
  return cikti({
    sonuc: { baslik: "Ceza zamanaşımı", buyuk: trTarih(dolum), alt: kontrolSatiri || "Dolum günü", kalemler: [{ ad: "Süre", deger: yilAy(ay) }, { ad: "Klasik okumayla son gün", deger: trTarih(gec) }] },
    satirlar,
    dayanak: ["TCK m.68 (ceza zamanaşımı)"],
    uyarilar: [
      "Süre, hükmün kesinleştiği veya infazın herhangi bir surette kesintiye uğradığı günden işler ve kalan ceza esas alınarak hesaplanır (TCK m.68/5).",
      "Türleri başka başka cezaları içeren hükümlerde en ağır ceza için konulan süre uygulanır (TCK m.68/4).",
      "Yurt dışında işlenen bazı suçlarda zamanaşımı uygulanmaz (TCK m.68/3).",
      `Karar (olgulara göre; avukat sonradan değiştirebilir): başlangıç günü süreye dahil sayılır (Yargıtay Ceza Genel Kurulu 2021/38 E., 2023/256 K. dava zamanaşımı için böyle der, burada ceza zamanaşımına da uygulandı); güvenli son gün ${trTarih(dolum)}. Klasik okumayla son gün ${trTarih(gec)} olur; sınır günde erken tarihi esas alın.`,
    ],
    deger: { dolum: gunFarki("1970-01-01", dolum) },
  });
}

const CINS: Alan = {
  ad: "cins",
  etiket: "Ceza türü",
  tur: "secim",
  varsayilan: "sureli",
  secenekler: [
    { deger: "agir", etiket: "Ağırlaştırılmış müebbet hapis" },
    { deger: "muebbet", etiket: "Müebbet hapis" },
    { deger: "sureli", etiket: "Süreli hapis" },
    { deger: "adlipara", etiket: "Adli para cezası" },
  ],
};
const YAS: Alan = {
  ad: "yas",
  etiket: "Suç tarihindeki yaş grubu",
  tur: "secim",
  varsayilan: "yok",
  secenekler: [
    { deger: "yok", etiket: "On sekiz yaşını doldurmuş" },
    { deger: "12", etiket: "12 – 15 yaş" },
    { deger: "15", etiket: "15 – 18 yaş" },
  ],
};

export const davaZamanasimiTanim: HesapTanim = {
  id: "davazamanasimi",
  grup: "Ceza",
  ad: "Dava zamanaşımı",
  ne: "Suçun cezasına göre dava zamanaşımı süresi, durma ve kesilme.",
  alanlar: [
    { ad: "baslangic", etiket: "Zamanaşımının başladığı gün", tur: "tarih", not: "Tamamlanmış suçta işlendiği gün" },
    CINS,
    { ad: "ust", etiket: "Suçun kanundaki cezasının üst sınırı", tur: "sure", istege: true, not: "Süreli hapiste yazılır. Örnek 5 yıl" },
    YAS,
    { ad: "kesilmeler", etiket: "Kesilme sebeplerinin tarihleri", tur: "liste", istege: true, not: "Her satıra bir tarih, GG.AA.YYYY" },
    { ad: "durma", etiket: "Duran süre (gün)", tur: "tam", istege: true },
    { ad: "kontrol", etiket: "Kontrol edilecek gün", tur: "tarih", istege: true },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const cins = d.sec("cins") as CezaCinsi;
    if (cins === "sureli" && !d.var("ust")) return red("Suçun kanundaki cezasının üst sınırı girilmedi.");
    const kesilmeler: string[] = [];
    for (const satir of d.metin("kesilmeler").split(/\r?\n/)) {
      if (!satir.trim()) continue;
      const t = tarihOku(satir);
      if (!t.ok) return red(`Kesilme tarihi okunamadı: ${satir.trim()}`);
      kesilmeler.push(t.deger);
    }
    return davaZamanasimi({ baslangic: d.tarih("baslangic"), cins, ustGun: d.var("ust") ? cezaGun(d.sure("ust")) : 0, yas: d.sec("yas") as YasGrubu, kesilmeler, durma: d.tamO("durma") ?? 0, kontrol: d.tarihO("kontrol") });
  },
};

export const cezaZamanasimiTanim: HesapTanim = {
  id: "cezazamanasimi",
  grup: "Ceza",
  ad: "Ceza zamanaşımı",
  ne: "Kesinleşen cezanın infaz edilemeyeceği günü hesaplar.",
  alanlar: [
    { ad: "baslangic", etiket: "Kesinleşme ya da infazın kesildiği gün", tur: "tarih" },
    CINS,
    { ad: "ceza", etiket: "Kalan hapis cezası", tur: "sure", istege: true, not: "Süreli hapiste yazılır. Örnek 6 yıl 3 ay" },
    YAS,
    { ad: "kontrol", etiket: "Kontrol edilecek gün", tur: "tarih", istege: true },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const cins = d.sec("cins") as CezaCinsi;
    if (cins === "sureli" && !d.var("ceza")) return red("Kalan hapis cezası girilmedi.");
    return cezaZamanasimi({ baslangic: d.tarih("baslangic"), cins, gun: d.var("ceza") ? cezaGun(d.sure("ceza")) : 0, yas: d.sec("yas") as YasGrubu, kontrol: d.tarihO("kontrol") });
  },
};

