import { createHash } from "node:crypto";

const gruplar = {
  "Usul ve genel":
    /6100|3095|492 sayili|488 sayili|bilirkisi|avukatlik|vekalet|arabulucu|harc|gider avansi|kanuni faiz|tanik|amme alacak/,
  "İcra ve iflas": /2004 sayili|icra|iflas|nafaka|ihale|avukatlik|faiz|tahsil|harc/,
  "İş hukuku":
    /4857|1475|5510|4447|6356|is kanunu|asgari ucret|is kazasi|sosyal sigorta|gelir vergisi|kidem|sosyal guvenlik|damga vergisi|sendika/,
  Ceza: /5237|5271|5275|ceza|infaz|tekerrur|zamanasimi/,
  "Aile ve miras": /4721|7338|medeni kanun|nafaka|miras|veraset|intikal|uretici fiyat/,
  "Kira ve taşınmaz": /6098|2942|kira|tapu|tasinmaz|kamulastirma|fiyat endeks|gelir vergisi|deger artisi|harc/,
  Tazminat: /2918|6098|trafik|sigorta|tazminat|motorlu|karayollari/,
  Ticaret:
    /6102|5941|6769|ticaret|cek kanunu|sermaye|konkordato|patent|marka|pay devri|gelir vergisi|damga vergisi|harc/,
  "Vergi ve idare": /213 sayili|6183|2577|193 sayili|3065|vergi|amme alacak|gecikme zammi|idari yarg/,
};
const norm = (s) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i");
const sade = (s) =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#(\d{1,5});/g, (_, n) => String.fromCodePoint(+n))
    .replace(/\s+/g, " ")
    .trim();
export const gunDegistir = (gun, fark) =>
  new Date(Date.parse(gun + "T12:00:00Z") + fark * 86400000).toISOString().slice(0, 10);
const gunAdres = (gun, ek = "") =>
  "https://www.resmigazete.gov.tr/eskiler/" +
  gun.slice(0, 4) +
  "/" +
  gun.slice(5, 7) +
  "/" +
  gun.replaceAll("-", "") +
  ek +
  ".htm";

/**
 * The tariff families the tables depend on (20-S-05, matchers corrected on real pages in 20-S-07). A title announces a family when ALL its
 * folded words are present (the words already say "Tarife", "Genel Tebliğ", "Karar"). `gorulen`: the day of the REAL index page of the
 * gazette (saved under `ornekler/rg-fihrist-*.htm`) on which the title was read; a family without it was not found in the days read.
 * `kaynak`: the tariff source of hesapDayanaklari.mjs whose reader reads the notice, if there is one.
 */
