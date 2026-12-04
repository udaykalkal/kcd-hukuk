import { turKur } from "../../../alan/asistan/sorgular";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import { asistanIste } from "../../../servis/asistanIste";
import type { useOturum } from "../../kancalar";
import { yanitRolu } from "../asistan/yanitRolu";

export type RaporYazdirt = (soru: string, akis: { parca: (p: string) => void; sinyal: AbortSignal; /** Documents the lawyer ticked for this file (2.28.1). */ belgeler?: readonly { id: string; ad: string }[] }) => Promise<{ metin: string; /** The office role that answered ("Hızlı"), for the line under the answer. */ rol?: string; /** A later model of the role answered. */ yedek?: boolean; /** Names of what was read, when anything was. */ okunan?: readonly string[] } | { hata: string; kod?: HataKodu; p?: Record<string, string> }>;

/** Said with ticked documents: what the report is, and what must not slip into it from them. */
const BELGE_KURALI = "Ekli belgeler yalnız bu dosyanın müvekkil raporunu yazmak içindir. Belgelerdeki büro içi not, strateji ya da başka kişilere ait gereksiz bilgiyi rapora yazma.";

/**
 * "Asistanla yaz" in a client report. The question carries the report's own facts: the file's fields (with the office's
 * notes) are not sent. Documents go only when the lawyer ticked them; one that cannot be read stops the question and is
 * named. What the turn is comes from the one function that decides every turn; this only carries it out.
 */
export function raporYazdirt(o: ReturnType<typeof useOturum>, gun: string): RaporYazdirt {
  return async (soru, akis) => {
    const secilen = akis.belgeler ?? [];
    const k = turKur({ yer: "muvekkilRaporu", dosya: { tur: "dosya", klasor: "bagli_degil", klasorBelgeSayisi: 0 }, belge: null, secimVar: false, is: "sor", kaynak: { secilen: secilen.length, ek: 0, kararlar: 0, kaynakKarakter: 0, kesikAdlar: [] }, sablon: null, sabitEfor: "", yazi: secilen.length ? `${soru}\n\n${BELGE_KURALI}` : soru });
    if (!k.izinli) return { hata: k.eksik };
    const s = await asistanIste(o.islem, { is: k.motorIs, soru: k.soru, kip: k.kip, tekAtim: k.tekAtim, disMetin: k.disMetin, belgeler: [...secilen] }, gun, akis);
    const kim = s.durum === "yanit" ? yanitRolu(o.islem, o.magaza, s) : {};
    if (s.durum === "okunamadi") return { hata: `Okunamayan belge: ${s.okunamayan.map((x) => x.ad).join(", ")}. Okunacaklardan çıkarıp yeniden deneyin. Metin değişmedi.` };
    return s.durum === "yanit" ? { metin: s.metin, ...kim, okunan: secilen.map((x) => x.ad) } : s.durum === "red" ? { hata: hataMetni(s.kod, s.p), kod: s.kod, ...(s.p ? { p: s.p } : {}) } : { hata: "Asistan yanıt vermedi. Metin değişmedi." };
  };
}
