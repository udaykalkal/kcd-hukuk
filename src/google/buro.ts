/**
 * The page's side of "Büro ekle" (hizmet/aktarici/buroKur.mjs). The yönetici's alone: the relay asks Google about every
 * calendar and folder before it binds one, and says whether the office account may write it.
 */
import { hataKoduMu } from "../cekirdek/hata";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { Getir, GetirYanit } from "./oauth";
import { hataCevir } from "./sheetsDb";

/** What Google answered about a pasted calendar or folder. */
export interface BuroBaglanan {
  ad: string;
  yazilir: boolean;
}

export type BuroKlasorTuru = "muvekkil" | "sablon";

/** An empty calendar or folder leaves that place as it is. */
export interface BuroKaydi {
  yeni: boolean;
  kod: string;
  ad: string;
  renk: string;
  durusma?: string;
  gorev?: string;
  muvekkil?: string;
  sablon?: string;
  klasorYazma: boolean;
  /** Short names of the people who also work in this büro. */
  kisiler?: string[];
}

export interface BuroKapisi {
  takvimDene(takvim: string): Promise<Sonuc<BuroBaglanan>>;
  klasorDene(adres: string, tur: BuroKlasorTuru, kod: string): Promise<Sonuc<BuroBaglanan>>;
  /** `notlar`: places bound read-only, as `durusma_salt_okunur`. */
  kaydet(g: BuroKaydi): Promise<Sonuc<{ kod: string; notlar: string[] }>>;
  anahtar(g: { kod: string; kapali?: boolean; klasorYazma?: boolean }): Promise<Sonuc<null>>;
}

type Govde = Record<string, unknown>;

export function buroAktarici(getir: Getir, kok = ""): BuroKapisi {
  async function cagir(govde: object): Promise<Sonuc<Govde>> {
    let y: GetirYanit;
    try {
      y = await getir(`${kok}/aktarici/buro`, { method: "post", headers: { "content-type": "application/json" }, body: JSON.stringify(govde) });
    } catch {
      return red("baglanti_yok");
    }
    let g: Govde | null = null;
    try {
      g = (await y.json()) as Govde | null;
    } catch {
      g = null;
    }
    if (y.status === 200 && g?.["ok"] === true) return tamam(g);
    const kod = String(g?.["kod"] ?? "");
    // the büro's own refusals keep their code and say which box they are about
    if (kod.startsWith("buro_") && hataKoduMu(kod)) return red(kod, typeof g?.["neden"] === "string" ? { neden: g["neden"] } : undefined);
    const genel = hataCevir(y.status, g);
    return !genel.ok && genel.kod === "baglanti_yok" && hataKoduMu(kod) ? red(kod) : genel;
  }
  const baglanan = (s: Sonuc<Govde>): Sonuc<BuroBaglanan> => (s.ok ? tamam({ ad: String(s.deger["ad"] ?? ""), yazilir: s.deger["yazilir"] === true }) : s);
  return {
    takvimDene: async (takvim) => baglanan(await cagir({ is: "takvim-dene", takvim })),
    klasorDene: async (adres, tur, kod) => baglanan(await cagir({ is: "klasor-dene", adres, tur, kod })),
    async kaydet(g) {
      const s = await cagir({ is: "kaydet", ...g });
      return s.ok ? tamam({ kod: String(s.deger["kod"] ?? ""), notlar: Array.isArray(s.deger["notlar"]) ? (s.deger["notlar"] as string[]) : [] }) : s;
    },
    async anahtar(g) {
      const s = await cagir({ is: "anahtar", ...g });
      return s.ok ? tamam(null) : s;
    },
  };
}
