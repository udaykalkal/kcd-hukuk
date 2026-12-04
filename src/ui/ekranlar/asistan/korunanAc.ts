import type { Magaza } from "../../../oturum/baglan";
import type { Oturum } from "../../../oturum/oturum";
import type { SeciliBelge } from "../belge/BelgeSecici";
import { korunanTaslakAc } from "../belge/korunanTaslak";
import { taslakYaz } from "../belge/taslakDurum";
import { sablonKagidi } from "./sablonKagidi";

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
  /** The büro to name when there is no file. */
  buro?: string;
  simdi: string;
  kim: string;
  soru: string;
  okunacaklar: readonly SeciliBelge[];
  ekler: readonly { ad: string; metin: string; belge?: true }[];
}): Promise<string> {
  // the file's facts: the program fills what it knows itself
  const { dosya: d, ek } = sablonKagidi(o.magaza, o.dosyaNo, o.simdi.slice(0, 10), o.buro);
  const t = await korunanTaslakAc(o.islem, o.sablon, o.tur, d, o.simdi, o.kim, o.soru, ek);
  taslakYaz({ ...t, okunacaklar: [...o.okunacaklar], ekler: [...o.ekler] });
  return t.id;
}
