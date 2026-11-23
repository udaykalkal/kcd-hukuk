import type { KayitNo } from "../../cekirdek/kayit";
import { baslikNorm } from "../../cekirdek/metin";
import { kurusOku, liraMetni } from "../../cekirdek/para";
import { tarihOku } from "../../cekirdek/tarih";
import type { HataKodu } from "../../cekirdek/hata";
import { red, tamam, type Sonuc, type Yanit } from "../../cekirdek/yanit";
import { CANLI_MASRAF_DEFTERI, MASRAF_DEFTER_ALAN } from "../../sema/masraf";

const KOMUT = "masrafKopya";

export interface MasrafKopya {
  ad: string;
  oku(): string[][];
  yaz(satir: number, sutun: number, deger: string): void;
}

export type MasrafAlan = "tarih" | "gelir" | "gider";

export interface MasrafYazi {
  kayit: string;
  alan: MasrafAlan;
  deger: string;
}

/**
 * Writes one ledger cell on a copy. The live ledger name is refused.
 * The touched cell is re-read first; a difference writes nothing.
 * The cell receives display text, then that text is read back.
 */
export function masrafKopyayaYaz(kopya: MasrafKopya, once: string[][], girdi: MasrafYazi): Yanit<string> {
  if (kopya.ad === CANLI_MASRAF_DEFTERI) return { durum: "reddedildi", kod: "canli_defter" };
  const goster = bicim(girdi.alan, girdi.deger);
  if (!goster.ok) return reddedildi(goster.kod, goster.p);
  const eski = yer(once, girdi.kayit, girdi.alan);
  if (!eski.ok) return reddedildi(eski.kod, eski.p);
  const simdi = yer(kopya.oku(), girdi.kayit, girdi.alan);
  if (!simdi.ok) return reddedildi(simdi.kod, simdi.p);
  if (simdi.deger.hucre !== eski.deger.hucre) {
    return {
      durum: "cakisma",
      komutId: KOMUT,
      cakismalar: [
        {
          ref: { dosya: kopya.ad, sekmeId: 0, kayitNo: girdi.kayit as KayitNo },
          alan: girdi.alan,
          tablodaki: simdi.deger.hucre,
          benimki: eski.deger.hucre,
        },
      ],
    };
  }
  kopya.yaz(simdi.deger.satir, simdi.deger.sutun, goster.deger);
  const sonra = yer(kopya.oku(), girdi.kayit, girdi.alan);
  if (!sonra.ok || sonra.deger.hucre !== goster.deger) return { durum: "reddedildi", kod: "okuma_uyusmaz" };
  return { durum: "yazildi", komutId: KOMUT, deger: goster.deger };
}

function reddedildi(kod: HataKodu, p?: Record<string, string>): Yanit<string> {
  return p ? { durum: "reddedildi", kod, p } : { durum: "reddedildi", kod };
}

function bicim(alan: MasrafAlan, deger: string): Sonuc<string> {
  if (alan === "tarih") {
    const gun = tarihOku(deger);
    if (!gun.ok) return gun;
    const [yil, ay, g] = gun.deger.split("-");
    return tamam(`${g}.${ay}.${yil}`);
  }
  const kurus = kurusOku(deger);
  if (!kurus.ok) return kurus;
  const metin = liraMetni(kurus.deger);
  const geri = kurusOku(metin);
  if (!geri.ok || geri.deger !== kurus.deger || !metin.includes(",")) return red("para_ondalik");
  return tamam(metin);
}

function sutunBul(baslik: readonly string[], alan: string): number {
  const tanim = MASRAF_DEFTER_ALAN.find((a) => a.alan === alan);
  if (!tanim) return -1;
  const adlar = new Set(tanim.basliklar.map((b) => baslikNorm(b)));
  return baslik.findIndex((h) => adlar.has(baslikNorm(h)));
}

function yer(grid: string[][], kayit: string, alan: MasrafAlan): Sonuc<{ satir: number; sutun: number; hucre: string }> {
  const baslik = grid[0] ?? [];
  const kayitSutun = sutunBul(baslik, "kayit");
  const sutun = sutunBul(baslik, alan);
  if (kayitSutun < 0 || sutun < 0) return red("sutun_yok", { sutun: alan });
  const bulunan: number[] = [];
  grid.forEach((satir, i) => {
    if (i > 0 && (satir[kayitSutun] ?? "").trim() === kayit) bulunan.push(i);
  });
  const satir = bulunan.length === 1 ? bulunan[0] : undefined;
  if (satir === undefined) return red("kayit_yok");
  return tamam({ satir, sutun, hucre: grid[satir]?.[sutun] ?? "" });
}
