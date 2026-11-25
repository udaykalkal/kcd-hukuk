/** Whether this person leaves Saturday and Sunday out of the week grid; kept on this device, one choice per person. */
const anahtar = (kisi: string): string => `kcd2:takvim:haftaSonuGizli:${kisi.trim().toLocaleLowerCase("tr")}`;

export function haftaSonuGizliOku(kisi: string): boolean {
  try {
    return localStorage.getItem(anahtar(kisi)) === "1";
  } catch {
    return false;
  }
}

export function haftaSonuGizliYaz(kisi: string, gizli: boolean): void {
  try {
    localStorage.setItem(anahtar(kisi), gizli ? "1" : "0");
  } catch { /* a closed store only forgets the choice */ }
}
