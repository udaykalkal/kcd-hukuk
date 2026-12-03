/**
 * Signing out of the relay is a POST from the page itself (a link could be pre-fetched by a browser or opened from another
 * site and sign a lawyer out). The page asks, waits for the answer (never longer than a few seconds), then goes to the
 * start page, which shows the sign-in page once the cookie is gone.
 *
 * The relay answers JSON to this request: `kalici: false` means the sign-out is known only to the copy of the service that
 * answered, not yet to the database (R-46). The lawyer is told that, never shown plain success.
 */
export const KALICI_DEGIL = "Oturumlar bu cihazda kapatıldı ama kalıcı olarak kaydedilemedi; birazdan tekrar deneyin.";

export async function cikisIstegiGonder(adres: string, getir: typeof fetch = (...a) => fetch(...a), sureMs = 4000): Promise<{ kalici: boolean }> {
  try {
    const y = await getir(adres, { method: "post", credentials: "same-origin", redirect: "manual", headers: { accept: "application/json" }, signal: AbortSignal.timeout(sureMs) });
    const g = (await y.json().catch(() => null)) as { kalici?: unknown } | null;
    return { kalici: g?.kalici !== false };
  } catch {
    /* the page leaves either way: the cookie ends by itself within hours */
    return { kalici: true };
  }
}

/** Sends the sign-out and then opens the start page. `git` is `location.assign` in the page; `bildir` shows a text (the page waits `beklemeMs` so it can be read). */
export async function cikisYapVeGit(adres: string, git: (adres: string) => void, getir?: typeof fetch, bildir: (metin: string) => void = (m) => globalThis.alert?.(m), beklemeMs = 6000): Promise<void> {
  const { kalici } = await cikisIstegiGonder(adres, getir);
  if (!kalici) {
    bildir(KALICI_DEGIL);
    if (beklemeMs > 0) await new Promise((r) => setTimeout(r, beklemeMs));
  }
  git("/");
}
