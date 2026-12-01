import type { TurKarari } from "../../../alan/asistan/sorgular";
import { BELGE_TURLERI } from "../../../alan/belge/sorgular";
import type { AsistanIstegi } from "../../../servis/asistanIste";
import type { SeciliBelge } from "../belge/BelgeSecici";
import type { Mesaj } from "../belge/sohbetDurum";
import type { AcikTaslak } from "./konusmaTipleri";

type Izinli = Extract<TurKarari, { izinli: true }>;

/**
 * The request of one turn, from what `turKur` decided and what the lawyer chose. History: the last six turns of the conversation,
 * whatever document is open (the engine keeps each one's beginning and end). Only what the lawyer chose is read and sent.
 */
export function istekKur(p: {
  karar: Izinli;
  soru: string;
  yazTuru: string;
  adlariGizle: boolean;
  mesajlar: readonly Mesaj[];
  baglam: ReturnType<NonNullable<AcikTaslak["baglam"]>> | undefined;
  belgeler: readonly SeciliBelge[];
  dosyaNo: string | undefined;
  sablon: SeciliBelge | null;
  kaynaklar: readonly { ad: string; metin: string; belge?: true }[];
}): AsistanIstegi {
  const { karar: k, baglam: belge } = p;
  const gecmis = p.mesajlar.slice(-6).map((m) => `${m.kim === "ben" ? "Avukat" : "Asistan"}: ${m.metin}`).join("\n");
  const turAdi = k.motorIs === "yaz" ? BELGE_TURLERI.find((t) => t.id === p.yazTuru)?.ad : undefined;
  return {
    is: k.motorIs,
    soru: turAdi ? `${turAdi} yaz: ${p.soru}` : p.soru,
    adlariGizle: p.adlariGizle,
    ...(gecmis ? { konusma: gecmis } : {}),
    ...(belge?.secilen ? { secim: belge.secilen } : {}),
    ...(belge ? { acikBelge: { ad: belge.ad, metin: belge.metin } } : {}),
    belgeler: p.belgeler,
    ...(p.dosyaNo ? { dosya: p.dosyaNo } : {}),
    ...(k.rapor ? { rapor: k.rapor } : {}),
    ...(k.motorIs === "yaz" && p.sablon ? { sablon: p.sablon } : {}),
    ...(p.kaynaklar.length ? { ekKaynaklar: p.kaynaklar } : {}),
  };
}
