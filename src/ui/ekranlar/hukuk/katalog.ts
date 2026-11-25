import { AAUT } from "../../../servis/hesapla";
import { IS_CEZA_HESAPLARI } from "../../../servis/hesapIsCeza";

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
function isCezaKartlari(grup: "İş hukuku" | "Ceza"): HesapKarti[] {
  return IS_CEZA_HESAPLARI.filter((h) => h.grup === grup).map((h) => ({ id: h.id, ad: h.ad, ne: h.ne }));
}

/** The calculators by field of law (docs/PLAN.md 5.9c). A card exists only for a calculator that is built. */
export const HESAP_GRUPLARI: readonly HesapGrubu[] = [
  {
    ad: "Usul ve genel",
    var: [
      { id: "faiz", ad: "Faiz", ne: "Yasal, ticari avans, TTK 1530 ya da elle oranla dönem dönem faiz." },
      { id: "aaut", ad: AAUT, ne: "Maktu ile nispi tutarın büyüğü olarak vekâlet ücreti." },
      { id: "arabuluculuk", ad: "Arabuluculuk ücreti", ne: "Uzlaşılan tutar ve taraf sayısına göre ücret." },
      { id: "bilirkisi", ad: "Bilirkişi ücreti", ne: "Çalışma saatine göre taban ve saat ücreti." },
      { id: "gecikme", ad: "Gecikme zammı", ne: "6183, VUK ya da 5510 için aylık gecikme zammı." },
    ],
    yakinda: ["Harçlar", "Gider avansı", "Karşı vekâlet ücreti", "Tanık ücreti", "Damga vergisi"],
  },
  {
    ad: "İcra ve iflas",
    var: [],
    yakinda: ["İcra dosya hesabı", "Tahsil ve cezaevi harcı", "İcra vekâlet ücreti", "Kısmi tahsilat sırası", "Nafaka ve kira takibi", "İhale teminatı ve bedeli", "Sıra cetveli"],
  },
  {
    ad: "İş hukuku",
    var: [{ id: "asgari", ad: "Asgari ücret", ne: "Brüt ücretin asgari ücretle farkı; tavan girilmişse kıdem tavanı." }, ...isCezaKartlari("İş hukuku")],
    yakinda: ["SGK rücu"],
  },
  {
    ad: "Ceza",
    var: [{ id: "infaz", ad: "İnfaz", ne: "Koşullu salıverilmeye kadar çekilecek süre." }, ...isCezaKartlari("Ceza")],
    yakinda: [],
  },
  { ad: "Aile ve miras", var: [], yakinda: ["Nafaka artışı", "Katılma alacağı", "Miras payları", "Saklı pay ve tenkis", "Veraset ve intikal vergisi"] },
  { ad: "Kira ve taşınmaz", var: [], yakinda: ["Kira artışı", "Beş yıl sonrası kira tespiti", "Ecrimisil", "Tapu harcı", "Değer artış kazancı", "Kamulaştırma bedeli faizi"] },
  { ad: "Tazminat", var: [], yakinda: ["Değer kaybı", "Araç mahrumiyeti", "Kusura göre paylaştırma", "Destekten yoksun kalma"] },
  { ad: "Ticaret", var: [], yakinda: ["Pay devrinde vergi ve harç", "Toplantı ve karar nisapları", "Yedek akçe ve kâr payı", "Çek ve senet zamanaşımı", "Konkordato süreleri"] },
  { ad: "Vergi ve idare", var: [], yakinda: ["Vergi gecikme faizi", "Vergi cezasında indirim", "Dava açma süreleri"] },
];

export function hesapKarti(id: string): HesapKarti | undefined {
  return HESAP_GRUPLARI.flatMap((g) => g.var).find((k) => k.id === id);
}

export function hesapGrubu(id: string): string {
  return HESAP_GRUPLARI.find((g) => g.var.some((k) => k.id === id))?.ad ?? "";
}
