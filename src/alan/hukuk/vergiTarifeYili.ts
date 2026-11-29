/** Annual GVK m.103 schedules. An unlabelled legacy cell has no evidence of its tax year. */
export function yillikVergiTablosu(tablo: string) {
  return tablo === "gelir-vergisi" || tablo === "gelir-vergisi-ucret-disi";
}

export function vergiSatirAdi(tablo: string, key: string) {
  return yillikVergiTablosu(tablo) ? key.replace(/^\d{4} · /, "") : key;
}

export function tarifeDegeri(rows: readonly { a: string; b: string }[], year: string, field: string) {
  if (!/^\d{4}$/.test(year)) return undefined;
  return rows.find(row => row.a === year + " · " + field)?.b;
}