export const TARIFE_AILELERI = [
  { aile: "Avukatlık Asgari Ücret Tarifesi", neAnlama: "Vekâlet ücreti hesapları yeni tarifeyi bekliyor", sozcukler: ["avukatlik", "asgari", "ucret", "tarifesi"], tablolar: ["aaut-maktu", "aaut-dilim", "aaut"], gorulen: "2025-11-04" }, // yil-izinli: the day of the real index page the title was read on (evidence, not logic)
  { aile: "Arabuluculuk Asgari Ücret Tarifesi", neAnlama: "Arabuluculuk ücreti hesapları yeni tarifeyi bekliyor", sozcukler: ["arabuluculuk", "asgari", "ucret", "tarifesi"], tablolar: ["arabuluculuk", "arabuluculuk-dilim"], kaynak: "belge-arabuluculuk", gorulen: "2025-12-26" }, // yil-izinli: the day of the real index page the title was read on (evidence, not logic)
  { aile: "Bilirkişilik Asgari Ücret Tarifesi", neAnlama: "Bilirkişi ücreti hesapları yeni tarifeyi bekliyor", sozcukler: ["bilirkisilik", "asgari", "ucret", "tarifesi"], tablolar: ["bilirkisi"], kaynak: "belge-bilirkisi", gorulen: "2025-12-26" }, // yil-izinli: the day of the real index page the title was read on (evidence, not logic)
  { aile: "Tanıklık Ücret Tarifesi", neAnlama: "Tanıklık ücret tarifesi yayımlandı (CMK m.61); hukuk davalarında uygulanacak tutarı avukat onaylar", sozcukler: ["taniklik", "ucret", "tarifesi"], tablolar: ["tanik-ucreti"], kaynak: "belge-tanik", gorulen: "2025-12-26" }, // yil-izinli: the day of the real index page the title was read on (evidence, not logic)
  { aile: "Harçlar Kanunu Genel Tebliği", neAnlama: "Harç hesapları yeni tutarları bekliyor", sozcukler: ["harclar", "kanunu", "genel", "tebligi"], tablolar: ["harclar", "icra-harclari", "tapu-harci"], gorulen: "2025-12-31" }, // yil-izinli: the day of the real index page the title was read on (evidence, not logic)
  { aile: "Damga Vergisi Kanunu Genel Tebliği", neAnlama: "Damga vergisi hesapları yeni tutarları bekliyor", sozcukler: ["damga", "vergisi", "kanunu", "genel", "tebligi"], tablolar: ["damga-vergisi"], kaynak: "belge-damga", gorulen: "2025-12-31" }, // yil-izinli: the day of the real index page the title was read on (evidence, not logic)
  { aile: "Maktu Damga Vergisi ve Harç Tutarları Kararı", neAnlama: "Damga vergisi ve harç tutarları yeniden belirlendi; hesaplar yeni tutarları bekliyor", sozcukler: ["maktu", "damga", "vergisi", "harc", "tutarlarinin", "yeniden", "belirlenmesi"], tablolar: ["damga-vergisi", "harclar"], gorulen: "2025-12-31" }, // yil-izinli: the day of the real index page the title was read on (evidence, not logic)
  { aile: "Veraset ve İntikal Vergisi Kanunu Genel Tebliği", neAnlama: "Veraset ve intikal vergisi hesapları yeni tarifeyi bekliyor", sozcukler: ["veraset", "intikal", "vergisi", "kanunu", "genel", "tebligi"], tablolar: ["veraset-tarifesi"], kaynak: "belge-veraset", gorulen: "2025-12-31" }, // yil-izinli: the day of the real index page the title was read on (evidence, not logic)
  { aile: "Türk Patent ve Marka Kurumu Ücret Tarifesi", neAnlama: "Marka ve patent ücreti hesapları yeni tarifeyi bekliyor", sozcukler: ["turk", "patent", "marka", "kurumunca", "ucret", "tarifesine", "teblig"], tablolar: ["sinai-mulkiyet-ucretleri"], gorulen: "2025-12-31" }, // yil-izinli: the day of the real index page the title was read on (evidence, not logic)
  // a review item only: the figures of the income-tax tariff come from the GİB reader
  { aile: "Gelir Vergisi Genel Tebliği", neAnlama: "Gelir vergisi hesapları yeni tebliğe göre gözden geçirilmeli", sozcukler: ["gelir", "vergisi", "genel", "tebligi"], tablolar: [], gorulen: "2025-12-31" }, // yil-izinli: the day of the real index page the title was read on (evidence, not logic)
  // not found in the days read (04.11.2025, 26.12.2025, 30.12.2025, 31.12.2025 with its Mükerrer 5)
  { aile: "Gider Avansı Tarifesi", neAnlama: "Gider avansı hesapları yeni tarifeyi bekliyor", sozcukler: ["gider", "avansi", "tarifesi"], tablolar: ["gider-avansi"] },
];
const sozcukler = (b) => new Set(norm(b).split(/[^a-z0-9]+/).filter(Boolean));
/** The families a title announces (usually none or one). */
export function tarifeAilesi(baslik) {
  const k = sozcukler(baslik);
  return TARIFE_AILELERI.filter((f) => f.sozcukler.every((w) => k.has(w)));
}

