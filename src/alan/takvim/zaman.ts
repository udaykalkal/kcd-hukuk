/** Time respected (docs/PLAN.md U2): is a hearing still ahead, waiting for its result, or finished? Pure; the clock is injected. */
export type DurusmaZamani = "yaklasan" | "sonuc_bekleniyor" | "sonuclandi";

/** A hearing is taken to last this long; after it the lawyer is asked for the result. */
export const DURUSMA_SURESI_DK = 60;

/** Istanbul is UTC+3 all year: the local day and the local time of a clock reading. */
export function yerelZaman(simdi: Date): { gun: string; saat: string } {
  const s = new Date(simdi.getTime() + 3 * 3_600_000).toISOString();
  return { gun: s.slice(0, 10), saat: s.slice(11, 16) };
}

const dakika = (saat: string): number => Number(saat.slice(0, 2)) * 60 + Number(saat.slice(3, 5));
const saatMi = (s: string | undefined): s is string => /^([01]?\d|2[0-3]):[0-5]\d$/.test((s ?? "").trim());
const sifirli = (s: string): string => (s.length === 4 ? `0${s}` : s);

/**
 * `sonuclandi`: a result is entered. `sonuc_bekleniyor`: no result and the hearing's start plus 60 minutes has passed (a
 * hearing with no hour: its day has passed). `yaklasan`: anything else.
 */
export function durusmaZamani(d: { tarih: string; saat?: string; sonuclu?: boolean }, simdi: Date): DurusmaZamani {
  if (d.sonuclu) return "sonuclandi";
  const { gun, saat } = yerelZaman(simdi);
  if (d.tarih < gun) return "sonuc_bekleniyor";
  if (d.tarih > gun) return "yaklasan";
  if (!saatMi(d.saat)) return "yaklasan";
  return dakika(saat) >= dakika(sifirli(d.saat.trim())) + DURUSMA_SURESI_DK ? "sonuc_bekleniyor" : "yaklasan";
}

/**
 * A day with the time of day, "2026-11-25T15:00": what the list and page parts take where they took only the day, so a
 * part that wants to know whether an hour has passed can. A part given only "2026-11-25" behaves as before (no hour passes).
 */
export function zamanIso(simdi: Date): string {
  const { gun, saat } = yerelZaman(simdi);
  return `${gun}T${saat}`;
}

/** The clock reading of a `zamanIso` text; null when it carries no time of day. */
export function zamanOku(bugun: string): Date | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(bugun);
  return m ? new Date(`${m[1]}T${m[2]}:00+03:00`) : null;
}
