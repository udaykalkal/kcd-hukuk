import { useState } from "react";
import { etkinTeblig, type Kural, type TebligTuru } from "../../../cekirdek/sure";

/**
 * The way of service a calculator shows. The choice made for periods that start with service is kept. A rule that may
 * also start another way begins at "fiziki" every time it is chosen, so the UETS days are never added by themselves.
 * A rule that starts with another event has no way of service.
 */
export function useTebligTuru(kural: Kural | null, ilkSecim?: TebligTuru) {
  // one default for every screen (2.6): UETS for a period that starts with service, unless a scenario brings its own
  const [teblikte, tebliktekiKoy] = useState<TebligTuru>(ilkSecim ?? "uets");
  const [ikisinde, ikisiKoy] = useState<{ id: string; tur: TebligTuru } | null>(() => ilkSecim && kural?.baslar === "ikisi" ? { id: kural.id, tur: ilkSecim } : null);
  // another rule is on screen: the hand-made choice goes with the one it was made for
  if (ikisinde && ikisinde.id !== kural?.id) ikisiKoy(null);
  const secili: TebligTuru = kural?.baslar === "ikisi" ? (ikisinde?.id === kural.id ? ikisinde.tur : "fiziki") : teblikte;
  const sec = (tur: TebligTuru) => (kural?.baslar === "ikisi" ? ikisiKoy({ id: kural.id, tur }) : tebliktekiKoy(tur));
  return { tur: etkinTeblig(kural, secili), sec };
}
