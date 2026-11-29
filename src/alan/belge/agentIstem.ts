import { tutumDegisiklikleri } from "./hukukiTutum";
import { VERI_KURALI, veriBlok, veriTemizle, yeniKapi } from "../../cekirdek/veriBlok";
import { metinDegistirDuz } from "./bicim";
import { sablonaUygunMu, type SablonPar } from "./sablonUyum";

/**
 * The prompts of the Agent's scenarios on a draft (strengthen a claim with emsal, answer the other side, review the whole
 * draft) and what is done with the model's answers. Pure: nothing here calls a model; the page sends what these build
 * through the model it already uses for the selection Agent. Every prompt carries the same guard text.
 */

export const SENARYOLAR = ["guclendir", "cevap", "gozden"] as const;
export type Senaryo = (typeof SENARYOLAR)[number];

/** The guard that every scenario prompt carries: nothing invented, only what the draft and the given sources say. */
export const GUVENCE =
  "KURAL: Yalnız aşağıda verilen metinde ve kaynaklarda bulunan olguları, rakamları, tutarları, adları, tarihleri ve karar numaralarını kullan. " +
  "Kendi bilginden yeni olgu, tutar, ad, tarih ya da karar numarası ekleme; emin olmadığın yeri değiştirme.";

/** Added when the draft was made from a şablon. */
export const SABLON_KURALI =
  "Bu taslak bir şablondan yapıldı: şablonun sabit metni ve dili aynen kalır; yalnız açık ([DOLDURULACAK: …]) ve kullanıcının yazdığı yerler değişebilir.";

/** The exact start of an answer that says the sources do not allow a version. */
export const YETERSIZ = "YETERSIZ_KAYNAK:";

const ASAMA_CIKTI =
  'Yanıtı yalnız şu JSON olarak ver, başka söz ekleme: {"surumler":["…","…"]} (en çok 3 sürüm, her biri yazılacak metnin kendisi; açıklama, başlık ya da tırnak yok). ' +
  `Verilen kaynaklar bu işi desteklemiyorsa ya da yetmiyorsa hiçbir sürüm yazma; yanıtın İLK satırı tam olarak "${YETERSIZ} <tek satırlık neden>" olsun ve başka hiçbir şey yazma. Açıklama, özür ya da ret cümlesini asla sürüm olarak yazma.`;

/** What goes to the model for one scenario: the question and the sources named beside it. */
export interface Istem {
  soru: string;
  ekKaynaklar: { ad: string; metin: string }[];
}

/** A decision as the prompt carries it: its citation exactly as the search returned it, and its short ementa. */
export interface KararParca {
  kunye: string;
  ementa: string;
  /** The passages cut from the decision's full text (what the model is meant to cite from); when absent the short ementa is sent. */
  pasaj?: string;
}

export const KARAR_AZAMI = 5;
const EMENTA_AZAMI = 400;
const PASAJ_ESIK = 1700;

const tek = (t: string): string => t.replace(/\s+/g, " ").trim();

