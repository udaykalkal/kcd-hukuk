import { kayitAnahtari } from "../../cekirdek/kayit";
import { arabuluculukSatirlari, davaSatirlari, icraSatirlari, sorusturmaSatirlari, type OfisFotografi } from "./sorgular";

/**
 * The client's side on a file ("Müvekkilin sıfatı", contract C-sifat): the stored word, as the engine takes it as `sifat`
 * (Davacı, Davalı, Müdahil · Alacaklı, Borçlu · Müşteki, Mağdur, Suçtan zarar gören, Şüpheli). Empty when the lawyer has not
 * said, when the file is unknown or retired, or when the file's table has no such column. Nothing is guessed or written here.
 */
export function dosyaSifati(foto: OfisFotografi | null, kayitNo: string): string {
  const anahtar = kayitAnahtari(kayitNo);
  if (!foto || !anahtar || foto.emekli.has(anahtar)) return "";
  const gruplar = [davaSatirlari(foto.davalar), icraSatirlari(foto.icra), sorusturmaSatirlari(foto.sorusturma), arabuluculukSatirlari(foto.arabuluculuk)];
  for (const satirlar of gruplar) {
    const satir = satirlar.find((s) => kayitAnahtari(s.kayit ?? "") === anahtar);
    if (satir) return (satir.sifat ?? "").trim();
  }
  return "";
}
