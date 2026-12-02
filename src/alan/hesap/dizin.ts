import { icraDosyaHesabi, tahsilHarci, EVRELER, type Evre, type Tahsilat } from "./icra/dosya";
import { ihaleHesabi } from "./icra/ihale";
import { siraCetveli } from "./icra/sira";
import { nafakaKiraTakibi, type TakipTuru } from "./icra/takip";
import { okuyucu, type AlanTanimi, type HesapModulu, type Secenek } from "./modul";
import { bekle, hata, tlMetni, trGun } from "./ortak";
import { damgaVergisi, giderAvansi, kamuGecikmeZammi, tanikUcreti, type DamgaTuru } from "./usul/diger";
import { kismiOdemeliFaiz } from "./usul/faizKismi";
import { harc, HARC_TURLERI, type HarcTuru } from "./usul/harc";
import { FAIZ_TURLERI, oranSec, oranSecimiMi, type FaizTuru } from "./usul/oranSec";
import { okumaGunlu, tarifeGunuMetni, vekaletTarifeGunu } from "./vekaletGunu";
import { AAUT_DILIM, AAUT_MAKTU, ARB_DILIM, ARB_TURLERI, DAMGA, GIDER, HARC, HARC_MAHKEMELERI, ICRA_HARC, KAMU_GECIKME, MAKTU_YERLER, TANIK, type ArbTuru, type HarcMahkeme } from "./usul/tablolar";
import { arabuluculukDilimli, icraVekaletUcreti, vekaletUcreti, type Yer } from "./usul/vekalet";
import type { Kurus } from "../../cekirdek/para";

const sec = (liste: readonly { id: string; ad: string }[]): Secenek[] => liste.map((x) => ({ id: x.id, ad: x.ad }));
const faizTurAlani: AlanTanimi = { ad: "tur", etiket: "Faiz türü", tur: "secim", secenekler: sec(FAIZ_TURLERI), varsayilan: "yasal" };
const elleOranAlani: AlanTanimi = { ad: "oran", etiket: "Yıllık oran (%)", tur: "yuzde", not: "Örnek 24", gorunur: (a) => a.tur === "sozlesme" };
const evreSecenek = sec(EVRELER);
const yerSecenek: Secenek[] = MAKTU_YERLER.map((y) => ({ id: y, ad: y }));
const yilDe = (bugun: string): string => bugun.slice(0, 4);
const faizTuru = (v: string): FaizTuru => (v === "ticari" || v === "ttk" || v === "sozlesme" ? v : "yasal");
const SECIN: Secenek = { id: "", ad: "Seçin" };
const evreOku = (v: string | undefined): Evre => (v === "sonra" || v === "satis" ? v : "once");

