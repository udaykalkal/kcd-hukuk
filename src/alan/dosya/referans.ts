import { kayitAnahtari } from "../../cekirdek/kayit";
import type { AlanBaslik } from "../../sema/baslik";
import type { OkunanKayit } from "../../veri/oku";
import type { Referans } from "./depo";

/**
 * The links of the live rows of one tab: every link field (`bag:D`, `bag:M`) with the kayıt nos in it. Taken by the
 * value and not by the letter the field is declared for, because a note's KAYIT holds a dosya or a client.
 */
export function referansCikar(sekme: string, dosya: string, sekmeId: number, alanlar: readonly AlanBaslik[], kayitlar: readonly OkunanKayit[]): Referans[] {
  const baglar = alanlar.filter((a) => a.tur?.startsWith("bag:")).map((a) => a.alan);
  const cikti: Referans[] = [];
  for (const k of kayitlar) {
    for (const alan of baglar) {
      const d = k.alanlar[alan]?.deger;
      if (!Array.isArray(d) || d.length === 0) continue;
      const etiket = k.alanlar.muvekkil?.ham;
      cikti.push({ sekme, dosya, sekmeId, kayitNo: k.kayitNo, alan, numaralar: d.map((x) => kayitAnahtari(String(x))), ham: k.alanlar[alan]?.ham ?? "", etiket: etiket ? etiket : null });
    }
  }
  return cikti;
}

/** The links that name a record, leaving out the record's own row. */
export function referansBul(referanslar: readonly Referans[], kayitNo: string): Referans[] {
  const a = kayitAnahtari(kayitNo);
  return referanslar.filter((r) => r.numaralar.includes(a) && kayitAnahtari(r.kayitNo) !== a);
}

/** Rows rewritten by one merge command. A merge of more rows is run as several commands (`servis/birlestirKos.ts`), one undo for the run. */
export const BIRLESTIRME_PARCASI = 20;

/** A link cell with the going record replaced by the one that stays, or taken out when the cell is the staying record's own. */
export function baglantiDegistir(ham: string, kalan: string, giden: string, kendisi: boolean): string {
  const gorulen = new Set<string>();
  const cikti: string[] = [];
  for (const t of ham.split(/[\s;,]+/).filter(Boolean)) {
    const a = kayitAnahtari(t) === kayitAnahtari(giden) ? (kendisi ? "" : kalan) : t;
    if (!a || gorulen.has(kayitAnahtari(a))) continue;
    gorulen.add(kayitAnahtari(a));
    cikti.push(a);
  }
  return cikti.join("; ");
}
