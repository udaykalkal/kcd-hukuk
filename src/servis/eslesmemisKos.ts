import type { HataKodu } from "../cekirdek/hata";
import type { Yanit } from "../cekirdek/yanit";
import type { Oturum } from "../oturum/oturum";
import type { KomutYaniti } from "../oturum/komutKos";
import type { BaglaGirdi } from "../alan/eslesmemis";
import { beklemeSuresi } from "../veri/bekleme";

/** Rows per command. One command costs a handful of Sheets requests whatever its size, but a big one is one long request and one big undo. */
export const PARCA = 20;

export interface EslesmemisKosuOturumu {
  komut(ad: "kayitMuvekkileBagla", girdi: BaglaGirdi): Promise<KomutYaniti>;
  komutNo(): string;
  bekleyenSayisi(): number;
  bekleyenDene(): Promise<void>;
  geriAl(komutId: string): Promise<Yanit>;
}

/** What the run needs from the session, taken from the session itself. */
export function eslesmemisOturumu(o: Oturum): EslesmemisKosuOturumu {
  return { komut: (ad, girdi) => o.komut(ad, girdi), komutNo: () => o.komutNo(), bekleyenSayisi: () => o.al().bekleyen.length, bekleyenDene: () => o.bekleyenDene(), geriAl: (id) => o.geriAl(id) };
}

export interface EslesmemisKosuGirdi {
  oturum: EslesmemisKosuOturumu;
  tur: BaglaGirdi["tur"];
  kayitNolar: readonly string[];
  muvekkil: string;
  dosya?: string;
  /** Asked before every part: true stops the run after the one in hand. */
  durdur(): boolean;
  /** Rows done so far and the total, for "20 / 39". */
  ilerleme(yapilan: number, toplam: number): void;
  bekle(ms: number): Promise<void>;
  azamiDeneme?: number;
}

export interface EslesmemisKosuSonucu {
  toplam: number;
  yazilan: number;
  /** The command ids written, in order; the undo takes them back in reverse. */
  komutlar: string[];
  hatalar: HataKodu[];
  durduruldu: boolean;
  /** The request budget held a part back for good: the run stopped and that part waits on the waiting list. */
  beklemede: boolean;
}

/**
 * Ties the rows in parts of at most `PARCA`, one command at a time, never two at once. A part the request budget holds back goes to the
 * waiting list and the run waits for it as the list does; a refused part is reported and the run stops (the rows already tied stay).
 */
export async function eslesmemisBagla(g: EslesmemisKosuGirdi): Promise<EslesmemisKosuSonucu> {
  const toplam = g.kayitNolar.length;
  const s: EslesmemisKosuSonucu = { toplam, yazilan: 0, komutlar: [], hatalar: [], durduruldu: false, beklemede: false };
  g.ilerleme(0, toplam);
  for (let i = 0; i < toplam; i += PARCA) {
    if (g.durdur()) {
      s.durduruldu = true;
      break;
    }
    const parca = g.kayitNolar.slice(i, i + PARCA);
    const komutId = g.oturum.komutNo();
    const once = g.oturum.bekleyenSayisi();
    const y = await g.oturum.komut("kayitMuvekkileBagla", { komutId, tur: g.tur, kayitNolar: [...parca], muvekkil: g.muvekkil, ...(g.dosya ? { dosya: g.dosya } : {}) });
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

/**
 * "Son bağlamayı geri al": every part of the run undone, the last one first. An undo is a write like any other: when the request budget
 * holds it back it waits on the waiting list and the run waits for it. Stops at the first part that cannot be undone.
 */
export async function eslesmemisGeriAl(oturum: Pick<EslesmemisKosuOturumu, "geriAl" | "bekleyenSayisi" | "bekleyenDene">, komutlar: readonly string[], bekle: (ms: number) => Promise<void> = async () => undefined, azamiDeneme = 5): Promise<{ geriAlinan: number; hata: HataKodu | "bekliyor" | null }> {
  let geriAlinan = 0;
  for (const id of [...komutlar].reverse()) {
    const once = oturum.bekleyenSayisi();
    const y = await oturum.geriAl(id);
    if (y.durum === "reddedildi") return { geriAlinan, hata: y.kod };
    if (y.durum === "bekliyor" || y.durum === "kismen") {
      let deneme = 0;
      while (oturum.bekleyenSayisi() > once && deneme < azamiDeneme) {
        deneme++;
        await bekle(beklemeSuresi(deneme) * 1000);
        await oturum.bekleyenDene();
      }
      if (oturum.bekleyenSayisi() > once) return { geriAlinan, hata: "bekliyor" };
    }
    geriAlinan++;
  }
  return { geriAlinan, hata: null };
}
