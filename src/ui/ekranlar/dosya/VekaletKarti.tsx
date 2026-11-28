import { useState } from "react";
import { OZEL_YETKILER, VEKALET_ONEKI, vekaletler, type Vekalet } from "../../../alan/muvekkil/sorguVekalet";
import { gunMetni } from "../../../cekirdek/tarih";
import { alindi } from "../../../oturum/kayitSonucu";
import { ListeKarti, ListeSatiri, Pencere } from "../../ds";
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
    <ListeKarti baslik="Vekaletname" etiket="Vekaletname" bilgi={yazabilir ? <button type="button" className="btn sm" onClick={() => setForm({ v: BOS, sira: liste.length })}>Vekaletname ekle</button> : null}>
      {liste.length === 0 ? <p className="small muted">Kayıtlı vekaletname yok.</p> : null}
      {liste.map((v, i) => (
        <ListeSatiri
          key={`${v.tarih}-${v.yevmiye}-${i}`}
          ton="tas"
          baslik={[v.noter || "Vekaletname", v.yevmiye ? `yevmiye ${v.yevmiye}` : ""].filter(Boolean).join(" · ")}
          alt={[v.tarih ? gunMetni(v.tarih) : "", v.sonGun ? `son gün ${gunMetni(v.sonGun)}` : "süresiz", v.yetkiler.join(", "), v.not].filter(Boolean).join(" · ")}
          eylemler={yazabilir ? <button type="button" className="btn sm ghost" aria-label={`Vekaletnameyi düzenle ${i + 1}`} onClick={() => setForm({ v, sira: i })}>Düzenle</button> : undefined}
        />
      ))}
      {form ? (
        <Pencere baslik="Vekaletname" onKapat={() => setForm(null)} boyut="S" disKapatir={false}>
          <form aria-label="Vekaletname" onSubmit={(e) => { e.preventDefault(); const y = [...liste]; y[form.sira] = form.v; void kaydet(y).then((t) => { if (t) setForm(null); }); }}>
            <label className="small" htmlFor="vk-tarih">Tarih</label>
            <input id="vk-tarih" type="date" className="input" value={form.v.tarih} onChange={(e) => degis({ tarih: e.target.value })} />
            <label className="small" htmlFor="vk-noter">Noter</label>
            <input id="vk-noter" className="input" value={form.v.noter} onChange={(e) => degis({ noter: e.target.value })} />
            <label className="small" htmlFor="vk-yevmiye">Yevmiye no</label>
            <input id="vk-yevmiye" className="input" value={form.v.yevmiye} onChange={(e) => degis({ yevmiye: e.target.value })} />
            <fieldset>
              <legend className="small">Özel yetkiler</legend>
              {OZEL_YETKILER.map((y) => (
                <label key={y} className="small">
                  <input type="checkbox" checked={form.v.yetkiler.includes(y)} onChange={() => degis({ yetkiler: form.v.yetkiler.includes(y) ? form.v.yetkiler.filter((x) => x !== y) : [...form.v.yetkiler, y] })} /> {y}
                </label>
              ))}
            </fieldset>
            <label className="small" htmlFor="vk-son">Son gün (süreli ise)</label>
            <input id="vk-son" type="date" className="input" value={form.v.sonGun} onChange={(e) => degis({ sonGun: e.target.value })} />
            <label className="small" htmlFor="vk-not">Not</label>
            <input id="vk-not" className="input" value={form.v.not} onChange={(e) => degis({ not: e.target.value })} />
            <div className="btn-row">
              <button type="submit" className="btn primary" disabled={komut.calisiyor || form.v.tarih === ""}>Kaydet</button>
              {form.sira < liste.length ? <button type="button" className="btn ghost" disabled={komut.calisiyor} onClick={() => void kaydet(liste.filter((_, i) => i !== form.sira)).then((t) => { if (t) setForm(null); })}>Listeden çıkar</button> : null}
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>Vazgeç</button>
            </div>
          </form>
        </Pencere>
      ) : null}
    </ListeKarti>
  );
}
