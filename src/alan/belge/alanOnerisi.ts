import { katla } from "../../cekirdek/katla";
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
function denetle(veri: Record<string, unknown>): { metin: string; gerekce: string } {
  const gerekce = typeof veri.gerekce === "string" ? veri.gerekce.trim() : "";
  if (!gerekce || !("durum" in veri)) throw new Error("Öneri gerekçesi eksik.");
  if (veri.durum === "eksik") throw new Error(gerekce);
  if (veri.durum !== "oner" || typeof veri.metin !== "string" || !veri.metin.trim() || /[\r\n\x00-\x1f]|\{\{|\}\}|\[DOLDURULACAK/i.test(veri.metin)) throw new Error("Şablon alanı için geçerli bir paragraf önerilemedi.");
  return { metin: veri.metin.trim(), gerekce };
}

export function alanOnerisiOku(yanit: string): { metin: string; gerekce: string } {
  const veri = alanlar(yanit);
  if (!veri) throw new Error("Alan önerisi okunamadı. Yeni bir öneri isteyin.");
  return denetle(veri);
}

/** The same, asked for every blank slot at once (2.24): one record a slot. */
export const ALANLAR_ONERISI_CIKTI = "Yanıtı yalnız şu biçimde ver; istenen her alan için bir kayıt:\n@@KAYIT\n@@ALAN: <alanın adı, aynen>\n@@DURUM: oner\n@@METIN: <tek paragraf, satır sonu yok>\n@@GEREKCE: <bir cümle: kaynakta nereden>\nKaynakta karşılığı olmayan alan için @@DURUM: eksik yaz ve @@GEREKCE satırında neyin eksik olduğunu söyle; metin uydurma."; // katman: baslik-degil

/** What came back for each of the asked slots: a checked value, or why there is none. A slot nobody asked for is ignored. */
export function alanOnerileriOku(yanit: string, adlar: readonly string[]): { oneriler: { ad: string; metin: string; gerekce: string }[]; eksikler: { ad: string; gerekce: string }[] } {
  const ayni = (a: string) => katla(a.replace(/[{}]/g, "").trim());
  const kayitlar: Record<string, unknown>[] = etiketliKayitlariOku(yanit, ["kayit"]);
  if (!kayitlar.some((k) => typeof k.alan === "string" && adlar.some((a) => ayni(a) === ayni(k.alan as string)))) throw new Error("Alan önerileri okunamadı. Yeniden isteyin.");
  const oneriler: { ad: string; metin: string; gerekce: string }[] = [];
  const eksikler: { ad: string; gerekce: string }[] = [];
  for (const ad of adlar) {
    const k = kayitlar.find((x) => typeof x.alan === "string" && ayni(x.alan) === ayni(ad));
    if (!k) { eksikler.push({ ad, gerekce: "Yanıtta bu alan yok." }); continue; }
    try {
      oneriler.push({ ad, ...denetle(k) });
    } catch (e) {
      eksikler.push({ ad, gerekce: e instanceof Error ? e.message : "Öneri okunamadı." });
    }
  }
  return { oneriler, eksikler };
}
