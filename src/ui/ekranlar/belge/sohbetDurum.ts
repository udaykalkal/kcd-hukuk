import { yasliMi, type CihazMetniDeposu } from "../../../oturum/cihazMetni";

export interface Mesaj {
  kim: "ben" | "model";
  metin: string;
  /** When it was said, on this computer's clock (epoch ms). */
  at: number;
}

let liste: readonly Mesaj[] = [];
const dinleyici = new Set<() => void>();

function yayin(sonraki: readonly Mesaj[]) {
  liste = sonraki;
  for (const fn of dinleyici) fn();
}

export function sohbetDinle(fn: () => void) {
  dinleyici.add(fn);
  return () => void dinleyici.delete(fn);
}

export function sohbetOku(): readonly Mesaj[] {
  return liste;
}

export function mesajEkle(kim: Mesaj["kim"], metin: string, at: number): void {
  yayin([...liste, { kim, metin, at }]);
}

/** The chat as a device-text store. It lives in memory only (MIMARI §8); the session also clears it on Çıkış and after 30 days. */
export const sohbetDeposu: CihazMetniDeposu = {
  temizle() {
    const n = liste.length;
    if (n) yayin([]);
    return n;
  },
  yasliTemizle(simdi, gun) {
    const kalan = liste.filter((m) => !yasliMi(m.at, simdi, gun));
    const n = liste.length - kalan.length;
    if (n > 0) yayin(kalan);
    return n;
  },
};
