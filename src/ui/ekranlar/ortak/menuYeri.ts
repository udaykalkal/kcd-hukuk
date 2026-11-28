export interface Kutu { left: number; right: number; top: number; bottom: number }
export interface Boyut { en: number; boy: number }

const KENAR = 8;
const ARA = 4;

/** Where a menu opens: below its button, above when there is no room below, and always wholly inside the screen. */
export function menuYeri(dugme: Kutu, menu: Boyut, ekran: Boyut): { top: number; right: number } {
  const alt = dugme.bottom + ARA;
  const ust = dugme.top - ARA - menu.boy;
  const top = alt + menu.boy <= ekran.boy - KENAR ? alt : ust >= KENAR ? ust : Math.max(KENAR, ekran.boy - KENAR - menu.boy);
  const right = Math.max(KENAR, Math.min(ekran.en - dugme.right, ekran.en - menu.en - KENAR));
  return { top, right };
}
