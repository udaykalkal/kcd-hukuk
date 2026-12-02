/**
 * The shared tint families (release 2.21). A tinted tile, an initials mark, a pill and an avatar take their colours from the
 * same eight families (`--t-<family>-bg|ink|dot` in tokens.css). Orange and red are reserved for states (a result waiting, an
 * overdue date, a refusal); a person or a client is only ever given one of the five calm families, and grey is the quiet one.
 */
export const TINT_AILELERI = ["blue", "green", "orange", "purple", "teal", "pink", "red", "grey"] as const;
export type TintAilesi = (typeof TINT_AILELERI)[number];

/** The families a person or a client can be given: never orange or red (states) and never grey (nothing). */
export const KISI_TINTLERI = ["blue", "green", "purple", "teal", "pink"] as const satisfies readonly TintAilesi[];
export type KisiTinti = (typeof KISI_TINTLERI)[number];

/**
 * One tint for one person or client, from their id: the same id always gets the same family, on every screen and in every
 * session (a plain hash of the id, nothing random, nothing stored). Give the stable id (a record id, an e-mail), not a name that
 * can be spelled two ways.
 */
export function tintOf(kimlik: string): KisiTinti {
  let h = 2166136261;
  for (const c of kimlik.normalize("NFC")) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0;
  return KISI_TINTLERI[h % KISI_TINTLERI.length] as KisiTinti;
}

/** The class that gives an element the three custom properties `--tn-bg`, `--tn-ink` and `--tn-dot` of a family (ds.css). */
export const tintSinifi = (aile: TintAilesi): string => `tn tn-${aile}`;
