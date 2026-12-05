import type { Yonlendirme } from "../../../alan/asistan/sorgular";
import { hesapTanimi } from "../../../alan/hesap/sorguKatalog";
import { ictihatIste } from "../hukuk/ictihatIstegi";
import type { YanitEylemleri } from "./YanitKartlari";

export interface YonlendirmeYeri {
  /** The file of the conversation, so a calculator opens with its values. */
  dosyaNo?: string | undefined;
  /** İçtihat is connected. */
  ictihatVar: boolean;
  /** Where the conversation has its own precedent search (a file, an open paper): opens it with the topic. */
  burada?: ((konu: string) => void) | undefined;
}

/** "Kıdem tazminatı hesabını aç"; a name that already ends in "hesabı" or "paketi" is not said twice. */
const acSozu = (ad: string): string => (/hesabı$/.test(ad) ? `${ad}nı aç` : /paketi$/.test(ad) ? `${ad}ni aç` : `${ad} hesabını aç`);

/** The one line and the one command under an answer whose question has a safer place (2.34); undefined where that place is not there. */
export function yonlendirmeEylemi(y: Yonlendirme, yer: YonlendirmeYeri): YanitEylemleri["yonlendir"] {
  if (y.tur === "ictihat") {
    if (!yer.ictihatVar) return undefined;
    return {
      soz: "Bu yanıtta İçtihat araması yapılmadı.",
      ad: "İçtihat'ta ara",
      onAc: () => {
        if (yer.burada) { yer.burada(y.konu); return; }
        ictihatIste(y.konu);
        location.hash = "#hukuk?s=ictihat";
      },
    };
  }
  const dosya = yer.dosyaNo ? `dosya=${encodeURIComponent(yer.dosyaNo)}` : "";
  if (y.tur === "sure") return { soz: "Son günü programın süre hesabıyla bulun.", ad: "Süre hesabını aç", adres: dosya ? `#hukuk?${dosya}` : "#hukuk" };
  const hesap = hesapTanimi(y.id);
  if (!hesap) return undefined;
  return { soz: "Bu yanıt programın hesabı değil.", ad: acSozu(hesap.ad), adres: `#hukuk?s=hesap&modul=${y.id}${dosya ? `&${dosya}` : ""}` };
}
