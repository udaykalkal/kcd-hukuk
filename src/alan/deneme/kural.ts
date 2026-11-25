/** Test records (docs/PLAN.md U1): pure rule, no store. A record is test data when its own number or a number it is tied to is D-9000 / M-9000 or higher, or its büro is DENEME. */
export const DENEME_ESIK = 9000;
export const DENEME_BURO = "DENEME"; // katman: baslik-degil

/** The slice of a read record the rule needs. */
export interface DenemeAdayi {
  kayitNo: string;
  alanlar: Record<string, { ham: string; deger?: unknown } | undefined>;
}

const NUMARA = /^([DM])-(\d+)$/i;

/** `D-9001` and `M-9100` are test numbers; `D-0118` and `E-9001` are not. */
export function denemeNoMu(s: string | null | undefined): boolean {
  const m = NUMARA.exec((s ?? "").trim());
  return m !== null && Number(m[2]) >= DENEME_ESIK;
}

const buroDeneme = (s: string): boolean => s.split(/[,;/|]/).some((p) => p.trim().toLocaleUpperCase("tr") === DENEME_BURO);

/**
 * True when the record is test data: its own number, or any field holding exactly one dosya / müvekkil number (a hearing's
 * DOSYA KCD NO, a task's DOSYA NO, a payment's MÜVEKKİL NO …), is a test number, or its BÜRO is DENEME.
 */
export function denemeMi(k: DenemeAdayi): boolean {
  if (denemeNoMu(k.kayitNo)) return true;
  for (const [alan, v] of Object.entries(k.alanlar)) {
    if (!v) continue;
    if (denemeNoMu(v.ham)) return true;
    if (alan === "buro") {
      const liste = Array.isArray(v.deger) ? v.deger.map(String) : [v.ham];
      if (liste.some(buroDeneme)) return true;
    }
  }
  return false;
}
