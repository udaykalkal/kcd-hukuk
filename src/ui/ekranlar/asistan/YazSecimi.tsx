import { useEffect, useState } from "react";
import { BELGE_TURLERI, sablonTuru } from "../../../alan/belge/sorgular";
import { katla } from "../../../cekirdek/katla";
import { useOturum } from "../../kancalar";
import type { SeciliBelge } from "../belge/BelgeSecici";
import { gizliSablonlar, sablonKoku } from "../belge/ofisSablonlari";

/** A template as the lawyer reads it: no extension, no underscores. */
export const sablonAdi = (ad: string): string => ad.replace(/\.(docx|udf|txt|gdoc)$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();

/** The office's usable templates (a supported kind, not hidden), read from the template folder only when the lawyer asks for them. */
function useSablonlar(acik: boolean): { durum: "yukleniyor" | "hazir" | "yok"; liste: SeciliBelge[] } {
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
function turuneGore(liste: readonly SeciliBelge[], turAdi: string): SeciliBelge[] {
  const sozler = katla(turAdi).split(/\s+/).filter((s) => s.length > 3);
  const puan = (ad: string) => sozler.reduce((t, s) => (katla(ad).includes(s) ? t + 1 : t), 0);
  return liste.map((s, i) => ({ s, i, p: puan(s.ad) })).sort((a, b) => b.p - a.p || a.i - b.i).map((x) => x.s);
}

/**
 * Under the chip "Dilekçe ya da belge yaz": the kind of paper, then "Boş başla" or "Şablondan başla" with the office templates
 * under their friendly names (best fit for the kind first). Choosing a template only sets it; nothing is read or written.
 */
export function YazSecimi({ tur, onTur, sablon, onSablon, kapali }: { tur: string; onTur: (t: string) => void; sablon: SeciliBelge | null; onSablon: (s: SeciliBelge | null) => void; kapali: boolean }) {
  const [sablondan, setSablondan] = useState(sablon !== null);
  const { durum, liste } = useSablonlar(sablondan);
  const turAdi = BELGE_TURLERI.find((t) => t.id === tur)?.ad ?? "";
  return (
    <div className="bst-yaz" role="group" aria-label="Nasıl başlansın">
      <select className="select sm" aria-label="Belge türü" value={tur} disabled={kapali} onChange={(e) => onTur(e.target.value)}>
        <option value="">Tür belirtmeyin</option>
        {BELGE_TURLERI.filter((t) => t.id !== "bos-sayfa").map((t) => <option key={t.id} value={t.id}>{t.ad}</option>)}
      </select>
      <div className="seg" role="group" aria-label="Başlangıç">
        <button type="button" aria-pressed={!sablondan} disabled={kapali} onClick={() => { setSablondan(false); onSablon(null); }}>Boş başla</button>
        <button type="button" aria-pressed={sablondan} disabled={kapali} onClick={() => setSablondan(true)}>Şablondan başla</button>
      </div>
      {sablondan ? (
        durum === "yukleniyor" ? <p className="small muted">Şablonlar okunuyor…</p>
        : durum === "yok" || liste.length === 0 ? <p className="small muted" role="status">Ofis şablonu bulunamadı. Ayarlar › Ofis’ten şablon klasörünü bağlayın.</p>
        : (
          <ul className="bst-sablonlar" aria-label="Şablonlar">
            {turuneGore(liste, turAdi).map((s) => (
              <li key={s.id}><button type="button" className="btn ghost sm" aria-pressed={sablon?.id === s.id} disabled={kapali} onClick={() => onSablon(sablon?.id === s.id ? null : s)}>{sablonAdi(s.ad)}</button></li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}
