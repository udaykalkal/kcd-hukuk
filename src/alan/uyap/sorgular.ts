import { baslikNorm } from "../../cekirdek/metin";
import { tarihOku } from "../../cekirdek/tarih";
import { uetsUlasmaGunu } from "../sure/uets";

/**
 * UYAP, level 1: the text of a paper the lawyer downloaded from UYAP is read for the
 * court, the esas no, the kind of paper and its dates. Nothing here reads a file or writes anything; every field says
 * whether it was found for certain, so a doubtful one is shown for correction.
 */

export type EvrakTuru = "tensip" | "bilirkisi" | "cevap" | "araKarar" | "gerekceli" | "tebligat" | "zabit" | "odemeEmri" | "icraEmri" | "haciz89" | "istinaf" | "temyiz" | "muhtira" | "diger";

export const EVRAK_TURLERI: readonly EvrakTuru[] = ["tensip", "bilirkisi", "cevap", "araKarar", "gerekceli", "tebligat", "zabit", "odemeEmri", "icraEmri", "haciz89", "istinaf", "temyiz", "muhtira", "diger"];

export const EVRAK_TURU_ADI: Readonly<Record<EvrakTuru, string>> = {
  tensip: "Tensip",
  bilirkisi: "Bilirkişi raporu",
  cevap: "Cevap dilekçesi",
  araKarar: "Ara karar",
  gerekceli: "Gerekçeli karar",
  tebligat: "Tebligat",
  zabit: "Duruşma zaptı",
  odemeEmri: "Ödeme emri",
  icraEmri: "İcra emri",
  haciz89: "89/1 haciz ihbarnamesi",
  istinaf: "İstinaf dilekçesi",
  temyiz: "Temyiz dilekçesi",
  muhtira: "Muhtıra",
  diger: "Diğer",
};

/** One recognised field: the value (empty when not found) and whether it was found for certain. */
export interface TaniAlani<T extends string = string> {
  deger: T;
  emin: boolean;
}

export interface Tani {
  mahkeme: TaniAlani;
  /** "2025/123". */
  esasNo: TaniAlani;
  kararNo: TaniAlani;
  tur: TaniAlani<EvrakTuru>;
  /** The paper's own date, ISO. */
  tarih: TaniAlani;
  /** The next hearing the paper sets, ISO, and its hour. */
  durusmaTarihi: TaniAlani;
  durusmaSaati: string;
  /** For an e-tebligat receipt: the day it reached the address, ISO, when the paper says so. */
  ulasmaGunu: string;
  ozet: string;
}

const BOS: TaniAlani = { deger: "", emin: false };
const TARIH = String.raw`(\d{1,2})\s*[./]\s*(\d{1,2})\s*[./]\s*(\d{4})`;

const iso = (g: string, a: string, y: string): string => {
  const t = tarihOku(`${g}.${a}.${y}`);
  return t.ok ? t.deger : "";
};

/** Turkish lower case with the dotless i folded, for the keyword search. */
const kucuk = (s: string): string => s.normalize("NFC").toLocaleLowerCase("tr-TR");

const satirlar = (metin: string): string[] => metin.split(/\r?\n/).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);

const BUYUK = (s: string): boolean => /\p{Lu}/u.test(s) && s === s.toLocaleUpperCase("tr-TR");

