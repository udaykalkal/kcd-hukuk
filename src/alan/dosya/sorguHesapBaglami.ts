import { liraMetni, kurusOku, type Kurus } from "../../cekirdek/para";
import { baslikNorm } from "../../cekirdek/metin";

/** A name folded to lower-case a–z (words of the tables below are written that way). */
const katla = (s: string): string => baslikNorm(s).toLowerCase();
import { tarihOku } from "../../cekirdek/tarih";
import { MASRAF_DEFTER_ALAN } from "../../sema/masraf";
import { TEBLIGAT_ALAN } from "../../sema/kayitlar";
import { tabloOku } from "../../sema/oku";
import { karsiTarafta } from "../belge/belgeTurleri";
import { herHesap } from "../hesap/herHesap";
import { hesapTanimi } from "../hesap/sorguKatalog";
import { gorunenEsas, gorunenMahkeme } from "../yazim/gorunum";
import { HESAP_BAGLAMI, type BaglamKurali, type KesinKaynak, type KuralAdi, type ListeAdi } from "./hesapBaglamVeri";
import { borcluOdemeleri } from "./sorguBorcluOdemesi";
import { dosyaBul, type OfisFotografi, type OfisIzgara } from "./sorgular";

/** One row a list offers: a record of the file with its number, day and amount (never summed silently). */
export interface OneriSatiri {
  kayitNo: string;
  /** `YYYY-MM-DD`, empty when the record has no readable day. */
  tarih: string;
  aciklama: string;
  /** Null for a record that holds no amount (a tebligat). */
  tutar: Kurus | null;
  /** The stage of a debtor payment (`once`, `sonra`, `satis`), empty for every other row. */
  evre?: string;
}

/** C-baglam: what the file offers one field. `kesin` may be placed at open; `kural` and `liste` are only offered (one press). */
export interface Oneri {
  /** The calculator's field name (`alan.ad` of the catalogue). */
  alan: string;
  /** In the form's own writing (money `1.000,00`, a day `2026-11-12`, a choice's value); empty for a list. */
  deger: string;
  /** "Dosya İ-0007 · Takip tarihi" */
  kaynak: string;
  tur: "kesin" | "kural" | "liste";
  satirlar?: OneriSatiri[];
}

export interface HesapBaglami {
  dosya: { no: string; ad: string } | null;
  oneriler: Oneri[];
  /** A line to show beside a field (the client's side for a kabul / ret pair); not a value. */
  ipuclari: { alan: string; metin: string }[];
}

const bos = (dosya: HesapBaglami["dosya"] = null): HesapBaglami => ({ dosya, oneriler: [], ipuclari: [] });

// ---------------------------------------------------------------- the rule of one field

/** The rule that holds for one field of one calculator: its own entry, a table-fed field, or the calculator's reason. */
export function alanKurali(hesapId: string, alanAd: string): BaglamKurali | null {
  const t = hesapTanimi(hesapId);
  const alan = t?.alanlar.find((a) => a.ad === alanAd);
  if (!t || !alan) return null;
  const veri = HESAP_BAGLAMI[hesapId];
  const kendi = veri?.alanlar[alanAd];
  if (kendi) return kendi;
  if (alan.tablo) return { tur: "yok", neden: `Resmî tablodan gelir (${alan.tablo.ad}); dosyadan alınmaz.` };
  return veri ? { tur: "yok", neden: veri.varsayilan } : null;
}

// ---------------------------------------------------------------- word tables (court kinds)

type HarcMahkeme = "sulh" | "asliye" | "bam";

/** Words of a court's name (folded to A–Z, see `baslikNorm`) by the three kinds of the başvurma harcı. An unknown court is nothing. */
const HARC_KELIMELERI: readonly { id: HarcMahkeme; kelimeler: readonly string[] }[] = [
  { id: "sulh", kelimeler: ["sulh hukuk"] },
  { id: "asliye", kelimeler: ["asliye", "is mahkemesi", "aile mahkemesi", "tuketici mahkemesi", "ticaret mahkemesi", "idare mahkemesi", "vergi mahkemesi", "kadastro mahkemesi", "fikri ve sinai"] },
  { id: "bam", kelimeler: ["bolge adliye", "istinaf", "yargitay"] },
];

