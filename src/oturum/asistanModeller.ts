import type { Magaza } from "./baglan";
import { KIMLIK, ROL_EN_COK, nesne, rolOku, type Rol } from "../alan/ayar/rolAyari";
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

/** The two models of the old setting, whichever the office set. Empty when it set none (then the full picker stays). */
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

/** The one office model of the old setting that answers: "Ayrıntılı" when set (owner, 05.12.2026: always the full one). */
export const buroModeli = (m: Magaza | null): AsistanSecenegi | undefined => asistanSecenekleri(m).at(-1);

/** The model a request uses: the person's own choice, else the office's. An old choice of "Hızlı" counts as none. */
export function varsayilanModel(secim: { model: string; anahtar?: string | undefined }, m: Magaza | null): { model: string; anahtar: string } {
  const buro = buroModeli(m);
  const kendi = { model: secim.model, anahtar: secim.anahtar ?? "" };
  if (secim.model && !asistanSecenekleri(m).some((x) => x.model === kendi.model && x.anahtar === kendi.anahtar)) return kendi;
  return buro ? { model: buro.model, anahtar: buro.anahtar } : kendi;
}

// ---- Roles (release 2.19, contract C-rol) ----
// The page sends `rol: "<id>"` and never a key or a model; the relay finds the key and tries the next candidate itself.

/** One entry of the picker. */
export interface RolSecenegi {
  /** `rol:<id>`: the option value. */
  deger: string;
  id: string;
  ad: string;
  ucretli: boolean;
}

/** The name a role is shown under: the stored names of the old pair read "Büro modeli" (owner, 05.12.2026: no Hızlı or Derin on screen). */
export const rolGorunenAdi = (ad: string): string => (ad === "Hızlı" || ad === "Ayrıntılı" ? "Büro modeli" : ad);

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

/**
 * The roles a question may go to, the office's own first: "Ayrıntılı", else the one once set to Derin, else the first of the
 * list. Beside "Ayrıntılı" the old "Hızlı" is no longer offered or sent (owner, 05.12.2026); the setting itself is not changed.
 */
export function sunulanRoller(m: Magaza | null): Rol[] {
  const hepsi = roller(m);
  const ilk = hepsi.find((r) => r.id === "ayrintili") ?? hepsi.find((r) => r.varsayilanEfor === "high") ?? hepsi[0];
  return ilk ? [ilk, ...hepsi.filter((r) => r !== ilk && !(ilk.id === "ayrintili" && r.id === "hizli"))] : [];
}

/** The picker's entries, one per offered role. A role is "Ücretli" while any candidate is. */
export const rolSecenekleri = (m: Magaza | null): RolSecenegi[] => sunulanRoller(m).map((r) => ({ deger: rolDegeri(r.id), id: r.id, ad: rolGorunenAdi(r.ad), ucretli: r.adaylar.some((a) => a.ucretli) }));

/** The office's word for a role value ("rol:hizli" → "Hızlı"), so a raw model id is never shown; null when unknown. */
export const rolModelAdi = (m: Magaza | null, deger: string): string | null => {
  const id = rolKimligi(deger);
  const ad = id === null ? undefined : roller(m).find((r) => r.id === id)?.ad;
  return ad === undefined ? null : rolGorunenAdi(ad);
};

/** What the model request carries for an option value: the role only. Null when the value is not a role. */
export const rolIstegi = (deger: string): { rol: string } | null => {
  const id = rolKimligi(deger);
  return id === null ? null : { rol: id };
};


/**
 * The role a model request names, or null when it names none (the person's own key, an old `key|model` setting, or no roles
 * at all: then the request is exactly the old one). A choice of `rol:<id>` that is no longer offered is never sent: the
 * office's own role stands in, as it does when nothing is chosen and the new `{ roller }` setting is in force.
 */
export function istekRolu(secim: { model: string; anahtar?: string | undefined }, m: Magaza | null): string | null {
  const d = m?.baglanti?.ayarlar[ASISTAN_MODELLERI_AYARI];
  const yeni = nesne(d) && Array.isArray(d.roller);
  const liste = yeni ? sunulanRoller(m) : [];
  const id = rolKimligi(secim.model);
  if (id !== null) return liste.some((r) => r.id === id) ? id : (liste[0]?.id ?? null);
  if (secim.model === "" && !secim.anahtar && yeni) return liste[0]?.id ?? null;
  return null;
}
