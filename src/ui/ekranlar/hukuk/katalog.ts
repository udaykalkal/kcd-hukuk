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
}

/** The cards of the calculators described by their fields (src/alan/hesap). */
function isCezaKartlari(grup: HesapTanim["grup"]): HesapKarti[] {
  return [...IS_CEZA_HESAPLARI, ...DIGER_HESAPLAR].filter((h) => h.grup === grup).map((h) => ({ id: h.id, ad: h.ad, ne: h.ne }));
}

/** The calculators by field of law. A card exists only for a calculator that is built. */
export const HESAP_GRUPLARI: readonly HesapGrubu[] = [
  {
    ad: "Usul ve genel",
    var: [
      { id: "bilirkisi", ad: "Bilirkişi ücreti", ne: "Görevlendirme tarihindeki tarife, belgeli gider veya özel saatlik tahmin." },
    ],
  },
  {
    ad: "İcra ve iflas",
    var: [],
  },
  {
    ad: "İş hukuku",
    var: [{ id: "asgari", ad: "Asgari ücret", ne: "Brüt ücretin asgari ücretle farkı; tavan girilmişse kıdem tavanı." }, ...isCezaKartlari("İş hukuku")],
  },
  {
    ad: "Ceza",
    var: isCezaKartlari("Ceza"),
  },
  { ad: "Aile ve miras", var: isCezaKartlari("Aile ve miras") },
  { ad: "Kira ve taşınmaz", var: isCezaKartlari("Kira ve taşınmaz") },
  { ad: "Tazminat", var: isCezaKartlari("Tazminat") },
  { ad: "Ticaret", var: isCezaKartlari("Ticaret") },
  { ad: "Vergi ve idare", var: isCezaKartlari("Vergi ve idare") },
];

export function hesapKarti(id: string): HesapKarti | undefined {
  return HESAP_GRUPLARI.flatMap((g) => g.var).find((k) => k.id === id);
}

export function hesapGrubu(id: string): string {
  return HESAP_GRUPLARI.find((g) => g.var.some((k) => k.id === id))?.ad ?? "";
}
