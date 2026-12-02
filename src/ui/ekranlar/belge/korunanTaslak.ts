import { sablondanTaslakIcerigi, type EkSablonBaglami, type KagitDosya, type Taslak } from "../../../alan/belge/sorgular";
import { sablonuTani } from "../../../servis/korunanSablon";
import type { Oturum } from "../../../oturum/oturum";
import { taslakSablondan, taslakYaz } from "./taslakDurum";

export async function korunanTaslakAc(
  o: Pick<Oturum, "drive">,
  sablon: { id: string; ad: string },
  tur: "udf" | "docx",
  dosya: KagitDosya,
  zaman: string,
  kim: string,
  talimat: string,
  ek: EkSablonBaglami = {},
) {
  const drive = await o.drive();
  const kaynak = await drive?.oku(sablon.id);
  if (!kaynak?.ok)
    throw new Error("Şablonun asıl dosyasına erişilemedi. Drive bağlantısını ve dosya iznini kontrol edin.");
  const asil = await sablonuTani(kaynak.deger, tur, sablon.id);
  const icerik = sablondanTaslakIcerigi(asil.alanlar.map((a) => "{{" + a + "}}").join("\n"), dosya, zaman, ek);
  const t = taslakSablondan(dosya, sablon.ad.replace(/_+/g, " "), icerik, zaman, kim);
  const sonuc: Taslak = {
    ...t,
    asil,
    talimat,
    paragraflar: t.paragraflar
      .slice(0, asil.alanlar.length)
      .map((p) => ({ ...p, metin: p.metin.startsWith("[DOLDURULACAK:") ? "" : p.metin })),
  };
  taslakYaz(sonuc);
  return sonuc;
}
