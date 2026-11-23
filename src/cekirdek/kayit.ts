/** The visible kayıt no ("D-0118") is the record identity (docs/KARARLAR.md Y-02). */
export type KayitNo = string & { readonly __b: "kayitNo" };

/** A cell value as the sheets plug moves it. */
export type Deger = string | number | boolean | null;

export interface RowRef {
  dosya: string;
  sekmeId: number;
  kayitNo: KayitNo;
}

const KAYIT_BICIM = /^([A-Za-z]{1,2})-(\d+)(?:-([A-Za-z0-9]{3}))?$/;

/**
 * The canonical spelling of a kayıt no: trimmed, NFC, prefix upper case, device tag lower case
 * (`g-0124-K7Z` is `G-0124-k7z`). Older hand-typed numbers of another shape (`S-0001`, `OZ-D-0118`, `H-<hash>`)
 * are only trimmed; nothing is renumbered (docs/sozlesme/genel.md §2.1).
 */
export function kayitNoDuzelt(ham: string): string {
  const s = ham.normalize("NFC").trim();
  const m = KAYIT_BICIM.exec(s);
  if (!m) return s;
  return `${(m[1] ?? "").toUpperCase()}-${m[2] ?? ""}${m[3] ? `-${m[3].toLowerCase()}` : ""}`;
}

/** The comparison key of a kayıt no: two spellings that name the same record have the same key. */
export function kayitAnahtari(ham: string): string {
  return kayitNoDuzelt(ham).toUpperCase();
}
