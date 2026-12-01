/**
 * Bounded concurrency runner: at most `sinir` calls run at once and the results keep the order of `ogeler`.
 * The model relay answers a third parallel call with HTTP 429 (`mesgul`), so batched calls (precedent scoring, the two
 * drafting steps) go through here. After a failure no new item is started, so a broken run does not keep spending. Pure.
 */
export async function esZamanliKos<T, R>(ogeler: readonly T[], sinir: number, is: (oge: T, sira: number) => Promise<R>): Promise<R[]> {
  const sonuclar = new Array<R>(ogeler.length);
  let imlec = 0;
  let kirildi = false;
  const isciler = Array.from({ length: Math.max(1, Math.min(sinir, ogeler.length)) }, async () => {
    while (!kirildi && imlec < ogeler.length) {
      const i = imlec++;
      try {
        sonuclar[i] = await is(ogeler[i] as T, i);
      } catch (e) {
        kirildi = true;
        throw e;
      }
    }
  });
  await Promise.all(isciler);
  return sonuclar;
}
