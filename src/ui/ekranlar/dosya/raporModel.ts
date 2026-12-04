import { turKur } from "../../../alan/asistan/sorgular";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import { asistanIste } from "../../../servis/asistanIste";
import type { useOturum } from "../../kancalar";
import { yanitRolu } from "../asistan/yanitRolu";

export type RaporYazdirt = (soru: string, akis: { parca: (p: string) => void; sinyal: AbortSignal }) => Promise<{ metin: string; /** The office role that answered ("Hızlı"), for the line under the answer. */ rol?: string; /** A later model of the role answered. */ yedek?: boolean; /** Names of what was read, when anything was. */ okunan?: readonly string[] } | { hata: string; kod?: HataKodu; p?: Record<string, string> }>;

/**
 * "Asistanla yaz" in a client report. The question carries the report's own facts only: the file's fields (with the
 * office's notes) are not sent. What the turn is comes from the one function that decides every turn; this only carries it out.
 */
export function raporYazdirt(o: ReturnType<typeof useOturum>, gun: string): RaporYazdirt {
  return async (soru, akis) => {
    const k = turKur({ yer: "muvekkilRaporu", dosya: { tur: "dosya", klasor: "bagli_degil", klasorBelgeSayisi: 0 }, belge: null, secimVar: false, is: "sor", kaynak: { secilen: 0, ek: 0, kararlar: 0, kaynakKarakter: 0, kesikAdlar: [] }, sablon: null, sabitEfor: "", yazi: soru });
    if (!k.izinli) return { hata: k.eksik };
    const s = await asistanIste(o.islem, { is: k.motorIs, soru: k.soru, kip: k.kip, tekAtim: k.tekAtim, disMetin: k.disMetin, belgeler: [] }, gun, akis);
    const kim = s.durum === "yanit" ? yanitRolu(o.islem, o.magaza, s) : {};
    return s.durum === "yanit" ? { metin: s.metin, ...kim, okunan: [] } : s.durum === "red" ? { hata: hataMetni(s.kod, s.p), kod: s.kod, ...(s.p ? { p: s.p } : {}) } : { hata: "Belge okunamadı." };
  };
}
