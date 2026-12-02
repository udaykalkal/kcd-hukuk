import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Ikon, type IkonAd } from "../app/Ikon";
import { BILDIRIM_SURESI, GERI_ALLI_BILDIRIM_SURESI, bildirimSuresi, useBildirimSaati } from "./bildirimSaati";

/** How long a toast stays: the one clock of every notice (`bildirimSaati.ts`). */
export const TOAST_SURESI = BILDIRIM_SURESI;
/** A toast that offers an action ("Geri al") stays longer. */
export const TOAST_SURESI_EYLEMLI = GERI_ALLI_BILDIRIM_SURESI;

export type ToastTuru = "bilgi" | "tamam" | "hata";
export interface ToastEylemi {
  ad: string;
  onClick: () => void;
}
export interface ToastIstegi {
  /** What the lawyer reads: plain words, never a field name or a code. */
  metin: string;
  tur?: ToastTuru;
  eylem?: ToastEylemi;
}
interface Toast extends ToastIstegi {
  no: number;
}

const IKON: Record<ToastTuru, IkonAd> = { bilgi: "bilgi", tamam: "onay", hata: "uyari" };
const Baglam = createContext<((t: ToastIstegi) => void) | null>(null);

/** Shows a short notice that leaves by itself. Outside a `ToastSaglayici` it does nothing (a screen test without the shell). */
export function useToast(): (t: ToastIstegi) => void {
  return useContext(Baglam) ?? (() => undefined);
}

/**
 * The one toast of the program for notices that are not a command's answer: it leaves after a few seconds
 * (`TOAST_SURESI`), at once on the next page (the address changes), and the clock waits while the pointer or focus is on it.
 * One toast at a time: a newer one replaces the older. A refusal is read out at once by a screen reader (`alert`), the rest
 * politely (`status`). Wrap the shell once; screens call `useToast()`.
 */
export function ToastSaglayici({ children, sure = TOAST_SURESI }: { children: ReactNode; sure?: number }) {
  const [t, setT] = useState<Toast | null>(null);
  const sayac = useRef(0);
  const goster = useCallback((a: ToastIstegi) => {
    sayac.current += 1;
    setT({ ...a, no: sayac.current });
  }, []);
  const kapat = useCallback(() => setT(null), []);
  // the next page: the notice belongs to the page it was made on
  useEffect(() => {
    window.addEventListener("hashchange", kapat);
    window.addEventListener("popstate", kapat);
    return () => {
      window.removeEventListener("hashchange", kapat);
      window.removeEventListener("popstate", kapat);
    };
  }, [kapat]);
  const sureMs = bildirimSuresi({ kalici: t?.tur === "hata", eylemli: Boolean(t?.eylem), sure: sure === TOAST_SURESI ? undefined : sure });
  const saat = useBildirimSaati(t !== null, sureMs, kapat, t?.no);
  const tur = t?.tur ?? "bilgi";
  const deger = useMemo(() => goster, [goster]);
  return (
    <Baglam.Provider value={deger}>
      {children}
      {t ? (
        <div
          key={t.no}
          className={`toast toast-yeni toast-${tur === "hata" ? "hata" : "tamam"}`}
          role={tur === "hata" ? "alert" : "status"}
          {...saat}
        >
          <span className="toast-ikon" aria-hidden="true"><Ikon ad={IKON[tur]} /></span>
          <div className="toast-metin"><p>{t.metin}</p></div>
          <div className="toast-eylem">
            {t.eylem ? <button type="button" className="btn link" onClick={() => { t.eylem?.onClick(); kapat(); }}>{t.eylem.ad}</button> : null}
            <button type="button" className="btn ghost icon sm" aria-label="Kapat" onClick={kapat}><Ikon ad="kapat" sm /></button>
          </div>
        </div>
      ) : null}
    </Baglam.Provider>
  );
}

/**
 * A field's own error, drawn under the field in words ("Neden yazın"): never a toast, never the name of a stored column.
 * Give the field `aria-invalid` and `aria-describedby={alanHataNo(id)}` (see `alanHataOzellikleri`). Nothing is drawn while
 * there is no error.
 */
export function AlanHatasi({ id, hata }: { id: string; hata: string | null | undefined }) {
  return hata ? <p id={alanHataNo(id)} role="alert" className="small bad alan-hata">{hata}</p> : null;
}

/** The id of the error line of the field `id`. */
export const alanHataNo = (id: string): string => `${id}-hata`;

/** The attributes that tie a field to its error line: spread them on the input. Empty while there is no error. */
export function alanHataOzellikleri(id: string, hata: string | null | undefined): { "aria-invalid"?: true; "aria-describedby"?: string } {
  return hata ? { "aria-invalid": true, "aria-describedby": alanHataNo(id) } : {};
}
