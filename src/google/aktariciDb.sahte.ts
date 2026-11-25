import { red, tamam } from "../cekirdek/yanit";
import type { HataKodu } from "../cekirdek/hata";
import { DB_PARTI, type VeritabaniKapisi } from "./aktariciDb";

export interface SahteDbKapisi extends VeritabaniKapisi {
  /** The records written so far, by collection, each by its id (a second write of an id replaces it). */
  readonly kayitlar: Record<string, Map<string, Record<string, unknown>>>;
  /** Every request the door received, in order: what a test asserts about batches and order. */
  readonly istekler: { koleksiyon: string; sayi: number }[];
  /** Calls of `durum`. */
  durumSayisi(): number;
  /** The next `n` writes answer with this error before any succeeds. */
  hataKoy(kod: HataKodu, n?: number, p?: Record<string, string>): void;
  /** What the day's allowance is now. */
  kalan(): number;
}

/** A fake of the relay's door: keeps what is written, counts the day's allowance, and can be told to fail. */
export function dbKapisiSahte(ayar: { sinir?: number; yazilmis?: number; gun?: string; baslangicSayilari?: Record<string, number> } = {}): SahteDbKapisi {
  const sinir = ayar.sinir ?? 20000;
  let yazilanBugun = ayar.yazilmis ?? 0;
  const kayitlar: Record<string, Map<string, Record<string, unknown>>> = {};
  const istekler: { koleksiyon: string; sayi: number }[] = [];
  const hatalar: { kod: HataKodu; p?: Record<string, string> }[] = [];
  let durumN = 0;
  return {
    kayitlar,
    istekler,
    durumSayisi: () => durumN,
    kalan: () => Math.max(0, sinir - yazilanBugun),
    hataKoy(kod, n = 1, p) {
      for (let i = 0; i < n; i++) hatalar.push({ kod, ...(p ? { p } : {}) });
    },
    async aktar(g) {
      istekler.push({ koleksiyon: g.koleksiyon, sayi: g.kayitlar.length });
      const h = hatalar.shift();
      if (h) return h.p ? red(h.kod, h.p) : red(h.kod);
      if (g.kayitlar.length === 0) return red("db_kayit_yok");
      if (g.kayitlar.length > DB_PARTI) return red("db_parti_buyuk");
      const kalan = Math.max(0, sinir - yazilanBugun);
      if (g.kayitlar.length > kalan) return red("db_gunluk_sinir", { kalan: String(kalan) });
      const ad = (kayitlar[g.koleksiyon] ??= new Map());
      for (const k of g.kayitlar) ad.set(String(k.id), JSON.parse(JSON.stringify(k)) as Record<string, unknown>);
      yazilanBugun += g.kayitlar.length;
      return tamam({ yazilan: g.kayitlar.length, kalan: Math.max(0, sinir - yazilanBugun) });
    },
    async durum() {
      durumN++;
      const sayilar: Record<string, number> = { ...(ayar.baslangicSayilari ?? {}) };
      for (const [ad, m] of Object.entries(kayitlar)) sayilar[ad] = m.size;
      return tamam({ sayilar, kota: { gun: ayar.gun ?? "2026-11-25", yazilan: yazilanBugun, kalan: Math.max(0, sinir - yazilanBugun), sinir } });
    },
  };
}