const faizKismi: HesapModulu = {
  id: "faiz-kismi",
  grup: "Usul ve genel",
  ad: "Faiz",
  ne: "Yasal, ticari avans, temerrüt ya da sözleşme faizi; ara ödemeler önce masrafa, sonra faize, sonra anaparaya sayılır.",
  alanlar: [
    { ad: "ana", etiket: "Anapara", tur: "para", not: "Örnek 485.000,00" },
    { ad: "masraf", etiket: "Masraf (varsa)", tur: "para", not: "Faizden önce ödenir" },
    { ad: "baslangic", etiket: "Faiz başlangıcı", tur: "tarih", not: "Örnek 14.03.2025" },
    { ad: "bitis", etiket: "Hesap günü", tur: "tarih", not: "Örnek 22.11.2026" },
    faizTurAlani,
    elleOranAlani,
  ],
  listeler: [{ ad: "odemeler", etiket: "Ara ödemeler", ekle: "Ödeme ekle", sutunlar: [{ ad: "gun", etiket: "Tarih", tur: "tarih" }, { ad: "tutar", etiket: "Tutar", tur: "para" }] }],
  tablolar: ["yasal-faiz", "ticari-avans", "ttk-1530"],
  hesapla(g, okuma, bugun) {
    const o = okuyucu(g);
    const ana = o.para("ana", "Anaparayı");
    const masraf = o.para("masraf", "Masrafı", true);
    const bas = o.gun("baslangic", "Faiz başlangıcını");
    const bit = o.gun("bitis", "Hesap gününü");
    const elle = o.yuzde("oran", "Yıllık oranı");
    const odemeler = o.satirlar("odemeler").map((s) => ({ gun: o.hucre.gun(s[0], "Ödeme tarihini"), tutar: o.hucre.para(s[1], "Ödeme tutarını") }));
    const h = o.hata();
    if (h) return h;
    if (ana === null || bas === null || bit === null) return bekle();
    const tur = faizTuru(o.metin("tur"));
    const r = oranSec(tur, elle, bas, okuma, yilDe(bugun), bit);
    if (!oranSecimiMi(r)) return r;
    if (odemeler.some((p) => p.gun === null || p.tutar === null)) return hata("Her ödemenin tarihini ve tutarını yazın.");
    const k = kismiOdemeliFaiz({
      ana,
      masraf: masraf ?? (0 as Kurus),
      baslangic: bas,
      bitis: bit,
      oranlar: r.oranlar,
      tablo: r.ad,
      odemeler: odemeler.map((p) => ({ gun: p.gun ?? "", tutar: p.tutar ?? (0 as Kurus) })),
    });
    if (!k.ok) {
      if (k.kod === "tarih_sirasi") return hata("Hesap günü başlangıçtan sonra olmalı; ödemeler bu iki gün arasında olmalı.");
      const ilkGun = k.p?.tarih;
      if (k.kod === "oran_oncesi") return hata(`Oran tablosunda ${ilkGun ? trGun(ilkGun) : "bu tarih"} öncesi için satır yok.`);
      return hata("Tutar okunamadı.");
    }
    const d = k.deger;
    const uyarilar = [`Faiz ${r.ad.toLocaleLowerCase("tr")} ile, 365 gün üzerinden basit faiz olarak hesaplandı; işlemiş faize faiz işletilmez (TBK 121).`];
    if (d.fazlaOdeme > 0) uyarilar.push(`Ödemeler borçtan ${tlMetni(d.fazlaOdeme)} fazla.`);
    if (tur === "sozlesme") uyarilar.push("Sözleşme faizinin azami sınırı ayrıca kontrol edilmelidir.");
    return { ok: true, cikti: { buyuk: tlMetni(d.toplam), alt: `Hesap gününde toplam borç · kalan anapara ${tlMetni(d.kalanAna)}`, ikinci: tlMetni(d.kalanFaiz), ikinciAlt: "İşlemiş faiz", satirlar: d.satirlar, dayanak: [r.dayanak], uyarilar } };
  },
};

const harcModulu: HesapModulu = {
  id: "harc",
  grup: "Usul ve genel",
  ad: "Harçlar",
  ne: "Başvurma, peşin, karar ve ilam, istinaf ve temyiz harcı.",
  alanlar: [
    { ad: "tur", etiket: "Harç", tur: "secim", secenekler: sec(HARC_TURLERI), varsayilan: "karar" },
    { ad: "mahkeme", etiket: "Mahkeme", tur: "secim", secenekler: [SECIN, ...sec(HARC_MAHKEMELERI)], varsayilan: "", not: "Başvurma harcı mahkemenin türüne göre değişir", gorunur: (a) => a.tur === "basvurma" },
    { ad: "deger", etiket: "Dava ya da hüküm değeri", tur: "para", not: "Başvurma harcında gerekmez", gorunur: (a) => a.tur !== "basvurma" },
    { ad: "bedensel", etiket: "Ölüm ya da cismani zarar tazminatı davası", tur: "onay", gorunur: (a) => a.tur !== "basvurma" },
    { ad: "yatan", etiket: "Yatan peşin harç", tur: "para", not: "Boşsa peşin harç (dörtte bir, cismani zararda yirmide bir) yatmış sayılır", gorunur: (a) => ["karar", "istinaf", "temyiz"].includes(a.tur ?? "") },
  ],
  tablolar: [HARC],
  hesapla(g, okuma, bugun) {
    const o = okuyucu(g);
    const deger = o.para("deger", "Dava değerini");
    const yatan = o.para("yatan", "Yatan harcı", true);
    const h = o.hata();
    if (h) return h;
    const tur = (HARC_TURLERI.find((t) => t.id === o.metin("tur"))?.id ?? "karar") as HarcTuru;
    const mahkeme = HARC_MAHKEMELERI.find((m) => m.id === o.metin("mahkeme"))?.id as HarcMahkeme | undefined;
    return harc(tur, deger, yatan, okuma, yilDe(bugun), { mahkeme, bedensel: o.onay("bedensel") });
  },
};

