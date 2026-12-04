/**
 * The order of the case-law results (2.28). The machine scores how well a decision answers the words (`puan`, 1-100);
 * this adds what a lawyer weighs next: which court said it and how new it is. Nothing is hidden and no score is changed on
 * screen: only the order, and a mark on a Yargıtay chamber that no longer exists.
 */

export interface SiralanacakKarar {
  mahkeme: string;
  kaynak?: string;
  /** ISO day, "" when the decision carries none. */
  tarih: string;
  puan?: number;
}

export type EmsalSirasi = "ilgili" | "yeni";

const kucuk = (s: string): string => s.toLocaleLowerCase("tr");

/** 5 Anayasa Mahkemesi and İBK · 4 general boards · 3 Yargıtay and Danıştay chambers · 2 regional courts · 1 the rest. */
export function mahkemeDuzeyi(k: Pick<SiralanacakKarar, "mahkeme" | "kaynak">): 1 | 2 | 3 | 4 | 5 {
  const m = kucuk(k.mahkeme);
  const kaynak = k.kaynak ?? "";
  if (kaynak.startsWith("aym_") || m.includes("anayasa mahkemesi") || /içtiha[dt](ları|ı)?\s*birleştirme/.test(m)) return 5;
  if (/genel kurul|dava daireleri kurulu/.test(m)) return 4;
  if (/bölge (adliye|idare)|\bbam\b/.test(m)) return 2;
  if (kaynak === "yargitay" || kaynak === "danistay" || m.includes("yargıtay") || m.includes("danıştay")) return 3;
  return 1;
}

/** Yargıtay Kanunu m.5: twelve civil and twelve criminal chambers; a higher number is a chamber that has been closed. */
export const YARGITAY_DAIRE_SAYISI = 12;
export const KAPALI_DAIRE_NOTU = "Yargıtay Kanunu m.5: bugün on iki hukuk ve on iki ceza dairesi vardır. Bu daire kapatılmış; işi hangi daireye geçtiğini kontrol edin.";

export function kapaliDaire(k: Pick<SiralanacakKarar, "mahkeme" | "kaynak">): boolean {
  const m = kucuk(k.mahkeme);
  if (/bölge|\bbam\b|danıştay/.test(m)) return false;
  if (k.kaynak !== "yargitay" && !m.includes("yargıtay")) return false;
  const d = /(\d+)\s*\.\s*(hukuk|ceza)\s+dairesi/.exec(m);
  return d !== null && Number(d[1]) > YARGITAY_DAIRE_SAYISI;
}

/** What the court and the age add to the relevance score: small beside it, so a decision about something else never climbs over one about the matter. */
const MAHKEME_EKI = [0, 0, 2, 5, 9, 12] as const;
export function yenilikEki(tarih: string, bugun: string): number {
  const yil = Number(tarih.slice(0, 4));
  if (!yil) return 0;
  const yas = Number(bugun.slice(0, 4)) - yil;
  return yas <= 1 ? 8 : yas <= 3 ? 5 : yas <= 6 ? 3 : yas <= 10 ? 1 : 0;
}

/**
 * The first `adet` of the candidates in the chosen order. "ilgili": relevance, court and age together. "yeni": the same
 * best `adet`, newest first — never an unrelated decision only because it is new.
 */
export function emsalSirala<T extends SiralanacakKarar>(adaylar: readonly T[], g: { sira: EmsalSirasi; bugun: string; adet: number }): T[] {
  const agirlik = adaylar.map((k, i) => ({ k, i, a: (k.puan ?? 100 - i) + MAHKEME_EKI[mahkemeDuzeyi(k)] + yenilikEki(k.tarih, g.bugun) }));
  const enIyi = agirlik.sort((x, y) => y.a - x.a || x.i - y.i).slice(0, g.adet);
  if (g.sira === "yeni") enIyi.sort((x, y) => y.k.tarih.localeCompare(x.k.tarih) || y.a - x.a || x.i - y.i);
  return enIyi.map((x) => x.k);
}
