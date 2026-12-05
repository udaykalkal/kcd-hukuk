import type { TurKarari } from "../../../alan/asistan/sorgular";
import type { AsistanIstegi } from "../../../servis/asistanIste";
import type { SeciliBelge } from "../belge/BelgeSecici";
import type { Mesaj } from "../belge/sohbetDurum";
import type { DosyaDeposu } from "../../../alan/dosya/depo";
import type { AcikTaslak } from "./konusmaTipleri";
import { asistanNotlari } from "./notFiltre";
import { istekOnayi } from "./ofisOnaylari";

type Izinli = Extract<TurKarari, { izinli: true }>;

const TAM_BELGE_NOTU = "Düzenlenecek seçim belgenin tamamıdır. Yanıtta belgenin tamamını baştan sona ver: değişmeyen paragrafları harfi harfine koru, hiçbirini atlama veya özetleme.";

/**
 * The request of one turn, from what `turKur` decided and what the lawyer chose. History: the last six turns of the conversation,
 * whatever document is open (the engine keeps each one's beginning and end). Only what the lawyer chose is read and sent.
 */
export function istekKur(p: {
  karar: Izinli;
  soru: string;
  adlariGizle: boolean;
  mesajlar: readonly Mesaj[];
  baglam: (ReturnType<NonNullable<AcikTaslak["baglam"]>> & { /** The whole paper is what is edited (`duzenlemeBaglami`). */ tum?: true }) | undefined;
  belgeler: readonly SeciliBelge[];
  dosyaNo: string | undefined;
  sablon: SeciliBelge | null;
  kaynaklar: readonly { ad: string; metin: string; belge?: true }[];
  /** The office store: the lawyers' confirmed legal rows reach the check of the answer and the drafting notes (20-UA-03). Absent = the plain rows. */
  depo?: DosyaDeposu | null;
  bugun?: string;
  /** The file's notes with their types; only the plain ones are handed to the request (20-UA-04). Absent = the request carries none and the engine reads the file's own note field as before. */
  notlar?: readonly { metin: string; tur?: string }[];
  /** This conversation was already tied to a file (a source of a file was ticked in it): the web is never used in it. */
  dosyaBagli?: boolean;
  /** The “Web’de ara” switch of the box is on (2.22.3: off until the lawyer turns it on). */
  webde?: boolean;
  /** The büro a paper is drafted for, when the office has more than one. */
  buro?: string | undefined;
}): AsistanIstegi {
  const { karar: k, baglam: belge } = p;
  const gecmis = p.mesajlar.slice(-6).map((m) => `${m.kim === "ben" ? "Avukat" : "Asistan"}: ${m.metin}`).join("\n");
  const soru = p.soru;
  const onay = istekOnayi(p.depo ?? null, { is: k.motorIs, soru, sablonAd: k.motorIs === "yaz" && p.sablon ? p.sablon.ad : "", dosyaNo: p.dosyaNo, bugun: p.bugun ?? "" });
  // web search (2.22.1): only a plain question with nothing of the office in it: no file, no ticked or added source, no open paper, no template, no selection
  const webIzinli = p.webde === true && k.motorIs === "cevap" && !p.dosyaNo && !p.dosyaBagli && p.belgeler.length === 0 && p.kaynaklar.length === 0 && !belge && !p.sablon;
  return {
    is: k.motorIs,
    soru,
    ...(webIzinli ? { web: true } : {}),
    adlariGizle: p.adlariGizle,
    ...(k.klasorOkunmadi ? { klasorOkunmadi: true } : {}),
    ...(gecmis ? { konusma: gecmis } : {}),
    ...(belge?.secilen ? { secim: belge.secilen } : {}),
    // a whole-paper edit already carries the whole paper as the words to edit: it is not sent twice
    ...(belge && !belge.tum ? { acikBelge: { ad: belge.ad, metin: belge.metin } } : {}),
    belgeler: p.belgeler,
    ...(p.dosyaNo ? { dosya: p.dosyaNo } : {}),
    ...(k.rapor ? { rapor: k.rapor } : {}),
    ...(k.motorIs === "yaz" && p.sablon ? { sablon: p.sablon } : {}),
    ...(p.buro && (k.motorIs === "yaz" || k.motorIs === "eposta" || k.motorIs === "rapor") ? { buroAdi: p.buro } : {}),
    ...(p.kaynaklar.length ? { ekKaynaklar: p.kaynaklar } : {}),
    ...(p.notlar ? { notlar: asistanNotlari(p.notlar) } : {}),
    ...(onay.kurallar ? { kurallar: onay.kurallar } : {}),
    ...(onay.belgeNotlari || belge?.tum ? { belgeNotlari: [...(onay.belgeNotlari ?? []), ...(belge?.tum ? [TAM_BELGE_NOTU] : [])] } : {}),
  };
}
