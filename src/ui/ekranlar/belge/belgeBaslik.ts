import { baslikNorm as katla } from "../../../cekirdek/metin";

/** "2026-11-25" to "25.11.2026"; the text unchanged when it is not an ISO day. */
const gunMetni = (iso: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
};

/**
 * The document's own title from its Drive file name ("2026-11-25 Deneme Müvekkil 2026-1 Biçim denemesi v2.docx" gives
 * "Biçim denemesi"): the leading date, the extension, the " vN" and the dosya part (the client's words, then the esas
 * number) go. When nothing is left, the name without the date and the extension stands.
 */
export function belgeBasligi(ad: string, muvekkil = ""): string {
  const temiz = ad.trim().replace(/^\d{4}-\d{2}-\d{2}\s+/, "").replace(/\.[A-Za-z0-9]{2,5}$/, "").replace(/\s+v\d+$/i, "").trim();
  const kelimeler = temiz.split(/\s+/).filter(Boolean);
  const muv = katla(muvekkil) ? muvekkil.split(/\s+/).filter(Boolean) : [];
  let i = 0;
  while (i < kelimeler.length && i < muv.length && katla(kelimeler[i] ?? "") === katla(muv[i] ?? "")) i++;
  // an esas number ("2026-1", written with a dash in a file name) follows the client's name
  if (i > 0 && /^\d{4}[-/]\d+$/.test(kelimeler[i] ?? "")) i++;
  const baslik = kelimeler.slice(i).join(" ");
  return baslik || temiz || ad.trim();
}

/** The day a row stands for: its record time's day ("24.11.2026 14:05" gives "24.11.2026"), else the date at the start of the file name. */
export function belgeGunu(ad: string, neZaman: string): string {
  const g = neZaman.trim().split(/\s+/)[0] ?? "";
  if (g) return g;
  const m = /^(\d{4}-\d{2}-\d{2})\s/.exec(ad.trim());
  return m ? gunMetni(m[1] ?? "") : "";
}

/** The muted line under a saved row's title: dosya · v2 · 25.11.2026 (a part the row does not have is left out). */
export function belgeMeta(s: { ad: string; dosyaEtiketi: string; surum: number | null; neZaman: string }): string[] {
  return [s.dosyaEtiketi, s.surum ? `v${s.surum}` : "", belgeGunu(s.ad, s.neZaman)].filter(Boolean);
}
