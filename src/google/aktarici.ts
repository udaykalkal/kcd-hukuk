import { tamam } from "../cekirdek/yanit";
import type { Getir } from "./oauth";
import type { SheetsPlug } from "./sheets";
import { sheetsRest } from "./sheets.rest";

/**
 * The relay (docs/KARARLAR.md Y-48): the page is served by a small program that holds the office Google access and
 * passes the page's Google requests on. The page holds no token, no client id and no key. Nothing is typed by a lawyer.
 */
export const AKTARICI_YOLU = "/aktarici";

export interface AktariciDurumu {
  /** The office account has approved Google access on the relay. */
  giris: boolean;
  /** The connection file the relay is set up for, so nobody pastes an id. */
  baglanti: string | null;
  /** The e-mail of the person signed in at the relay with Google, or null. */
  kisi: string | null;
}

/** Is this page served by a relay? Anything but a clear yes is "no": a plain static host answers with the page or a 404. */
export async function aktariciDurumu(getir: Getir, kok = ""): Promise<AktariciDurumu | null> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/durum`, { method: "get", headers: {} });
    if (y.status !== 200) return null;
    const g = (await y.json()) as { aktarici?: unknown; giris?: unknown; baglanti?: unknown; kisi?: unknown } | null;
    if (!g || g.aktarici !== true) return null;
    return { giris: g.giris === true, baglanti: typeof g.baglanti === "string" && g.baglanti ? g.baglanti : null, kisi: typeof g.kisi === "string" && g.kisi ? g.kisi : null };
  } catch {
    return null;
  }
}

/** The Sheets plug through the relay: the same REST calls, sent to the relay, which adds the office access itself. */
export function sheetsAktarici(getir: Getir, kok = ""): SheetsPlug {
  return sheetsRest(async () => tamam("aktarici"), getir, `${kok}${AKTARICI_YOLU}/sheets/v4/spreadsheets`);
}
