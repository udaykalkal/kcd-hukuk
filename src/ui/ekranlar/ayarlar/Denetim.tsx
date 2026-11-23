import { useMemo, useState } from "react";
import { denetimKaydi, type DenetimTuru } from "../../../oturum/denetim";
import { useOturum } from "../../kancalar";

const TURLER: DenetimTuru[] = ["Tümü", "Değişiklik", "Silme", "Dışa aktarma", "Uyarıya rağmen", "Sistem"];

/** Denetim kaydı: who changed what and when, read from the activity tab; no amount is ever in a line. */
export function Denetim() {
  const o = useOturum();
  const [tur, setTur] = useState<DenetimTuru>("Tümü");
  const satirlar = useMemo(() => (o.magaza ? denetimKaydi(o.magaza, { tur }) : []), [o.magaza, tur]);
  if (!o.magaza) return null;
  return (
    <section className="set-group" aria-label="Denetim kaydı">
      <div className="set-gh">
        <h3 className="card-t">Denetim kaydı</h3>
        <span className="grow" />
        <select aria-label="Tür" value={tur} onChange={(e) => setTur(e.target.value as DenetimTuru)}>{TURLER.map((t) => <option key={t} value={t}>{t}</option>)}</select>
      </div>
      <div className="card set-card">
        {satirlar.length === 0 ? <div className="set-note">Bu süzgeçle kayıt yok.</div> : satirlar.slice(0, 100).map((s, i) => (
          <div className="set-row" key={i}><div className="set-l"><div className="set-lt"><div className="set-label">{s.zaman} · {s.kim || "Sistem"} · {s.tur}</div><div className="set-desc">{s.ne}</div></div></div></div>
        ))}
      </div>
    </section>
  );
}
