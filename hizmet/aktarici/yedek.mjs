// The backup workbook (docs/VERITABANI.md §8.5): a new, dated, readable Google Sheets workbook in the office's backup folder
// ("9- KCDAI / Yedekler"), one tab per tab of the database, plain text cells. It is for people and for recovery; the program never
// reads it.
//
// Google allows 60 write requests a minute per user, so the whole backup is a handful of requests: one batchUpdate makes every tab
// (sized to its data), then `values:batchUpdate` carries many ranges per request, split only by size. A finished backup carries
// the marker `kcdYedekTamam` (developer metadata on the spreadsheet), written LAST. A same-named workbook without the marker is a
// partial run and is completed in place: missing tabs are added, empty tabs are filled, a tab that holds anything is never written.
//
// SAFETY: nothing here deletes or overwrites anything; the only rename is the empty first tab of the workbook this very run made.
// Old backups are never touched (keeping 30 daily and 12 monthly is for a person to do). Cells go in as RAW text, so a cell that
// starts with "=" stays text.

const DRIVE = "https://www.googleapis.com/drive/v3";
const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";
const SHEET_MIME = "application/vnd.google-apps.spreadsheet";
const KLASOR_KIMLIK = /^[A-Za-z0-9_-]{10,}$/;
/** Google's limit is 10 million cells in a workbook; stay under it. */
export const HUCRE_SINIRI = 9_000_000;
export const BASLIK_SINIRI = 100;
export const ISARET = "kcdYedekTamam";
const ARALIK_SINIRI = 200;
const ISTEK_BAYT = 6_000_000;
const PARCA_BAYT = 2_000_000;
const BEKLEME_TOPLAM = 240_000;
const BEKLEME_ADIM = [15_000, 30_000, 60_000];
const KONTROL_PARTI = 30;

const at = (kod, ek = {}) => Object.assign(new Error(kod), { yedek: { kod, ...ek } });

/** `KCD Yedek 2026-11-25`: the day in Istanbul, so one workbook per night. */
export function yedekAdi(zaman) {
  const g = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(zaman);
  return `KCD Yedek ${g}`;
}

/** One tab per tab of the database: "<workbook> · <tab>", at most 100 characters, never two the same. Empty rows at the end are dropped. */
export function yedekSekmeleri(dosyalar) {
  const kullanilan = new Set();
  const cikti = [];
  for (const [, d] of dosyalar) {
    for (const s of d.sekmeler) {
      let ad = `${d.ad || "Tablo"} · ${s.ad}`.slice(0, BASLIK_SINIRI);
      for (let n = 2; kullanilan.has(ad.toLowerCase()); n++) ad = `${ad.slice(0, BASLIK_SINIRI - String(n).length - 1)}~${n}`;
      kullanilan.add(ad.toLowerCase());
      const satirlar = s.hucre.map((r) => r.map((x) => (x === null || x === undefined ? "" : String(x))));
      while (satirlar.length > 0 && satirlar[satirlar.length - 1].every((x) => x === "")) satirlar.pop();
      cikti.push({ ad, satirlar });
    }
  }
  return cikti;
}

const hucreSayisi = (sekmeler) => sekmeler.reduce((t, s) => t + s.satirlar.reduce((u, r) => u + r.length, 0), 0);
const ac = (ad) => `'${ad.replace(/'/g, "''")}'`;
const boyut = (s) => ({ rowCount: Math.max(1, s.satirlar.length), columnCount: Math.max(1, ...s.satirlar.map((r) => r.length)) });
const uyku = (ms) => new Promise((coz) => setTimeout(coz, ms));

