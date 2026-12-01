import { useState } from "react";
import { etkinTeblig, type Kural, type TebligTuru } from "../../../cekirdek/sure";

/**
 * The way of service a calculator shows. For a period that starts with service nothing is chosen for the lawyer (2.15):
 * UETS adds five days, so a forgotten switch would show a later last day than the true one. `eksik` is true until the
 * lawyer picks Fiziki or Elektronik (UETS); no last day is worked out before that. A rule that may also start another
 * way begins at "fiziki" every time it is chosen, so the UETS days are never added by themselves. A rule that starts with
 * another event has no way of service.
 */
export function useTebligTuru(kural: Kural | null, ilkSecim?: TebligTuru | "") {
  const [teblikte, tebliktekiKoy] = useState<TebligTuru | "">(ilkSecim ?? "");
  const [ikisinde, ikisiKoy] = useState<{ id: string; tur: TebligTuru } | null>(() => ilkSecim && kural?.baslar === "ikisi" ? { id: kural.id, tur: ilkSecim } : null);
  // another rule is on screen: the hand-made choice goes with the one it was made for
  if (ikisinde && ikisinde.id !== kural?.id) ikisiKoy(null);
  const secim: TebligTuru | "" = kural?.baslar === "ikisi" ? (ikisinde?.id === kural.id ? ikisinde.tur : "fiziki") : teblikte;
  const eksik = kural?.baslar === "teblig" && teblikte === "";
  const sec = (tur: TebligTuru) => (kural?.baslar === "ikisi" ? ikisiKoy({ id: kural.id, tur }) : tebliktekiKoy(tur));
  return { tur: etkinTeblig(kural, secim === "" ? "fiziki" : secim), secim, eksik, sec };
}
