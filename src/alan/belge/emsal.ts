import { esnekJsonNesnesi, etiketliKayitlariOku } from "../../cekirdek/yapiliYanit";
import { atifListeMetni, atifMetni, type AtifGirdisi } from "./atif";
import type { Paragraf } from "./kagit";

/**
 * Emsal while writing: the legal questions the Agent reads from the draft, the fixed
 * rubric of the suitability score, the word-for-word match of a passage, the citation forms and the Atıf kontrolü. Pure:
 * the model's answers come in as text and leave as checked values; the passage is always copied by the program.
 */

/** For our side, against it, or neither. */
export type Yon = "lehe" | "aleyhe" | "notr";

/** The fixed rubric: the most points each part can give. The parts add up to 100. */
export const RUBRIK = { soru: 40, olay: 25, mahkeme: 15, guncel: 10, gerekce: 10 } as const;
export type RubrikParca = keyof typeof RUBRIK;
const PARCALAR = Object.keys(RUBRIK) as RubrikParca[];

/** A score as the program keeps it: every part within its bound, the total the sum of the parts. */
export interface Puan {
  parcalar: Record<RubrikParca, number>;
  toplam: number;
  /** One sentence of why. */
  neden: string;
  yon: Yon;
  /** The passage the model found relevant, as it wrote it; shown only if found word for word in the stored text. */
  alinti: string;
}

/** A legal question of the draft and the words it is searched with. */
export interface HukukiSoru {
  soru: string;
  sozler: string;
}

/** The life of a candidate while the draft is open. */
export type AdayDurumu = "aday" | "incelendi" | "eklendi" | "elendi";

/** A citation the draft remembers: which decision, the legal question it answered, and whether a passage was quoted. */
export interface Atif extends AtifGirdisi {
  kimlik: string;
  soru?: string;
  /** Put in as a summary in the lawyer's own words: nothing is quoted. */
  ozet?: true;
}

/**
 * What a model's answer holds, as plain records: the `@@` lines first (one record per `@@KAYIT`), else the first object of a
 * bare or fenced JSON answer under `ad` (its list), else nothing.
 */
function yanitKayitlari(metin: string, ad: string): Record<string, unknown>[] {
  const kayitlar = etiketliKayitlariOku(metin);
  if (kayitlar.length > 0) return kayitlar;
  const liste = esnekJsonNesnesi(metin)?.[ad];
  return Array.isArray(liste) ? liste.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object") : [];
}

const yazi = (x: unknown): string => (typeof x === "string" ? x.replace(/\s+/g, " ").trim() : "");

/** The questions of the model's answer: at most four, none empty, none twice. */
export function sorulariOku(metin: string): HukukiSoru[] {
  const cikti: HukukiSoru[] = [];
  for (const r of yanitKayitlari(metin, "sorular")) {
    const soru = yazi(r.soru).slice(0, 300);
    const sozler = yazi(r.sozler).slice(0, 200);
    if (!soru || !sozler || cikti.some((c) => c.soru.toLocaleLowerCase("tr") === soru.toLocaleLowerCase("tr"))) continue;
    cikti.push({ soru, sozler });
    if (cikti.length === 4) break;
  }
  return cikti;
}

/** The first sentence of a text, at most 240 characters. */
function tekCumle(t: string): string {
  const m = /^(.+?[.!?])(\s|$)/.exec(t);
  const c = (m?.[1] ?? t).trim();
  return c.length > 240 ? `${c.slice(0, 239).trimEnd()}…` : c;
}

/**
 * The rubric check of one score of the model: every part must be a number; it is rounded and kept within its bound; the
 * total is the sum of the parts, whatever the model wrote as its total. A score without all its parts is refused (null).
 */
export function puanDenetle(ham: unknown): Puan | null {
  if (!ham || typeof ham !== "object") return null;
  const r = ham as Record<string, unknown>;
  const parcalar = {} as Record<RubrikParca, number>;
  for (const p of PARCALAR) {
    const v = typeof r[p] === "string" ? Number(r[p]) : r[p];
    if (typeof v !== "number" || !Number.isFinite(v)) return null;
    parcalar[p] = Math.min(RUBRIK[p], Math.max(0, Math.round(v)));
  }
  const toplam = PARCALAR.reduce((t, p) => t + parcalar[p], 0);
  const y = yazi(r.yon).toLocaleLowerCase("tr").replace("ö", "o");
  const yon: Yon = y === "lehe" || y === "aleyhe" ? y : "notr";
  return { parcalar, toplam, neden: tekCumle(yazi(r.neden)), yon, alinti: yazi(r.alinti) };
}

