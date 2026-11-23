import { kurusOku, type Kurus } from "../cekirdek/para";
export { AAUT } from "../sema/yazi";
import {
  aaut,
  arabuluculuk,
  asgariUcret,
  bilirkisi,
  gecikmeZammi,
  infaz,
  tlMetni,
  type GecikmeKanunu,
  type HesapKodu,
} from "../alan/hukuk/hesap";
import { faizHesapla } from "../alan/hukuk/faiz";

export type HesapAraci = "aaut" | "arabuluculuk" | "bilirkisi" | "gecikme" | "infaz" | "asgari" | "faiz";

const METIN: Record<HesapKodu, string> = {
  resmi_deger_yok: "Önce resmî değerleri girin.",
  tutar_gecersiz: "Tutar okunamadı.",
  oran_gecersiz: "Oran okunamadı.",
  taraf_gecersiz: "Taraf sayısı en az 1 olmalı.",
  saat_gecersiz: "Saat okunamadı.",
  ay_gecersiz: "Ay sayısı okunamadı.",
  tarih_gecersiz: "Tarih okunamadı.",
  tarih_sirasi: "Bitiş, başlangıçtan sonra olmalı.",
  oran_oncesi: "Oran, faizin başladığı günden önce yürürlükte değil.",
};

function bos(metin: string | undefined): boolean {
  return metin === undefined || metin.trim() === "";
}

/** "6" → 6000, "6,5" → 6500. More than three decimals is refused. Blank stays unset. */
function yuzde(metin: string | undefined): number | null | undefined {
  if (bos(metin)) return undefined;
  const m = /^(\d+)(?:,(\d{1,3}))?$/.exec((metin ?? "").trim());
  if (!m) return null;
  const kirik = (m[2] ?? "").padEnd(3, "0");
  return Number(m[1]) * 1000 + Number(kirik);
}

function tam(metin: string | undefined): number | null | undefined {
  if (bos(metin)) return undefined;
  if (!/^\d+$/.test((metin ?? "").trim())) return null;
  return Number(metin);
}

