import { depoTarayici, type TarayiciDepo } from "../google/depo";
import { sheetsSahte } from "../google/sheets.sahte";
import type { SheetsPlug } from "../google/sheets";
import type { OturumKaynagi } from "./oturum";
import { cihazIdAl } from "./uretim";
import { SAHTE_DOSYA, sahteOfisKur } from "./sahteOfis";

function tarayici(): TarayiciDepo | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

const bekle = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * The source of the FAKE build only (`vite build --mode sahte`): a made-up office behind fake Sheets, with the
 * device's real browser storage, so a reload keeps the pointer and the person. The published page never contains
 * this file (docs/MIMARI.md §11). The address controls the weather, for the browser journeys:
 * `?sahte=ulasilamaz` Google down · `kaynakYok` nobody can serve Sheets · `haric:gelir` a file Google cannot find ·
 * `yavas` every read waits 300 ms.
 */
export function sahteKaynak(arama: string): OturumKaynagi {
  const secenek = (new URLSearchParams(arama).get("sahte") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const haric = secenek.filter((x) => x.startsWith("haric:")).map((x) => SAHTE_DOSYA[x.slice(6)] ?? "");
  const f = sheetsSahte();
  sahteOfisKur(f, haric);
  if (secenek.includes("ulasilamaz")) f.hataVer("baglanti_yok", 100_000);
  const yavas = secenek.includes("yavas");
  const plug: SheetsPlug = yavas
    ? {
        ...f,
        bilgi: async (d) => {
          await bekle(300);
          return f.bilgi(d);
        },
        okuCok: async (d, a) => {
          await bekle(300);
          return f.okuCok(d, a);
        },
      }
    : f;
  return {
    depo: depoTarayici(tarayici),
    cihaz: cihazIdAl(),
    simdi: () => new Date(),
    uuid: () => crypto.randomUUID(),
    sheets: async () => (secenek.includes("kaynakYok") ? null : plug),
  };
}