/** The same for the ten courts and offices of the maktu AAÜT table (`MAKTU_YERLER`); the value is the table's own name. */
const VEKALET_KELIMELERI: readonly { id: string; kelimeler: readonly string[] }[] = [
  { id: "Sulh hukuk mahkemesi", kelimeler: ["sulh hukuk"] },
  { id: "Asliye hukuk mahkemesi", kelimeler: ["asliye hukuk"] },
  { id: "Asliye ticaret mahkemesi", kelimeler: ["asliye ticaret", "ticaret mahkemesi"] },
  { id: "İş mahkemesi", kelimeler: ["is mahkemesi"] },
  { id: "Tüketici mahkemesi", kelimeler: ["tuketici mahkemesi"] },
  { id: "Aile mahkemesi", kelimeler: ["aile mahkemesi"] },
  { id: "İcra mahkemesi", kelimeler: ["icra hukuk", "icra mahkemesi"] },
  { id: "İcra dairesi", kelimeler: ["icra dairesi", "icra mudurlugu"] },
  { id: "Bölge adliye mahkemesi", kelimeler: ["bolge adliye", "istinaf"] },
  { id: "Yargıtay", kelimeler: ["yargitay"] },
];

/** The one kind a name matches; two different kinds (or none) give nothing. */
function tekTur<T extends string>(ad: string, tablo: readonly { id: T; kelimeler: readonly string[] }[]): T | null {
  const n = katla(ad);
  if (!n) return null;
  const bulunan = tablo.filter((t) => t.kelimeler.some((k) => n.includes(k))).map((t) => t.id);
  return bulunan.length === 1 ? (bulunan[0] ?? null) : null;
}

export const harcMahkemesi = (merci: string): HarcMahkeme | null => tekTur(merci, HARC_KELIMELERI);
export const vekaletMahkemesi = (merci: string): string | null => tekTur(merci, VEKALET_KELIMELERI);

/** The words of an arabuluculuk file's UYUŞMAZLIK TÜRÜ by the seven kinds of the tariff. */
const ARB_KELIMELERI: readonly { id: string; kelimeler: readonly string[] }[] = [
  { id: "aile", kelimeler: ["aile"] },
  { id: "ticari", kelimeler: ["ticari", "ticaret"] },
  { id: "isci", kelimeler: ["isci", "is hukuku", "is uyusmaz"] },
  { id: "tuketici", kelimeler: ["tuketici"] },
  { id: "kira", kelimeler: ["kira"] },
  { id: "ortaklik", kelimeler: ["ortakligin giderilmesi", "ortaklik"] },
];
const ARB_ANLASMA = ["anlasildi", "anlasma saglandi", "anlasmayla", "anlasma ile", "olumlu"];
const ARB_ANLASMAMA = ["anlasilamadi", "anlasma saglanamadi", "anlasmama", "anlasmamis", "anlasmadi", "olumsuz"];

// ---------------------------------------------------------------- rows of the file

const GUN_ISO = /^\d{4}-\d{2}-\d{2}$/;
const gunOku = (ham: string | undefined): string => {
  const t = tarihOku((ham ?? "").trim());
  return t.ok && GUN_ISO.test(t.deger) ? t.deger : "";
};
const paraOku = (ham: string | undefined): Kurus | null => {
  const t = (ham ?? "").trim();
  if (!t) return null;
  const k = kurusOku(t.replace(/\s*(?:TL|₺)\s*$/iu, ""));
  return k.ok ? k.deger : null;
};

/** Expense words per list (folded text of the row's NEVİ and AÇIKLAMA). */
const MASRAF_KELIMELERI: Readonly<Record<"masrafIcra" | "masrafHarc" | "masrafBilirkisi" | "masrafKesif" | "masrafTanik" | "masrafPaylastirma", readonly string[]>> = {
  masrafIcra: ["icra", "takip", "tebligat", "posta", "ptt", "haciz", "muhafaza"],
  masrafHarc: ["harc"],
  masrafBilirkisi: ["bilirkisi"],
  masrafKesif: ["kesif"],
  masrafTanik: ["tanik"],
  masrafPaylastirma: ["paylastirma", "paraya cevirme", "satis", "ihale", "kiymet"],
};

