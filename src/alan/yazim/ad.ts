import { basHarf, bosluk, buyuk, govde, kucuk, sozcuk, tamBuyuk, tamKucuk } from "./harf";
import { KUCUK_SOZLER, bilinenKelime } from "./yer";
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

const tekAd = (t: string): string => (sirketMi(t) ? sirketBicimi(t) : kisiBicimi(t));

function kisiBicimi(s: string): string {
  return s.replace(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu, (w) => sozcuk(w));
}

/** Person: "Ad Soyad", Turkish capitals, one space. A name that may be several people is a question. */
export function kisiAdi(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const neden = cokluNeden(s, false);
  if (neden) return soruVer(girdi, neden);
  return sonuc(girdi, kisiBicimi(s));
}

const ESKI_KISALTMA = /^(a\.?ş\.?|a\.s\.)$/;

/** The company form of a name, no checks. */
function sirketBicimi(girdi: string): string {
  const s = bosluk(girdi).replace(/(\p{L}{2,})\.(?=\p{L}{2,})/gu, "$1. ");
  const hepsiBuyuk = s === buyuk(s);
  const jetonlar = s.split(" ");
  const cikti: string[] = [];
  for (let i = 0; i < jetonlar.length; i++) {
    const { cekirdek, son } = govde(jetonlar[i] ?? "");
    const on = /^[("]+/.exec(cekirdek)?.[0] ?? "";
    const w = cekirdek.slice(on.length);
    const k = kucuk(w);
    const sonraki = kucuk(govde(jetonlar[i + 1] ?? "").cekirdek);
    const yaz = (t: string, ek = son) => cikti.push(`${on}${t}${ek}`);
    if (ESKI_KISALTMA.test(k)) yaz("A.Ş.", son.replace(/^\./, ""));
    else if (k === "anonim" && sonraki.startsWith("şirket")) {
      yaz("A.Ş.", govde(jetonlar[i + 1] ?? "").son.replace(/^\./, ""));
      i++;
    } else if (/^(limited|ltd)\.?$/.test(k) && /^(şirketi|şti)\.?$/.test(`${sonraki}`)) {
      yaz("Ltd. Şti.", govde(jetonlar[i + 1] ?? "").son.replace(/^\./, ""));
      i++;
    } else if (/^(limited|ltd)\.?$/.test(k)) yaz("Ltd.", son.replace(/^\./, ""));
    else if (/^şti\.?$/.test(k)) yaz("Şti.", son.replace(/^\./, ""));
    else if (/^(sanayii?|san)\.?$/.test(k)) yaz("San.", son.replace(/^\./, ""));
    else if (/^(ticaret|tic)\.?$/.test(k)) yaz("Tic.", son.replace(/^\./, ""));
    else if (i > 0 && KUCUK_SOZLER.includes(k)) yaz(k);
    else if (/^\p{L}(\.\p{L})+$/u.test(w)) yaz(buyuk(w));
    else if (tamBuyuk(w) && Array.from(w).length <= 3 && !hepsiBuyuk) yaz(w);
    else if (bilinenKelime(w) && (tamBuyuk(w) || tamKucuk(w))) yaz(basHarf(bilinenKelime(w) ?? w));
    else yaz(w.includes("-") ? w.split("-").map((p) => (tamBuyuk(p) || tamKucuk(p) ? basHarf(p) : p)).join("-") : tamBuyuk(w) || tamKucuk(w) ? basHarf(w) : w);
  }
  return cikti.join(" ");
}

/** Company: each word capitalised, the kind at the end in one spelling ("A.Ş.", "Ltd. Şti.", "San. ve Tic."). */
export function sirketAdi(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const neden = cokluNeden(s, true);
  if (neden) return soruVer(girdi, neden);
  return sonuc(girdi, sirketBicimi(s));
}

/** A party's name: a company when the words say so, a person otherwise. */
export function tarafAdi(girdi: string): Yazim {
  return sirketMi(girdi) ? sirketAdi(girdi) : kisiAdi(girdi);
}
