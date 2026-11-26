/**
 * Seconds to wait before trying again. The service's own "try again in N seconds" wins; otherwise 2, 4, 8, 16, 32, then 60.
 * Deterministic on purpose: the waiting list shows the same number the retry uses.
 */
export function beklemeSuresi(deneme: number, servisSn?: number): number {
  if (servisSn !== undefined && Number.isFinite(servisSn) && servisSn > 0) return Math.ceil(servisSn);
  return Math.min(60, 2 ** Math.max(1, Math.floor(deneme)));
}

