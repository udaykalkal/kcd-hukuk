import { basHarf, bosluk, buyuk, duzBas, govde, kisaBuyukKalir, kucuk, sozcuk, tamBuyuk, tamKucuk, yabanciHarfli } from "./harf";
import { KUCUK_SOZLER, bilinenKelime, siradanKisaMi } from "./yer";
import { soruVer, sonuc, type Yazim } from "./tip";

/** Words that mark a name as a company, an association or an office, not a person (lower case, compared after folding). */
const SIRKET_SOZLERI = [
  "a.ş.", "aş", "ltd", "ltd.", "limited", "şti", "şti.", "anonim", "şirketi", "şirket", "san", "san.", "sanayi", "sanayii", "tic", "tic.", "ticaret",
  "holding", "grup", "group", "inşaat", "otomotiv", "gıda", "turizm", "nakliyat", "sigorta", "yatırım", "pazarlama", "mühendislik",
  "mimarlık", "danışmanlık", "ithalat", "ihracat", "enerji", "tekstil", "elektronik", "yazılım", "lojistik", "organizasyon",
];
const SIRKET_SONEKLERI = ["vakfı", "derneği", "belediyesi", "bankası", "kooperatifi", "üniversitesi", "müdürlüğü", "başkanlığı", "bakanlığı", "sendikası", "odası", "federasyonu", "birliği", "kurumu", "başmüdürlüğü", "valiliği", "kaymakamlığı", "hastanesi", "okulu"];

const jeton = (w: string): string => kucuk(govde(w).cekirdek);

/** A name that reads as a company, an association or an office. */
export function sirketMi(ad: string): boolean {
  return bosluk(ad)
    .split(" ")
    .some((w) => {
      const k = jeton(w);
      return SIRKET_SOZLERI.includes(k) || SIRKET_SOZLERI.includes(`${k}.`) || SIRKET_SONEKLERI.some((s) => k.endsWith(s));
    });
}

const NUMARALI = /(?:^|\s)\d{1,2}\s*[-.)]\s*\p{L}/u;