const giderModulu: HesapModulu = {
  id: "gider",
  grup: "Usul ve genel",
  ad: "Gider avansı",
  ne: "Tebligat ve posta, diğer işlemler ile mahkemenin istediği bilirkişi, keşif, tanık giderleri.",
  alanlar: [
    { ad: "taraf", etiket: "Taraf sayısı", tur: "tam", not: "Her taraf için beş tebligat hesaplanır" },
    { ad: "bilirkisi", etiket: "Bilirkişi ücreti", tur: "para" },
    { ad: "kesif", etiket: "Keşif gideri", tur: "para" },
    { ad: "tanik", etiket: "Tanık gideri", tur: "para" },
    { ad: "diger", etiket: "Diğer giderler", tur: "para" },
  ],
  tablolar: [GIDER],
  hesapla(g, okuma, bugun) {
    const o = okuyucu(g);
    const gir = { taraf: o.tam("taraf", "Taraf sayısını"), bilirkisi: o.para("bilirkisi", "Bilirkişi ücretini"), kesif: o.para("kesif", "Keşif giderini"), tanik: o.para("tanik", "Tanık giderini"), diger: o.para("diger", "Diğer giderleri") };
    return o.hata() ?? giderAvansi(gir, okuma, yilDe(bugun));
  },
};

const vekaletAlanlari: AlanTanimi[] = [
  { ad: "yer", etiket: "Mahkeme", tur: "secim", secenekler: yerSecenek, varsayilan: "Asliye hukuk mahkemesi" },
  { ad: "kabul", etiket: "Kabul edilen tutar", tur: "para", not: "Davacı lehine ücretin esası" },
  { ad: "ret", etiket: "Reddedilen tutar", tur: "para", not: "Davalı lehine ücretin esası" },
];

function vekaletOku(g: Parameters<HesapModulu["hesapla"]>[0], karsi: boolean, nispi: boolean) {
  const o = okuyucu(g);
  const yer = (MAKTU_YERLER.find((y) => y === o.metin("yer")) ?? "Asliye hukuk mahkemesi") as Yer;
  const kabul = o.para("kabul", "Kabul edilen tutarı");
  const ret = o.para("ret", "Reddedilen tutarı");
  const toplam = o.tam("seriToplam", "Seri dosya sayısını", 1);
  const sira = o.tam("seriSira", "Dosyanın sırasını", 1);
  return { o, girdi: { yer, nispi, kabul, ret, seriToplam: toplam, seriSira: sira, karsi } };
}

const vekalet: HesapModulu = {
  id: "vekalet",
  grup: "Usul ve genel",
  ad: "Vekâlet ücreti",
  ne: "Dilimli nispi ücret ya da maktu ücret; seri dava ve kısmi kabul.",
  alanlar: [
    { ad: "is", etiket: "İşin türü", tur: "secim", secenekler: [{ id: "nispi", ad: "Para alacağı (nispi)" }, { id: "maktu", ad: "Para ile ölçülemeyen (maktu)" }], varsayilan: "nispi" },
    ...vekaletAlanlari,
    { ad: "seriToplam", etiket: "Seri dava: toplam dosya", tur: "tam", not: "Seri dava değilse boş bırakın" },
    { ad: "seriSira", etiket: "Seri dava: bu dosyanın sırası", tur: "tam" },
  ],
  tablolar: [AAUT_MAKTU, AAUT_DILIM],
  hesapla(g, okuma, bugun) {
    const nispi = g.alanlar.is !== "maktu";
    const { o, girdi } = vekaletOku(g, false, nispi);
    const h = o.hata();
    if (h) return h;
    if (nispi && girdi.kabul === null && girdi.ret === null) return bekle();
    if ((girdi.seriToplam === null) !== (girdi.seriSira === null)) return hata("Seri dava için toplam dosya sayısını ve dosyanın sırasını birlikte yazın.");
    return vekaletUcreti(girdi, okuma, yilDe(bugun));
  },
};

