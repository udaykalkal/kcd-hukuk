import { alanYaz, onerilenAdlar, tara, type TaramaSonucu, type YazimTuru } from "../alan/yazim";
import type { Magaza } from "../oturum/baglan";
import type { Oturum } from "../oturum/oturum";
import type { YazimKosuOturumu } from "./yazimKos";
import { yazimBaglami, yazimKayitlari } from "../oturum/yazimSatir";

export type { Birakilan, Duzeltme, TaramaSonucu, YazimSorusu, YazimTuru } from "../alan/yazim";
export { YAZIM_TUR_ADI, YAZIM_TURLERI } from "../alan/yazim";

const BOS: TaramaSonucu = {
  duzeltmeler: [],
  sorular: [],
  birakilanlar: [],
  turSayisi: { muvekkil: 0, dosya: 0, durusma: 0, gorev: 0, toplanti: 0, not: 0, sure: 0 },
  alanSayisi: {},
  satirSayisi: { muvekkil: 0, dosya: 0, durusma: 0, gorev: 0, toplanti: 0, not: 0, sure: 0 },
};

/** The deviation count over the store the session holds: every proposed correction and every question. Reads only; nothing is written. */
export function yazimTaramasi(m: Magaza | null): TaramaSonucu {
  if (!m || m.durum !== "bagli") return BOS;
  return tara(yazimKayitlari(m).map((k) => k.satir), yazimBaglami(m));
}

/** What a form shows under a field: how the value will be stored (`deger`, when it differs) and the question when the rules cannot decide. Null when the field has no rule. */
export function yazimOnizle(m: Magaza | null, tur: YazimTuru, alan: string, deger: string, dosyaTuru?: string): { deger: string; degisti: boolean; soru?: string; birakildi?: string } | null {
  const ekip = m ? yazimBaglami(m).ekip : [];
  const t = deger.trim();
  if (t === "") return null;
  return alanYaz(tur, alan, t, { ekip }, dosyaTuru);
}

/** The separate names proposed for a name that looks like several people. */
export const yazimAdlari = onerilenAdlar;

/** The kinds of "kept as typed" in the lawyer's words. */
export { BIRAKILDI_ADI } from "../alan/aktarim/toplayici";

/** The fields the list names, in the lawyer's words. */
const ALAN_ADI: Readonly<Record<string, string>> = {
  ad: "Ad / unvan", telefon: "Telefon", eposta: "E-posta", sorumlu: "Sorumlu", yetkili: "Yetkili", tur: "Tür", durum: "Durum",
  muvekkil: "Müvekkil", karsi: "Karşı taraf", merci: "Mahkeme / daire", esas: "Esas no", konu: "Konu", karsiVekil: "Karşı vekil",
  davaci: "Davacı", davali: "Davalı", mahkeme: "Mahkeme", not: "Not", sonuc: "Sonuç", gorev: "Görev", atayan: "Atayan",
  kim: "Yazan", onaylayan: "Onaylayan", tamamlayan: "Tamamlayan",
};
export const yazimAlanAdi = (alan: string): string => ALAN_ADI[alan] ?? alan;

/** What the apply run needs from the session, taken from the session itself. */
export function yazimOturumu(o: Oturum): YazimKosuOturumu {
  return { komut: (ad, girdi) => o.komut(ad, girdi), komutNo: () => o.komutNo(), bekleyenSayisi: () => o.al().bekleyen.length, bekleyenDene: () => o.bekleyenDene() };
}
