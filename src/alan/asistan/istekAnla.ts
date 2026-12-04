/**
 * What a plain sentence asks the program to do ("cevap dilekçesi yaz", "süreleri çıkar", "emsal karar bul"). The program
 * reads it itself, so the answer is the same with every model and nothing is sent anywhere to find out. Anything that is
 * not clearly one of its jobs stays a plain question. Pure.
 */
import { katla } from "../../cekirdek/katla";
import type { BolumAdi } from "../belge/sorgular";
import type { TurIs, TurRapor } from "./turKur";

export interface IstekOrtami {
  /** The Asistan of a file: its folder can be read. */
  dosya: boolean;
  /** Documents ticked or added from the computer. */
  belgeSayisi: number;
  /** A draft is open beside the conversation. */
  taslak: boolean;
  /** Words of that draft are selected. */
  secim?: boolean;
  /** The conversation already holds messages. */
  konusma: boolean;
  /** The jobs that can run here. */
  isler: readonly string[];
}

export type Anlasilan = { is: Exclude<TurIs, "sor" | "rapor"> } | { is: "rapor"; rapor: Extract<TurRapor, "Durum" | "İnceleme" | "Kronoloji"> };

// nouns that name a paper; the ones in YAKIN are also recognised with one letter missing or wrong
const KOKLER = ["muvafakatname", "taahhutname", "vekaletname", "ihtarname", "ihbarname", "bildirimi", "basvurusu", "duyurusu", "ibraname", "sozlesme", "protokol", "savunma", "dilekce", "tutanak", "tutanag", "layiha", "mektup", "mektub", "ihtar", "rapor"];
const YAKIN = ["vekaletname", "ihtarname", "ibraname", "sozlesme", "protokol", "dilekce"];
// "dilekçedeki", "sözleşmeden": a word about a paper that exists, not the paper asked for
const VAR_OLAN = /^(?:de|da|te|ta)/;

/** True when the two words differ by at most one letter added, missing or changed. */
function tekHarf(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
}

function kagitMi(w: string): boolean {
  if (w === "belge" || w === "belgesi") return true;
  const kok = KOKLER.find((k) => w.startsWith(k));
  if (kok) return !VAR_OLAN.test(w.slice(kok.length));
  if (w.length < 7 || /^dilek[lt]/.test(w)) return false;
  return YAKIN.some((k) => [k.length - 1, k.length, k.length + 1].some((n) => n <= w.length && tekHarf(w.slice(0, n), k) && !VAR_OLAN.test(w.slice(n))));
}

const MISIN = "(?: ?m[iu]s[iu]n(?:[iu]z)?)";
const YAZ = `(?:yaz(?:alim|in|iniz|iver(?:in)?|sana|ar${MISIN}|abilir${MISIN}|man(?:i|izi) (?:istiyorum|rica ediyorum))?|hazirla(?:yalim|yin|yiniz|yiver(?:in)?|sana|r${MISIN}|yabilir${MISIN})?|olustur(?:alim|un|unuz|sana|ur${MISIN}|abilir${MISIN})?|kaleme al(?:alim|in|ir${MISIN})?)(?![a-z])`;
const ARA = (n: number) => `(?: [a-z0-9§]+){0,${n}}?`;
const re = (s: string) => new RegExp(s);

const KAGIT_ISTE = [
  re(`§${ARA(8)} ${YAZ}`),
  re(`(?<![a-z])${YAZ}${ARA(4)} §`),
  re(`§ (?:lazim|gerek(?:iyor|li)?|istiyorum|isterim)(?![a-z])(?! m[iu](?![a-z]))`),
  re(`§ (?:cek(?:elim|in|er${MISIN})?|yap(?:alim|in|ar${MISIN}|abilir${MISIN})?)(?![a-z])`),
  re(`§ ihtiyacim(?:iz)? var`),
  re(`§ taslagi (?:cikar|ver)`),
];
const SORU = /(?<![a-z])(?:nasil|nedir|neden(?![a-z])|ne zaman|ne demek|ne yap|hangi|kim(?![a-z])|kac(?![a-z])|mi yazil|yazilir|hazirlanir)/;
const DUZELTME = /(?<![a-z])(?:tekrar|yeniden|daha (?:kisa|uzun|resmi|sert|yumusak|sade|detayli|ayrintili))/;