const karsiVekalet: HesapModulu = {
  id: "karsi-vekalet",
  grup: "Usul ve genel",
  ad: "Karşı vekâlet ücreti",
  ne: "Kısmen kabul, kısmen ret: davacı ve davalı lehine ücretler yan yana.",
  alanlar: vekaletAlanlari,
  tablolar: [AAUT_MAKTU, AAUT_DILIM],
  hesapla(g, okuma, bugun) {
    const { o, girdi } = vekaletOku(g, true, true);
    return o.hata() ?? vekaletUcreti(girdi, okuma, yilDe(bugun));
  },
};

const arabuluculuk: HesapModulu = {
  id: "arabuluculuk-dilimli",
  grup: "Usul ve genel",
  ad: "Arabuluculuk ücreti",
  ne: "Anlaşma tutarının dilimlerine göre ücret ve taraf payı; anlaşma olmazsa uyuşmazlık türü ve taraf sayısına göre tarife ücreti.",
  alanlar: [
    { ad: "anlasma", etiket: "Sonuç", tur: "secim", secenekler: [{ id: "evet", ad: "Anlaşma sağlandı" }, { id: "hayir", ad: "Anlaşma sağlanamadı" }], varsayilan: "evet" },
    { ad: "uyusmazlik", etiket: "Uyuşmazlık türü", tur: "secim", secenekler: [SECIN, ...sec(ARB_TURLERI)], varsayilan: "" },
    { ad: "tutar", etiket: "Anlaşma tutarı", tur: "para", gorunur: (a) => a.anlasma !== "hayir" },
    { ad: "taraf", etiket: "Taraf sayısı", tur: "tam", varsayilan: "2", not: "Anlaşma olmadığında 2 ile 5 arası" },
  ],
  tablolar: [ARB_DILIM],
  hesapla(g, okuma, bugun) {
    const o = okuyucu(g);
    const tutar = o.para("tutar", "Anlaşma tutarını");
    const taraf = o.tam("taraf", "Taraf sayısını", 1);
    return o.hata() ?? (taraf === null ? bekle() : arabuluculukDilimli(g.alanlar.anlasma !== "hayir", (ARB_TURLERI.find((t) => t.id === o.metin("uyusmazlik"))?.id ?? "") as ArbTuru | "", tutar, taraf, okuma, yilDe(bugun)));
  },
};

const tanik: HesapModulu = {
  id: "tanik",
  grup: "Usul ve genel",
  ad: "Tanık ücreti",
  ne: "Tanık sayısı ve gün sayısına göre tarifenin günlük aralığı; yol, konaklama ve beslenme gerçek gider olarak eklenir.",
  alanlar: [
    { ad: "tanik", etiket: "Tanık sayısı", tur: "tam" },
    { ad: "gun", etiket: "Gün sayısı", tur: "tam", varsayilan: "1" },
    { ad: "gider", etiket: "Yol, konaklama ve beslenme gideri", tur: "para", not: "Belgeli gerçek gider; yoksa boş" },
  ],
  tablolar: [TANIK],
  hesapla(g, okuma, bugun) {
    const o = okuyucu(g);
    const t = o.tam("tanik", "Tanık sayısını");
    const gun = o.tam("gun", "Gün sayısını");
    const gider = o.para("gider", "Giderleri", true);
    return o.hata() ?? tanikUcreti(t, gun, gider, okuma, yilDe(bugun));
  },
};

