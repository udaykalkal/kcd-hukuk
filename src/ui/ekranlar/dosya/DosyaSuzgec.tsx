import type { ReactNode } from "react";
import type { Suzgec } from "../../../alan/dosya/sorguListe";
import { FiltreCipleri, FiltrePaneli, type FiltreGrubu, type Secenek } from "../ortak/FiltrePaneli";

export type { Secenek };

/** The choices of each filter group; a group with none is not drawn (a tab that has no court column has no Mahkeme group). */
export interface SuzgecSecenekleri {
  durum: Secenek[];
  sorumlu: Secenek[];
  buro: Secenek[];
  mahkeme: Secenek[];
  tur: Secenek[];
  asama: Secenek[];
  sonraki: Secenek[];
}

type Alan = "durumlar" | "sorumlular" | "burolar" | "mahkemeler" | "turler" | "asamalar" | "sonrakiler";
const ALANLAR: readonly { alan: Alan; secenek: keyof SuzgecSecenekleri; ad: string; tonlu?: boolean; aranabilir?: boolean }[] = [
  { alan: "durumlar", secenek: "durum", ad: "Durum", tonlu: true },
  { alan: "sorumlular", secenek: "sorumlu", ad: "Sorumlu" },
  { alan: "burolar", secenek: "buro", ad: "Büro" },
  { alan: "sonrakiler", secenek: "sonraki", ad: "Sonraki tarih" },
  // the stage cell holds the office's own notes too: a long list, so it is searched in its own short box
  { alan: "asamalar", secenek: "asama", ad: "Aşama", aranabilir: true },
  { alan: "mahkemeler", secenek: "mahkeme", ad: "Mahkeme", aranabilir: true },
  { alan: "turler", secenek: "tur", ad: "Dava türü" },
];

const BOSALT = { durumlar: [], sorumlular: [], burolar: [], mahkemeler: [], turler: [], asamalar: [], sonrakiler: [] };
const SECENEKSIZ: SuzgecSecenekleri = { durum: [], sorumlu: [], buro: [], mahkeme: [], tur: [], asama: [], sonraki: [] };

/** The Dosyalar filters as the groups of the shared "Filtreler" panel. */
function gruplar(f: Suzgec, secenekler: SuzgecSecenekleri): FiltreGrubu[] {
  return ALANLAR.map((a) => ({ id: a.alan, ad: a.ad, secili: f[a.alan], secenekler: secenekler[a.secenek], ...(a.tonlu ? { tonlu: true } : {}), ...(a.aranabilir ? { aranabilir: true } : {}) }));
}

export function SuzgecCipleri({ f, onF }: { f: Suzgec; onF: (f: Suzgec) => void }) {
  return <FiltreCipleri gruplar={gruplar(f, SECENEKSIZ)} onDegis={(id, secili) => onF({ ...f, [id]: secili })} onTemizle={() => onF({ ...f, ...BOSALT })} />;
}

/** "Filtreler" of a Dosyalar or Müvekkiller list: the shared panel with the groups this list has choices for. */
export function SuzgecPaneli({ f, onF, secenekler, ek }: { f: Suzgec; onF: (f: Suzgec) => void; secenekler: SuzgecSecenekleri; ek?: ReactNode }) {
  return <FiltrePaneli gruplar={gruplar(f, secenekler)} onDegis={(id, secili) => onF({ ...f, [id]: secili })} onTemizle={() => onF({ ...f, ...BOSALT })} ek={ek} />;
}
