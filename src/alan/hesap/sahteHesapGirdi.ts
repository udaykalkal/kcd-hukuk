import { TARIFE_GUNU_ALAN_ADLARI } from "../hukuk/tarifeGunu";
import type { Girdi } from "./modul";
import type { HesapTanimi } from "./sorguKatalog";

/**
 * One fixed input per calculator for the golden files of release 2.20: the typed fields only (a field the office tables feed
 * is left to the tables; a field the lawyer would type is filled with an invented, valid value). `OZEL` replaces or adds
 * fields where the plain rule cannot give a valid form; `LISTE` holds the rows of the module forms' lists.
 * All figures and days are invented for the tests.
 */
const ERKEN = /^(giris|baslangic|edinme|alisGun|donemBasi|faizBas|vade|ilk|kiraBaslangic|basvuru|kesinlesme|gecici)$/;
const GEC = /^(cikis|bitis|satis|satisGun|sonAy|faizBitis|odeme|hesap|yenileme|davaTarihi|artis|tarih|yeniSuc|kontrol|dava|bildirim|takip|sucTarihi)$/;

function plain(a: HesapTanimi["alanlar"][number]): string | undefined {
  // the day the legal help was completed is left to the calculation day (D-3)
  // the optional tariff-day fields (2.22, R-2) stay empty: the fixture is read on the calculation day, as before
  if (a.tablo || a.istege || a.ad === "yardimGunu" || TARIFE_GUNU_ALAN_ADLARI.has(a.ad)) return undefined;
  if (a.varsayilan !== undefined && a.varsayilan !== "") return a.varsayilan;
  switch (a.tur) {
    case "para": return "100.000,00";
    case "tarih": return ERKEN.test(a.ad) ? "2023-03-15" : GEC.test(a.ad) ? "2026-03-20" : "2025-06-10";
    case "tam": return "3";
    case "sayi": return "6";
    case "yuzde": return "20";
    case "secim": return a.secenekler?.find((s) => s.deger !== "" && s.deger !== "sec")?.deger;
    case "evet": return undefined;
    case "metin": return "deneme";
    case "sure": return "2 yıl";
    case "kesir": return "1/2";
    default: return undefined;
  }
}

const YASAM = Array.from({ length: 70 }, (_, i) => `${20 + i};${Math.max(1, 60 - i)}`).join("\n");

export const OZEL: Record<string, Record<string, string>> = {
  "icra-dosya": { takip: "2025-01-10", hesap: "2026-03-20" },
  "kamu-gecikme": { vade: "2026-01-10", odeme: "2026-03-20" },
  // R-4 (2.22): the wage day of these three is typed, so the golden does not move with the day the button is pressed
  ayrimcilik: { ay: "3", ucretGunu: "2026-03-20" },
  iseiade: { ucretGunu: "2026-03-20" },
  sendikal: { ucretGunu: "2026-03-20" },
  destek: { gelir: "50.000,00", destekOrani: "25", olenYas: "40", destekYas: "35", yasam: YASAM, artis: "10", iskonto: "5" },
  surekliisgoremezlik: { gelir: "50.000,00", maluliyet: "30", yas: "40", yasam: YASAM, artis: "10", iskonto: "5" },
  cezabelirleme: { temel: "5 yıl", alt: "2 yıl", ust: "10 yıl", artirim: "1/6", indirim: "1/6" },
  adliparacezasi: { gun: "100", miktar: "100,00" },
  erteleme: { ceza: "1 yıl", yas: "30", tarih: "2026-09-01" },
  davazamanasimi: { ust: "10 yıl" },
  cezazamanasimi: { ceza: "3 yıl" },
  infaztarihleri: { ceza: "5 yıl" },
  mahsup: { donemler: "12.03.2024 - 20.09.2024", hapis: "3 yıl", evHapsi: "yok" },
  onodeme: { adliPara: "5.000,00" },
  sgkrucu: { yol: "isveren", psd: "400.000,00", zarar: "500.000,00", odeme: "10.000,00", kusur: "20" },
  paydevri: { tur: "senet", alisGun: "2022-01-10", satisGun: "2026-03-20", alis: "500.000,00", satis: "900.000,00", onceEndeks: "1000", sonEndeks: "1500", onceMatrah: "0,00", yilTeyit: "evet" },
  miras: { es: "evet", altsoy: "2" },
  saklipay: { es: "evet", altsoy: "2" },
  veraset: { deger: "5.000.000,00" },
  kirafarki: { donemBasi: "2024-01-01", davaTarihi: "2024-06-01", eskiKira: "10.000,00", yeniKira: "15.000,00", kesinlesme: "2026-02-01", sonAy: "2026-01-01", faizBitis: "2026-03-20" },
  kamulastirma: { baslangic: "2025-03-01", bitis: "2026-03-01" },
  degerartiskazanci: { edinmeBedeli: "1.000.000,00", satisBedeli: "9.000.000,00", endeksEdinme: "100", endeksSatis: "130" },
  degerkaybi: { onarilmis: "70.000,00" },
  katilma: { ve: "40.000,00" },
  yedekakce: { dagitim: "10.000,00" },
  kdv: { t1: "100.000,00" },
  gelirvergisi: { yil: "2026", matrah: "1.000.000,00" },
  ceksenet: { baslangic: "2025-03-01", bitis: "2026-03-01", ana: "100.000,00" },
};
export const LISTE: Record<string, Record<string, string[][]>> = {
  "faiz-kismi": { odemeler: [["2024-06-01", "10.000,00"]] },
  "icra-dosya": { tahsilat: [["2025-12-01", "20.000,00", "once"]] },
  "sira-cetveli": { alacaklilar: [["Banka", "1", "60.000,00"], ["Vergi dairesi", "2", "30.000,00"]] },
};

export function sahteGirdi(h: HesapTanimi): Girdi {
  const alanlar: Record<string, string> = {};
  for (const a of h.alanlar) {
    const v = plain(a);
    if (v !== undefined) alanlar[a.ad] = v;
  }
  Object.assign(alanlar, OZEL[h.id] ?? {});
  return { alanlar, listeler: LISTE[h.id] ?? {} };
}