const RAPOR_ISTE = `(?:${YAZ}|(?:cikar(?:t)?(?:alim|in|ir${MISIN})?|ver(?:ir${MISIN})?|lazim|istiyorum)(?![a-z]))`;
const RAPORLAR: readonly [Extract<Anlasilan, { is: "rapor" }>["rapor"], RegExp][] = [
  ["Durum", re(`(?<![a-z])(?:durum|muvekkil) raporu[a-z]*${ARA(5)} ${RAPOR_ISTE}`)],
  ["İnceleme", re(`(?<![a-z])inceleme raporu[a-z]*${ARA(5)} ${RAPOR_ISTE}`)],
  ["Kronoloji", re(`(?<![a-z])kronoloji[a-z]*${ARA(5)} ${RAPOR_ISTE}`)],
];

const MUVEKKILE = "(?<![a-z])muvekkil(?:e|ime|imize|lere|lerimize)(?![a-z])";
const MUVEKKIL_ISTE = [
  re(`${MUVEKKILE}.*(?<![a-z])(?:e ?posta|mail|mesaj|bilgilendirme)[a-z]*.*(?<![a-z])(?:${YAZ}|gonder(?:elim|in)?(?![a-z])|lazim)`),
  re(`(?<![a-z])muvekkil(?:im|imiz)?i${ARA(5)} bilgilendir(?:elim|in|ir${MISIN})?(?![a-z])`),
  re(`${MUVEKKILE}${ARA(5)} bilgi ver(?:elim|in|ir${MISIN})?(?![a-z])`),
];
const MUVEKKILE_YAZ = re(`${MUVEKKILE}${ARA(10)} ${YAZ}`);

const KONUSMADAN = /konusma|sohbet|yukaridaki|onceki cevab|cevabini|yanitini|son cevab/;
const OZET = re(`(?<![a-z])(?:ozetle(?:yin|yelim|sene|r${MISIN}|yebilir${MISIN})?(?![a-z])|ozet(?:ini|leri|lerini)? (?:cikar|cikart|ver|yap|hazirla|gec|yaz))`);
const OZETLENEN = /(?<![a-z])(?:dosya|belge|evrak|klasor|ekteki|ekler|rapor|tutanak|sozlesme|dilekce|karar|bunu|bunlari)/;
const OKUMA: readonly [Extract<Anlasilan["is"], "takvim" | "eksik" | "karsilastir" | "arastir">, RegExp][] = [
  ["takvim", re(`(?<![a-z])(?:sureler|tarihler)(?:i|ini)?${ARA(4)} (?:cikar|listele|bul|goster|sirala|tara)|(?<![a-z])(?:dosya|belge|evrak|klasor)[a-z]*${ARA(4)} (?:sureler|tarihler)${ARA(2)} (?:var|neler)`)],
  ["eksik", re(`(?<![a-z])eksik(?:ler|leri|lerini)?${ARA(2)} (?:bul|cikar|listele|neler|var mi|kontrol et|tara)|(?<![a-z])ne(?:ler)? eksik`)],
  ["karsilastir", re(`(?<![a-z])karsilastir(?:in|alim|sana|ir${MISIN}|abilir${MISIN})?(?![a-z])|farklari (?:bul|goster|cikar|listele)`)],
  ["arastir", re(`(?<![a-z])(?:belgelerde|belgede|dosyada|evrakta|klasorde|eklerde)${ARA(6)} (?:ara(?:yin|yalim|r${MISIN})?|arastir[a-z]*)(?![a-z])`)],
];
const EMSAL = re(`(?<![a-z])(?:emsal|ictihat|yargitay|danistay|bam(?![a-z]))[a-z]*${ARA(5)} (?:bul|ara|arastir|getir|tara)(?:alim|in|yin|yalim|r${MISIN}|ar${MISIN}|ir${MISIN}|abilir${MISIN})?(?![a-z])`);
const GOZDEN = /gozden gecir|(?<![a-z])(?:taslag|taslak|dilekce|metni|bunu|sozlesmeyi)[a-z]*(?: [a-z]+){0,3}? (?:kontrol et|denetle|incele)/;

