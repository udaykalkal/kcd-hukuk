import { describe, expect, it } from "vitest";
import { crc32, disaAktar } from "./disaAktar";

/**
 * Drafts written before the paper had formatting carry only text. Their files must stay byte for byte what they were: the size and
 * CRC-32 below were taken from the writer as it was before 5.4g changed it.
 */
const sade = [
  "İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE", "23.11.2026", "DAVACI : Kurgu & Ltd", "KONU : Alacak", "AÇIKLAMALAR", "1- Dava <haksızdır>.\tsekme", "", "Sonuç olarak talep ederiz.", "EKLER :", "Vekâletname", "Av. Ayşe Örnek",
].map((metin) => ({ metin }));
const ANTET = { tamAd: "KCD Hukuk", vekil: "Av. Ayşe Örnek", antet: "Adres satırı" };

describe("eski taslakların dosyası değişmez", () => {
  const durumlar = [
    ["docx", undefined, 4597, 3338676782],
    ["docx", ANTET, 5182, 2843412115],
    ["udf", undefined, 2887, 948054048],
    ["udf", ANTET, 3570, 3970886071],
  ] as const;
  for (const [bicim, antet, boy, crc] of durumlar) {
    it(`${bicim}${antet ? " with letterhead" : ""}: same bytes as before`, () => {
      const r = disaAktar(sade, bicim, antet);
      expect(r.ok).toBe(true);
      const bayt = r.ok ? r.deger : new Uint8Array();
      expect([bayt.length, crc32(bayt)]).toEqual([boy, crc]);
    });
  }
});
