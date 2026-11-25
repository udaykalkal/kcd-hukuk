import { DURUM } from "../../sema/durumlar";
import { cokluAd, kisiAdi, tarafAdi } from "./ad";
import { eposta, listeDegeri, sorumluKisa, telefon, type EkipUyesi } from "./kisa";
import { esasNo, mahkemeAdi } from "./mahkeme";
import { isMetni, konu } from "./metin";
import { tarihYaz } from "./tarih";
import { birak, type Yazim } from "./tip";

/** The states of a müvekkil: "Aday" is a person who is not yet a client. */
export const MUVEKKIL_DURUMLARI: readonly string[] = ["Aktif", "Pasif", "Aday", "Birleştirildi"];

/** The kinds of record the rules run over. A toplantı is a görev row whose TÜR is Toplantı. */
export type YazimTuru = "muvekkil" | "dosya" | "durusma" | "gorev" | "toplanti" | "not" | "sure";
export const YAZIM_TURLERI: readonly YazimTuru[] = ["muvekkil", "dosya", "durusma", "gorev", "toplanti", "not", "sure"];
export const YAZIM_TUR_ADI: Readonly<Record<YazimTuru, string>> = { muvekkil: "Müvekkil", dosya: "Dosya", durusma: "Duruşma", gorev: "Görev", toplanti: "Toplantı", not: "Not", sure: "Süre" };

type Kural = "kisi" | "taraf" | "mahkeme" | "esas" | "konu" | "metin" | "sorumlu" | "telefon" | "eposta" | "muvekkilTur" | "muvekkilDurum" | "dosyaDurum" | "tarih" | "oku";

/** Which rule each field of each kind is written by (field names of the schema). */
const KURALLAR: Readonly<Record<YazimTuru, Readonly<Record<string, Kural>>>> = {
  muvekkil: { ad: "taraf", telefon: "telefon", eposta: "eposta", sorumlu: "sorumlu", yetkili: "kisi", tur: "muvekkilTur", durum: "muvekkilDurum" },
  dosya: { muvekkil: "taraf", karsi: "taraf", merci: "mahkeme", esas: "esas", konu: "konu", sorumlu: "sorumlu", durum: "dosyaDurum", karsiVekil: "kisi", acilis: "tarih", kapanis: "tarih", not: "oku" },
  durusma: { tarih: "tarih", saat: "oku", davaci: "taraf", davali: "taraf", mahkeme: "mahkeme", esas: "esas", konu: "konu", not: "metin", sonuc: "metin" },
  gorev: { son: "tarih", saat: "oku", gorev: "metin", not: "metin", sorumlu: "sorumlu", atayan: "sorumlu" },
  toplanti: { son: "tarih", saat: "oku", gorev: "metin", not: "metin", sorumlu: "sorumlu", atayan: "sorumlu" },
  not: { not: "metin", kim: "sorumlu" },
  sure: { baslangic: "tarih", son: "tarih", guvenli: "tarih", sorumlu: "sorumlu", onaylayan: "sorumlu", tamamlayan: "sorumlu", kim: "sorumlu" },
};

/** The name of the writing rule a field is written by (`taraf`, `mahkeme`, `sorumlu` …), or null when it has none. */
export const yazimKuralAdi = (tur: YazimTuru, alan: string): string | null => KURALLAR[tur][alan] ?? null;

/** The fields of a kind that have a writing rule. */
export const yazimAlanlari = (tur: YazimTuru): readonly string[] => Object.keys(KURALLAR[tur]);

export interface YazimBaglami {
  /** Short names of the team. */
  ekip: readonly EkipUyesi[];
}

/** A sorumlu cell may hold several short names ("AB, GCB"): each is placed, the separators stay. */
function sorumluDegeri(girdi: string, ekip: readonly EkipUyesi[]): Yazim {
  const parcalar = girdi.split(/(\s*[,;/+]\s*)/);
  let degisti = false;
  const yeni: string[] = [];
  for (let i = 0; i < parcalar.length; i++) {
    const p = parcalar[i] ?? "";
    if (i % 2 === 1) {
      yeni.push(p);
      continue;
    }
    if (p.trim() === "") {
      yeni.push(p);
      continue;
    }
    const k = sorumluKisa(p, ekip);
    if (!k) return birak(girdi, "ekipDisi");
    if (k.soru) return birak(girdi, "ekipBirdenCok");
    yeni.push(k.deger);
    if (k.deger !== p) degisti = true;
  }
  return degisti ? { deger: yeni.join(""), degisti: true } : { deger: girdi, degisti: false };
}

