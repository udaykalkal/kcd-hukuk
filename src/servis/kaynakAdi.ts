/** Where a decision comes from: the one place that turns a source id into the name a lawyer reads. */
export const KAYNAK_ADLARI: Readonly<Record<string, string>> = {
  yargitay: "Yargıtay",
  danistay: "Danıştay",
  emsal: "UYAP Emsal",
  aym_norm: "Anayasa Mahkemesi · norm denetimi",
  aym_bb: "Anayasa Mahkemesi · bireysel başvuru",
  ofis: "Ofis kararı",
};

/** The source's display name; an unknown id is shown capitalised, never empty. */
export function kaynakAdi(id: string | undefined | null): string {
  const k = (id ?? "").trim();
  if (!k) return "";
  const ad = KAYNAK_ADLARI[k];
  if (ad) return ad;
  const s = k.replace(/[_-]+/g, " ");
  return s.charAt(0).toLocaleUpperCase("tr") + s.slice(1);
}
