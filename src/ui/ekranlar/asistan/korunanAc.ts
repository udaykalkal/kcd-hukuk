import { dosyaBul } from "../../../alan/dosya/sorgular";
import { dosyaSifati } from "../../../alan/dosya/sorguSifat";
import type { Magaza } from "../../../oturum/baglan";
import { ofisFotografi } from "../../../oturum/ortak";
import type { Oturum } from "../../../oturum/oturum";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import type { SeciliBelge } from "../belge/BelgeSecici";
import { kagitDosyasi } from "../belge/kagitDosya";
import { korunanTaslakAc } from "../belge/korunanTaslak";
import { taslakYaz } from "../belge/taslakDurum";

/**
 * A protected template (Word, UDF) chosen for a petition: the editor opens on its fields, no model is called. The draft keeps the
 * documents and files that were chosen. Returns the draft's id; throws the reason in words when the template cannot be read.
 */
export async function korunanSablonuAc(o: {
  islem: Pick<Oturum, "drive">;
  magaza: Magaza | null;
  sablon: SeciliBelge;
  tur: "docx" | "udf";
  dosyaNo: string | undefined;
  simdi: string;
  kim: string;
  soru: string;
  okunacaklar: readonly SeciliBelge[];
  ekler: readonly { ad: string; metin: string; belge?: true }[];
}): Promise<string> {
  const foto = ofisFotografi(o.magaza);
  const bulunan = o.dosyaNo ? dosyaBul(izgaraGorunumu(foto), o.dosyaNo) : null;
  const d0 = bulunan ? kagitDosyasi(bulunan.tur, bulunan.satir) : kagitDosyasi("dava", { kayit: o.dosyaNo ?? "" });
  // the client's side as the file stores it (C-sifat), never an empty guess
  const d = o.dosyaNo ? { ...d0, sifat: dosyaSifati(foto, o.dosyaNo) } : d0;
  const t = await korunanTaslakAc(o.islem, o.sablon, o.tur, d, o.simdi, o.kim, o.soru);
  taslakYaz({ ...t, okunacaklar: [...o.okunacaklar], ekler: [...o.ekler] });
  return t.id;
}
