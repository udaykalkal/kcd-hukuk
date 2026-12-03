import type { Deger } from "../cekirdek/kayit";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { SheetsPlug } from "../google/sheets";
import { BAGLANTI_SEKME_AD, KLASOR_SUTUN } from "../sema/baglanti";

/** The role of the office's template folder in the connection file's KLASÖRLER tab. */
export const SABLON_ROLU = "uygulama şablonları";

const kucuk = (s: unknown): string => String(s ?? "").trim().toLocaleLowerCase("tr");
const buyuk = (s: unknown): string => String(s ?? "").trim().toLocaleUpperCase("tr");
/** How many rows of the tab are read (and fingerprinted); a write beyond them is refused, never made unguarded. */
const OKUMA_SATIRI = 200;
const sutunHarfi = (i: number): string => String.fromCharCode(65 + i);

/**
 * Maps (or forgets) the office's template folder in the connection file's KLASÖRLER tab: the one row of this role for the
 * main büro. A row there is replaced in its id and name cells, never doubled; with none, one row is added at the end.
 * `null` forgets: the id and name cells are emptied (a row without an id is ignored by every reader) and nothing is removed
 * from the sheet or from Drive. This is the program's only write to KLASÖRLER; the other roots stay hand work.
 */
export async function sablonEslemeYaz(sheets: SheetsPlug, dosya: string, buro: string, klasor: { id: string; ad: string } | null): Promise<Sonuc<void>> {
  const sekme = BAGLANTI_SEKME_AD.klasor;
  // R-21/R-42: the write carries the fingerprint of what was read here, so a row someone else changed meanwhile is never overwritten
  const okunanAralik = `${sekme}!A1:Z${OKUMA_SATIRI}`;
  const o = await sheets.oku(dosya, okunanAralik);
  if (!o.ok) return red("sablon_tablo_yok");
  const satirlar = o.deger;
  const beklenen = { araliklar: [okunanAralik], deger: [satirlar] };
  const baslik = (satirlar[0] ?? []).map(buyuk);
  // the headings (and their old spellings) are the schema's: the column of a field is found by its name there
  const sutun = (alan: string): number => {
    const t = KLASOR_SUTUN.find((x) => x.alan === alan);
    return t ? baslik.findIndex((x) => [t.baslik, ...t.takma].map(buyuk).includes(x)) : -1;
  };
  const rol = sutun("rol");
  const buroS = sutun("buro");
  const id = sutun("klasor");
  const ad = sutun("ad");
  const yazma = sutun("yazma");
  if (rol < 0 || buroS < 0 || id < 0) return red("sablon_tablo_yok");
  const i = satirlar.findIndex((r, n) => n > 0 && kucuk(r[rol]) === kucuk(SABLON_ROLU) && kucuk(r[buroS]) === kucuk(buro));
  if (i >= 0) {
    const n = i + 1;
    const yazimlar: { aralik: string; degerler: Deger[][] }[] = [{ aralik: `${sekme}!${sutunHarfi(id)}${n}`, degerler: [[klasor?.id ?? ""]] }];
    if (ad >= 0) yazimlar.push({ aralik: `${sekme}!${sutunHarfi(ad)}${n}`, degerler: [[klasor?.ad ?? ""]] });
    if (klasor && yazma >= 0 && String(satirlar[i]?.[yazma] ?? "").trim() === "") yazimlar.push({ aralik: `${sekme}!${sutunHarfi(yazma)}${n}`, degerler: [["VAR"]] });
    return sheets.yazCok(dosya, yazimlar, beklenen);
  }
  if (!klasor) return tamam(undefined);
  // the first empty row after the last used one
  let son = 0;
  satirlar.forEach((r, n) => {
    if (r.some((h) => String(h ?? "").trim() !== "")) son = n + 1;
  });
  const n = son + 1;
  if (n > OKUMA_SATIRI) return red("sablon_tablo_yok");
  const satir: Deger[] = baslik.map(() => "");
  satir[rol] = SABLON_ROLU;
  satir[buroS] = buro;
  satir[id] = klasor.id;
  if (ad >= 0) satir[ad] = klasor.ad;
  if (yazma >= 0) satir[yazma] = "VAR";
  return sheets.yazCok(dosya, [{ aralik: `${sekme}!A${n}:${sutunHarfi(baslik.length - 1)}${n}`, degerler: [satir] }], beklenen);
}