/** The scores of one batched answer, by the candidates' labels (A1, A2 …) given in the request; anything else is dropped. */
export function puanlariOku(metin: string, etiketler: readonly string[]): Map<string, Puan> {
  const bilinen = new Set(etiketler);
  const cikti = new Map<string, Puan>();
  for (const s of yanitKayitlari(metin, "puanlar")) {
    const id = yazi(s.id);
    if (!bilinen.has(id) || cikti.has(id)) continue;
    const p = puanDenetle(s);
    if (p) cikti.set(id, p);
  }
  return cikti;
}

/**
 * The privacy gate of the search words: no identity number (11 digits) nor tax number (10 digits), and no word of the
 * parties' names. Only legal words go to the search.
 */
export function aramaSozuTemizle(sozler: string, adlar: readonly string[]): string {
  const yasak = new Set(adlar.flatMap((a) => a.toLocaleLowerCase("tr").split(/[^\p{L}\p{N}]+/u)).filter((w) => w.length >= 3));
  return sozler
    .replace(/(?<!\d)\d{10,11}(?!\d)/g, " ")
    .split(/\s+/)
    .filter((w) => w && !yasak.has(w.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu, "")))
    .join(" ")
    .trim();
}

/**
 * The text in Turkish lower case with every run of white space one space, and where each of its letters came from (`yer` to
 * `bit` in the original). A letter stored with separate accent marks (NFD) counts as the one letter it shows.
 */
function normal(metin: string): { s: string; yer: number[]; bit: number[] } {
  let s = "";
  const yer: number[] = [];
  const bit: number[] = [];
  let bosluk = false;
  for (let i = 0; i < metin.length; ) {
    let son = i + 1;
    while (son < metin.length && /\p{M}/u.test(metin[son] ?? "")) son += 1;
    const c = metin.slice(i, son);
    if (/^\s/.test(c)) {
      if (!bosluk && s !== "") {
        s += " ";
        yer.push(i);
        bit.push(son);
      }
      bosluk = true;
    } else {
      bosluk = false;
      for (const k of c.normalize("NFC").toLocaleLowerCase("tr")) {
        s += k;
        yer.push(i);
        bit.push(son);
      }
    }
    i = son;
  }
  return { s, yer, bit };
}

/**
 * Where a passage stands word for word in the stored text: Turkish upper and lower case are one, a run of white space is
 * one space; every other character must be the same. Null when it is not there.
 */
export function birebirBul(metin: string, parca: string): { bas: number; son: number } | null {
  const p = normal(parca).s.trim();
  if (!p) return null;
  const n = normal(metin);
  const i = n.s.indexOf(p);
  if (i < 0) return null;
  const bas = n.yer[i] ?? 0;
  return { bas, son: n.bit[i + p.length - 1] ?? bas + 1 };
}

/** The words of the stored text from `bas` to `son`, exactly as stored; only line breaks and runs of space become one space. */
export function aynenAl(metin: string, yer: { bas: number; son: number }): string {
  return metin.slice(yer.bas, yer.son).replace(/\s+/g, " ").trim();
}

/**
 * The relevant passages of a decision, in reading order: the passages the model named that stand word for word in the
 * text, then the sentences that hold the search words (two of them, or the one when only one is given). None overlap.
 */
export function ilgiliBolumler(metin: string, alintilar: readonly string[], sozler: string): { bas: number; son: number }[] {
  const bulunan = alintilar.map((a) => birebirBul(metin, a)).filter((x): x is { bas: number; son: number } => x !== null);
  const kelime = [...new Set(sozler.toLocaleLowerCase("tr").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4))];
  const gerek = Math.min(2, kelime.length);
  if (gerek > 0) {
    for (const m of metin.matchAll(/[^.!?]+[.!?]?/g)) {
      const cumle = m[0];
      const kucuk = cumle.toLocaleLowerCase("tr");
      if (kelime.filter((w) => kucuk.includes(w.slice(0, Math.max(4, w.length - 2)))).length < gerek) continue;
      const bosBas = cumle.length - cumle.trimStart().length;
      const bas = (m.index ?? 0) + bosBas;
      const son = (m.index ?? 0) + cumle.trimEnd().length;
      if (son > bas) bulunan.push({ bas, son });
    }
  }
  const sirali = bulunan.sort((a, b) => a.bas - b.bas || b.son - a.son);
  const cikti: { bas: number; son: number }[] = [];
  for (const b of sirali) {
    const onceki = cikti.at(-1);
    if (onceki && b.bas < onceki.son) continue;
    cikti.push(b);
  }
  return cikti;
}