/** "Bu iddiayı güçlendir": the selection and the few decisions found; the versions may cite only these. */
export function guclendirIstemi(g: { secili: string; kararlar: readonly KararParca[]; sablonlu?: boolean | undefined; kapi?: string }): Istem {
  const kararlar = g.kararlar.slice(0, KARAR_AZAMI);
  const kapi = g.kapi ?? yeniKapi();
  const liste = kararlar.map((k, i) => `${i + 1}. ${veriTemizle(k.kunye)}`).join("\n");
  const soru = [
    "Aşağıdaki seçili metin bir dilekçedeki iddiadır. Onu, yalnız aşağıdaki kaynak kararlara dayanarak güçlendiren 1 ile 3 farklı sürüm yaz.",
    GUVENCE,
    "Atıf yaparken esas ve karar numarasını ve tarihi kaynak kararın künyesinde yazıldığı gibi, aynen kullan; listede olmayan hiçbir karara atıf yapma.",
    "Yalnız bu kararlardan verilen KULLANILAN KISIMLARDAN alıntı ve atıf yap; numarayı ve tarihi aynen yaz, hiçbir şeyi uydurma. Verilen kısımlar iddiayı desteklemiyorsa sürüm yazma ve YETERSIZ_KAYNAK yanıtını ver.",
    `Kaynak kararlar:\n${liste}`,
    g.sablonlu ? SABLON_KURALI : "",
    VERI_KURALI,
    ASAMA_CIKTI,
    `Seçili metin:\n${veriBlok("Seçili metin", g.secili, kapi)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { soru, ekKaynaklar: kararlar.map((k, i) => ({ ad: `Karar ${i + 1}: ${k.kunye}`, metin: k.pasaj ? tek(k.pasaj).slice(0, PASAJ_ESIK) : tek(k.ementa).slice(0, EMENTA_AZAMI) })) };
}

/** "Karşı tarafa cevap": the other side's paragraph, answered in the draft's own style. */
export function cevapIstemi(g: { karsi: string; taslak: string; sablonlu?: boolean | undefined; kapi?: string }): Istem {
  const kapi = g.kapi ?? yeniKapi();
  const soru = [
    "Aşağıdaki, karşı tarafın metnindeki paragrafa cevap veren yeni bir paragraf yaz (1 ile 3 farklı sürüm). Taslağın kendi üslubunu, hitabını ve dilini kullan; taslakta geçmeyen bir olguyu ya da rakamı ekleme.",
    GUVENCE,
    g.sablonlu ? SABLON_KURALI : "",
    VERI_KURALI,
    ASAMA_CIKTI,
    `Karşı tarafın paragrafı:\n${veriBlok("Karşı tarafın paragrafı", g.karsi, kapi)}`,
    `Taslak (üslup ve olgular için):\n${veriBlok("Taslak", g.taslak, kapi)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { soru, ekKaynaklar: [] };
}

const GOZLEM_CIKTI =
  'Yanıtı yalnız şu JSON olarak ver: {"gozlemler":[{"tur":"eksik|tutarsiz|dayanaksiz","metin":"tek kısa cümle","paragraf":3}]}. ' +
  '"paragraf" 1\'den başlayan paragraf sırasıdır; bir paragrafa bağlanmıyorsa 0 yaz. En çok 10 gözlem. Metni değiştirme, yeniden yazma.';

/** "Taslağı gözden geçir": observations only, the text is never changed. */
export function gozdenGecirIstemi(g: { taslak: readonly string[]; tur: string; kapi?: string }): Istem {
  const kapi = g.kapi ?? yeniKapi();
  const numarali = veriBlok("Taslak", g.taslak.map((m, i) => `[${i + 1}] ${m}`).join("\n\n"), kapi);
  const soru = [
    `Aşağıdaki taslağı (${g.tur}) gözden geçir ve kısa gözlemler listesi ver: (1) bu belge türü için eksik görünen bölümler, (2) taslağın içinde birbirini tutmayan ad, tarih ya da tutarlar, (3) dayanağı gösterilmemiş iddialar.`,
    GUVENCE,
    VERI_KURALI,
    GOZLEM_CIKTI,
    `Taslak:\n${numarali}`,
  ].join("\n\n");
  return { soru, ekKaynaklar: [] };
}

function jsonNesnesi(metin: string): Record<string, unknown> | null {
  const t = metin.replace(/```[a-z]*\s*/gi, "").replace(/```/g, "");
  const bas = t.indexOf("{");
  const son = t.lastIndexOf("}");
  if (bas < 0 || son <= bas) return null;
  try {
    const o: unknown = JSON.parse(t.slice(bas, son + 1));
    return o && typeof o === "object" && !Array.isArray(o) ? (o as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The versions of an answer: at most three, none empty, none twice. An answer that is not the JSON is taken as one version. */
export function surumleriOku(metin: string): string[] {
  const o = jsonNesnesi(metin);
  const ham = Array.isArray(o?.surumler) ? o.surumler : o ? [] : [metin];
  const cikti: string[] = [];
  for (const s of ham) {
    const t = typeof s === "string" ? s.trim() : "";
    if (t && !cikti.includes(t)) cikti.push(t);
    if (cikti.length === 3) break;
  }
  return cikti;
}

export interface Gozlem {
  tur: "eksik" | "tutarsiz" | "dayanaksiz";
  metin: string;
  /** The id of the paragraph the observation is about; absent when it is about the draft as a whole. */
  paragrafId?: string;
}

const TURLER = new Set<string>(["eksik", "tutarsiz", "dayanaksiz"]);

/** The paragraph an observation's own words name ("3. paragraf", "paragraf 3", "[3]"), as a 1-based number. */
function adiGecenParagraf(metin: string): number {
  const m = /\[(\d{1,3})\]|(\d{1,3})\s*\.?\s*(?:inci\s+)?paragraf|paragraf\s*(?:no\s*)?:?\s*(\d{1,3})/i.exec(metin);
  return m ? Number(m[1] ?? m[2] ?? m[3]) : 0;
}

const SATIR_TUR: Record<string, Gozlem["tur"]> = { eksik: "eksik", "tutarsız": "tutarsiz", tutarsiz: "tutarsiz", "dayanaksız": "dayanaksiz", dayanaksiz: "dayanaksiz" };

/** The observations of an answer: at most ten; a paragraph number outside the draft is dropped, the observation stays. Lines that start "Eksik:", "Tutarsız:" or "Dayanaksız:" are read too. */
export function gozlemleriOku(metin: string, paragrafIdleri: readonly string[]): Gozlem[] {
  const ham: { tur: Gozlem["tur"]; metin: string; sira: number }[] = [];
  const j = jsonNesnesi(metin)?.gozlemler;
  if (Array.isArray(j)) {
    for (const x of j) {
      if (!x || typeof x !== "object") continue;
      const r = x as Record<string, unknown>;
      const m = typeof r.metin === "string" ? tek(r.metin).slice(0, 300) : "";
      if (!m) continue;
      const tur = typeof r.tur === "string" && TURLER.has(r.tur) ? (r.tur as Gozlem["tur"]) : "dayanaksiz";
      ham.push({ tur, metin: m, sira: typeof r.paragraf === "number" ? Math.trunc(r.paragraf) : 0 });
    }
  } else if (!jsonNesnesi(metin)) {
    for (const satir of metin.split(/\r?\n/)) {
      const m = /^\s*(?:[-*•]\s*)?(eksik|tutarsız|tutarsiz|dayanaksız|dayanaksiz)\s*:\s*(.+)$/i.exec(satir);
      const tur = m ? SATIR_TUR[(m[1] ?? "").toLocaleLowerCase("tr")] : undefined;
      const govde = m ? tek(m[2] ?? "").slice(0, 300) : "";
      if (tur && govde) ham.push({ tur, metin: govde, sira: 0 });
    }
  }
  const cikti: Gozlem[] = [];
  for (const g of ham) {
    const sira = g.sira >= 1 ? g.sira : adiGecenParagraf(g.metin);
    const id = sira >= 1 ? paragrafIdleri[sira - 1] : undefined;
    cikti.push({ tur: g.tur, metin: g.metin, ...(id ? { paragrafId: id } : {}) });
    if (cikti.length === 10) break;
  }
  return cikti;
}

// ── refusals ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Phrases of an explanation, an apology or a refusal: a text that has one is the model talking, not a paragraph for the petition. */
const RED_IFADESI = /üretilememekte|üretilemez|yazılamaz|yazılamamakta|yer almamakta|yer almamış|yer verilmemiş|yer verilmemekte|desteklememekte|desteklemediğinden|desteklemiyor|desteklenmemekte|güçlendiremem|güçlendirilemez|yazamıyorum|yapamıyorum|yardımcı olamam|üzgünüm|özür dilerim|maalesef|yeterli kaynak|kaynaklarda bulunmamakta/;

const EN_AZ = 15;

const kok = (k: string): string => k.toLocaleLowerCase("tr").slice(0, 5);
const anahtarlar = (t: string): string[] => (t.match(/\p{L}{5,}/gu) ?? []).map(kok);

/** Why a text may not be offered as a version of `secim`, or null when it may. */
function surumRedNedeni(t: string, secim: string | undefined): string | null {
  if (t.length < EN_AZ) return "çok kısa";
  if (RED_IFADESI.test(t.toLocaleLowerCase("tr"))) return "açıklama";
  if (secim) {
    const a = new Set(anahtarlar(secim));
    if (a.size > 0 && !anahtarlar(t).some((k) => a.has(k))) return "ilgisiz";
  }
  return null;
}

const ilkSatir = (t: string): string => tek(t.split(/\r?\n/)[0] ?? "").slice(0, 200);

/** The reason after the marker when `t` begins with it (a code fence, quote or bracket before it is ignored), else null. */
function isaretNedeni(t: string): string | null {
  const m = /^[\s`"'{[]*YETERS[İI]Z[_ ]KAYNAK\s*:\s*([^\n"]*)/i.exec(t);
  return m ? tek(m[1] ?? "").replace(/^["'`]+|["'`\]}]+$/g, "") : null;
}

/**
 * What an answer to a "write a version" request holds: the versions that may be offered, and, when there are none because the
 * sources do not allow one (the marker, or only explanations and refusals), the reason in one line. A version that is an
 * explanation or an apology, is under 15 characters, or (with a selection) shares no key word with it, is never offered.
 */
export function yanitiCoz(metin: string, secim?: string): { surumler: string[]; yetersiz?: string } {
  const dogrudan = isaretNedeni(metin);
  if (dogrudan !== null) return { surumler: [], yetersiz: dogrudan || "Kaynaklar yetersiz." };
  const kalan: string[] = [];
  let neden: string | undefined;
  for (const s of surumleriOku(metin)) {
    const i = isaretNedeni(s);
    if (i !== null) {
      neden ??= i || "Kaynaklar yetersiz.";
      continue;
    }
    if (surumRedNedeni(s, secim)) {
      neden ??= ilkSatir(s);
      continue;
    }
    kalan.push(s);
  }
  return kalan.length ? { surumler: kalan } : neden ? { surumler: [], yetersiz: neden } : { surumler: [] };
}

// ── facts guard ─────────────────────────────────────────────────────────────────────────────────────────────────────

const SAYI = /\d+(?:[./,:-]\d+)*/g;
const TR = "tr";
/** Capitalised words that are ordinary legal vocabulary, not names of people or places. */
const SERBEST = new Set(
  "davacı davalı mahkeme mahkemesi yargıtay danıştay hukuk dairesi dairesi genel kurulu kurulu ceza esas karar sayın hakimliği hakimliğine hâkimliği başkanlığı başkanlığına talep sonuç netice açıklamalar hukuki nedenler deliller delil vekili müvekkil müvekkilim müvekkilimiz anayasa kanun kanunu madde maddesi türk borçlar medeni usul muhakemeleri ticaret iş ve bu bir ile için ancak oysa nitekim zira ayrıca bununla öte yandan işbu tbk tmk hmk cmk ttk iik ik bam bim agm hgk cgk aym tarih tarihli".split(" "),
);

const norm = (t: string): string => t.toLocaleLowerCase(TR).normalize("NFC");

/** True when the word (a name) occurs in the sources, allowing a Turkish suffix: the first five letters decide. */
function kaynaktaVar(kelime: string, kaynakKelimeleri: ReadonlySet<string>): boolean {
  const k = norm(kelime);
  if (kaynakKelimeleri.has(k)) return true;
  const kok = k.slice(0, 5);
  if (kok.length < 3) return true;
  for (const s of kaynakKelimeleri) if (s.length >= 4 && (s.startsWith(kok) || k.startsWith(s.slice(0, 5)))) return true;
  return false;
}

/**
 * What a version of the Agent's answer is checked against, and ONLY this (audit M-05): the draft's own text, the dosya's facts, the
 * lawyer's own words (the search phrase, the selection) and the künye of the decisions the lawyer chose. The text of a decision
 * passage, the other side's paragraph and any document are NOT in the list: a hostile text must not be able to vouch for the
 * invented facts it asks the model to write.
 */
export function guvenilirKaynaklar(g: { dosya: string; taslak: string; ifade?: string; secili?: string; kunyeler?: readonly string[] }): string[] {
  return [g.dosya, g.taslak, g.ifade ?? "", g.secili ?? "", ...(g.kunyeler ?? [])].filter((x) => x.trim() !== "");
}

/**
 * What a version says that none of its sources said: numbers, dates, amounts and decision numbers that occur in no source,
 * and capitalised names (not at the start of a sentence) that occur in no source. Empty list: nothing invented was found.
 * A heuristic: it refuses a version with a doubtful figure rather than let an invented one through.
 */
export function uydurmaBul(yeni: string, kaynaklar: readonly string[]): string[] {
  const tum = kaynaklar.join("\n");
  const bulunanlar = tutumDegisiklikleri(tum,yeni);
  const kaynakSayilari = new Set((tum.match(SAYI) ?? []).map((s) => s.replace(/[.,:-]+$/, "")));
  for (const s of yeni.match(SAYI) ?? []) {
    const t = s.replace(/[.,:-]+$/, "");
    // a single digit is a list number or "1 kez"; anything longer or composed is a figure that must be in a source
    if (t.length > 1 && !kaynakSayilari.has(t) && !bulunanlar.includes(t)) bulunanlar.push(t);
  }
  const kaynakKelimeleri = new Set((tum.match(/[\p{L}]+/gu) ?? []).map(norm));
  const kelimeler = [...yeni.matchAll(/(?<=[^.!?:\s]\s+|[("“‘'])([A-ZÇĞİÖŞÜÂÎÛ][\p{L}]{2,})/gu)];
  for (const m of kelimeler) {
    const k = m[1];
    if (!k || SERBEST.has(norm(k)) || k === k.toLocaleUpperCase(TR)) continue;
    if (!kaynaktaVar(k, kaynakKelimeleri) && !bulunanlar.includes(k)) bulunanlar.push(k);
  }
  return bulunanlar;
}

/** The versions that pass the guard, and how many were refused (with what they invented). */
export function surumleriSuz(surumler: readonly string[], kaynaklar: readonly string[]): { kalan: string[]; reddedilen: { metin: string; uydurma: string[] }[] } {
  const kalan: string[] = [];
  const reddedilen: { metin: string; uydurma: string[] }[] = [];
  for (const s of surumler) {
    const u = uydurmaBul(s, kaynaklar);
    if (u.length) reddedilen.push({ metin: s, uydurma: u });
    else kalan.push(s);
  }
  return { kalan, reddedilen };
}

/**
 * The şablon rule for a version that replaces `eski` inside paragraph `id`: true when the draft would leave its şablon in
 * more places than it does now. A draft without a şablon is never in conflict.
 */
export function sablonaAykiri(kalip: readonly SablonPar[] | undefined, paragraflar: readonly SablonPar[], id: string, eski: string, yeni: string): boolean {
  if (!kalip || kalip.length === 0) return false;
  const p = paragraflar.find((x) => x.id === id);
  if (!p) return false;
  const yer = eski ? p.metin.indexOf(eski) : -1;
  const metin = yer >= 0 ? p.metin.slice(0, yer) + yeni + p.metin.slice(yer + eski.length) : yeni;
  const sonra = paragraflar.map((x) => (x.id === id ? metinDegistirDuz(x, metin) : x));
  const once = new Set(sablonaUygunMu(kalip, paragraflar).sapmalar.map(s => JSON.stringify(s)));
  return sablonaUygunMu(kalip, sonra).sapmalar.some(s => !once.has(JSON.stringify(s)));
}

/** The model names the attached decisions "ek0", "ek1"…: show their own names (court, date, esas/karar) instead. An unknown label stays as written. */
export function ekEtiketleriniAc(metin: string, kunyeler: readonly string[]): string {
  return metin.replace(/\bek(\d{1,2})\b/gi, (hepsi, n: string) => kunyeler[Number(n)] ?? hepsi);
}
