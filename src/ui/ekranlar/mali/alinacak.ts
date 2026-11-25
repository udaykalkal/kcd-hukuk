/**
 * The masraf balance (charged on to clients minus advances collected) as a lawyer reads it: a positive balance is what is
 * still to be collected ("Alınacak", marked as owed); a negative one is advance money held beyond the costs
 * ("Avans fazlası"), shown as a plain positive figure, never as a red minus.
 */
export function alinacakKutusu(bakiye: number): { ad: string; deger: number; borc: boolean } {
  return bakiye < 0 ? { ad: "Avans fazlası", deger: -bakiye, borc: false } : { ad: "Alınacak", deger: bakiye, borc: bakiye > 0 };
}
