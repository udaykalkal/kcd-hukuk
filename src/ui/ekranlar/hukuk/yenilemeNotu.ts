import type { TabloGorunumu } from "../../../servis/resmiGirdi";

/** Tables the office enters once a year (docs/PLAN.md 5.9d: no official data service for them, a reminder instead). */
const YILLIK = new Set(["yasal-faiz", "ttk-1530", "aaut", "arabuluculuk", "bilirkisi", "gecikme-zammi", "gelir-vergisi", "gelir-vergisi-ucret-disi", "harclar", "gider-avansi", "aaut-dilim", "aaut-maktu", "arabuluculuk-dilim", "tanik-ucreti", "icra-harclari"]); // katman: baslik-degil
/** Tables that change in January and in July. */
const YARIYILLIK = new Set(["asgari-ucret", "kidem-tavani"]);

const gunIso = (gg: string): string => {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(gg);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
};

/** The day of the table's latest row, or of its last change for a parameter table; empty when it holds nothing. */
function sonGun(t: TabloGorunumu): string {
  if (t.satirlar.length === 0) return "";
  if (t.tanim.tur === "oran") return t.satirlar.reduce((m, s) => (s.a > m ? s.a : m), "");
  return gunIso(t.elle?.z ?? "") || gunIso(t.gecmis[0]?.z ?? "");
}

/**
 * A quiet line when a yearly table has not been entered for this year: from 15 January ("2027 tarifesi henüz girilmedi"); for
 * the half-yearly ones also from 15 July. Pure: `bugunIso` is today's date. Empty when nothing is due, when the table is
 * empty (the screen already says so), or when the day of the last entry is unknown.
 */
export function yenilemeNotu(t: TabloGorunumu, bugunIso: string): string {
  const yillik = YILLIK.has(t.tanim.ad);
  const yariyillik = YARIYILLIK.has(t.tanim.ad);
  if (!yillik && !yariyillik) return "";
  const son = sonGun(t);
  if (!son) return "";
  const yil = bugunIso.slice(0, 4);
  const gun = bugunIso.slice(5, 10);
  if (gun >= "01-15" && son < `${yil}-01-01`) return `${yil} tarifesi henüz girilmedi`;
  if (yariyillik && gun >= "07-15" && son < `${yil}-07-01`) return `Temmuz ${yil} değeri henüz girilmedi`;
  return "";
}
