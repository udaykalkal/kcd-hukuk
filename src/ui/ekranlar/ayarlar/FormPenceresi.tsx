import type { FormEvent, ReactNode } from "react";
import { Pencere } from "../../ds";

/** The small form window of Ayarlar › Ofis: it closes only when the write was taken. */
export function Cerceve({ baslik, onKapat, onGonder, mesgul, dugme, children }: { baslik: string; onKapat: () => void; onGonder: () => Promise<boolean>; mesgul: boolean; dugme: string; children: ReactNode }) {
  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (await onGonder()) onKapat();
  }
  return (
    <Pencere baslik={baslik} onKapat={onKapat} disKapatir={false}>
      <form aria-label={baslik} onSubmit={(e) => void gonder(e)}>
        {children}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={mesgul}>{dugme}</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}

export function Alan({ id, ad, deger, onDegis }: { id: string; ad: string; deger: string; onDegis: (v: string) => void }) {
  return (
    <>
      <label className="small" htmlFor={id}>{ad}</label>
      <input id={id} className="input" value={deger} onChange={(e) => onDegis(e.target.value)} />
    </>
  );
}