const damga: HesapModulu = {
  id: "damga",
  grup: "Usul ve genel",
  ad: "Damga vergisi",
  ne: "Sözleşme, mahkeme kararı ve ihale kararı için ayrı oranla damga vergisi ve azami tutar.",
  alanlar: [
    { ad: "tur", etiket: "Kâğıdın türü", tur: "secim", secenekler: [{ id: "sozlesme", ad: "Sözleşme" }, { id: "karar", ad: "Mahkeme kararı" }, { id: "ihale", ad: "İhale kararı" }], varsayilan: "sozlesme" },
    { ad: "tutar", etiket: "Tutar", tur: "para" },
  ],
  tablolar: [DAMGA],
  hesapla(g, okuma, bugun) {
    const o = okuyucu(g);
    const tutar = o.para("tutar", "Tutarı");
    return o.hata() ?? damgaVergisi((g.alanlar.tur === "karar" ? "karar" : g.alanlar.tur === "ihale" ? "ihale" : "sozlesme") as DamgaTuru, tutar, okuma, yilDe(bugun));
  },
};

const kamu: HesapModulu = {
  id: "kamu-gecikme",
  grup: "Usul ve genel",
  ad: "Kamu alacağında gecikme zammı",
  ne: "Vadeden ödemeye, her ay için o ayın oranıyla; ay kesri günlük.",
  alanlar: [
    { ad: "ana", etiket: "Amme alacağı", tur: "para" },
    { ad: "vade", etiket: "Vade günü", tur: "tarih", not: "Örnek 31.01.2025" },
    { ad: "odeme", etiket: "Ödeme günü", tur: "tarih", not: "Örnek 22.11.2026" },
  ],
  tablolar: [KAMU_GECIKME],
  hesapla(g, okuma, bugun) {
    const o = okuyucu(g);
    const ana = o.para("ana", "Amme alacağını");
    const vade = o.gun("vade", "Vade gününü");
    const odeme = o.gun("odeme", "Ödeme gününü");
    return o.hata() ?? kamuGecikmeZammi(ana, vade, odeme, okuma, yilDe(bugun));
  },
};

