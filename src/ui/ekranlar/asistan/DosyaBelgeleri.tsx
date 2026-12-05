import { BekleSatiri } from "../../ds";
import { useEffect, useState } from "react";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import type { BelgeOgesi } from "../../../oturum/oturum";
import { BELGE_AZAMI } from "../../../servis/asistanIste";
import { Ikon } from "../../app/Ikon";
import { useOturum } from "../../kancalar";
import { boyutMetni, klasorKimligi, tarihMetni, type SeciliBelge } from "../belge/BelgeSecici";
import { KlasoruSimdiAc } from "../dosya/KlasoruSimdiAc";
import { trKarsilastir } from "../../../cekirdek/sirala";

interface Hata {
  kod: HataKodu;
  p?: Record<string, string>;
}

/**
 * The files of one dosya's Drive folder, each with a tick. A folder row opens that folder in place; "‹ Üst klasör"
 * goes back (never above the dosya's own folder). Ticked files are the request's documents.
 */
export function DosyaBelgeleri({
  klasor,
  dosya,
  secili,
  onDegis,
  onBaska,
  kapali,
}: {
  klasor: string;
  /** The dosya's kayıt no: with it, a dosya without a folder offers "Klasörü şimdi aç". */
  dosya?: string;
  secili: readonly SeciliBelge[];
  onDegis: (yeni: SeciliBelge[]) => void;
  /** Opens the picker for anything outside the dosya. */
  onBaska: () => void;
  kapali?: boolean;
}) {
  const { islem } = useOturum();
  const kok = klasor.trim() ? klasorKimligi(klasor) : "";
  const [yigin, setYigin] = useState<string[]>([]);
  const [ogeler, setOgeler] = useState<BelgeOgesi[] | null>(null);
  const [hata, setHata] = useState<Hata | null>(null);
  const [deneme, setDeneme] = useState(0);
  const [sinir, setSinir] = useState(false);
  const simdiki = yigin[yigin.length - 1] ?? kok;

  useEffect(() => {
    setYigin([]);
  }, [kok]);

  useEffect(() => {
    if (!simdiki) return;
    let iptal = false;
    setOgeler(null);
    setHata(null);
    void islem.belgeListesi(simdiki).then((s) => {
      if (iptal) return;
      if (s.ok) setOgeler(s.deger.ogeler);
      else setHata({ kod: s.kod, ...(s.p ? { p: s.p } : {}) });
    });
    return () => {
      iptal = true;
    };
  }, [simdiki, islem, deneme]);

  const sirali = [...(ogeler ?? [])].sort((a, b) => (a.tur === b.tur ? trKarsilastir(a.ad, b.ad) : a.tur === "klasor" ? -1 : 1));
  const dosyalar = sirali.filter((o) => o.tur === "dosya");
  const secildi = (id: string) => secili.some((s) => s.id === id);

  function isaretle(o: BelgeOgesi, acik: boolean) {
    if (!acik) {
      setSinir(false);
      onDegis(secili.filter((s) => s.id !== o.id));
    } else if (secili.length >= BELGE_AZAMI) setSinir(true);
    else if (!secildi(o.id)) {
      setSinir(false);
      onDegis([...secili, { id: o.id, ad: o.ad }]);
    }
  }

  function hepsiniSec() {
    const yeni = [...secili];
    let tasti = false;
    for (const o of dosyalar) {
      if (yeni.some((s) => s.id === o.id)) continue;
      if (yeni.length >= BELGE_AZAMI) {
        tasti = true;
        break;
      }
      yeni.push({ id: o.id, ad: o.ad });
    }
    setSinir(tasti);
    onDegis(yeni);
  }

  function temizle() {
    setSinir(false);
    onDegis(secili.filter((s) => !dosyalar.some((o) => o.id === s.id)));
  }

  return (
    <div className="ag-belgeler">
      {!kok ? (
        <p className="small muted">Bu dosyaya Drive klasörü bağlanmamış. {dosya ? <KlasoruSimdiAc dosya={dosya} /> : null}</p>
      ) : hata ? (
        <div>
          <p role="alert" className="small">{hataMetni(hata.kod, hata.p)}</p>
          <button type="button" className="btn sm" onClick={() => setDeneme((n) => n + 1)}>Yeniden dene</button>
        </div>
      ) : ogeler === null ? (
        <BekleSatiri sinif="small muted" metin="Belgeler okunuyor…" />
      ) : (
        <>
          <div className="ag-belge-arac">
            <button type="button" className="btn ghost sm" disabled={kapali || dosyalar.length === 0} onClick={hepsiniSec}>Tümünü seç</button>
            <button type="button" className="btn ghost sm" disabled={kapali || !dosyalar.some((o) => secildi(o.id))} onClick={temizle}>Temizle</button>
          </div>
          <ul className="ag-belge-liste">
            {yigin.length > 0 ? (
              <li className="ag-belge-satir">
                <button type="button" className="ag-belge-ac" onClick={() => setYigin((y) => y.slice(0, -1))}><span className="dy-bel-ad">‹ Üst klasör</span></button>
              </li>
            ) : null}
            {sirali.length === 0 ? <li className="small muted ag-belge-bos">Bu klasörde belge yok.</li> : null}
            {sirali.map((o) => (
              <li key={o.id} className="ag-belge-satir">
                {o.tur === "klasor" ? (
                  <button type="button" className="ag-belge-ac" onClick={() => setYigin((y) => [...y, o.id])}>
                    <span className="dy-bel-ikon dy-bel-klasor"><Ikon ad="folder" sm /></span>
                    <span className="dy-bel-ad">{o.ad}</span>
                  </button>
                ) : (
                  <label className="ag-belge-ac">
                    <input type="checkbox" aria-label={o.ad} checked={secildi(o.id)} disabled={kapali} onChange={(e) => isaretle(o, e.target.checked)} />
                    <span className="dy-bel-ad">{o.ad}</span>
                    <span className="dy-bel-not">{[tarihMetni(o.degisti), boyutMetni(o.boyut)].filter(Boolean).join(" · ")}</span>
                  </label>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {sinir ? <p role="alert" className="small">{hataMetni("belge_cok", { azami: String(BELGE_AZAMI) })}</p> : null}
      <button type="button" className="ag-link" disabled={kapali} onClick={onBaska}>Başka klasörden seç</button>
    </div>
  );
}
