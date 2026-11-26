import type { HataKodu } from "../cekirdek/hata";
import type { Yanit } from "../cekirdek/yanit";
import type { Oturum } from "../oturum/oturum";
import type { KomutYaniti } from "../oturum/komutKos";
import { beklemeSuresi } from "../veri/bekleme";
import { PARCA, eslesmemisGeriAl } from "./eslesmemisKos";

export interface GorevTemizleOturumu {
  komut(ad: "gorevleriDuzenle", girdi: { komutId: string; gorevler: string[]; tamamla?: string[] }): Promise<KomutYaniti>;
  komutNo(): string;
  bekleyenSayisi(): number;
  bekleyenDene(): Promise<void>;
  geriAl(komutId: string): Promise<Yanit>;
}

/** What the run needs from the session, taken from the session itself. */
export function gorevTemizleOturumu(o: Oturum): GorevTemizleOturumu {
  return { komut: (ad, girdi) => o.komut(ad, girdi), komutNo: () => o.komutNo(), bekleyenSayisi: () => o.al().bekleyen.length, bekleyenDene: () => o.bekleyenDene(), geriAl: (id) => o.geriAl(id) };
}

export interface GorevTemizleGirdi {
  oturum: GorevTemizleOturumu;
  gorevler: readonly string[];
  /** Among them, the rows also marked "Tamamlandı". */
  tamamla: ReadonlySet<string>;
  durdur(): boolean;
  ilerleme(yapilan: number, toplam: number): void;
  bekle(ms: number): Promise<void>;
  azamiDeneme?: number;
}

export interface GorevTemizleSonucu {
  toplam: number;
  yazilan: number;
  /** The command ids written, in order; the undo takes them back in reverse. */
  komutlar: string[];
  hatalar: HataKodu[];
  durduruldu: boolean;
  beklemede: boolean;
}

/**
 * Cleans the ticked görev in parts of at most `PARCA`, one command at a time, never two at once. The same rules as the tie run: a part the
 * request budget holds back waits on the waiting list, a refused part stops the run and the rows already done stay. No row is deleted.
 */
export async function gorevleriTemizle(g: GorevTemizleGirdi): Promise<GorevTemizleSonucu> {
  const toplam = g.gorevler.length;
  const s: GorevTemizleSonucu = { toplam, yazilan: 0, komutlar: [], hatalar: [], durduruldu: false, beklemede: false };
  g.ilerleme(0, toplam);
  for (let i = 0; i < toplam; i += PARCA) {
    if (g.durdur()) {
      s.durduruldu = true;
      break;
    }
    const parca = g.gorevler.slice(i, i + PARCA);
    const komutId = g.oturum.komutNo();
    const once = g.oturum.bekleyenSayisi();
    const tamamla = parca.filter((n) => g.tamamla.has(n));
    const y = await g.oturum.komut("gorevleriDuzenle", { komutId, gorevler: [...parca], ...(tamamla.length > 0 ? { tamamla } : {}) });
    let durum = y.yanit.durum;
    if (durum === "bekliyor" || durum === "kismen") {
      let deneme = 0;
      while (g.oturum.bekleyenSayisi() > once && deneme < (g.azamiDeneme ?? 5)) {
        deneme++;
        await g.bekle(beklemeSuresi(deneme) * 1000);
        await g.oturum.bekleyenDene();
      }
      if (g.oturum.bekleyenSayisi() > once) {
        s.beklemede = true;
        break;
      }
      durum = "yazildi";
    }
    if (durum === "yazildi") {
      s.yazilan += parca.length;
      s.komutlar.push(komutId);
    } else if (y.yanit.durum === "reddedildi" && y.yanit.kod === "degisiklik_yok") s.yazilan += parca.length;
    else {
      s.hatalar.push(y.yanit.durum === "reddedildi" ? y.yanit.kod : "baglanti_yok");
      break;
    }
    g.ilerleme(Math.min(i + PARCA, toplam), toplam);
  }
  return s;
}

/** "Geri al": every part of the run undone, the last one first (the same walk as the tie run's undo). */
export const gorevTemizleGeriAl = eslesmemisGeriAl;
