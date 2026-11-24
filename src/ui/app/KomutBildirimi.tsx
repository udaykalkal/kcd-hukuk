import { useBekleyen, useBildirim, useKomut } from "../kancalar";
import { yanitGorunumu } from "./yanitGorunumu";

/**
 * The one renderer of a command's answer (docs/MIMARI.md §3): written (with "Geri al"), refused, waiting, partly
 * written, or in conflict with a hand edit (with "Benimkini yaz" / "Tablodakini koru"). Nothing else on a screen
 * shows an answer; a screen only calls `useKomut`.
 */
export function KomutBildirimi() {
  const { son, kapat } = useBildirim();
  const { geriAl, calisiyor } = useKomut();
  const liste = useBekleyen(() => Date.now());
  if (!son) return null;
  const g = yanitGorunumu(son);
  const uyari = g.tur !== "tamam";

  return (
    <div className={`toast toast-${g.tur}`} role={uyari ? "alert" : "status"} aria-label="Komut sonucu">
      <strong>{g.baslik}</strong>
      {g.satirlar.map((s, i) => (
        <p key={i} className="small">{s}</p>
      ))}
      {son.ek ? (
        <p className="small" role={son.ek.hata ? "alert" : undefined}>
          {son.ek.adres ? <a href={son.ek.adres} target="_blank" rel="noopener">{son.ek.metin}</a> : son.ek.metin}
        </p>
      ) : null}
      <div className="btn-row">
        {g.geriAl ? (
          <button type="button" className="btn sm" disabled={calisiyor} onClick={() => void geriAl(son.komutId)}>Geri al</button>
        ) : null}
        {g.bekleyenId ? (
          <>
            <button type="button" className="btn sm" onClick={() => void liste.eylem("benimkiniYaz", g.bekleyenId ?? "").then(kapat)}>Benimkini yaz</button>
            <button type="button" className="btn ghost sm" onClick={() => void liste.eylem("tablodakiniKoru", g.bekleyenId ?? "").then(kapat)}>Tablodakini koru</button>
          </>
        ) : null}
        <button type="button" className="btn ghost sm" onClick={kapat}>Kapat</button>
      </div>
    </div>
  );
}
