import type { Suzgec } from "../../../alan/dosya/sorguListe";
import { FiltreCipleri, FiltrePaneli, type FiltreGrubu, type Secenek } from "../ortak/FiltrePaneli";

export type { Secenek };

export interface SuzgecSecenekleri {
  durum: Secenek[];
  sorumlu: Secenek[];
  buro: Secenek[];
}

type Alan = "durumlar" | "sorumlular" | "burolar";
const ALANLAR: readonly { alan: Alan; secenek: keyof SuzgecSecenekleri; ad: string; tonlu?: boolean }[] = [
  { alan: "durumlar", secenek: "durum", ad: "Durum", tonlu: true },
  { alan: "sorumlular", secenek: "sorumlu", ad: "Sorumlu" },
  { alan: "burolar", secenek: "buro", ad: "Büro" },
];

const BOSALT = { durumlar: [], sorumlular: [], burolar: [] };
const SECENEKSIZ: SuzgecSecenekleri = { durum: [], sorumlu: [], buro: [] };

/** The Dosyalar filters (durum, sorumlu, büro) as the groups of the shared "Filtreler" panel. */
function gruplar(f: Suzgec, secenekler: SuzgecSecenekleri): FiltreGrubu[] {
  return ALANLAR.map((a) => ({ id: a.alan, ad: a.ad, secili: f[a.alan], secenekler: secenekler[a.secenek], ...(a.tonlu ? { tonlu: true } : {}) }));
}

export function SuzgecCipleri({ f, onF }: { f: Suzgec; onF: (f: Suzgec) => void }) {
  return <FiltreCipleri gruplar={gruplar(f, SECENEKSIZ)} onDegis={(id, secili) => onF({ ...f, [id]: secili })} onTemizle={() => onF({ ...f, ...BOSALT })} />;
}

/** "Filtreler" of the Dosyalar list: the shared panel with this list's three groups. */
export function SuzgecPaneli({ f, onF, secenekler }: { f: Suzgec; onF: (f: Suzgec) => void; secenekler: SuzgecSecenekleri }) {
  return <FiltrePaneli gruplar={gruplar(f, secenekler)} onDegis={(id, secili) => onF({ ...f, [id]: secili })} onTemizle={() => onF({ ...f, ...BOSALT })} />;
}
