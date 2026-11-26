import { sirketMi, tarafAdi, taraflar } from "./ad";
import { kucuk } from "./harf";
import { esasNo, mahkemeAdi } from "./mahkeme";

/**
 * Display forms (docs/PLAN.md U3). Display only: the sheet keeps what was typed. These use the naming rules of this folder
 * (`kisiAdi` / `sirketAdi` through `tarafAdi`, `mahkemeAdi`, the foreign-word rule) and only add what the rules leave out.
 */

/** Abbreviations that stay in capitals wherever they stand in a court name or a party (compared after lower-casing). */
const BUYUK_KISALTMALAR: readonly string[] = ["T.C.", "A.Ş.", "AYM", "SGK", "HMK", "İİK", "CMK", "TTK", "TCK", "TBK", "TMK", "KDV", "SHM", "BAM", "AİHM", "UYAP", "TBMM"]; // katman: baslik-degil
const KISALTMA_HARITASI = new Map(BUYUK_KISALTMALAR.map((k) => [kucuk(k), k]));

function kisaltmalariKoru(s: string): string {
  return s
    .split(" ")
    .map((jeton) => {
      const m = /^([("'“]*)(.*?)([,;:)'"”]*)$/u.exec(jeton);
      const cekirdek = m?.[2] ?? jeton;
      const k = KISALTMA_HARITASI.get(kucuk(cekirdek)) ?? KISALTMA_HARITASI.get(kucuk(cekirdek.replace(/\.$/, "")));
      if (!k) return jeton;
      // "T.C" keeps the dot it had; "SGK." keeps the full stop of the sentence
      const sonNokta = cekirdek.endsWith(".") && !k.endsWith(".") ? "." : "";
      return `${m?.[1] ?? ""}${k}${sonNokta}${m?.[3] ?? ""}`;
    })
    .join(" ");
}

const bellek = <T,>(f: (s: string) => T): ((s: string) => T) => {
  const m = new Map<string, T>();
  return (s) => {
    const o = m.get(s);
    if (o !== undefined) return o;
    const v = f(s);
    if (m.size > 5000) m.clear();
    m.set(s, v);
    return v;
  };
};

/** "İSTANBUL 23. İŞ MAHKEMESİ" → "İstanbul 23. İş Mahkemesi"; numbers kept, T.C. / SGK / AYM / HMK / İİK … stay in capitals. */
export const gorunenMahkeme = bellek((girdi: string): string => {
  const d = mahkemeAdi(girdi).deger;
  return kisaltmalariKoru(d);
});

/** An esas number as a list or a header shows it: "2018/590 ESAS" gives "2018/590 E."; anything else (a kind, two numbers, a court prefix, free text) stays exactly as typed. */
export const gorunenEsas = bellek((girdi: string): string => {
  const e = esasNo(girdi);
  // owner decision 26.11: "E." only for a plain year/number; a kind, a former number, a court prefix or free text stays as typed
  if (!/^\d{4}\/\d+$/.test(e.deger) || e.tur || e.eski) return girdi.trim();
  return `${e.deger} E.`;
});

/** A party (person, company, or several in one cell) as it is read: Turkish capitals, foreign words by the plain rule. */
export const gorunenTaraf = bellek((girdi: string): string => kisaltmalariKoru(tarafAdi(girdi).deger));

const KISA_IL: Readonly<Record<string, string>> = { İstanbul: "İst.", Ankara: "Ank.", İzmir: "İzm." };

/** A court for one line of a calendar item: "İstanbul 39. İş Mahkemesi" → "İst. 39. İş" (the biggest cities by three letters, the word Mahkemesi dropped). */
export const mahkemeKisa = bellek((girdi: string): string => {
  const tam = gorunenMahkeme(girdi);
  const jetonlar = tam.split(" ");
  const ilk = jetonlar[0] ?? "";
  if (KISA_IL[ilk]) jetonlar[0] = KISA_IL[ilk];
  const kisa = jetonlar.join(" ").replace(/\s+Mahkemesi$/u, "").trim();
  return kisa === "" ? tam : kisa;
});

const KUYRUK = new Set(["a.ş.", "aş", "ltd.", "ltd", "şti.", "şti", "limited", "şirketi", "anonim", "tic.", "tic", "san.", "san", "ticaret", "sanayi", "sanayii", "ve", "&"]);

/** A company name without its trade-form tail ("… Tic. ve San. Ltd. Şti."); the whole name when nothing else would be left. */
function kuyruksuz(ad: string): string {
  const j = ad.split(" ");
  let n = j.length;
  while (n > 1 && KUYRUK.has(kucuk(j[n - 1] ?? ""))) n--;
  return n === j.length ? ad : j.slice(0, n).join(" ");
}

/** One party for a list title: a company without its tail, a person as the full name. */
function biriKisa(ad: string): string {
  return sirketMi(ad) ? kuyruksuz(ad) : ad;
}

/**
 * The party of a list title. Several parties: the first one's short form and the count, "Kocabaş ve diğ. (4)" (a person by
 * surname, a company without its tail). One company: "Taş Kasap Et ve Et Ürünleri". One person: the full name.
 */
export const tarafKisa = bellek((girdi: string): string => {
  const t = taraflar(girdi);
  const ilk = t.adlar[0];
  if (ilk === undefined) return "";
  const soyad = (ad: string): string => (sirketMi(ad) ? kuyruksuz(ad) : (ad.split(" ").at(-1) ?? ad));
  const ad = kisaltmalariKoru(t.adlar.length > 1 || t.veDigerleri ? soyad(ilk) : biriKisa(ilk));
  if (t.adlar.length > 1) return `${ad} ve diğ. (${t.adlar.length})`;
  return t.veDigerleri ? `${ad} ve diğ.` : ad;
});
