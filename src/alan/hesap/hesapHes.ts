import { BILIRKISI_MERCILERI } from "../hukuk/bilirkisiTarife";
import type { Alan } from "./isCezaKit";

/**
 * The two calculators whose forms live on the Hesapla page (`bilirkisi`, `asgari`), described as fields so that the
 * catalogue (C-katalog) holds all 74 in one shape. The keys are the ones the page's form already uses.
 */
export interface HesHesabi {
  id: "bilirkisi" | "asgari";
  grup: "Usul ve genel" | "İş hukuku";
  ad: string;
  ne: string;
  alanlar: readonly Alan[];
  tablolar: readonly string[];
}

const merciler = BILIRKISI_MERCILERI.map(([deger, etiket]) => ({ deger, etiket }));

export const HES_HESAPLARI: readonly HesHesabi[] = [
  {
    id: "bilirkisi",
    grup: "Usul ve genel",
    ad: "Bilirkişi ücreti",
    ne: "Görevlendirme tarihindeki tarife, belgeli gider veya özel saatlik tahmin.",
    tablolar: ["bilirkisi"],
    alanlar: [
      { ad: "mod", etiket: "Hesap türü", tur: "secim", varsayilan: "resmi", secenekler: [{ deger: "resmi", etiket: "Görevlendirme tarifesi" }, { deger: "ozel", etiket: "Özel saatlik çalışma tahmini" }] },
      { ad: "tarih", etiket: "Görevlendirme tarihi", tur: "tarih", gorunur: (g) => (g.mod ?? "resmi") === "resmi" },
      { ad: "kisi", etiket: "Bilirkişi türü", tur: "secim", varsayilan: "gercek", secenekler: [{ deger: "gercek", etiket: "Gerçek kişi" }, { deger: "tuzel", etiket: "Özel hukuk tüzel kişisi" }], gorunur: (g) => (g.mod ?? "resmi") === "resmi" },
      { ad: "merci", etiket: "Görevlendiren merci", tur: "secim", secenekler: merciler, gorunur: (g) => (g.mod ?? "resmi") === "resmi" },
      { ad: "rapor", etiket: "Rapor türü", tur: "secim", varsayilan: "ilk", secenekler: [{ deger: "ilk", etiket: "İlk rapor" }, { deger: "yeni-soru", etiket: "Ek rapor · yeni soru" }, { deger: "tamamlama", etiket: "Ek rapor · eksiklik veya cevapsız soru" }], gorunur: (g) => (g.mod ?? "resmi") === "resmi" },
      { ad: "odeme", etiket: "Ödeme kararı", tur: "secim", varsayilan: "normal", secenekler: [{ deger: "normal", etiket: "Tarife veya merciin belirlediği tutar" }, { deger: "yok", etiket: "Ücret ve gider ödenmemesi kararı" }], gorunur: (g) => (g.mod ?? "resmi") === "resmi" },
      { ad: "takdir", etiket: "Merci tarafından takdir edilen brüt ücret", tur: "para", istege: true, gorunur: (g) => (g.mod ?? "resmi") === "resmi" },
      { ad: "karar", etiket: "Merci kararının tarihi veya numarası", tur: "metin", istege: true, gorunur: (g) => (g.mod ?? "resmi") === "resmi" },
      { ad: "gider", etiket: "Belgeli gider", tur: "para", istege: true, gorunur: (g) => (g.mod ?? "resmi") === "resmi" },
      { ad: "belge", etiket: "Gider belgesi numarası", tur: "metin", istege: true, gorunur: (g) => (g.mod ?? "resmi") === "resmi" },
      { ad: "saat", etiket: "Çalışma saati", tur: "sayi", gorunur: (g) => g.mod === "ozel" },
      { ad: "taban", etiket: "Taban ücret", tur: "para", tablo: { ad: "bilirkisi", baslik: "Bilirkişi ücreti", deger: "Taban ücret" }, gorunur: (g) => g.mod === "ozel" },
      { ad: "saatUcreti", etiket: "Saat ücreti", tur: "para", tablo: { ad: "bilirkisi", baslik: "Bilirkişi ücreti", deger: "Saat ücreti" }, gorunur: (g) => g.mod === "ozel" },
    ],
  },
  {
    id: "asgari",
    grup: "İş hukuku",
    ad: "Asgari ücret",
    ne: "Brüt ücretin asgari ücretle farkı; tavan girilmişse kıdem tavanı.",
    tablolar: ["asgari-ucret", "kidem-tavani"],
    alanlar: [
      { ad: "brut", etiket: "Aylık brüt ücret", tur: "para" },
      { ad: "tarih", etiket: "Ücretin geçerli olduğu tarih", tur: "tarih" },
      { ad: "asgari", etiket: "Brüt asgari ücret", tur: "para", tablo: { ad: "asgari-ucret", baslik: "Asgari ücret", deger: "Brüt asgari ücret", donem: "tarih" } },
      { ad: "tavan", etiket: "Kıdem tazminatı tavanı", tur: "para", istege: true, not: "Boş bırakılırsa tavan gösterilmez", tablo: { ad: "kidem-tavani", baslik: "Kıdem tazminatı tavanı", deger: "Kıdem tazminatı tavanı" } },
    ],
  },
];
