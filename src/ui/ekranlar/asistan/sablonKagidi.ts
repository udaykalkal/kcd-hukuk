import { dosyaBul } from "../../../alan/dosya/sorgular";
import { dosyaSifati } from "../../../alan/dosya/sorguSifat";
import type { EkSablonBaglami, KagitDosya } from "../../../alan/belge/sorgular";
import type { Magaza } from "../../../oturum/baglan";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { belgeBaglami } from "../belge/belgeBaglami";
import { kagitDosyasi } from "../belge/kagitDosya";

/**
 * What a template's marks are filled from: the file's own fields, the client's side as the file stores it (never an empty
 * guess), the open deadline's last day, the last service and the büro's name
 * (`buroKodu` is the one to use when there is no file).
 */
export function sablonKagidi(magaza: Magaza | null, dosyaNo: string | undefined, gun: string, buroKodu = ""): { dosya: KagitDosya; ek: EkSablonBaglami } {
  const foto = ofisFotografi(magaza);
  const bulunan = dosyaNo ? dosyaBul(izgaraGorunumu(foto), dosyaNo) : null;
  const d0 = bulunan ? kagitDosyasi(bulunan.tur, bulunan.satir) : kagitDosyasi("dava", { kayit: dosyaNo ?? "" });
  const dosya = dosyaNo ? { ...d0, sifat: dosyaSifati(foto, dosyaNo) } : d0;
  return { dosya, ek: belgeBaglami(magaza, dosya, gun, buroKodu).ek };
}
