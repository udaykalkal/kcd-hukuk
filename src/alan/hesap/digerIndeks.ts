import { sgkRucu } from "./is/sgkRucu";
import { payDevri } from "./ticaret/payDevri";
import { katilmaTanim, degerArtisPayiTanim } from "./aile/katilma";
import { mirasTanim, sakliPayTanim } from "./aile/miras";
import { nafakaTanim } from "./aile/nafaka";
import { verasetTanim } from "./aile/veraset";
import type { HesapTanim } from "./isCezaKit";
import { kiraFarkiTanim } from "./kira/fark";
import { ecrimisilTanim, kiraArtisiTanim, kiraTespitiTanim, tahliyeTanim } from "./kira/kira";
import { degerArtisKazanciTanim, kamulastirmaTanim, tapuHarciTanim } from "./kira/tasinmaz";
import { degerKaybiTanim, kusurTanim, mahrumiyetTanim, sigortaLimitiTanim } from "./tazminat/trafik";
import { cagriTanim, cekSenetTanim, konkordatoTanim, markaPatentTanim, nisapTanim, sermayeGiderTanim, yedekAkceTanim } from "./ticaret/ticaret";
import { gecikmeTanim, idariDavaTanim, vergiCezasiTanim } from "./vergi/vergi";
import { gelirVergisiTanim, kdvTanim, serbestMeslekTanim } from "./vergi/vergiHesap";

/** The aile, kira, tazminat, ticaret and vergi calculators, in the order of the index page. */
export const DIGER_HESAPLAR: readonly HesapTanim[] = [
  sgkRucu,
  payDevri,
  nafakaTanim,
  katilmaTanim,
  degerArtisPayiTanim,
  mirasTanim,
  sakliPayTanim,
  verasetTanim,
  kiraArtisiTanim,
  kiraTespitiTanim,
  kiraFarkiTanim,
  ecrimisilTanim,
  tahliyeTanim,
  tapuHarciTanim,
  degerArtisKazanciTanim,
  kamulastirmaTanim,
  degerKaybiTanim,
  mahrumiyetTanim,
  kusurTanim,
  sigortaLimitiTanim,
  nisapTanim,
  cagriTanim,
  yedekAkceTanim,
  sermayeGiderTanim,
  cekSenetTanim,
  konkordatoTanim,
  markaPatentTanim,
  gecikmeTanim,
  vergiCezasiTanim,
  idariDavaTanim,
  kdvTanim,
  serbestMeslekTanim,
  gelirVergisiTanim,
];

export function digerHesap(id: string): HesapTanim | undefined {
  return DIGER_HESAPLAR.find((h) => h.id === id);
}
