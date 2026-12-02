import { useEffect, useState } from "react";
import { sablonTuru } from "../../../alan/belge/sorgular";
import { katla } from "../../../cekirdek/katla";
import { useOturum } from "../../kancalar";
import type { SeciliBelge } from "../belge/BelgeSecici";
import { gizliSablonlar, sablonKoku } from "../belge/ofisSablonlari";

/** A template as the lawyer reads it: no extension, no underscores. */
export const sablonAdi = (ad: string): string => ad.replace(/\.(docx|udf|txt|gdoc)$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();

/** The office's usable templates (a supported kind, not hidden), read from the template folder only when the lawyer asks for them. */
export function useSablonlar(acik: boolean): { durum: "yukleniyor" | "hazir" | "yok"; liste: SeciliBelge[] } {
  const { islem, magaza } = useOturum();
  const [durum, setDurum] = useState<"yukleniyor" | "hazir" | "yok">("yukleniyor");
  const [liste, setListe] = useState<SeciliBelge[]>([]);
  useEffect(() => {
    if (!acik) return;
    let iptal = false;
    void (async () => {
      const kokler = await islem.belgeKokleri();
      const adaylar = kokler.ok ? kokler.deger.filter((k) => k.rol === "uygulama şablonları") : [];
      const kok = adaylar.find((k) => k.id === sablonKoku(magaza)?.id) ?? adaylar[0];
      if (!kok) { if (!iptal) setDurum("yok"); return; }
      const ls = await islem.belgeListesi(kok.id);
      if (iptal) return;
      if (!ls.ok) { setDurum("yok"); return; }
      const gizli = gizliSablonlar(magaza);
      setListe(ls.deger.ogeler.filter((o) => o.tur === "dosya" && sablonTuru(o.ad, o.mime) !== null && !gizli.includes(o.id)).map((o) => ({ id: o.id, ad: o.ad, mime: o.mime })));
      setDurum("hazir");
    })();
    return () => { iptal = true; };
  }, [acik, islem, magaza]);
  return { durum, liste };
}

/** The office templates of one kind first, by the kind's own words in their names. */
export function turuneGore(liste: readonly SeciliBelge[], turAdi: string): SeciliBelge[] {
  const sozler = katla(turAdi).split(/\s+/).filter((s) => s.length > 3);
  const puan = (ad: string) => sozler.reduce((t, s) => (katla(ad).includes(s) ? t + 1 : t), 0);
  return liste.map((s, i) => ({ s, i, p: puan(s.ad) })).sort((a, b) => b.p - a.p || a.i - b.i).map((x) => x.s);
}