/** One value through the rule of its field; null when the field has no rule. A text with a source note in it is a question (the note has no cell of its own yet). */
export function alanYaz(tur: YazimTuru, alan: string, deger: string, b: YazimBaglami, dosyaTuru?: string): Yazim | null {
  const kural = KURALLAR[tur][alan];
  if (!kural) return null;
  if (kural === "konu" && dosyaTuru === "arabuluculuk") return null;
  switch (kural) {
    case "kisi":
      return kisiAdi(deger);
    case "taraf":
      return tarafAdi(deger);
    case "mahkeme":
      return mahkemeAdi(deger);
    case "esas":
      return esasNo(deger);
    case "konu":
      return konu(deger);
    case "telefon":
      return telefon(deger);
    case "eposta":
      return eposta(deger);
    case "sorumlu":
      return sorumluDegeri(deger, b.ekip);
    case "muvekkilTur":
      return listeDegeri(deger, ["Gerçek kişi", "Tüzel kişi"]);
    case "muvekkilDurum":
      return listeDegeri(deger, MUVEKKIL_DURUMLARI);
    case "tarih":
      return tarihYaz(deger);
    case "oku":
      return { deger, degisti: false };
    case "dosyaDurum":
      return listeDegeri(deger, Object.values(DURUM));
    case "metin": {
      const r = isMetni(deger);
      return r.kaynak ? birak(deger, "kaynakNotu") : r;
    }
  }
}

/** For the commands: the value typed, in its corrected form; as typed when the field has no rule or the rules have a question (the command's own checks then decide). */
export function yazimDegeri(tur: YazimTuru, alan: string, deger: string, ekip: readonly EkipUyesi[], dosyaTuru?: string): string {
  if (deger.trim() === "") return deger;
  const r = alanYaz(tur, alan, deger.trim(), { ekip }, dosyaTuru);
  return r && !r.soru ? r.deger : deger;
}

/** A value of a short list in the list's spelling; as typed when it is not in the list. */
export function yazimListe(deger: string, liste: readonly string[]): string {
  if (deger.trim() === "") return deger;
  const r = listeDegeri(deger, liste);
  return r.soru ? deger : r.deger;
}

/**
 * A command's input with its typed text fields written by the rules. `harita` maps an input field to the field of the kind it is
 * written as; only strings and lists of strings that are present are touched, everything else passes through as given.
 * `mevcut` holds what the cells hold now: a typed value equal to its cell is left alone.
 */
export function girdiYaz<T extends object>(g: T, tur: YazimTuru, harita: Readonly<Record<string, string>>, ekip: readonly EkipUyesi[], dosyaTuru?: string, mevcut: Readonly<Record<string, string | null | undefined>> = {}): T {
  const kopya = { ...g } as Record<string, unknown>;
  for (const [girdiAlani, alan] of Object.entries(harita)) {
    const v = kopya[girdiAlani];
    // a value equal to what the cell holds is not a change by the person: it is left as it is
    if (typeof v === "string" && mevcut[girdiAlani] !== undefined && v.trim() === (mevcut[girdiAlani] ?? "").trim()) continue;
    if (typeof v === "string") kopya[girdiAlani] = yazimDegeri(tur, alan, v, ekip, dosyaTuru);
    else if (Array.isArray(v) && v.every((x) => typeof x === "string")) kopya[girdiAlani] = (v as string[]).map((x) => yazimDegeri(tur, alan, x, ekip, dosyaTuru));
  }
  return kopya as T;
}

/** The proposed separate names behind a question about a name, for the list that shows them. */
export const onerilenAdlar = (deger: string): string[] => cokluAd(deger);

export interface TaramaSatiri {
  tur: YazimTuru;
  kayitNo: string;
  /** The cells as they read, by field name. Only fields with a rule are looked at. */
  alanlar: Readonly<Record<string, string>>;
  /** The dosya's kind (`dava`, `icra`, `sorusturma`, `arabuluculuk`) where it changes a rule. */
  dosyaTuru?: string;
}

export interface Duzeltme {
  tur: YazimTuru;
  kayitNo: string;
  alan: string;
  eski: string;
  yeni: string;
}

/** A value the rules keep exactly as typed, with the kind of case: counted, nobody is asked. */
export interface Birakilan {
  tur: YazimTuru;
  kayitNo: string;
  alan: string;
  deger: string;
  birakildi: string;
}

export interface YazimSorusu {
  tur: YazimTuru;
  kayitNo: string;
  alan: string;
  deger: string;
  soru: string;
  /** For a name that may be several people: the separate names the rules propose. */
  adlar?: string[];
}

