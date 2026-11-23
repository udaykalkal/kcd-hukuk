import { red, tamam, type Sonuc } from "../cekirdek/yanit";

const KAYIT = /(?:YZ|EM|OZ|BK|[MDEGNT])-\d{4}(?:-[A-Za-z0-9]+)?(?!\d)/i;
const HANELI = /(?<!\d)\d{11}(?!\d)/;
const ESAS = /(?<!\d)\d{4}\s*\/\s*\d{1,6}(?!\d)/;
const SIRKET = /(?:\bLtd\b|\bŞti\b|A\.Ş\.)/;
const BELGE = /\[DOLDURULACAK|DOSYA NO|ESAS NO|DAVACI|DAVALI|AÇIKLAMALAR|SONUÇ VE İSTEM|MAHKEMESİ|HAKİMLİĞİ/;
const AD = /(?:^|[^\p{L}])\p{Lu}\p{Ll}+\s+\p{Lu}\p{Ll}+/u;

/** A free trial question. A case id, an esas, a client name, document text, and an 11-digit run are refused. */
export function denemeKabul(soru: string): Sonuc<string> {
  const metin = soru.trim();
  if (!metin) return red("soru_bos");
  if (KAYIT.test(metin) || HANELI.test(metin) || ESAS.test(metin) || SIRKET.test(metin) || BELGE.test(metin) || AD.test(metin)) {
    return red("deneme_yasak");
  }
  return tamam(metin);
}