/** "Dilekçeye ekle": the künye, then the passage in quotation marks, unchanged. */
export function alintiliAtif(g: AtifGirdisi, parca: string): string {
  return `${atifListeMetni(g)}: “${parca.replace(/\s+/g, " ").trim()}”`;
}

/** "Kendi cümlemle özetle": the lawyer's sentence, never in quotation marks, then the citation in brackets. */
export function ozetliAtif(g: AtifGirdisi, ozet: string): string {
  const c = ozet.replace(/[“”„«»"]/g, "").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
  return `${c} ${atifMetni(g)}.`;
}

/** Adds a citation to the draft's list; the same decision is kept once (its legal question is the first one given). */
export function atifiKaydet(liste: readonly Atif[] | undefined, a: Atif): Atif[] {
  const eski = liste ?? [];
  if (eski.some((x) => x.kimlik === a.kimlik && Boolean(x.ozet) === Boolean(a.ozet))) return [...eski];
  return [...eski, a];
}

/** A decision as the case-law server gives it back. */
export interface OkunanKarar {
  mahkeme: string;
  esas: string;
  karar: string;
  tarih: string;
  metin: string;
}

/** What the Atıf kontrolü says of one citation of the draft. */
export interface AtifSonucu {
  atif: Atif;
  /** The paragraph the citation stands in. */
  paragrafId: string;
  tamam: boolean;
  /** Why it failed, in the words the screen shows. */
  neden?: "Karar bulunamadı" | "Künye tutmuyor" | "Alıntı kararda yok" | "Karar okunamadı" | "Kaynağa bağlanmamış atıf" | "Özetin hukuki anlamı incelenmeli";
}

/** The passages in quotation marks of a paragraph. */
const tirnaklilar = (metin: string): string[] => [...metin.matchAll(/“([^”]+)”|"([^"\n]+)"|«([^»]+)»/g)].map((m) => (m[1] ?? m[2] ?? m[3] ?? "").trim()).filter(Boolean);

/**
 * The Atıf kontrolü: for every citation the draft remembers that still stands in it, the decision is read again — it must
 * exist, its künye must be the one cited, and every quoted passage next to the citation (in its paragraph, or the quoted
 * paragraph just before it) must be found word for word in its text. A citation the lawyer has taken out is not checked.
 * `kararlar` holds what the server answered for each decision: the decision, "yok" (no such decision) or "hata".
 */
export function atifKontrolu(atiflar: readonly Atif[], paragraflar: readonly Paragraf[], kararlar: ReadonlyMap<string, OkunanKarar | "yok" | "hata">): AtifSonucu[] {
  const cikti: AtifSonucu[] = [];
  for (const a of atiflar) {
    const kunye = atifListeMetni(a);
    const yerler = paragraflar.flatMap((p, i) => (p.metin.includes(kunye) ? [i] : []));
    const ilk = paragraflar[yerler[0] ?? -1];
    if (!ilk) continue;
    const k = kararlar.get(a.kimlik);
    const sonuc = (neden?: AtifSonucu["neden"], p = ilk): AtifSonucu => ({ atif: a, paragrafId: p.id, tamam: !neden, ...(neden ? { neden } : {}) });
    if (k === undefined || k === "hata") {
      cikti.push(sonuc("Karar okunamadı"));
      continue;
    }
    if (k === "yok") {
      cikti.push(sonuc("Karar bulunamadı"));
      continue;
    }
    if (atifListeMetni({ ...k, kaynak: a.kaynak }) !== kunye) {
      cikti.push(sonuc("Künye tutmuyor"));
      continue;
    }
    // every place the decision is cited: the quotes in that paragraph and in a quoted paragraph just before it
    const tutmayan = yerler.find((i) => {
          const once = paragraflar[i - 1]?.metin.trim() ?? "";
          const alintilar = [...tirnaklilar(paragraflar[i]?.metin ?? ""), ...(/^(?:“[^”]+”|"[^"]+"|«[^»]+»)$/.test(once) ? tirnaklilar(once) : [])];
          return alintilar.some((x) => birebirBul(k.metin, x) === null);
        });
    const yer = tutmayan === undefined ? undefined : paragraflar[tutmayan];
    cikti.push(yer ? sonuc("Alıntı kararda yok", yer) : sonuc(a.ozet ? "Özetin hukuki anlamı incelenmeli" : undefined));
  }
  for (const p of paragraflar) {
    let kalan=p.metin;
    for(const a of atiflar) { const k=atifListeMetni(a); if(k) kalan=kalan.replaceAll(k,""); }
    const k=/(?:\bE\.\s*\d{4}\/\d+.{0,65}?\bK\.\s*\d{4}\/\d+|\d{4}\/\d+\s*E\..{0,65}?\d{4}\/\d+\s*K\.|B\.\s*No\s*:\s*\d{4}\/\d+)/iu.exec(kalan);
    if(k) cikti.push({atif:{kimlik:"elle-"+p.id,mahkeme:k[0],esas:"",karar:"",tarih:""},paragrafId:p.id,tamam:false,neden:"Kaynağa bağlanmamış atıf"});
  }
  return cikti;
}

/** A search candidate: enough to order and label it. */
export interface AdayOzeti {
  kimlik: string;
  kaynak: string;
}

const KAYNAK_SIRASI = ["yargitay", "emsal", "danistay", "aym"];
const kaynakSirasi = (k: string): number => {
  const i = KAYNAK_SIRASI.findIndex((x) => k.toLocaleLowerCase("tr").startsWith(x));
  return i < 0 ? KAYNAK_SIRASI.length : i;
};

/**
 * About thirty candidates for one question: Yargıtay first (at most twenty, so the other sources keep room), then the
 * other sources in the order Emsal, Danıştay, AYM, the rest; a decision found by both searches is kept once.
 */
export function adayBirlestir<T extends AdayOzeti>(yargitay: readonly T[], hepsi: readonly T[], azami = 30, oncelik="yargitay"): T[] {
  const sira = (k:string) => k.toLocaleLowerCase("tr").startsWith(oncelik) ? -1 : kaynakSirasi(k);
  const ilk = yargitay.slice(0, Math.min(20, azami));
  const gorulen = new Set(ilk.map((k) => k.kimlik));
  const diger = hepsi.filter((k) => !gorulen.has(k.kimlik) && sira(k.kaynak) >= 0).map((k, i) => ({ k, i })).sort((a, b) => sira(a.k.kaynak) - sira(b.k.kaynak) || a.i - b.i).map((x) => x.k);
  const secilen = [...ilk, ...diger.slice(0, azami - ilk.length)];
  for (const k of [...yargitay.slice(ilk.length), ...hepsi]) {
    if (secilen.length >= azami) break;
    if (!secilen.some((x) => x.kimlik === k.kimlik)) secilen.push(k);
  }
  return secilen.map((k, i) => ({ k, i })).sort((a, b) => sira(a.k.kaynak) - sira(b.k.kaynak) || a.i - b.i).map((x) => x.k);
}

/**
 * The rows shown first: the best `n` by score, and the best contrary decision even when it falls below them (a lawyer must
 * know it). Unscored candidates come after the scored ones.
 */
export function gorunurAdaylar<T extends { puan?: Puan | undefined }>(liste: readonly T[], n: number): T[] {
  const sirali = liste.map((x, i) => ({ x, i })).sort((a, b) => (b.x.puan?.toplam ?? -1) - (a.x.puan?.toplam ?? -1) || a.i - b.i).map((s) => s.x);
  const ilk = sirali.slice(0, n);
  const aleyhe = sirali.find((x) => x.puan?.yon === "aleyhe");
  if (aleyhe && !ilk.includes(aleyhe)) ilk.push(aleyhe);
  return ilk;
}

/** What the Agent is asked to read the legal questions of the draft (the draft and the dosya go with it through the gate). */
export const SORU_ISTEMI = [
  "Açık belgedeki dilekçe taslağını ve dosya bilgilerini oku. Taslağın dayandığı hukuki soruları belirle: en az iki, en çok dört.",
  "Her soru için uyuşmazlığa uygun yargı merciinin kararlarında aramaya uygun üç ile sekiz arasında arama sözcüğü yaz. Arama sözcüklerinde kişi, şirket ya da kurum adı, kimlik numarası, adres, tarih ya da tutar olmasın; yalnız hukuki kavramlar ve kanun adı ya da madde numarası.",
  "Her soru için şu satırları yaz, başka hiçbir yazı ekleme:\n@@KAYIT\n@@SORU: <hukuki soru>\n@@SOZLER: <arama sözcükleri>",
].join("\n");

/** The same request for a dosya with no draft open: the questions come from the dosya's own words. */
export const DOSYA_SORU_ISTEMI = SORU_ISTEMI.replace(
  "Açık belgedeki dilekçe taslağını ve dosya bilgilerini oku. Taslağın dayandığı hukuki soruları belirle",
  "Açık belgedeki dosya bilgilerini, dava özetini ve son notları oku. Dosyanın dayandığı hukuki soruları belirle",
);

/** The same request when the lawyer typed the topic: the questions come from those words, the dosya's fields are only context. */
export const KONU_SORU_ISTEMI = SORU_ISTEMI.replace(
  "Açık belgedeki dilekçe taslağını ve dosya bilgilerini oku. Taslağın dayandığı hukuki soruları belirle: en az iki, en çok dört.",
  "Açık belgede avukatın yazdığı arama konusu var; dosya bilgileri yalnız bağlamdır. Bu konuya ilişkin hukuki soruları belirle: en az bir, en çok dört.",
);

/** What the Agent reads of a dosya when no draft is open: its fields, its saved Dava özeti and its latest notes (at most five, newest last). */
export function dosyaEmsalMetni(d: { alanlar: readonly (readonly [string, string])[]; ozet: string; notlar: readonly string[] }): string {
  const satirlar = d.alanlar.filter(([, v]) => v.trim()).map(([a, v]) => `${a}: ${v.trim()}`);
  const notlar = d.notlar.map((n) => n.trim()).filter(Boolean).slice(-5);
  return [...satirlar, ...(d.ozet.trim() ? ["", "Dava özeti:", d.ozet.trim()] : []), ...(notlar.length ? ["", "Son notlar:", ...notlar.map((n) => `- ${n}`)] : [])].join("\n");
}

/** One batched scoring request for one question: the rubric, then each candidate with its label, künye and excerpt. */
export function puanIstemi(soru: HukukiSoru, adaylar: readonly { etiket: string; kunye: string; parca: string }[]): { soru: string; metin: string } {
  return {
    soru: [
      `Hukuki soru: ${soru.soru}`,
      "Açık belgedeki aday kararların her birini bu soru için 0–100 arasında puanla. Puan şu sabit ölçüden gelir:",
      `aynı hukuki soru en çok ${RUBRIK.soru} (soru), benzer olaylar en çok ${RUBRIK.olay} (olay), mahkemenin ağırlığı en çok ${RUBRIK.mahkeme} (mahkeme: İBK ve HGK daireden, daire BAM'dan, BAM yerel mahkemeden üstün; bu tür işe bakan doğru daire), ne kadar yeni en çok ${RUBRIK.guncel} (guncel), gerekçenin açıklığı ve alıntılanabilirliği en çok ${RUBRIK.gerekce} (gerekce).`,
      "Her aday için: parçaların puanı, toplam (parçaların toplamı), neden (tek cümle), yon (taslağı yazan taraf için lehe, aleyhe ya da notr) ve alinti (adayın metninden, harfi harfine kopyalanmış en ilgili tek cümle; yoksa boş).",
      "Aleyhe kararları da puanla; atlama.",
      "Her aday için şu satırları yaz, başka hiçbir yazı ekleme (sayılar yalnız rakam):\n@@KAYIT\n@@ID: A1\n@@SORU: 0\n@@OLAY: 0\n@@MAHKEME: 0\n@@GUNCEL: 0\n@@GEREKCE: 0\n@@TOPLAM: 0\n@@NEDEN: <tek cümle>\n@@YON: lehe\n@@ALINTI: <harfi harfine cümle>",
    ].join("\n"),
    metin: adaylar.map((a) => `${a.etiket} | ${a.kunye}\n${a.parca}`).join("\n\n"),
  };
}

/** "Kendi cümlemle özetle": one sentence in the lawyer's own words, never a quotation. */
export function ozetIstemi(soru: string): string {
  return [
    `Açık belgedeki kararın ${soru ? `şu hukuki soruya ilişkin kısmını: ${soru}` : "özünü"} tek cümleyle, kendi sözlerinle özetle.`,
    "Tırnak işareti kullanma, karardan cümle aktarma, künye yazma.",
    "Yanıtı yalnız şu tek satır olarak ver, başka hiçbir yazı ekleme:\n@@OZET: <tek cümle>",
  ].join("\n");
}

/** The summary of the model's answer, with no quotation marks; "" when there is none. */
export function ozetiOku(metin: string): string {
  const kayit = etiketliKayitlariOku(metin)[0];
  return yazi(kayit?.ozet ?? esnekJsonNesnesi(metin)?.ozet).replace(/[“”„«»"]/g, "");
}
