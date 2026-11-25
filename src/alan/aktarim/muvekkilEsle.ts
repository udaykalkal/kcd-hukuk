import { gecerliCozucu } from "../muvekkil/gecerli";
import { muvekkilleriOku } from "./endeks";
import { satirTutari } from "./eslesmemis";
import { kelimeIndeksiKur, kismiIndeksiKur } from "./eslesme";
import { ciftBaglantisi, kesinBaglamKur, kesinEslesme } from "./kesin";
import { etiketAnahtari, oneriBul, type OneriBaglami } from "./oneri";
import type { AktarimGirdisi, Kayit } from "./tip";
import type { Toplayici } from "./toplayici";

interface Tur {
  kol: string;
  alan: string;
  tek: boolean;
}
/** The kinds that carry a müvekkil of their own: dosyalar first, so the money rows can take their dosya's. */
const TURLER: readonly Tur[] = [
  { kol: "dosyalar", alan: "muvekkiller", tek: false },
  { kol: "anlasmalar", alan: "muvekkil", tek: true },
  { kol: "tahsilatlar", alan: "muvekkil", tek: true },
  { kol: "masraflar", alan: "muvekkil", tek: true },
];

/** The pairs a person rejected ("Yanlış — ayır", the AYARLAR key `eslesmeReddedilen`): the program-side list and the import read the same key. */
const reddedilenAyari = (g: AktarimGirdisi): string[] => {
  const d = g.baglanti.ayarlar.eslesmeReddedilen;
  return Array.isArray(d) ? d.filter((x): x is string => typeof x === "string") : [];
};

const baglariOku = (r: Kayit, t: Tur): string[] => (t.tek ? (typeof r[t.alan] === "string" ? [r[t.alan] as string] : []) : Array.isArray(r[t.alan]) ? (r[t.alan] as string[]) : []);
const baglaYaz = (r: Kayit, t: Tur, id: string): void => {
  r[t.alan] = t.tek ? id : [id];
};

/**
 * Everything is mapped to its müvekkil where that is certain (docs/VERITABANI.md §8.2d). A row of Gelir, Masraf, anlaşma or dosya
 * is tied by a müvekkil number, by the exact name of one müvekkil (decided already when the row was read), or by its own dosya.
 * Everything else stays "Eşleşmemiş": the typed name kept, no link, and the program's suggestion when it has one. Nothing is
 * created and no suggestion is applied. Then every other kind gets `muvekkiller` from its dosya or its text.
 */
