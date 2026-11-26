/**
 * Signing out of the relay is a POST from the page itself (a link could be pre-fetched by a browser or opened from another
 * site and sign a lawyer out). The page asks, waits for the answer (never longer than a few seconds), then goes to the
 * start page, which shows the sign-in page once the cookie is gone.
 */
export async function cikisIstegiGonder(adres: string, getir: typeof fetch = (...a) => fetch(...a), sureMs = 4000): Promise<void> {
  try {
    await getir(adres, { method: "post", credentials: "same-origin", redirect: "manual", signal: AbortSignal.timeout(sureMs) });
  } catch {
    /* the page leaves either way: the cookie ends by itself within hours */
  }
}

/** Sends the sign-out and then opens the start page. `git` is `location.assign` in the page. */
export async function cikisYapVeGit(adres: string, git: (adres: string) => void, getir?: typeof fetch): Promise<void> {
  await cikisIstegiGonder(adres, getir);
  git("/");
}
