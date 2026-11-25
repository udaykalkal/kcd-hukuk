/**
 * A person's favourite models: the ones their keys offer that they starred, each with an optional short name ("Hızlı",
 * "Dilekçe için"). Kept per person on this device (the key carries the person), like the model choice itself; a choice
 * is never sent anywhere. Pure functions over a list, plus a small store over any Storage.
 */
export interface ModelFavorisi {
  /** The key the model belongs to: "kendi:<id>" or "ofis:<id>"; "" for an old relay's one list. */
  anahtar: string;
  model: string;
  /** The short name the person gave; empty = the readable label. */
  ad?: string;
}

const ayni = (f: ModelFavorisi, anahtar: string, model: string) => f.anahtar === anahtar && f.model === model;

export const favoriMi = (liste: readonly ModelFavorisi[], anahtar: string, model: string): boolean => liste.some((f) => ayni(f, anahtar, model));

/** Stars the model when it is not a favourite, unstars it when it is. */
export function favoriDegistir(liste: readonly ModelFavorisi[], anahtar: string, model: string): ModelFavorisi[] {
  return favoriMi(liste, anahtar, model) ? liste.filter((f) => !ayni(f, anahtar, model)) : [...liste, { anahtar, model }];
}

/** Gives a favourite its short name (trimmed, at most 24 characters); an empty name takes it back. A model that is no favourite is left alone. */
export function favoriAdlandir(liste: readonly ModelFavorisi[], anahtar: string, model: string, ad: string): ModelFavorisi[] {
  const temiz = ad.trim().slice(0, 24);
  return liste.map((f) => {
    if (!ayni(f, anahtar, model)) return f;
    const { ad: _eski, ...gerisi } = f;
    return temiz ? { ...gerisi, ad: temiz } : gerisi;
  });
}

/** Only the favourites whose key is still among the person's keys, in the order they were starred. */
export function favoriGecerli(liste: readonly ModelFavorisi[], anahtarlar: readonly string[]): ModelFavorisi[] {
  return liste.filter((f) => anahtarlar.includes(f.anahtar));
}

function oku(ham: unknown): ModelFavorisi[] {
  if (!Array.isArray(ham)) return [];
  return ham.flatMap((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    if (typeof o.anahtar !== "string" || typeof o.model !== "string" || !o.model) return [];
    return [{ anahtar: o.anahtar, model: o.model, ...(typeof o.ad === "string" && o.ad ? { ad: o.ad } : {}) }];
  });
}

const yol = (kisi: string) => `kcd2:modelFavori:${kisi.trim().toLowerCase()}`;

export function favorileriOku(depo: Pick<Storage, "getItem">, kisi: string): ModelFavorisi[] {
  try {
    return oku(JSON.parse(depo.getItem(yol(kisi)) ?? "null"));
  } catch {
    return [];
  }
}

/** False when the device refused to keep it (private window, full): the screen then says so. */
export function favorileriYaz(depo: Pick<Storage, "setItem">, kisi: string, liste: readonly ModelFavorisi[]): boolean {
  try {
    depo.setItem(yol(kisi), JSON.stringify(liste));
    return true;
  } catch {
    return false;
  }
}
