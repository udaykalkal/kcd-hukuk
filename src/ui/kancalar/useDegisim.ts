import type { Degisim } from "../../oturum/degisim";
import { useOturum } from "./OturumBaglami";

/** The marks of one record: the cells someone else changed since this session read them, by field. */
export function useDegisim(kayitNo: string): { degisim: (alan: string) => Degisim | undefined; kapat: (anahtar: string) => void } {
  const o = useOturum();
  const bu = o.degisimler.filter((d) => d.kayitNo === kayitNo);
  return { degisim: (alan) => bu.find((d) => d.alan === alan), kapat: o.islem.degisimiKapat };
}
