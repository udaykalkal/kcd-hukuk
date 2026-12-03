import { useId, type FormEvent, type ReactNode } from "react";
import { FormAlani, FormIzgara, Pencere, PencereAlt } from "../../ds";

/**
 * The small form window of Ayarlar › Ofis (2.21): header, a label column and one control column (`FormIzgara`), and a footer
 * whose Vazgeç and one filled button end on the controls' right edge. It closes only when the write was taken.
 */
export function Cerceve({ baslik, onKapat, onGonder, mesgul, dugme, children }: { baslik: string; onKapat: () => void; onGonder: () => Promise<boolean>; mesgul: boolean; dugme: string; children: ReactNode }) {
  const kimlik = useId();
  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (await onGonder()) onKapat();
  }
  return (
    <Pencere baslik={baslik} onKapat={onKapat} disKapatir={false} boyut="S" alt={<PencereAlt onVazgec={onKapat} eylem={dugme} form={kimlik} calisiyor={mesgul} />}>
      <form id={kimlik} aria-label={baslik} onSubmit={(e) => void gonder(e)}>
        <FormIzgara>{children}</FormIzgara>
      </form>
    </Pencere>
  );
}

export function Alan({ id, ad, deger, onDegis }: { id: string; ad: string; deger: string; onDegis: (v: string) => void }) {
  return (
    <FormAlani etiket={ad} htmlFor={id}>
      <input id={id} className="input" value={deger} onChange={(e) => onDegis(e.target.value)} />
    </FormAlani>
  );
}
