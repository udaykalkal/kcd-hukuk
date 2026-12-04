import { describe, expect, it } from "vitest";
import { crc32, disaAktar } from "./disaAktar";

/**
 * Drafts written before the paper had formatting carry only text. Their files must stay byte for byte what they were: the UDF
 * size and CRC-32 below were taken from the writer as it was before 5.4g changed it; the Word ones from 2.25, which added the
 * page-number foot (the paper's own part and the styles were compared and are as before).
 */
const sade = [
  "İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE", "23.11.2026", "DAVACI : Kurgu & Ltd", "KONU : Alacak", "AÇIKLAMALAR", "1- Dava <haksızdır>.\tsekme", "", "Sonuç olarak talep ederiz.", "EKLER :", "Vekâletname", "Av. Ayşe Örnek",
].map((metin) => ({ metin }));
const ANTET = { tamAd: "KCD Hukuk", vekil: "Av. Ayşe Örnek", antet: "Adres satırı" };

describe("eski taslakların dosyası değişmez", () => {
  const durumlar = [
    ["docx", undefined, 5560, 780893757],
    ["docx", ANTET, 6145, 2401499662],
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
