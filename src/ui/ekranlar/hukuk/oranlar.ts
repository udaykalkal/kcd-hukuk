import { useSyncExternalStore } from "react";
import type { ResmiGirdi } from "../../../servis/hesapla";

let tablo: ResmiGirdi = {};
const dinleyici = new Set<() => void>();

export function resmiOku(): ResmiGirdi {
  return tablo;
}

export function resmiYaz(alan: keyof ResmiGirdi, deger: string): void {
  tablo = { ...tablo, [alan]: deger };
  for (const dinle of dinleyici) dinle();
}

export function useResmi(): ResmiGirdi {
  return useSyncExternalStore(
    (dinle) => {
      dinleyici.add(dinle);
      return () => dinleyici.delete(dinle);
    },
    resmiOku,
  );
}
