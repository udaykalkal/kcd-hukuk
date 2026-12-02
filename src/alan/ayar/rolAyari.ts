// Pure reading and checking of the office's assistant roles (contract C-rol). Lives in alan so the setting's write door can check a value.
export type RolEfor = "low" | "medium" | "high" | "ise_gore";
export const ROL_EFORLARI: readonly RolEfor[] = ["low", "medium", "high", "ise_gore"];
export const ROL_SAGLAYICILARI = ["anthropic", "openai", "nvidia", "google", "openrouter", "groq", "mistral", "deepseek", "zai", "diger"] as const;
export type RolSaglayici = (typeof ROL_SAGLAYICILARI)[number];
export const ROL_EN_COK = 12;
export const ROL_ADAY_EN_COK = 8;

export interface RolAdayi {
  saglayici: RolSaglayici;
  model: string;
  /** "Ücretli" until the administrator marks the entry free. */
  ucretli: boolean;
  /** On a candidate of "another address" (`diger`): the office key it names ("ofis:<id>"), so two such keys are told apart. On a role converted from the old setting: the old key reference (the relay ignores it for a known provider). */
  anahtar?: string;
}
export interface Rol {
  id: string;
  ad: string;
  varsayilanEfor: RolEfor;
  adaylar: RolAdayi[];
}
export const KIMLIK = /^[A-Za-z0-9_-]{1,40}$/;
export const nesne = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

export function adayOku(x: unknown): RolAdayi | null {
  if (!nesne(x) || typeof x.model !== "string" || x.model === "") return null;
  if (!(ROL_SAGLAYICILARI as readonly unknown[]).includes(x.saglayici)) return null;
  const anahtar = x.saglayici === "diger" && typeof x.anahtar === "string" && /^ofis:[A-Za-z0-9]{1,16}$/.test(x.anahtar) ? x.anahtar : undefined;
  return { saglayici: x.saglayici as RolSaglayici, model: x.model, ucretli: x.ucretli !== false, ...(anahtar ? { anahtar } : {}) };
}
export function rolOku(x: unknown): Rol | null {
  if (!nesne(x) || typeof x.id !== "string" || !KIMLIK.test(x.id) || typeof x.ad !== "string" || x.ad.trim() === "") return null;
  if (!(ROL_EFORLARI as readonly unknown[]).includes(x.varsayilanEfor) || !Array.isArray(x.adaylar)) return null;
  const adaylar = x.adaylar.slice(0, ROL_ADAY_EN_COK).map(adayOku).filter((a): a is RolAdayi => a !== null);
  return adaylar.length ? { id: x.id, ad: x.ad.trim(), varsayilanEfor: x.varsayilanEfor as RolEfor, adaylar } : null;
}


/** True when a value written to the setting is the new form or the old form (the write door uses this). */
export function rolleriDogrula(d: unknown): boolean {
  if (!nesne(d)) return false;
  if ("roller" in d) {
    if (!Array.isArray(d.roller) || d.roller.length > ROL_EN_COK) return false;
    return d.roller.every((x) => {
      const r = rolOku(x);
      return r !== null && nesne(x) && Array.isArray(x.adaylar) && x.adaylar.length <= ROL_ADAY_EN_COK && x.adaylar.every((a) => adayOku(a) !== null);
    });
  }
  return Object.entries(d).every(([k, v]) => (k === "hizli" || k === "ayrintili") && eskiDolu(v));
}

const eskiDolu = (x: unknown): boolean => nesne(x) && typeof x.anahtar === "string" && x.anahtar !== "" && typeof x.model === "string" && x.model !== "";
