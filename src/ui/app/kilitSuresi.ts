/** Minutes of no use before the program signs out, kept on this device; 0 is off. */
export const KILIT_SECENEKLERI = [0, 5, 15, 60] as const;
const ANAHTAR = "kcd2:kilit";

export function kilitDakikasi(): number {
  try {
    const ham = localStorage.getItem(ANAHTAR);
    const d = ham === null ? 15 : Number(ham);
    return (KILIT_SECENEKLERI as readonly number[]).includes(d) ? d : 15;
  } catch {
    return 15;
  }
}

export function kilitDakikasiYaz(d: number): void {
  try {
    localStorage.setItem(ANAHTAR, String(d));
  } catch {
    /* the default then holds */
  }
}
