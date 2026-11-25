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

/** The signed-in person's favourite models on this device, and how to star, unstar and name them. */
export function useModelFavorileri() {
  const kisi = useOturum().profil?.eposta ?? "";
  const liste = useSyncExternalStore(dinle, () => anlik(kisi), () => BOS);
  function yaz(yeni: readonly ModelFavorisi[]) {
    const d = depo();
    if (!d || !kisi) return;
    favorileriYaz(d, kisi, yeni);
    for (const fn of dinleyiciler) fn();
  }
  return {
    liste,
    degistir: (anahtar: string, model: string) => yaz(favoriDegistir(liste, anahtar, model)),
    adlandir: (anahtar: string, model: string, ad: string) => yaz(favoriAdlandir(liste, anahtar, model, ad)),
  };
}
