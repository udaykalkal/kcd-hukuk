const SAAT = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", hourCycle: "h23" });

/** The greeting for the Istanbul time of day: Günaydın 05–11, İyi günler 12–17, İyi akşamlar 18–22, İyi geceler 23–04. */
export function selam(simdi: Date): string {
  const s = Number(SAAT.formatToParts(simdi).find((p) => p.type === "hour")?.value ?? "12");
  if (s >= 5 && s < 12) return "Günaydın";
  if (s >= 12 && s < 18) return "İyi günler";
  if (s >= 18 && s < 23) return "İyi akşamlar";
  return "İyi geceler";
}
