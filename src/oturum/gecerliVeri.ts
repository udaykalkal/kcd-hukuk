import { gecerliCozucu } from "../alan/muvekkil/gecerli";
import { TUR } from "../sema/tur";
import type { Magaza } from "./baglan";

/**
 * The resolver of this session's müvekkil list: a number of a merged record becomes the number of the record it went into
 * (`alan/muvekkil/gecerli.ts`). Every reader that attributes a row to a müvekkil at read time asks it, so rows the merge could not
 * rewrite (the live masraf ledger, past hearing tabs) count under the surviving record.
 */
export function muvekkilCozucu(m: Magaza): (no: string) => string {
  const kayitlar = m.dosyalar.muvekkil?.tablolar.filter((t) => t.sekme.tur === TUR.muvekkil && t.okuma && t.hata === null).flatMap((t) => t.okuma?.kayitlar ?? []) ?? [];
  return gecerliCozucu(kayitlar.map((k) => ({ kayitNo: k.kayitNo, durum: (k.alanlar.durum?.ham ?? "").trim(), not: k.alanlar.not?.ham ?? "" })));
}