const SIRA = ["ilk|birinci", "ikinci", "ucuncu", "dorduncu", "besinci", "altinci", "yedinci", "sekizinci", "dokuzuncu", "onuncu"];
const EK_SIRA = "(?: ?(?:inci|nci|uncu|ncu|ci|cu))?";

/** The one paragraph a sentence names ("3. paragraf", "üçüncü paragraf", "paragraf 3", "son paragraf"); null when none or more than one. */
export function adliParagraf(yazi: string): number | "son" | null {
  // "3. paragrafı şöyle değiştir: 2. paragraftaki gibi": what stands before the colon names the paragraph
  const iki = yazi.indexOf(":");
  const once = iki > 0 ? adliParagraf(yazi.slice(0, iki)) : null;
  if (once !== null) return once;
  const c = katla(yazi).replace(/[^a-z0-9]+/g, " ").trim();
  if (c.includes("paragraflar") || re(`(?:\\d|nc[iu]|ilk|son) (?:ve |ile )?(?:\\d{1,3}|[a-z]+nc[iu]|son)${EK_SIRA} paragraf`).test(c) || re(`(?:\\d|nc[iu]|ilk) (?:ve|ile) `).test(c.split("paragraf")[0] ?? "")) return null;
  const bulunan = new Set<number | "son">();
  for (const m of c.matchAll(new RegExp(`(?<![a-z0-9])(\\d{1,3})${EK_SIRA} paragraf`, "g"))) bulunan.add(Number(m[1]));
  for (const m of c.matchAll(/(?<![a-z])paragraf (\d{1,3})(?![0-9])/g)) bulunan.add(Number(m[1]));
  SIRA.forEach((s, i) => { if (re(`(?<![a-z])(?:${s}) paragraf`).test(c)) bulunan.add(i + 1); });
  if (/(?<![a-z])son paragraf/.test(c)) bulunan.add("son");
  return bulunan.size === 1 ? ([...bulunan][0] as number | "son") : null;
}

/** What a sentence names of the open paper (2.24): paragraphs by number, the first or last few, or a section by its name. */
export type AdliYer =
  | { tur: "paragraf"; liste: readonly (number | "son")[]; arasi: boolean }
  | { tur: "uc"; bastan: boolean; adet: number }
  | { tur: "bolum"; bolum: BolumAdi };

const SOZLE = ["bir", "iki", "uc", "dort", "bes", "alti", "yedi", "sekiz", "dokuz", "on"];
const NO = `(?:\\d{1,3}|${SIRA.join("|")}|son)${EK_SIRA}`;
// the numbers must be joined ("2 ve 3", "2 ile 5"): two numbers that merely stand side by side are not a list
const LISTE = `(?<![a-z0-9])(${NO}(?: ${NO})* (?:ve|ile|arasi) ${NO}) paragraf`;
const BOLUM_SOZU = "(?:bolum|kisim|kismi|basli)";
const BOLUMLER: readonly [BolumAdi, RegExp][] = [
  ["sonuc", re(`(?<![a-z])(?:sonuc(?: ve| u)? (?:istem|talep)|netice(?: ve| i)? (?:talep|istem)|talep sonucu|(?:sonuc|talep) ${BOLUM_SOZU})`)],
  ["hukuki", re("(?<![a-z])hukuki (?:sebep|neden|dayanak)")],
  ["deliller", re(`(?<![a-z])delil(?:ler)?[a-z]* ${BOLUM_SOZU}`)],
  ["aciklamalar", re(`(?<![a-z])aciklama(?:lar)?[a-z]* ${BOLUM_SOZU}`)],
  ["konu", re(`(?<![a-z])konu ${BOLUM_SOZU}`)],
];
const siraNo = (s: string): number | "son" | null => {
  if (/^\d{1,3}$/.test(s)) return Number(s);
  if (s === "son") return "son";
  const i = SIRA.findIndex((x) => x.split("|").includes(s));
  return i < 0 ? null : i + 1;
};

