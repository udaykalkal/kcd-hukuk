import type { Magaza } from "./baglan";

/** The AYARLAR key where the office names the two models a lawyer chooses between: `{ hizli: {anahtar, model}, ayrintili: {anahtar, model} }`. */
export const ASISTAN_MODELLERI_AYARI = "asistanModelleri";

export type AsistanModelKimligi = "hizli" | "ayrintili";
export interface AsistanSecenegi {
  id: AsistanModelKimligi;
  ad: string;
  /** The key reference of the office key the model is read from. */
  anahtar: string;
  model: string;
}

const AD: Record<AsistanModelKimligi, string> = { hizli: "Hızlı", ayrintili: "Ayrıntılı" };

const dolu = (x: unknown): x is { anahtar: string; model: string } => typeof x === "object" && x !== null && typeof (x as { anahtar?: unknown }).anahtar === "string" && (x as { anahtar: string }).anahtar !== "" && typeof (x as { model?: unknown }).model === "string" && (x as { model: string }).model !== "";

/** What a lawyer may choose on the Asistan page: the office's "Hızlı" and "Ayrıntılı", whichever it set. Empty when it set none (then the full picker stays). */
export function asistanSecenekleri(m: Magaza | null): AsistanSecenegi[] {
  const d = m?.baglanti?.ayarlar[ASISTAN_MODELLERI_AYARI];
  if (typeof d !== "object" || d === null) return [];
  const g = d as Record<string, unknown>;
  return (["hizli", "ayrintili"] as const).flatMap((id) => {
    const x = g[id];
    return dolu(x) ? [{ id, ad: AD[id], anahtar: x.anahtar, model: x.model }] : [];
  });
}

/** The office's word for a model when it is one of the two ("Ayrıntılı"), so a raw model id is never shown to a lawyer. */
export const asistanModelAdi = (m: Magaza | null, model: string): string | null => asistanSecenekleri(m).find((x) => x.model === model)?.ad ?? null;
