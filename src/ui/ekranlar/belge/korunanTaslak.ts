import { sablondanTaslakIcerigi, type EkSablonBaglami, type KagitDosya, type Taslak } from "../../../alan/belge/sorgular";
import { sablonuTani } from "../../../servis/korunanSablon";
import { hataMetni } from "../../../cekirdek/hata";
import type { Oturum } from "../../../oturum/oturum";
import { taslakSablondan, taslakYaz } from "./taslakDurum";
import { sablonAdi } from "./sablonAdi";

/** The template as it is in Drive, with its marked places. Throws the reason in words. */
export async function korunanAsliOku(o: Pick<Oturum, "drive">, id: string, tur: "udf" | "docx") {
  const drive = await o.drive();
  const kaynak = await drive?.oku(id);
  if (!kaynak) throw new Error("Drive bağlı değil; şablonun asıl dosyası okunamadı.");
  if (!kaynak.ok) throw new Error("Şablonun asıl dosyası okunamadı. " + hataMetni(kaynak.kod, kaynak.p));
  return sablonuTani(kaynak.deger, tur, id);
}

export async function korunanTaslakAc(
  o: Pick<Oturum, "drive">,
  sablon: { id: string; ad: string },
  tur: "udf" | "docx",
  dosya: KagitDosya,
  zaman: string,
  kim: string,
  talimat: string,
  ek: EkSablonBaglami = {},
  okunan?: Awaited<ReturnType<typeof sablonuTani>>,
) {
  const asil = okunan ?? (await korunanAsliOku(o, sablon.id, tur));
  const icerik = sablondanTaslakIcerigi(asil.alanlar.map((a) => "{{" + a + "}}").join("\n"), dosya, zaman, ek);
  const t = taslakSablondan(dosya, sablonAdi(sablon.ad), icerik, zaman, kim);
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