export function adliYer(yazi: string): AdliYer | null {
  const iki = yazi.indexOf(":");
  const once = iki > 0 ? adliYer(yazi.slice(0, iki)) : null;
  if (once) return once;
  const c = katla(yazi).replace(/(\d)\.?\s*[-–]\s*(?=\d)/g, "$1 arasi ").replace(/[^a-z0-9]+/g, " ").trim();
  const uc = re(`(?<![a-z])(ilk|son) (\\d{1,2}|${SOZLE.join("|")}) paragraf`).exec(c);
  if (uc) return { tur: "uc", bastan: uc[1] === "ilk", adet: /^\d/.test(uc[2] as string) ? Number(uc[2]) : SOZLE.indexOf(uc[2] as string) + 1 };
  const liste = re(LISTE).exec(c);
  if (liste) {
    const nolar = (liste[1] as string).split(" ").map(siraNo).filter((n): n is number | "son" => n !== null);
    if (nolar.length > 1) return { tur: "paragraf", liste: nolar, arasi: / arasi /.test(liste[1] as string) || /paragraf[a-z]* aras/.test(c) };
  }
  const tek = adliParagraf(yazi);
  if (tek !== null) return { tur: "paragraf", liste: [tek], arasi: false };
  if (c.includes("paragraf")) return null;
  const bolum = BOLUMLER.filter(([, r]) => r.test(c));
  return bolum.length === 1 ? { tur: "bolum", bolum: (bolum[0] as (typeof BOLUMLER)[number])[0] } : null;
}

// a change asked of words that are already on the paper: imperative or polite forms only
const EMIR = `(?:y?(?:in|iniz|un|elim|alim)|sene|sana|[aeiu]?r ?m[iu]s[iu]n(?:[iu]z)?|y?[ae]bilir ?m[iu]s[iu]n(?:[iu]z)?)?(?![a-z])`;
const DEGISTIR = `(?:kisalt|uzat|sadelestir|sertlestir|yumusat|resmilestir|duzelt|duzenle|degistir|(?:yeniden|tekrar) yaz|daha (?:kisa|uzun|resmi|sert|yumusak|sade|ayrintili|detayli|acik|net)(?: bir (?:dille|sekilde))? (?:yaz|yap|hale getir|ifade et))`;
const SECIMI_DEGISTIR = re(`(?<![a-z])${DEGISTIR}${EMIR}`);
// "ekle", "çıkar", "sil" are an edit only where a paragraph is named: "süreleri çıkar" is another job
const PARAGRAFI_DEGISTIR = re(`(?<![a-z])(?:${DEGISTIR}|birlestir|ayir|bol|ekle|cikar|sil)${EMIR}`);
const YENI_KAGIT = "(?<![a-z])yeni(?: bir)?(?: [a-z]+){0,2} §";

/** The sentences of what was typed; of a long, pasted text only the first and the last, where a request stands. */
function cumleler(yazi: string): string[] {
  const hepsi = katla(yazi.replace(/(\d{1,3})\.(?=\s*(?:paragraf|(?:ve|ile)\s+(?:\d|son)|[,\-–]\s*\d))/giu, "$1 ").replace(/(\d{1,3})\s*[-–]\s*(?=\d{1,3}\s*paragraf)/gu, "$1 arasi ")).split(/[.!?;\n]+/).map((c) => c.split(/[^a-z0-9]+/).filter(Boolean).join(" ")).filter(Boolean);
  return yazi.length > 400 && hepsi.length > 2 ? [hepsi[0] as string, hepsi[hepsi.length - 1] as string] : hepsi;
}

