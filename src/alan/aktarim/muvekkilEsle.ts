import { baslikNorm } from "../../cekirdek/metin";
import { tarafAdi } from "../yazim";
import { gunEkle } from "./devir";
import { muvekkilleriOku } from "./endeks";
import { kismiIndeksiKur, temizAd } from "./eslesme";
import { kimlikCoz } from "./kimlik";
import type { AktarimGirdisi, Kayit } from "./tip";
import type { Toplayici } from "./toplayici";

/** Titles and suffixes that do not make a different client: "Sadi", "Sadi Bey", "Sadi Hn."; "Modavizyon", "Modavizyon Şube". */
const UNVAN = new Set(["bey", "hn", "hanim", "sube", "subesi", "sayin", "mr", "mrs", "dr", "av", "avukat", "abla", "abi"]);

/** Common nouns that are not a client but cannot be told from one by rule: the record made for one is marked `etiketGibi`. */
export const GENEL_SOZLER: readonly string[] = ["arabuluculuk", "ihtiyari", "danismanlik", "muhtelif", "diger", "genel", "ofis", "buro", "masraf", "avans"];

const etiketAnahtari = (ad: string): string => {
  const t = temizAd(ad).split(" ").filter((w) => w !== "" && !UNVAN.has(w)).join(" ");
  return t === "" ? temizAd(ad) : t;
};

interface Tur {
  kol: string;
  alan: string;
  tek: boolean;
}
const PARA_TURLERI: readonly Tur[] = [
  { kol: "dosyalar", alan: "muvekkiller", tek: false },
  { kol: "anlasmalar", alan: "muvekkil", tek: true },
  { kol: "tahsilatlar", alan: "muvekkil", tek: true },
  { kol: "masraflar", alan: "muvekkil", tek: true },
];

const baglariOku = (r: Kayit, t: Tur): string[] => (t.tek ? (typeof r[t.alan] === "string" ? [r[t.alan] as string] : []) : Array.isArray(r[t.alan]) ? (r[t.alan] as string[]) : []);
const baglaYaz = (r: Kayit, t: Tur, id: string): void => {
  r[t.alan] = t.tek ? id : [id];
};

interface Grup {
  anahtar: string;
  etiketler: Map<string, number>;
  satirlar: { r: Kayit; t: Tur }[];
}

/**
 * Everything is mapped to its müvekkil (docs/VERITABANI.md §8.2d). A row of Gelir, Masraf, anlaşma or dosya whose müvekkil is a
 * name is tied in order: its own dosya; the label as a party (not the karşı taraf) of exactly one dosya; the label fitting
 * several müvekkil that are possible duplicates (the lowest number); otherwise a müvekkil record is made for the label. Then every
 * other kind gets `muvekkiller` from its dosya or its text. What cannot be tied is listed with the reason.
 */
