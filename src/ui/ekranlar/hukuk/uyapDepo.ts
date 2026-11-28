import { useSyncExternalStore } from "react";
import { EVRAK_TURU_ADI, type Tani } from "../../../alan/uyap/sorgular";
import { gorunenMahkeme, mahkemeKisa } from "../../../alan/yazim/sorgular";
import type { EvrakBicimi } from "../../../servis/uyapOku";

/**
 * The papers brought in from UYAP during this session (level 1). They live in this page's memory only, held against the
 * session object: nothing is written to this device's storage ("Bu cihazda kopyası tutulmaz"), so a reload, a new session
 * or another person at the keyboard starts empty.
 */
export interface UyapEvraki {
  id: string;
  /** The order they came in: newest first on screen. */
  sira: number;
  ad: string;
  bicim: EvrakBicimi;
  bayt: Uint8Array;
  okunamadi: boolean;
  /** What was read, as the lawyer corrected it. */
  tani: Tani;
  /** The dosya it belongs to (matched or chosen); empty when not known. */
  dosya: string;
  onaylandi: boolean;
  /** The command of an approval that is not written yet; `bekliyor` is true while it sits on the waiting list. */
  bekleyen?: string;
  bekliyor?: boolean;
  /** A Drive file already made for it: a second try does not make another. */
  drive?: { ad: string; driveId: string };
  /** What the confirmation wrote, for the Tebligatlar list. */
  sonuc?: { teblig: string; tebligSayilir: string; sonGun: string };
}

/**
 * A paper as it stands now (audit F02). One whose approval only waits is approved when that command is written,
 * "bekliyor" while it is on the waiting list, and open again when it was given up.
 */
export function evrakSimdi(e: UyapEvraki, bekleyenler: readonly { id: string }[], yazildiMi: (komutId: string) => boolean): UyapEvraki {
  const k = e.bekleyen;
  if (!k) return e;
  if (yazildiMi(k)) return { ...e, onaylandi: true };
  const { sonuc: _yazilmadi, ...acik } = e;
  return bekleyenler.some((b) => b.id === k) ? { ...acik, bekliyor: true } : acik;
}

/** "Bilirkişi raporu · İstanbul 3. Asliye Ticaret Mahkemesi" (a window's title), or with `kisa` "… · İst. 3. Asliye Ticaret" (a row). */
export function evrakBasligi(e: UyapEvraki, kisa = false): string {
  const m = e.tani.mahkeme.deger;
  const mahkeme = m ? (kisa ? mahkemeKisa(m) : gorunenMahkeme(m)) : "";
  return [EVRAK_TURU_ADI[e.tani.tur.deger], mahkeme].filter(Boolean).join(" · ");
}

interface Kutu {
  kisi: string;
  liste: UyapEvraki[];
  sayac: number;
  dinleyenler: Set<() => void>;
}

const KUTULAR = new WeakMap<object, Kutu>();
const BOS: UyapEvraki[] = [];

function kutu(oturum: object): Kutu {
  let k = KUTULAR.get(oturum);
  if (!k) {
    k = { kisi: "", liste: [], sayac: 0, dinleyenler: new Set() };
    KUTULAR.set(oturum, k);
  }
  return k;
}

const bildir = (k: Kutu) => {
  for (const d of k.dinleyenler) d();
};

/** The papers of this session, for the person at the keyboard; another person sees an empty list. */
export function useUyapEvraklari(oturum: object, ben: string): UyapEvraki[] {
  const k = kutu(oturum);
  const l = useSyncExternalStore(
    (d) => {
      k.dinleyenler.add(d);
      return () => k.dinleyenler.delete(d);
    },
    () => k.liste,
  );
  return k.kisi === ben ? l : BOS;
}

export function evrakEkle(oturum: object, ben: string, e: Omit<UyapEvraki, "id" | "sira">): void {
  const k = kutu(oturum);
  if (k.kisi !== ben) {
    k.kisi = ben;
    k.liste = [];
  }
  k.sayac++;
  k.liste = [{ ...e, id: `u${k.sayac}`, sira: k.sayac }, ...k.liste];
  bildir(k);
}

export function evrakDegistir(oturum: object, id: string, degis: Partial<UyapEvraki>): void {
  const k = kutu(oturum);
  k.liste = k.liste.map((e) => (e.id === id ? { ...e, ...degis } : e));
  bildir(k);
}
