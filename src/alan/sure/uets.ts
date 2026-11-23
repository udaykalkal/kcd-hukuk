import { tarihOku, type IsoTarih } from "../../cekirdek/tarih";

function ara(metin: string): string {
  return metin.normalize("NFC").toLocaleLowerCase("tr-TR").replace(/ı/g, "i");
}

/**
 * The arrival day, and only when the receipt sentence says the notice reached the address.
 * A footer that only names e-Tebligat is not UETS. The +5 days are applied later, by the calculator.
 */
export function uetsUlasmaGunu(metin: string): IsoTarih | null {
  const m = /(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*\d{4})\s+tarihinde\s+(?:alicinin\s+)?adres(?:ine|e)\s+ulaş/.exec(ara(metin));
  const ham = m?.[1]?.replace(/\s+/g, "");
  if (!ham) return null;
  const o = tarihOku(ham);
  return o.ok ? o.deger : null;
}
