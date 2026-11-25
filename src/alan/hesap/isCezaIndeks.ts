import { adliParaTanim } from "./ceza/adliPara";
import { belirlemeTanim } from "./ceza/belirleme";
import { ertelemeTanim } from "./ceza/erteleme";
import { infazTarihleriTanim, mahsupTanim, tekerrurTanim } from "./ceza/infaz";
import { onOdemeTanim } from "./ceza/onOdeme";
import { cezaZamanasimiTanim, davaZamanasimiTanim } from "./ceza/zamanasimi";
import type { HesapTanim } from "./isCezaKit";
import { bruttenNeteTanim, nettenBruteTanim } from "./is/bordro";
import { destekTanim, surekliIsGoremezlikTanim } from "./is/destek";
import { giydirilmisTanim } from "./is/giydirilmis";
import { ihbarTanim } from "./is/ihbar";
import { iseIadeTanim } from "./is/iseIade";
import { izinTanim } from "./is/izin";
import { kidemTanim } from "./is/kidem";
import { fazlaMesaiTanim, haftaTatiliTanim, ubgtTanim } from "./is/mesai";
import { ayrimcilikTanim, kotuNiyetTanim, sendikalTanim } from "./is/ozel";

/** The iş hukuku and ceza calculators, in the order of the index page. */
export const IS_CEZA_HESAPLARI: readonly HesapTanim[] = [
  kidemTanim,
  ihbarTanim,
  fazlaMesaiTanim,
  haftaTatiliTanim,
  ubgtTanim,
  izinTanim,
  giydirilmisTanim,
  bruttenNeteTanim,
  nettenBruteTanim,
  iseIadeTanim,
  kotuNiyetTanim,
  ayrimcilikTanim,
  sendikalTanim,
  destekTanim,
  surekliIsGoremezlikTanim,
  belirlemeTanim,
  adliParaTanim,
  ertelemeTanim,
  davaZamanasimiTanim,
  cezaZamanasimiTanim,
  infazTarihleriTanim,
  mahsupTanim,
  tekerrurTanim,
  onOdemeTanim,
];

export function isCezaHesabi(id: string): HesapTanim | undefined {
  return IS_CEZA_HESAPLARI.find((h) => h.id === id);
}
