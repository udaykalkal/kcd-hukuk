import type { HataKodu } from "../cekirdek/hata";
import type { Duzeltme, YazimTuru } from "../alan/yazim";
import type { KomutYaniti } from "../oturum/komutKos";
import type { YazimDuzeltGirdi } from "../oturum/yazimKomut";
import { beklemeSuresi } from "../veri/bekleme";

/** What the run needs from the session. */
export interface YazimKosuOturumu {
  komut(ad: "yazimDuzelt", girdi: YazimDuzeltGirdi): Promise<KomutYaniti>;
  komutNo(): string;
  /** Changes on the waiting list now. */
  bekleyenSayisi(): number;
  bekleyenDene(): Promise<void>;
}

export interface YazimKosuGirdi {
  oturum: YazimKosuOturumu;
  secilen: readonly Duzeltme[];
  /** Asked before every command: true stops the run after the one in hand. */
  durdur(): boolean;
  /** Corrections done so far and the total, for "12 / 240". */
  ilerleme(yapilan: number, toplam: number): void;
  /** Waits; the page gives a timer, a test gives nothing. */
  bekle(ms: number): Promise<void>;
  /** How many times a waiting write is given another chance before the run stops (default 5). */
  azamiDeneme?: number;
}

export interface YazimKosuHatasi {
  tur: YazimTuru;
  kayitNo: string;
  kod: HataKodu | "cakisma" | "bekliyor";
}

export interface YazimKosuSonucu {
  toplam: number;
  yazilan: number;
  /** Already in the corrected form when its turn came: nothing was written. */
  atlanan: number;
  hatalar: YazimKosuHatasi[];
  durduruldu: boolean;
  /** The request budget held a write back for good: the run stopped and the write waits on the waiting list. */
  beklemede: boolean;
}

/** The corrections of one record, in the order the list showed them. */
function kayitlaGrupla(secilen: readonly Duzeltme[]): { tur: YazimTuru; kayitNo: string; alanlar: string[]; sayi: number }[] {
  const s = new Map<string, { tur: YazimTuru; kayitNo: string; alanlar: string[]; sayi: number }>();
  for (const d of secilen) {
    const k = `${d.tur}\u0000${d.kayitNo}`;
    const g = s.get(k) ?? { tur: d.tur, kayitNo: d.kayitNo, alanlar: [], sayi: 0 };
    if (!g.alanlar.includes(d.alan)) g.alanlar.push(d.alan);
    g.sayi++;
    s.set(k, g);
  }
  return [...s.values()];
}

/**
 * Applies the ticked corrections, one record at a time through the one command `yazimDuzelt`, and never two commands at once.
 * A write the request budget holds back goes to the waiting list; the run waits for it as the list does (2, 4, 8 … seconds)
 * and stops, saying so, when it still waits after the last chance. A refused write is reported and the run goes on.
 */
export async function yazimKos(g: YazimKosuGirdi): Promise<YazimKosuSonucu> {
  const gruplar = kayitlaGrupla(g.secilen);
  const toplam = g.secilen.length;
  const sonuc: YazimKosuSonucu = { toplam, yazilan: 0, atlanan: 0, hatalar: [], durduruldu: false, beklemede: false };
  let yapilan = 0;
  g.ilerleme(0, toplam);
  for (const k of gruplar) {
    if (g.durdur()) {
      sonuc.durduruldu = true;
      break;
    }
    const once = g.oturum.bekleyenSayisi();
    const y = await g.oturum.komut("yazimDuzelt", { komutId: g.oturum.komutNo(), tur: k.tur, kayitNo: k.kayitNo, alanlar: k.alanlar });
    let durum = y.yanit.durum;
    if (durum === "bekliyor" || durum === "kismen") {
      let deneme = 0;
      while (g.oturum.bekleyenSayisi() > once && deneme < (g.azamiDeneme ?? 5)) {
        deneme++;
        await g.bekle(beklemeSuresi(deneme) * 1000);
        await g.oturum.bekleyenDene();
      }
      if (g.oturum.bekleyenSayisi() > once) {
        sonuc.beklemede = true;
        sonuc.hatalar.push({ tur: k.tur, kayitNo: k.kayitNo, kod: "bekliyor" });
        break;
      }
      durum = "yazildi";
    }
    if (durum === "yazildi") sonuc.yazilan += k.sayi;
    else if (durum === "cakisma") sonuc.hatalar.push({ tur: k.tur, kayitNo: k.kayitNo, kod: "cakisma" });
    else if (y.yanit.durum === "reddedildi" && y.yanit.kod === "degisiklik_yok") sonuc.atlanan += k.sayi;
    else if (y.yanit.durum === "reddedildi") sonuc.hatalar.push({ tur: k.tur, kayitNo: k.kayitNo, kod: y.yanit.kod });
    yapilan += k.sayi;
    g.ilerleme(yapilan, toplam);
  }
  return sonuc;
}
