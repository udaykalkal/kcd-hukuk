export interface Kutu { left: number; right: number; top: number; bottom: number }
export interface Boyut { en: number; boy: number }

const KENAR = 8;
const ARA = 4;

/** Where a menu opens: below its button, above when there is no room below, and always wholly inside the screen. */
function yukari(dugme: Kutu, menu: Boyut, ekran: Boyut): number {
  const alt = dugme.bottom + ARA;
  const ust = dugme.top - ARA - menu.boy;
  return alt + menu.boy <= ekran.boy - KENAR ? alt : ust >= KENAR ? ust : Math.max(KENAR, ekran.boy - KENAR - menu.boy);
}

/** The same for a button at the left of the screen (the side menu's "Yeni"): the menu starts at the button's left edge. */
export function menuYeriSol(dugme: Kutu, menu: Boyut, ekran: Boyut): { top: number; left: number } {
  return { top: yukari(dugme, menu, ekran), left: Math.max(KENAR, Math.min(dugme.left, ekran.en - menu.en - KENAR)) };
}

export function menuYeri(dugme: Kutu, menu: Boyut, ekran: Boyut): { top: number; right: number } {
  const top = yukari(dugme, menu, ekran);
  const right = Math.max(KENAR, Math.min(ekran.en - dugme.right, ekran.en - menu.en - KENAR));
  return { top, right };
}