/** Why a name may be several people, or null. `sirket` allows the "ve" of a company's name. */
function cokluNeden(s: string, sirket: boolean): string | null {
  if (NUMARALI.test(s)) return "Birden çok kişi numaralanmış görünüyor; ayrı kayıtlar olarak yazılması önerilir.";
  if (/\s\/\s|;/.test(s)) return "Birden çok ad var gibi görünüyor (/ veya ; ile ayrılmış).";
  if (sirket) return null;
  if (/\s(ve|ile|&)\s/.test(kucuk(s))) return "İki kişi tek adda görünüyor (ve / &); ayrı kayıtlar olarak yazılması önerilir.";
  if (/\p{L}\s*-\s*\p{L}|\s-\s/u.test(s)) return "Tire çift soyad mı iki kişi mi belli değil; kişi ise ayrı kayıtlar olarak yazılması önerilir.";
  return null;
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

const tekAd = (t: string): string => (sirketMi(t) ? sirketBicimi(t).deger : kisiBicimi(t));

function kisiBicimi(s: string): string {
  return s.replace(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu, (w) => (!w.includes("-") && kisaBuyukKalir(w, siradanKisaMi) ? w : sozcuk(w)));
}

/** A name that is one single word in capitals of up to four letters (APS, CNC) is left exactly as it is. */
const TEK_KISA_BUYUK = (s: string): boolean => /^\p{L}{1,4}$/u.test(s) && tamBuyuk(s);

/** Person: "Ad Soyad", Turkish capitals, one space. A name that may be several people is a question. */
export function kisiAdi(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const neden = cokluNeden(s, false);
  if (neden) return soruVer(girdi, neden);
  if (TEK_KISA_BUYUK(s)) return sonuc(girdi, s);
  return sonuc(girdi, kisiBicimi(s));
}

const ESKI_KISALTMA = /^(a\.?ş\.?|a\.s\.)$/;
const SANAYI = /^(sanayii?|san)\.?$/;
const TICARET = /^(ticaret|tic)\.?$/;
/** Shapes of English words: a token with a capital I that has one is lowered by the plain rule. */
const INGILIZCE = ["ing", "tion", "ion", "way", "air", "line", "star", "tech", "soft", "group", "global", "trade", "media", "vision", "digital", "system", "plus", "fit", "mix", "bio", "ity", "ics"];

/** The company form of a name; `soru` is set when a word could not be placed and was left as typed. */
function sirketBicimi(girdi: string): { deger: string; soru?: string } {
  const s = bosluk(girdi).replace(/(\p{L}{2,})\.(?=\p{L}{2,})/gu, "$1. ");
  const jetonlar = s.split(" ");
  const cek = (i: number): string => kucuk(govde(jetonlar[i] ?? "").cekirdek);
  const cikti: string[] = [];
  let soru: string | undefined;
  for (let i = 0; i < jetonlar.length; i++) {
    const { cekirdek, son } = govde(jetonlar[i] ?? "");
    const on = /^[("]+/.exec(cekirdek)?.[0] ?? "";
    const w = cekirdek.slice(on.length);
    const k = kucuk(w);
    const sonraki = cek(i + 1);
    const yaz = (t: string, ek = son) => cikti.push(`${on}${t}${ek}`);
    const noktasiz = son.replace(/^\./, "");
    // "Sanayi ve Ticaret" is the fixed tail of a company name; a "Sanayi" or "Ticaret" elsewhere is a word of the name
    const sanayiVeTicaret = /^sanayii?$/.test(k) && sonraki === "ve" && TICARET.test(cek(i + 2));
    const ticaretSonu = /^ticaret$/.test(k) && (SANAYI.test(cek(i - 1)) || (cek(i - 1) === "ve" && SANAYI.test(cek(i - 2))));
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
    else if (sanayiVeTicaret) yaz("San.", noktasiz);
    else if (ticaretSonu) yaz("Tic.", noktasiz);
    else if (i > 0 && KUCUK_SOZLER.includes(k)) yaz(k);
    else if (/^\p{L}(\.\p{L})+$/u.test(w)) yaz(buyuk(w));
    else if (!w.includes("-") && kisaBuyukKalir(w, siradanKisaMi)) yaz(w);
    else if (!(tamBuyuk(w) || tamKucuk(w))) yaz(w);
    else if (yabanciHarfli(w)) yaz(duzBas(w));
    else if (bilinenKelime(w)) yaz(basHarf(bilinenKelime(w) ?? w));
    else if (tamBuyuk(w) && w.includes("I") && INGILIZCE.some((x) => w.toLowerCase().includes(x))) yaz(duzBas(w));
    else if (tamBuyuk(w) && w.includes("I") && !w.includes("İ") && /[EÖÜ]/.test(w)) {
      // a capital I beside front vowels: Turkish would not write ı there, the word may be foreign; not guessed
      soru = `"${w}" Türkçe mi yabancı mı belli değil; yazıldığı gibi bırakıldı.`;
      yaz(w);
    } else yaz(w.includes("-") ? w.split("-").map((p) => (tamBuyuk(p) || tamKucuk(p) ? basHarf(p) : p)).join("-") : basHarf(w));
  }
  return { deger: cikti.join(" "), ...(soru ? { soru } : {}) };
}

/** Company: each word capitalised, the kind at the end in one spelling ("A.Ş.", "Ltd. Şti.", "San. ve Tic."). */
export function sirketAdi(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const neden = cokluNeden(s, true);
  if (neden) return soruVer(girdi, neden);
  if (TEK_KISA_BUYUK(s)) return sonuc(girdi, s);
  const r = sirketBicimi(s);
  return r.soru ? soruVer(girdi, r.soru) : sonuc(girdi, r.deger);
}

/** A party's name: a company when the words say so, a person otherwise. */
export function tarafAdi(girdi: string): Yazim {
  return sirketMi(girdi) ? sirketAdi(girdi) : kisiAdi(girdi);
}