/** The rows of the tabs to write, cut into pieces of about 2 MB, packed into requests of under ~6 MB and 200 ranges. */
function istekler(yazilacak) {
  const parcalar = [];
  yazilacak.forEach((s, n) => {
    let bas = 0;
    let bayt = 0;
    for (let i = 0; i <= s.satirlar.length; i++) {
      if (i === s.satirlar.length || (bayt > PARCA_BAYT && i > bas)) {
        if (i > bas) parcalar.push({ n, veri: { range: `${ac(s.ad)}!A${bas + 1}`, majorDimension: "ROWS", values: s.satirlar.slice(bas, i) }, bayt });
        bas = i;
        bayt = 0;
      }
      if (i < s.satirlar.length) bayt += JSON.stringify(s.satirlar[i]).length + 1;
    }
  });
  const gruplar = [];
  let grup = [];
  let toplam = 0;
  for (const p of parcalar) {
    if (grup.length > 0 && (grup.length >= ARALIK_SINIRI || toplam + p.bayt > ISTEK_BAYT)) {
      gruplar.push(grup);
      grup = [];
      toplam = 0;
    }
    grup.push(p);
    toplam += p.bayt;
  }
  if (grup.length > 0) gruplar.push(grup);
  return gruplar;
}

/**
 * Writes tonight's backup. `c.dosyalar` is the environment as the tab store holds it in memory. Returns `{ ok, ad, dosyaId,
 * tamamlandi, sekme, satir, istek }`; a failure throws `{ yedek: { kod, sekme, istek } }` and leaves a workbook that the next run
 * completes. `bekle(ms)` is the wait between retries (tests pass a no-op).
 */
