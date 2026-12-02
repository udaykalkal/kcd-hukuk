import type { Magaza } from "./baglan";
import { KIMLIK, ROL_EN_COK, nesne, rolOku, type Rol, type RolEfor } from "../alan/ayar/rolAyari";
export { ROL_ADAY_EN_COK, ROL_EFORLARI, ROL_EN_COK, ROL_SAGLAYICILARI, rolleriDogrula } from "../alan/ayar/rolAyari";
export type { Rol, RolAdayi, RolEfor, RolSaglayici } from "../alan/ayar/rolAyari";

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

/** The model a request uses: the person's own choice, else the office's "Hızlı" (then "Ayrıntılı"), so a lawyer who never opened the picker still gets the Agent. */
export function varsayilanModel(secim: { model: string; anahtar?: string | undefined }, m: Magaza | null): { model: string; anahtar: string } {
  if (secim.model) return { model: secim.model, anahtar: secim.anahtar ?? "" };
  const ilk = asistanSecenekleri(m)[0];
  return ilk ? { model: ilk.model, anahtar: ilk.anahtar } : { model: "", anahtar: "" };
}

// ---- Roles (release 2.19, contract C-rol) ----
// The page sends `rol: "<id>"` and never a key or a model; the relay finds the key and tries the next candidate itself.

/** One entry of the picker: roles that share a model but differ in effort are different entries. */
export interface RolSecenegi {
  /** `rol:<id>`: the option value. */
  deger: string;
  id: string;
  ad: string;
  efor: RolEfor;
  ucretli: boolean;
}

/** The office's roles in order. Reads the new form `{ roller }` and, without writing anything back, the old `{ hizli, ayrintili }` form (converted to two roles, each candidate paid). */
export function roller(m: Magaza | null): Rol[] {
  const d = m?.baglanti?.ayarlar[ASISTAN_MODELLERI_AYARI];
  if (!nesne(d)) return [];
  if (Array.isArray(d.roller)) return d.roller.slice(0, ROL_EN_COK).map(rolOku).filter((r): r is Rol => r !== null);
  return asistanSecenekleri(m).map((s) => ({ id: s.id, ad: s.ad, varsayilanEfor: s.id === "hizli" ? "ise_gore" : "high", adaylar: [{ saglayici: "diger", model: s.model, ucretli: true, anahtar: s.anahtar }] }));
}

export const rolDegeri = (id: string): string => `rol:${id}`;
/** The role id of an option value, or null when the value is not a role. */
export const rolKimligi = (deger: string): string | null => (deger.startsWith("rol:") && KIMLIK.test(deger.slice(4)) ? deger.slice(4) : null);

/** The picker's entries, one per role. A role is "Ücretli" while any candidate is. */
export const rolSecenekleri = (m: Magaza | null): RolSecenegi[] => roller(m).map((r) => ({ deger: rolDegeri(r.id), id: r.id, ad: r.ad, efor: r.varsayilanEfor, ucretli: r.adaylar.some((a) => a.ucretli) }));

/** The office's word for a role value ("rol:hizli" → "Hızlı"), so a raw model id is never shown; null when unknown. */
export const rolModelAdi = (m: Magaza | null, deger: string): string | null => {
  const id = rolKimligi(deger);
  return id === null ? null : (roller(m).find((r) => r.id === id)?.ad ?? null);
};

/** What the model request carries for an option value: the role only. Null when the value is not a role. */
export const rolIstegi = (deger: string): { rol: string } | null => {
  const id = rolKimligi(deger);
  return id === null ? null : { rol: id };
};


/**
 * The role a model request names, or null when it names none (the person's own key, an old `key|model` setting, or no roles
 * at all: then the request is exactly the old one). A choice of `rol:<id>` the office no longer has is never sent: the
 * office's first role stands in. With nothing chosen and the new `{ roller }` setting in force, the first role answers.
 */
export function istekRolu(secim: { model: string; anahtar?: string | undefined }, m: Magaza | null): string | null {
  const d = m?.baglanti?.ayarlar[ASISTAN_MODELLERI_AYARI];
  const yeni = nesne(d) && Array.isArray(d.roller);
  const liste = yeni ? roller(m) : [];
  const id = rolKimligi(secim.model);
  if (id !== null) return liste.some((r) => r.id === id) ? id : (liste[0]?.id ?? null);
  if (secim.model === "" && !secim.anahtar && yeni) return liste[0]?.id ?? null;
  return null;
}
