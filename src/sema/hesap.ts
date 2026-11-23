import type { AlanBaslik } from "./baslik";

/**
 * Heading lists only. Not imported by the client read cache, and never copied into .kcd/okuma.json.
 * HAT is ofis or deneme. SAĞLAYICI is any name. Many key rows per email.
 */

export const HESAP_ALAN: readonly AlanBaslik[] = [
  { alan: "eposta", basliklar: ["E-POSTA"] },
  { alan: "ad", basliklar: ["AD"] },
  { alan: "sifre", basliklar: ["ŞİFRE"] },
];

export const ANAHTAR_ALAN: readonly AlanBaslik[] = [
  { alan: "eposta", basliklar: ["E-POSTA"] },
  { alan: "saglayici", basliklar: ["SAĞLAYICI"] },
  { alan: "hat", basliklar: ["HAT"] },
  { alan: "anahtar", basliklar: ["ANAHTAR"] },
];
