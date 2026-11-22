/** "YYYY-MM-DD" */
export type IsoTarih = string & { readonly __b: "isoTarih" };

/** The injected clock. No module reads `Date` directly (docs/MIMARI.md §5). */
export type Saat = () => Date;

const ISTANBUL = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Europe/Istanbul, whatever the device's time zone. */
export function bugun(simdi: Date): IsoTarih {
  const p = Object.fromEntries(ISTANBUL.formatToParts(simdi).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}` as IsoTarih;
}
