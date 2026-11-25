import { basHarf, bosluk, buyuk, duzBas, govde, kisaBuyukKalir, kucuk, sozcuk, tamBuyuk, tamKucuk, yabanciHarfli, yabanciIsaretle } from "./harf";
import { KUCUK_SOZLER, bilinenKelime, siradanKisaMi } from "./yer";
import { birak, sonuc, type Yazim } from "./tip";

/** Words that mark a name as a company, an association or an office, not a person (lower case, compared after folding). */
const SIRKET_SOZLERI = [
  "a.ş.", "aş", "ltd", "ltd.", "limited", "şti", "şti.", "anonim", "şirketi", "şirket", "san", "san.", "sanayi", "sanayii", "tic", "tic.", "ticaret",
  "holding", "grup", "group", "hizmetler", "hizmetleri", "hizmet", "inşaat", "otomotiv", "gıda", "turizm", "nakliyat", "sigorta", "yatırım", "pazarlama", "mühendislik",
  "mimarlık", "danışmanlık", "ithalat", "ihracat", "enerji", "tekstil", "elektronik", "yazılım", "lojistik", "organizasyon",
];
const SIRKET_SONEKLERI = ["vakfı", "derneği", "belediyesi", "bankası", "kooperatifi", "üniversitesi", "müdürlüğü", "başkanlığı", "bakanlığı", "sendikası", "odası", "federasyonu", "birliği", "kurumu", "başmüdürlüğü", "valiliği", "kaymakamlığı", "hastanesi", "okulu"];

const jeton = (w: string): string => kucuk(govde(w).cekirdek);

/** A name that reads as a company, an association or an office. */
export function sirketMi(ad: string): boolean {
  return bosluk(ad)
    .replace(/(\p{L}{2,})\.(?=\p{L}{2,})/gu, "$1. ")
    .split(" ")
    .some((w) => {
      const k = jeton(w);
      return SIRKET_SOZLERI.includes(k) || SIRKET_SOZLERI.includes(`${k}.`) || SIRKET_SONEKLERI.some((s) => k.endsWith(s));
    });
}

/** The proposed separate names of a name that looks like several: "1- A 2- B", "A ve B", "A / B", "A-B". Each is written by the rules. */
export function cokluAd(girdi: string): string[] {
  let parcalar = [bosluk(girdi)];
  const bol = (desen: RegExp) => {
    parcalar = parcalar.flatMap((p) => p.split(desen));
  };
  bol(/(?:^|\s)\d{1,2}\s*[-.)]\s*(?=\p{L})/u);
  bol(/\s*[/;&]\s*/);
  bol(/\s+(?:ve|VE|Ve|ile|İLE|İle)\s+/u);
  bol(/\s*-\s*/);
  const sonuc_: string[] = [];
  for (const p of parcalar) {
    const t = bosluk(p);
    if (t && !sonuc_.includes(tekAd(t))) sonuc_.push(tekAd(t));
  }
  return sonuc_;
}

const TURKCE_HARF = /[çğıİöşüÇĞÖŞÜ]/u;

/** A name in which any word (not one with q, w or x) has a Turkish-specific letter follows Turkish capitals for all its words. */
export function turkceBaglami(s: string): boolean {
  return s.split(/\s+/).some((w) => TURKCE_HARF.test(w) && !yabanciHarfli(w));
}

const tekAd = (t: string): string => (sirketMi(t) ? sirketBicimi(t).deger : kisiBicimi(t));

/** Particles of Arabic and Dutch/German names: lower case in the middle of a name; "bin", "bint" and "ibn" also say the whole name is foreign. */
const ORTA_PARCACIK = new Set(["bin", "bint", "ibn", "van", "von"]);
const ARAP_PARCACIK = new Set(["bin", "bint", "ibn"]);

