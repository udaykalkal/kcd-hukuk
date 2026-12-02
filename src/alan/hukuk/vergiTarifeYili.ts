import { tarifeSatiriCoz } from "./tarifeSatiri";
/** Annual GVK m.103 schedules. An unlabelled legacy cell has no evidence of its tax year. */
export function yillikVergiTablosu(tablo: string) {
  return tablo === "gelir-vergisi" || tablo === "gelir-vergisi-ucret-disi";
}

/** The value name of a row key: the year (or period) prefix of a yearly / dated tariff row is taken off. */
export function vergiSatirAdi(tablo: string, key: string) {
  if (yillikVergiTablosu(tablo)) return key.replace(/^\d{4} · /, "");
  return tarifeSatiriCoz(tablo, key)?.ad ?? key;
}

export function tarifeDegeri(rows: readonly { a: string; b: string }[], year: string, field: string) {
  if (!/^\d{4}$/.test(year)) return undefined;
  return rows.find(row => row.a === year + " · " + field)?.b;
}