const icraDosya: HesapModulu = {
  id: "icra-dosya",
  grup: "İcra ve iflas",
  ad: "İcra dosya hesabı",
  ne: "Herhangi bir günde borç: işlemiş ve takip sonrası faiz, masraf, vekâlet, harçlar ve kısmi tahsilatlar.",
  alanlar: [
    { ad: "ana", etiket: "Asıl alacak", tur: "para" },
    faizTurAlani,
    elleOranAlani,
    { ad: "faizBas", etiket: "Faizin başladığı gün", tur: "tarih", not: "Vade ya da temerrüt günü; boşsa takip öncesi faiz yok" },
    { ad: "takip", etiket: "Takip günü", tur: "tarih" },
    { ad: "hesap", etiket: "Hesap günü", tur: "tarih", not: "Boşsa bugün" },
    { ad: "masraf", etiket: "İcra masrafları", tur: "para" },
    { ad: "vekalet", etiket: "İcra vekâlet ücreti", tur: "para", not: "Boş bırakırsanız sonuçta “Tarifeye göre hesapla” önerisi çıkar" },
    { ad: "vekaletTarife", etiket: "İcra vekâlet ücretini tarifeye göre hesapla", tur: "onay", gorunur: (a) => (a.vekalet ?? "").trim() === "", not: "Yazdığınız vekâlet ücreti her zaman önceliklidir" },
    { ad: "tamam", etiket: "Hukuki yardımın tamamlandığı gün", tur: "tarih", gorunur: (a) => a.vekaletTarife === "evet" && (a.vekalet ?? "").trim() === "", not: "Boşsa hesap günü; tarife o günün tarifesidir (Avukatlık K. m.168/son)" },
    { ad: "odendiSure", etiket: "Borç ödeme süresinde ödendi", tur: "onay", gorunur: (a) => a.vekaletTarife === "evet" && (a.vekalet ?? "").trim() === "" },
    { ad: "acilis", etiket: "Başvurma harcı masrafa eklensin, peşin harç gösterilsin", tur: "onay" },
    { ad: "evre", etiket: "Kalan borç şu evrede ödenirse", tur: "secim", secenekler: evreSecenek, varsayilan: "once" },
  ],
  listeler: [
    {
      ad: "tahsilat",
      etiket: "Kısmi tahsilatlar",
      ekle: "Tahsilat ekle",
      sutunlar: [{ ad: "gun", etiket: "Tarih", tur: "tarih" }, { ad: "tutar", etiket: "Tutar", tur: "para" }, { ad: "evre", etiket: "Evre", tur: "secim", secenekler: evreSecenek }],
    },
  ],
  tablolar: ["yasal-faiz", "ticari-avans", "ttk-1530", ICRA_HARC],
  hesapla(g, okuma, bugun) {
    const o = okuyucu(g);
    const ana = o.para("ana", "Asıl alacağı");
    const takip = o.gun("takip", "Takip gününü");
    const hesap = o.gun("hesap", "Hesap gününü");
    const faizBas = o.gun("faizBas", "Faiz başlangıcını");
    const elle = o.yuzde("oran", "Yıllık oranı");
    const masraf = o.para("masraf", "Masrafı", true);
    const vekalet = o.para("vekalet", "Vekâlet ücretini", true);
    const tamam = o.gun("tamam", "Hukuki yardımın tamamlandığı günü");
    const tahsilat = o.satirlar("tahsilat").map((s) => ({ gun: o.hucre.gun(s[0], "Tahsilat tarihini"), tutar: o.hucre.para(s[1], "Tahsilat tutarını"), evre: evreOku(s[2]) }));
    const h = o.hata();
    if (h) return h;
    if (ana === null || takip === null) return bekle();
    if (tahsilat.some((t) => t.gun === null || t.tutar === null)) return hata("Her tahsilatın tarihini ve tutarını yazın.");
    return icraDosyaHesabi(
      {
        ana,
        faizTuru: faizTuru(o.metin("tur")),
        elleOran: elle,
        faizBaslangic: faizBas,
        takipGunu: takip,
        hesapGunu: hesap ?? bugun,
        masraf,
        vekalet,
        vekaletTarifeden: o.onay("vekaletTarife"),
        vekaletSuredeOdendi: o.onay("odendiSure"),
        vekaletTarifeGunu: vekaletTarifeGunu(tamam, hesap ?? bugun),
        vekaletOkuma: okumaGunlu(okuma, vekaletTarifeGunu(tamam, hesap ?? bugun).gun),
        acilisHarci: o.onay("acilis"),
        tahsilatlar: tahsilat.map((t): Tahsilat => ({ gun: t.gun ?? "", tutar: t.tutar ?? (0 as Kurus), evre: t.evre })),
        bugunEvre: evreOku(o.metin("evre")),
      },
      okuma,
      yilDe(bugun),
    );
  },
};

const icraVekalet: HesapModulu = {
  id: "icra-vekalet",
  grup: "İcra ve iflas",
  ad: "İcra vekâlet ücreti",
  ne: "Takip miktarına göre dilimli ücret; ödeme süresinde ödenirse dörtte üçü.",
  alanlar: [
    { ad: "takip", etiket: "Takip miktarı", tur: "para" },
    { ad: "odendi", etiket: "Borç ödeme süresinde ödendi", tur: "onay" },
    { ad: "tamam", etiket: "Hukuki yardımın tamamlandığı gün", tur: "tarih", not: "Boşsa hesap günü; tarife o günün tarifesidir (Avukatlık K. m.168/son)" },
  ],
  tablolar: [AAUT_MAKTU, AAUT_DILIM],
  hesapla(g, okuma, bugun) {
    const o = okuyucu(g);
    const takip = o.para("takip", "Takip miktarını");
    const tamam = o.gun("tamam", "Hukuki yardımın tamamlandığı günü");
    const tg = vekaletTarifeGunu(tamam, bugun);
    const h = o.hata();
    if (h) return h;
    const d = icraVekaletUcreti(takip, o.onay("odendi"), okumaGunlu(okuma, tg.gun), yilDe(bugun));
    return d.ok ? { ok: true, cikti: { ...d.cikti, dayanak: [...d.cikti.dayanak, tarifeGunuMetni(tg)] } } : d;
  },
};