export function muvekkilEsle(k: Record<string, Kayit[]>, g: AktarimGirdisi, topla: Toplayici): void {
  const muvekkiller = (k.muvekkiller ??= []);
  const dosyalar = k.dosyalar ?? [];
  const dosyaIdx = new Map(dosyalar.map((d) => [d.id, d]));
  const dosyaMuv = (id: unknown): string[] => (typeof id === "string" ? ((dosyaIdx.get(id)?.muvekkiller as string[] | undefined) ?? []) : []);
  // a number of a merged müvekkil is tied to the record it went into
  const yazi = (x: unknown): string => (typeof x === "string" ? x : "");
  const coz = gecerliCozucu(muvekkiller.map((m) => ({ kayitNo: m.id, durum: yazi(m.durum), not: yazi(m.not) })));
  const kismiAra = kismiIndeksiKur(muvekkiller);
  const kelimeAra = kelimeIndeksiKur(muvekkiller);

  // the dosyas' own parties (the karşı taraf left out), for the suggestion "a party of exactly one dosya"
  const tarafIdx = new Map<string, { dosya: string; muvekkil: string }[]>();
  const tarafKur = (): void => {
    tarafIdx.clear();
    const adlar = (r: Kayit, alan: string): string[] => [...(typeof r[alan] === "string" ? [r[alan] as string] : []), ...(Array.isArray(r[`${alan}Listesi`]) ? (r[`${alan}Listesi`] as string[]) : [])];
    const karsi = new Map<string, Set<string>>();
    for (const d of dosyalar) karsi.set(d.id, new Set(adlar(d, "karsi").map(etiketAnahtari)));
    const koy = (dosya: string, ad: string): void => {
      const a = etiketAnahtari(ad);
      const m = dosyaMuv(dosya)[0];
      if (a === "" || !m || karsi.get(dosya)?.has(a)) return;
      const l = tarafIdx.get(a) ?? [];
      if (!l.some((x) => x.dosya === dosya)) l.push({ dosya, muvekkil: m });
      tarafIdx.set(a, l);
    };
    for (const u of k.durusmalar ?? []) {
      if (typeof u.dosya !== "string") continue;
      for (const alan of ["davaci", "davali"]) for (const ad of adlar(u, alan)) koy(u.dosya, ad);
    }
  };
  const baglam: OneriBaglami = { kismiAra, kelimeAra, tarafDosyalari: (ad) => tarafIdx.get(etiketAnahtari(ad)) ?? [], ciftVar: (a, b) => topla.ciftVarMi(a, b) };

  const eslesmemisDosyalar = new Set<string>();
  const bekleyen: { r: Kayit; etiket: string; t: Tur }[] = [];
  for (const t of TURLER) {
    for (const r of k[t.kol] ?? []) {
      const mevcutHam = baglariOku(r, t);
      const mevcut = [...new Set(mevcutHam.map(coz))];
      const birlesen = mevcut.length > 0 && mevcut.some((n, i) => n !== mevcutHam[i]);
      if (birlesen) {
        r[t.alan] = t.tek ? (mevcut[0] ?? "") : mevcut;
        r.muvekkilEslesme = "birlesen";
        r.eslesme = { yol: "birlesen", neden: `${mevcutHam.filter((n) => !mevcut.includes(n)).join(", ")} birleştirilmiş; ${mevcut.join(", ")} altında`, otomatik: false };
        continue;
      }
      const etiket = typeof r.muvekkilEtiketi === "string" ? r.muvekkilEtiketi : "";
      const dosyadan = t.kol === "dosyalar" ? [] : dosyaMuv(r.dosya);
      if (mevcut.length > 0) {
        const oncekiMarka = typeof r.muvekkilEslesme === "string" ? r.muvekkilEslesme : "numara";
        // a tie made from a name: the row's own dosya has the last word
        if (oncekiMarka === "ad" && dosyadan.length > 0 && !dosyadan.includes(mevcut[0] ?? "")) {
          topla.dosyaKazandilar.push({ koleksiyon: t.kol, id: r.id, etiket, eski: mevcut[0] ?? "", yeni: dosyadan[0] ?? "" });
          baglaYaz(r, t, dosyadan[0] ?? "");
          r.muvekkilEslesme = "dosya";
        } else r.muvekkilEslesme = oncekiMarka;
        continue;
      }
      if (dosyadan.length > 0) {
        if (etiket !== "") topla.dosyaKazandilar.push({ koleksiyon: t.kol, id: r.id, etiket, eski: "", yeni: dosyadan[0] ?? "" });
        baglaYaz(r, t, dosyadan[0] ?? "");
        r.muvekkilEslesme = "dosya";
        continue;
      }
      r.muvekkilEslesme = "yok";
      if (t.kol === "dosyalar") eslesmemisDosyalar.add(r.id);
      bekleyen.push({ r, etiket, t });
    }
    if (t.kol === "dosyalar") tarafKur();
  }
  // the rows the program ties by itself: money rows whose typed name is unambiguous (docs/VERITABANI.md §8.2d); the rest get a suggestion
  const kesin = kesinBaglamKur(muvekkiller.map((m) => ({ id: m.id, ad: typeof m.ad === "string" ? m.ad : "", digerAdlar: [...(Array.isArray(m.adListesi) ? m.adListesi : []), ...(Array.isArray(m.digerAdlar) ? m.digerAdlar : [])].filter((x): x is string => typeof x === "string"), aktif: !/^(pasif|silindi|emekli|birle[sş]tirildi)/i.test(typeof m.durum === "string" ? m.durum.trim() : "") })), ciftBaglantisi(muvekkiller.map((m) => ({ id: m.id, ad: typeof m.ad === "string" ? m.ad : "" }))), reddedilenAyari(g));
  for (const { r, etiket, t } of bekleyen) {
    if (t.kol === "dosyalar" || etiket === "") continue;
    const kes = kesinEslesme(etiket, kesin);
    if (!kes) continue;
    baglaYaz(r, t, kes.muvekkilNo);
    if (kes.yol === "ad") r.muvekkilEslesme = "ad";
    else {
      r.muvekkilEslesme = "otomatik";
      r.eslesme = { yol: kes.yol, neden: kes.neden, otomatik: true };
      const o = (topla.otomatikBaglanan[t.kol] ??= { satir: 0, toplam: {} });
      o.satir++;
      for (const [b, n] of Object.entries(satirTutari(t.kol, r).tutar)) o.toplam[b] = (o.toplam[b] ?? 0) + n;
    }
  }
  for (const { r, etiket } of bekleyen) {
    if (r.muvekkilEslesme !== "yok") continue;
    const o = oneriBul(etiket, baglam);
    if (o) r.oneri = o;
  }
  // a taksit follows its anlaşma
  const anlasmaMuv = new Map((k.anlasmalar ?? []).map((a) => [a.id, muvekkilleriOku(a)]));
  for (const r of k.taksitler ?? []) {
    const m = anlasmaMuv.get(typeof r.anlasma === "string" ? r.anlasma : "") ?? [];
    if (m.length > 0) {
      r.muvekkil = m[0];
      r.muvekkilEslesme = typeof (k.anlasmalar ?? []).find((a) => a.id === r.anlasma)?.muvekkilEslesme === "string" ? ((k.anlasmalar ?? []).find((a) => a.id === r.anlasma)?.muvekkilEslesme as string) : "numara";
    } else {
      r.muvekkilEslesme = "yok";
      const a = (k.anlasmalar ?? []).find((x) => x.id === r.anlasma);
      if (a && typeof a.muvekkilEtiketi === "string") r.muvekkilEtiketi = a.muvekkilEtiketi;
      if (a?.oneri) r.oneri = a.oneri;
    }
    const a0 = (k.anlasmalar ?? []).find((x) => x.id === r.anlasma);
    if (m.length > 0 && a0?.eslesme) r.eslesme = a0.eslesme;
  }

  // how every tied row was tied
  for (const kol of ["anlasmalar", "taksitler", "tahsilatlar", "masraflar", "dosyalar"]) {
    for (const r of k[kol] ?? []) if (typeof r.muvekkilEslesme === "string") topla.eslesmeYontemleri[r.muvekkilEslesme] = (topla.eslesmeYontemleri[r.muvekkilEslesme] ?? 0) + 1;
  }

  // the other kinds reach a müvekkil through their dosya, or directly, or through one dosya number or esas in their text
  const dosyaIdler = new Set(dosyalar.map((d) => d.id));
  const esasIdx = new Map<string, string[]>();
  for (const d of dosyalar) if (typeof d.esas === "string") esasIdx.set(d.esas, [...(esasIdx.get(d.esas) ?? []), d.id]);
  const metinden = (r: Kayit): string | null => {
    const metin = ["gorev", "not", "konu", "kunye", "ozet", "ad", "dayanak"].map((a) => (typeof r[a] === "string" ? (r[a] as string) : "")).join(" ");
    const numaralar = [...new Set([...metin.matchAll(/\b[Dd]-\d{4}\b/g)].map((m) => m[0].toUpperCase()))].filter((x) => dosyaIdler.has(x));
    if (numaralar.length === 1) return numaralar[0] ?? null;
    if (numaralar.length > 1) return null;
    const esaslar = [...new Set([...metin.matchAll(/(?<!\d)(\d{4})\s*\/\s*(\d{1,7})(?!\d)/g)].map((m) => `${m[1]}/${m[2]}`))];
    const adaylar = esaslar.length === 1 ? (esasIdx.get(esaslar[0] ?? "") ?? []) : [];
    return adaylar.length === 1 ? (adaylar[0] ?? null) : null;
  };
  for (const kol of ["durusmalar", "sureler", "tebligatlar", "gorevler", "notlar", "belgeKayitlari", "ozetler", "emsaller", "yazismalar"]) {
    for (const r of k[kol] ?? []) {
      let m = dosyaMuv(r.dosya);
      if (m.length === 0 && typeof r.muvekkil === "string" && r.muvekkil !== "") m = [r.muvekkil];
      if (m.length === 0 && typeof r.dosya !== "string") {
        const d = metinden(r);
        if (d) {
          r.dosya = d;
          r.baglanma = "metin";
          m = dosyaMuv(d);
        }
      }
      if (m.length > 0) {
        r.muvekkiller = [...m];
        continue;
      }
      if (typeof r.dosya === "string" && eslesmemisDosyalar.has(r.dosya)) {
        // reachable through its dosya, which a person will tie: counted under that dosya, not lost
        topla.eslesmemisDosyayaBagli[kol] = (topla.eslesmemisDosyayaBagli[kol] ?? 0) + 1;
        continue;
      }
      const sebep = typeof r.dosya === "string" ? (dosyaIdler.has(r.dosya) ? "dosyaMuvekkilsiz" : "kirik") : "dosyasiz";
      const neden = sebep === "dosyaMuvekkilsiz" ? "dosyanın müvekkili yok" : sebep === "kirik" ? "dosya kaydı yok" : "dosya ve müvekkil yok; metinde tek dosya numarası ya da esas yok";
      topla.baglanamayanlar.push({ koleksiyon: kol, id: r.id, neden, sebep });
    }
  }
}
