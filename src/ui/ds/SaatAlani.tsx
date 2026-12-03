import { useEffect, useId, useState } from "react";
import { Ikon } from "../app/Ikon";

/** The digits typed one after the other get their colon: "1445" gives "14:45"; the colon typed by hand is kept. */
function saatBicimle(girdi: string): string {
  const d = girdi.replace(/\D/g, "").slice(0, 4);
  if (d.length > 2) return `${d.slice(0, 2)}:${d.slice(2)}`;
  return d.length === 2 && girdi.includes(":") ? `${d}:` : d;
}

/** The ISO time ("14:45") of a typed text, "" when it is not a real time of day. */
export function saatCoz(metin: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(metin.trim());
  if (!m) return "";
  const s = Number(m[1]);
  const d = Number(m[2]);
  return s <= 23 && d <= 59 ? `${String(s).padStart(2, "0")}:${m[2]}` : "";
}

/**
 * The clock field (`pencereler/secici.png`): a text field "SS:DD" with the colon put in as digits are typed and a clock mark
 * inside it, in the same frame as the date field. `deger` and `onDegis` carry "14:45", or "" while the text is not yet a real
 * time. A typed time that cannot exist (25:70) is told at the field in words.
 */
export function SaatAlani({ id, deger, onDegis, devreDisi = false, title, etiket }: { id: string; deger: string; onDegis: (saat: string) => void; devreDisi?: boolean; title?: string; etiket?: string }) {
  const [metin, setMetin] = useState(deger);
  const uyari = useId();
  useEffect(() => {
    if (deger !== saatCoz(metin)) setMetin(deger);
    // only a change of the value itself matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deger]);
  const tam = /^\d{1,2}:\d{2}$/.test(metin.trim());
  const hata = tam && saatCoz(metin) === "" ? "Saat 00:00 ile 23:59 arasında olmalı." : "";
  return (
    <div className="saat-alani">
      <div className="saat-alan">
        <input
          id={id}
          className="input saat-girdi"
          inputMode="numeric"
          autoComplete="off"
          placeholder="SS:DD" // katman: baslik-degil
          maxLength={5}
          disabled={devreDisi}
          {...(title ? { title } : {})}
          {...(etiket ? { "aria-label": etiket } : {})}
          aria-invalid={hata ? true : undefined}
          aria-describedby={hata ? uyari : undefined}
          value={metin}
          onChange={(e) => {
            const m = saatBicimle(e.target.value);
            setMetin(m);
            onDegis(saatCoz(m));
          }}
        />
        <span className="saat-simge" aria-hidden="true"><Ikon ad="saat" sm /></span>
      </div>
      {hata ? <p id={uyari} role="alert" className="small bad tarih-hata">{hata}</p> : null}
    </div>
  );
}
