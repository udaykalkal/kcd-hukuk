import type { Red, Yanit } from "../cekirdek/yanit";
import type { Plan } from "../veri/plan";
import { benimkiniYazPlani, vazgecKontrol, yenidenDenenebilir, type BekleyenDeposu } from "./bekleyen";

export interface BekleyenIslemBaglami {
  bekleyen: BekleyenDeposu;
  calistir(plan: Plan): Promise<Yanit>;
  kim(): string;
  cihaz: string;
  simdi(): Date;
  magazaVar(): boolean;
}

/** What a person can do with the waiting list (K-039…K-043): retry now, give up, write mine over, keep the sheet's. */
export function bekleyenIslemleri(b: BekleyenIslemBaglami) {
  return {
    async bekleyenDene(id?: string): Promise<void> {
      if (!b.magazaVar()) return;
      const simdi = b.simdi().getTime();
      const secili = id ? b.bekleyen.liste().filter((o) => o.id === id) : b.bekleyen.liste().filter((o) => yenidenDenenebilir(o, simdi));
      for (const o of secili) await b.calistir(o.plan);
    },

    async bekleyenVazgec(idler: string[], onay: boolean): Promise<Red | null> {
      const r = vazgecKontrol(b.bekleyen.liste(), idler, onay, b.kim(), b.cihaz);
      if ("kod" in r) return { kod: r.kod };
      for (const o of r.ogeler) await b.bekleyen.sil(o.id);
      return null;
    },

    async benimkiniYaz(id: string): Promise<Yanit | Red> {
      const o = b.bekleyen.liste().find((x) => x.id === id);
      const r = benimkiniYazPlani(o, b.kim(), b.cihaz, `${id}~benim`, b.simdi().toISOString());
      if ("kod" in r) return { kod: r.kod };
      const y = await b.calistir(r.plan);
      if (y.durum === "yazildi") await b.bekleyen.sil(id);
      return y;
    },

    async tablodakiniKoru(id: string): Promise<Red | null> {
      const o = b.bekleyen.liste().find((x) => x.id === id);
      if (!o) return { kod: "kayit_yok" };
      if (o.kim !== b.kim() || o.cihaz !== b.cihaz) return { kod: "baskasinin" };
      if (o.durum !== "cakisma") return { kod: "cakisma_degil" };
      await b.bekleyen.sil(id);
      return null;
    },
  };
}
