// The reading half of the ONE-TIME import (araclar/ice-aktar.mjs): one workbook from Google Sheets, as the store keeps
// it. Only GET requests. Never part of the page or of the service.

const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";
/** The tab list: the fields the program asked for when it read the sheets itself. */
export const BILGI_ALANLARI = "properties.title,properties.locale,properties.timeZone,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))";
/** The dressing of the tabs: frozen rows, protections, validations, number formats, the program's own marks. */
export const YAPI_ALANLARI = "developerMetadata,sheets(properties,protectedRanges,developerMetadata,data(rowData(values(dataValidation,userEnteredFormat.numberFormat))))";

const bosYapi = () => ({ donuk: 0, korumalar: [], dogrulama: {}, bicim: {}, meta: {} });

function dikdortgen(v) {
  if (!Array.isArray(v)) return [];
  return v.map((satir) => (Array.isArray(satir) ? satir.map((h) => (h === undefined || h === null ? "" : h)) : []));
}

/** Turns the service's description of a spreadsheet (the `yapi` fields) into the stored dressing of each tab. Pure. */
export function yapiCoz(g) {
  const dizi = (x) => (Array.isArray(x) ? x : []);
  const sayi = (x, yedek = 0) => (typeof x === "number" ? x : yedek);
  const metaToplu = (x) => {
    const o = {};
    for (const m of dizi(x)) if (typeof m?.metadataKey === "string") o[m.metadataKey] = typeof m.metadataValue === "string" ? m.metadataValue : "";
    return o;
  };
  const sekmeler = {};
  for (const sh of dizi(g?.sheets)) {
    const ozellik = sh.properties ?? {};
    const hucreler = dizi(dizi(dizi(sh.data)[0]?.rowData)[0]?.values);
    const y = bosYapi();
    y.donuk = sayi(ozellik.gridProperties?.frozenRowCount);
    hucreler.forEach((h, i) => {
      const v = h?.dataValidation;
      if (v) y.dogrulama[i] = { liste: [], sert: v.strict === true, tur: v.condition?.type === "ONE_OF_LIST" ? "liste" : "diger" };
      const f = h?.userEnteredFormat?.numberFormat;
      if (f && typeof f.pattern === "string") y.bicim[i] = f.pattern;
    });
    y.korumalar = dizi(sh.protectedRanges).map((r) => ({
      aciklama: typeof r.description === "string" ? r.description : "",
      yalnizUyari: r.warningOnly === true,
      baslangicSutun: sayi(r.range?.startColumnIndex),
      bitisSutun: sayi(r.range?.endColumnIndex, sayi(r.range?.startColumnIndex) + 1),
    }));
    y.meta = metaToplu(sh.developerMetadata);
    sekmeler[sayi(ozellik.sheetId)] = y;
  }
  return { meta: metaToplu(g?.developerMetadata), sekmeler };
}

/**
 * One workbook → `{ ok: true, kitap }` or `{ ok: false, kod }`: the tab list, every tab's cells in one batched read with
 * no render options (the formatted text, as the lawyer sees it), then the dressing.
 */
export async function sheetsKitabiOku({ getir, jeton, dosya }) {
  const iste = async (adres) => {
    let y;
    try {
      y = await getir(adres, { headers: { authorization: `Bearer ${jeton}` } });
    } catch {
      throw { kod: "baglanti_yok" };
    }
    if (y.status === 200) return y.json();
    throw { kod: y.status === 401 ? "giris_yok" : y.status === 429 ? "kota" : y.status === 403 || y.status === 404 ? "kopya_okunamadi" : "baglanti_yok" };
  };
  try {
    const kok = `${SHEETS}/${encodeURIComponent(dosya)}`;
    const b = await iste(`${kok}?fields=${encodeURIComponent(BILGI_ALANLARI)}`);
    if (!Array.isArray(b?.sheets)) throw { kod: "baglanti_yok" };
    const sekmeler = b.sheets.map((x, sira) => ({ sekmeId: x.properties?.sheetId ?? 0, ad: x.properties?.title ?? "", sira, satir: x.properties?.gridProperties?.rowCount ?? 0, sutun: x.properties?.gridProperties?.columnCount ?? 0 }));
    if (sekmeler.length === 0) throw { kod: "kopya_okunamadi" };
    const araliklar = sekmeler.map((s) => `'${s.ad.replace(/'/g, "''")}'`);
    const v = await iste(`${kok}/values:batchGet?${araliklar.map((a) => `ranges=${encodeURIComponent(a)}`).join("&")}`);
    if (!Array.isArray(v?.valueRanges) || v.valueRanges.length !== sekmeler.length) throw { kod: "baglanti_yok" };
    const yapiAraliklari = araliklar.map((a) => `${a}!A2:BZ2`);
    const g = await iste(`${kok}?includeGridData=true&fields=${encodeURIComponent(YAPI_ALANLARI)}&${yapiAraliklari.map((a) => `ranges=${encodeURIComponent(a)}`).join("&")}`);
    const giyim = yapiCoz(g);
    return {
      ok: true,
      kitap: {
        ad: b.properties?.title ?? "",
        locale: b.properties?.locale ?? "tr_TR",
        saatDilimi: b.properties?.timeZone ?? "Europe/Istanbul",
        meta: giyim.meta,
        sekmeler: sekmeler.map((s, i) => ({ ...s, hucre: dikdortgen(v.valueRanges[i].values), yapi: giyim.sekmeler[s.sekmeId] ?? bosYapi() })),
      },
    };
  } catch (e) {
    if (e && typeof e.kod === "string") return { ok: false, kod: e.kod };
    throw e;
  }
}
