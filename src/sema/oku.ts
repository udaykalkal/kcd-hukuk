import { hucreBos } from "../cekirdek/metin";
import { baslikEsle, type AlanBaslik } from "./baslik";

export interface TabloOkuma {
  satirlar: Record<string, string>[];
  eksik: string[];
  bilinmeyen: number[];
}

export type TabloSonuc = { ok: true; deger: TabloOkuma } | { ok: false; neden: "yinelenen"; baslik: string };

/** Read data rows by heading. An unknown column is kept out of the record and never written. */
export function tabloOku(baslik: readonly string[], satirlar: readonly (readonly string[])[], alanlar: readonly AlanBaslik[]): TabloSonuc {
  const es = baslikEsle(baslik, alanlar);
  if (!es.ok) return es;
  const bulunan = new Set(es.eslesen.map((e) => e.alan));
  const eksik = alanlar.map((a) => a.alan).filter((a) => !bulunan.has(a));
  const okunan: Record<string, string>[] = [];
  for (const satir of satirlar) {
    const deger: Record<string, string> = {};
    let dolu = false;
    for (const e of es.eslesen) {
      const hucre = (satir[e.sutun] ?? "").trim();
      if (!hucreBos(hucre)) dolu = true;
      deger[e.alan] = hucreBos(hucre) ? "" : hucre;
    }
    if (dolu) okunan.push(deger);
  }
  return { ok: true, deger: { satirlar: okunan, eksik, bilinmeyen: es.bilinmeyen } };
}