/** A removed, cancelled or refunded ledger row never counts (the same words as the ledger queries). */
const sayilmaz = (durum: string): boolean => /^(silindi|iptal|iade)/.test(durum.trim().toLocaleLowerCase("tr"));

/** The expense rows (money out: GİDER) of one file whose NEVİ or AÇIKLAMA carries one of the words. An advance (money in) is never offered. */
function masrafSatirlari(foto: OfisFotografi, dosyaNo: string, ad: keyof typeof MASRAF_KELIMELERI): OneriSatiri[] {
  const grid = foto.masraf;
  if (!grid || grid.length === 0) return [];
  const okunan = tabloOku(grid[0] ?? [], grid.slice(1), MASRAF_DEFTER_ALAN);
  if (!okunan.ok) return [];
  const kelimeler = MASRAF_KELIMELERI[ad];
  const sonuc: OneriSatiri[] = [];
  for (const s of okunan.deger.satirlar) {
    if ((s.dosyaNo ?? "").trim().toUpperCase() !== dosyaNo.toUpperCase()) continue;
    if (sayilmaz(s.durum ?? "")) continue;
    if (foto.emekli.has((s.kayit ?? "").trim())) continue;
    const gider = paraOku(s.gider);
    if (gider === null || gider <= 0) continue;
    const metin = katla(`${s.nevi ?? ""} ${s.aciklama ?? ""}`);
    if (!kelimeler.some((w) => metin.includes(w))) continue;
    // the cover works out the tahsil harcı itself: a "Tahsil harcı" expense is never offered into İcra masrafları (it would be counted twice)
    if (ad === "masrafIcra" && metin.includes("tahsil harc")) continue;
    sonuc.push({ kayitNo: (s.kayit ?? "").trim(), tarih: gunOku(s.tarih), aciklama: [s.nevi, s.aciklama].map((x) => (x ?? "").trim()).filter(Boolean).join(" · "), tutar: gider });
  }
  return sirala(sonuc);
}

const sirala = (l: OneriSatiri[]): OneriSatiri[] => l.sort((a, b) => a.tarih.localeCompare(b.tarih) || a.kayitNo.localeCompare(b.kayitNo));

/** The tebligat rows of one file that have a readable day (a row the lawyer set aside as "Yoksayıldı" is left out). */
function tebligatSatirlari(foto: OfisFotografi, dosyaNo: string): OneriSatiri[] {
  const grid = foto.tebligatlar;
  if (!grid || grid.length === 0) return [];
  const okunan = tabloOku(grid[0] ?? [], grid.slice(1), TEBLIGAT_ALAN);
  if (!okunan.ok) return [];
  const sonuc: OneriSatiri[] = [];
  for (const s of okunan.deger.satirlar) {
    if ((s.dosyaNo ?? "").trim().toUpperCase() !== dosyaNo.toUpperCase()) continue;
    if (/^yoksay/i.test((s.durum ?? "").trim()) || foto.emekli.has((s.kayit ?? "").trim())) continue;
    const gun = gunOku(s.teblig);
    if (!gun) continue;
    sonuc.push({ kayitNo: (s.kayit ?? "").trim(), tarih: gun, aciklama: (s.konu ?? "").trim() || "Tebligat", tutar: null });
  }
  return sirala(sonuc);
}

const LISTE_ADI: Readonly<Record<ListeAdi, string>> = {
  masrafIcra: "Masraf defteri · icra ve tebligat giderleri",
  masrafHarc: "Masraf defteri · harç giderleri",
  masrafBilirkisi: "Masraf defteri · bilirkişi giderleri",
  masrafKesif: "Masraf defteri · keşif giderleri",
  masrafTanik: "Masraf defteri · tanık giderleri",
  masrafPaylastirma: "Masraf defteri · paraya çevirme ve paylaştırma giderleri",
  tebligat: "Tebligat kayıtları",
  borcluOdemesi: "Borçlu ödemeleri",
};