const tahsilModulu: HesapModulu = {
  id: "tahsil-harci",
  grup: "İcra ve iflas",
  ad: "Tahsil harcı",
  ne: "Ödenen tutarın içindeki tahsil harcı, evreye göre.",
  alanlar: [
    { ad: "tutar", etiket: "Ödenen tutar", tur: "para" },
    { ad: "evre", etiket: "Evre", tur: "secim", secenekler: evreSecenek, varsayilan: "once" },
  ],
  tablolar: [ICRA_HARC],
  hesapla(g, okuma, bugun) {
    const o = okuyucu(g);
    const tutar = o.para("tutar", "Ödenen tutarı");
    return o.hata() ?? tahsilHarci(tutar, evreOku(o.metin("evre")), okuma, yilDe(bugun));
  },
};

const nafakaKira: HesapModulu = {
  id: "nafaka-kira",
  grup: "İcra ve iflas",
  ad: "Nafaka ve kira takibi",
  ne: "Ödenmeyen her ay için vadesinden faiz; takip gününe ve hesap gününe kadar.",
  alanlar: [
    { ad: "tur", etiket: "Alacak", tur: "secim", secenekler: [{ id: "nafaka", ad: "Nafaka" }, { id: "kira", ad: "Kira" }], varsayilan: "nafaka" },
    { ad: "aylik", etiket: "Aylık tutar", tur: "para" },
    { ad: "ilk", etiket: "İlk ödenmeyen ayın vadesi", tur: "tarih" },
    { ad: "ay", etiket: "Ödenmeyen ay sayısı", tur: "tam" },
    { ad: "faiz", etiket: "Faiz türü", tur: "secim", secenekler: sec(FAIZ_TURLERI), varsayilan: "yasal" },
    { ad: "oran", etiket: "Yıllık oran (%)", tur: "yuzde", gorunur: (a) => a.faiz === "sozlesme" },
    { ad: "takip", etiket: "Takip günü", tur: "tarih" },
    { ad: "hesap", etiket: "Hesap günü", tur: "tarih", not: "Boşsa takip günü" },
  ],
  tablolar: ["yasal-faiz", "ticari-avans", "ttk-1530"],
  hesapla(g, okuma, bugun) {
    const o = okuyucu(g);
    const aylik = o.para("aylik", "Aylık tutarı");
    const ilk = o.gun("ilk", "İlk vadeyi");
    const ay = o.tam("ay", "Ay sayısını");
    const takip = o.gun("takip", "Takip gününü");
    const hesap = o.gun("hesap", "Hesap gününü");
    const elle = o.yuzde("oran", "Yıllık oranı");
    return (
      o.hata() ??
      nafakaKiraTakibi({ tur: (g.alanlar.tur === "kira" ? "kira" : "nafaka") as TakipTuru, aylik, ilkVade: ilk, ay, faizTuru: faizTuru(g.alanlar.faiz ?? ""), elleOran: elle, takipGunu: takip, hesapGunu: hesap }, okuma, yilDe(bugun))
    );
  },
};

