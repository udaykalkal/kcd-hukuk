import { Ikon, type IkonAd } from "../app/Ikon";
import { avatarHarfleri } from "./Avatar";
import type { TintAilesi } from "./tint";

/** An icon on a tinted tile (a file's kind, a menu line, a window's subject). Sizes: sm 26, md 34, lg 40 px. */
export function Kutucuk({ ikon, ton = "blue", boyut = "md" }: { ikon: IkonAd; ton?: TintAilesi; boyut?: "sm" | "md" | "lg" }) {
  return (
    <span className={`kutucuk kutucuk-${boyut} tn tn-${ton}`} aria-hidden="true">
      <Ikon ad={ikon} />
    </span>
  );
}

/**
 * The initials of a client or a company on a tinted rounded square ("KE" for Kamil Öztürk's company). The tint comes from
 * the caller (`tintOf(id)` for a client), so the same client has the same colour on every screen.
 */
export function BasHarfler({ ad, ton, boyut = "md" }: { ad: string; ton: TintAilesi; boyut?: "sm" | "md" | "lg" }) {
  return (
    <span className={`bas-harfler bas-harfler-${boyut} tn tn-${ton}`} aria-hidden="true">
      {avatarHarfleri(ad)}
    </span>
  );
}
