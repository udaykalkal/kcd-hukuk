import { esnekJsonNesnesi, etiketliKayitlariOku } from "../../cekirdek/yapiliYanit";
import type { KagitDosya, Paragraf } from "./kagit";
import type { EkSablonBaglami } from "./bilinenAlanlar";
import { sablondanTaslakIcerigi, type SablonIcerigi } from "./sablonBelge";

export { bilinenAlanlar, etiketKatla } from "./bilinenAlanlar";
export type { EkSablonBaglami } from "./bilinenAlanlar";

/** The plan of one marked template: what the program filled, which gaps are left for the model, and the model's question. */
export interface SablonSlotPlani {
  icerik: SablonIcerigi;
  /** One entry per gap left for the model; `bas` and `son` are offsets in `icerik.paragraflar[paragrafIndex].metin`. */
  acikSlotlar: { kod: string; paragrafIndex: number; bas: number; son: number; etiket: string }[];
  istemSorusu: string;
  /** The template text with every gap shown as `[ALAN_n: etiket]` (for the lawyer's preview, never for the model's question). */
  isaretliMetin: string;
}

/**
 * Prepares a marked template for locked gap filling: the record's facts are put in by the program (side-aware, no model),
 * every remaining gap gets a code, and the question asks the model for the gap values only.
 */
export function isaretliSablonHazirla(sablonMetni: string, dosya: KagitDosya, bugun: string, avukatIstegi: string, ek: EkSablonBaglami = {}): SablonSlotPlani {
  const icerik = sablondanTaslakIcerigi(sablonMetni, dosya, bugun, ek);
  const acikSlotlar: SablonSlotPlani["acikSlotlar"] = icerik.acikYerler.map((y, i) => ({ kod: `ALAN_${i + 1}`, paragrafIndex: y.paragrafIndex, bas: y.bas, son: y.son, etiket: y.etiket }));

  const isaretliMetin = icerik.paragraflar
    .map((par, pIdx) => {
      let m = par.metin;
      const buParagraf = acikSlotlar.filter((s) => s.paragrafIndex === pIdx).sort((a, b) => b.bas - a.bas);
      for (const s of buParagraf) m = `${m.slice(0, s.bas)}[${s.kod}: ${s.etiket}]${m.slice(s.son)}`;
      return m;
    })
    .join("\n\n");

  const liste = acikSlotlar.map((s) => `- ${s.kod}: ${s.etiket}`).join("\n");
  const istemSorusu = [
    "ŞABLON metninin sabit sözlerine hiç dokunmadan yalnız aşağıdaki işaretli alanlar için şablonun üslubuna, cümle yapısına ve tanımlı taraf adlarına birebir uyan değerler üret.",
    "Kaynaklarda karşılığı bulunmayan alan için DURUM satırına eksik yaz; uydurma.",
    `Avukatın notu: ${avukatIstegi}`,
    `Doldurulacak alanlar:\n${liste}`,
    "Yanıtı yalnız şu biçimde ver:\n@@KAYIT\n@@ALAN: ALAN_1\n@@DURUM: oner\n@@METIN: <yalnız bu boşluğa gelecek ifade>", // katman: baslik-degil
  ].join("\n\n");

  return { icerik, acikSlotlar, istemSorusu, isaretliMetin };
}

/** The gap records of a model's answer: `@@` records first, the JSON form when there is none. */
function kayitlar(modelYaniti: string): { kod: string; durum: string; metin: string }[] {
  const kod = (s: string) => s.trim().toLocaleUpperCase("en");
  const metin = (s: string) => s.replace(/[\r\n]+/g, " ").trim();
  const etiketli = etiketliKayitlariOku(modelYaniti, ["kayit", "alan"])
    .map((k) => ({ kod: kod(k.alan ?? ""), durum: (k.durum ?? "oner").trim().toLocaleLowerCase("tr"), metin: metin(k.metin ?? "") }))
    .filter((k) => k.kod !== "");
  if (etiketli.length > 0) return etiketli;
  const j = esnekJsonNesnesi(modelYaniti);
  return (Array.isArray(j?.alanlar) ? j.alanlar : []).flatMap((o) => {
    if (!o || typeof o !== "object") return [];
    const r = o as Record<string, unknown>;
    if (typeof r.alan !== "string") return [];
    return [{ kod: kod(r.alan), durum: r.durum === undefined ? "oner" : String(r.durum).trim().toLocaleLowerCase("tr"), metin: typeof r.metin === "string" ? metin(r.metin) : "" }];
  });
}

