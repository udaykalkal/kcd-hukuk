import { useSyncExternalStore } from "react";
import { favoriAdlandir, favoriDegistir, favorileriOku, favorileriYaz, type ModelFavorisi } from "../../../oturum/modelFavori";
import { useOturum } from "../../kancalar";

const BOS: readonly ModelFavorisi[] = [];
const dinleyiciler = new Set<() => void>();
let onbellek: { kisi: string; imza: string; liste: readonly ModelFavorisi[] } = { kisi: "", imza: "[]", liste: BOS };

function depo(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The stored list, the same array while nothing changed (what useSyncExternalStore needs). */
function anlik(kisi: string): readonly ModelFavorisi[] {
  const d = depo();
  const liste = d && kisi ? favorileriOku(d, kisi) : [];
  const imza = JSON.stringify(liste);
  if (onbellek.kisi !== kisi || onbellek.imza !== imza) onbellek = { kisi, imza, liste: liste.length ? liste : BOS };
  return onbellek.liste;
}

function dinle(fn: () => void): () => void {
  dinleyiciler.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    dinleyiciler.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

/**
 * The signed-in person's starred models, and how to star, unstar and name them. Kept with the office records, so they are
 * the same on every device; stars made on this device before that are carried over at the first change.
 */
export function useModelFavorileri() {
  const o = useOturum();
  const kisi = (o.profil?.eposta || o.profil?.kisa || "").toLowerCase();
  const cihaz = useSyncExternalStore(dinle, () => anlik(kisi), () => BOS);
  const anahtar = `modelYildizlari.${kisi}`;
  const ofiste = o.magaza?.baglanti?.ayarlar[anahtar];
  const liste = Array.isArray(ofiste) ? (ofiste as ModelFavorisi[]) : cihaz;
  function yaz(yeni: readonly ModelFavorisi[]) {
    const d = depo();
    if (!kisi) return;
    if (d) {
      favorileriYaz(d, kisi, yeni);
      for (const fn of dinleyiciler) fn();
    }
    if (o.magaza) void o.islem.komut("ayarYaz", { komutId: o.islem.komutNo(), anahtar, deger: JSON.stringify(yeni) });
  }
  return {
    liste,
    degistir: (anahtar: string, model: string) => yaz(favoriDegistir(liste, anahtar, model)),
    adlandir: (anahtar: string, model: string, ad: string) => yaz(favoriAdlandir(liste, anahtar, model, ad)),
  };
}
