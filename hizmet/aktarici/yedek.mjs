// The backup workbook (docs/VERITABANI.md §8.5): a new, dated, readable Google Sheets workbook in the office's backup folder
// ("9- KCDAI / Yedekler"), one tab per tab of the database, plain text cells. It is for people and for recovery; the program never
// reads it.
//
// SAFETY: nothing here deletes, renames or overwrites anything. A workbook of the same name already in the folder means tonight's
// backup exists and is left alone. Old backups are never touched (keeping 30 daily and 12 monthly is for a person to do). Cells go in
// as RAW text, so a cell that starts with "=" stays text.

const DRIVE = "https://www.googleapis.com/drive/v3";
const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";
const SHEET_MIME = "application/vnd.google-apps.spreadsheet";
const KLASOR_KIMLIK = /^[A-Za-z0-9_-]{10,}$/;
/** Google's limit is 10 million cells in a workbook; stay under it. */
export const HUCRE_SINIRI = 9_000_000;
export const BASLIK_SINIRI = 100;
const PARTI_SATIR = 2000;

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

/**
 * Writes tonight's backup. `c.dosyalar` is the environment as the tab store holds it in memory. Returns `{ ok, ad, id, zatenVar,
 * sekme, hucre }`; a failure throws `{ yedek: { kod } }` after at most the empty workbook was made.
 */
export async function yedekYaz({ getir, jeton, klasorId, dosyalar, zaman }) {
  if (!KLASOR_KIMLIK.test(String(klasorId ?? ""))) throw at("yedek_klasoru_yok");
  const t = await jeton();
  if (!t) throw at("giris_yok");
  const sekmeler = yedekSekmeleri(dosyalar);
  if (sekmeler.length === 0) throw at("yedek_bos");
  if (hucreSayisi(sekmeler) > HUCRE_SINIRI) throw at("yedek_cok_buyuk");
  const ad = yedekAdi(zaman);

  const iste = async (adres, yontem, govde) => {
    let y;
    try {
      y = await getir(adres, { method: yontem, headers: { authorization: `Bearer ${t}`, ...(govde ? { "content-type": "application/json" } : {}) }, ...(govde ? { body: JSON.stringify(govde) } : {}) });
    } catch {
      throw at("baglanti_yok");
    }
    if (y.status === 200) return y.json();
    throw at(y.status === 401 ? "giris_yok" : y.status === 429 ? "kota" : y.status === 404 ? "yedek_klasoru_yok" : y.status === 403 ? "yedek_yazilamadi" : "baglanti_yok");
  };

  const q = `name = '${ad.replace(/'/g, "\\'")}' and '${klasorId}' in parents and trashed = false`;
  const var_ = await iste(`${DRIVE}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`, "GET");
  const eski = Array.isArray(var_?.files) ? var_.files[0] : undefined;
  if (eski) return { ok: true, ad, id: eski.id, zatenVar: true, sekme: sekmeler.length, hucre: hucreSayisi(sekmeler) };

  const yeni = await iste(`${DRIVE}/files?supportsAllDrives=true&fields=id`, "POST", { name: ad, mimeType: SHEET_MIME, parents: [klasorId] });
  if (typeof yeni?.id !== "string") throw at("baglanti_yok");
  const kok = `${SHEETS}/${encodeURIComponent(yeni.id)}`;
  const b = await iste(`${kok}?fields=sheets.properties.sheetId`, "GET");
  const ilk = b?.sheets?.[0]?.properties?.sheetId;
  if (typeof ilk !== "number") throw at("baglanti_yok");
  await iste(`${kok}:batchUpdate`, "POST", {
    requests: [
      { updateSheetProperties: { properties: { sheetId: ilk, title: sekmeler[0].ad }, fields: "title" } },
      ...sekmeler.slice(1).map((s) => ({ addSheet: { properties: { title: s.ad } } })),
    ],
  });
  for (const s of sekmeler) {
    for (let bas = 0; bas < s.satirlar.length; bas += PARTI_SATIR) {
      const dilim = s.satirlar.slice(bas, bas + PARTI_SATIR);
      const aralik = `'${s.ad.replace(/'/g, "''")}'!A${bas + 1}`;
      await iste(`${kok}/values:batchUpdate`, "POST", { valueInputOption: "RAW", data: [{ range: aralik, majorDimension: "ROWS", values: dilim }] });
    }
  }
  return { ok: true, ad, id: yeni.id, zatenVar: false, sekme: sekmeler.length, hucre: hucreSayisi(sekmeler) };
}
