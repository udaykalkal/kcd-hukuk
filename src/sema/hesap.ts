import type { AlanBaslik } from "./baslik";

/**
 * Heading lists only. Not imported by the client read cache, and never copied into .kcd/okuma.json.
 * HAT is ofis or deneme. SAĞLAYICI is any name. Many key rows per email.
 */

export const HESAP_ALAN: readonly AlanBaslik[] = [
  { alan: "eposta", basliklar: ["E-POSTA"], tur: "eposta", yazar: "ofis", gizlilik: "iletisim" },
  { alan: "ad", basliklar: ["AD"], tur: "metin", yazar: "ofis", gizlilik: "ad" },
  { alan: "sifre", basliklar: ["ŞİFRE"], tur: "metin", yazar: "ofis", gizlilik: "kimlik" },
];

export const ANAHTAR_ALAN: readonly AlanBaslik[] = [
  { alan: "eposta", basliklar: ["E-POSTA"], tur: "eposta", yazar: "ofis", gizlilik: "iletisim" },
  { alan: "saglayici", basliklar: ["SAĞLAYICI"], tur: "metin", yazar: "ofis", gizlilik: "-" },
  { alan: "hat", basliklar: ["HAT"], tur: "secim", yazar: "ofis", gizlilik: "-" },
  { alan: "anahtar", basliklar: ["ANAHTAR"], tur: "metin", yazar: "ofis", gizlilik: "kimlik" },
];

/** The login workbook (docs/KARARLAR.md Y-27). Never in the read cache, never sent to a model. */
export const HESAP_DOSYASI = "1uSPQub1J7QcCciLhpaOYcNdb9YfFCe3mNzFlVJAe6pE";
export const HESAP_SEKME_AD = { hesap: "HESAPLAR", anahtar: "ANAHTARLAR" } as const;
