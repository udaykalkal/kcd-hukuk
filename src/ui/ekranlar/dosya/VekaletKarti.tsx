import { useState } from "react";
import { OZEL_YETKILER, VEKALET_ONEKI, vekaletler, type Vekalet } from "../../../alan/muvekkil/sorguVekalet";
import { gunMetni } from "../../../cekirdek/tarih";
import { alindi } from "../../../oturum/kayitSonucu";
import { Bolum, BolumBos, Dugme, FormAlani, FormIzgara, Pencere, PencereAlt } from "../../ds";
import { KayitSatiri } from "./KayitSatiri";
import { useKomut, useOturum } from "../../kancalar";

const BOS: Vekalet = { tarih: "", noter: "", yevmiye: "", yetkiler: [], sonGun: "", not: "" };

/** "Vekaletname" on a client's Bilgiler tab (publish 3.4): date, notary, powers and the last day, with a warning on Bugün. */
export function VekaletKarti({ no }: { no: string }) {
  const o = useOturum();
  const komut = useKomut();
  const anahtar = `${VEKALET_ONEKI}${no}`;
  const liste = vekaletler(o.magaza?.baglanti?.ayarlar[anahtar]);
  const [form, setForm] = useState<{ v: Vekalet; sira: number } | null>(null);
  const yazabilir = o.magaza !== null && o.profil !== null;
  const kaydet = async (yeni: Vekalet[]) => alindi(await komut.calistir("ayarYaz", { anahtar, deger: JSON.stringify(yeni) }));
  const degis = (y: Partial<Vekalet>) => setForm((f) => (f ? { ...f, v: { ...f.v, ...y } } : f));
  return (
    <Bolum baslik="Vekaletname" etiket="Vekaletname" eylemler={yazabilir ? <Dugme tur="cerceveli" onClick={() => setForm({ v: BOS, sira: liste.length })}>Vekaletname ekle</Dugme> : null}>
      {liste.length === 0 ? <BolumBos>Kayıtlı vekaletname yok.</BolumBos> : null}
      <ul className="lk-l">
      {liste.map((v, i) => (
        <KayitSatiri
          key={`${v.tarih}-${v.yevmiye}-${i}`}
          ton="tas"
          ikon="file"
          kutuTon="purple"
          baslik={[v.noter || "Vekaletname", v.yevmiye ? `yevmiye ${v.yevmiye}` : ""].filter(Boolean).join(" · ")}
          alt={[v.tarih ? gunMetni(v.tarih) : "", v.sonGun ? `son gün ${gunMetni(v.sonGun)}` : "süresiz", v.yetkiler.join(", "), v.not].filter(Boolean).join(" · ")}
          eylemler={yazabilir ? <Dugme tur="yazi" kucuk onClick={() => setForm({ v, sira: i })}>Düzenle</Dugme> : undefined}
        />
      ))}
      </ul>
      {form ? (
        <Pencere baslik="Vekaletname" onKapat={() => setForm(null)} boyut="M" disKapatir={false} alt={<PencereAlt onVazgec={() => setForm(null)} eylem="Kaydet" form="vk-form" devreDisi={komut.calisiyor || form.v.tarih === ""} />}>
          <form id="vk-form" className="pencere-form" aria-label="Vekaletname" onSubmit={(e) => { e.preventDefault(); const y = [...liste]; y[form.sira] = form.v; void kaydet(y).then((t) => { if (t) setForm(null); }); }}>
            <FormIzgara etiket="Vekaletname">
              <FormAlani etiket="Tarih" htmlFor="vk-tarih"><input id="vk-tarih" type="date" className="input" value={form.v.tarih} onChange={(e) => degis({ tarih: e.target.value })} /></FormAlani>
              <FormAlani etiket="Noter" htmlFor="vk-noter"><input id="vk-noter" className="input" value={form.v.noter} onChange={(e) => degis({ noter: e.target.value })} /></FormAlani>
              <FormAlani etiket="Yevmiye no" htmlFor="vk-yevmiye"><input id="vk-yevmiye" className="input" value={form.v.yevmiye} onChange={(e) => degis({ yevmiye: e.target.value })} /></FormAlani>
              <FormAlani etiket="Özel yetkiler">
                <fieldset className="dy-yetkiler">
                  <legend className="sr-only">Özel yetkiler</legend>
                  {OZEL_YETKILER.map((y) => (
                    <label key={y} className="small">
                      <input type="checkbox" checked={form.v.yetkiler.includes(y)} onChange={() => degis({ yetkiler: form.v.yetkiler.includes(y) ? form.v.yetkiler.filter((x) => x !== y) : [...form.v.yetkiler, y] })} /> {y}
                    </label>
                  ))}
                </fieldset>
              </FormAlani>
              <FormAlani etiket="Son gün (süreli ise)" htmlFor="vk-son"><input id="vk-son" type="date" className="input" value={form.v.sonGun} onChange={(e) => degis({ sonGun: e.target.value })} /></FormAlani>
              <FormAlani etiket="Not" htmlFor="vk-not"><input id="vk-not" className="input" value={form.v.not} onChange={(e) => degis({ not: e.target.value })} /></FormAlani>
              {form.sira < liste.length ? <FormAlani etiketsiz><Dugme tur="tehlike" disabled={komut.calisiyor} onClick={() => void kaydet(liste.filter((_, i) => i !== form.sira)).then((t) => { if (t) setForm(null); })}>Listeden çıkar</Dugme></FormAlani> : null}
            </FormIzgara>
          </form>
        </Pencere>
      ) : null}
    </Bolum>
  );
}
