import type { Kayit } from "./tip";

/** The müvekkil numbers a record is tied to: a list, or the one number of a single link. */
export function muvekkilleriOku(r: Kayit): string[] {
  if (Array.isArray(r.muvekkiller)) return (r.muvekkiller as unknown[]).filter((x): x is string => typeof x === "string");
  return typeof r.muvekkil === "string" && r.muvekkil !== "" ? [r.muvekkil] : [];
}

/** The id of the one extra document that holds the sums of the rows that are not tied to a müvekkil. */
export const ESLESMEMIS = "eslesmemis";
const sayiMi = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

/** The amounts of a tahsilat row by currency: the lira part (net) and the foreign part (döviz) under its own currency. */
export function tahsilatTutarlari(r: Kayit): [string, number][] {
  const cikti: [string, number][] = [];
  if (sayiMi(r.net)) cikti.push([typeof r.paraBirimi === "string" ? r.paraBirimi : "TRY", r.net]);
  if (sayiMi(r.doviz) && typeof r.dovizBirimi === "string") cikti.push([r.dovizBirimi, r.doviz]);
  return cikti;
}
