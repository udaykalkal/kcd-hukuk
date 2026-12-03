import type { ReactNode } from "react";
import type { IkonAd } from "../app/Ikon";
import { Kutucuk } from "./Kutucuk";
import type { TintAilesi } from "./tint";

/**
 * The parts of a confirmation window as `pencereler/onay.png` draws it. `OnayKonusu`: the thing the window is about (a file, a
 * client) as a tinted tile, its name and one grey line. `KapanirKalir`: two tinted boxes saying what the action closes (red) and
 * what stays (green), in the lawyer's words. The footer is `PencereAlt` with `tehlike` and the action's own name ("Dosyayı kapat").
 */
export function OnayKonusu({ ikon, ton = "red", ad, alt }: { ikon: IkonAd; ton?: TintAilesi; ad: ReactNode; alt?: ReactNode }) {
  return (
    <div className="onay-konu">
      <Kutucuk ikon={ikon} ton={ton} boyut="lg" />
      <div className="onay-konu-metin">
        <span className="onay-konu-ad">{ad}</span>
        {alt ? <span className="onay-konu-alt">{alt}</span> : null}
      </div>
    </div>
  );
}

export function KapanirKalir({ kapanir, kalir, kapanirBaslik = "Kapanır" }: { kapanir: ReactNode; kalir: ReactNode; /** The red box's word when "Kapanır" is not the right verb ("Kalkar", "İptal olur"). */ kapanirBaslik?: string }) {
  return (
    <div className="kapanir-kalir">
      <div className="kapanir"><h4>{kapanirBaslik}</h4><p>{kapanir}</p></div>
      <div className="kalir"><h4>Kalır</h4><p>{kalir}</p></div>
    </div>
  );
}
