import type { Kurus } from "../../../cekirdek/para";
import { ayEkle, cikti, gunEkle, oku, red, tabloYok, tlMetni, trTarih, yilEkle, yuzdeAl, yuzdeMetni, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";
import { donemFaizi, kes, kesMetni, oranSatirlari, PARA, SECIM, TABLO_PARA, TARIH, type Kes } from "../ortakDiger";

// ---------------------------------------------------------------- toplantı ve karar nisapları

type KararTuru = "hazir-cogunluk" | "sermaye-orani" | "oybirligi" | "ltd-onemli";

interface Konu {
  ad: string;
  /** Required attendance as a share of the capital; null when the law asks for none. */
  toplanti: Kes | null;
  ikinci: Kes | null;
  /** The second meeting needs no quorum at all. */
  ikinciYok?: boolean;
  karar: KararTuru;
  kararOran?: Kes;
  kararMetni: string;
  dayanak: string;
}

export const NISAP_KONULARI: Readonly<Record<string, Konu>> = {
  "as-olagan": { ad: "A.Ş. · Olağan kararlar (bilanço, kâr dağıtımı, seçim, ibra)", toplanti: kes(1, 4), ikinci: null, ikinciYok: true, karar: "hazir-cogunluk", kararMetni: "Toplantıda hazır bulunan oyların çoğunluğu", dayanak: "TTK m.418" },
  "as-esas": { ad: "A.Ş. · Esas sözleşme değişikliği", toplanti: kes(1, 2), ikinci: kes(1, 3), karar: "hazir-cogunluk", kararMetni: "Toplantıda mevcut oyların çoğunluğu", dayanak: "TTK m.421/1" },
  "as-oybirligi": { ad: "A.Ş. · Bilanço zararı için yükümlülük, merkezin yurt dışına taşınması", toplanti: kes(1, 1), ikinci: kes(1, 1), karar: "oybirligi", kararMetni: "Sermayenin tamamını oluşturan payların sahiplerinin oybirliği", dayanak: "TTK m.421/2" },
  "as-agir": { ad: "A.Ş. · İşletme konusunu tamamen değiştirme, imtiyazlı pay, nama yazılı pay devrini sınırlama", toplanti: kes(3, 4), ikinci: kes(3, 4), karar: "sermaye-orani", kararOran: kes(3, 4), kararMetni: "Sermayenin en az yüzde yetmişbeşini oluşturan payların olumlu oyu", dayanak: "TTK m.421/3, 421/4" },
  "as-borsa": { ad: "A.Ş. · Borsa şirketi: sermaye artırımı, birleşme, bölünme, tür değiştirme", toplanti: kes(1, 4), ikinci: null, ikinciYok: true, karar: "hazir-cogunluk", kararMetni: "Toplantıda mevcut oyların çoğunluğu", dayanak: "TTK m.421/5, m.418" },
  "ltd-olagan": { ad: "Ltd. · Olağan kararlar (seçim dahil)", toplanti: null, ikinci: null, karar: "hazir-cogunluk", kararMetni: "Toplantıda temsil edilen oyların salt çoğunluğu", dayanak: "TTK m.620" },
  "ltd-onemli": { ad: "Ltd. · Önemli kararlar (konu, sermaye artırımı, pay devri, merkez, fesih, ortaktan çıkarma)", toplanti: null, ikinci: null, karar: "ltd-onemli", kararMetni: "Temsil edilen oyların en az üçte ikisi ve oy hakkı bulunan esas sermayenin salt çoğunluğu bir arada", dayanak: "TTK m.621/1" },
  "ltd-oybirligi": { ad: "Ltd. · Ortaktan çıkarma sebeplerinin sonradan sözleşmeye konması", toplanti: kes(1, 1), ikinci: kes(1, 1), karar: "oybirligi", kararMetni: "Sermayeyi temsil eden tüm ortakların oybirliği", dayanak: "TTK m.621/3" },
};

export interface NisapGirdi {
  konu: string;
  sermaye?: Kurus | undefined;
  hazir?: Kurus | undefined;
  olumlu?: Kurus | undefined;
}

export function toplantiKararNisabi(g: NisapGirdi): Hesap {
  const k = NISAP_KONULARI[g.konu];
  if (!k) return red("Konu okunamadı.");
  const satirlar: Satir[] = [];
  const toplantiMetni = k.toplanti ? `sermayenin en az ${kesMetni(k.toplanti)}'ü temsil edilmeli` : "kanunda toplantı nisabı öngörülmemiştir (esas sözleşmeye bakın)";
  satirlar.push({ ne: `Toplantı nisabı: ${toplantiMetni}`, kural: k.dayanak });
  if (k.ikinci) satirlar.push({ ne: `İkinci toplantıda: sermayenin en az ${kesMetni(k.ikinci)}'ü`, kural: k.dayanak });
  else if (k.ikinciYok) satirlar.push({ ne: "İlk toplantıda nisap sağlanamazsa ikinci toplantı için nisap aranmaz", kural: k.dayanak });
  satirlar.push({ ne: `Karar nisabı: ${k.kararMetni}`, kural: k.dayanak });
  let sonuc = "";
  if (g.sermaye !== undefined && g.hazir !== undefined && g.sermaye > 0) {
    const t = k.toplanti ? g.hazir * k.toplanti.q >= g.sermaye * k.toplanti.p : true;
    satirlar.push({ ne: `Hazır sermaye ${tlMetni(g.hazir)} / ${tlMetni(g.sermaye)}: toplantı nisabı ${k.toplanti ? (t ? "sağlanıyor" : "sağlanmıyor") : "aranmıyor"}`, kural: k.dayanak });
    sonuc = t ? "Toplantı nisabı sağlanıyor" : "Toplantı nisabı sağlanmıyor";
    if (g.olumlu !== undefined) {
      const o = g.olumlu;
      let kabul: boolean;
      if (k.karar === "hazir-cogunluk") kabul = o * 2 > g.hazir;
      else if (k.karar === "sermaye-orani") kabul = o * (k.kararOran?.q ?? 1) >= g.sermaye * (k.kararOran?.p ?? 1);
      else if (k.karar === "oybirligi") kabul = o >= g.sermaye && g.hazir >= g.sermaye;
      else kabul = o * 3 >= g.hazir * 2 && o * 2 > g.sermaye;
      satirlar.push({ ne: `Olumlu oy ${tlMetni(g.olumlu)}: karar nisabı ${kabul ? "sağlanıyor" : "sağlanmıyor"}`, kural: k.dayanak });
      sonuc = `${t ? "Toplantı" : "Toplantı nisabı sağlanmıyor"}${t ? ` ${kabul ? "ve karar nisabı sağlanıyor" : "nisabı sağlanıyor, karar nisabı sağlanmıyor"}` : ""}`;
    }
  }
  return cikti({
    sonuc: { baslik: "Toplantı ve karar nisabı", buyuk: k.kararMetni, alt: sonuc || k.dayanak, kalemler: [{ ad: "Toplantı nisabı", deger: k.toplanti ? `Sermayenin ${kesMetni(k.toplanti)}'ü` : "Yok" }, { ad: "İkinci toplantı", deger: k.ikinci ? `Sermayenin ${kesMetni(k.ikinci)}'ü` : k.ikinciYok ? "Aranmaz" : "Yok" }] },
    satirlar,
    dayanak: [`6102 sayılı TTK ${k.dayanak}`],
    uyarilar: ["Esas sözleşme yalnız kanunun izin verdiği yönde nisabı ağırlaştırabilir; şirketin esas sözleşmesini ayrıca okuyun.", "Ibra ve benzeri kararlarda yönetime katılanlar oy kullanamaz (TTK m.436, m.619); hazır sermaye hesabında bunu düşün."],
    deger: { toplanti: k.toplanti?.p ?? 0 },
  });
}

export const nisapTanim: HesapTanim = {
  id: "nisap",
  grup: "Ticaret",
  ad: "Toplantı ve karar nisapları",
  ne: "A.Ş. ve Ltd. genel kurulunda konuya göre toplantı ve karar nisabı.",
  alanlar: [
    SECIM("konu", "Şirket ve konu", Object.entries(NISAP_KONULARI).map(([k, v]) => [k, v.ad] as [string, string])),
    PARA("sermaye", "Sermaye", { istege: true, not: "Üç alan doldurulursa nisabın sağlanıp sağlanmadığı da gösterilir" }),
    PARA("hazir", "Toplantıda temsil edilen sermaye", { istege: true }),
    PARA("olumlu", "Olumlu oy kullanan sermaye", { istege: true }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return toplantiKararNisabi({ konu: d.sec("konu"), sermaye: d.paraO("sermaye"), hazir: d.paraO("hazir"), olumlu: d.paraO("olumlu") });
  },
};

// ---------------------------------------------------------------- çağrı süreleri

export interface CagriGirdi {
  sirket: "as" | "ltd";
  yon: "toplanti" | "cagri";
  tarih: string;
  donemSonu?: string | undefined;
}

export function cagriSureleri(g: CagriGirdi): Hesap {
  const as = g.sirket === "as";
  const kural = as ? "TTK m.414/1" : "TTK m.617/2";
  const satirlar: Satir[] = [];
  const kalemler: { ad: string; deger: string }[] = [];
  let buyuk: string;
  let alt: string;
  let toplanti = g.tarih;
  if (g.yon === "toplanti") {
    const son = gunEkle(g.tarih, -15);
    buyuk = trTarih(son);
    alt = "Çağrının (ilanın) yapılması gereken son gün";
    satirlar.push({ ne: as ? `Toplantı ${trTarih(g.tarih)}; çağrı, ilan ve toplantı günleri hariç en az iki hafta önce yapılır: ilan en geç ${trTarih(son)}` : `Toplantı ${trTarih(g.tarih)}; genel kurul en az onbeş gün önce çağrılır: çağrı en geç ${trTarih(son)}`, kural });
    kalemler.push({ ad: "Çağrı için son gün", deger: trTarih(son) });
  } else {
    toplanti = gunEkle(g.tarih, 15);
    buyuk = trTarih(toplanti);
    alt = "Toplantının yapılabileceği en erken gün";
    satirlar.push({ ne: `Çağrı ${trTarih(g.tarih)}; ${as ? "ilan ve toplantı günleri hariç iki hafta" : "onbeş gün"} geçmeden toplanılamaz → en erken ${trTarih(toplanti)}`, kural });
    kalemler.push({ ad: "En erken toplantı günü", deger: trTarih(toplanti) });
  }
  const iptal = ayEkle(toplanti, 3);
  satirlar.push({ ne: `Toplantıda alınan kararlara karşı iptal davası, karardan itibaren üç ay içinde açılır → ${trTarih(iptal)}`, kural: "TTK m.445" });
  kalemler.push({ ad: "İptal davası için son gün", deger: trTarih(iptal) });
  if (g.donemSonu) {
    const olagan = ayEkle(g.donemSonu, 3);
    satirlar.push({ ne: `Hesap dönemi sonu ${trTarih(g.donemSonu)}; olağan genel kurul dönem sonundan üç ay içinde yapılır → ${trTarih(olagan)}`, kural: as ? "TTK m.409/1" : "TTK m.617/1" });
    kalemler.push({ ad: "Olağan toplantı için son gün", deger: trTarih(olagan) });
  }
  return cikti({
    sonuc: { baslik: "Genel kurul çağrı süresi", buyuk, alt, kalemler },
    satirlar,
    dayanak: [as ? "6102 sayılı TTK m.414, m.409, m.445" : "6102 sayılı TTK m.617 (anonim şirket hükümleri kıyasen: m.414, m.445)"],
    uyarilar: [
      as ? "Esas sözleşme daha uzun bir süre öngörebilir; pay defterindeki ortaklara iadeli taahhütlü mektup da gönderilir." : "Şirket sözleşmesi bu süreyi uzatabilir ya da on güne kadar kısaltabilir (TTK m.617/2).",
      "Günlerin hesabında ilan ve toplantı günleri sayılmamıştır; bir gün erken çağırmak sakıncayı önler.",
    ],
    deger: {},
  });
}

export const cagriTanim: HesapTanim = {
  id: "cagri",
  grup: "Ticaret",
  ad: "Genel kurul çağrı süreleri",
  ne: "Çağrı ve toplantı tarihleri, olağan toplantı ve iptal davası süreleri.",
  alanlar: [
    SECIM("sirket", "Şirket türü", [["as", "Anonim şirket"], ["ltd", "Limited şirket"]]),
    SECIM("yon", "Hesap", [["toplanti", "Toplantı günü belli; son çağrı günü"], ["cagri", "Çağrı günü belli; en erken toplantı günü"]]),
    TARIH("tarih", "Toplantı ya da çağrı tarihi"),
    TARIH("donemSonu", "Hesap dönemi sonu", { istege: true, not: "Girilirse olağan toplantının son günü de gösterilir" }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return cagriSureleri({ sirket: d.sec("sirket") as "as" | "ltd", yon: d.sec("yon") as "toplanti" | "cagri", tarih: d.tarih("tarih"), donemSonu: d.tarihO("donemSonu") });
  },
};

// ---------------------------------------------------------------- yedek akçe ve kâr payı

export interface YedekGirdi {
  kar: Kurus;
  gecmisZarar: Kurus;
  sermaye: Kurus;
  mevcutYedek: Kurus;
  /** Kâr payı olarak dağıtılması kararlaştırılan toplam. */
  dagitim: Kurus;
}

/** TTK m.519: five percent of the year's profit up to a fifth of the capital; ten percent of what is paid beyond a five percent dividend. */
export function yedekAkceKarPayi(g: YedekGirdi): Hesap {
  if (g.sermaye <= 0) return red("Ödenmiş sermaye sıfırdan büyük olmalıdır.");
  const net = Math.max(0, g.kar - g.gecmisZarar) as Kurus;
  if (net <= 0) return red("Geçmiş yıl zararı düşülünce dağıtılabilir kâr kalmıyor; yedek akçe ayrılmaz.");
  const yirmi = (yuzdeAl(g.sermaye, 20_000) ?? 0) as Kurus;
  const tavan = Math.max(0, yirmi - g.mevcutYedek) as Kurus;
  const bes = yuzdeAl(net, 5_000) ?? (0 as Kurus);
  const birinci = Math.min(bes, tavan) as Kurus;
  const kalan = (net - birinci) as Kurus;
  if (g.dagitim > kalan) return red(`Dağıtılacak kâr payı (${tlMetni(g.dagitim)}) birinci yedek akçe sonrası kalan kârı (${tlMetni(kalan)}) aşamaz.`);
  const besKarPayi = yuzdeAl(g.sermaye, 5_000) ?? (0 as Kurus);
  const fazla = Math.max(0, g.dagitim - besKarPayi) as Kurus;
  const ikinci = yuzdeAl(fazla, 10_000) ?? (0 as Kurus);
  const pay = g.dagitim;
  const olaganustu = (kalan - pay - ikinci) as Kurus;
  if (olaganustu < 0) return red(`Brüt nakit kâr payı (${tlMetni(pay)}) ve ayrıca ayrılacak ikinci yedek akçe (${tlMetni(ikinci)}) için kalan kâr (${tlMetni(kalan)}) yetersiz.`);
  const satirlar: Satir[] = [
    { ne: `Dönem kârı ${tlMetni(g.kar)} − geçmiş yıl zararı ${tlMetni(g.gecmisZarar)} = ${tlMetni(net)}`, kural: "TTK m.519/1" },
    { ne: `Birinci tertip yedek akçe: kârın %5'i ${tlMetni(bes)}; sınır ödenmiş sermayenin %20'si ${tlMetni(yirmi)} − mevcut yedek ${tlMetni(g.mevcutYedek)} = kalan yer ${tlMetni(tavan)} → ayrılan ${tlMetni(birinci)}`, kural: "TTK m.519/1" },
    { ne: `Kalan kâr ${tlMetni(net)} − ${tlMetni(birinci)} = ${tlMetni(kalan)}` },
    { ne: `Pay sahiplerine dağıtılacak toplam ${tlMetni(g.dagitim)}; ödenmiş sermayenin %5'i ${tlMetni(besKarPayi)}'nı aşan kısım ${tlMetni(fazla)}`, kural: "TTK m.519/2-c" },
    { ne: `İkinci tertip yedek akçe: aşan kısmın %10'u = ${tlMetni(ikinci)}`, kural: "TTK m.519/2-c" },
    { ne: `Dağıtılmayan kâr = ${tlMetni(kalan)} − brüt nakit kâr payı ${tlMetni(pay)} − ikinci yedek akçe ${tlMetni(ikinci)} = ${tlMetni(olaganustu)}` },
  ];
  return cikti({
    sonuc: { baslik: "Pay sahiplerine brüt nakit kâr payı", buyuk: tlMetni(pay), alt: `Birinci tertip ${tlMetni(birinci)} · ikinci tertip ${tlMetni(ikinci)}`, kalemler: [{ ad: "Birinci tertip yedek akçe", deger: tlMetni(birinci) }, { ad: "İkinci tertip yedek akçe", deger: tlMetni(ikinci) }, { ad: "Pay sahiplerine brüt nakit kâr payı", deger: tlMetni(pay) }, { ad: "Kalan kâr", deger: tlMetni(olaganustu) }] },
    satirlar,
    dayanak: ["6102 sayılı TTK m.519 (genel kanuni yedek akçe); kâr dağıtımı için m.507 vd."],
    uyarilar: ["Esas sözleşmenin öngördüğü birinci kâr payı ve kurucu intifa senetleri ile yönetim kurulu payı gibi kalemler dikkate alınmamıştır.", "Yedek akçe ve kâr payı genel kurul kararıyla kesinleşir; stopaj ve vergi hesabı dışındadır."],
    deger: { net, birinci, ikinci, pay, olaganustu },
  });
}

export const yedekAkceTanim: HesapTanim = {
  id: "yedekakce",
  grup: "Ticaret",
  ad: "Yedek akçe ve kâr payı",
  ne: "Dönem kârından pay sahiplerine yapılacak nakit dağıtım ve ayrılacak kanuni yedekler. TTK m.519/4 kapsamındaki holdingler kapsam dışıdır.",
  alanlar: [
    PARA("kar", "Vergi sonrası net dönem kârı"),
    PARA("zarar", "Geçmiş yıl zararı", { istege: true }),
    PARA("sermaye", "Ödenmiş sermaye"),
    PARA("yedek", "Mevcut genel kanuni yedek akçe", { istege: true }),
    PARA("dagitim", "Pay sahiplerine önerilen brüt nakit kâr payı (stopaj öncesi, yedek akçe hariç)"),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const s = 0 as Kurus;
    return yedekAkceKarPayi({ kar: d.para("kar"), gecmisZarar: d.paraO("zarar") ?? s, sermaye: d.para("sermaye"), mevcutYedek: d.paraO("yedek") ?? s, dagitim: d.para("dagitim") });
  },
};

// ---------------------------------------------------------------- sermaye artırımı giderleri

export interface SermayeGiderGirdi {
  artirim: Kurus;
  damga: number;
  rekabet: number;
  /** The Rekabet rate was read from Resmî tablolar (not typed): the office table is trusted, so the typing-slip ceiling is not applied. */
  rekabetTablodan?: boolean;
  sicil: Kurus;
  ilan: Kurus;
  diger: Kurus;
}

/** The highest Rekabet Kurumu payı rate the calculator accepts, yüzde binde: 0,1 % (the real rate is 0,04 %). */
const REKABET_UST = 100;

export function sermayeArtirimiGiderleri(g: SermayeGiderGirdi): Hesap {
  if (g.artirim <= 0) return red("Artırılan sermaye sıfırdan büyük olmalıdır.");
  // Rekabet Kurumu payı is "onbinde dört" = %0,04 (Tebliğ 2017/4 m.5/1). Typing binde 4 (0,4) would give ten times too much.
  if (g.rekabet > REKABET_UST && g.rekabetTablodan !== true) return red("Rekabet Kurumu payı onbinde 4'tür, yani yüzde 0,04. Alana 0,04 yazın; 0,4 (binde 4) yazılırsa pay 10 kat fazla çıkar.");
  const damga = yuzdeAl(g.artirim, g.damga) ?? (0 as Kurus);
  const rekabet = yuzdeAl(g.artirim, g.rekabet) ?? (0 as Kurus);
  const toplam = (damga + rekabet + g.sicil + g.ilan + g.diger) as Kurus;
  return cikti({
    sonuc: { baslik: "Sermaye artırımı giderleri", buyuk: tlMetni(toplam), alt: `Artırılan sermaye ${tlMetni(g.artirim)}`, kalemler: [{ ad: "Damga vergisi", deger: tlMetni(damga) }, { ad: "Rekabet Kurumu payı", deger: tlMetni(rekabet) }, { ad: "Ticaret sicili harcı", deger: tlMetni(g.sicil) }, { ad: "Tescil ve ilan", deger: tlMetni(g.ilan) }, { ad: "Noter ve diğer", deger: tlMetni(g.diger) }] },
    satirlar: [
      { ne: `Damga vergisi ${tlMetni(g.artirim)} × ${yuzdeMetni(g.damga)} = ${tlMetni(damga)}`, kural: "488 sayılı Damga Vergisi Kanunu, (1) sayılı tablo" },
      { ne: `Rekabet Kurumu payı ${tlMetni(g.artirim)} × ${yuzdeMetni(g.rekabet)} = ${tlMetni(rekabet)}`, kural: "4054 sayılı Kanun" },
      { ne: `Ticaret sicili harcı ${tlMetni(g.sicil)} + tescil ve ilan ${tlMetni(g.ilan)} + noter ve diğer ${tlMetni(g.diger)}`, kural: "492 sayılı Harçlar Kanunu; Ticaret Sicili Yönetmeliği" },
      { ne: `Toplam ${tlMetni(toplam)}` },
    ],
    dayanak: ["6102 sayılı TTK m.456 vd. (sermaye artırımı); 488 sayılı Damga Vergisi Kanunu; 4054 sayılı Kanun", "Sermaye artırımı giderleri tablosu"],
    uyarilar: [...(g.rekabet > REKABET_UST ? [`Tablodaki Rekabet Kurumu payı oranı ${yuzdeMetni(g.rekabet)}; bu oran onbinde 4'ün (%0,04) çok üstünde. Resmî tablolar'da oranı kontrol edin.`] : []), "Oranlar ve maktu tutarlar yıllık değişir; tablodaki değerlerin işlem yılına ait olduğunu denetleyin.", "Pay ihraç primi, esas sözleşme tadili için noter ve danışmanlık ücretleri kalemlere göre ayrıca girilebilir."],
    deger: { damga, rekabet, toplam },
  });
}

const SG = "sermaye-giderleri";
const SGB = "Sermaye artırımı giderleri";

export const sermayeGiderTanim: HesapTanim = {
  id: "sermayegider",
  grup: "Ticaret",
  ad: "Sermaye artırımı giderleri",
  ne: "Artırılan sermaye üzerinden damga vergisi, Rekabet payı, harç ve ilan giderleri.",
  alanlar: [
    PARA("artirim", "Artırılan sermaye"),
    TARIH("islemGunu", "İşlem günü", { istege: true, not: "Boşsa bugünün tarifesi; işlemin yapıldığı günü yazarsanız o günün tarifesi okunur" }),
    { ad: "damgaIstisna", etiket: "Damga vergisi istisnası uygulanıyor", tur: "evet", varsayilan: "hayir", not: "Açıksa damga vergisi 0 alınır; kapalıysa tablodaki oran uygulanır. İstisnanın uygulanıp uygulanmadığına avukat karar verir" },
    { ad: "damga", etiket: "Damga vergisi oranı (%)", tur: "yuzde", not: "Yüzde yazılır: binde 9,48 → 0,948", tablo: { ad: SG, baslik: SGB, deger: "Damga vergisi oranı" } },
    { ad: "rekabet", kaynakIsareti: true, etiket: "Rekabet Kurumu payı oranı (%)", tur: "yuzde", not: "ONBİNDE 4 = yüzde 0,04. Alana 0,04 yazın (binde 4 değil)", tablo: { ad: SG, baslik: SGB, deger: "Rekabet Kurumu payı oranı" } },
    TABLO_PARA("sicil", "Ticaret sicili harcı", SG, SGB, "Ticaret sicili harcı"),
    TABLO_PARA("ilan", "Tescil ve ilan gideri", SG, SGB, "Tescil ve ilan gideri"),
    TABLO_PARA("diger", "Noter ve diğer giderler", SG, SGB, "Noter ve diğer giderler"),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    // the lawyer's switch decides: on = no stamp duty, off = the rate of the table (or the one typed)
    const istisna = d.evet("damgaIstisna");
    const sonuc = sermayeArtirimiGiderleri({ artirim: d.para("artirim"), damga: istisna ? 0 : d.sayi("damga"), rekabet: d.sayi("rekabet"), rekabetTablodan: d.metin("rekabetKaynak") === "tablo", sicil: d.para("sicil"), ilan: d.para("ilan"), diger: d.para("diger") });
    if (!sonuc.ok) return sonuc;
    const not = istisna ? "Damga vergisi istisnası uygulanıyor işaretlendi: damga vergisi 0 alındı." : d.sayi("damga") > 0 ? "Damga vergisi istisnası uygulanmadı; tablodaki oran uygulandı. Sermaye artırımı kâğıtlarında istisna varsa “Damga vergisi istisnası uygulanıyor” anahtarını açın." : "";
    return not ? { ...sonuc, uyarilar: [not, ...sonuc.uyarilar] } : sonuc;
  },
};

// ---------------------------------------------------------------- çek ve senet zamanaşımı ve faiz

export type KambiyoTuru = "bono-borclu" | "bono-ciranta" | "bono-ciranta-ciranta" | "cek-hamil" | "cek-borclu";

const KAMBIYO: Record<KambiyoTuru, { ad: string; yil: number; ay: number; baz: string; kural: string }> = {
  "bono-borclu": { ad: "Bono: hamilin düzenleyene karşı istemi", yil: 3, ay: 0, baz: "vadenin geldiği tarih", kural: "TTK m.778/1-h, m.749/1" },
  "bono-ciranta": { ad: "Bono: hamilin cirantalara karşı istemi", yil: 1, ay: 0, baz: "süresinde çekilen protesto tarihi (gidersiz iade kaydı varsa vade)", kural: "TTK m.778/1-h, m.749/2" },
  "bono-ciranta-ciranta": { ad: "Bono: bir cirantanın diğerine ya da düzenleyene başvurması", yil: 0, ay: 6, baz: "cirantanın bonoyu ödediği ya da dava edildiği tarih", kural: "TTK m.778/1-h, m.749/3" },
  "cek-hamil": { ad: "Çek: hamilin başvurma hakları", yil: 3, ay: 0, baz: "ibraz süresinin bitimi", kural: "TTK m.814/1" },
  "cek-borclu": { ad: "Çek: bir borçlunun diğerine başvurması", yil: 3, ay: 0, baz: "çeki ödediği ya da dava edildiği tarih", kural: "TTK m.814/2" },
};

export interface CekSenetGirdi {
  tur: KambiyoTuru;
  tarih: string;
  ana?: Kurus | undefined;
  baslangic?: string | undefined;
  bitis?: string | undefined;
  oranlar?: readonly { a: string; b: number }[] | undefined;
  oranTablo?: string | undefined;
  yasalOranlar?: readonly { a: string; b: number }[];
}

export function cekSenet(g: CekSenetGirdi): Hesap {
  const k = KAMBIYO[g.tur];
  const son = k.ay ? ayEkle(g.tarih, k.ay) : yilEkle(g.tarih, k.yil);
  const sure = k.ay ? `${k.ay} ay` : `${k.yil} yıl`;
  const satirlar: Satir[] = [{ ne: `${k.ad}: ${k.baz} ${trTarih(g.tarih)} + ${sure} = ${trTarih(son)} (zamanaşımının dolduğu tarih)`, kural: k.kural }];
  const kalemler = [{ ad: "Zamanaşımı", deger: trTarih(son) }];
  let alt = `Süre ${sure}, başlangıç ${trTarih(g.tarih)}`;
  const deger: Record<string, number> = {};
  if (g.ana !== undefined) {
    if (!g.baslangic || !g.bitis || !g.oranlar || !g.oranTablo) return red("Faiz için başlangıç, bitiş tarihi ve oran tablosu gerekir.");
    const f = donemFaizi(g.ana, g.baslangic, g.bitis, g.oranlar, g.oranTablo, g.yasalOranlar);
    if (!f.ok) return f.eksikTablo ? tabloYok(f.eksikTablo) : red(f.metin);
    for (const d of f.donemler) satirlar.push({ ne: `${trTarih(d.baslangic)} – ${trTarih(d.bitis)}: ${tlMetni(g.ana)} × ${d.gun} gün × ${yuzdeMetni(d.oran)} ÷ 365 = ${tlMetni(d.faiz)}` });
    const toplam = (g.ana + f.faiz) as Kurus;
    satirlar.push({ ne: `Anapara ${tlMetni(g.ana)} + faiz ${tlMetni(f.faiz)} = ${tlMetni(toplam)}` });
    kalemler.push({ ad: "Faiz", deger: tlMetni(f.faiz) }, { ad: "Anapara ve faiz", deger: tlMetni(toplam) });
    alt = `Faiz ${tlMetni(f.faiz)} · anapara ve faiz ${tlMetni(toplam)}`;
    deger.faiz = f.faiz;
    deger.toplam = toplam;
  }
  return cikti({
    sonuc: { baslik: "Çek ve senet zamanaşımı", buyuk: trTarih(son), alt, kalemler },
    satirlar,
    dayanak: [`6102 sayılı ${k.kural}`, ...(g.ana !== undefined ? [`3095 sayılı Kanun m.1–2, m.4 ve ${g.oranTablo} tablosu`] : [])],
    uyarilar: ["Kambiyo senedi niteliğini yitirmiş senet ya da çekte genel zamanaşımı (TBK m.146) ve alacağın kaynağı ayrıca değerlendirilir.", "Zamanaşımı dava, icra takibi ya da borçlunun ikrarıyla kesilir; tatile rastlayan son gün hesaba katılmamıştır."],
    deger,
  });
}

export const cekSenetTanim: HesapTanim = {
  id: "ceksenet",
  grup: "Ticaret",
  ad: "Çek ve senet zamanaşımı ve faiz",
  ne: "Kambiyo senedinde zamanaşımı tarihi ve isteğe bağlı faiz.",
  alanlar: [
    SECIM("tur", "Başvuru türü", (Object.keys(KAMBIYO) as KambiyoTuru[]).map((k) => [k, KAMBIYO[k].ad] as [string, string])),
    TARIH("tarih", "Süreyi başlatan tarih", { not: "Vade, protesto, ibraz süresi sonu ya da ödeme/dava tarihi" }),
    PARA("ana", "Anapara", { istege: true, not: "Faiz hesabı için" }),
    TARIH("baslangic", "Faiz başlangıcı", { istege: true }),
    TARIH("bitis", "Faiz sonu", { istege: true }),
    SECIM("faiz", "Faiz türü", [["yasal", "Yasal faiz"], ["avans", "Ticari avans faizi"]]),
    { ad: "yasal", etiket: "Yasal faiz oranları", tur: "liste", istege: true, tablo: { ad: "yasal-faiz", baslik: "Yasal faiz", deger: "*" }, not: "Her satır: GG.AA.YYYY oran" },
    { ad: "avans", etiket: "Ticari avans faizi oranları", tur: "liste", istege: true, tablo: { ad: "ticari-avans", baslik: "Ticari avans faizi", deger: "*" }, not: "Her satır: GG.AA.YYYY oran" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const tur = d.sec("tur") as KambiyoTuru;
    if (!d.var("ana")) return cekSenet({ tur, tarih: d.tarih("tarih") });
    const avans = d.sec("faiz") === "avans";
    const ad = avans ? "Ticari avans faizi" : "Yasal faiz";
    const metin = d.metin(avans ? "avans" : "yasal");
    if (!metin.trim()) return tabloYok(ad);
    const oranlar = oranSatirlari(metin);
    if (!oranlar) return red("Oran satırları okunamadı; her satır GG.AA.YYYY ve oran olmalı.");
    if (!d.var("baslangic") || !d.var("bitis")) return red("Faiz başlangıcı ve sonu girilmedi.");
    const yasalOranlar = avans ? oranSatirlari(d.metin("yasal")) : [];
    if (!yasalOranlar) return red("Yasal faiz oranı satırlarını kontrol edin.");
    return cekSenet({ tur, tarih: d.tarih("tarih"), ana: d.para("ana"), baslangic: d.tarih("baslangic"), bitis: d.tarih("bitis"), oranlar, yasalOranlar, oranTablo: ad });
  },
};

// ---------------------------------------------------------------- konkordato süreleri

export function konkordatoSureleri(g: { gecici: string; kesin?: string | undefined }): Hesap {
  const geciciSon = ayEkle(g.gecici, 3);
  const geciciEnCok = ayEkle(g.gecici, 5);
  const satirlar: Satir[] = [
    { ne: `Geçici mühlet kararı ${trTarih(g.gecici)}; süre üç aydır → ${trTarih(geciciSon)}`, kural: "İİK m.287/4" },
    { ne: `Süre dolmadan talep üzerine en çok iki ay uzatılabilir; toplam beş ayı geçemez → en geç ${trTarih(geciciEnCok)}`, kural: "İİK m.287/4" },
  ];
  const kalemler = [{ ad: "Geçici mühlet sonu", deger: trTarih(geciciSon) }, { ad: "Geçici mühlet en çok", deger: trTarih(geciciEnCok) }];
  const uyarilar = ["Mühlet, kararda gösterilen başlangıç ve bitiş tarihine göre işler; kararla bu hesap farklıysa karar esas alınır."];
  let buyuk = trTarih(geciciSon);
  let alt = "Geçici mühletin sonu";
  if (g.kesin) {
    const kesinSon = yilEkle(g.kesin, 1);
    const kesinEnCok = ayEkle(g.kesin, 18);
    satirlar.push({ ne: `Kesin mühlet kararı ${trTarih(g.kesin)}; bir yıl verilir → ${trTarih(kesinSon)}`, kural: "İİK m.289/3" });
    satirlar.push({ ne: `Güçlük arz eden hâllerde komiserin raporu ve talebiyle en çok altı ay uzatılır, uzatma talebi mühlet bitmeden yapılır → en geç ${trTarih(kesinEnCok)}`, kural: "İİK m.289/5" });
    kalemler.push({ ad: "Kesin mühlet sonu", deger: trTarih(kesinSon) }, { ad: "Kesin mühlet en çok", deger: trTarih(kesinEnCok) });
    buyuk = trTarih(kesinSon);
    alt = "Kesin mühletin sonu";
    if (g.kesin > geciciEnCok) uyarilar.push("Kesin mühlet kararı geçici mühlet içinde verilmelidir (İİK m.289/1); girilen tarih en uzun geçici mühletten sonradır.");
  }
  return cikti({ sonuc: { baslik: "Konkordato mühleti", buyuk, alt, kalemler }, satirlar, dayanak: ["2004 sayılı İİK m.287 (geçici mühlet), m.289 (kesin mühlet)"], uyarilar, deger: {} });
}

export const konkordatoTanim: HesapTanim = {
  id: "konkordato",
  grup: "Ticaret",
  ad: "Konkordato süreleri",
  ne: "Geçici ve kesin mühletin bitişi ve en uzun süreler.",
  alanlar: [TARIH("gecici", "Geçici mühlet kararı tarihi"), TARIH("kesin", "Kesin mühlet kararı tarihi", { istege: true })],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    return konkordatoSureleri({ gecici: o.d.tarih("gecici"), kesin: o.d.tarihO("kesin") });
  },
};

// ---------------------------------------------------------------- marka ve patent

export type SinaiTuru = "marka" | "patent" | "faydali";

export function markaPatent(g: { tur: SinaiTuru; basvuru: string; sinif: number; yenileme?: Kurus | undefined; ek?: Kurus | undefined }): Hesap {
  const satirlar: Satir[] = [];
  const kalemler: { ad: string; deger: string }[] = [];
  if (g.tur === "marka") {
    const bitis = yilEkle(g.basvuru, 10);
    const pencere = ayEkle(bitis, -6);
    const ekSon = ayEkle(bitis, 6);
    satirlar.push({ ne: `Başvuru ${trTarih(g.basvuru)}; koruma süresi on yıl → ${trTarih(bitis)}`, kural: "SMK m.23/1" });
    satirlar.push({ ne: `Yenileme talebi ve ücret, süre bitiminden önceki altı ayda yapılır: ${trTarih(pencere)} – ${trTarih(bitis)}`, kural: "SMK m.23/2" });
    satirlar.push({ ne: `Bu sürede yapılamazsa süre bitiminden sonra altı ay içinde ek ücretle yapılabilir → ${trTarih(ekSon)}`, kural: "SMK m.23/2" });
    kalemler.push({ ad: "Koruma süresinin sonu", deger: trTarih(bitis) }, { ad: "Yenileme için ilk gün", deger: trTarih(pencere) }, { ad: "Ek ücretle son gün", deger: trTarih(ekSon) });
    if (g.yenileme !== undefined) {
      const y = (g.yenileme * g.sinif) as Kurus;
      satirlar.push({ ne: `Yenileme ücreti ${tlMetni(g.yenileme)} × ${g.sinif} sınıf = ${tlMetni(y)}`, kural: "Sınai Mülkiyet Harçları" });
      kalemler.push({ ad: "Yenileme ücreti", deger: tlMetni(y) });
      if (g.ek !== undefined) {
        const e = ((g.yenileme + g.ek) * g.sinif) as Kurus;
        satirlar.push({ ne: `Ek ücretle: (${tlMetni(g.yenileme)} + ${tlMetni(g.ek)}) × ${g.sinif} sınıf = ${tlMetni(e)}`, kural: "Sınai Mülkiyet Harçları" });
        kalemler.push({ ad: "Ek ücretle yenileme", deger: tlMetni(e) });
      }
    }
    return cikti({ sonuc: { baslik: "Marka koruma süresi", buyuk: trTarih(bitis), alt: "Koruma süresinin bitiş tarihi", kalemler }, satirlar, dayanak: ["6769 sayılı SMK m.23", "Marka yenileme ücretleri tablosu"], uyarilar: ["Yenileme onar yıllık dönemlerle yapılır; yenileme önceki sürenin bitiminden sonraki günden hüküm doğurur."], deger: {} });
  }
  const yil = g.tur === "patent" ? 20 : 10;
  const bitis = yilEkle(g.basvuru, yil);
  const ilk = yilEkle(g.basvuru, 2);
  const son = yilEkle(g.basvuru, yil - 1);
  satirlar.push({ ne: `Başvuru ${trTarih(g.basvuru)}; ${g.tur === "patent" ? "patentin" : "faydalı modelin"} koruma süresi ${yil} yıl, uzatılamaz → ${trTarih(bitis)}`, kural: "SMK m.101/1" });
  satirlar.push({ ne: `Yıllık ücretler başvurudan itibaren ikinci yılın sonunda başlar ve her yıl aynı ay-günde ödenir: ilki ${trTarih(ilk)}, sonuncusu ${trTarih(son)} (${yil - 2} ödeme)`, kural: "SMK m.101/2" });
  satirlar.push({ ne: "Vadede ödenmezse ek ücretle vadeden sonraki altı ay içinde ödenebilir", kural: "SMK m.101/3" });
  kalemler.push({ ad: "Koruma süresinin sonu", deger: trTarih(bitis) }, { ad: "İlk yıllık ücret vadesi", deger: trTarih(ilk) }, { ad: "Son yıllık ücret vadesi", deger: trTarih(son) });
  return cikti({ sonuc: { baslik: g.tur === "patent" ? "Patent koruma süresi" : "Faydalı model koruma süresi", buyuk: trTarih(bitis), alt: "Koruma süresinin bitiş tarihi", kalemler }, satirlar, dayanak: ["6769 sayılı SMK m.101"], uyarilar: ["Yıllık ücretin tutarı her yıl için tarifede ayrıdır; güncel tarife Türk Patent ve Marka Kurumu'ndan alınmalıdır.", "Ödenmemesi hâlinde patent hakkı sona erer; iki aylık telafi ücreti yolu için m.101/4'e bakın."], deger: {} });
}

export const markaPatentTanim: HesapTanim = {
  id: "markapatent",
  grup: "Ticaret",
  ad: "Marka ve patent süreleri",
  ne: "Koruma süresi, yenileme ve yıllık ücret tarihleri; marka yenileme ücreti.",
  alanlar: [
    SECIM("tur", "Hak", [["marka", "Marka"], ["patent", "Patent"], ["faydali", "Faydalı model"]]),
    TARIH("basvuru", "Başvuru tarihi"),
    { ad: "sinif", etiket: "Sınıf sayısı", tur: "tam", varsayilan: "1", istege: true },
    TABLO_PARA("yenileme", "Marka yenileme ücreti (sınıf başına)", "sinai-mulkiyet-ucretleri", "Marka yenileme ücretleri", "Marka yenileme ücreti", { istege: true }),
    TABLO_PARA("ek", "Geç yenileme ek ücreti (sınıf başına)", "sinai-mulkiyet-ucretleri", "Marka yenileme ücretleri", "Geç yenileme ek ücreti", { istege: true }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const sinif = d.tamO("sinif") ?? 1;
    if (sinif < 1) return red("Sınıf sayısı en az bir olmalıdır.");
    return markaPatent({ tur: d.sec("tur") as SinaiTuru, basvuru: d.tarih("basvuru"), sinif, yenileme: d.paraO("yenileme"), ek: d.paraO("ek") });
  },
};

