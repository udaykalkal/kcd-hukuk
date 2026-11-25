import { kayitAnahtari } from "../../cekirdek/kayit";
import { birlestirildiMi } from "../../sema/durumlar";

/** What the resolver needs of a müvekkil record: its number, DURUM and the NOT cell (the merge writes where the record went into it). */
export interface GecerliKayit {
  kayitNo: string;
  durum: string;
  not: string;
}

/** The line the merge writes on the going record: "→ M-0081 ile birleştirildi (25.11.2026, AY)". */
const GIDEN_SATIRI = /→\s*([A-Za-z]{1,2}-\d+(?:-[A-Za-z0-9]{3})?)\s+ile birleştirildi/giu;

/**
 * The record a merged one went into, read from its NOT cell (the last such line when it was merged more than once), or null when
 * the record is not merged or says nothing. There is no column of its own for this in the office's sheets, so the sentence the merge
 * writes is the pointer and its form is fixed by `muvekkilleriBirlestir`.
 */
export function birlesenHedef(durum: string, not: string): string | null {
  if (!birlestirildiMi(durum)) return null;
  let son: string | null = null;
  for (const m of not.matchAll(GIDEN_SATIRI)) son = m[1] ?? son;
  return son;
}

/**
 * A resolver: the müvekkil number a row is read under. A number of a merged record becomes the number of the record it went into;
 * a chain (A into B, B into C) is followed to its end; a loop, a target that is not in the list, or a record that is not merged
 * leaves the number as it is. Built once per read, then asked for every row.
 */
export function gecerliCozucu(muvekkiller: readonly GecerliKayit[]): (no: string) => string {
  const kayitlar = new Map(muvekkiller.map((k) => [kayitAnahtari(k.kayitNo), k] as const));
  const hedefler = new Map<string, string>();
  for (const [a, k] of kayitlar) {
    const h = birlesenHedef(k.durum, k.not);
    if (h !== null) hedefler.set(a, kayitAnahtari(h));
  }
  const onbellek = new Map<string, string>();
  return (no) => {
    const bas = kayitAnahtari(no);
    if (!hedefler.has(bas)) return no;
    const var_ = onbellek.get(bas);
    if (var_ !== undefined) return var_ === "" ? no : var_;
    const gorulen = new Set<string>([bas]);
    let simdiki = bas;
    for (;;) {
      const sonraki = hedefler.get(simdiki);
      if (sonraki === undefined) break;
      if (gorulen.has(sonraki) || !kayitlar.has(sonraki)) {
        // a loop or a missing target: the number stays as it was
        onbellek.set(bas, "");
        return no;
      }
      gorulen.add(sonraki);
      simdiki = sonraki;
    }
    const sonuc = kayitlar.get(simdiki)?.kayitNo ?? no;
    onbellek.set(bas, sonuc);
    return sonuc;
  };
}

/** The number a row is read under (see `gecerliCozucu`); for one number, without building the resolver by hand. */
export function gecerliMuvekkilNo(no: string, muvekkiller: readonly GecerliKayit[]): string {
  return gecerliCozucu(muvekkiller)(no);
}
