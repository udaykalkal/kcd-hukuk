import { GENEL_ADLAR } from "../../sema/genelAd";
import { adCiftleri, sozcukler, temizAd } from "./eslesme";
import { unvanVarMi, yaziAnahtari } from "./oneri";

/** A müvekkil as the rule sees it. `aktif` is false for pasif, silindi and Birleştirildi records. */
export interface KesinMuvekkil {
  id: string;
  ad: string;
  digerAdlar: readonly string[];
  aktif: boolean;
}

/** `ad`: the typed name is the müvekkil's name or one of its short names. `kesin_oneri`: an unambiguous suggestion, tied by the program and shown for review. */
export interface KesinSonuc {
  muvekkilNo: string;
  yol: "ad" | "kesin_oneri";
  neden: string;
}

interface Kayit {
  m: KesinMuvekkil;
  adlar: string[][];
  kumeler: Set<string>[];
  ilkler: Set<string>;
}

export interface KesinBaglam {
  kayitlar: readonly Kayit[];
  /** Two müvekkil records whose names are alike (possible duplicates of one client). */
  ciftVar: (a: string, b: string) => boolean;
  /** `<yaziAnahtari(ad)>|<müvekkil no>` pairs a person said are wrong: never tied by the program again. */
  reddedilen: ReadonlySet<string>;
}

/** The key of a typed name and a müvekkil in the list of rejected automatic ties. */
export const redAnahtari = (ad: string, muvekkilNo: string): string => `${yaziAnahtari(ad)}|${muvekkilNo}`;

/** Names holding two parties ("Haksan; Zorkaya", "Egeos Spa- Berrak Akkoç") are never one client. */
const IKI_TARAF = /[;/&+]|\s[-–—]|[-–—]\s/;
const MIN_TEK_KELIME = 4;

/** The çift pairs of the records, as the lookup the rule needs (the same rule as the import's report of possible duplicates). */
export function ciftBaglantisi(muvekkiller: readonly { id: string; ad: string }[]): (a: string, b: string) => boolean {
  const set = new Set(adCiftleri(muvekkiller).map(([a, b]) => (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`)));
  return (a, b) => set.has(a < b ? `${a}|${b}` : `${b}|${a}`);
}

export function kesinBaglamKur(muvekkiller: readonly KesinMuvekkil[], ciftVar: (a: string, b: string) => boolean, reddedilen: Iterable<string> = []): KesinBaglam {
  const kayitlar = muvekkiller.map((m) => {
    const adlar = [m.ad, ...m.digerAdlar].filter((x) => x.trim() !== "").map(sozcukler).filter((w) => w.length > 0);
    return { m, adlar, kumeler: adlar.map((w) => new Set(w)), ilkler: new Set(adlar.map((w) => w[0] ?? "")) };
  });
  return { kayitlar, ciftVar, reddedilen: new Set(reddedilen) };
}

const numara = (id: string): number => Number(id.replace(/\D/g, ""));

const icerir = (uzun: readonly string[], kisa: readonly string[]): boolean => {
  for (let i = 0; i + kisa.length <= uzun.length; i++) if (kisa.every((w, j) => uzun[i + j] === w)) return true;
  return false;
};

/**
 * The one decision "this typed name is that müvekkil" (docs/VERITABANI.md §8.2d), used by the import, by the list of Eşleşmemiş
 * and by the Mali queries. After the folding (case, Turkish letters, titles, punctuation, company kinds): (1) the typed name equals
 * the name or a short name of exactly one müvekkil; or (2) exactly one ACTIVE müvekkil is a candidate and the typed name has two
 * words or more, all whole words of its name, or is one word of four letters or more that is the first word of its name; or (3) the
 * candidates are exactly the records of one group of likely duplicates: the smallest number. Names holding two parties, names that
 * are only generic words and titled names ("Ali Bey") are never tied by (2) or (3). A pair a person rejected is not offered again.
 */
export function kesinEslesme(ad: string, b: KesinBaglam): KesinSonuc | null {
  if (ad.trim() === "") return null;
  const t = temizAd(ad);
  if (t === "") return null;
  const tam = b.kayitlar.filter((k) => k.m.ad !== "" && (temizAd(k.m.ad) === t || k.m.digerAdlar.some((x) => temizAd(x) === t)));
  if (tam.length === 1 && tam[0]) return { muvekkilNo: tam[0].m.id, yol: "ad", neden: "adı aynı" };
  // the same name on several records (the client written twice): the one active record, or the smallest number among the active ones
  const tamAktif = tam.filter((k) => k.m.aktif).sort((x, y) => numara(x.m.id) - numara(y.m.id));
  if (tam.length > 1 && tamAktif[0] && !b.reddedilen.has(redAnahtari(ad, tamAktif[0].m.id))) {
    const neden = tamAktif.length === 1 ? `adı aynı; aynı adlı öbür kayıt etkin değil (${tam.filter((k) => !k.m.aktif).map((k) => k.m.id).join(", ")})` : `adı aynı kayıtlar: ${tamAktif.map((k) => k.m.id).join(", ")} (en küçük numara)`;
    return { muvekkilNo: tamAktif[0].m.id, yol: "kesin_oneri", neden };
  }

  if (IKI_TARAF.test(ad) || unvanVarMi(ad)) return null;
  const w = [...new Set(sozcukler(ad))];
  if (w.length === 0 || w.every((x) => GENEL_ADLAR.has(x))) return null;
  const tek = w.length === 1;
  if (!tek && w.some((x) => x.length < 3)) return null;
  const tamKelime = (k: Kayit): boolean => k.kumeler.some((s) => w.every((x) => s.has(x)));
  const adaylar = b.kayitlar.filter((k) => k.m.aktif && (tek ? k.adlar.some((x) => icerir(x, w)) : k.adlar.some((x) => icerir(x, w)) || tamKelime(k)));
  const sekil = (k: Kayit): boolean => (tek ? k.ilkler.has(w[0] ?? "") : tamKelime(k));
  const sec = (k: Kayit | undefined, neden: string): KesinSonuc | null => (k && !b.reddedilen.has(redAnahtari(ad, k.m.id)) ? { muvekkilNo: k.m.id, yol: "kesin_oneri", neden } : null);

  if (adaylar.length === 1) {
    const k = adaylar[0];
    if (tek && (w[0] ?? "").length < MIN_TEK_KELIME) return null;
    return k && sekil(k) ? sec(k, tek ? "adın ilk kelimesi, başka müvekkilde yok" : "adın bütün kelimeleri") : null;
  }
  if (adaylar.length >= 2 && adaylar.every(sekil) && adaylar.every((a, i) => adaylar.every((c, j) => i >= j || b.ciftVar(a.m.id, c.m.id)))) {
    const en = [...adaylar].sort((x, y) => numara(x.m.id) - numara(y.m.id))[0];
    return sec(en, `olası çift kayıtlar: ${adaylar.map((a) => a.m.id).join(", ")} (en küçük numara)`);
  }
  return null;
}