/** Whether the answer speaks of the plan's gaps at all: prose without records must never pass for a filled template. */
export function isaretliYanitOkunurMu(plan: SablonSlotPlani, modelYaniti: string): boolean {
  const kodlar = new Set(plan.acikSlotlar.map((s) => s.kod));
  return kayitlar(modelYaniti).some((k) => kodlar.has(k.kod));
}

/** The values the model returned, by gap code. Empty or "eksik" ones are left out. */
function degerleriOku(modelYaniti: string): Map<string, string> {
  return new Map(kayitlar(modelYaniti).filter((k) => k.durum === "oner" && k.metin !== "" && !k.metin.includes("[DOLDURULACAK")).map((k) => [k.kod, k.metin] as const));
}

/** Splices the model's gap values into the exact offsets; everything outside the gaps stays character for character the template's. */
export function isaretliSablonBirlestir(plan: SablonSlotPlani, modelYaniti: string): Paragraf[] {
  const degerler = degerleriOku(modelYaniti);
  return plan.icerik.paragraflar.map((par, pIdx) => {
    const slotlar = plan.acikSlotlar.filter((s) => s.paragrafIndex === pIdx).sort((a, b) => b.bas - a.bas);
    if (slotlar.length === 0) return par;
    let m = par.metin;
    for (const s of slotlar) {
      const yeni = degerler.get(s.kod);
      if (yeni) m = `${m.slice(0, s.bas)}${yeni}${m.slice(s.son)}`;
    }
    return { ...par, metin: m };
  });
}

/**
 * The style lock of a template: its vocabulary, the closing formula, the way articles are numbered, the defined party words and
 * the order of its capital headings, in one short sentence the request carries ("" when the text shows no habit). Made by the
 * caller and passed as `Istek.sablonKilidi`; nothing in the request builder reads a template.
 */
export function sablonUslubuCikar(metin: string): string {
  const parcalar: string[] = [];
  const kelime = (re: string) => new RegExp(`(?<![\\p{L}])(?:${re})(?![\\p{L}])`, "iu");
  if (kelime("işbu|mezk[ûu]r|bilvek[âa]le|istirham|ibraz").test(metin)) parcalar.push("klasik hukuk sözlüğü kullanılmış (işbu/mezkûr/bilvekâle dilini koru)");
  const kapanis = /arz\s+ve\s+(talep|rica|istirham)\s+eder(iz|im)/iu.exec(metin);
  if (kapanis) parcalar.push(`${kapanis[2] === "iz" ? "çoğul" : "tekil"} birinci kişi kapanışı (“arz ve ${kapanis[1]!.toLocaleLowerCase("tr")} eder${kapanis[2]}”)`);
  if (/^\s*MADDE\s+\d+/mu.test(metin)) parcalar.push("madde başlıkları “MADDE N” biçiminde"); // katman: baslik-degil
  else if (/^\s*\d+\.\d+\./mu.test(metin)) parcalar.push("alt numaralandırma “1.1., 1.2.” biçiminde");
  const tanimli = [...metin.matchAll(/[("“«]\s*([A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ ]{2,28})\s*[)"”»]/gu)].map((m) => m[1]!.trim());
  const tekilTanim = [...new Set(tanimli)].slice(0, 4);
  if (tekilTanim.length) parcalar.push(`tanımlı taraf sıfatları: ${tekilTanim.join(", ")}`);
  const basliklar = metin
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter((x) => x.length >= 3 && x.length <= 70 && /\p{Lu}/u.test(x) && x === x.toLocaleUpperCase("tr") && !/^MADDE\s+\d/u.test(x))
    .slice(0, 12);
  if (basliklar.length) parcalar.push(`korunacak başlık sırası: ${basliklar.join(" → ")}`);
  return parcalar.length ? `Şablon üslup kilidi: ${parcalar.join("; ")}.` : "";
}