function oku(c: string, o: IstekOrtami): Anlasilan | null {
  const yer = adliYer(c);
  const isaretli = c.split(" ").map((w) => (kagitMi(w) ? "§" : w)).join(" ");
  // "yeni bir … dilekçe" asks for another paper, whatever section of it is spoken of
  const buKagitta = yer !== null && !(yer.tur === "bolum" && re(YENI_KAGIT).test(isaretli));
  if (o.taslak && !SORU.test(c) && !KONUSMADAN.test(c) && (buKagitta ? PARAGRAFI_DEGISTIR.test(c) : o.secim === true && SECIMI_DEGISTIR.test(c))) return { is: "duzenle" };
  const rapor = RAPORLAR.find(([, r]) => r.test(c));
  if (rapor && !SORU.test(c)) return { is: "rapor", rapor: rapor[0] };
  if (!SORU.test(c)) {
    if (MUVEKKIL_ISTE.some((r) => r.test(c)) || (!isaretli.includes("§") && MUVEKKILE_YAZ.test(c))) return { is: "eposta" };
    // beside an open paper, "dilekçe" usually means that paper: another one is asked for with "yeni"
    const baskaKagit = !o.taslak || re(YENI_KAGIT).test(isaretli);
    if (baskaKagit && !(o.konusma && DUZELTME.test(c)) && KAGIT_ISTE.some((r) => r.test(isaretli))) return { is: "dilekce" };
  }
  if (/(?<![a-z])(?:nasil|nedir|ne demek)/.test(c) || KONUSMADAN.test(c)) return null;
  if (EMSAL.test(c)) return { is: "emsal" };
  if ((o.taslak || o.belgeSayisi > 0) && GOZDEN.test(c)) return { is: "gozden" };
  // the reading jobs need something to read, and an open draft is read by the plain question itself
  if (o.taslak || (!o.dosya && o.belgeSayisi === 0)) return null;
  if (OZET.test(c) && (OZETLENEN.test(c) || c.split(" ").length <= 3)) return { is: "ozetle" };
  const is = OKUMA.find(([, r]) => r.test(c))?.[0];
  return is ? { is } : null;
}

export function istekAnla(yazi: string, o: IstekOrtami): Anlasilan | null {
  const bulunan = cumleler(yazi).map((c) => oku(c, o)).filter((a): a is Anlasilan => a !== null && o.isler.includes(a.is));
  // where one sentence asks for reading and another for a paper, the paper is what is wanted
  return bulunan.find((a) => a.is === "dilekce") ?? bulunan[0] ?? null;
}

/** Words that only ask for a precedent search; whatever is left over is its topic. */
const EMSAL_SOZU = /^(?:emsal(?:ler|leri|lerini)?|ictihat(?:lar|lari|larini|i|ini)?|karar(?:lar|lari|larini|i|ini)?|yargitay(?:in|dan)?|da|danistay|bam|bul(?:un|alim|ur|abilir)?|ara(?:yin|yalim|r|stir|stirin|stiralim|stirir)?|getir(?:in|elim|ir)?|tara(?:yin|r)?|musun(?:uz)?|misin(?:iz)?|icin|hakkinda|konusunda|ile|ilgili|dair|bu|bir|dosya(?:da|ya|mda)?|lutfen|bana)$/;

/** The topic the lawyer typed with (or before) the precedent command, whole as typed; "" when the words only ask for the search. */
export function emsalKonusu(yazi: string): string {
  const kalan = katla(yazi).split(/[^a-z0-9]+/).filter((s) => s && !EMSAL_SOZU.test(s));
  return kalan.length > 0 ? yazi.trim() : "";
}