export interface TaramaSonucu {
  duzeltmeler: Duzeltme[];
  /** Always empty now: every case is settled by a rule. Kept so older callers still read. */
  sorular: YazimSorusu[];
  birakilanlar: Birakilan[];
  /** Corrections per kind and per `kind.field`. */
  turSayisi: Record<YazimTuru, number>;
  alanSayisi: Record<string, number>;
  /** Rows looked at, per kind. */
  satirSayisi: Record<YazimTuru, number>;
}

/**
 * What else a corrected cell writes in its row: an esas with a kind ("2023/1 Sor No") adds "Esas türü: Soruşturma" (and "Eski esas: …")
 * to the row's note when it is not there yet; a date cell that held an hour gives the hour to the row's hour field when that is empty.
 */
export function ekDuzeltmeler(tur: YazimTuru, alan: string, r: Yazim, alanlar: Readonly<Record<string, string>>): { alan: string; yeni: string }[] {
  const cikti: { alan: string; yeni: string }[] = [];
  if (alan === "esas" && "not" in KURALLAR[tur]) {
    const mevcut = alanlar.not ?? "";
    const ekle = [r.tur ? `Esas türü: ${r.tur}` : "", r.eski ? `Eski esas: ${r.eski}` : ""].filter((x) => x !== "" && !mevcut.includes(x));
    if (ekle.length) cikti.push({ alan: "not", yeni: [mevcut, ...ekle].filter((x) => x !== "").join("; ") });
  }
  if (r.saat && "saat" in KURALLAR[tur] && (alanlar.saat ?? "").trim() === "") cikti.push({ alan: "saat", yeni: r.saat });
  return cikti;
}

const sifir = (): Record<YazimTuru, number> => ({ muvekkil: 0, dosya: 0, durusma: 0, gorev: 0, toplanti: 0, not: 0, sure: 0 });

/** One row's corrections and questions. */
export function satirTara(s: TaramaSatiri, b: YazimBaglami): { duzeltmeler: Duzeltme[]; sorular: YazimSorusu[]; birakilanlar: Birakilan[] } {
  const duzeltmeler: Duzeltme[] = [];
  const sorular: YazimSorusu[] = [];
  const birakilanlar: Birakilan[] = [];
  for (const alan of yazimAlanlari(s.tur)) {
    const v = s.alanlar[alan] ?? "";
    if (v.trim() === "") continue;
    const r = alanYaz(s.tur, alan, v, b, s.dosyaTuru);
    if (!r) continue;
    if (r.birakildi) {
      birakilanlar.push({ tur: s.tur, kayitNo: s.kayitNo, alan, deger: v, birakildi: r.birakildi });
      continue;
    }
    if (r.soru) {
      const kural = KURALLAR[s.tur][alan];
      const adlar = kural === "taraf" || kural === "kisi" ? cokluAd(v) : [];
      sorular.push({ tur: s.tur, kayitNo: s.kayitNo, alan, deger: v, soru: r.soru, ...(adlar.length > 1 ? { adlar } : {}) });
    }
    else {
      if (r.degisti) duzeltmeler.push({ tur: s.tur, kayitNo: s.kayitNo, alan, eski: v, yeni: r.deger });
      for (const e of ekDuzeltmeler(s.tur, alan, r, s.alanlar)) duzeltmeler.push({ tur: s.tur, kayitNo: s.kayitNo, alan: e.alan, eski: s.alanlar[e.alan] ?? "", yeni: e.yeni });
    }
  }
  return { duzeltmeler, sorular, birakilanlar };
}

/** The deviation count: every proposed correction and every question over the rows given. Reads only. */
export function tara(satirlar: readonly TaramaSatiri[], b: YazimBaglami): TaramaSonucu {
  const sonuc: TaramaSonucu = { duzeltmeler: [], sorular: [], birakilanlar: [], turSayisi: sifir(), alanSayisi: {}, satirSayisi: sifir() };
  for (const s of satirlar) {
    sonuc.satirSayisi[s.tur]++;
    const r = satirTara(s, b);
    for (const d of r.duzeltmeler) {
      sonuc.duzeltmeler.push(d);
      sonuc.turSayisi[d.tur]++;
      const k = `${d.tur}.${d.alan}`;
      sonuc.alanSayisi[k] = (sonuc.alanSayisi[k] ?? 0) + 1;
    }
    sonuc.sorular.push(...r.sorular);
    sonuc.birakilanlar.push(...r.birakilanlar);
  }
  return sonuc;
}
