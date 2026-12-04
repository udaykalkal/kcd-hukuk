import type { HataKodu } from "../cekirdek/hata";
import type { BelgeOgesi, Oturum } from "../oturum/oturum";

/** How many sub-folders one case folder is walked through, how deep, and how many are asked at the same time. */
const KLASOR_AZAMI = 60;
const DERINLIK_AZAMI = 6;
const BIRLIKTE = 6;

export interface KlasorDali extends BelgeOgesi {
  /** A listed sub-folder's own items; absent on a file and on a folder that was not looked into. */
  cocuklar?: KlasorDali[];
}

export type KlasorTaramasi =
  | { ok: true; ogeler: KlasorDali[]; /** Sub-folders that were not looked into (past the limits, or the listing failed): the screens say so. */ listelenmeyen: number }
  | { ok: false; hata: { kod: HataKodu; p?: Record<string, string> } };

/**
 * The whole folder of a case, level by level: names and dates only, never a document's content. A folder is listed once even
 * when it is met twice.
 */
export async function klasorTara(oturum: Pick<Oturum, "belgeListesi">, klasor: string): Promise<KlasorTaramasi> {
  const ust = await oturum.belgeListesi(klasor);
  if (!ust.ok) return { ok: false, hata: ust.p ? { kod: ust.kod, p: ust.p } : { kod: ust.kod } };
  const gorulen = new Set([klasor]);
  const yeni = (liste: readonly BelgeOgesi[]): KlasorDali[] => liste.filter((o) => !gorulen.has(o.id) && !!gorulen.add(o.id)).map((o) => ({ ...o }));
  const ogeler = yeni(ust.deger.ogeler);
  let seviye = ogeler.filter((o) => o.tur === "klasor");
  let sorulan = 0;
  let listelenmeyen = 0;
  for (let derinlik = 1; seviye.length > 0; derinlik++) {
    const alinacak = derinlik > DERINLIK_AZAMI ? [] : seviye.slice(0, KLASOR_AZAMI - sorulan);
    listelenmeyen += seviye.length - alinacak.length;
    sorulan += alinacak.length;
    const alt: KlasorDali[] = [];
    for (let i = 0; i < alinacak.length; i += BIRLIKTE) {
      const kume = alinacak.slice(i, i + BIRLIKTE);
      const yanitlar = await Promise.all(kume.map((k) => oturum.belgeListesi(k.id)));
      yanitlar.forEach((y, n) => {
        const dal = kume[n]!;
        if (!y.ok) { listelenmeyen++; return; }
        dal.cocuklar = yeni(y.deger.ogeler);
        alt.push(...dal.cocuklar.filter((o) => o.tur === "klasor"));
      });
    }
    seviye = alt;
  }
  return { ok: true, ogeler, listelenmeyen };
}

/** The files of a walked folder, the upper levels first. */
export function dalDosyalari(ogeler: readonly KlasorDali[]): BelgeOgesi[] {
  const dosyalar: BelgeOgesi[] = [];
  let seviye: readonly KlasorDali[] = ogeler;
  while (seviye.length > 0) {
    dosyalar.push(...seviye.filter((o) => o.tur === "dosya").map(({ cocuklar: _c, ...o }) => o));
    seviye = seviye.flatMap((o) => o.cocuklar ?? []);
  }
  return dosyalar;
}