/** A watched law named in a title: its number ("4857 sayılı") or all the words of its name (`kanunlar`: `[{ no, ad }]`). */
function kanunEsle(baslik, kanunlar) {
  const k = sozcukler(baslik), duz = norm(baslik);
  // a communiqué, regulation or decision about a law is not a change of the law itself
  if ([...k].some((t) => /^(teblig|yonetmelik|karar|genelge)/.test(t))) return null;
  for (const y of kanunlar) {
    if (new RegExp(`\\b${y.no} sayili`).test(duz)) return y;
    const adlar = [...sozcukler(y.ad)].filter((w) => !["ve", "hakkinda"].includes(w));
    if (adlar.length >= 2 && adlar.every((w) => (w.startsWith("kanun") ? [...k].some((t) => t.startsWith("kanun")) : k.has(w)))) return y;
  }
  return null;
}

export function gazeteEtki(html, gun, kanunlar = [], ek = "") {
  const adres = gunAdres(gun, ek),
    tarih = gun.replaceAll("-", "");
  const maddeler = new Set();
  const ilanlar = new Map();
  for (const a of html.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let url;
    try {
      url = new URL(a[1], adres);
    } catch {
      continue;
    }
    if (url.origin !== new URL(adres).origin || !url.pathname.startsWith(new URL(adres).pathname.slice(0, -4)))
      continue;
    if (!new RegExp(tarih + "(?:M[0-9]+)?[-.]", "i").test(url.pathname) || url.href === adres) continue;
    const baslik = sade(a[2]);
    if (baslik.length >= 8) maddeler.add(baslik);
    // the address is the link the index itself gives, never a guess; one announcement per day and address
    const aileler = baslik.length >= 8 ? tarifeAilesi(baslik) : [];
    const duzBaslik = baslik.replace(/^[–—-]+\s*/, ""); // the index puts a dash before each entry
    for (const f of aileler) ilanlar.set(gun + "|" + url.href, { gun, aile: f.aile, baslik: duzBaslik, adres: url.href });
    // a law the calculators and deadlines rest on (20-S-06); a tariff notice is not also a law item
    const y = baslik.length >= 8 && !aileler.length ? kanunEsle(baslik, kanunlar) : null;
    if (y) ilanlar.set(gun + "|" + url.href, { gun, tur: "kanun", aile: "Kanun", kanun: y.ad, baslik: duzBaslik, adres: url.href });
  }
  const govde = sade(html);
  // A late extraordinary issue may only be announced in the day's footer.
  for (const m of govde.matchAll(/[^.]{0,100}mükerrer sayılı Resm[îi] Gazete[^.]{0,240}/giu)) maddeler.add(m[0].trim());
  if (!maddeler.size) return null;
  const pasaj = [...maddeler].join("\n");
  if (pasaj.length > 65000) return null;
  const metin = norm(pasaj),
    genel = /bazi kanunlar|anayasa mahkemesi|mukerrer/.test(metin);
  const gruplarEtki = Object.keys(gruplar).filter((g) => genel || gruplar[g].test(metin));
  return {
    pasaj,
    gruplar: gruplarEtki,
    ...(ilanlar.size ? { ilanlar: [...ilanlar.values()] } : {}),
    adres,
    surum: createHash("sha256")
      .update(adres + "\n" + pasaj)
      .digest("hex"),
  };
}

/** The bytes of one index page (at most 2 MB); anything but 200 is an error for the caller to decide on. */
async function sayfaBayti(adres, getir) {
  const yanit = await getir(adres, { signal: AbortSignal.timeout(10000), redirect: "error" });
  if (yanit.status !== 200 || !yanit.body) throw Error("Gazete alınamadı");
  const okuyucu = yanit.body.getReader(),
    parcalar = [];
  let toplam = 0;
  try {
    for (;;) {
      const { done, value } = await okuyucu.read();
      if (done) break;
      toplam += value.length;
      if (toplam > 2000000) {
        await okuyucu.cancel();
        throw Error("Gazete boyutu");
      }
      parcalar.push(value);
    }
  } finally {
    okuyucu.releaseLock();
  }
  return Buffer.concat(parcalar);
}
const cozHtml = (bayt) => new TextDecoder(/windows-1254|iso-8859-9/i.test(bayt.subarray(0, 2000).toString("latin1")) ? "windows-1254" : "utf-8").decode(bayt);