export async function yedekYaz({ getir, jeton, klasorId, dosyalar, zaman, bekle = uyku }) {
  if (!KLASOR_KIMLIK.test(String(klasorId ?? ""))) throw at("yedek_klasoru_yok");
  const t = await jeton();
  if (!t) throw at("giris_yok");
  const sekmeler = yedekSekmeleri(dosyalar);
  if (sekmeler.length === 0) throw at("yedek_bos");
  if (hucreSayisi(sekmeler) > HUCRE_SINIRI) throw at("yedek_cok_buyuk");
  const ad = yedekAdi(zaman);
  const satir = sekmeler.reduce((n, s) => n + s.satirlar.length, 0);

  const say = { istek: 0, sekme: 0 };
  const hata = (kod) => at(kod, { istek: say.istek, sekme: say.sekme });
  const iste = async (adres, yontem, govde) => {
    let beklenen = 0;
    for (let deneme = 0; ; deneme++) {
      let y;
      say.istek++;
      try {
        y = await getir(adres, { method: yontem, headers: { authorization: `Bearer ${t}`, ...(govde ? { "content-type": "application/json" } : {}) }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
      } catch {
        throw hata("baglanti_yok");
      }
      if (y.status === 200) return y.json();
      if (y.status === 429 || y.status >= 500) {
        const istenen = Number(y.headers?.get?.("retry-after"));
        const ms = Number.isFinite(istenen) && istenen > 0 ? istenen * 1000 : BEKLEME_ADIM[Math.min(deneme, BEKLEME_ADIM.length - 1)];
        if (beklenen + ms > BEKLEME_TOPLAM) throw hata("kota");
        beklenen += ms;
        await bekle(ms);
        continue;
      }
      throw hata(y.status === 401 ? "giris_yok" : y.status === 404 ? "yedek_klasoru_yok" : y.status === 403 ? "yedek_yazilamadi" : "baglanti_yok");
    }
  };
  const sonuc = (dosyaId) => ({ ok: true, ad, dosyaId, tamamlandi: true, sekme: sekmeler.length, satir, istek: say.istek });

  const q = `name = '${ad.replace(/'/g, "\\'")}' and '${klasorId}' in parents and trashed = false`;
  const var_ = await iste(`${DRIVE}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`, "GET");
  const eski = Array.isArray(var_?.files) ? var_.files[0] : undefined;
  let dosyaId = eski?.id;
  if (!dosyaId) {
    const yeni = await iste(`${DRIVE}/files?supportsAllDrives=true&fields=id`, "POST", { name: ad, mimeType: SHEET_MIME, parents: [klasorId] });
    if (typeof yeni?.id !== "string") throw hata("baglanti_yok");
    dosyaId = yeni.id;
  }
  const kok = `${SHEETS}/${encodeURIComponent(dosyaId)}`;
  const b = await iste(`${kok}?fields=sheets.properties(sheetId,title,gridProperties),developerMetadata`, "GET");
  if (eski && Array.isArray(b?.developerMetadata) && b.developerMetadata.some((m) => m?.metadataKey === ISARET)) return sonuc(dosyaId);
  const mevcutlar = Array.isArray(b?.sheets) ? b.sheets.map((s) => s?.properties).filter(Boolean) : [];
  if (!eski && typeof mevcutlar[0]?.sheetId !== "number") throw hata("baglanti_yok");

  // Which tabs to write: all in a workbook this run made; in a partial one only the missing and the empty ones.
  const mevcut = new Map(mevcutlar.map((p) => [String(p.title).toLowerCase(), p]));
  const yapi = [];
  const yazilacak = [];
  const kontrol = [];
  sekmeler.forEach((s, n) => {
    const p = mevcut.get(s.ad.toLowerCase());
    if (!eski && n === 0) {
      yapi.push({ updateSheetProperties: { properties: { sheetId: mevcutlar[0].sheetId, title: s.ad, gridProperties: boyut(s) }, fields: "title,gridProperties.rowCount,gridProperties.columnCount" } });
      yazilacak.push(s);
    } else if (!p) {
      yapi.push({ addSheet: { properties: { title: s.ad, gridProperties: boyut(s) } } });
      yazilacak.push(s);
    } else if (s.satirlar.length > 0) kontrol.push({ s, p });
  });
  for (let i = 0; i < kontrol.length; i += KONTROL_PARTI) {
    const dilim = kontrol.slice(i, i + KONTROL_PARTI);
    const r = await iste(`${kok}/values:batchGet?${dilim.map((k) => `ranges=${encodeURIComponent(`${ac(k.s.ad)}!A1:Z5`)}`).join("&")}`, "GET");
    dilim.forEach((k, j) => {
      const dolu = (r?.valueRanges?.[j]?.values ?? []).some((sat) => sat.some((x) => x !== "" && x !== null && x !== undefined));
      if (dolu) return;
      // an empty tab that is too small only grows; nothing is ever cut
      const g = boyut(k.s);
      const eskiG = k.p.gridProperties ?? {};
      if ((eskiG.rowCount ?? 0) < g.rowCount || (eskiG.columnCount ?? 0) < g.columnCount) {
        yapi.push({ updateSheetProperties: { properties: { sheetId: k.p.sheetId, gridProperties: { rowCount: Math.max(g.rowCount, eskiG.rowCount ?? 0), columnCount: Math.max(g.columnCount, eskiG.columnCount ?? 0) } }, fields: "gridProperties.rowCount,gridProperties.columnCount" } });
      }
      yazilacak.push(k.s);
    });
  }
  if (yapi.length > 0) await iste(`${kok}:batchUpdate`, "POST", { requests: yapi });
  const gruplar = istekler(yazilacak);
  const bekleyen = new Map();
  for (const grup of gruplar) for (const p of grup) bekleyen.set(p.n, (bekleyen.get(p.n) ?? 0) + 1);
  for (const grup of gruplar) {
    await iste(`${kok}/values:batchUpdate`, "POST", { valueInputOption: "RAW", data: grup.map((p) => p.veri) });
    for (const p of grup) {
      bekleyen.set(p.n, bekleyen.get(p.n) - 1);
      if (bekleyen.get(p.n) === 0) say.sekme++;
    }
  }
  await iste(`${kok}:batchUpdate`, "POST", { requests: [{ createDeveloperMetadata: { developerMetadata: { metadataKey: ISARET, metadataValue: zaman.toISOString(), location: { spreadsheet: true }, visibility: "DOCUMENT" } } }] });
  return sonuc(dosyaId);
}
