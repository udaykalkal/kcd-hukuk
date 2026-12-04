import { TARIFE_DONEMLI, TARIFE_YILLIK, tarifeSatiriCoz } from "../../../alan/hukuk/sorgular";
import { ucretDonemi, type TabloGorunumu } from "../../../servis/resmiGirdi";
import { bilirkisiDonemi } from "../../../servis/hesapla";

/** Tables the office enters once a year: every yearly tariff table, plus the rates and the income tax brackets. */
const YILLIK = new Set(["yasal-faiz", "ttk-1530", "gelir-vergisi", "gelir-vergisi-ucret-disi", ...TARIFE_YILLIK]); // katman: baslik-degil
/**
 * Tariffs kept as dated periods (AAÜT, arabuluculuk, witness, expenses, SGK parameters) and the expert tariff: judged by
 * their own end date, not by the calendar year.
 */
const SONBAHAR = new Set(["bilirkisi", ...TARIFE_DONEMLI]); // katman: baslik-degil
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

const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/**
 * The last day the table's newest tariff holds, from what it stores itself: a period in a row's name (expert tariff, dated
 * rows) or the "geçerli dd.mm.yyyy–dd.mm.yyyy" the bulk import writes in the history line. Empty when it says nothing.
 */
function bitisGunu(t: TabloGorunumu): string {
  const donemler = t.satirlar.flatMap((s) => { const d = tarifeSatiriCoz(t.tanim.ad, s.a)?.bit ?? bilirkisiDonemi(s.a)?.son ?? ucretDonemi(s.a)?.son; return d ? [d] : []; });
  if (donemler.length) return donemler.reduce((m, x) => (x > m ? x : m), "");
  for (const g of t.gecmis) {
    const m = /geçerli \d{2}\.\d{2}\.\d{4}–(\d{2})\.(\d{2})\.(\d{4})/.exec(g.ne);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  }
  return "";
}

/**
 * A quiet line when a yearly table has not been entered for this year: from 15 January ("2027 tarifesi henüz girilmedi"); for
 * the half-yearly ones also from 15 July. Pure: `bugunIso` is today's date. Empty when nothing is due, when the table is
 * empty (the screen already says so), or when the day of the last entry is unknown.
 */
export function yenilemeNotu(t: TabloGorunumu, bugunIso: string): string {
  const sonbahar = SONBAHAR.has(t.tanim.ad);
  const yillik = YILLIK.has(t.tanim.ad) || sonbahar;
  const yariyillik = YARIYILLIK.has(t.tanim.ad);
  if (!yillik && !yariyillik) return "";
  const son = sonGun(t);
  if (!son) return "";
  if (sonbahar) {
    const bitis = bitisGunu(t);
    // its own end date decides: nothing before it, and a line after it
    if (bitis) return bugunIso > bitis ? `Tarife ${trGun(bitis)} günü bitti; yenisi henüz girilmedi` : "";
  }
  const yil = bugunIso.slice(0, 4);
  const gun = bugunIso.slice(5, 10);
  // a dated or yearly row (2.20 key) that reaches into this year is this year's entry, whatever day it was typed
  const bitisi = sonbahar ? "" : bitisGunu(t);
  if (bitisi >= `${yil}-01-01`) {
    // a half-yearly table whose newest period ends before 1 July has no July value: the reminder shows from 15 July (R-12)
    return yariyillik && gun >= "07-15" && bitisi < `${yil}-07-01` ? `Temmuz ${yil} değeri henüz girilmedi` : "";
  }
  if (gun >= "01-15" && son < `${yil}-01-01`) return `${yil} tarifesi henüz girilmedi`;
  if (yariyillik && gun >= "07-15" && son < `${yil}-07-01`) return `Temmuz ${yil} değeri henüz girilmedi`;
  return "";
}
