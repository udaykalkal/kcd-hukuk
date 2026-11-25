import { yaziAnahtari } from "./oneri";
import type { EslesmemisGrup, EslesmemisTur, Kayit, Oneri } from "./tip";
import { tahsilatTutarlari } from "./endeks";
import { trKarsilastir } from "../../cekirdek/sirala";

/** One row that is not tied to a müvekkil, as the lists need it. */
export interface EslesmemisSatir {
  id: string;
  /** The name it was typed with (empty when the cell was empty). */
  etiket: string;
  tarih?: string;
  /** `YYYY-MM`: the month it belongs to (the date's, else the AY column's). */
  donem?: string;
  aciklama?: string;
  /** Money by currency in kuruş: tahsilat net, masraf gider, anlaşma tutar, taksit tutar. */
  tutar: Record<string, number>;
  /** Where the row is in the office's tables: the tab, the sheet row, and a link that opens it. */
  yer?: { sekme: string; satir: number; baglanti?: string };
  /** Money received in a masraf ledger (an avans), by currency. */
  avans?: Record<string, number>;
  dosya?: string;
  oneri?: Oneri;
  /** "Tabloda yazan": the sheet's own words of the row. */
  not?: string;
}

const topla = (a: Record<string, number>, b: Record<string, number>): void => {
  for (const [k, n] of Object.entries(b)) a[k] = (a[k] ?? 0) + n;
};
const buyukluk = (m: Record<string, number>): number => Object.values(m).reduce((t, n) => t + Math.abs(n), 0);

/** The rows grouped by the typed name (folded), the biggest total first: a person decides a name, not a row. */
export function eslesmemisGrupla(satirlar: readonly EslesmemisSatir[]): EslesmemisTur {
  const gruplar = new Map<string, EslesmemisGrup>();
  const toplam: Record<string, number> = {};
  for (const s of satirlar) {
    const anahtar = yaziAnahtari(s.etiket);
    let g = gruplar.get(anahtar);
    if (!g) {
      g = { etiket: s.etiket, satir: 0, toplam: {}, yillar: [], ornekler: [], notlar: [], ...(s.oneri ? { oneri: s.oneri } : {}) };
      gruplar.set(anahtar, g);
    }
    g.satir++;
    topla(g.toplam, s.tutar);
    topla(toplam, s.tutar);
    if (s.avans) {
      g.avans = g.avans ?? {};
      topla(g.avans, s.avans);
    }
    const yil = (s.donem ?? s.tarih)?.slice(0, 4);
    if (yil && /^\d{4}$/.test(yil) && !g.yillar.includes(yil)) g.yillar.push(yil);
    if (g.ornekler.length < 5) g.ornekler.push(s.id);
    if (s.not && g.notlar.length < 3) g.notlar.push(s.not);
  }
  const liste = [...gruplar.values()].map((g) => ({ ...g, yillar: [...g.yillar].sort() }));
  liste.sort((a, b) => buyukluk(b.toplam) - buyukluk(a.toplam) || b.satir - a.satir || trKarsilastir(a.etiket, b.etiket));
  return { satir: satirlar.length, toplam, gruplar: liste };
}

const sayi = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const str = (x: unknown): string | undefined => (typeof x === "string" && x !== "" ? x : undefined);

/** The money of one row of the output, by kind. */
export function satirTutari(kol: string, r: Kayit): { tutar: Record<string, number>; avans?: Record<string, number> } {
  const tutar: Record<string, number> = {};
  if (kol === "tahsilatlar") for (const [p, n] of tahsilatTutarlari(r)) tutar[p] = (tutar[p] ?? 0) + n;
  else if (kol === "masraflar") {
    if (sayi(r.gider)) tutar.TRY = r.gider;
    if (sayi(r.gelir)) return { tutar, avans: { TRY: r.gelir } };
  } else if (kol === "anlasmalar" && sayi(r.tutar)) tutar[typeof r.paraBirimi === "string" ? r.paraBirimi : "TRY"] = r.tutar;
  else if (kol === "taksitler" && sayi(r.tutar)) tutar.TRY = r.tutar;
  return { tutar };
}

const TARIH: Readonly<Record<string, string>> = { tahsilatlar: "tarih", masraflar: "tarih", anlasmalar: "sozlesmeTarihi", taksitler: "vade", dosyalar: "acilis" };

/** `rapor.eslesmemis`: per kind, the rows that stayed "Eşleşmemiş", grouped by name with their totals. */
export function eslesmemisRaporu(k: Readonly<Record<string, readonly Kayit[]>>): Record<string, EslesmemisTur> {
  const cikti: Record<string, EslesmemisTur> = {};
  for (const kol of ["tahsilatlar", "masraflar", "anlasmalar", "taksitler", "dosyalar"]) {
    const satirlar: EslesmemisSatir[] = [];
    for (const r of k[kol] ?? []) {
      if (r.muvekkilEslesme !== "yok") continue;
      const t = satirTutari(kol, r);
      const tarih = str(r[TARIH[kol] ?? "tarih"]) ?? str(r.ayMetni);
      const donem = str(r.donem);
      const dosya = str(r.dosya);
      const aciklama = str(r.aciklama);
      const oneri = r.oneri as Oneri | undefined;
      const not = str(r.eslesmeNotu);
      satirlar.push({ id: r.id, etiket: typeof r.muvekkilEtiketi === "string" ? r.muvekkilEtiketi : "", ...(tarih ? { tarih } : {}), ...(donem ? { donem } : {}), ...(aciklama ? { aciklama } : {}), tutar: t.tutar, ...(t.avans ? { avans: t.avans } : {}), ...(dosya ? { dosya } : {}), ...(oneri ? { oneri } : {}), ...(not ? { not } : {}) });
    }
    if (satirlar.length) cikti[kol] = eslesmemisGrupla(satirlar);
  }
  return cikti;
}
