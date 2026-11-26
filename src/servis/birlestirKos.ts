import type { HataKodu } from "../cekirdek/hata";
import type { Yanit } from "../cekirdek/yanit";
import type { MuvekkilBirlestirGirdi } from "../alan/muvekkil";
import type { DosyaBirlestirGirdi } from "../alan/dosya/birlestirKomut";
import { BIRLESTIRME_PARCASI } from "../alan/muvekkil";
import { birlestirmeBitti } from "../oturum/birlestirVeri";
import type { KomutYaniti } from "../oturum/komutKos";
import type { Oturum } from "../oturum/oturum";
import { beklemeSuresi } from "../veri/bekleme";

export { eslesmemisGeriAl as birlestirGeriAl } from "./eslesmemisKos";

export interface BirlestirKosOturumu {
  komut(ad: "muvekkilleriBirlestir", girdi: MuvekkilBirlestirGirdi): Promise<KomutYaniti>;
  komut(ad: "dosyalariBirlestir", girdi: DosyaBirlestirGirdi): Promise<KomutYaniti>;
  komutNo(): string;
  bekleyenSayisi(): number;
  bekleyenDene(): Promise<void>;
  geriAl(komutId: string): Promise<Yanit>;
  /** The going record already carries DURUM Birleştirildi in the store as it is now. */
  bitti(giden: string): boolean;
}

export function birlestirOturumu(o: Oturum): BirlestirKosOturumu {
  return { komut: (ad, girdi) => o.komut(ad, girdi), komutNo: () => o.komutNo(), bekleyenSayisi: () => o.al().bekleyen.length, bekleyenDene: () => o.bekleyenDene(), geriAl: (id) => o.geriAl(id), bitti: (giden) => birlestirmeBitti(o.al().magaza, giden) };
}

export interface BirlestirKosuGirdi {
  oturum: BirlestirKosOturumu;
  /** What is merged: clients (the default) or dosyalar. A dosya merge has no `alanlar` or `onay`. */
  tur?: "muvekkil" | "dosya";
  kalan: string;
  giden: string;
  alanlar?: readonly string[];
  onay?: boolean;
  /** The rows that will move, from the preview: only to know how many commands to expect (the run ends when the going record says so). */
  satirSayisi: number;
  durdur(): boolean;
  /** Commands done and the number expected, for "2 / 3". */
  ilerleme(yapilan: number, toplam: number): void;
  bekle(ms: number): Promise<void>;
  azamiDeneme?: number;
}

export interface BirlestirKosuSonucu {
  /** The command ids written, in order: one undo takes them all back, the last first. */
  komutlar: string[];
  tamam: boolean;
  /** The refusal or failure that stopped the run, with its words' values. */
  hata: { kod: HataKodu; p?: Record<string, string> } | null;
  durduruldu: boolean;
  beklemede: boolean;
}

/**
 * Merges clients or dosyalar in parts: each command moves at most `BIRLESTIRME_PARCASI` rows, one after the other, never two at once, until the going
 * record says Birleştirildi. A part the request budget holds back goes to the waiting list and the run waits for it; a refusal stops
 * the run (the parts already written stay, the two clients both still work, and the undo takes them back).
 */
export async function birlestirKos(g: BirlestirKosuGirdi): Promise<BirlestirKosuSonucu> {
  const beklenen = Math.max(1, Math.ceil(g.satirSayisi / BIRLESTIRME_PARCASI));
  const s: BirlestirKosuSonucu = { komutlar: [], tamam: false, hata: null, durduruldu: false, beklemede: false };
  g.ilerleme(0, beklenen);
  // a few more rounds than expected: rows another device added meanwhile are moved too
  for (let tur = 0; tur < beklenen + 3; tur++) {
    if (g.durdur()) {
      s.durduruldu = true;
      return s;
    }
    const komutId = g.oturum.komutNo();
    const once = g.oturum.bekleyenSayisi();
    const y = g.tur === "dosya"
      ? await g.oturum.komut("dosyalariBirlestir", { komutId, kalan: g.kalan, giden: g.giden })
      : await g.oturum.komut("muvekkilleriBirlestir", { komutId, kalan: g.kalan, giden: g.giden, ...(g.alanlar ? { alanlar: g.alanlar } : {}), ...(g.onay ? { onay: true } : {}) });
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
        return s;
      }
      durum = "yazildi";
    }
    if (durum !== "yazildi") {
      s.hata = y.yanit.durum === "reddedildi" ? { kod: y.yanit.kod, ...(y.yanit.p ? { p: y.yanit.p } : {}) } : { kod: y.yanit.durum === "cakisma" ? "cakisma" : "baglanti_yok" };
      return s;
    }
    s.komutlar.push(komutId);
    g.ilerleme(Math.min(s.komutlar.length, beklenen), beklenen);
    if (g.oturum.bitti(g.giden)) {
      s.tamam = true;
      return s;
    }
  }
  s.hata = { kod: "liste_degisti" };
  return s;
}
