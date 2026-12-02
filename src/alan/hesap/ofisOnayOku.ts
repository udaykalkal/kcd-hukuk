import { kayitAnahtari } from "../../cekirdek/kayit";
import { metin, type DosyaDeposu } from "../dosya/depo";

/** The JSON value of one AYARLAR row, or undefined (not there, or not JSON). */
export function ayarDegeriOku(depo: DosyaDeposu, anahtar: string): unknown {
  const k = depo.baglantiTablolari?.ayar?.kayitlar.find((x) => kayitAnahtari(x.kayitNo) === kayitAnahtari(anahtar));
  const ham = k ? metin(k, "deger").trim() : "";
  if (!ham) return undefined;
  try {
    return JSON.parse(ham) as unknown;
  } catch {
    return undefined;
  }
}