/** A court heading in capitals: "İSTANBUL 3. ASLİYE TİCARET MAHKEMESİ", "İSTANBUL 12. İCRA DAİRESİ", a regional court's chamber. */
const MAHKEME_SOZU = /(MAHKEMES[İI](?:'?N[EA])?|[İI]CRA (DA[İI]RES[İI]|M[ÜU]D[ÜU]RL[ÜU][ĞG][ÜU])|HUKUK DA[İI]RES[İI]|CEZA DA[İI]RES[İI])\s*$/u;

function mahkemeBul(liste: readonly string[]): TaniAlani {
  // "Mahkemesi : İstanbul 3. Asliye Ticaret Mahkemesi" in a form, "Gönderen: …" on an e-tebligat notice
  for (const s of liste.slice(0, 40)) {
    const m = /^(?:mahkeme(?:si)?|gönderen|birim)\s*:\s*(.{6,})$/iu.exec(s);
    const v = m?.[1]?.trim() ?? "";
    if (v && (/^mahkeme/iu.test(s) || /mahkeme|icra|daire/iu.test(v))) return { deger: v, emin: true };
  }
  for (const s of liste.slice(0, 25)) {
    if (!BUYUK(s) || !MAHKEME_SOZU.test(s)) continue;
    // a petition is addressed "…MAHKEMESİNE": the court is the name without the ending
    const temiz = s.replace(/^T\.?\s*C\.?\s+/u, "").replace(/(MAHKEMES[İI])'?N[EA]$/u, "$1").trim();
    // a heading with the city and a number is certain; "ASLİYE HUKUK MAHKEMESİ" alone is a guess
    return { deger: temiz, emin: /^(?:\p{Lu}{3,}\s+){1,3}\d+\.\s/u.test(temiz) || /BÖLGE ADLİYE/u.test(temiz) };
  }
  return BOS;
}

/** `metin` is in Turkish lower case. */
function numaraBul(metin: string, kok: "esas" | "karar"): TaniAlani {
  const etiket = kok === "esas" ? "(?:esas|dosya)" : kok;
  const etiketli = new RegExp(String.raw`${etiket}\s*(?:no|numarası|numarasi)?\s*[:.]?\s*(\d{4})\s*/\s*(\d{1,7})(?!\d)`, "iu").exec(metin);
  if (etiketli) return { deger: `${etiketli[1]}/${Number(etiketli[2])}`, emin: true };
  const arkada = new RegExp(String.raw`(?<!\d)(\d{4})\s*/\s*(\d{1,7})\s+(?:${kok}\b|${kok[0]}\.)`, "iu").exec(metin);
  if (arkada) return { deger: `${arkada[1]}/${Number(arkada[2])}`, emin: true };
  const kisa = new RegExp(String.raw`(?<![\p{L}\d])${kok[0]}\.\s*(\d{4})\s*/\s*(\d{1,7})(?!\d)`, "iu").exec(metin);
  if (kisa) return { deger: `${kisa[1]}/${Number(kisa[2])}`, emin: false };
  return BOS;
}

/** Each kind's words, strongest first; the kind whose words come first in the text wins (the heading is at the top). */
const TUR_SOZLERI: readonly (readonly [EvrakTuru, RegExp])[] = [
  ["gerekceli", /gerekçeli\s+karar/u],
  ["bilirkisi", /bilirkişi(?:\s+kurulu)?\s+(?:ek\s+)?rapor/u],
  ["tensip", /tensip/u],
  ["zabit", /duruşma\s+(?:zaptı|tutanağı)|celse\s+tutanağı|tutanak/u],
  ["araKarar", /ara\s+karar/u],
  ["cevap", /cevap\s+dilekçe|cevaba\s+cevap|cevap\s+layihası/u],
  ["tebligat", /tebligat|tebliğ\s+mazbatası|adres(?:ine|e)\s+ulaş/u],
  // enforcement papers and the appeal petitions: tested after the older kinds, so a tebligat that merely names one stays a tebligat
  ["odemeEmri", /ödeme\s+emri/u],
  ["icraEmri", /icra\s+emri/u],
  ["haciz89", /89\s*\/\s*1|haciz\s+ihbarnamesi/u],
  ["istinaf", /istinaf\s+(?:dilekçe|başvuru)/u],
  ["temyiz", /temyiz\s+(?:dilekçe|başvuru)/u],
  ["muhtira", /muhtıra/u],
];

/** `k` is in Turkish lower case. */
function turBul(k: string): TaniAlani<EvrakTuru> {
  let en: { tur: EvrakTuru; yer: number } | null = null;
  for (const [tur, desen] of TUR_SOZLERI) {
    const m = desen.exec(k);
    if (m && (en === null || m.index < en.yer)) en = { tur, yer: m.index };
  }
  if (!en) return { deger: "diger", emin: false };
  return { deger: en.tur, emin: en.yer < 600 };
}

/** True when the matched sentence speaks of cancelling that day, or of moving away from it. */
function birakilan(m: RegExpExecArray): boolean {
  const sonrasi = m[0].slice(m[0].search(/\d{4}/) + 4);
  return /iptal|^\s*(?:tarihinden|gününden)/iu.test(sonrasi);
}

/** The next hearing: "duruşmanın 12/03/2027 günü saat 10:30'a bırakılmasına", "ön inceleme duruşmasının … yapılmasına". */
function durusmaBul(metin: string, tur: EvrakTuru): { tarih: TaniAlani; saat: string } {
  // between "duruşma" and the day no other date (a zaptın "DURUŞMA TARİHİ" line above is not the next hearing); between the
  // day (and its hour) and the verb no figure at all
  const arada = String.raw`(?:(?!\d{1,2}\s*[./]\s*\d{1,2}\s*[./]\s*\d{4})[^.]){0,80}?`;
  const cumleler = new RegExp(String.raw`duruşma(?:sı|sının|nın|nin)?${arada}${TARIH}(?:\s*(?:günü|tarihinde|tarihine))?(?:\s*saat\s*(\d{1,2})[:.](\d{2}))?[^.\d]{0,60}?(?:bırakılmas|ertelenmes|yapılmas|belirlenmes|ertelen)`, "giu");
  // a day that is being cancelled or left ("… tarihinden ertelenmesine") is not the next one: the search goes on after it
  for (let cumle = cumleler.exec(metin); cumle; cumle = cumleler.exec(metin)) {
    const t = iso(cumle[1] ?? "", cumle[2] ?? "", cumle[3] ?? "");
    if (t && !birakilan(cumle)) return { tarih: { deger: t, emin: true }, saat: cumle[4] ? `${cumle[4].padStart(2, "0")}:${cumle[5]}` : "" };
    cumleler.lastIndex = cumle.index + 1;
  }
  // a zabıt's "DURUŞMA TARİHİ" is the day of that session, not the next one
  if (tur === "zabit") return { tarih: BOS, saat: "" };
  const etiket = new RegExp(String.raw`duruşma\s+(?:tarihi|günü)\s*:?\s*${TARIH}(?:\s*(?:saat)?\s*(\d{1,2})[:.](\d{2}))?`, "iu").exec(metin);
  if (etiket) {
    const t = iso(etiket[1] ?? "", etiket[2] ?? "", etiket[3] ?? "");
    if (t && !/^[^.\n]{0,40}iptal/iu.test(metin.slice(etiket.index + etiket[0].length))) return { tarih: { deger: t, emin: false }, saat: etiket[4] ? `${etiket[4].padStart(2, "0")}:${etiket[5]}` : "" };
  }
  return { tarih: BOS, saat: "" };
}

/** The paper's date: a labelled one ("KARAR TARİHİ", "RAPOR TARİHİ", "TARİH :"), a zabıt's session day, else the last date (the signature). */
function tarihBul(metin: string, tur: EvrakTuru, sonrakiDurusma = ""): TaniAlani {
  const etiketler = tur === "zabit" ? ["duruşma tarihi", "celse tarihi", "tarih"] : ["karar tarihi", "rapor tarihi", "düzenleme tarihi", "tebliğ tarihi", "tarih"];
  for (const e of etiketler) {
    const m = new RegExp(String.raw`(?<![\p{L}])${e}\s*:\s*${TARIH}`, "iu").exec(metin);
    const t = m ? iso(m[1] ?? "", m[2] ?? "", m[3] ?? "") : "";
    if (t) return { deger: t, emin: true };
  }
  const hepsi = [...metin.matchAll(new RegExp(TARIH, "gu"))].map((m) => iso(m[1] ?? "", m[2] ?? "", m[3] ?? "")).filter((t) => t !== "" && t !== sonrakiDurusma);
  const son = hepsi.at(-1);
  return son ? { deger: son, emin: false } : BOS;
}

/** One quiet line of what the paper says: the first sentence of the HÜKÜM, else the first long line that is not a heading. */
function ozetBul(liste: readonly string[]): string {
  const kes = (s: string): string => {
    if (s.length <= 160) return s;
    const k = s.slice(0, 161);
    const b = k.lastIndexOf(" ");
    return `${(b > 80 ? k.slice(0, b) : s.slice(0, 160)).trim()}…`;
  };
  const hukum = liste.findIndex((s) => /^(?:hüküm|h ü k ü m)(?![\p{L}])/iu.test(s));
  const ayniSatir = hukum >= 0 ? (liste[hukum] ?? "").replace(/^(?:hüküm|h ü k ü m)\s*:?\s*/iu, "") : "";
  const sonraki = ayniSatir.length >= 20 ? ayniSatir : hukum >= 0 ? liste.slice(hukum + 1).find((s) => s.length >= 20) : undefined;
  if (sonraki) return kes(sonraki.replace(/^[-–\d.)\s]+/u, ""));
  const uzun = liste.find((s) => s.length >= 40 && !BUYUK(s) && !/:\s*\S/u.test(s.slice(0, 30)));
  return uzun ? kes(uzun) : "";
}

/** What a paper is: read from its text alone. An empty text (a scan) gives empty, doubtful fields. */
export function tani(metin: string): Tani {
  const liste = satirlar(metin);
  const k = kucuk(metin);
  const tur = turBul(k);
  const d = durusmaBul(k, tur.deger);
  return {
    mahkeme: mahkemeBul(liste),
    esasNo: numaraBul(k, "esas"),
    kararNo: numaraBul(k, "karar"),
    tur,
    tarih: tarihBul(k, tur.deger, d.tarih.deger),
    durusmaTarihi: d.tarih,
    durusmaSaati: d.saat,
    ulasmaGunu: uetsUlasmaGunu(metin) ?? "",
    ozet: ozetBul(liste),
  };
}

/** True when the text has nothing to read (a scanned paper): the screen shows "Okunamadı" with the fields to fill by hand. */
export function okunamadiMi(metin: string): boolean {
  // leader dots and ruled lines of a form are no sign either way
  const sade = metin.replace(/[.\-_=*…·]{3,}/g, " ");
  const dolu = sade.replace(/\s+/g, "");
  if (dolu.length < 20) return true;
  // glyph codes read as if they were letters: mostly signs, or "words" without a vowel
  if ((dolu.match(/[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9]/g)?.length ?? 0) < dolu.length * 0.6) return true;
  const sozcukler = sade.match(/\p{L}{3,}/gu) ?? [];
  return sozcukler.length >= 8 && sozcukler.filter((s) => /[aeıioöuüâîûAEIİOÖUÜÂÎÛ]/.test(s)).length < sozcukler.length * 0.6;
}

// ---------------------------------------------------------------- matching to a dosya

/** A dosya as the matcher sees it: its kayıt no, its court and esas no as the office typed them. */
export interface EslesenDosya {
  kayit: string;
  merci: string;
  esas: string;
  durum?: string;
  muvekkil?: string;
  sorumlu?: string;
  drive?: string;
}

/** Short forms the office types for courts and cities, written out (folded, capitals). */
const ACIK: Readonly<Record<string, string>> = {
  ist: "istanbul", ank: "ankara", izm: "izmir", asl: "asliye", huk: "hukuk", tic: "ticaret", ahm: "asliye hukuk", atm: "asliye ticaret",
  acm: "asliye ceza", shm: "sulh hukuk", agcm: "agir ceza", bam: "bolge adliye",
};
const ATILAN = new Set(["mah", "mahk", "mhk", "mahkemesi", "mahkeme", "tc", "t", "c"]);

/** A court name folded for comparing: case, dots, Turkish letters and the office's short forms do not matter. */
export function mahkemeAnahtari(s: string): string {
  return baslikNorm(s)
    .toLowerCase()
    .split(" ")
    .flatMap((k) => (ACIK[k] ?? k).split(" "))
    .filter((k) => k !== "" && !ATILAN.has(k))
    .join(" ");
}

/** An esas no folded: "2025/0123", "2025-123 E." and "2025/123" are one number. */
export function esasAnahtari(s: string): string {
  const m = /(\d{4})\s*[/\-–]\s*(\d{1,7})/.exec(s);
  return m ? `${m[1]}/${Number(m[2])}` : "";
}

export interface Eslesme {
  /** The one dosya with this court and esas no, or null. */
  tam: EslesenDosya | null;
  /** When there is no exact match: the closest three, the likeliest first. */
  yakin: EslesenDosya[];
}

const kelimeler = (s: string): Set<string> => new Set(mahkemeAnahtari(s).split(" ").filter(Boolean));

function benzerlik(t: Pick<Tani, "mahkeme" | "esasNo">, d: EslesenDosya): number {
  const esas = esasAnahtari(t.esasNo.deger);
  let puan = esas !== "" && esas === esasAnahtari(d.esas) ? 3 : 0;
  const a = kelimeler(t.mahkeme.deger);
  const b = kelimeler(d.merci);
  if (a.size > 0 && b.size > 0) {
    let ortak = 0;
    for (const k of a) if (b.has(k)) ortak++;
    puan += (2 * ortak) / (a.size + b.size);
  }
  return puan;
}

const acikMi = (d: EslesenDosya): boolean => !/kapan|birleş|arşiv/iu.test(d.durum ?? "");

/** The dosya a paper belongs to: court + esas no, compared folded. One exact match, or the closest three (open dosyalar first). */
export function eslestir(t: Pick<Tani, "mahkeme" | "esasNo">, dosyalar: readonly EslesenDosya[]): Eslesme {
  const esas = esasAnahtari(t.esasNo.deger);
  const mahkeme = mahkemeAnahtari(t.mahkeme.deger);
  if (esas !== "" && mahkeme !== "") {
    const tam = dosyalar.filter((d) => esasAnahtari(d.esas) === esas && mahkemeAnahtari(d.merci) === mahkeme);
    if (tam.length === 1 && tam[0]) return { tam: tam[0], yakin: [] };
  }
  const sirali = dosyalar
    .map((d, i) => ({ d, i, p: benzerlik(t, d) + (acikMi(d) ? 0.01 : 0) }))
    .sort((x, y) => y.p - x.p || x.i - y.i)
    .map((x) => x.d);
  return { tam: null, yakin: sirali.slice(0, 3) };
}
