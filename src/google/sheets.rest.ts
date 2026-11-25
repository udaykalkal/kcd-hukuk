import type { Deger } from "../cekirdek/kayit";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { Getir, GetirYanit } from "./oauth";
import { beklenenBaslik } from "./beklenen";
import { yapiCoz, type Beklenen, type DosyaBilgi, type SheetsPlug } from "./sheets";

const TABAN = "https://sheets.googleapis.com/v4/spreadsheets";

type Jetonlu = () => Promise<Sonuc<string>>;

/**
 * The Sheets plug for the local page: Google's REST API with the signed-in person's token. A cell written as the
 * lawyer reads it ("250.000,00", "22.11.2026") goes in as typed text, parsed like the Sheets screen does (Y-28).
 */
export function sheetsRest(jeton: Jetonlu, getir: Getir, taban: string = TABAN): SheetsPlug {
  async function cagir(yontem: string, adres: string, govde?: unknown, ek: Record<string, string> = {}): Promise<Sonuc<unknown>> {
    const t = await jeton();
    if (!t.ok) return t;
    let y: GetirYanit;
    try {
      y = await getir(adres, {
        method: yontem,
        headers: { authorization: `Bearer ${t.deger}`, ...ek, ...(govde === undefined ? {} : { "content-type": "application/json" }) },
        ...(govde === undefined ? {} : { body: JSON.stringify(govde) }),
      });
    } catch {
      return red("baglanti_yok");
    }
    let g: unknown = null;
    try {
      g = await y.json();
    } catch {
      /* an empty body is fine for a write */
    }
    if (y.status >= 200 && y.status < 300) return tamam(g);
    if (y.status === 401) return red("giris_yok");
    if (y.status === 409 && (g as { kod?: string } | null)?.kod === "cakisma") return red("cakisma");
    const ileti = (g as { error?: { message?: string; status?: string } } | null)?.error;
    if (y.status === 429 || /rate.?limit|quota/i.test(`${ileti?.message ?? ""} ${ileti?.status ?? ""}`)) return red("kota");
    if (y.status === 400 && /unable to parse range|not found/i.test(ileti?.message ?? "")) return red("aralik_gecersiz", { aralik: ileti?.message ?? "" });
    return red("baglanti_yok");
  }

  const yol = (dosya: string) => `${taban}/${encodeURIComponent(dosya)}`;

  return {
    async oku(dosya, aralik) {
      const s = await cagir("get", `${yol(dosya)}/values/${encodeURIComponent(aralik)}`);
      if (!s.ok) return s;
      const v = (s.deger as { values?: unknown } | null)?.values;
      if (v === undefined) return tamam([]);
      if (!Array.isArray(v)) return red("baglanti_yok");
      return tamam(v.map((r) => (Array.isArray(r) ? r.map((h) => (h === null || h === undefined ? "" : (h as Deger))) : [])));
    },

    async okuCok(dosya, araliklar) {
      if (araliklar.length === 0) return tamam([]);
      const q = araliklar.map((a) => `ranges=${encodeURIComponent(a)}`).join("&");
      const s = await cagir("get", `${yol(dosya)}/values:batchGet?${q}`);
      if (!s.ok) return s;
      const v = (s.deger as { valueRanges?: { values?: unknown }[] } | null)?.valueRanges;
      if (!Array.isArray(v) || v.length !== araliklar.length) return red("baglanti_yok");
      return tamam(v.map((x) => (Array.isArray(x.values) ? x.values.map((r) => (Array.isArray(r) ? r.map((h) => (h === null || h === undefined ? "" : (h as Deger))) : [])) : [])));
    },

    async yaz(dosya, aralik, degerler) {
      const s = await cagir("put", `${yol(dosya)}/values/${encodeURIComponent(aralik)}?valueInputOption=USER_ENTERED`, {
        range: aralik,
        values: degerler,
      });
      return s.ok ? tamam(undefined) : s;
    },

    async yazCok(dosya, yazimlar, beklenen?: Beklenen) {
      if (yazimlar.length === 0) return tamam(undefined);
      const b = beklenen ? beklenenBaslik(beklenen.araliklar, beklenen.deger) : null;
      const s = await cagir(
        "post",
        `${yol(dosya)}/values:batchUpdate`,
        {
          valueInputOption: "USER_ENTERED",
          data: yazimlar.map((y) => ({ range: y.aralik, values: y.degerler })),
        },
        b ? { "x-kcd-beklenen": b } : {},
      );
      return s.ok ? tamam(undefined) : s;
    },

    async bilgi(dosya) {
      const alan = encodeURIComponent("properties.title,properties.locale,properties.timeZone,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))");
      const s = await cagir("get", `${yol(dosya)}?fields=${alan}`);
      if (!s.ok) return s;
      const g = s.deger as { properties?: { title?: string; locale?: string; timeZone?: string }; sheets?: { properties?: { sheetId?: number; title?: string; gridProperties?: { rowCount?: number; columnCount?: number } } }[] } | null;
      if (!g || !Array.isArray(g.sheets)) return red("baglanti_yok");
      const b: DosyaBilgi = {
        ad: g.properties?.title ?? "",
        ...(g.properties?.locale ? { locale: g.properties.locale } : {}),
        ...(g.properties?.timeZone ? { saatDilimi: g.properties.timeZone } : {}),
        sekmeler: g.sheets.map((x) => ({
          sekmeId: x.properties?.sheetId ?? 0,
          ad: x.properties?.title ?? "",
          satir: x.properties?.gridProperties?.rowCount ?? 0,
          sutun: x.properties?.gridProperties?.columnCount ?? 0,
        })),
      };
      return tamam(b);
    },

    async yapi(dosya) {
      const adlar = await cagir("get", `${yol(dosya)}?fields=${encodeURIComponent("sheets.properties.title")}`);
      if (!adlar.ok) return adlar;
      const liste = ((adlar.deger as { sheets?: { properties?: { title?: string } }[] } | null)?.sheets ?? []).map((x) => `'${(x.properties?.title ?? "").replace(/'/g, "''")}'!A2:BZ2`);
      const alan = encodeURIComponent("developerMetadata,sheets(properties,protectedRanges,developerMetadata,data(rowData(values(dataValidation,userEnteredFormat.numberFormat))))");
      const q = liste.map((a) => `ranges=${encodeURIComponent(a)}`).join("&");
      const s = await cagir("get", `${yol(dosya)}?includeGridData=true&fields=${alan}${q ? `&${q}` : ""}`);
      return s.ok ? tamam(yapiCoz(s.deger)) : s;
    },

    async duzenle(dosya, istekler) {
      const s = await cagir("post", `${yol(dosya)}:batchUpdate`, { requests: istekler });
      return s.ok ? tamam(undefined) : s;
    },
  };
}
