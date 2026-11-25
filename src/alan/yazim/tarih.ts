import { bosluk } from "./harf";
import { birak, sonuc, type Yazim } from "./tip";

const ISTANBUL = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const iki = (n: number | string): string => String(n).padStart(2, "0");

function gunVarMi(g: number, a: number, y: number): boolean {
  if (a < 1 || a > 12 || g < 1 || y < 1000) return false;
  const d = new Date(Date.UTC(y, a - 1, g));
  return d.getUTCFullYear() === y && d.getUTCMonth() === a - 1 && d.getUTCDate() === g;
}

function yap(girdi: string, g: number, a: number, y: number, saat?: string): Yazim {
  if (!gunVarMi(g, a, y)) return birak(girdi, "gecersizTarih");
  const iso = `${y}-${iki(a)}-${iki(g)}`;
  return { ...sonuc(girdi, `${iki(g)}.${iki(a)}.${y}`), iso, ...(saat && saat !== "00:00" ? { saat } : {}) };
}

/**
 * A date cell: written "GG.AA.YYYY". A day with an hour in the same cell gives the day and, in `saat`, the hour; an ISO moment with an
 * offset ("2026-11-24T22:06:00+03:00") is read in Istanbul time; "22/072025" (one separator missing, no other reading) is 22.07.2025.
 * A day that does not exist ("13/20/2025", "31/09/2024") or text that is no date is kept as typed, with its kind.
 */
export function tarihYaz(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  if (/^\d+([.,]\d+)?$/.test(s)) return sonuc(girdi, girdi);
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/.exec(s);
  if (iso) {
    if (iso[4] !== undefined && iso[6] !== undefined) {
      const d = new Date(s.replace(" ", "T").replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
      if (Number.isNaN(d.getTime())) return birak(girdi, "gecersizTarih");
      const p = Object.fromEntries(ISTANBUL.formatToParts(d).map((x) => [x.type, x.value]));
      return yap(girdi, Number(p.day), Number(p.month), Number(p.year), `${p.hour ?? "00"}:${p.minute ?? "00"}`);
    }
    return yap(girdi, Number(iso[3]), Number(iso[2]), Number(iso[1]), iso[4] !== undefined ? `${iso[4]}:${iso[5] ?? "00"}` : undefined);
  }
  const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?:[\sT,]+(\d{1,2})[:.](\d{2}))?$/.exec(s);
  if (m) {
    const yy = m[3] ?? "";
    const y = yy.length === 4 ? Number(yy) : Number(yy) >= 70 ? 1900 + Number(yy) : 2000 + Number(yy);
    const saat = m[4] !== undefined && Number(m[4]) < 24 && Number(m[5]) < 60 ? `${iki(m[4])}:${m[5] ?? "00"}` : undefined;
    return yap(girdi, Number(m[1]), Number(m[2]), y, saat);
  }
  const eksik = /^(\d{1,2})[./](\d{1,2})(\d{4})$/.exec(s);
  if (eksik) return yap(girdi, Number(eksik[1]), Number(eksik[2]), Number(eksik[3]));
  return birak(girdi, "tarihMetni");
}
