import type { CihazMetniDeposu } from "../../../oturum/cihazMetni";
import { yasliMi } from "../../../oturum/cihazMetni";
import { kagitKur, type KagitDosya, type Sablon, type Taslak } from "../../../alan/belge/sorgular";

let liste: Taslak[] = [];
let sira = 0;
/** When each draft was opened on this computer. The draft itself carries no clock. */
const acildi = new Map<string, number>();
const dinleyici = new Set<() => void>();

function yayin(sonraki: Taslak[]) {
  liste = sonraki;
  for (const fn of dinleyici) fn();
}

export function taslaklariDinle(fn: () => void) {
  dinleyici.add(fn);
  return () => {
    dinleyici.delete(fn);
  };
}

export function taslaklarOku(): readonly Taslak[] {
  return liste;
}

export function taslakBul(id: string): Taslak | undefined {
  return liste.find((t) => t.id === id);
}

export function taslaklarDosya(no: string): Taslak[] {
  return liste.filter((t) => t.dosyaNo === no);
}

export function taslakAc(dosya: KagitDosya, sablon: Sablon, talimat: string, zaman: string, kim: string): Taslak {
  sira += 1;
  const taslak = kagitKur(`b${sira}`, dosya, sablon, talimat, zaman, kim);
  acildi.set(taslak.id, zaman === "" ? Date.now() : (Date.parse(zaman) || Date.now()));
  yayin([taslak, ...liste]);
  return taslak;
}

export function taslakYaz(taslak: Taslak) {
  yayin(liste.map((t) => (t.id === taslak.id ? taslak : t)));
}

/** Drops an unsaved in-memory draft. Sheets and Drive are not touched. */
export function taslaklariTemizle(): void {
  sira = 0;
  acildi.clear();
  yayin([]);
}

/** The drafts as a device-text store: the session clears them on Çıkış, a change of person and after 30 days (B-31). */
export const taslakDeposu: CihazMetniDeposu = {
  temizle() {
    const n = liste.length;
    taslaklariTemizle();
    return n;
  },
  yasliTemizle(simdi, gun) {
    const kalan = liste.filter((t) => !yasliMi(acildi.get(t.id), simdi, gun));
    const n = liste.length - kalan.length;
    if (n > 0) {
      for (const t of liste) if (!kalan.includes(t)) acildi.delete(t.id);
      yayin(kalan);
    }
    return n;
  },
};

export function taslakSil(id: string): boolean {
  if (!liste.some((t) => t.id === id)) return false;
  yayin(liste.filter((t) => t.id !== id));
  return true;
}
