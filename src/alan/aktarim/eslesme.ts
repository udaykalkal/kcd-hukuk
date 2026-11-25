import { baslikNorm } from "../../cekirdek/metin";
import { alanYaz, esasNo } from "../yazim";
import { kimlikCoz } from "./kimlik";
import type { BagKaydi } from "./satir";
import type { AktarimEkip, Kayit } from "./tip";
import type { Toplayici } from "./toplayici";

/** The words of the company kind and its joining words: left out when a name is compared by its whole words. */
const KUYRUK = new Set(["a", "s", "as", "ltd", "sti", "limited", "sirketi", "anonim", "san", "sanayi", "sanayii", "tic", "ticaret", "ve", "co", "inc"]);

/** A name without its company kind, folded: two names that agree here may be one client. */
export const temizAd = (ad: string): string => sozcukler(ad).join(" ");

export const sozcukler = (ad: string): string[] => baslikNorm(ad).toLowerCase().split(" ").filter((w) => w !== "" && !KUYRUK.has(w));

const icerir = (uzun: readonly string[], kisa: readonly string[]): boolean => {
  for (let i = 0; i + kisa.length <= uzun.length; i++) if (kisa.every((w, j) => uzun[i + j] === w)) return true;
  return false;
};

/**
 * The weaker match of a typed name to a müvekkil: the name (folded, company kind left out) is a whole-word part of the name or of
 * one of the other names of the müvekkil ("Haksan" of "Haksan Otomotiv San. ve Tic. A.Ş."). Every müvekkil it fits is returned.
 */
export function kismiIndeksiKur(muvekkiller: readonly Kayit[]): (ad: string) => { id: string; ad: string }[] {
  const liste = muvekkiller.map((m) => ({ id: m.id, ad: typeof m.ad === "string" ? m.ad : "", adlar: [m.ad, ...(Array.isArray(m.adListesi) ? m.adListesi : []), ...(Array.isArray(m.digerAdlar) ? m.digerAdlar : [])].filter((x): x is string => typeof x === "string" && x !== "").map(sozcukler) }));
  return (ad) => {
    const t = sozcukler(ad);
    if (t.join("").length < 3) return [];
    return liste.filter((m) => m.adlar.some((w) => icerir(w, t))).map((m) => ({ id: m.id, ad: m.ad }));
  };
}

/**
 * The loosest match of a typed name: at least two words, each of at least three letters, and EVERY one is a whole word of the name (or
 * of another name) of the müvekkil, in any order and with other words between ("Ahmed Ashhab" of "Ahmed Nael Jawdat Ashhab").
 */
export function kelimeIndeksiKur(muvekkiller: readonly Kayit[]): (ad: string) => { id: string; ad: string }[] {
  const liste = muvekkiller.map((m) => ({ id: m.id, ad: typeof m.ad === "string" ? m.ad : "", adlar: [m.ad, ...(Array.isArray(m.adListesi) ? m.adListesi : []), ...(Array.isArray(m.digerAdlar) ? m.digerAdlar : [])].filter((x): x is string => typeof x === "string" && x !== "").map((x) => new Set(sozcukler(x))) }));
  return (ad) => {
    const t = [...new Set(sozcukler(ad))];
    if (t.length < 2 || t.some((w) => w.length < 3)) return [];
    return liste.filter((m) => m.adlar.some((k) => t.every((w) => k.has(w)))).map((m) => ({ id: m.id, ad: m.ad }));
  };
}

type Tur = "numara" | "mahkemeEsas" | "esas";

/**
 * The "bağlı dosya" descriptions of dosyalar (parts separated by ";"): a record number is a link; a court and esas, or an esas
 * alone, is a link when exactly one other dosya fits; what cannot be tied stays as text, with the naming rules on the court and esas.
 */
