import { googleAdresi } from "../../cekirdek/adres";
import { useEffect, useState } from "react";
import { useBekleyen, useBildirim, useKomut, useOturum } from "../kancalar";
import { Ikon, type IkonAd } from "./Ikon";
import { yanitGorunumu, type YanitGorunumu } from "./yanitGorunumu";

const TOAST_IKONU: Record<string, IkonAd> = { tamam: "onay", bekliyor: "hourglass", kismen: "uyari", hata: "uyari", cakisma: "uyari" };

/**
 * The one renderer of a command's answer (docs/MIMARI.md §3): written (with "Geri al"), refused, waiting, partly
 * written, or in conflict with a hand edit (with "Benimkini yaz" / "Kayıttakini koru"). Nothing else on a screen
 * shows an answer; a screen only calls `useKomut`.
 */
/** How long a success notice stays before it closes itself; refusals, conflicts and waiting notices stay until closed. */
export const BILDIRIM_SURESI = 8000;
/** A success notice that carries "Geri al" stays longer: undoing money is not decided in eight seconds. */
export const GERI_ALLI_BILDIRIM_SURESI = 30000;

export function KomutBildirimi({ sure }: { sure?: number }) {
  const { son, kapat } = useBildirim();
  const { geriAl, calisiyor } = useKomut();
  const liste = useBekleyen(() => Date.now());
  const oturum = useOturum();
  // the pointer is over the notice or focus is inside it: the clock waits
  const [durak, setDurak] = useState(false);
  const gorunum = son ? yanitGorunumu(son) : null;
  // a wait that has ended is not left on screen as "not written"
  const sonradanYazildi = son !== null && son !== undefined && gorunum?.tur === "bekliyor" && oturum.islem.yazildiMi(son.komutId);
  const tamamMi = gorunum?.tur === "tamam" || sonradanYazildi;
  const sureMs = sure ?? (gorunum?.geriAl ? GERI_ALLI_BILDIRIM_SURESI : BILDIRIM_SURESI);
  useEffect(() => {
    if (!son) setDurak(false);
  }, [son]);
  useEffect(() => {
    if (!son || !tamamMi || durak) return undefined;
    const t = setTimeout(kapat, sureMs);
    return () => clearTimeout(t);
    // a new answer (a new `son`) starts the clock again
  }, [son, tamamMi, durak, sureMs, kapat]);
  if (!son) return null;
  const oge = oturum.bekleyen.find((x) => x.id === son.komutId);
  const g = sonradanYazildi
    ? ({ tur: "tamam", baslik: "Kaydedildi", satirlar: [], geriAl: false, bekleyenId: null } satisfies YanitGorunumu)
    : yanitGorunumu(son, oge?.sonraki != null ? Math.max(0, Math.ceil((oge.sonraki - Date.now()) / 1000)) : null);
  const uyari = g.tur !== "tamam";

  return (
    <div className={`toast toast-${g.tur}`} role={uyari ? "alert" : "status"} aria-label="Komut sonucu"
      onMouseEnter={() => setDurak(true)}
      onMouseLeave={() => setDurak(false)}
      onFocus={() => setDurak(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDurak(false); }}
    >
      <span className="toast-ikon" aria-hidden="true"><Ikon ad={TOAST_IKONU[g.tur] ?? "bilgi"} /></span>
      <div className="toast-metin">
        <strong>{g.baslik}</strong>
        {g.satirlar.map((s, i) => (
          <p key={i} className="small">{s}</p>
        ))}
        {son.ek ? (
          <p className="small" role={son.ek.hata ? "alert" : undefined}>
            {googleAdresi(son.ek.adres ?? "") ? <a href={googleAdresi(son.ek.adres ?? "") ?? undefined} target="_blank" rel="noopener">{son.ek.metin}</a> : son.ek.metin}
          </p>
        ) : null}
      </div>
      <div className="toast-eylem">
        {g.geriAl ? (
          <button type="button" className="btn link" disabled={calisiyor} onClick={() => void geriAl(son.komutId)}>Geri al</button>
        ) : null}
        {g.bekleyenId ? (
          <>
            <button type="button" className="btn link" onClick={() => void liste.eylem("benimkiniYaz", g.bekleyenId ?? "").then(kapat)}>Benimkini yaz</button>
            <button type="button" className="btn link toast-sessiz" onClick={() => void liste.eylem("tablodakiniKoru", g.bekleyenId ?? "").then(kapat)}>Kayıttakini koru</button>
          </>
        ) : null}
        <button type="button" className="btn ghost icon sm" aria-label="Kapat" onClick={kapat}><Ikon ad="kapat" sm /></button>
      </div>
    </div>
  );
}