function kisiBicimi(s: string): string {
  const desen = /[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu;
  const sozler = s.match(desen) ?? [];
  const arap = sozler.some((w) => ARAP_PARCACIK.has(w.toLocaleLowerCase("en")));
  const yab = yabanciIsaretle(sozler).map((y) => y || arap);
  let i = 0;
  return s.replace(desen, (w) => {
    const sira = i++;
    if (sira > 0 && sira < sozler.length - 1 && ORTA_PARCACIK.has(w.toLocaleLowerCase("en")) && (tamBuyuk(w) || tamKucuk(w))) return w.toLocaleLowerCase("en");
    return !w.includes("-") && kisaBuyukKalir(w, siradanKisaMi) ? w : sozcuk(w, yab[sira] ?? false);
  });
}

/** A name that is one single word in capitals of up to four letters (APS, CNC) is left exactly as it is. */
const TEK_KISA_BUYUK = (s: string): boolean => /^\p{L}{1,4}$/u.test(s) && tamBuyuk(s);

const VE_DIGERLERI = /(?:^|[\s,]+)(?:ve\s+d[iı][ğg]erler[iı]|ve\s+d[iı][ğg]\.?|v\.?\s?d\.?)\s*$/u;

/** "… ve diğerleri", "… ve diğ.", "… vd.", "… v.d." at the end of a name: the names before it, and whether the note was there. */
function digerleriAyir(s: string): { govde: string; var_: boolean } {
  const m = VE_DIGERLERI.exec(kucuk(s));
  if (!m || m.index === 0 && m[0].trim() === s) return { govde: s, var_: false };
  const govde_ = s.slice(0, m.index).replace(/[\s,]+$/, "");
  return govde_ === "" ? { govde: s, var_: false } : { govde: govde_, var_: true };
}

const NOT_DIGERLERI = " ve diğerleri";

/** Person: "Ad Soyad", Turkish capitals, one space; several people in one cell are several parties (see `taraflar`). */
export function kisiAdi(girdi: string): Yazim {
  return tarafAdi(girdi);
}

const ESKI_KISALTMA = /^(a\.?ş\.?|a\.s\.)$/;
const SANAYI = /^(sanayii?|san)\.?$/;
const TICARET = /^(ticaret|tic)\.?$/;
/** Shapes of English words: a token with a capital I that has one is lowered by the plain rule. */
const INGILIZCE = ["ing", "tion", "ion", "way", "air", "line", "star", "tech", "soft", "group", "global", "trade", "media", "vision", "digital", "system", "plus", "fit", "mix", "bio", "ity", "ics"];

/** The company form of a name; `soru` is set when a word could not be placed and was left as typed. */
function sirketBicimi(girdi: string): { deger: string; birakildi?: string } {
  const turkce = turkceBaglami(girdi);
  const s = bosluk(girdi).replace(/(\p{L}{2,})\.(?=\p{L}{2,})/gu, "$1. ");
  const jetonlar = s.split(" ");
  const yabanci = yabanciIsaretle(jetonlar.map((j) => govde(j).cekirdek));
  const cek = (i: number): string => kucuk(govde(jetonlar[i] ?? "").cekirdek);
  const cikti: string[] = [];
  let birakildi: string | undefined;
  for (let i = 0; i < jetonlar.length; i++) {
    const { cekirdek, son } = govde(jetonlar[i] ?? "");
    const on = /^[("]+/.exec(cekirdek)?.[0] ?? "";
    const w = cekirdek.slice(on.length);
    const k = kucuk(w);
    const sonraki = cek(i + 1);
    const yaz = (t: string, ek = son) => cikti.push(`${on}${t}${ek}`);
    const noktasiz = son.replace(/^\./, "");
    if (ESKI_KISALTMA.test(k)) yaz("A.Ş.", noktasiz);
    else if (k === "anonim" && sonraki.startsWith("şirket")) {
      yaz("A.Ş.", govde(jetonlar[i + 1] ?? "").son.replace(/^\./, ""));
      i++;
    } else if (/^(limited|ltd)\.?$/.test(k) && /^(şirketi|şti)\.?$/.test(sonraki)) {
      yaz("Ltd. Şti.", govde(jetonlar[i + 1] ?? "").son.replace(/^\./, ""));
      i++;
    } else if (/^(limited|ltd)\.?$/.test(k)) yaz("Ltd.", noktasiz);
    else if (/^şti\.?$/.test(k)) yaz("Şti.", noktasiz);
    else if (k === "san") yaz("San.", noktasiz);
    else if (k === "tic") yaz("Tic.", noktasiz);
    else if (i > 0 && KUCUK_SOZLER.includes(k)) yaz(k);
    else if (/^\p{L}(\.\p{L})+$/u.test(w)) yaz(buyuk(w));
    else if (!w.includes("-") && kisaBuyukKalir(w, siradanKisaMi)) yaz(w);
    else if (!(tamBuyuk(w) || tamKucuk(w))) yaz(w);
    else if (yabanciHarfli(w) || yabanci[i]) yaz(duzBas(w));
    else if (bilinenKelime(w)) yaz(basHarf(bilinenKelime(w) ?? w));
    else if (!turkce && tamBuyuk(w) && w.includes("I") && INGILIZCE.some((x) => w.toLocaleLowerCase("en").includes(x))) yaz(duzBas(w));
    else if (!turkce && tamBuyuk(w) && w.includes("I") && !w.includes("İ") && /[EÖÜ]/.test(w)) {
      // a capital I beside front vowels in a name with no Turkish letter: Turkish or foreign cannot be told; kept as typed
      birakildi = "yazim";
      yaz(w);
    } else yaz(w.includes("-") ? w.split("-").map((p) => (tamBuyuk(p) || tamKucuk(p) ? basHarf(p) : p)).join("-") : basHarf(w));
  }
  kuyrukKisalt(cikti);
  return { deger: cikti.join(" "), ...(birakildi ? { birakildi } : {}) };
}

const KUYRUK_SOZLERI = ["sanayi", "sanayii", "san", "ticaret", "tic", "ve", "dış", "iç"];
const SIRKET_TURU = /^(ltd\. şti\.|a\.ş\.|ltd\.|şti\.)$/;

/** The tail right before the company kind: Sanayi → "San.", Ticaret → "Tic.", joining words kept. Elsewhere the words stay whole. */
function kuyrukKisalt(t: string[]): void {
  let tur = -1;
  for (let i = t.length - 1; i >= 0; i--) {
    if (SIRKET_TURU.test(kucuk(t[i] ?? ""))) {
      tur = i;
      break;
    }
  }
  for (let j = tur - 1; j >= 0 && KUYRUK_SOZLERI.includes(kucuk(govde(t[j] ?? "").cekirdek).replace(/\.$/, "")); j--) {
    const k = kucuk(govde(t[j] ?? "").cekirdek).replace(/\.$/, "");
    if (SANAYI.test(k)) t[j] = "San.";
    else if (TICARET.test(k)) t[j] = "Tic.";
  }
}

/** Company (or companies in one cell): each word capitalised, the kind at the end in one spelling ("A.Ş.", "Ltd. Şti.", "San. ve Tic."). */
export function sirketAdi(girdi: string): Yazim {
  return tarafAdi(girdi);
}

const NUMARA_ISARETI = /(?:^|\s)\d{1,2}\s*[-.)]\s*(?=\p{L})/gu;

/** One name of a party in its written form: a company by the company rules, a person by the person rules. */
function taraf(t: string): { ad: string; birakildi?: string } {
  if (sirketMi(t)) {
    const r = sirketBicimi(t);
    return r.birakildi ? { ad: t, birakildi: r.birakildi } : { ad: r.deger };
  }
  if (TEK_KISA_BUYUK(t)) return { ad: t };
  // "A ve B" / "A & B" between two persons is not a case of the table: kept as typed (cleaned), counted
  if (/\s(ve|&)\s/.test(kucuk(t))) return { ad: kisiBicimi(t), birakildi: "ikiKisiTekAdda" };
  return { ad: kisiBicimi(t) };
}

/**
 * The parties of one cell: numbered ("1- A 2- B", "1) A 2) B") or separated by ";", " / " or a hyphen with a space on either side
 * are separate parties, each written by the naming rules; a hyphen with no space inside a name stays in it. A single numbered
 * item is one name. "ve diğerleri" is a mark, not a name. `deger` is the cell form: names joined with "; ", the mark in lower case.
 */
export function taraflar(girdi: string): { adlar: string[]; veDigerleri: boolean; deger: string; birakildi?: string } {
  const s = bosluk(girdi);
  if (!s) return { adlar: [], veDigerleri: false, deger: "" };
  const { govde: g, var_ } = digerleriAyir(s);
  const isaretler = [...g.matchAll(NUMARA_ISARETI)];
  let parcalar: string[];
  if (isaretler.length >= 2) {
    parcalar = isaretler.map((m, i) => g.slice((m.index ?? 0) + m[0].length, isaretler[i + 1]?.index ?? g.length));
  } else if (isaretler.length === 1 && (isaretler[0]?.index ?? 1) === 0) {
    parcalar = [g.slice(isaretler[0]?.[0].length ?? 0)];
  } else parcalar = [g];
  parcalar = parcalar.flatMap((p) => p.split(/\s*;\s*|\s+\/\s+/)).flatMap((p) => p.split(/\s+-\s*|\s*-\s+/));
  const adlar: string[] = [];
  let birakildi: string | undefined;
  for (const p of parcalar) {
    const t = bosluk(p);
    if (t === "") continue;
    const r = taraf(t);
    if (r.birakildi) birakildi = r.birakildi;
    if (!adlar.includes(r.ad)) adlar.push(r.ad);
  }
  const deger = adlar.join("; ") + (var_ && adlar.length > 0 ? NOT_DIGERLERI : "");
  return { adlar, veDigerleri: var_ && adlar.length > 0, deger, ...(birakildi ? { birakildi } : {}) };
}

/** A party's cell: one or several parties (see `taraflar`). Never a question; what cannot be made certain is kept as typed. */
export function tarafAdi(girdi: string): Yazim {
  const t = taraflar(girdi);
  if (t.adlar.length === 0) return sonuc(girdi, "");
  if (t.birakildi) return { ...birak(girdi, t.birakildi), ...(t.veDigerleri ? { veDigerleri: true } : {}) };
  return { ...sonuc(girdi, t.deger), parcalar: t.adlar, ...(t.veDigerleri ? { veDigerleri: true } : {}) };
}
