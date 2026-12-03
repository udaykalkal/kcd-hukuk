// R-27 / R-28: a call to another service has a deadline of its own (the platform's 300 s fetch default is far too long for a lawyer who waits).
/** The deadline of one outgoing call (R-27 calendar, R-28 case-law proxy): 30 seconds. */
export const DIS_CAGRI_SURESI = 30_000;

/**
 * Runs `islem(signal)` and gives up after `ms`: the signal is aborted and the answer is an error carrying `kod: "sure_doldu"`.
 * It is a race on purpose, so a caller that ignores the signal (a test double, a socket that stopped answering) is cut off too.
 */
export function sureli(ms, islem) {
  const ac = new AbortController();
  let zaman;
  const bekle = new Promise((_, red) => {
    zaman = setTimeout(() => {
      ac.abort();
      red(Object.assign(new Error("sure_doldu"), { kod: "sure_doldu" }));
    }, ms);
  });
  return Promise.race([Promise.resolve().then(() => islem(ac.signal)), bekle]).finally(() => clearTimeout(zaman));
}
