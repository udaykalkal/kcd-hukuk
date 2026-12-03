import { useState } from "react";
import { baslikNorm } from "../../../cekirdek/metin";
import { alindi } from "../../../oturum/kayitSonucu";
import { Bolum, BolumBos, Dugme, FormAlani, FormIzgara } from "../../ds";
import { KayitSatiri } from "./KayitSatiri";
import { useKomut, useOturum, useYonetici } from "../../kancalar";

const AYAR = "asamaGorevleri";

/**
 * The office's usual tasks of the stage this file is in (publish 2.2). They are offered, never added by themselves: the
 * person ticks the ones to add. The list is the office's own, edited here, one task a line.
 */
export function AsamaGorevleri({ tur, asama, dosyaNo, sorumlu, acik }: { tur: string; asama: string; dosyaNo: string; sorumlu: string; /** The words of the file's tasks that are still open. */ acik: readonly string[] }) {
  const o = useOturum();
  const komut = useKomut();
  // R-37: the office's list is changed by an administrator only (the relay refuses anyone else); every lawyer may still tick and add
  const yonetici = useYonetici();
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
          <FormIzgara etiket="Aşama görevleri">
            <FormAlani etiket="Görevler" htmlFor="ag-liste" yardim="Alt alta yazın; büronun tüm dosyalarında bu aşamada önerilir.">
              <textarea id="ag-liste" className="textarea" rows={6} value={yazi} onChange={(e) => setYazi(e.target.value)} />
            </FormAlani>
          </FormIzgara>
          <div className="btn-row">
            <Dugme tur="cerceveli" disabled={komut.calisiyor} onClick={() => void kaydet()}>Listeyi kaydet</Dugme>
            <Dugme tur="yazi" onClick={() => setYazi(null)}>Vazgeç</Dugme>
          </div>
        </>
      ) : (
        <>
          {liste.length === 0 ? <BolumBos>Bu aşama için görev listesi yazılmadı.</BolumBos> : null}
          {liste.length > 0 ? (
            <ul className="lk-l">
              {liste.map((is) => (
                <KayitSatiri
                  key={is}
                  ton="gorev"
                  baslik={is}
                  {...(var_.has(baslikNorm(is)) ? { alt: "açık görevlerde var" } : {})}
                  eylemler={<input type="checkbox" className="dy-hazirlik-tik" aria-label={is} disabled={var_.has(baslikNorm(is))} checked={secili.has(is)} onChange={() => degistir(is)} />}
                />
              ))}
            </ul>
          ) : null}
          <div className="btn-row">
            {liste.length > 0 ? <Dugme tur="cerceveli" disabled={komut.calisiyor || secili.size === 0} onClick={() => void ekle()}>Seçilenleri ekle ({secili.size})</Dugme> : null}
            {yonetici ? <Dugme tur="yazi" onClick={() => setYazi(liste.join("\n"))}>Listeyi düzenle</Dugme> : null}
          </div>
        </>
      )}
    </Bolum>
  );
}
