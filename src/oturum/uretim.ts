import { depoTarayici, type TarayiciDepo } from "../google/depo";
import { ortam } from "../google/ortam";
import { driveClaude } from "../google/drive";
import { plugKur } from "../google/plug";
import { sheetsClaude } from "../google/sheets";
import type { OturumKaynagi } from "./oturum";

/** This device's name in the shared app database, made once and kept in browser storage (`kcd2:cihazId`). */
export function cihazIdAl(): string {
  try {
    const var_ = localStorage.getItem("kcd2:cihazId");
    if (var_) return var_;
    const yeni = `c-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem("kcd2:cihazId", yeni);
    return yeni;
  } catch {
    return `c-${Math.random().toString(36).slice(2, 10)}`;
  }
}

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
    cihaz: cihazIdAl(),
    simdi: () => new Date(),
    uuid: () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now())),
    async drive() {
      return ortam() === "claude" ? driveClaude() : null;
    },
    async sheets(dosya) {
      if (ortam() !== "claude") return null;
      const p = await plugKur({ dosya, sheets: { claude: sheetsClaude(), rest: null }, restKod: "giris_yok", claudeModel: null, anahtarModel: null });
      return p.sheets.plug;
    },
  };
}