export function muvekkilEsle(k: Record<string, Kayit[]>, g: AktarimGirdisi, topla: Toplayici): void {
  const muvekkiller = (k.muvekkiller ??= []);
  const dosyalar = k.dosyalar ?? [];
  const dosyaMuv = (id: unknown): string[] => (typeof id === "string" ? ((dosyalar.find((d) => d.id === id)?.muvekkiller as string[] | undefined) ?? []) : []);
  const dosyaIdx = new Map(dosyalar.map((d) => [d.id, d]));
  const dosyaMuvI = (id: unknown): string[] => (typeof id === "string" ? ((dosyaIdx.get(id)?.muvekkiller as string[] | undefined) ?? []) : []);
  void dosyaMuv;

  // numbers: above the highest M in use, the hand-kept floor and the retired ones
  let sonNo = 0;
  const say = (id: string): void => {
    const x = kimlikCoz(id);
    if (x?.seri === "M") sonNo = Math.max(sonNo, x.sayi);
  };
  for (const m of muvekkiller) say(m.id);
  for (const s of k.silinenler ?? []) say(s.id);
  for (const [seri, n] of Object.entries(g.baglanti.numaralar)) if (seri.trim().toUpperCase() === "M" && Number.isFinite(n)) sonNo = Math.max(sonNo, Math.trunc(n));

  const olusturulan = new Map<string, { kayit: Kayit; grup: Grup; tarihler: (string | null)[]; tahsilat: number; masraf: number }>();
  const kesim = gunEkle(g.devirGunu, -730);

  const olustur = (gruplar: Grup[]): void => {
    for (const grup of gruplar.sort((a, b) => (a.anahtar < b.anahtar ? -1 : a.anahtar > b.anahtar ? 1 : 0))) {
      let o = olusturulan.get(grup.anahtar);
      if (!o) {
        sonNo++;
        const id = `M-${String(sonNo).padStart(4, "0")}`;
        const etiketler = [...grup.etiketler.keys()];
        const gorunen = etiketler.map((e) => ({ e, kelime: e.split(/\s+/).filter((w) => !UNVAN.has(baslikNorm(w).toLowerCase())) })).sort((a, b) => a.kelime.length - b.kelime.length || a.e.length - b.e.length)[0];
        const ad = tarafAdi((gorunen?.kelime.join(" ") || etiketler[0]) ?? "").deger;
        const digerleri = [...new Set(etiketler.map((e) => tarafAdi(e).deger))].filter((e) => e !== ad);
        const genel = grup.anahtar !== "" && grup.anahtar.split(" ").every((w) => GENEL_SOZLER.includes(w));
        const kayit: Kayit = { id, ad, ...(digerleri.length ? { digerAdlar: digerleri } : {}), durum: "Aktif", eksikBilgi: true, ...(genel ? { etiketGibi: true } : {}), kaynak: { dosya: "aktarım", sekme: "gelir tablosu", satir: 0, olusturan: "aktarım", neden: "gelir tablosu etiketi" } };
        muvekkiller.push(kayit);
        o = { kayit, grup: { anahtar: grup.anahtar, etiketler: new Map<string, number>(), satirlar: [] as { r: Kayit; t: Tur }[] }, tarihler: [], tahsilat: 0, masraf: 0 };
        olusturulan.set(grup.anahtar, o);
      }
      for (const [e, n] of grup.etiketler) o.grup.etiketler.set(e, (o.grup.etiketler.get(e) ?? 0) + n);
      for (const { r, t } of grup.satirlar) {
        baglaYaz(r, t, o.kayit.id);
        r.muvekkilEslesme = "olusturuldu";
        topla.eslesmeYontemleri.olusturuldu = (topla.eslesmeYontemleri.olusturuldu ?? 0) + 1;
        o.grup.satirlar.push({ r, t });
        const tarih = t.kol === "dosyalar" ? r.acilis : t.kol === "anlasmalar" ? r.sozlesmeTarihi : r.tarih;
        o.tarihler.push(typeof tarih === "string" ? tarih : null);
        if (t.kol === "tahsilatlar" && typeof r.net === "number") o.tahsilat += r.net;
        if (t.kol === "masraflar" && typeof r.gider === "number") o.masraf += r.gider;
      }
    }
  };

  const grupla = (bekleyen: { r: Kayit; t: Tur; etiket: string }[]): Grup[] => {
    const m = new Map<string, Grup>();
    for (const { r, t, etiket } of bekleyen) {
      const a = etiketAnahtari(etiket);
      const gr: Grup = m.get(a) ?? { anahtar: a, etiketler: new Map<string, number>(), satirlar: [] };
      gr.etiketler.set(etiket, (gr.etiketler.get(etiket) ?? 0) + 1);
      gr.satirlar.push({ r, t });
      m.set(a, gr);
    }
    return [...m.values()];
  };

  // the dosyas' own parties, for the third step: a name that is a party (not the karşı taraf) of exactly one dosya
  const tarafIndeksi = (): Map<string, Set<string>> => {
    const idx = new Map<string, Set<string>>();
    const adlar = (r: Kayit, alan: string): string[] => [...(typeof r[alan] === "string" ? [r[alan] as string] : []), ...(Array.isArray(r[`${alan}Listesi`]) ? (r[`${alan}Listesi`] as string[]) : [])];
    const karsi = new Map<string, Set<string>>();
    for (const d of dosyalar) karsi.set(d.id, new Set(adlar(d, "karsi").map(etiketAnahtari)));
    const koy = (dosya: string, ad: string): void => {
      const a = etiketAnahtari(ad);
      if (a === "" || karsi.get(dosya)?.has(a) || dosyaMuvI(dosya).length === 0) return;
      const s = idx.get(a) ?? new Set<string>();
      s.add(dosya);
      idx.set(a, s);
    };
    for (const u of k.durusmalar ?? []) {
      if (typeof u.dosya !== "string") continue;
      for (const alan of ["davaci", "davali"]) for (const ad of adlar(u, alan)) koy(u.dosya, ad);
    }
    for (const d of dosyalar) if (typeof d.muvekkilEtiketi === "string") koy(d.id, d.muvekkilEtiketi);
    return idx;
  };

  const adayKur = () => kismiIndeksiKur(muvekkiller);

  const isle = (turler: readonly Tur[], taraflar: boolean): void => {
    const kismiAra = adayKur();
    const idx = taraflar ? tarafIndeksi() : new Map<string, Set<string>>();
    const bekleyen: { r: Kayit; t: Tur; etiket: string }[] = [];
    for (const t of turler) {
      for (const r of k[t.kol] ?? []) {
        const mevcut = baglariOku(r, t);
        const etiket = typeof r.muvekkilEtiketi === "string" ? r.muvekkilEtiketi : "";
        const dosyadan = t.kol === "dosyalar" ? [] : dosyaMuvI(r.dosya);
        if (mevcut.length > 0) {
          // a tie made from a label: the row's own dosya has the last word
          if (typeof r.muvekkilEslesme === "string" && r.muvekkilEslesme !== "olusturuldu" && dosyadan.length > 0 && !dosyadan.includes(mevcut[0] ?? "")) {
            topla.dosyaKazandilar.push({ koleksiyon: t.kol, id: r.id, etiket, eski: mevcut[0] ?? "", yeni: dosyadan[0] ?? "" });
            baglaYaz(r, t, dosyadan[0] ?? "");
            r.muvekkilEslesme = "dosya";
          }
          continue;
        }
        if (dosyadan.length > 0) {
          if (etiket !== "") topla.dosyaKazandilar.push({ koleksiyon: t.kol, id: r.id, etiket, eski: "", yeni: dosyadan[0] ?? "" });
          baglaYaz(r, t, dosyadan[0] ?? "");
          r.muvekkilEslesme = "dosya";
          continue;
        }
        if (etiket === "") continue;
        // 3: the label as a party of exactly one dosya
        const tarafDosyalari = idx.get(etiketAnahtari(etiket));
        if (tarafDosyalari?.size === 1) {
          baglaYaz(r, t, dosyaMuvI([...tarafDosyalari][0])[0] ?? "");
          r.muvekkilEslesme = "taraf";
          continue;
        }
        // 4: the label fits several müvekkil that are possible duplicates of one another
        const adaylar = kismiAra(etiket);
        if (adaylar.length >= 2 && adaylar.every((a, i) => adaylar.every((b, j) => i >= j || topla.ciftVarMi(a.id, b.id)))) {
          const en = [...adaylar].sort((a, b) => (kimlikCoz(a.id)?.sayi ?? 0) - (kimlikCoz(b.id)?.sayi ?? 0))[0];
          baglaYaz(r, t, en?.id ?? "");
          r.muvekkilEslesme = "ciftGrup";
          topla.ciftGrubaSatir(adaylar.map((a) => a.id), en?.id ?? "");
          continue;
        }
        bekleyen.push({ r, t, etiket });
      }
    }
    olustur(grupla(bekleyen));
  };

  isle(PARA_TURLERI.slice(0, 1), true);
  isle(PARA_TURLERI.slice(1), true);

  // every tied row says how
  for (const t of PARA_TURLERI) {
    for (const r of k[t.kol] ?? []) {
      if (typeof r.muvekkilEslesme === "string" && r.muvekkilEslesme !== "olusturuldu") topla.eslesmeYontemleri[r.muvekkilEslesme] = (topla.eslesmeYontemleri[r.muvekkilEslesme] ?? 0) + 1;
    }
  }

  // the records made: their durum from the age of their rows, their worklist line
  for (const o of olusturulan.values()) {
    if (o.tarihler.length > 0 && o.tarihler.every((x) => x !== null && x < kesim)) o.kayit.durum = "Pasif";
    topla.olusturulanMuvekkiller.push({
      id: o.kayit.id,
      ad: String(o.kayit.ad),
      etiketler: [...o.grup.etiketler.entries()].map(([ad, sayi]) => ({ ad, sayi })).sort((a, b) => b.sayi - a.sayi || a.ad.localeCompare(b.ad, "tr")),
      satir: o.grup.satirlar.length,
      tahsilat: o.tahsilat,
      masraf: o.masraf,
      etiketGibi: o.kayit.etiketGibi === true,
    });
  }
  topla.olusturulanMuvekkiller.sort((a, b) => Number(b.etiketGibi) - Number(a.etiketGibi) || (a.id < b.id ? -1 : 1));
  muvekkiller.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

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
      let m = dosyaMuvI(r.dosya);
      if (m.length === 0 && typeof r.muvekkil === "string" && r.muvekkil !== "") m = [r.muvekkil];
      if (m.length === 0 && typeof r.dosya !== "string") {
        const d = metinden(r);
        if (d) {
          m = dosyaMuvI(d);
          if (m.length > 0) {
            r.dosya = d;
            r.baglanma = "metin";
          }
        }
      }
      if (m.length > 0) r.muvekkiller = [...m];
      else {
        const neden = typeof r.dosya === "string" ? (dosyaIdler.has(r.dosya) ? "dosyanın müvekkili yok" : "dosya kaydı yok") : "dosya ve müvekkil yok; metinde tek dosya numarası ya da esas yok";
        topla.baglanamayanlar.push({ koleksiyon: kol, id: r.id, neden });
      }
    }
  }
  const anlasmaMuv = new Map((k.anlasmalar ?? []).map((a) => [a.id, muvekkilleriOku(a)]));
  for (const r of k.taksitler ?? []) {
    const m = anlasmaMuv.get(typeof r.anlasma === "string" ? r.anlasma : "") ?? [];
    if (m.length > 0) r.muvekkil = m[0];
    else topla.baglanamayanlar.push({ koleksiyon: "taksitler", id: r.id, neden: "anlaşmanın müvekkili yok" });
  }
  for (const t of PARA_TURLERI) {
    for (const r of k[t.kol] ?? []) {
      if (baglariOku(r, t).length > 0) continue;
      const neden = t.kol === "dosyalar" ? "dosyanın müvekkili yok" : r.muvekkilYok === true ? "müvekkil değil olarak işaretli satır; dosya da yok" : "müvekkil hücresi boş, dosya yok";
      topla.baglanamayanlar.push({ koleksiyon: t.kol, id: r.id, neden });
    }
  }
}