export function bagliCoz(dosyalar: readonly Kayit[], topla: Toplayici, kimlikSon: (t: string) => string, baglar: { koleksiyon: string; id: string; b: BagKaydi }[], ekip: readonly AktarimEkip[]): void {
  const esasIdx = new Map<string, string[]>();
  const mahIdx = new Map<string, string[]>();
  for (const d of dosyalar) {
    if (typeof d.esas !== "string") continue;
    esasIdx.set(d.esas, [...(esasIdx.get(d.esas) ?? []), d.id]);
    if (typeof d.merci === "string") {
      const k = `${baslikNorm(d.merci)}|${d.esas}`;
      mahIdx.set(k, [...(mahIdx.get(k) ?? []), d.id]);
    }
  }
  const yb = { ekip: ekip.filter((e) => e.aktif) };
  for (const d of dosyalar) {
    const parcalar = d.bagliBekleyen;
    if (!Array.isArray(parcalar)) continue;
    delete d.bagliBekleyen;
    const ids: string[] = Array.isArray(d.bagliDosyalar) ? [...(d.bagliDosyalar as string[])] : [];
    const eslesme: Record<string, Tur> = {};
    const metin: string[] = [];
    const bagla = (id: string, tur: Tur): void => {
      if (id === d.id || ids.includes(id)) return;
      ids.push(id);
      eslesme[id] = tur;
      topla.bagliOzeti[tur]++;
    };
    for (const p of parcalar as string[]) {
      const tokenlar = p.split(/[\s,]+/).filter(Boolean);
      if (tokenlar.length > 0 && tokenlar.every((t) => kimlikCoz(t) !== null)) {
        const hedefler = tokenlar.map(kimlikSon);
        for (const h of hedefler) bagla(h, "numara");
        baglar.push({ koleksiyon: "dosyalar", id: d.id, b: { alan: "bagliDosyalar", hedefler, koleksiyonlar: ["dosyalar"], kontrol: true } });
        continue;
      }
      const m = /(\d{4})\s*\/\s*(\d+)/.exec(p);
      if (!m) {
        metin.push(p.replace(/\s+/g, " ").trim());
        topla.bagliOzeti.metin++;
        continue;
      }
      const esas = esasNo(`${m[1]}/${m[2]}`).deger;
      const not = /\(([^()]*)\)/.exec(p)?.[0] ?? "";
      const mahkeme0 = p.replace(m[0], " ").replace(/\([^()]*\)/g, " ").replace(/(?<![\p{L}])(?:esas|karar|dosya|sayılı|e|k)(?![\p{L}])\.?/giu, " ").replace(/[\s,.:;-]+$/g, "").replace(/\s+/g, " ").trim();
      const r = mahkeme0 === "" ? null : alanYaz("dosya", "merci", mahkeme0, yb);
      const mahkeme = r && !r.soru ? r.deger : mahkeme0;
      const adaylar = (mahkeme !== "" ? (mahIdx.get(`${baslikNorm(mahkeme)}|${esas}`) ?? []) : (esasIdx.get(esas) ?? [])).filter((x) => x !== d.id);
      if (adaylar.length === 1) {
        bagla(adaylar[0] ?? "", mahkeme !== "" ? "mahkemeEsas" : "esas");
        continue;
      }
      metin.push([mahkeme, esas, not].filter(Boolean).join(" "));
      topla.bagliOzeti.metin++;
    }
    if (ids.length) d.bagliDosyalar = ids;
    if (Object.keys(eslesme).length) d.bagliEslesme = eslesme;
    if (metin.length) d.bagliMetin = metin;
  }
}

/** Müvekkil pairs whose cleaned names are equal, or one begins (whole words) with the other: possible duplicates. */
export function adCiftleri(muvekkiller: readonly { id: string; ad: string }[]): [{ id: string; ad: string }, { id: string; ad: string }][] {
  const l = muvekkiller.map((m) => ({ id: m.id, ad: m.ad, w: sozcukler(m.ad) })).filter((m) => m.w.length > 0 && m.w.join("").length >= 3);
  const kova = new Map<string, typeof l>();
  for (const m of l) kova.set(m.w[0] ?? "", [...(kova.get(m.w[0] ?? "") ?? []), m]);
  const cikti: [{ id: string; ad: string }, { id: string; ad: string }][] = [];
  for (const grup of kova.values()) {
    for (let i = 0; i < grup.length; i++) {
      for (let j = i + 1; j < grup.length; j++) {
        const a = grup[i];
        const b = grup[j];
        if (!a || !b) continue;
        const kisa = a.w.length <= b.w.length ? a.w : b.w;
        const uzun = a.w.length <= b.w.length ? b.w : a.w;
        if (kisa.every((w, k) => uzun[k] === w)) cikti.push([{ id: a.id, ad: a.ad }, { id: b.id, ad: b.ad }]);
      }
    }
  }
  return cikti;
}

/** The same pairs, recorded for the report. */
export function ciftAdlar(muvekkiller: readonly Kayit[], topla: Toplayici): void {
  for (const [a, b] of adCiftleri(muvekkiller.map((m) => ({ id: m.id, ad: typeof m.ad === "string" ? m.ad : "" })))) topla.olasiCift(a, b);
}
