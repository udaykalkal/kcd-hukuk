import { TUR_SIRASI, type OgeTuru } from "../../../alan/takvim/sorgular";

/**
 * The state of the Takvim screen as it lives in the address (`#takvim?g=ay&t=2026-11-23&k=herkes&tur=durusma`): the view,
 * the day it is on, Benim or Herkes, the kinds shown and the filters. Back and a shared link return to the same place.
 */
export type TakvimGorunumu = "hafta" | "ay" | "liste";

export interface TakvimDurumu {
  g: TakvimGorunumu;
  /** The day the view is on (any day of the shown week or month). */
  t: string;
  k: "benim" | "herkes";
  turler: OgeTuru[];
  burolar: string[];
  sorumlular: string[];
}

const GORUNUMLER: readonly TakvimGorunumu[] = ["hafta", "ay", "liste"];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** A day that is a real date (2026-02-30 is not). */
const gecerliGun = (s: string): boolean => ISO.test(s) && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;

export const bosDurum = (bugun: string): TakvimDurumu => ({ g: "hafta", t: bugun, k: "benim", turler: [...TUR_SIRASI], burolar: [], sorumlular: [] });

export function adresOku(hash: string, bugun: string): TakvimDurumu {
  const p = new URLSearchParams(hash.split("?")[1] ?? "");
  const t = p.get("t") ?? "";
  const turler = TUR_SIRASI.filter((x) => p.getAll("tur").includes(x));
  return {
    g: GORUNUMLER.find((x) => x === p.get("g")) ?? "hafta",
    t: gecerliGun(t) ? t : bugun,
    k: p.get("k") === "herkes" ? "herkes" : "benim",
    turler: p.has("tur") && turler.length > 0 ? turler : [...TUR_SIRASI],
    burolar: p.getAll("buro"),
    sorumlular: p.getAll("sorumlu"),
  };
}

/** The hash for a state; only what differs from the plain screen (this week, Benim, every kind) is written. */
export function adresYaz(d: TakvimDurumu, bugun: string): string {
  const p = new URLSearchParams();
  if (d.g !== "hafta") p.set("g", d.g);
  if (d.t !== bugun) p.set("t", d.t);
  if (d.k !== "benim") p.set("k", d.k);
  if (d.turler.length !== TUR_SIRASI.length) for (const x of d.turler) p.append("tur", x);
  for (const v of d.burolar) p.append("buro", v);
  for (const v of d.sorumlular) p.append("sorumlu", v);
  const s = p.toString();
  return s ? `#takvim?${s}` : "#takvim";
}
