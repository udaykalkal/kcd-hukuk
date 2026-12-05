import { useId, useState } from "react";
import type { IkonAd } from "../../app/Ikon";
import { AlanHatasi, alanHataOzellikleri, KapanirKalir, OnayKonusu, Pencere, PencereAlt, type TintAilesi } from "../../ds";

/**
 * A small form that asks for one reason and hands it to a command (Kapat, Yeniden aç, Pasif yap). It closes when the
 * command was not refused; a refusal leaves it open under the answer so the text can be fixed.
 */
export function NedenFormu({ baslik, dugme, mesgul, onGonder, onKapat, uyari, kelime, konu, kapanirKalir, secim, tehlike = false }: { /** The thing the window is about, named with its tile (onay.png). */ konu?: { ikon: IkonAd; ton?: TintAilesi; ad: string; alt?: string }; /** What the action closes (red) and what stays (green). */ kapanirKalir?: { kapanir: string; kalir: string; baslik?: string }; /** The action removes or closes something: red, and its words name the thing (19-UA-07). */ tehlike?: boolean; /** A word that has to be typed before the button works (a removal). */ kelime?: string; /** One choice that goes with the reason. */ secim?: { etiket: string; secenekler: readonly string[] }; /** What should be looked at before going on. */ uyari?: string; baslik: string; dugme: string; mesgul: boolean; onGonder: (neden: string, secilen: string) => Promise<boolean>; onKapat: () => void }) {
  const [neden, setNeden] = useState("");
  const [secilen, setSecilen] = useState(secim?.secenekler[0] ?? "");
  const [yazilan, setYazilan] = useState("");
  const [hata, setHata] = useState<string | null>(null);
  const formId = useId();
  return (
    <Pencere baslik={baslik} onKapat={onKapat} boyut="S" disKapatir={false} alt={<PencereAlt onVazgec={onKapat} eylem={dugme} form={formId} tehlike={tehlike} calisiyor={mesgul} devreDisi={kelime !== undefined && yazilan.trim() !== kelime} />}>
      <form
        id={formId}
        aria-label={baslik}
        onSubmit={(e) => {
          e.preventDefault();
          // an empty reason is told at the field, in words; the command is not asked
          if (!neden.trim()) {
            setHata("Neden yazın");
            return;
          }
          void onGonder(neden, secilen).then((tamam) => {
            if (tamam) onKapat();
          });
        }}
      >
        {konu ? <OnayKonusu ikon={konu.ikon} ton={konu.ton ?? (tehlike ? "red" : "blue")} ad={konu.ad} {...(konu.alt ? { alt: konu.alt } : {})} /> : null}
        {kapanirKalir ? <KapanirKalir kapanir={kapanirKalir.kapanir} kalir={kapanirKalir.kalir} {...(kapanirKalir.baslik ? { kapanirBaslik: kapanirKalir.baslik } : {})} /> : null}
        {uyari ? <p role="alert" className="small bad">{uyari}</p> : null}
        <label className="small" htmlFor="neden-girdi">Neden</label>
        <input id="neden-girdi" className="input" autoFocus value={neden} onChange={(e) => { setNeden(e.target.value); setHata(null); }} {...alanHataOzellikleri("neden-girdi", hata)} />
        <AlanHatasi id="neden-girdi" hata={hata} />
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
      </form>
    </Pencere>
  );
}
