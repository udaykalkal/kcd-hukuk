import { useEffect, useState } from "react";
import { sablonTuru } from "../../../alan/belge/sorgular";
import { katla } from "../../../cekirdek/katla";
import { useOturum } from "../../kancalar";
import type { SeciliBelge } from "../belge/BelgeSecici";
import { gizliSablonlar, sablonKoku } from "../belge/ofisSablonlari";

/** A template as the lawyer reads it: no extension, no underscores. */
export const sablonAdi = (ad: string): string => ad.replace(/\.(docx|udf|txt|gdoc)$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();

/**
 * The usable templates (a supported kind, not hidden) of the büro's template folder, else the main one's, read only when
 * the lawyer asks for them. `aranan` is a template already chosen elsewhere: when it lies in another folder it is found
 * there and listed too, so the choice is never lost.
 */
export function useSablonlar(acik: boolean, buro = "", aranan = ""): { durum: "yukleniyor" | "hazir" | "yok"; liste: SeciliBelge[] } {
  const { islem, magaza } = useOturum();
  const [okunan, setOkunan] = useState<{ icin: string; durum: "hazir" | "yok"; liste: SeciliBelge[] } | null>(null);
  useEffect(() => {
    if (!acik) return;
    let iptal = false;
    void (async () => {
      const kokler = await islem.belgeKokleri();
      const adaylar = kokler.ok ? kokler.deger.filter((k) => k.rol === "uygulama şablonları") : [];
      const kok = adaylar.find((k) => k.id === sablonKoku(magaza, buro)?.id) ?? adaylar.find((k) => k.id === sablonKoku(magaza)?.id) ?? adaylar[0];
      const gizli = gizliSablonlar(magaza);
      const oku = async (id: string): Promise<SeciliBelge[] | null> => {
        const ls = await islem.belgeListesi(id);
        return ls.ok ? ls.deger.ogeler.filter((o) => o.tur === "dosya" && sablonTuru(o.ad, o.mime) !== null && !gizli.includes(o.id)).map((o) => ({ id: o.id, ad: o.ad, mime: o.mime })) : null;
      };
      let liste = kok ? await oku(kok.id) : null;
      if (iptal) return;
      if (!liste) { setOkunan({ icin: buro, durum: "yok", liste: [] }); return; }
      if (aranan && !liste.some((x) => x.id === aranan)) {
        for (const k of adaylar.filter((x) => x.id !== kok?.id)) {
          const bulunan = (await oku(k.id))?.find((x) => x.id === aranan);
          if (iptal) return;
          if (bulunan) { liste = [...liste, bulunan]; break; }
        }
      }
      setOkunan({ icin: buro, durum: "hazir", liste });
    })();
    return () => { iptal = true; };
  }, [acik, islem, magaza, buro, aranan]);
  // another büro's list is never shown while this one is being read
  return okunan && okunan.icin === buro ? { durum: okunan.durum, liste: okunan.liste } : { durum: "yukleniyor", liste: BOS_LISTE };
}
const BOS_LISTE: SeciliBelge[] = [];

/** The office templates of one kind first, by the kind's own words in their names. */
export function turuneGore(liste: readonly SeciliBelge[], turAdi: string): SeciliBelge[] {
  const sozler = katla(turAdi).split(/\s+/).filter((s) => s.length > 3);
  const puan = (ad: string) => sozler.reduce((t, s) => (katla(ad).includes(s) ? t + 1 : t), 0);
  return liste.map((s, i) => ({ s, i, p: puan(s.ad) })).sort((a, b) => b.p - a.p || a.i - b.i).map((x) => x.s);
}
