import { kurusOku, type Kurus } from "../../cekirdek/para";
import { bilirkisiTarifesiOku, type BilirkisiOku } from "../hukuk/bilirkisiTarife";
import { asgariUcret, bilirkisi, tlMetni, type HesapKodu } from "../hukuk/hesap";

/**
 * The two calculators of the Hesapla page (`bilirkisi`, `asgari`) as one function over the table texts they are given.
 * Moved here from `servis/hesapla.ts` (release 2.20, 20-K-03) so that the core can calculate them; `hesaplaGoster` there
 * still has the same name and arguments.
 */
export type HesapAraci = "bilirkisi" | "asgari";

/** The office tariff cells as the form shows them (text). */
export interface HesTablo {
  blkTaban?: string;
  blkSaat?: string;
  asgariBrut?: string;
  kidemTavan?: string;
}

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
  const sonuc: HesapGorunum = { ok: true, metin: "", buyuk, alt, adimlar };
  if (ikinci !== undefined) sonuc.ikinci = ikinci;
  if (ikinciAlt !== undefined) sonuc.ikinciAlt = ikinciAlt;
  return sonuc;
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

function eksik(parcalar: readonly { bos: boolean; ad: string }[]): string | null {
  const adlar = parcalar.filter((p) => p.bos).map((p) => p.ad);
  if (adlar.length === 0) return null;
  if (adlar.length === 1) return `${adlar[0]} yazın.`;
  const son = adlar[adlar.length - 1];
  return `${adlar.slice(0, -1).join(", ")} ve ${son} yazın.`;
}

export function hesaplaSayfa(arac: HesapAraci, alan: Record<string, string>, tablo: HesTablo, bilirkisiOku: BilirkisiOku): HesapGorunum {
  if (arac === "bilirkisi") {
    if (alan.mod === "resmi") return bilirkisiTarifesiOku(alan, bilirkisiOku);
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
    return goster(tlMetni(sonuc.deger), "Taban ve saat ücreti", [...sonuc.adimlar, "Özel çalışma tahmini."]);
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
    return goster(tlMetni(fark), fark === 0 ? "Asgari ücrete eşit" : fark > 0 ? "Asgari ücretin üzerinde" : "Asgari ücretin altında", sonuc.adimlar);
  }
  return SUS;
}
