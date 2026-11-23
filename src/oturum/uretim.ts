import { depoTarayici, type TarayiciDepo } from "../google/depo";
import { ortam } from "../google/ortam";
import { plugKur } from "../google/plug";
import { sheetsClaude } from "../google/sheets";
import type { OturumKaynagi } from "./oturum";

function tarayici(): TarayiciDepo | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * What the real page gives the session. Sheets comes from the Claude connectors when the page is open inside Claude.
 * The Google sign-in source joins here when its sign-in screen exists; until then the local page answers
 * "Google girişi yapılmadı" instead of showing anything.
 */
export function uretimKaynagi(): OturumKaynagi {
  return {
    depo: depoTarayici(tarayici),
    simdi: () => new Date(),
    uuid: () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now())),
    async sheets(dosya) {
      if (ortam() !== "claude") return null;
      const p = await plugKur({ dosya, sheets: { claude: sheetsClaude(), rest: null }, restKod: "giris_yok", claudeModel: null, anahtarModel: null });
      return p.sheets.plug;
    },
  };
}
