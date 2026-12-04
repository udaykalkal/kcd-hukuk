import type { ReactNode } from "react";
import type { Suzgec } from "../../../alan/dosya/sorguListe";
import { ESKI_KAYITLAR_ACIKLAMASI, FiltreCipleri, FiltrePaneli, type FiltreGrubu, type Secenek } from "../ortak/FiltrePaneli";
import { useBuro } from "../../kancalar";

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

/** Closed files are kept out of the list until this is ticked ("Eski kayıtlar"); `adet` is how many there are. Nothing is deleted. */
export interface EskiKayitlar {
  acik: boolean;
  adet: number;
  onDegis: (acik: boolean) => void;
}
export const ESKI_SECENEK = "Kapanmış dosyaları göster";

/** The Dosyalar filters as the groups of the shared "Filtreler" panel. */
/** The ready-made views of the Dosyalar list ("Benim", "Bu hafta duruşmalı"…): one choice at most, the first group of the filter. */
export interface Gorunumler {
  deger: string;
  secenekler: readonly { id: string; ad: string; adet: number }[];
  onDegis: (id: string) => void;
}
const GORUNUM_HEPSI = "hepsi";

function gruplar(f: Suzgec, secenekler: SuzgecSecenekleri, eski?: EskiKayitlar, gorunum?: Gorunumler): FiltreGrubu[] {
  const g: FiltreGrubu[] = gorunum ? [{ id: "gorunum", ad: "Görünüm", secili: gorunum.deger === GORUNUM_HEPSI ? [] : [gorunum.deger], secenekler: gorunum.secenekler.filter((x) => x.id !== GORUNUM_HEPSI).map((x) => ({ deger: x.id, etiket: x.ad, adet: x.adet })) }] : [];
  g.push(...ALANLAR.map((a): FiltreGrubu => ({ id: a.alan, ad: a.ad, secili: f[a.alan], secenekler: secenekler[a.secenek], ...(a.tonlu ? { tonlu: true } : {}), ...(a.aranabilir ? { aranabilir: true } : {}) })));
  if (eski && (eski.adet > 0 || eski.acik)) g.push({ id: "eski", ad: "Eski kayıtlar", aciklama: ESKI_KAYITLAR_ACIKLAMASI, secili: eski.acik ? [ESKI_SECENEK] : [], secenekler: [{ deger: ESKI_SECENEK, adet: eski.adet }] });
  return g;
}

/** A change of one group: the "eski" group is the page's own switch, the others are fields of the filter. */
function degisim(f: Suzgec, onF: (f: Suzgec) => void, eski: EskiKayitlar | undefined, gorunum?: Gorunumler) {
  return (id: string, secili: string[]) => {
    if (id === "gorunum") return gorunum?.onDegis(secili.filter((x) => x !== gorunum.deger).pop() ?? GORUNUM_HEPSI);
    return id === "eski" ? eski?.onDegis(secili.length > 0) : onF({ ...f, [id]: secili });
  };
}

export function SuzgecCipleri({ f, onF, eski, gorunum }: { f: Suzgec; onF: (f: Suzgec) => void; eski?: EskiKayitlar; gorunum?: Gorunumler }) {
  return <FiltreCipleri gruplar={gruplar(f, SECENEKSIZ, eski, gorunum)} onDegis={degisim(f, onF, eski, gorunum)} onTemizle={() => { onF({ ...f, ...BOSALT, ...(gorunum ? { gorunum: "hepsi" as const } : {}) }); eski?.onDegis(false); }} />;
}

/** "Filtreler" of a Dosyalar or Müvekkiller list: the shared panel with the groups this list has choices for. */
export function SuzgecPaneli({ f, onF, secenekler, ek, eski, gorunum }: { f: Suzgec; onF: (f: Suzgec) => void; secenekler: SuzgecSecenekleri; ek?: ReactNode; eski?: EskiKayitlar; gorunum?: Gorunumler }) {
  // with two or more büros the switch is the one büro filter
  const { coklu } = useBuro();
  return <FiltrePaneli gruplar={gruplar(f, secenekler, eski, gorunum).filter((g) => !(coklu && g.id === "burolar"))} onDegis={degisim(f, onF, eski, gorunum)} onTemizle={() => { onF({ ...f, ...BOSALT, ...(gorunum ? { gorunum: "hepsi" as const } : {}) }); eski?.onDegis(false); }} ek={ek} />;
}