async function gunuOku(gun, getir, kanunlar) {
  const html = cozHtml(await sayfaBayti(gunAdres(gun), getir));
  const etki = gazeteEtki(html, gun, kanunlar);
  if (!etki) throw Error("Fihrist okunamadı");
  // 20-S-07: the Mükerrer pages of the day (the year-end communiqués are there): those the index itself links, and M1, M2… until the
  // first that does not exist. A missing or unreadable one is skipped, never an error.
  const tarih = gun.replaceAll("-", "");
  const baglanan = new Set([...html.matchAll(new RegExp(`/eskiler/\\d{4}/\\d{2}/${tarih}M(\\d{1,2})\\.htm`, "gi"))].map((m) => Number(m[1])));
  const okunan = new Set();
  const oku = async (n) => {
    okunan.add(n);
    try {
      return gazeteEtki(cozHtml(await sayfaBayti(gunAdres(gun, "M" + n), getir)), gun, kanunlar, "M" + n);
    } catch {
      return null;
    }
  };
  const ilanlar = new Map((etki.ilanlar ?? []).map((i) => [i.gun + "|" + i.adres, i]));
  const ekle = (m) => { for (const i of m?.ilanlar ?? []) ilanlar.set(i.gun + "|" + i.adres, i); };
  for (let n = 1; n <= 8; n++) {
    const m = await oku(n);
    if (!m && !baglanan.has(n)) break;
    ekle(m);
  }
  for (const n of [...baglanan].filter((x) => x <= 12 && !okunan.has(x))) ekle(await oku(n));
  if (ilanlar.size) etki.ilanlar = [...ilanlar.values()];
  return etki;
}

/** Keep unread issues and failures. Re-read yesterday for later supplements; catch up missed days in bounded batches. */
export async function hesapGazeteleri(
  once,
  getir,
  bugun = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date()),
  kanunlar = [],
) {
  const eski = Object.fromEntries(Object.entries(once).filter(([k]) => /^rg-\d{4}-\d{2}-\d{2}$/.test(k)));
  const gunler = Object.keys(eski)
    .map((k) => k.slice(3))
    .sort();
  const dun = gunDegistir(bugun, -1),
    son = gunler.at(-1) ?? dun;
  const bak = new Set([dun, bugun]);
  const bas = gunler[0] ?? dun;
  // Fill holes even after a wide outage. Always check the newest issues during recovery.
  for (let gun = bas; gun <= bugun && bak.size < 7; gun = gunDegistir(gun, 1)) if (!eski["rg-" + gun]) bak.add(gun);
  for (const gun of gunler) if (eski["rg-" + gun].hata && bak.size < 10) bak.add(gun);
  const sonuc = { ...eski };
  await Promise.all(
    [...bak].map(async (gun) => {
      const tablo = "rg-" + gun,
        kayit = eski[tablo] ?? { tablo, adres: gunAdres(gun), kabul: "" };
      try {
        sonuc[tablo] = { ...kayit, ...(await gunuOku(gun, getir, kanunlar)), hata: false };
      } catch {
        sonuc[tablo] = { ...kayit, hata: true };
      }
    }),
  );
  // Keep a contiguous recent window to backfill; only acknowledged, unchanged older snapshots expire.
  const sinir = gunDegistir(bugun, -45);
  const gaps = gunDegistir(son, 1) < dun || [...bak].some((g) => g < dun);
  if (!gaps)
    for (const k of Object.keys(sonuc).sort()) {
      const v = sonuc[k];
      if (k.slice(3) >= sinir || v.hata || v.acikIs || v.kabul !== v.pasaj) break;
      delete sonuc[k];
    }
  return sonuc;
}
