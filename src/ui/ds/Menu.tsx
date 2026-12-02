import type { ReactNode } from "react";
import type { IkonAd } from "../app/Ikon";
import { Kutucuk } from "./Kutucuk";
import type { TintAilesi } from "./tint";

/**
 * One line of a menu in the agreed look: a small tinted icon tile and the label, a quiet hint at the right, a tick when chosen.
 * The hovered or chosen line takes the look's tint (never a solid block). A destructive line is red and goes last, after a
 * `MenuAyirici`. Use inside the existing `.pop .menu` container (`AcilirMenu`).
 */
export function MenuSatiri({ ad, ikon, ton = "blue", ipucu, secili, tehlike = false, devreDisi = false, onClick }: { ad: ReactNode; ikon?: IkonAd; ton?: TintAilesi; ipucu?: ReactNode; secili?: boolean; tehlike?: boolean; devreDisi?: boolean; onClick?: () => void }) {
  return (
    <button type="button" className={`mi mi-kutulu${tehlike ? " danger" : ""}`} disabled={devreDisi} role={secili === undefined ? "menuitem" : "menuitemradio"} {...(secili !== undefined ? { "aria-checked": secili } : {})} onClick={onClick}>
      {ikon ? <Kutucuk ikon={ikon} ton={tehlike ? "red" : ton} boyut="sm" /> : null}
      <span className="mi-ad">{ad}</span>
      {ipucu ? <span className="hint">{ipucu}</span> : null}
    </button>
  );
}

/** The thin line before a destructive line, or between two groups. */
export function MenuAyirici() {
  return <div className="menu-sep" role="separator" />;
}

/** A small grey heading over a group of lines. */
export function MenuBasligi({ children }: { children: ReactNode }) {
  return <div className="menu-bas" role="presentation">{children}</div>;
}