function listeSatirlari(foto: OfisFotografi, dosyaNo: string, tur: "dava" | "icra" | "sorusturma" | "arabuluculuk", liste: ListeAdi): OneriSatiri[] {
  if (liste === "tebligat") return tebligatSatirlari(foto, dosyaNo);
  // the debtor's payments are recorded on an icra file only
  if (liste === "borcluOdemesi") return tur === "icra" ? borcluOdemeleri(foto, dosyaNo).map((o) => ({ kayitNo: o.kayitNo, tarih: o.gun, aciklama: [o.yer === "haricen" ? "Haricen ödendi" : "İcra dairesine ödendi", o.not].filter(Boolean).join(" · "), tutar: o.tutar, evre: o.evre })) : [];
  return masrafSatirlari(foto, dosyaNo, liste);
}

// ---------------------------------------------------------------- the answer

type Dosya = { no: string; tur: "dava" | "icra" | "sorusturma" | "arabuluculuk"; satir: Readonly<Record<string, string>> };

/** The value of an exact fact and the words of its source line; null when the file does not hold it. */
function kesinDeger(d: Dosya, kaynak: KesinKaynak): { deger: string; kaynak: string } | null {
  if (kaynak === "icraAcilis") {
    const g = d.tur === "icra" ? gunOku(d.satir.acilis) : "";
    return g ? { deger: g, kaynak: `Dosya ${d.no} · Takip tarihi` } : null;
  }
  if (kaynak === "icraAlacak") return d.tur === "icra" ? para(d, "alacak", "Alacak tutarı") : null;
  if (kaynak === "icraKesinlesenYaDaAlacak") return d.tur === "icra" ? (para(d, "kesinlesen", "Takipte kesinleşen miktar") ?? para(d, "alacak", "Alacak tutarı")) : null;
  return d.tur === "dava" ? para(d, "davaDegeri", "Dava değeri") : null;
}

/** The value of a rule worked out from the file; null when the rule says nothing for this file. */
function kuralDeger(d: Dosya, kural: KuralAdi): { deger: string; kaynak: string } | null {
  const merci = (d.satir.merci ?? "").trim();
  switch (kural) {
    case "harcMahkeme": {
      const id = harcMahkemesi(merci);
      return id ? { deger: id, kaynak: `Dosya ${d.no} · Mahkeme: ${gorunenMahkeme(merci)}` } : null;
    }
    case "vekaletMahkeme": {
      const id = vekaletMahkemesi(merci);
      return id ? { deger: id, kaynak: `Dosya ${d.no} · Mahkeme: ${gorunenMahkeme(merci)}` } : null;
    }
    case "kiraDavaTarihi": {
      const g = d.tur === "dava" && katla(d.satir.davaTuru ?? "") === "kira tahliye" ? gunOku(d.satir.acilis) : "";
      return g ? { deger: g, kaynak: `Dosya ${d.no} · Dava tarihi (dava türü: kira / tahliye)` } : null;
    }
    case "arbTur": {
      const id = d.tur === "arabuluculuk" ? tekTur(d.satir.konu ?? "", ARB_KELIMELERI) : null;
      return id ? { deger: id, kaynak: `Dosya ${d.no} · Uyuşmazlık türü: ${(d.satir.konu ?? "").trim()}` } : null;
    }
    case "arbSonuc": {
      if (d.tur !== "arabuluculuk") return null;
      const n = katla(d.satir.asama ?? "");
      const hayir = ARB_ANLASMAMA.some((w) => n.includes(w));
      const evet = ARB_ANLASMA.some((w) => n.includes(w));
      return evet !== hayir ? { deger: evet ? "evet" : "hayir", kaynak: `Dosya ${d.no} · Sonuç: ${(d.satir.asama ?? "").trim()}` } : null;
    }
    case "anaparaDosya":
      return d.tur === "icra" ? para(d, "alacak", "Alacak tutarı") : d.tur === "dava" ? para(d, "davaDegeri", "Dava değeri") : null;
    case "tarafEtiketi":
      return null;
  }
}

function para(d: Dosya, alan: string, ad: string): { deger: string; kaynak: string } | null {
  const k = paraOku(d.satir[alan]);
  return k !== null && k > 0 ? { deger: liraMetni(k), kaynak: `Dosya ${d.no} · ${ad}` } : null;
}

