import type { DosyaTur } from "../../../alan/dosya/sorgular";
import type { YeniOn } from "../../app/yeniBaglam";

/** What usually follows a file: mediation → lawsuit → enforcement; investigation → criminal case. The person may change it. */
const SONRAKI: Record<DosyaTur, DosyaTur> = { arabuluculuk: "dava", dava: "icra", icra: "dava", sorusturma: "dava" };

/** "Devam dosyası aç": the new file's form starts with what stays the same. */
export function devamBilgisi(tur: DosyaTur, satir: Readonly<Record<string, string>>, muvekkilNo: string): YeniOn {
  const { karsi, sorumlu, kayit } = satir;
  return { tur: SONRAKI[tur], ...(muvekkilNo ? { muvekkil: muvekkilNo } : {}), ...(karsi ? { karsi } : {}), ...(sorumlu ? { sorumlu } : {}), devam: kayit ?? "" };
}
