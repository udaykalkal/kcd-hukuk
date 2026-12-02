import { DIGER_HESAPLAR } from "./digerIndeks";
import { HESAP_MODULLERI } from "./dizin";
import { HES_HESAPLARI } from "./hesapHes";
import { IS_CEZA_HESAPLARI } from "./isCezaIndeks";
import type { Alan } from "./isCezaKit";
import type { HesapModulu } from "./modul";
import { paketTanimlari } from "./paketler";

/** C-katalog: one entry per calculator, whatever screen draws it. */
export type HesapEkrani = "MOD" | "GEN" | "HES" | "PAKET"; // katman: baslik-degil

export interface HesapTanimi {
  /** Never changes. */
  id: string;
  ad: string;
  /** One line of what it works out. */
  ne: string;
  grup: string;
  ekran: HesapEkrani;
  alanlar: readonly Alan[];
  /** The Resmî tablolar names it can read (data: a calculator that reads none has an empty list). */
  tablolar: readonly string[];
  /** A package (a composition of calculators), not one of the 74. */
  paket?: true;
}

/** The calculators of the module form, as fields (a list becomes one field of kind "liste"). */
function modulAlanlari(m: HesapModulu): Alan[] {
  const alanlar: Alan[] = m.alanlar.map((a) => ({
    ad: a.ad,
    etiket: a.etiket,
    tur: a.tur === "onay" ? "evet" : a.tur,
    ...(a.secenekler ? { secenekler: a.secenekler.map((s) => ({ deger: s.id, etiket: s.ad })) } : {}),
    ...(a.varsayilan !== undefined ? { varsayilan: a.varsayilan } : {}),
    ...(a.not ? { not: a.not } : {}),
    ...(a.gorunur ? { gorunur: (g) => a.gorunur?.(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v ?? ""]))) ?? true } : {}),
  }));
  for (const l of m.listeler ?? []) alanlar.push({ ad: l.ad, etiket: l.etiket, tur: "liste" });
  return alanlar;
}

/** Tables a general calculator reads that are not fed to one of its fields (the screen reads them for the bordro). */
const EK_TABLO: Readonly<Record<string, readonly string[]>> = {
  bruttennete: ["asgari-ucret"],
  nettenbrute: ["asgari-ucret"],
};

function genelTablolar(id: string, alanlar: readonly Alan[]): string[] {
  const ad = new Set<string>();
  for (const a of alanlar) if (a.tablo) ad.add(a.tablo.ad);
  for (const t of EK_TABLO[id] ?? []) ad.add(t);
  return [...ad];
}

let onbellek: readonly HesapTanimi[] | null = null;

/** The 74 calculators in the order of the index page: the module forms, the two page forms, then iş hukuku / ceza, then the others. */
function yetmisDort(): HesapTanimi[] {
  return [
    ...HESAP_MODULLERI.map((m): HesapTanimi => ({ id: m.id, ad: m.ad, ne: m.ne, grup: m.grup, ekran: "MOD", alanlar: modulAlanlari(m), tablolar: [...m.tablolar] })),
    ...HES_HESAPLARI.map((h): HesapTanimi => ({ id: h.id, ad: h.ad, ne: h.ne, grup: h.grup, ekran: "HES", alanlar: h.alanlar, tablolar: [...h.tablolar] })),
    ...[...IS_CEZA_HESAPLARI, ...DIGER_HESAPLAR].map((h): HesapTanimi => ({ id: h.id, ad: h.ad, ne: h.ne, grup: h.grup, ekran: "GEN", alanlar: h.alanlar, tablolar: genelTablolar(h.id, h.alanlar) })),
  ];
}

/** All of the catalogue: the 74 calculators, then the three packages (`paket: true`, 20-K-08). */
export function hesapKatalogu(): readonly HesapTanimi[] {
  if (!onbellek) {
    const temel = yetmisDort();
    onbellek = [...temel, ...paketTanimlari(temel)];
  }
  return onbellek;
}

export function hesapTanimi(id: string): HesapTanimi | undefined {
  return hesapKatalogu().find((h) => h.id === id);
}
