import { useState } from "react";

/**
 * A small form that asks for one reason and hands it to a command (Kapat, Yeniden aç, Pasif yap). It closes when the
 * command was not refused; a refusal leaves it open under the answer so the text can be fixed.
 */
export function NedenFormu({ baslik, dugme, mesgul, onGonder, onKapat }: { baslik: string; dugme: string; mesgul: boolean; onGonder: (neden: string) => Promise<boolean>; onKapat: () => void }) {
  const [neden, setNeden] = useState("");
  return (
    <div className="scrim">
      <form
        className="cmd"
        role="dialog"
        aria-label={baslik}
        onSubmit={(e) => {
          e.preventDefault();
          void onGonder(neden).then((tamam) => {
            if (tamam) onKapat();
          });
        }}
      >
        <h3>{baslik}</h3>
        <label className="small" htmlFor="neden-girdi">Neden</label>
        <input id="neden-girdi" className="input" autoFocus value={neden} onChange={(e) => setNeden(e.target.value)} />
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={mesgul}>{dugme}</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </div>
  );
}
