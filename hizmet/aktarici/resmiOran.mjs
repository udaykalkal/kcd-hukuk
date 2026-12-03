// Official rates of the central bank (TCMB), docs/PLAN.md 5.9d: from its free data service when a person added a key,
// else from its public web pages, which need none. The relay only FETCHES and PROPOSES. Nothing here writes a table: a
// person approves a proposal on the page, and only then the office's own table command writes the row.
const ADRES = "https://evds2.tcmb.gov.tr/service/evds/";
const ZAMAN_ASIMI_MS = 10_000;
const GUN_MS = 86_400_000;

/** The office selects the verified total CPI and domestic PPI monthly index series for its recorded base. */
export function endeksSerileri(env = process.env) {
  const list = [["tufe", env.KCD_EVDS_TUFE_SERISI], ["yi-ufe", env.KCD_EVDS_YIUFE_SERISI]];
  if (list[0][1] && list[0][1] === list[1][1]) return [];
  return list.flatMap(([tablo, seri]) => /^TP(?:\.[A-Z0-9]+)+$/.test(seri ?? "") && seri !== "TP.APIFON4" ? [{tablo, seri}] : []);
}

const iki = (n) => String(n).padStart(2, "0");
const ggAaYyyy = (d) => `${iki(d.getUTCDate())}-${iki(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;

/** EVDS dates: `26-11-2026` (daily) or `2026-10` (monthly) → `YYYY-MM-DD`; null when it is neither. */
export function tarihCoz(s) {
  const g = /^(\d{2})-(\d{2})-(\d{4})$/.exec(String(s));
  const a = /^(\d{4})-(\d{1,2})$/.exec(String(s));
  const iso = g ? `${g[3]}-${g[2]}-${g[1]}` : a ? `${a[1]}-${iki(a[2])}-01` : "";
  const parsed = new Date(iso + "T00:00:00Z");
  return Number.isFinite(+parsed) && parsed.toISOString().startsWith(iso) ? iso : null;
}

/** The rows of one series' answer as { a, b } sorted by day, empty values dropped. Null when the answer is not what EVDS sends. */
export function satirlarCoz(govde, seri) {
  if (!govde || !Array.isArray(govde.items)) return null;
  const anahtar = seri.replace(/\./g, "_");
  const satirlar = [];
  for (const it of govde.items) {
    if (!it || typeof it !== "object") continue;
    const a = tarihCoz(it.Tarih);
    const ham = it[anahtar];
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


/**
 * Fetches the latest values. Never throws. `oranlar`: { tablo, a, b, kaynak }[]; `hata` is set only when nothing
 * could be read: "anahtar_red" (403: the key is refused) or "ulasilamadi" (anything else).
 */
export async function oranlariGetir({ anahtar, getir = (...a) => fetch(...a), simdi = new Date() }) {
  const oranlar = [];
  const tum = {};
  let hata = null;
  for (const s of endeksSerileri()) {
    try {
      const bas = new Date(simdi.getTime() - 800 * GUN_MS);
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
      if (!satirlar?.length || satirlar.some(x => x.b <= 0)) {
        hata ??= "ulasilamadi";
        continue;
      }
      tum[s.tablo] = satirlar;
      const secilen = satirlar.slice(-3);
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

const SAYFA_KOK = "https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/";
/** `baslik`: words the header row must hold, so a redesigned page is refused instead of read from the wrong column. */
const SAYFALAR = [
  { tablo: "ticari-avans", yol: "Temel+Faaliyetler/Para+Politikasi/Reeskont+ve+Avans+Faiz+Oranlari", baslik: [/^Yürürlük/, /^Reeskont/, /^Avans/], sutun: 2, ay: false, son: 1 },
  { tablo: "tufe-yillik", yol: "Istatistikler/Enflasyon+Verileri/Tuketici+Fiyatlari", baslik: [/^Ay-Yıl/, /^TÜFE \(Yıllık/], sutun: 1, ay: true, son: 6 },
  { tablo: "ufe-yillik", yol: "Istatistikler/Enflasyon+Verileri/Uretici+Fiyatlari", baslik: [/^Ay-Yıl/, /^Yıllık/], altBaslik: "Yİ-ÜFE", sutun: 2, ay: true, son: 6 },
];
export const SAYFADAN_OKUNAN = [...SAYFALAR.map((s) => s.tablo), "yasal-faiz"];

/** The cells of the first table of a page, as plain text. */
const hucreler = (html) =>
  [...(/<table[\s\S]*?<\/table>/i.exec(html)?.[0] ?? "").matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((tr) =>
    [...tr[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((h) => h[1].replace(/<[^>]*>|&nbsp;/g, " ").replace(/\s+/g, " ").trim()));

/** The rows of one page as { a, b } sorted by day; null when the page does not look as expected. */
export function sayfaCoz(html, s) {
  const [bas, ...govde] = hucreler(String(html));
  if (!bas || !s.baslik.every((r, i) => r.test(bas[i] ?? ""))) return null;
  if (s.altBaslik && govde[0]?.[s.sutun] !== s.altBaslik) return null;
  const satirlar = [];
  for (const r of govde) {
    const t = s.ay ? /^(\d{2})-(\d{4})$/.exec(r[0] ?? "") : /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(r[0] ?? "");
    const ham = (r[s.sutun] ?? "").replace(",", ".");
    if (!s.ay && r.some(Boolean) && (!t || !/^\d{1,3}(\.\d{1,2})?$/.test(ham))) return null;
    if (!t || !/^-?\d{1,3}(\.\d{1,2})?$/.test(ham)) continue;
    // a monthly change is in force, as the office dates it, from the first day of the month after
    const a = s.ay ? `${aySurgu(`${t[2]}-${t[1]}`, -1)}-01` : `${t[3]}-${t[2]}-${t[1]}`;
    if (!s.ay && !tarihCoz(t.slice(1).join("-"))) return null;
    satirlar.push({ a, b: Number(ham) });
  }
  return satirlar.length ? satirlar.sort((x, y) => x.a.localeCompare(y.a)) : null;
}

/** 4489 arts. 2, 4. Keep the observation date distinct from the legal period.
 * Each half-year is proposed independently, including a carried December rate.
 */
export function referansDonemleri(rows, today, tur = "ticari-avans") {
  const periods = [];
  if (!rows.length || rows.some((r, i) => !(r.b > 0) || (i > 0 && r.a <= rows[i-1].a))) return periods;
  const at = day => rows.findLast(r => r.a <= day);
  const yasal = tur === "yasal-faiz";
  const period = (day, rate, details) => {
    if (yasal && day < "2026-07-01") return; // yil-izinli: the legal-interest rule that this reading follows starts on that day (legal date)
    const a = yasal && day === "2026-07-01" ? "2026-07-31" : day; // yil-izinli: the legal-interest rule that this reading follows starts on that day (legal date)
    if (a > today) return;
    const b = yasal ? Math.round(rate * 100) * 8 / 1000 : rate;
    periods.push({ tablo: tur, a, b, kaynak: "TCMB internet sayfası · " + (yasal ? "3095 m.1 · reeskont × %80" : "3095 m.2/2") + " · " + details });
  };
  for (let year = Math.max(yasal ? 2026 : 2000, Number(rows[0].a.slice(0,4))); year <= Number(today.slice(0,4)); year++) { // yil-izinli: the legal-interest rule starts in that year (legal date)
    const december = at((year - 1) + "-12-31");
    if (!december) continue;
    period(year+"-01-01", december.b, "31.12."+(year-1)+": %"+december.b+" ("+december.a+")");
    if (year+"-07-01" > today) continue;
    const june = at(year + "-06-30");
    const changes = Math.abs(Math.round(june.b * 100) - Math.round(december.b * 100)) >= 500;
    period(year+"-07-01", changes ? june.b : december.b, "31.12: %"+december.b+" ("+december.a+"), 30.06: %"+june.b+" ("+june.a+")");
  }
  return periods;
}

/** Reads the public pages. Never throws; `hata` is set only when nothing at all could be read. */
export async function sayfalariGetir({ getir = (...a) => fetch(...a), simdi = new Date() } = {}) {
  const oranlar = [];
  for (const s of SAYFALAR) {
    try {
      const y = await getir(`${SAYFA_KOK}${s.yol}`, { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(ZAMAN_ASIMI_MS) });
      const html = y.status === 200 ? await y.text() : "";
      const satirlar = sayfaCoz(html, s);
      if (s.tablo === "ticari-avans") {
        const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(simdi);
        oranlar.push(...referansDonemleri(satirlar ?? [], today));
        const discount = sayfaCoz(html, { ...s, sutun: 1 });
        oranlar.push(...referansDonemleri(discount ?? [], today, "yasal-faiz"));
        continue;
      }
      for (const x of satirlar?.slice(-s.son) ?? []) oranlar.push({ tablo: s.tablo, a: x.a, b: x.b, kaynak: "TCMB internet sayfası" });
    } catch {
      /* this page could not be read; the others still are */
    }
  }
  return oranlar.length ? { oranlar } : { oranlar, hata: "ulasilamadi" };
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
    return ayni ? Number(ayni.b) !== g.b : ["ticari-avans","yasal-faiz"].includes(g.tablo);
  });
}

/**
 * One proposal's identity (20-S-03). The SAME string as the page's `oneriAnahtari` (src/servis/resmiOran.ts): a newer day or another
 * figure is a different proposal, so a rejected one comes back then. Shared sample keys prove the two agree (oneriAnahtari.test.ts).
 */
export const oneriAnahtari = (o) => `${o.tablo}|${o.a}|${o.b}` + (o.alan ? "|" + o.alan + "|" + o.kaynak : "") + (o.bitis ? "|" + o.bitis + "|" + o.kaynak + "|" + o.alinti : "");

// ---------- 20-S-04: the row keys of contract C-tablo ----------
/** Tables that hold one row per calendar year: `<yıl> · <ad>`. */
export const YILLIK_TABLOLAR = ["gelir-vergisi", "gelir-vergisi-ucret-disi", "harclar", "icra-harclari", "damga-vergisi", "veraset-tarifesi", "tapu-harci", "kdv-oranlari", "stopaj-oranlari", "deger-artis-istisna", "trafik-sigorta-limitleri", "sermaye-giderleri", "sinai-mulkiyet-ucretleri", "gecikme-zammi"];
/** Tables whose tariff starts on its own publication day: one row per period, `<başlangıç> – <bitiş> · <ad>`. */
export const TARIHLI_TABLOLAR = ["aaut-maktu", "aaut-dilim", "aaut", "arabuluculuk", "arabuluculuk-dilim", "gider-avansi", "tanik-ucreti"];
/**
 * The row name a proposal for `ad` of `tablo` is made under (ISO days `bas`, `bit`), or null for a table that keeps its own key.
 * ASSUMED form of the dated rows of several values: the period, then the value name (lane K's 20-K-04 decides; change it here only).
 */
/** Tables that take BOTH forms (release 2.22, R-4): a whole calendar year is the yearly row, any other period (a July ceiling) is a dated row. */
export const IKI_BICIMLI_TABLOLAR = ["sgk-parametreleri"];
export function yeniSatirAdi(tablo, ad, bas, bit) {
  if (IKI_BICIMLI_TABLOLAR.includes(tablo)) return bas.slice(5) === "01-01" && bit === `${bas.slice(0, 4)}-12-31` ? `${bas.slice(0, 4)} · ${ad}` : `${bas} – ${bit} · ${ad}`;
  if (YILLIK_TABLOLAR.includes(tablo)) return `${bas.slice(0, 4)} · ${ad}`;
  if (TARIHLI_TABLOLAR.includes(tablo)) return `${bas} – ${bit} · ${ad}`;
  return null;
}
