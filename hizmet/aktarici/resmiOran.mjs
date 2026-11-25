// Official rates from the central bank's free data service (TCMB EVDS), docs/PLAN.md 5.9d.
// The relay only FETCHES and PROPOSES. Nothing here writes a table: a person approves a proposal on the page, and only
// then the office's own table command writes the row. Without a key from a person the feature is off.
const ADRES = "https://evds2.tcmb.gov.tr/service/evds/";
const ZAMAN_ASIMI_MS = 10_000;
const GUN_MS = 86_400_000;

/** Table name → the EVDS series, how often it changes, and how many days back to look. */
export const SERILER = [
  // doğrulanacak: ilk gerçek anahtarla
  { tablo: "ticari-avans", seri: "TP.APIFON4", siklik: "degisim", geri: 3 * 366 },
  { tablo: "tufe", seri: "TP.FG.J0", siklik: "aylik", geri: 800 },
  { tablo: "yi-ufe", seri: "TP.TUFE1YI", siklik: "aylik", geri: 800 },
];

const iki = (n) => String(n).padStart(2, "0");
const ggAaYyyy = (d) => `${iki(d.getUTCDate())}-${iki(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;

/** EVDS dates: `26-11-2026` (daily) or `2026-10` (monthly) → `YYYY-MM-DD`; null when it is neither. */
export function tarihCoz(s) {
  const g = /^(\d{2})-(\d{2})-(\d{4})$/.exec(String(s));
  if (g) return `${g[3]}-${g[2]}-${g[1]}`;
  const a = /^(\d{4})-(\d{1,2})$/.exec(String(s));
  return a ? `${a[1]}-${iki(a[2])}-01` : null;
}

/** The rows of one series' answer as { a, b } sorted by day, empty values dropped. Null when the answer is not what EVDS sends. */
export function satirlarCoz(govde, seri) {
  if (!govde || !Array.isArray(govde.items)) return null;
  const anahtar = seri.replace(/\./g, "_");
  const satirlar = [];
  for (const it of govde.items) {
    if (!it || typeof it !== "object") continue;
    const a = tarihCoz(it.Tarih);
    const ham = it[anahtar] ?? Object.entries(it).find(([k]) => k !== "Tarih" && k !== "UNIXTIME")?.[1];
    const b = typeof ham === "number" ? ham : typeof ham === "string" && ham.trim() !== "" ? Number(ham.trim().replace(",", ".")) : NaN;
    if (a && Number.isFinite(b)) satirlar.push({ a, b });
  }
  return satirlar.sort((x, y) => x.a.localeCompare(y.a));
}

const ay = (iso) => iso.slice(0, 7);
/** The month `n` months before (n < 0: after) `YYYY-MM`. */
const aySurgu = (a, n) => {
  const t = Number(a.slice(0, 4)) * 12 + Number(a.slice(5, 7)) - 1 - n;
  return `${Math.floor(t / 12)}-${iki((t % 12) + 1)}`;
};
const yuvarla = (x) => Math.round(x * 100) / 100;

/** Which calculated change tables come from which index table. */
const TURETILEN = [
  { tablo: "tufe-yillik", kaynak: "tufe", hesap: "yillik" },
  { tablo: "ufe-yillik", kaynak: "yi-ufe", hesap: "yillik" },
  { tablo: "tufe-ortalama", kaynak: "tufe", hesap: "ortalama" },
];

/**
 * Percent changes worked out from a monthly index (`satirlar`: { a: "YYYY-MM-01", b }), for the latest three months it covers.
 * yıllık = index(month) / index(same month a year before) − 1; ortalama = mean of the last 12 / mean of the 12 before − 1.
 * Each is dated the first day of the month after the index month; a month with a missing index is left out.
 */
export function degisimHesapla(satirlar, hesap) {
  const kayit = new Map(satirlar.map((s) => [ay(s.a), s.b]));
  const sonuc = [];
  for (const a of [...kayit.keys()].sort().slice(-3)) {
    let yuzde = null;
    if (hesap === "yillik") {
      const once = kayit.get(aySurgu(a, 12));
      if (once) yuzde = (kayit.get(a) / once - 1) * 100;
    } else {
      const son = Array.from({ length: 12 }, (_, i) => kayit.get(aySurgu(a, i)));
      const onceki = Array.from({ length: 12 }, (_, i) => kayit.get(aySurgu(a, 12 + i)));
      if (![...son, ...onceki].some((x) => x === undefined)) yuzde = ((son.reduce((p, q) => p + q, 0) / onceki.reduce((p, q) => p + q, 0)) - 1) * 100;
    }
    if (yuzde !== null && Number.isFinite(yuzde)) sonuc.push({ a: `${aySurgu(a, -1)}-01`, b: yuzde });
  }
  return sonuc.map((x) => ({ ...x, b: yuvarla(x.b) }));
}

/** A rate that is set on a day and stays: only the days its value changed. */
const degisimler = (s) => s.filter((x, i) => i === 0 || x.b !== s[i - 1].b);

/**
 * Fetches the latest values. Never throws. `oranlar`: { tablo, a, b, kaynak }[]; `hata` is set only when nothing
 * could be read: "anahtar_red" (403: the key is refused) or "ulasilamadi" (anything else).
 */
export async function oranlariGetir({ anahtar, getir = (...a) => fetch(...a), simdi = new Date() }) {
  const oranlar = [];
  const tum = {};
  let hata = null;
  for (const s of SERILER) {
    try {
      const bas = new Date(simdi.getTime() - s.geri * GUN_MS);
      const url = `${ADRES}series=${s.seri}&startDate=${ggAaYyyy(bas)}&endDate=${ggAaYyyy(simdi)}&type=json`;
      const y = await getir(url, { headers: { key: anahtar }, signal: AbortSignal.timeout(ZAMAN_ASIMI_MS) });
      if (y.status === 403) {
        hata = "anahtar_red";
        break; // the key is refused for every series
      }
      if (y.status !== 200) {
        hata ??= "ulasilamadi";
        continue;
      }
      const satirlar = satirlarCoz(await y.json(), s.seri);
      if (!satirlar) {
        hata ??= "ulasilamadi";
        continue;
      }
      tum[s.tablo] = satirlar;
      const secilen = s.siklik === "degisim" ? degisimler(satirlar).slice(-1) : satirlar.slice(-3);
      for (const x of secilen) oranlar.push({ tablo: s.tablo, a: x.a, b: x.b, kaynak: `TCMB EVDS · ${s.seri}` });
    } catch {
      hata ??= "ulasilamadi";
    }
  }
  for (const t of TURETILEN) {
    for (const x of degisimHesapla(tum[t.kaynak] ?? [], t.hesap)) oranlar.push({ tablo: t.tablo, a: x.a, b: x.b, kaynak: "TCMB EVDS · hesaplandı" });
  }
  if (hata === "anahtar_red") return { oranlar: [], hata };
  return oranlar.length === 0 && hata ? { oranlar, hata } : { oranlar };
}

/**
 * `mevcutTablolar`: { [table name]: { a: "YYYY-MM-DD", b: number }[] }, the rows the office has confirmed. Keeps only a value
 * dated after the table's latest row, or a different value for a day the table already has.
 */
export function yeniOneriler(mevcutTablolar, gelen) {
  return gelen.filter((g) => {
    const satirlar = mevcutTablolar?.[g.tablo] ?? [];
    if (satirlar.length === 0) return true;
    const son = satirlar.reduce((m, s) => (s.a > m ? s.a : m), "");
    if (g.a > son) return true;
    const ayni = satirlar.find((s) => s.a === g.a);
    return ayni !== undefined && Number(ayni.b) !== g.b;
  });
}
