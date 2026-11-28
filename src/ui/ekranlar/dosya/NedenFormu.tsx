import { useState } from "react";
import { Pencere } from "../../ds";

/**
 * A small form that asks for one reason and hands it to a command (Kapat, Yeniden aç, Pasif yap). It closes when the
 * command was not refused; a refusal leaves it open under the answer so the text can be fixed.
 */
export function NedenFormu({ baslik, dugme, mesgul, onGonder, onKapat, uyari, kelime, secim }: { /** A word that has to be typed before the button works (a removal). */ kelime?: string; /** One choice that goes with the reason. */ secim?: { etiket: string; secenekler: readonly string[] }; /** What should be looked at before going on. */ uyari?: string; baslik: string; dugme: string; mesgul: boolean; onGonder: (neden: string, secilen: string) => Promise<boolean>; onKapat: () => void }) {
  const [neden, setNeden] = useState("");
  const [secilen, setSecilen] = useState(secim?.secenekler[0] ?? "");
  const [yazilan, setYazilan] = useState("");
  return (
    <Pencere baslik={baslik} onKapat={onKapat} boyut="S" disKapatir={false}>
      <form
        aria-label={baslik}
        onSubmit={(e) => {
          e.preventDefault();
          void onGonder(neden, secilen).then((tamam) => {
            if (tamam) onKapat();
          });
        }}
      >
        {uyari ? <p role="alert" className="small bad">{uyari}</p> : null}
        <label className="small" htmlFor="neden-girdi">Neden</label>
        <input id="neden-girdi" className="input" autoFocus value={neden} onChange={(e) => setNeden(e.target.value)} />
        {secim ? (
          <>
            <label className="small" htmlFor="neden-secim">{secim.etiket}</label>
            <select id="neden-secim" className="select" value={secilen} onChange={(e) => setSecilen(e.target.value)}>
              {secim.secenekler.map((x) => <option key={x}>{x}</option>)}
            </select>
          </>
        ) : null}
        {kelime ? (
          <>
            <label className="small" htmlFor="neden-kelime">Onaylamak için {kelime} yazın</label>
            <input id="neden-kelime" className="input" autoComplete="off" value={yazilan} onChange={(e) => setYazilan(e.target.value)} />
          </>
        ) : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={mesgul || (kelime !== undefined && yazilan.trim() !== kelime)}>{dugme}</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}
