import type { HataKodu } from "../cekirdek/hata";
import { alintiDogrula, kapsamSatiri, maskeSayilari } from "../gizlilik/denet";
import { hazirla, type IstekDosya, type RaporTuru } from "../gizlilik/hazirla";
import { belgeButcesiAdil, kesSecenegi } from "../gizlilik/kes";
import { VARSAYILAN_BUTCE } from "../oturum/modelButcesi";

export type BelgeIs = "cevap" | "rapor" | "yaz";

const CUMLE: Record<BelgeIs, string> = {
  cevap: "Hiç belge seçilmedi. Yalnız dosya bilgileriyle yanıtlansın mı?",
  rapor: "Hiç belge seçilmedi. Yalnız dosya bilgileriyle hazırlansın mı?",
  yaz: "Hiç belge seçilmedi. Yalnız dosya bilgileriyle yazılsın mı?",
};

export interface BelgeDosyasi {
  id: string;
  ad: string;
  metin: string;
  isaretli: boolean;
  okunamadi?: boolean;
}

export interface BelgeIstegiGirdi {
  is: BelgeIs;
  soru: string;
  dosya?: IstekDosya;
  belgeler: BelgeDosyasi[];
  acikBelge?: { ad: string; metin: string };
  talimat?: string;
  onay: boolean;
  deneme: boolean;
  simdi: string;
  kim: string;
  alintilar?: string[];
}

export type BelgeIstegiSonuc =
  | { durum: "sor"; cumle: string }
  | { durum: "hazir"; iz: string; kapsam: string; alintilar: { metin: string; sonuc: "dogrulandi" | "dogrulanamadi" }[] }
  | { durum: "red"; kod: HataKodu; p?: Record<string, string> };

/** Prepares Sor, Rapor, or Yaz and stops. It never calls a model. */
export function belgeIstegi(girdi: BelgeIstegiGirdi): BelgeIstegiSonuc {
  if (girdi.deneme) return { durum: "red", kod: "deneme_yasak" };
  if (!girdi.soru.trim()) return { durum: "red", kod: "soru_bos" };
  const secili = girdi.belgeler.some((b) => b.isaretli);
  if (!secili && !girdi.onay) return { durum: "sor", cumle: CUMLE[girdi.is] };

  const okunan = girdi.belgeler.filter((b) => b.isaretli && !b.okunamadi);
  const rapor: RaporTuru | undefined = girdi.is === "rapor" ? "Durum" : undefined;
  const hazir = hazirla({
    is: girdi.is,
    soru: girdi.soru,
    belgeler: okunan.map((b) => ({ id: b.id, ad: b.ad, metin: b.metin, isaretli: true })),
    gizlenecekTutarlar: [],
    simdi: girdi.simdi,
    kim: girdi.kim,
    ...(girdi.dosya ? { dosya: girdi.dosya } : {}),
    ...(girdi.acikBelge ? { acikBelge: girdi.acikBelge } : {}),
    ...(girdi.talimat ? { talimat: girdi.talimat } : {}),
    ...(rapor ? { rapor } : {}),
  });
  if (!hazir.ok) return hazir.p ? { durum: "red", kod: hazir.kod, p: hazir.p } : { durum: "red", kod: hazir.kod };

  const gizlenenTutar = Number(/Gelir tutarı gizlendi: (\d+)/.exec(hazir.deger.iz)?.[1] ?? 0);
  // the same fair budget the gate applies, so the line says what was sent
  const butce = belgeButcesiAdil(okunan, VARSAYILAN_BUTCE.toplam, VARSAYILAN_BUTCE.her, girdi.soru, kesSecenegi(girdi.is));
  const giden = new Map(butce.alinan.map((b) => [b.id, b.kisaltildi] as const));
  const kapsam = kapsamSatiri({
    okunan: girdi.belgeler.filter((b) => b.isaretli && (b.okunamadi || giden.has(b.id))).map((b) => (b.okunamadi ? { ad: b.ad, okunamadi: true as const } : { ad: b.ad, ...(giden.get(b.id) ? { kisaltildi: true } : {}) })),
    sigmayan: okunan.filter((b) => !giden.has(b.id)).map((b) => b.ad),
    secilmeyen: girdi.belgeler.filter((b) => !b.isaretli).length,
    gizlenenTutar,
    maskeli: maskeSayilari(hazir.deger.iz),
  });
  const govde = okunan.map((b) => b.metin).join("\n");
  const alintilar = (girdi.alintilar ?? []).map((metin) => ({ metin, sonuc: alintiDogrula(metin, govde) }));
  return { durum: "hazir", iz: hazir.deger.iz, kapsam, alintilar };
}
