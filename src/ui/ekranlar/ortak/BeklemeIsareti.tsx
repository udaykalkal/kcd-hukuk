import { kayitBekleme } from "../../../oturum/bekleyen";
import { useOturum } from "../../kancalar";

/** On a row: "Bekliyor" or "Kaydedilmedi" while a change to that record is only on the waiting list; nothing otherwise. */
export function BeklemeIsareti({ kayitNo }: { kayitNo: string }) {
  const o = useOturum();
  const bekleme = kayitBekleme(o.bekleyen, kayitNo);
  return bekleme ? <span className="chip warn sm" role="note">{bekleme}</span> : null;
}
