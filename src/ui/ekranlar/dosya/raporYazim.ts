import type { RaporBolumu } from "./raporTaslagi";

const ETIKET: Record<string, RaporBolumu["id"]> = { DURUM: "durum", YAPILAN: "yapilan", SIRADAKI: "siradaki", DEGERLENDIRME: "degerlendirme" };

/** The question: only the report's own open parts go as facts. The money part is never sent or rewritten. */
export function raporSorusu(bolumler: readonly RaporBolumu[], konu: readonly (readonly [string, string])[] = []): string {
  const bilgiler = bolumler.filter((b) => b.acik && b.id !== "para" && b.metin.trim() !== "").map((b) => `${b.baslik}:\n${b.metin.trim()}`).join("\n\n");
  const kunye = konu.map(([ad, d]) => `${ad}: ${d}`).join("\n");
  return [
    "Müvekkile gönderilecek dosya durum raporunun metnini yaz. Sade, saygılı ve anlaşılır Türkçe kullan; hukuki terimi kısaca açıkla.",
    "Yalnız verilen bilgileri kullan; olay, tarih ya da tutar uydurma. Kazanma ihtimali yazma, sonuç taahhüdü verme, büro içi değerlendirme ekleme.",
    "Yanıtı tam olarak şu dört başlıkla ver, her başlığı tek başına yazarak: [DURUM] [YAPILAN] [SIRADAKI] [DEGERLENDIRME]. Bilgi olmayan başlığın altını boş bırak.",
    kunye ? `Dosya:\n${kunye}` : "",
    bilgiler ? `Bilgiler:\n\n${bilgiler}` : "",
  ].filter(Boolean).join("\n\n");
}

/** The answer cut at its headings; a part with no text is left as the person had it. */
export function raporYanitiCoz(metin: string): Partial<Record<RaporBolumu["id"], string>> {
  const parcalar = metin.split(/^[ \t#*]*\[(DURUM|YAPILAN|SIRADAKI|DEGERLENDIRME)\][ \t*:]*$/m);
  const cikti: Partial<Record<RaporBolumu["id"], string>> = {};
  for (let i = 1; i + 1 < parcalar.length; i += 2) {
    const id = ETIKET[parcalar[i] ?? ""];
    const yazi = (parcalar[i + 1] ?? "").replace(/\*\*/g, "").trim();
    if (id && yazi) cikti[id] = yazi;
  }
  return cikti;
}
