import type { ReactNode } from "react";
import { useDegisim } from "../../kancalar";

/** A value of the Bilgiler panel; when someone else changed it since it was read, the mark says who and when. */
export function DegisimDD({ no, alan, sinif, children }: { no: string; alan: string; sinif?: string; children: ReactNode }) {
  const { degisim, kapat } = useDegisim(no);
  const d = degisim(alan);
  return (
    <div className={`dy-bilgi-deger${sinif ? ` ${sinif}` : ""}`}>
      {children}
      {d ? (
        <span className="chip warn sm" role="note">
          {" "}Başka biri değiştirdi{d.kim ? ` · ${d.kim}` : ""}{d.saat ? ` · ${d.saat}` : ""} · önce: {d.once || "boş"}
          <button type="button" className="btn ghost sm" onClick={() => kapat(d.anahtar)}>Tamam</button>
        </span>
      ) : null}
    </div>
  );
}
