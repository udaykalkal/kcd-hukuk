import { DIGER_HESAPLAR, IS_CEZA_HESAPLARI, type HesapTanim } from "../../../servis/hesapIsCeza";

export interface HesapKarti {
  id: string;
  ad: string;
  /** One line of what it works out; no legal figure in it. */
  ne: string;
}

export interface HesapGrubu {
  ad: string;
  var: readonly HesapKarti[];
  /** Planned (docs/PLAN.md 5.9c), not built: listed quietly, never as a card. */
  yakinda: readonly string[];
}

/** The cards of the calculators described by their fields (src/alan/hesap). */
function isCezaKartlari(grup: HesapTanim["grup"]): HesapKarti[] {
  return [...IS_CEZA_HESAPLARI, ...DIGER_HESAPLAR].filter((h) => h.grup === grup).map((h) => ({ id: h.id, ad: h.ad, ne: h.ne }));
}

/** The calculators by field of law (docs/PLAN.md 5.9c). A card exists only for a calculator that is built. */
export const HESAP_GRUPLARI: readonly HesapGrubu[] = [
  {
    ad: "Usul ve genel",
    var: [
      { id: "bilirkisi", ad: "Bilirkişi ücreti", ne: "Çalışma saatine göre taban ve saat ücreti." },
    ],
    yakinda: [],
  },
  {
    ad: "İcra ve iflas",
    var: [],
    yakinda: [],
  },
  {
    ad: "İş hukuku",
    var: [{ id: "asgari", ad: "Asgari ücret", ne: "Brüt ücretin asgari ücretle farkı; tavan girilmişse kıdem tavanı." }, ...isCezaKartlari("İş hukuku")],
    yakinda: ["SGK rücu"],
  },
  {
    ad: "Ceza",
    var: isCezaKartlari("Ceza"),
    yakinda: [],
  },
  { ad: "Aile ve miras", var: isCezaKartlari("Aile ve miras"), yakinda: [] },
  { ad: "Kira ve taşınmaz", var: isCezaKartlari("Kira ve taşınmaz"), yakinda: [] },
  { ad: "Tazminat", var: isCezaKartlari("Tazminat"), yakinda: [] },
  { ad: "Ticaret", var: isCezaKartlari("Ticaret"), yakinda: ["Pay devrinde vergi ve harç"] },
  { ad: "Vergi ve idare", var: isCezaKartlari("Vergi ve idare"), yakinda: [] },
];

export function hesapKarti(id: string): HesapKarti | undefined {
  return HESAP_GRUPLARI.flatMap((g) => g.var).find((k) => k.id === id);
}

export function hesapGrubu(id: string): string {
  return HESAP_GRUPLARI.find((g) => g.var.some((k) => k.id === id))?.ad ?? "";
}
