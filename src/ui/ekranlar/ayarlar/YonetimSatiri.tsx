import type { ReactNode } from "react";
import { ListeSatiri } from "../../ds";

/**
 * One tool of Ayarlar › Yönetim, a row of the one list: its name, its state under it, a chevron; the whole row opens the
 * tool's window. The window is drawn beside the row (not inside it) while it is open.
 */
export function YonetimSatiri({ baslik, durum, ipucu, acik, onAc, children }: { baslik: string; durum: ReactNode; ipucu?: string; acik: boolean; onAc: () => void; children?: ReactNode }) {
  return (
    <>
      <ListeSatiri ton="accent" baslik={baslik} alt={durum} ipucu={ipucu} sag={<span className="ay-yon" aria-hidden="true">›</span>} onClick={onAc} />
      {acik ? <li className="ls-pencere">{children}</li> : null}
    </>
  );
}
