/** Cycle focus only at the edges. Intermediate tab stops keep native browser order. */
export function odagiSinirla(olay: KeyboardEvent, pencere: HTMLElement): void {
  if (olay.key !== "Tab" || olay.defaultPrevented) return;
  const adaylar = Array.from(pencere.querySelectorAll<HTMLElement>(
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable="true"], [tabindex]'
  )).filter(el => el.tabIndex >= 0 && !el.matches(":disabled") && !el.closest("[hidden], [inert]") &&
    el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
  const ilk = adaylar[0];
  const son = adaylar.at(-1);
  const odak = document.activeElement;
  if (!ilk || !pencere.contains(odak) || (olay.shiftKey ? odak === ilk || odak === pencere : odak === son)) {
    olay.preventDefault();
    ((olay.shiftKey ? son : ilk) ?? pencere).focus();
  }
}
