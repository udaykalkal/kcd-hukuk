/** Lines a lawyer can read. Empty parts are omitted. Nothing is written. */
export function durusmaGorunen(satir: { dosya?: string; lehe?: string; onceki?: string }): string {
  return [satir.dosya, satir.lehe, satir.onceki].map((p) => p?.trim() ?? "").filter(Boolean).join(" · ");
}

export function gorevGorunen(satir: { atayan?: string; olusturma?: string; tamamlanma?: string }): string {
  return [satir.atayan, satir.olusturma, satir.tamamlanma].map((p) => p?.trim() ?? "").filter(Boolean).join(" · ");
}

export function sureGorunen(satir: { baslangic?: string; kaynak?: string; kim?: string; neZaman?: string }): string {
  const elle = satir.kaynak === "elle" ? ["Elle belirlendi", satir.kim, satir.neZaman].filter(Boolean).join(" · ") : "";
  return [satir.baslangic, elle].map((p) => p?.trim() ?? "").filter(Boolean).join(" · ");
}

export function tebligGorunen(evrak: string): string {
  return evrak.trim() ? "Evraktan kontrol edildi" : "";
}

export function digerAdlar(metin: string): string {
  return metin.trim();
}
