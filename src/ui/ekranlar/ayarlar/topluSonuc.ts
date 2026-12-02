/**
 * The plain result line of a bulk command: "9 onaylandı · 1 bekliyor: kıdem tavanı 2027 girilmemiş". The commands answer
 * "9 onaylandı · 1 bekliyor (neden) · 2 zaten onaylıydı"; the reason moves behind a colon, the rest stays as said.
 */
export function topluSonucSatiri(etkinlik: string | null): string {
  if (!etkinlik) return "";
  return etkinlik.replace(/^(\d+) [^\s·]+ onaylandı/, "$1 onaylandı").replace(/ bekliyor \(([^)]*)\)/, (_t, neden: string) => ` bekliyor${neden ? `: ${neden}` : ""}`);
}
