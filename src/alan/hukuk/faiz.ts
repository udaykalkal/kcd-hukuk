import { kurusTopla, type Kurus } from "../../cekirdek/para";
import { tarihOku } from "../../cekirdek/tarih";
import { hesapRed, tlMetni, yarimUzak, yuzdeMetni, type HesapSonuc } from "./hesap";

/** One row of a rate table: `a` is the day the rate starts, `b` is yüzde binde. */
export interface FaizSatiri {
  a: string;
  b: number;
}

export interface FaizDonemi {
  baslangic: string;
  bitis: string;
  gun: number;
  oran: number;
  faiz: Kurus;
}

export interface FaizDeger {
  donemler: FaizDonemi[];
  gun: number;
  faiz: Kurus;
  toplam: Kurus;
}

function rata(iso: string): number {
  const yil = Number(iso.slice(0, 4));
  const ay = Number(iso.slice(5, 7));
  const gun = Number(iso.slice(8, 10));
  const kaydir = Math.floor((14 - ay) / 12);
  const y = yil + 4800 - kaydir;
  const m = ay + 12 * kaydir - 3;
  return gun + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

/** Calendar days from `bas` to `bit`. Both are ISO days already checked by `tarihOku`. */
function gunAraligi(bas: string, bit: string): number {
  return rata(bit) - rata(bas);
}

function trTarih(iso: string): string {
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
}

function isoAl(girdi: string | null): string | null {
  if (girdi === null || girdi.trim() === "") return null;
  const okunan = tarihOku(girdi);
  return okunan.ok ? okunan.deger : null;
}

/**
 * Simple interest by rate periods. Each period is rounded once; the total is the sum of those kuruş.
 * A typed rate is one row dated on the start day (`tablo` "Elle oran").
 */
export function faizHesapla(
  ana: Kurus | null,
  baslangic: string | null,
  bitis: string | null,
  oranlar: readonly FaizSatiri[],
  tablo = "Elle oran",
): HesapSonuc<FaizDeger> {
  if (typeof ana !== "number" || !Number.isSafeInteger(ana) || ana <= 0) return hesapRed("tutar_gecersiz");
  const bas = isoAl(baslangic);
  const bit = isoAl(bitis);
  if (bas === null || bit === null) return hesapRed("tarih_gecersiz");
  if (bit <= bas) return hesapRed("tarih_sirasi");
  if (oranlar.length === 0) return hesapRed("resmi_deger_yok", { p: { tablo } });

  const sirali: { a: string; b: number }[] = [];
  for (const satir of oranlar) {
    const gun = isoAl(satir.a);
    if (gun === null) return hesapRed("tarih_gecersiz");
    if (!Number.isSafeInteger(satir.b)) return hesapRed("oran_gecersiz");
    sirali.push({ a: gun, b: satir.b });
  }
  sirali.sort((x, y) => (x.a < y.a ? -1 : x.a > y.a ? 1 : 0));
  const ilk = sirali[0];
  if (!ilk) return hesapRed("resmi_deger_yok", { p: { tablo } });
  if (bas < ilk.a) return hesapRed("oran_oncesi", { p: { tarih: ilk.a } });

  const donemler: FaizDonemi[] = [];
  for (let i = 0; i < sirali.length; i++) {
    const satir = sirali[i];
    const sonraki = sirali[i + 1];
    if (!satir) continue;
    const from = satir.a > bas ? satir.a : bas;
    const to = sonraki && sonraki.a < bit ? sonraki.a : bit;
    if (to <= from) continue;
    const gun = gunAraligi(from, to);
    const faiz = yarimUzak(BigInt(ana) * BigInt(satir.b) * BigInt(gun), 36_500_000n);
    if (faiz === null) return hesapRed("tutar_gecersiz");
    donemler.push({ baslangic: from, bitis: to, gun, oran: satir.b, faiz: faiz as Kurus });
  }

  const faiz = kurusTopla(donemler.map((d) => d.faiz));
  const toplamSayi = ana + faiz;
  if (!Number.isSafeInteger(toplamSayi)) return hesapRed("tutar_gecersiz");
  const deger: FaizDeger = { donemler, gun: gunAraligi(bas, bit), faiz, toplam: toplamSayi as Kurus };
  return {
    ok: true,
    deger,
    adimlar: [
      ...donemler.map(
        (d) => `${trTarih(d.baslangic)} - ${trTarih(d.bitis)}: ${d.gun} gün × ${yuzdeMetni(d.oran)} = ${tlMetni(d.faiz)}.`,
      ),
      `${deger.gun} gün. Faiz ${tlMetni(faiz)}. Toplam ${tlMetni(deger.toplam)}.`,
    ],
  };
}
