/** Only a checked single-paragraph value may be applied to a native template slot. */
export function alanOnerisiOku(yanit: string): { metin: string; gerekce: string } {
  let veri: unknown;
  try {
    veri = JSON.parse(yanit.trim());
  } catch {
    throw new Error("Alan önerisi okunamadı. Yeni bir öneri isteyin.");
  }
  if (
    !veri ||
    typeof veri !== "object" ||
    !("gerekce" in veri) ||
    typeof veri.gerekce !== "string" ||
    !veri.gerekce.trim() ||
    !("durum" in veri)
  )
    throw new Error("Öneri gerekçesi eksik.");
  if (veri.durum === "eksik") throw new Error(veri.gerekce.trim());
  if (
    veri.durum !== "oner" ||
    !("metin" in veri) ||
    typeof veri.metin !== "string" ||
    !veri.metin.trim() ||
    /[\r\n\x00-\x1f]|\{\{|\}\}|\[DOLDURULACAK/i.test(veri.metin)
  )
    throw new Error("Şablon alanı için geçerli bir paragraf önerilemedi.");
  return { metin: veri.metin.trim(), gerekce: veri.gerekce.trim() };
}
