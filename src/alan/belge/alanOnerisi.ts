import { esnekJsonNesnesi, etiketliKayitlariOku } from "../../cekirdek/yapiliYanit";

/** What a request for one open slot asks the model to answer: the `@@` lines every reader of the program understands. */
export const ALAN_ONERISI_CIKTI = "Yanıtı yalnız şu biçimde ver:\n@@DURUM: oner\n@@METIN: <tek paragraf, satır sonu yok>\n@@GEREKCE: <bir cümle: kaynakta nereden>\nKaynakta karşılığı yoksa @@DURUM: eksik yaz ve @@GEREKCE satırında neyin eksik olduğunu söyle; metin uydurma."; // katman: baslik-degil

/** The proposal of an answer as plain fields: `@@` lines first, then bare or fenced JSON (the form older answers have). */
function alanlar(yanit: string): Record<string, unknown> | null {
  const kayit = etiketliKayitlariOku(yanit, ["kayit", "alan"])[0];
  if (kayit && ("durum" in kayit || "metin" in kayit)) return kayit;
  return esnekJsonNesnesi(yanit);
}

/** Only a checked single-paragraph value may be applied to a native template slot. */
export function alanOnerisiOku(yanit: string): { metin: string; gerekce: string } {
  const veri = alanlar(yanit);
  if (!veri) throw new Error("Alan önerisi okunamadı. Yeni bir öneri isteyin.");
  const gerekce = typeof veri.gerekce === "string" ? veri.gerekce.trim() : "";
  if (!gerekce || !("durum" in veri)) throw new Error("Öneri gerekçesi eksik.");
  if (veri.durum === "eksik") throw new Error(gerekce);
  if (veri.durum !== "oner" || typeof veri.metin !== "string" || !veri.metin.trim() || /[\r\n\x00-\x1f]|\{\{|\}\}|\[DOLDURULACAK/i.test(veri.metin)) throw new Error("Şablon alanı için geçerli bir paragraf önerilemedi.");
  return { metin: veri.metin.trim(), gerekce };
}
