import { htmlOlustur, type Taslak } from "../../../alan/belge/sorgular";
import type { Bicim } from "../../../servis/disaAktar";

export const BICIMLER: readonly (readonly [Bicim, string])[] = [
  ["docx", "Word (.docx)"],
  ["udf", "UYAP (.udf)"],
  ["pdf", "PDF"],
];
export const MIME: Record<Bicim, string> = { docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", udf: "application/octet-stream", pdf: "application/pdf" };

export function tr(iso: string): string {
  const [y, a, g] = iso.split("-");
  return y && a && g ? `${g}.${a}.${y}` : iso;
}

export function saat(): string {
  return new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

/**
 * The paper alone, put in the page for the moment of printing; the style sheet hides everything else then. It is drawn from the
 * same paragraphs and by the same function as the editor's page, so marks, alignment, indent and lists print as they show.
 */
export function yazdir(t: Taslak) {
  const kok = document.createElement("div");
  kok.className = "bw-yazdir-kok";
  const kagit = document.createElement("article");
  kagit.className = "paper serif bw-yazdir bw-kagit";
  kagit.innerHTML = htmlOlustur(t.paragraflar, { kimlik: false, varsayilanHiza: true });
  if (t.antet?.tamAd) { const antet=document.createElement("header"); antet.textContent=t.antet.tamAd; kagit.prepend(antet); }
  kok.append(kagit);
  document.body.append(kok);
  try {
    window.print();
  } finally {
    kok.remove();
  }
}
