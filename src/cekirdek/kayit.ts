/** The visible kayıt no ("D-0118") is the record identity (docs/KARARLAR.md Y-02). */
export type KayitNo = string & { readonly __b: "kayitNo" };

/** A cell value as the sheets plug moves it. */
export type Deger = string | number | boolean | null;

export interface RowRef {
  dosya: string;
  sekmeId: number;
  kayitNo: KayitNo;
}
