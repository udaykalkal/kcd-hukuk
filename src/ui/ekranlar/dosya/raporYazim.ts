import { etiketliKayitlariOku } from "../../../cekirdek/yapiliYanit";
import type { RaporBolumu } from "./raporTaslagi";

const ETIKET: Record<string, RaporBolumu["id"]> = { DURUM: "durum", YAPILAN: "yapilan", SIRADAKI: "siradaki", DEGERLENDIRME: "degerlendirme" };

/** The question: only the report's own open parts go as facts. The money part is never sent or rewritten. */
export function raporSorusu(bolumler: readonly RaporBolumu[], konu: readonly (readonly [string, string])[] = []): string {
  const bilgiler = bolumler.filter((b) => b.acik && b.id !== "para" && b.metin.trim() !== "").map((b) => `${b.baslik}:\n${b.metin.trim()}`).join("\n\n");
  const kunye = konu.map(([ad, d]) => `${ad}: ${d}`).join("\n");
  return [
    "Müvekkile gönderilecek dosya durum raporunun metnini yaz. Sade, saygılı ve anlaşılır Türkçe kullan; hukuki terimi kısaca açıkla.",
    "Yalnız verilen bilgileri kullan; olay, tarih ya da tutar uydurma. Kazanma ihtimali yazma, sonuç taahhüdü verme, büro içi değerlendirme ekleme.",
    "Yanıtı yalnız şu dört bölümle ver, her başlığı kendi bölümünün başına koy: @@DURUM: … @@YAPILAN: … @@SIRADAKI: … @@DEGERLENDIRME: … Metin başlıkla aynı yerde başlayabilir ve aşağıda sürebilir. Bilgi olmayan başlığın metnini boş bırak.",
    kunye ? `Dosya:\n${kunye}` : "",
    bilgiler ? `Bilgiler:\n\n${bilgiler}` : "",
  ].filter(Boolean).join("\n\n");
}

const ANAHTAR: Record<string, RaporBolumu["id"]> = { durum: "durum", yapilan: "yapilan", siradaki: "siradaki", degerlendirme: "degerlendirme" };

/**
 * The answer cut at its headings; a part with no text is left as the person had it. The `@@DURUM: …` lines of the one structured
 * form are read first; the older `[DURUM]` headings (and a heading alone on its line) still work.
 */
export function raporYanitiCoz(metin: string): Partial<Record<RaporBolumu["id"], string>> {
  const yapili: Partial<Record<RaporBolumu["id"], string>> = {};
  for (const [k, v] of Object.entries(etiketliKayitlariOku(metin, ["durum"])[0] ?? {})) {
    const id = ANAHTAR[k];
    const yazi = v.replace(/\*\*/g, "").trim();
    if (id && yazi) yapili[id] = yazi;
  }
  if (Object.keys(yapili).length > 0) return yapili;
  const parcalar = metin.split(/^[ \t#*]*(?:\[|@@\s*)(DURUM|YAPILAN|SIRADAKI|DEGERLENDIRME)\]?[ \t*:]*$/m);
  const cikti: Partial<Record<RaporBolumu["id"], string>> = {};
  for (let i = 1; i + 1 < parcalar.length; i += 2) {
    const id = ETIKET[parcalar[i] ?? ""];
    const yazi = (parcalar[i + 1] ?? "").replace(/\*\*/g, "").trim();
    if (id && yazi) cikti[id] = yazi;
  }
  return cikti;
}