/** "Müvekkil davacı: …" for the kabul / ret pair; nothing when the client's side is not written. */
function tarafIpucu(d: Dosya, alanAd: string): string | null {
  const sifat = (d.satir.sifat ?? "").trim();
  if (!sifat || d.tur === "sorusturma") return null;
  const karsida = karsiTarafta(sifat);
  const bizim = alanAd === "kabul" ? !karsida : karsida;
  return alanAd === "kabul"
    ? `Müvekkil ${sifat.toLocaleLowerCase("tr")}: kabul edilen tutar ${bizim ? "müvekkil lehine hükmedilen tutardır" : "karşı taraf lehine hükmedilen tutardır"}. Tutar kararda yazar; dosyada tutulmaz.`
    : `Müvekkil ${sifat.toLocaleLowerCase("tr")}: reddedilen tutar ${bizim ? "müvekkil aleyhine reddedilen tutardır" : "karşı tarafın reddedilen talebidir"}. Tutar kararda yazar; dosyada tutulmaz.`;
}

function dosyaAdi(d: Dosya): string {
  const yer = [gorunenMahkeme((d.satir.merci ?? "").trim()), gorunenEsas((d.satir.esas ?? "").trim())].map((x) => x.trim()).filter(Boolean).join(" ");
  return yer || (d.satir.muvekkil ?? "").trim() || d.no;
}

/**
 * C-baglam: what the file `dosyaNo` offers the calculator `hesapId`, field by field (`HESAP_BAGLAMI`). `kesin` offers may be
 * placed in the field at open with their source; `kural` and `liste` are only offered. A field that is the lawyer's choice, or
 * that the file cannot know, never appears. An unknown court, a missing value or an unreadable day fills nothing.
 */
export function hesapBaglami(foto: OfisFotografi | null, dosyaNo: string, hesapId: string): HesapBaglami {
  const no = (dosyaNo ?? "").trim();
  if (!foto || !no) return bos();
  const izgara: OfisIzgara = { ...foto, emekli: [...foto.emekli] };
  const b = dosyaBul(izgara, no);
  if (!b) return bos();
  const d: Dosya = { no, tur: b.tur, satir: b.satir };
  const sonuc = bos({ no, ad: dosyaAdi(d) });
  const t = hesapTanimi(hesapId);
  if (!t) return sonuc;
  for (const alan of t.alanlar) {
    const kural = alanKurali(hesapId, alan.ad);
    if (!kural) continue;
    if (kural.tur === "kesin") {
      const v = kesinDeger(d, kural.kaynak);
      if (v) sonuc.oneriler.push({ alan: alan.ad, deger: v.deger, kaynak: v.kaynak, tur: "kesin" });
    } else if (kural.tur === "kural") {
      if (kural.kural === "tarafEtiketi") {
        const metin = tarafIpucu(d, alan.ad);
        if (metin) sonuc.ipuclari.push({ alan: alan.ad, metin });
        continue;
      }
      const v = kuralDeger(d, kural.kural);
      if (v) sonuc.oneriler.push({ alan: alan.ad, deger: v.deger, kaynak: v.kaynak, tur: "kural" });
    } else if (kural.tur === "liste") {
      const satirlar = listeSatirlari(foto, no, d.tur, kural.liste);
      if (satirlar.length > 0) sonuc.oneriler.push({ alan: alan.ad, deger: "", kaynak: `Dosya ${no} · ${LISTE_ADI[kural.liste]}`, tur: "liste", satirlar });
    }
  }
  return sonuc;
}

/** The count script's counter ("baglam"): the ids of the catalogue whose entry is missing, empty, or does not match the real field list. */
export function baglamEksikleri(): string[] {
  return herHesap((h) => h)
    .filter(({ h }) => {
      const veri = HESAP_BAGLAMI[h.id];
      if (!veri || !veri.varsayilan) return true;
      const adlar = new Set(h.alanlar.map((a) => a.ad));
      return Object.keys(veri.alanlar).some((ad) => !adlar.has(ad)) || h.alanlar.some((a) => !alanKurali(h.id, a.ad));
    })
    .map(({ h }) => h.id);
}