/** Hours as hundredths: "2,5" → 250. */
function saat(metin: string | undefined): number | null | undefined {
  if (bos(metin)) return undefined;
  const m = /^(\d+)(?:,(\d{1,2}))?$/.exec((metin ?? "").trim());
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

export interface HesapGorunum {
  ok: boolean;
  /** Empty when the lawyer has not typed the case figure yet. */
  metin: string;
  buyuk?: string;
  alt?: string;
  /** Second figure. Faiz uses it for anapara + interest. */
  ikinci?: string;
  ikinciAlt?: string;
  adimlar: string[];
}

const SUS = { ok: false, metin: "", adimlar: [] } satisfies HesapGorunum;

function ret(metin: string): HesapGorunum {
  return { ok: false, metin, adimlar: [] };
}

function goster(buyuk: string, alt: string, adimlar: string[], ikinci?: string, ikinciAlt?: string): HesapGorunum {
  const gorunum: HesapGorunum = { ok: true, metin: "", buyuk, alt, adimlar };
  if (ikinci !== undefined) gorunum.ikinci = ikinci;
  if (ikinciAlt !== undefined) gorunum.ikinciAlt = ikinciAlt;
  return gorunum;
}

function hataMetni(kod: HesapKodu): string {
  return METIN[kod];
}

/** A key the lawyer has touched, even if cleared, wins over the office table. */
function hucre(alan: Record<string, string>, anahtar: string, tabloDeger: string | undefined): string | undefined {
  if (Object.prototype.hasOwnProperty.call(alan, anahtar)) return alan[anahtar];
  return tabloDeger;
}

function para(metin: string | undefined, etiket: string, sifirOlur = false): { bos: true } | { bos: false; deger: Kurus } | { bos: false; hata: string } {
  if (bos(metin)) return { bos: true };
  const okunan = kurusOku(metin ?? "");
  if (!okunan.ok) return { bos: false, hata: `${etiket} rakamla yazın, örnek 250.000,00` };
  if (okunan.deger < 0 || (!sifirOlur && okunan.deger <= 0)) return { bos: false, hata: `${etiket} sıfırdan büyük olmalı.` };
  return { bos: false, deger: okunan.deger };
}

function oranAl(metin: string | undefined, etiket: string): { bos: true } | { bos: false; deger: number } | { bos: false; hata: string } {
  const okunan = yuzde(metin);
  if (okunan === undefined) return { bos: true };
  if (okunan === null || okunan <= 0) return { bos: false, hata: `${etiket} rakamla yazın, örnek 6 ya da 6,5` };
  return { bos: false, deger: okunan };
}

export interface FaizDonemGirdisi {
  gun: string;
  oran: string;
}

/** Office tariff cells. Blank means the table has not been entered. The case form does not carry these. */
export interface ResmiGirdi {
  aautMaktu?: string;
  aautOran?: string;
  arbAsgari?: string;
  arbOran?: string;
  blkTaban?: string;
  blkSaat?: string;
  gz6183?: string;
  gzVuk?: string;
  gz5510?: string;
  infazOran?: string;
  asgariBrut?: string;
  kidemTavan?: string;
  yasalGun?: string;
  yasalOran?: string;
  ticariGun?: string;
  ticariOran?: string;
  ttkGun?: string;
  ttkOran?: string;
  /** Every yürürlük row the lawyer typed. No sample rates are stored here. */
  yasalSatirlar?: readonly FaizDonemGirdisi[];
  ticariSatirlar?: readonly FaizDonemGirdisi[];
  ttkSatirlar?: readonly FaizDonemGirdisi[];
}

/** Rows already on the resmî table. A typed Hesapla row is passed separately and wins. */
export function faizTablosu(tur: string, tablo: ResmiGirdi): FaizDonemGirdisi[] {
  const liste = tur === "ticari" ? tablo.ticariSatirlar : tur === "ttk" ? tablo.ttkSatirlar : tablo.yasalSatirlar;
  const dolu = (liste ?? []).filter((d) => !bos(d.gun) || !bos(d.oran));
  if (dolu.length > 0) return dolu;
  const gun = tur === "ticari" ? tablo.ticariGun : tur === "ttk" ? tablo.ttkGun : tablo.yasalGun;
  const oran = tur === "ticari" ? tablo.ticariOran : tur === "ttk" ? tablo.ttkOran : tablo.yasalOran;
  if (!bos(gun) || !bos(oran)) return [{ gun: gun ?? "", oran: oran ?? "" }];
  return [];
}

function trGun(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
}

function faizHatasi(kod: HesapKodu, p?: Record<string, string>): string {
  if (kod === "oran_oncesi" && p?.tarih) {
    return `İlk yürürlük ${trGun(p.tarih)}. Faiz bu günden önce başlıyorsa daha erken dönemi ekleyin.`;
  }
  return hataMetni(kod);
}

function eksik(parcalar: readonly { bos: boolean; ad: string }[]): string | null {
  const adlar = parcalar.filter((p) => p.bos).map((p) => p.ad);
  if (adlar.length === 0) return null;
  if (adlar.length === 1) return `${adlar[0]} yazın.`;
  const son = adlar[adlar.length - 1];
  return `${adlar.slice(0, -1).join(", ")} ve ${son} yazın.`;
}

function ayYazi(yuzdeAy: number): string {
  const tamKisim = Math.trunc(Math.abs(yuzdeAy) / 100);
  const kirik = String(Math.abs(yuzdeAy) % 100).padStart(2, "0");
  return `${tamKisim},${kirik} ay`;
}

export function hesaplaGoster(
  arac: HesapAraci,
  alan: Record<string, string>,
  tablo: ResmiGirdi = {},
  donemler?: readonly FaizDonemGirdisi[],
): HesapGorunum {
  if (arac === "aaut") {
    const deger = para(hucre(alan, "deger", undefined), "Dava değerini");
    if (deger.bos) return SUS;
    if ("hata" in deger) return ret(deger.hata);
    const maktu = para(hucre(alan, "maktu", tablo.aautMaktu), "Maktu asgari ücreti", true);
    const oran = oranAl(hucre(alan, "oran", tablo.aautOran), "Nispi oranı");
    if ("hata" in maktu) return ret(maktu.hata);
    if ("hata" in oran) return ret(oran.hata);
    const bosTarife = eksik([
      { bos: maktu.bos, ad: "Maktu asgari ücreti" },
      { bos: oran.bos, ad: "nispi oranı" },
    ]);
    if (bosTarife) return ret(bosTarife);
    if (maktu.bos || oran.bos) return SUS;
    const sonuc = aaut(deger.deger, maktu.deger, oran.deger);
    if (!sonuc.ok) return ret(hataMetni(sonuc.kod));
    return goster(tlMetni(sonuc.deger), "Maktu ile nispi tutarın büyüğü", sonuc.adimlar);
  }
  if (arac === "arabuluculuk") {
    const tutar = para(hucre(alan, "tutar", undefined), "Uzlaşılan tutarı");
    if (tutar.bos) return SUS;
    if ("hata" in tutar) return ret(tutar.hata);
    const tarafMetni = hucre(alan, "taraf", undefined);
    const taraf = tam(tarafMetni);
    if (taraf === undefined || taraf === null || taraf < 1) return ret("Taraf sayısını 1 veya daha büyük bir tam sayı yazın.");
    const asgari = para(hucre(alan, "asgari", tablo.arbAsgari), "Asgari ücreti", true);
    const oran = oranAl(hucre(alan, "oran", tablo.arbOran), "Nispi oranı");
    if ("hata" in asgari) return ret(asgari.hata);
    if ("hata" in oran) return ret(oran.hata);
    const bosTarife = eksik([
      { bos: asgari.bos, ad: "Asgari ücreti" },
      { bos: oran.bos, ad: "nispi oranı" },
    ]);
    if (bosTarife) return ret(bosTarife);
    if (asgari.bos || oran.bos) return SUS;
    const sonuc = arabuluculuk(tutar.deger, taraf, asgari.deger, oran.deger);
    if (!sonuc.ok) return ret(hataMetni(sonuc.kod));
    return goster(tlMetni(sonuc.deger.ucret), `${taraf} taraf`, sonuc.adimlar);
  }
  if (arac === "bilirkisi") {
    const sure = saat(hucre(alan, "saat", undefined));
    if (sure === undefined) return SUS;
    if (sure === null || sure <= 0) return ret("Çalışma saatini rakamla yazın, örnek 6 ya da 1,5");
    const taban = para(hucre(alan, "taban", tablo.blkTaban), "Taban ücreti", true);
    const ucret = para(hucre(alan, "saatUcreti", tablo.blkSaat), "Saat ücretini", true);
    if ("hata" in taban) return ret(taban.hata);
    if ("hata" in ucret) return ret(ucret.hata);
    const bosTarife = eksik([
      { bos: taban.bos, ad: "Taban ücreti" },
      { bos: ucret.bos, ad: "saat ücretini" },
    ]);
    if (bosTarife) return ret(bosTarife);
    if (taban.bos || ucret.bos) return SUS;
    const sonuc = bilirkisi(sure, taban.deger, ucret.deger);
    if (!sonuc.ok) return ret(hataMetni(sonuc.kod));
    return goster(tlMetni(sonuc.deger), "Taban ve saat ücreti", sonuc.adimlar);
  }
  if (arac === "gecikme") {
    const ana = para(hucre(alan, "ana", undefined), "Asıl alacağı");
    if (ana.bos) return SUS;
    if ("hata" in ana) return ret(ana.hata);
    const ay = tam(hucre(alan, "ay", undefined));
    if (ay === undefined) return ret("Gecikilen ayı tam sayı yazın.");
    if (ay === null || ay < 1) return ret("Gecikilen ayı 1 veya daha büyük bir tam sayı yazın.");
    const kanun: GecikmeKanunu = alan.kanun === "VUK" || alan.kanun === "5510" ? alan.kanun : "6183";
    const tabloOran = kanun === "VUK" ? tablo.gzVuk : kanun === "5510" ? tablo.gz5510 : tablo.gz6183;
    const oran = oranAl(hucre(alan, "oran", tabloOran), "Aylık oranı");
    if ("hata" in oran) return ret(oran.hata);
    if (oran.bos) return ret("Aylık oranı yazın.");
    const sonuc = gecikmeZammi(ana.deger, ay, kanun, oran.deger);
    if (!sonuc.ok) return ret(hataMetni(sonuc.kod));
    return goster(tlMetni(sonuc.deger), `${kanun} · ${ay} ay`, sonuc.adimlar);
  }
  if (arac === "infaz") {
    const ay = tam(hucre(alan, "ay", undefined));
    if (ay === undefined) return SUS;
    if (ay === null || ay < 1) return ret("Hapis cezasını ay olarak tam sayı yazın.");
    const oran = oranAl(hucre(alan, "oran", tablo.infazOran), "Koşullu salıverilme oranını");
    if ("hata" in oran) return ret(oran.hata);
    if (oran.bos) return ret("Koşullu salıverilme oranını yazın. Oran suçun türüne göre değişir.");
    const sonuc = infaz(ay, oran.deger);
    if (!sonuc.ok) return ret(hataMetni(sonuc.kod));
    return goster(ayYazi(sonuc.deger), "Koşullu salıverilme", sonuc.adimlar);
  }
  if (arac === "asgari") {
    const brut = para(hucre(alan, "brut", undefined), "Aylık brüt ücreti");
    if (brut.bos) return SUS;
    if ("hata" in brut) return ret(brut.hata);
    const asgari = para(hucre(alan, "asgari", tablo.asgariBrut), "Brüt asgari ücreti", true);
    if ("hata" in asgari) return ret(asgari.hata);
    if (asgari.bos) return ret("Brüt asgari ücreti yazın.");
    const tavanMetni = hucre(alan, "tavan", tablo.kidemTavan);
    const tavan = para(tavanMetni, "Kıdem tazminatı tavanını", true);
    if ("hata" in tavan) return ret(tavan.hata);
    const sonuc = asgariUcret(brut.deger, asgari.deger, tavan.bos ? undefined : tavan.deger);
    if (!sonuc.ok) return ret(hataMetni(sonuc.kod));
    const fark = sonuc.deger.fark;
    return goster(tlMetni(fark), fark >= 0 ? "Asgari ücretin üzerinde" : "Asgari ücretin altında", sonuc.adimlar);
  }
  return faizGoster(alan, tablo, donemler);
}

function faizGoster(alan: Record<string, string>, tablo: ResmiGirdi, donemler: readonly FaizDonemGirdisi[] | undefined): HesapGorunum {
  const ana = para(hucre(alan, "ana", undefined), "Anaparayı");
  if (ana.bos) return SUS;
  if ("hata" in ana) return ret(ana.hata);
  if (bos(alan.baslangic) || bos(alan.bitis)) return ret("Başlangıç ve bitiş tarihini yazın.");
  const tur = alan.tur === "ticari" || alan.tur === "ttk" || alan.tur === "elle" ? alan.tur : "yasal";
  const ad = tur === "ticari" ? "Ticari avans faizi" : tur === "ttk" ? "TTK m. 1530 · ticari temerrüt" : "Yasal faiz";
  if (tur === "elle") {
    const oran = oranAl(hucre(alan, "oran", undefined), "Yıllık oranı");
    if ("hata" in oran) return ret(oran.hata);
    if (oran.bos) return ret("Yıllık oranı yazın.");
    const sonuc = faizHesapla(ana.deger, alan.baslangic ?? "", alan.bitis ?? "", [{ a: alan.baslangic ?? "", b: oran.deger }], "Elle oran");
    if (!sonuc.ok) return ret(faizHatasi(sonuc.kod, sonuc.p));
    return goster(tlMetni(sonuc.deger.faiz), `${sonuc.deger.gun} gün · Elle oran`, sonuc.adimlar, tlMetni(sonuc.deger.toplam), "basit faiz · 365 gün");
  }
  const kaynak = donemler === undefined ? faizTablosu(tur, tablo) : donemler;
  const satirlar = kaynak.filter((d) => !bos(d.gun) || !bos(d.oran));
  if (satirlar.length === 0) return ret("Yürürlük gününü ve yıllık oranı yazın. Oran değiştiyse bir dönem daha ekleyin.");
  const okunan = satirlar.map((d) => {
    const oran = oranAl(d.oran, "Yıllık oranı");
    if (bos(d.gun)) return { hata: "Yürürlük gününü yazın." } as const;
    if ("hata" in oran) return { hata: oran.hata } as const;
    if (oran.bos) return { hata: "Yıllık oranı yazın." } as const;
    return { a: d.gun, b: oran.deger };
  });
  const bozuk = okunan.find((s) => "hata" in s);
  if (bozuk && "hata" in bozuk) return ret(bozuk.hata);
  const sonuc = faizHesapla(
    ana.deger,
    alan.baslangic ?? "",
    alan.bitis ?? "",
    okunan.filter((s): s is { a: string; b: number } => "a" in s),
    ad,
  );
  if (!sonuc.ok) return ret(faizHatasi(sonuc.kod, sonuc.p));
  return goster(tlMetni(sonuc.deger.faiz), `${sonuc.deger.gun} gün · ${ad}`, sonuc.adimlar, tlMetni(sonuc.deger.toplam), "basit faiz · 365 gün");
}
