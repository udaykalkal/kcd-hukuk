/** A request body only the privacy gate may create. Plugs reject anything else. */

const MARKA = "\u0001kcd-temiz\u0001";

export type Temiz = string & { readonly __b: "temiz" };

export function temizYap(metin: string): Temiz {
  return (MARKA + metin) as Temiz;
}

export function temizMi(girdi: unknown): girdi is Temiz {
  return typeof girdi === "string" && girdi.startsWith(MARKA);
}

export function temizMetin(govde: Temiz): string {
  return (govde as string).slice(MARKA.length);
}
