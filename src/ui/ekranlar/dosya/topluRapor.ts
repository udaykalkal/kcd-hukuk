import { dosyaGecmisi, durusmaDosya, durusmaSatirlari, type OfisFotografi, type OfisIzgara } from "../../../alan/dosya/sorgular";
import type { RaporDosyasi } from "../../../servis/muvekkilRaporu";
import { sureGorunum } from "../../../servis/sureGorunum";
import { KARSI, MERCI } from "./dosyaTur";
import type { MuvekkilDosyasi } from "./MuvekkilVeri";
import { raporTaslagi, type RaporBolumu } from "./raporTaslagi";
import { sureTablosu } from "./SureBlok";

/** One file inside the client's report window: what the report writes, whether it is ticked, and the parts a lawyer rewrites. */
export interface DosyaRaporu extends RaporDosyasi {
  secili: boolean;
  kapali: boolean;
  bolumler: RaporBolumu[];
}

/**
 * The client's files as the report offers them: open files ticked, closed ones listed after them, not ticked. The parts are
 * the single-file report's own (`raporTaslagi`), so no office note, task or case summary is ever read; money is not per file.
 */
export function topluDosyalar(g: { okuma: OfisIzgara | null; foto: OfisFotografi | null; dosyalar: readonly MuvekkilDosyasi[]; gun: string }): DosyaRaporu[] {
  const sureler = sureTablosu(g.okuma);
  const durusmalar = durusmaSatirlari(g.okuma?.durusmalar, g.okuma?.emekli);
  return g.dosyalar
    .map((d): DosyaRaporu => {
      const kayit = d.satir.kayit ?? "";
      const t = raporTaslagi({ tur: d.tur, satir: d.satir, durusmalar: durusmaDosya(durusmalar, kayit), sureler: sureGorunum(sureler, kayit, g.gun, d.satir.sureli ?? "", null, d.tur).acik, masrafAcigi: "", gun: g.gun, gecmis: dosyaGecmisi(g.foto, kayit) });
      const deger = (ad: string) => t.konu.find((x) => x[0] === ad)?.[1] ?? "";
      const [merci, dosyaNo, konu, karsi] = [deger(MERCI[d.tur]), deger("Dosya no"), deger("Konu"), deger(KARSI[d.tur])];
      return {
        kayit,
        baslik: [merci, dosyaNo, konu].filter(Boolean).join(" · ") || kayit,
        merci,
        dosyaNo,
        konu,
        karsi,
        kunye: [...t.konu.filter(([ad]) => ad !== "Müvekkil"), ["Referansımız", kayit] as [string, string]],
        secili: !d.kapali,
        kapali: d.kapali,
        bolumler: t.bolumler.filter((b) => b.id !== "para" && b.id !== "beklenen").map((b) => ({ ...b, acik: true })),
      };
    })
    .sort((a, b) => Number(a.kapali) - Number(b.kapali) || a.kayit.localeCompare(b.kayit));
}
