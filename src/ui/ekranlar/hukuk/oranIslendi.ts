import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import type { OranGetir } from "../../../servis/resmiOran";
import { oranTamiYaz } from "../../app/oranKontrol";
import { donemOnerileri, kararListesi } from "./kararListesi";
import { oneriIslendi, oranTamOku } from "./oranIstemci";

/**
 * A person wrote rows of `tablo` by hand (the table editor): every proposal for those periods, whatever figure it proposed, is
 * decided. `gorunum` is the view from BEFORE the write (the proposals are still in it); `satirlar` are the rows' own keys (a rate:
 * the ISO day). Nothing is written to a table here; a relay that does not answer changes nothing (the figure in the table still hides
 * a proposal that holds the same figure).
 */
export async function elleYazildi(getir: OranGetir, gorunum: readonly TabloGorunumu[], tablo: string, satirlar: readonly string[]): Promise<void> {
  const tam = await oranTamOku(getir);
  if (!tam) return;
  const liste = kararListesi(tam, gorunum);
  const anahtarlar = [...new Set(satirlar.flatMap((a) => donemOnerileri(liste, tablo, a)))];
  oranTamiYaz((await oneriIslendi(getir, anahtarlar)) ?? tam);
}