const ihale: HesapModulu = {
  id: "ihale",
  grup: "İcra ve iflas",
  ad: "İhale teminatı ve bedeli",
  ne: "Teminat, asgari ihale bedeli ve teklifin geçip geçmediği; yatırılacak bedel.",
  alanlar: [
    { ad: "artirma", etiket: "Artırma", tur: "secim", secenekler: [{ id: "ilk", ad: "Birinci artırma" }, { id: "ikinci", ad: "İkinci artırma" }], varsayilan: "ilk" },
    { ad: "muhammen", etiket: "Muhammen kıymet", tur: "para" },
    { ad: "ortaklik", etiket: "Ortaklığın giderilmesinde bütün mirasçıların paydaş olduğu satış", tur: "onay", gorunur: (a) => a.artirma !== "ikinci" },
    { ad: "rucanli", etiket: "Rüçhanlı alacaklar", tur: "para", not: "İkinci artırmada geçerli; malla güvence altına alınan ve rüçhanı olanlar", gorunur: (a) => a.artirma === "ikinci" },
    { ad: "masraf", etiket: "Paraya çevirme ve paylaştırma masrafı", tur: "para", not: "İkinci artırmada geçerli", gorunur: (a) => a.artirma === "ikinci" },
    { ad: "teklif", etiket: "En yüksek teklif", tur: "para", not: "Boşsa yalnız teminat ve asgari bedel" },
    { ad: "kdv", etiket: "KDV oranı (%)", tur: "yuzde", not: "Boşsa KDV eklenmez" },
  ],
  tablolar: [DAMGA],
  hesapla(g, okuma, bugun) {
    const o = okuyucu(g);
    const gir = { artirma: (g.alanlar.artirma === "ikinci" ? "ikinci" : "ilk") as "ilk" | "ikinci", ortaklik: o.onay("ortaklik") && g.alanlar.artirma !== "ikinci", muhammen: o.para("muhammen", "Muhammen kıymeti"), rucanli: o.para("rucanli", "Rüçhanlı alacakları", true), masraf: o.para("masraf", "Masrafı", true), teklif: o.para("teklif", "Teklifi"), kdv: o.yuzde("kdv", "KDV oranını") };
    return o.hata() ?? ihaleHesabi(gir, okuma, yilDe(bugun));
  },
};

const sira: HesapModulu = {
  id: "sira-cetveli",
  grup: "İcra ve iflas",
  ad: "Sıra cetveli",
  ne: "Satış bedelinin masraftan sonra alacaklılara sırayla paylaştırılması.",
  alanlar: [
    { ad: "dagitilacak", etiket: "Dağıtılacak tutar", tur: "para" },
    { ad: "masraf", etiket: "Paraya çevirme ve paylaştırma masrafı", tur: "para" },
  ],
  listeler: [
    {
      ad: "alacaklilar",
      etiket: "Alacaklılar",
      ekle: "Alacaklı ekle",
      sutunlar: [{ ad: "ad", etiket: "Alacaklı", tur: "metin" }, { ad: "sira", etiket: "Sıra", tur: "tam" }, { ad: "alacak", etiket: "Alacak", tur: "para" }],
    },
  ],
  tablolar: [],
  hesapla(g) {
    const o = okuyucu(g);
    const tutar = o.para("dagitilacak", "Dağıtılacak tutarı");
    const masraf = o.para("masraf", "Masrafı", true);
    const satirlar = o.satirlar("alacaklilar").map((s) => ({ ad: (s[0] ?? "").trim(), sira: o.hucre.tam(s[1], "Sırayı"), alacak: o.hucre.para(s[2], "Alacağı") }));
    const h = o.hata();
    if (h) return h;
    if (satirlar.some((s) => s.sira === null || s.alacak === null)) return hata("Her alacaklının sırasını ve alacağını yazın.");
    return siraCetveli(tutar, masraf, satirlar.map((s) => ({ ad: s.ad, sira: s.sira ?? 0, alacak: s.alacak ?? (0 as Kurus) })));
  },
};

export const HESAP_MODULLERI: readonly HesapModulu[] = [faizKismi, harcModulu, giderModulu, vekalet, karsiVekalet, arabuluculuk, tanik, damga, kamu, icraDosya, icraVekalet, tahsilModulu, nafakaKira, ihale, sira];

export function hesapModulu(id: string): HesapModulu | undefined {
  return HESAP_MODULLERI.find((m) => m.id === id);
}
