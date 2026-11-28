import { atifListeMetni, type HukukiSoru, type Yon } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import type { Oturum } from "../../../oturum/oturum";
import type { SecilenKarar } from "./BelgeIctihat";
import { kaydedildi } from "../../../oturum/kayitSonucu";

/**
 * A decision goes to the dosya's Emsal list, which is also the office's Emsal library; the legal question is its note and
 * lehe/aleyhe its side. Answers the line to show, or null when there was nothing to write (one already there is not added twice).
 */
export async function emsalDosyayaKaydet(islem: Pick<Oturum, "komut" | "komutNo">, dosyaNo: string, k: SecilenKarar, soru?: HukukiSoru, yon?: Yon): Promise<{ hata: boolean; metin: string } | null> {
  const y = await islem.komut("emsalEkle", {
    komutId: islem.komutNo(),
    dosya: dosyaNo,
    kunye: atifListeMetni(k),
    ...(soru?.soru ? { not: `Hukuki soru: ${soru.soru}` } : {}),
    ...(yon === "lehe" ? { lehe: "Lehe" } : yon === "aleyhe" ? { lehe: "Aleyhe" } : {}),
  });
  const yanit = y.yanit;
  if (yanit.durum === "reddedildi") return yanit.kod === "zaten_var" ? null : { hata: true, metin: `Emsal listesine eklenemedi. ${hataMetni(yanit.kod, yanit.p ?? {})}` };
  if (kaydedildi(y)) return { hata: false, metin: "Karar dosyanın Emsal listesine de eklendi." };
  return { hata: true, metin: "Emsal listesine henüz yazılmadı: Yazılmayı bekleyenler listesinde." };
}
