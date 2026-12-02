import { sonucYok } from "../gizli";
import { tarihOku } from "../../../cekirdek/tarih";
import type { Kurus } from "../../../cekirdek/para";
import { ayEkle, cezaBol, cikti, gunEkle, gunFarki, oku, red, sureMetni, tlMetni, trTarih, yilEkle, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";

export type InfazTuru = "sureli" | "muebbet" | "agir";
export type InfazGrubu = "genel" | "ucteiki" | "orgut" | "tekerrur" | "tekerrur2" | "dortteuc";

const GRUP_ADI: Record<InfazGrubu, string> = {
  genel: "Genel hüküm: cezanın yarısı",
  ucteiki: "Cezanın üçte ikisi (5275 m.107/2: kasten öldürme, cinsel suçlar ve benzerleri)",
  orgut: "Örgüt suçları (5275 m.107/4)",
  tekerrur: "Tekerrür (5275 m.108/1)",
  tekerrur2: "İkinci defa tekerrür (5275 m.108/3)",
  dortteuc: "Dörtte üç (5275 m.108/9: cinsel saldırı, uyuşturucu ticareti ve benzeri)",
};

/** Süreli hapis: the share to be served as a fraction. */
const ORAN: Record<InfazGrubu, [number, number]> = { genel: [1, 2], ucteiki: [2, 3], orgut: [2, 3], tekerrur: [2, 3], tekerrur2: [3, 4], dortteuc: [3, 4] };
/** Müebbet: the years to be served. */
const MUEBBET_YIL: Record<InfazGrubu, { agir: number; muebbet: number }> = {
  genel: { agir: 30, muebbet: 24 },
  ucteiki: { agir: 30, muebbet: 24 },
  orgut: { agir: 36, muebbet: 30 },
  tekerrur: { agir: 39, muebbet: 33 },
  tekerrur2: { agir: 39, muebbet: 33 },
  dortteuc: { agir: 39, muebbet: 33 },
};
/** Offences committed from this day on need a tenth of the time in the institution before denetimli serbestlik (5275 geçici 11). */
const ONDA_BIR_BASLANGIC = "2025-06-04";
/** TCK m.7/3: koşullu salıverilme and tekerrür rules follow the law of the offence date. "İkinci defa tekerrür" 3/4 (7550) applies to offences from this day. */
const TEKERRUR2_BASLANGIC = "2025-06-04";
/** 5275 m.108/9 "dörtte üç" (7242) applies to offences from this day. */
const DORTTEUC_BASLANGIC = "2020-04-15";
/** Offences up to this day (inclusive) may use geçici m.10/6 (denetimli serbestlik up to 3 years early). */
const GECICI10_SON = "2023-07-31";

/** The rate group that really applies to an offence of the given date (older offences keep the earlier, milder rate). Without a date the chosen group stays. */
export function gecerliGrup(grup: InfazGrubu, sucTarihi?: string): { grup: InfazGrubu; not?: string } {
  if (!sucTarihi) return { grup };
  if (grup === "tekerrur2" && sucTarihi < TEKERRUR2_BASLANGIC) return { grup: "tekerrur", not: "İkinci defa tekerrürde dörtte üç oranı 04.06.2025 ve sonrası suçlara uygulanır (TCK m.7/3); daha eski suçta tekerrür oranı olan üçte iki esas alındı." };
  if (grup === "dortteuc" && sucTarihi < DORTTEUC_BASLANGIC) return { grup: "genel", not: "Dörtte üç oranı (m.108/9) 15.04.2020 ve sonrası suçlara uygulanır (TCK m.7/3); daha eski suçta genel oran (yarı) esas alındı. Tekerrür de varsa “Tekerrür” rejimini seçin." };
  return { grup };
}

/** Müddetname method: year 365 days, month 30; the remainder of a day is dropped; whole years added by the calendar. */
export function infazGunu(s: { yil: number; ay: number; gun: number }): number {
  return s.yil * 365 + s.ay * 30 + s.gun;
}

export function takvimEkle(baslangic: string, gun: number): string {
  const yil = Math.floor(gun / 365);
  return gunEkle(yilEkle(baslangic, yil), gun - yil * 365);
}

export interface InfazGirdi {
  tur: InfazTuru;
  /** Süreli cezanın uzunluğu. */
  ceza?: { yil: number; ay: number; gun: number } | undefined;
  baslangic: string;
  mahsup: number;
  grup: InfazGrubu;
  sucTarihi?: string | undefined;
  /** Years before the conditional release date the open-institution rule allows: 1, 2 or 3. */
  dsYil: 1 | 2 | 3;
}

export function infazTarihleri(girdi: InfazGirdi): Hesap {
  const gg = gecerliGrup(girdi.grup, girdi.sucTarihi);
  const g: InfazGirdi = { ...girdi, grup: gg.grup };
  const hesapBas = gunEkle(g.baslangic, -g.mahsup);
  const satirlar: Satir[] = [];
  const uyarilar: string[] = [];
  if (gg.not) uyarilar.push(gg.not);
  else if (!g.sucTarihi && (g.grup === "tekerrur2" || g.grup === "dortteuc")) uyarilar.push("Suç tarihi girilmedi: ikinci defa tekerrürde dörtte üç oranı yalnız 04.06.2025 ve sonrası, m.108/9 dörtte üç oranı yalnız 15.04.2020 ve sonrası suçlara uygulanır (TCK m.7/3); daha eski suçta oran daha düşüktür.");
  let kosullu: string;
  let kosulluGun = 0;
  let hak: string | null = null;
  if (g.tur === "sureli") {
    if (!g.ceza) return red("Hapis cezası girilmedi.");
    const toplam = infazGunu(g.ceza);
    if (toplam <= 0) return red("Hapis cezası sıfırdan büyük olmalı.");
    const [p, q] = ORAN[g.grup];
    kosulluGun = Math.floor((toplam * p) / q);
    kosullu = takvimEkle(hesapBas, kosulluGun);
    hak = takvimEkle(hesapBas, toplam);
    satirlar.push(
      { ne: `Ceza ${sureMetni(g.ceza.yil, g.ceza.ay, g.ceza.gun)} = ${toplam} gün (yıl 365, ay 30 gün)`, kural: "müddetname usulü" },
      { ne: `${GRUP_ADI[g.grup]}: ${toplam} × ${p}/${q} = ${kosulluGun} gün (günün artanı atılır)`, kural: g.grup === "genel" ? "5275 m.107/2" : "5275 m.107-108" },
    );
  } else {
    const yil = MUEBBET_YIL[g.grup][g.tur];
    kosullu = yilEkle(hesapBas, yil);
    kosulluGun = gunFarki(hesapBas, kosullu);
    satirlar.push({ ne: `${g.tur === "agir" ? "Ağırlaştırılmış müebbet" : "Müebbet"} hapis: koşullu salıverilme için ${yil} yıl`, kural: "5275 m.107-108" });
    uyarilar.push("Müebbet hapiste hak ederek tahliye tarihi yoktur.");
  }
  satirlar.splice(0, 0, {
    ne: g.mahsup ? `Hesap başlangıcı: ${trTarih(g.baslangic)} − ${g.mahsup} gün mahsup = ${trTarih(hesapBas)}` : `Hesap başlangıcı: ${trTarih(g.baslangic)}`,
    kural: "TCK m.63",
  });
  satirlar.push({ ne: `Koşullu salıverilme tarihi: ${trTarih(kosullu)}`, kural: "5275 m.107" });

  let ds = ayEkle(kosullu, -12 * g.dsYil);
  satirlar.push({ ne: `Denetimli serbestlik, koşullu salıverilmeden ${g.dsYil} yıl önce: ${trTarih(ds)}`, kural: "5275 m.105/A" });
  const ondaBir = !g.sucTarihi || g.sucTarihi >= ONDA_BIR_BASLANGIC;
  if (ondaBir && g.sucTarihi) {
    const gerekli = Math.max(5, Math.floor(kosulluGun / 10));
    const enErken = gunEkle(hesapBas, gerekli);
    if (enErken > ds) {
      ds = enErken;
      satirlar.push({ ne: `Koşullu salıverilme için gereken sürenin onda biri (${gerekli} gün) kurumda geçmeli → en erken ${trTarih(ds)}`, kural: "5275 m.105/A-1" });
    }
    if (kosulluGun % 10 !== 0) uyarilar.push(`Yukarı yuvarlama farkı: onda bir ${kosulluGun / 10} gün çıkar, hesapta aşağı yuvarlanıp ${gerekli >= 5 && Math.floor(kosulluGun / 10) < 5 ? 5 : Math.floor(kosulluGun / 10)} gün alındı; yukarı yuvarlanırsa tarih 1 gün sonraya kayar. Müddetnameyle karşılaştırın.`);
  } else if (!g.sucTarihi) {
    uyarilar.push("Suç tarihi girilmedi; 4 Haziran 2025 ve sonrası suçlarda koşullu salıverilme süresinin onda birinin kurumda geçmesi şartı aranır.");
  }
  if (ds < hesapBas) ds = hesapBas;
  let ds3: string | null = null;
  if (g.sucTarihi && g.sucTarihi <= GECICI10_SON && g.dsYil === 1) {
    ds3 = ayEkle(kosullu, -36);
    if (ds3 < hesapBas) ds3 = hesapBas;
    satirlar.push({ ne: `Suç 31.07.2023 veya öncesi: geçici m.10/6'ya göre denetimli serbestlik koşullu salıverilmeden 3 yıl önce: ${trTarih(ds3)}`, kural: "5275 geçici m.10/6" });
  }
  if (hak) satirlar.push({ ne: `Hak ederek tahliye tarihi: ${trTarih(hak)}`, kural: "müddetname" });

  if (ds3) uyarilar.push(`Karar (olgulara göre; avukat sonradan değiştirebilir): iki tarih de gösterilir. Geçici madde 10/6: suç 31.07.2023 veya öncesiyse, listelenen ağır suçlar dışında, açık cezaevinde en az 3 ay geçirilmişse ve talep edilirse denetimli serbestlik 3 yıl önce başlayabilir. İki tarih de gösterildi: 1 yıl kala ${trTarih(ds)}, geçici m.10/6'ya göre ${trTarih(ds3)}. Hangisinin uygulanacağı hükümlünün durumuna göre belirlenir.`);
  else if (g.sucTarihi && g.sucTarihi <= GECICI10_SON) uyarilar.push("Geçici madde 10/6: suç 31.07.2023 veya öncesiyse denetimli serbestlik 3 yıl önce başlayabilir; bu hesapta seçtiğiniz eşik esas alındı.");
  if (g.sucTarihi && g.sucTarihi < "2020-03-30") uyarilar.push("Geçici madde 6 (7242 s. Kanun): suç 30.03.2020'den önceyse denetimli serbestlik ve çocukluk dönemi gün sayımı için ayrı hükümler vardır; uzman denetimi gerekir.");
  uyarilar.push(
    "Koşullu salıverilme iyi hâl şartına ve infaz hâkimi kararına, denetimli serbestlik ayrıca açık kurum, talep ve değerlendirme raporuna bağlıdır.",
    "Hesap tahminidir; kesin tarihler Cumhuriyet başsavcılığının düzenleyeceği müddetnameye göre belirlenir.",
    "Birden fazla hüküm toplamında üst sınırlar (m.107/3), çocuk ve kadın hükümlülere özgü gün hesapları, covid ve geçici madde hükümleri bu hesaba katılmadı.",
  );
  return cikti({
    sonuc: {
      baslik: "İnfaz tarihleri",
      buyuk: trTarih(kosullu),
      alt: "Koşullu salıverilme tarihi",
      kalemler: [
        { ad: "Hesap başlangıcı", deger: trTarih(hesapBas) },
        { ad: "Denetimli serbestlik (en erken)", deger: trTarih(ds) },
        ...(ds3 ? [{ ad: "Denetimli serbestlik (geçici m.10/6, 3 yıl kala)", deger: trTarih(ds3) }] : []),
        { ad: "Koşullu salıverilme", deger: trTarih(kosullu) },
        ...(hak ? [{ ad: "Hak ederek tahliye", deger: trTarih(hak) }] : []),
      ],
    },
    satirlar,
    dayanak: ["5275 sayılı Kanun m.105/A, 107, 108", "TCK m.63 (mahsup)"],
    uyarilar,
    deger: { kosulluGun, ...(ds3 ? { ds3: gunFarki("1970-01-01", ds3) } : {}), hesapBas: gunFarki("1970-01-01", hesapBas), kosullu: gunFarki("1970-01-01", kosullu), ds: gunFarki("1970-01-01", ds), hak: hak ? gunFarki("1970-01-01", hak) : 0 },
  });
}

export const infazTarihleriTanim: HesapTanim = {
  id: "infaztarihleri",
  grup: "Ceza",
  ad: "Koşullu salıverilme tarihleri",
  ne: "Koşullu salıverilme, denetimli serbestlik ve hak ederek tahliye tarihleri.",
  alanlar: [
    {
      ad: "tur",
      etiket: "Ceza türü",
      tur: "secim",
      varsayilan: "sureli",
      secenekler: [
        { deger: "sureli", etiket: "Süreli hapis" },
        { deger: "muebbet", etiket: "Müebbet hapis" },
        { deger: "agir", etiket: "Ağırlaştırılmış müebbet hapis" },
      ],
    },
    { ad: "ceza", etiket: "Hapis cezası", tur: "sure", istege: true, not: "Süreli hapiste yazılır. Örnek 5 yıl 4 ay" },
    { ad: "baslangic", etiket: "İnfazın başladığı gün", tur: "tarih", not: "Cezaevine giriş günü" },
    { ad: "mahsup", etiket: "Mahsup edilecek gün", tur: "tam", istege: true, not: "Gözaltı ve tutuklulukta geçen gün" },
    {
      ad: "grup",
      etiket: "Suçun infaz rejimi",
      tur: "secim",
      varsayilan: "genel",
      secenekler: (Object.keys(GRUP_ADI) as InfazGrubu[]).map((k) => ({ deger: k, etiket: GRUP_ADI[k] })),
    },
    { ad: "sucTarihi", etiket: "Suç tarihi", tur: "tarih", istege: true },
    {
      ad: "ds",
      etiket: "Denetimli serbestlik eşiği",
      tur: "secim",
      varsayilan: "1",
      secenekler: [
        { deger: "1", etiket: "Koşullu salıverilmeye 1 yıl kala" },
        { deger: "2", etiket: "0 – 6 yaş çocuklu kadın: 2 yıl kala" },
        { deger: "3", etiket: "Ağır hasta, engelli ya da kocamış: 3 yıl kala" },
      ],
    },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const tur = d.sec("tur") as InfazTuru;
    if (tur === "sureli" && !d.var("ceza")) return red("Hapis cezası girilmedi.");
    // F23: before 7550 art. 108/3 stood differently; which regime applies to an older offence is not settled here
    if (d.sec("grup") === "tekerrur2" && !((d.tarihO("sucTarihi") ?? "") >= TEKERRUR2_BASLANGIC)) return sonucYok("İkinci defa tekerrür oranı (dörtte üç) 04.06.2025 ve sonrasında işlenen suçlara uygulanır (TCK m.7/3). Suç tarihi bu günden önce ya da yazılmamış olduğundan hangi oranın uygulanacağı bu hesapta belirlenemiyor. Suç tarihini yazın; 04.06.2025 öncesi suçlar için oranı kendiniz değerlendirin.");
    return infazTarihleri({ tur, ceza: d.sureO("ceza"), baslangic: d.tarih("baslangic"), mahsup: d.tamO("mahsup") ?? 0, grup: d.sec("grup") as InfazGrubu, sucTarihi: d.tarihO("sucTarihi"), dsYil: Number(d.sec("ds")) as 1 | 2 | 3 });
  },
};

// ---------------------------------------------------------------- mahsup

/** Days of the closed period `bas – bit`, both ends counted. */
export const donemGunu = (bas: string, bit: string): number => gunFarki(bas, bit) + 1;

/**
 * CMK m.109/6 (added by Law 7331, 08.07.2021): every two days under house arrest (konutu terk etmeme) count as one day of
 * tutukluluk. An odd day left over is not counted. `evHapsiGun` is the number of house-arrest days, asked apart from the
 * gözaltı and tutukluluk periods (which count one day for one day).
 */
export const evHapsiMahsubu = (evHapsiGun: number): number => Math.floor(evHapsiGun / 2);

export function mahsup(g: { donemler: { bas: string; bit: string }[]; hapisGun?: number | undefined; adliPara?: Kurus | undefined; evHapsiGun?: number | undefined }): Hesap {
  if (g.donemler.some((d) => d.bit < d.bas)) return red("Bitiş günü başlangıç gününden önce olamaz.");
  const sirali = [...g.donemler].sort((a, b) => a.bas.localeCompare(b.bas));
  for (let i = 1; i < sirali.length; i++) if ((sirali[i] as { bas: string }).bas <= (sirali[i - 1] as { bit: string }).bit) return red("Dönemler birbirine giriyor; aynı günü iki kez saymamak için ayrı yazın.");
  const donemToplam = sirali.reduce((t, d) => t + donemGunu(d.bas, d.bit), 0);
  const satirlar: Satir[] = sirali.map((d) => ({ ne: `${trTarih(d.bas)} – ${trTarih(d.bit)}: ${donemGunu(d.bas, d.bit)} gün`, kural: "TCK m.63" }));
  const ev = g.evHapsiGun ?? 0;
  const evSayilan = evHapsiMahsubu(ev);
  if (ev > 0) satirlar.push({ ne: `Ev hapsi ${ev} gün: iki gün bir gün sayılır, ${ev} ÷ 2 = ${evSayilan} gün${ev % 2 === 1 ? " (artan tek gün sayılmaz)" : ""}`, kural: "CMK m.109/6 (7331 sayılı Kanun, 08.07.2021)" });
  const toplam = donemToplam + evSayilan;
  satirlar.push({ ne: ev > 0 ? `Toplam ${donemToplam} + ${evSayilan} = ${toplam} gün` : `Toplam ${toplam} gün`, kural: "TCK m.63" });
  if (g.adliPara !== undefined) {
    const indirim = (toplam * 50000) as Kurus;
    const kalan = Math.max(0, g.adliPara - indirim) as Kurus;
    satirlar.push({ ne: `Bir gün 500 TL sayılır: ${toplam} × 500 = ${tlMetni(indirim)}; adli para cezası ${tlMetni(g.adliPara)} − ${tlMetni(indirim)} = ${tlMetni(kalan)}`, kural: "TCK m.63" });
    return cikti({
      sonuc: { baslik: "Mahsup", buyuk: tlMetni(kalan), alt: `${toplam} gün mahsup`, kalemler: [{ ad: "Mahsup edilen gün", deger: `${toplam} gün` }, { ad: "Mahsup tutarı", deger: tlMetni(indirim) }, { ad: "Kalan adli para cezası", deger: tlMetni(kalan) }] },
      satirlar,
      dayanak: ["TCK m.63"],
      uyarilar: ["Hükümden önce şahsi hürriyeti sınırlayan her hâl (gözaltı, yakalama, tutuklama, ev hapsi gibi) mahsup edilir."],
      deger: { gun: toplam, kalan },
    });
  }
  const hapis = g.hapisGun ?? 0;
  const kalan = Math.max(0, hapis - toplam);
  const s = cezaBol(kalan);
  const ilk = cezaBol(hapis);
  satirlar.push({ ne: `Hapis ${sureMetni(ilk.yil, ilk.ay, ilk.gun)} (${hapis} gün) − ${toplam} gün = ${sureMetni(s.yil, s.ay, s.gun)} (${kalan} gün)`, kural: "TCK m.63; yıl 12 ay, ay 30 gün" });
  return cikti({
    sonuc: { baslik: "Mahsup", buyuk: sureMetni(s.yil, s.ay, s.gun), alt: `${toplam} gün mahsup`, kalemler: [{ ad: "Mahsup edilen gün", deger: `${toplam} gün` }, { ad: "Kalan hapis", deger: sureMetni(s.yil, s.ay, s.gun) }] },
    satirlar,
    dayanak: ["TCK m.63"],
    uyarilar: ["Hükümden önce şahsi hürriyeti sınırlayan her hâl (gözaltı, yakalama, tutuklama, ev hapsi gibi) mahsup edilir.", ...(toplam > hapis ? ["Mahsup edilecek gün cezadan fazla; tahliye gerekir."] : [])],
    deger: { gun: toplam, kalan },
  });
}

export const mahsupTanim: HesapTanim = {
  id: "mahsup",
  grup: "Ceza",
  ad: "Mahsup",
  ne: "Gözaltı ve tutuklulukta geçen günlerin hapisten veya adli para cezasından indirilmesi.",
  alanlar: [
    { ad: "donemler", etiket: "Tutuklu ve gözaltında geçen dönemler", tur: "liste", istege: true, not: "Her satıra bir dönem: 12.03.2024 - 20.09.2024" },
    { ad: "hapis", etiket: "Hükmedilen hapis cezası", tur: "sure", istege: true, not: "Örnek 3 yıl 4 ay" },
    { ad: "adliPara", etiket: "Hükmedilen adli para cezası", tur: "para", istege: true, not: "Adli para cezası için bu alanı doldurun" },
    { ad: "evHapsi", etiket: "Ev hapsi (konutu terk etmeme) uygulandı mı", tur: "secim", varsayilan: "sec", secenekler: [{ deger: "sec", etiket: "Seçin" }, { deger: "yok", etiket: "Yok" }, { deger: "var", etiket: "Var" }] },
    { ad: "evHapsiGun", etiket: "Ev hapsi uygulanan gün sayısı", tur: "tam", istege: true, not: "Yukarıdaki dönemlere yazmayın; iki ev hapsi günü bir gün sayılır, artan tek gün sayılmaz (CMK m.109/6)", gorunur: (g) => g.evHapsi === "var" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const donemler: { bas: string; bit: string }[] = [];
    for (const satir of d.metin("donemler").split(/\r?\n/)) {
      if (!satir.trim()) continue;
      const p = satir.split(/\s[-–]\s|\s*–\s*/);
      const bas = tarihOku(p[0] ?? "");
      const bit = tarihOku(p[1] ?? "");
      if (p.length !== 2 || !bas.ok || !bit.ok) return red(`Dönem okunamadı: ${satir.trim()}`);
      donemler.push({ bas: bas.deger, bit: bit.deger });
    }
    if (!donemler.length && !(d.sec("evHapsi") === "var" && d.tamO("evHapsiGun"))) return red("En az bir dönem yazın.");
    // F01: a day under house arrest does not simply count as a day
    if (d.sec("evHapsi") === "sec") return red("Ev hapsi (konutu terk etmeme) dönemi olup olmadığını seçin.");
    const evVar = d.sec("evHapsi") === "var";
    if (evVar && !d.tamO("evHapsiGun")) return red("Ev hapsi (konutu terk etmeme) uygulanan gün sayısını yazın.", "evHapsiGun");
    const evHapsiGun = evVar ? (d.tamO("evHapsiGun") ?? 0) : 0;
    if (d.var("adliPara")) return mahsup({ donemler, adliPara: d.para("adliPara"), evHapsiGun });
    if (!d.var("hapis")) return red("Hapis cezası ya da adli para cezası girilmedi.");
    const s = d.sure("hapis");
    return mahsup({ donemler, hapisGun: s.yil * 360 + s.ay * 30 + s.gun, evHapsiGun });
  },
};

// ---------------------------------------------------------------- tekerrür

export interface TekerrurGirdi {
  oncekiKesinlesme: string;
  oncekiInfaz?: string | undefined;
  /** The earlier penalty in days (hapis) or null for an adli para cezası. */
  oncekiGun: number | null;
  yeniSuc: string;
  ayniTur: boolean;
  yeniSucYas: number;
  /** The earlier judgment was given by a foreign court. */
  yabanci: boolean;
}

/** TCK m.58: does tekerrür apply, and which infaz rate follows. */
export function tekerrur(g: TekerrurGirdi): Hesap {
  const satirlar: Satir[] = [];
  let var_ = true;
  satirlar.push({ ne: `Yeni suç ${trTarih(g.yeniSuc)}, önceki hüküm ${trTarih(g.oncekiKesinlesme)} tarihinde kesinleşmiş: ${g.yeniSuc > g.oncekiKesinlesme ? "hüküm kesinleştikten sonra işlenmiş" : "hüküm kesinleşmeden önce işlenmiş → tekerrür yok"}`, kural: "TCK m.58/1" });
  if (g.yeniSuc <= g.oncekiKesinlesme) var_ = false;
  if (g.yeniSucYas < 18) {
    var_ = false;
    satirlar.push({ ne: "Fiili işlediği sırada on sekiz yaşını doldurmamış kişilere tekerrür uygulanmaz", kural: "TCK m.58/5" });
  }
  if (!g.ayniTur) {
    var_ = false;
    satirlar.push({ ne: "Kasıtlı suç ile taksirli suç arasında tekerrür uygulanmaz", kural: "TCK m.58/4" });
  }
  if (g.yabanci) satirlar.push({ ne: "Yabancı mahkeme hükmü yalnız kasten öldürme, kasten yaralama, yağma, dolandırıcılık, uyuşturucu ticareti ve sahtecilik suçlarında esas alınır", kural: "TCK m.58/4" });
  let sureNe = "";
  let sinirGec = "";
  if (g.oncekiInfaz) {
    const yil = g.oncekiGun !== null && g.oncekiGun > 5 * 360 ? 5 : 3;
    const gec = yilEkle(g.oncekiInfaz, yil);
    // owner's decision (26.11.2026): the same boundary rule as zamanaşımı: the safe last day is one day earlier
    const son = gunEkle(gec, -1);
    sureNe = `Önceki ceza ${g.oncekiGun !== null && g.oncekiGun > 5 * 360 ? "beş yıldan fazla hapis" : "beş yıl veya daha az hapis ya da adli para cezası"}: infaz tarihi ${trTarih(g.oncekiInfaz)} + ${yil} yıl = ${trTarih(gec)}; güvenli son gün ${trTarih(son)} (başlangıç günü ilk gün sayılır)`;
    satirlar.push({ ne: `${sureNe}; yeni suç ${g.yeniSuc > son ? "bu günden sonra işlenmiş → tekerrür uygulanmaz" : "bu günden önce ya da bu gün işlenmiş → süre dolmamış"}`, kural: "TCK m.58/2" });
    if (g.yeniSuc > son) {
      var_ = false;
      if (g.yeniSuc <= gec) satirlar.push({ ne: `Sınır gün: yeni suç ${trTarih(g.yeniSuc)}; klasik okumayla (başlangıç günü sayılmaz) son gün ${trTarih(gec)} olduğundan tekerrür uygulanırdı`, kural: "TCK m.58/2" });
    }
    sinirGec = gec;
  } else {
    satirlar.push({ ne: "Önceki cezanın infaz tarihi yazılmadığından m.58/2 süreleri denetlenmedi; ceza infaz edilmemişse süre işlemez", kural: "TCK m.58/1-2" });
  }
  satirlar.push(
    var_
      ? { ne: "Tekerrür hükümleri uygulanır: hapis cezası mükerrirlere özgü rejimle çektirilir, koşullu salıverilme oranı üçte ikidir ve infazdan sonra denetimli serbestlik uygulanır", kural: "TCK m.58/6; 5275 m.108" }
      : { ne: "Tekerrür hükümleri uygulanmaz", kural: "TCK m.58" },
  );
  return cikti({
    sonuc: { baslik: "Tekerrür", buyuk: var_ ? "Tekerrür uygulanır" : "Tekerrür uygulanmaz", ...(var_ ? { alt: "Koşullu salıverilme oranı üçte iki" } : {}) },
    satirlar,
    dayanak: ["TCK m.58", "5275 sayılı Kanun m.108"],
    uyarilar: ["İkinci defa tekerrürde koşullu salıverilme oranı dörtte üçtür (5275 m.108/3), ancak yalnız 04.06.2025 ve sonrası suçlarda; daha eski suçta üçte iki uygulanır (TCK m.7/3). Hükümde belirtilmelidir.",
      `Karar (olgulara göre; avukat sonradan değiştirebilir): üç veya beş yıllık sürenin son günü zamanaşımıyla aynı kuralla (Yargıtay CGK 2021/38 E., 2023/256 K.: başlangıç günü ilk gün) bir gün erken sayıldı${sinirGec ? `; klasik okumayla son gün ${trTarih(sinirGec)}` : ""}.`, "Tekerrürün uygulanması hükümde açıkça yazılır (TCK m.58/7)."],
    deger: { tekerrur: var_ ? 1 : 0 },
  });
}

export const tekerrurTanim: HesapTanim = {
  id: "tekerrur",
  grup: "Ceza",
  ad: "Tekerrür",
  ne: "Önceki hüküm ve yeni suç tarihine göre tekerrür hükümlerinin uygulanıp uygulanmayacağı.",
  alanlar: [
    { ad: "kesinlesme", etiket: "Önceki hükmün kesinleştiği gün", tur: "tarih" },
    { ad: "infaz", etiket: "Önceki cezanın infaz edildiği gün", tur: "tarih", istege: true },
    { ad: "oncekiCeza", etiket: "Önceki hapis cezası", tur: "sure", istege: true, not: "Adli para cezasında boş bırakın. Örnek 6 yıl" },
    { ad: "yeniSuc", etiket: "Yeni suçun işlendiği gün", tur: "tarih" },
    { ad: "yas", etiket: "Yeni suçu işlediği yaş", tur: "tam" },
    { ad: "ayniTur", etiket: "İki suç da kasıtlı (ya da ikisi de taksirli)", tur: "evet", varsayilan: "evet" },
    { ad: "yabanci", etiket: "Önceki hüküm yabancı mahkemeden", tur: "evet" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    // F03: whether a foreign judgment founds tekerrür depends on facts the form does not ask
    if (d.evet("yabanci")) return sonucYok("Yabancı mahkeme hükmü tekerrüre ancak TCK m.58/4'te sayılan suçlarda ve bu hesabın sormadığı koşullar varsa esas olur. Bu hesap yabancı mahkeme hükümlerini değerlendirmez; önceki hükmün yerli mahkemeden olduğu durumlar için kullanın.");
    const s = d.sureO("oncekiCeza");
    return tekerrur({ oncekiKesinlesme: d.tarih("kesinlesme"), oncekiInfaz: d.tarihO("infaz"), oncekiGun: s ? s.yil * 360 + s.ay * 30 + s.gun : null, yeniSuc: d.tarih("yeniSuc"), ayniTur: d.evet("ayniTur"), yeniSucYas: d.tam("yas"), yabanci: d.evet("yabanci") });
  },
};
