import { useState } from "react";
import { baslikNorm } from "../../../cekirdek/metin";
import { alindi } from "../../../oturum/kayitSonucu";
import { Bolum, BolumBos } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";

const AYAR = "asamaGorevleri";

/**
 * The office's usual tasks of the stage this file is in (publish 2.2). They are offered, never added by themselves: the
 * person ticks the ones to add. The list is the office's own, edited here, one task a line.
 */
export function AsamaGorevleri({ tur, asama, dosyaNo, sorumlu, acik }: { tur: string; asama: string; dosyaNo: string; sorumlu: string; /** The words of the file's tasks that are still open. */ acik: readonly string[] }) {
  const o = useOturum();
  const komut = useKomut();
  const anahtar = `${tur}|${asama}`;
  const harita = (o.magaza?.baglanti?.ayarlar[AYAR] ?? {}) as Record<string, string[]>;
  const liste = harita[anahtar] ?? [];
  const var_ = new Set(acik.map(baslikNorm));
  const [secili, setSecili] = useState<ReadonlySet<string>>(new Set());
  const [yazi, setYazi] = useState<string | null>(null);
  const yazabilir = o.magaza !== null && o.profil !== null;
  if (!yazabilir) return null;

  async function ekle() {
    for (const is of liste.filter((x) => secili.has(x))) {
      if (!alindi(await komut.calistir("gorevEkle", { is, dosya: dosyaNo, ...(sorumlu ? { sorumlu } : {}) }))) return;
    }
    setSecili(new Set());
  }
  async function kaydet() {
    const yeni = [...new Set((yazi ?? "").split("\n").map((x) => x.trim()).filter(Boolean))];
    if (alindi(await komut.calistir("ayarYaz", { anahtar: AYAR, deger: JSON.stringify({ [anahtar]: yeni }) }))) setYazi(null);
  }
  const degistir = (is: string) => {
    const y = new Set(secili);
    if (!y.delete(is)) y.add(is);
    setSecili(y);
  };

  return (
    <Bolum baslik={`Bu aşamanın görevleri${asama ? ` · ${asama}` : ""}`} etiket="Aşama görevleri">
      {yazi !== null ? (
        <>
          <label className="small" htmlFor="ag-liste">Görevleri alt alta yazın (büronun tüm dosyalarında bu aşamada önerilir)</label>
          <textarea id="ag-liste" className="textarea" rows={6} value={yazi} onChange={(e) => setYazi(e.target.value)} />
          <div className="btn-row">
            <button type="button" className="btn primary sm" disabled={komut.calisiyor} onClick={() => void kaydet()}>Listeyi kaydet</button>
            <button type="button" className="btn ghost sm" onClick={() => setYazi(null)}>Vazgeç</button>
          </div>
        </>
      ) : (
        <>
          {liste.length === 0 ? <BolumBos>Bu aşama için görev listesi yazılmadı.</BolumBos> : null}
          {liste.map((is) => (
            <label key={is} className="small">
              <input type="checkbox" disabled={var_.has(baslikNorm(is))} checked={secili.has(is)} onChange={() => degistir(is)} /> {is}
              {var_.has(baslikNorm(is)) ? <span className="muted"> · açık görevlerde var</span> : null}
            </label>
          ))}
          <div className="btn-row">
            {liste.length > 0 ? <button type="button" className="btn sm" disabled={komut.calisiyor || secili.size === 0} onClick={() => void ekle()}>Seçilenleri ekle ({secili.size})</button> : null}
            <button type="button" className="btn ghost sm" onClick={() => setYazi(liste.join("\n"))}>Listeyi düzenle</button>
          </div>
        </>
      )}
    </Bolum>
  );
}
