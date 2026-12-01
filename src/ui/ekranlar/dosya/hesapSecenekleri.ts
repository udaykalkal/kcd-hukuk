import type { DosyaTur } from "../../../alan/dosya/sorgular";
import { HESAP_MODULLERI } from "../../../servis/hesapModul";
import { HESAP_GRUPLARI } from "../hukuk/katalog";

/** What a file's İşlemler menu offers under "Hesapla": at most eight lines, the ones that fit the kind of file and its subject. */
const EN_COK = 8;

const katla = (s: string): string => s.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i");
const GENEL_KARTLAR = HESAP_GRUPLARI.flatMap((g) => g.var);

/** The name a lawyer reads for a calculator id; undefined when no such calculator exists (the line is then not offered). */
function hesapAdi(id: string): string | undefined {
  return HESAP_MODULLERI.find((m) => m.id === id)?.ad ?? GENEL_KARTLAR.find((k) => k.id === id)?.ad;
}

const KIRA = /kira|tahliye|ecrimisil/;
const IS = /isci|is akdi|kidem|ihbar|fazla mesai|isten cikar|is hukuku|iscilik/;

/** The calculators of a file, best fit first: the kind of file decides the base, the subject adds the field of law. */
export function hesapSecenekleri(tur: DosyaTur, dosya: { konu?: string }): { id: string; ad: string }[] {
  const konu = katla(dosya.konu ?? "");
  const ids: string[] =
    tur === "icra"
      ? ["icra-dosya", "icra-vekalet", "tahsil-harci", "faiz-kismi", "kamu-gecikme", ...(KIRA.test(konu) || /nafaka/.test(konu) ? ["nafaka-kira"] : [])]
      : tur === "dava"
        ? ["faiz-kismi", "harc", "vekalet", "karsi-vekalet", "gider", ...(IS.test(konu) ? ["kidem", "ihbar", "fazlamesai"] : []), ...(KIRA.test(konu) ? ["kirafarki", "ecrimisil", "kiraartisi"] : [])]
        : tur === "sorusturma"
          ? ["cezabelirleme", "adliparacezasi", "davazamanasimi", "cezazamanasimi", "infaztarihleri", "erteleme"]
          : ["arabuluculuk-dilimli", "faiz-kismi", ...(IS.test(konu) ? ["kidem"] : [])];
  return ids.flatMap((id) => {
    const ad = hesapAdi(id);
    return ad ? [{ id, ad }] : [];
  }).slice(0, EN_COK);
}

/** The address that opens a calculator with the dosya's own values (the Hesapla tab reads `modul`, the calculator reads `dosya`). */
export const hesapAdresi = (id: string, dosyaNo: string): string => `#hukuk?s=hesap&modul=${encodeURIComponent(id)}&dosya=${encodeURIComponent(dosyaNo)}`;
