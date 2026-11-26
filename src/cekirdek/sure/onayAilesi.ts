import { SURE_KURALLARI } from "./kurallar";

/** The key of the office approvals (one office-wide AYARLAR row: id → { kim, zaman }). */
export const OFIS_ONAY_ANAHTARI = "ofisOnay";

export interface SureAilesi {
  /** The stable id in `ofisOnay`: "sure:hmk". */
  id: string;
  ad: string;
  /** The rule ids (prefix) that belong to the family; the last family takes the rest. */
  onek: string | null;
}

/** The deadline rules are approved by family, so the office confirms five groups, not thirty rules. */
export const SURE_AILELERI: readonly SureAilesi[] = [
  { id: "sure:hmk", ad: "HMK süreleri", onek: "hmk_" },
  { id: "sure:iik", ad: "İİK süreleri", onek: "iik_" },
  { id: "sure:iyuk", ad: "İdari yargı süreleri", onek: "iyuk_" },
  { id: "sure:cmk", ad: "CMK süreleri", onek: "cmk_" },
  { id: "sure:diger", ad: "İş hukuku, AYM ve kira süreleri", onek: null },
];

/** The family a rule belongs to. */
export function sureAilesi(kuralId: string): SureAilesi {
  return SURE_AILELERI.find((a) => a.onek !== null && kuralId.startsWith(a.onek)) ?? (SURE_AILELERI[SURE_AILELERI.length - 1] as SureAilesi);
}

/** The rules of a family, in the picker's order. */
export function ailenin(aile: SureAilesi) {
  return SURE_KURALLARI.filter((k) => sureAilesi(k.id).id === aile.id);
}

/** True when the stored `ofisOnay` value (JSON text) holds an approval of this id. */
export function ofisOnayliMi(deger: string | undefined, id: string): boolean {
  if (!deger) return false;
  try {
    const h = JSON.parse(deger) as unknown;
    const k = h && typeof h === "object" && !Array.isArray(h) ? (h as Record<string, unknown>)[id] : undefined;
    return !!k && typeof k === "object";
  } catch {
    return false;
  }
}
