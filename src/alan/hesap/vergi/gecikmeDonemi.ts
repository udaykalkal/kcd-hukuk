import { ayEkle, gunEkle, gunFarki } from "../isCezaKit";

/** Dates of successive whole-month endpoints, preserving a month-end due date (GİB A/1, examples 4 and 7). */
export function gecikmeAySonu(vade: string, ay: number): string {
  const gun = gunEkle(vade, 1);
  return gun.endsWith("-01") ? gunEkle(ayEkle(gun, ay), -1) : ayEkle(vade, ay);
}

export function gecikmeAyGun(vade: string, odeme: string): { ay: number; gun: number } {
  let ay = (Number(odeme.slice(0, 4)) - Number(vade.slice(0, 4))) * 12 + Number(odeme.slice(5, 7)) - Number(vade.slice(5, 7));
  if (ay > 0 && gecikmeAySonu(vade, ay) > odeme) ay--;
  return { ay, gun: gunFarki(gecikmeAySonu(vade, ay), odeme) };
}

/** Monthly percent is expressed in thousandths. Return a coefficient in millionths,
 * rounded upward only when there is a nonzero remainder. */
export function gunlukZamKatsayisi(oran: number, yari = false): bigint {
  const bolen = yari ? 6n : 3n;
  return (BigInt(oran) + bolen - 1n) / bolen;
}
