import { useState, type FormEvent } from "react";
import { OZEL_YETKILER, VEKALET_ONEKI, vekaletDurumu, vekaletler, type Vekalet } from "../../../alan/muvekkil/sorguVekalet";
import { gunMetni } from "../../../cekirdek/tarih";
import { alindi } from "../../../oturum/kayitSonucu";
import { Bolum, BolumBos, Dugme, FormAlani, FormIzgara, Pencere, Rozet } from "../../ds";
import { FormAlt, formSonucu, type YeniFormOz } from "../ortak/FormAlt";
import { KayitSatiri } from "./KayitSatiri";
import { useKomut, useOturum } from "../../kancalar";

const BOS: Vekalet = { tarih: "", noter: "", yevmiye: "", yetkiler: [], sonGun: "", not: "" };

/** The list of a client's powers of attorney as the office settings hold it. */
export function useVekaletler(no: string): Vekalet[] {
  const o = useOturum();
  return vekaletler(o.magaza?.baglanti?.ayarlar[`${VEKALET_ONEKI}${no}`]);
}

/**
 * The fields of one power of attorney: the form of the "Vekâletname" tab (opened with "Vekâletname ekle" or "Düzenle") and of the
 * "Yeni" window, one form for both. `sira` is its place in the client's list; a place past the end adds.
 */
export function VekaletFormu({ no, ilk, sira, onBitti, onKapat }: { no: string; ilk?: Vekalet; sira?: number } & Pick<YeniFormOz, "onBitti" | "onKapat">) {
  const komut = useKomut();
  const liste = useVekaletler(no);
  const [v, setV] = useState<Vekalet>(ilk ?? BOS);
  const yer = sira ?? liste.length;
  const degis = (y: Partial<Vekalet>) => setV((f) => ({ ...f, ...y }));
  const kaydet = async (yeni: Vekalet[]) => {
    const d = await komut.calistir("ayarYaz", { anahtar: `${VEKALET_ONEKI}${no}`, deger: JSON.stringify(yeni) });
    if (alindi(d)) onBitti(formSonucu(d));
  };
  const gonder = (e: FormEvent) => {
    e.preventDefault();
    const y = [...liste];
    y[yer] = v;
    void kaydet(y);
  };
  return (
    <form id="vk-form" className="pencere-form" aria-label="Vekaletname" onSubmit={gonder}>
      <FormIzgara etiket="Vekaletname">
        <FormAlani etiket="Tarih" htmlFor="vk-tarih"><input id="vk-tarih" type="date" className="input" value={v.tarih} onChange={(e) => degis({ tarih: e.target.value })} /></FormAlani>
        <FormAlani etiket="Noter" htmlFor="vk-noter"><input id="vk-noter" className="input" value={v.noter} onChange={(e) => degis({ noter: e.target.value })} /></FormAlani>
        <FormAlani etiket="Yevmiye no" htmlFor="vk-yevmiye"><input id="vk-yevmiye" className="input" value={v.yevmiye} onChange={(e) => degis({ yevmiye: e.target.value })} /></FormAlani>
        <FormAlani etiket="Özel yetkiler">
          <fieldset className="dy-yetkiler">
            <legend className="sr-only">Özel yetkiler</legend>
            {OZEL_YETKILER.map((y) => (
              <label key={y} className="small">
                <input type="checkbox" checked={v.yetkiler.includes(y)} onChange={() => degis({ yetkiler: v.yetkiler.includes(y) ? v.yetkiler.filter((x) => x !== y) : [...v.yetkiler, y] })} /> {y}
              </label>
            ))}
          </fieldset>
        </FormAlani>
        <FormAlani etiket="Son gün (süreli ise)" htmlFor="vk-son"><input id="vk-son" type="date" className="input" value={v.sonGun} onChange={(e) => degis({ sonGun: e.target.value })} /></FormAlani>
        <FormAlani etiket="Not" htmlFor="vk-not"><input id="vk-not" className="input" value={v.not} onChange={(e) => degis({ not: e.target.value })} /></FormAlani>
        {yer < liste.length ? <FormAlani etiketsiz><Dugme tur="tehlike" disabled={komut.calisiyor} onClick={() => void kaydet(liste.filter((_, i) => i !== yer))}>Listeden çıkar</Dugme></FormAlani> : null}
      </FormIzgara>
      <FormAlt dugme="Kaydet" mesgul={komut.calisiyor} devre={v.tarih === ""} ipucu="Vekaletnamenin tarihini girin." onKapat={onKapat} />
    </form>
  );
}

/**
 * The "Vekâletname" tab of a client's page: every power of attorney the office holds for the client, newest first, with where it
 * stands (Geçerli, Yaklaşıyor within 30 days, Bitti), and "Vekâletname ekle" in the card head. It is the one place they are added
 * and edited on this page (the "Yeni" window adds too, asking for the client first).
 */
export function VekaletSekmesi({ no, bugun }: { no: string; bugun: string }) {
  const o = useOturum();
  const liste = useVekaletler(no);
  const [form, setForm] = useState<{ v: Vekalet; sira: number } | null>(null);
  const yazabilir = o.magaza !== null && o.profil !== null;
  const sirali = liste.map((v, i) => ({ v, i })).sort((a, b) => b.v.tarih.localeCompare(a.v.tarih));
  return (
    <Bolum baslik="Vekâletname" etiket="Vekaletname" eylemler={yazabilir ? <Dugme tur="acik" ikon="plus" onClick={() => setForm({ v: BOS, sira: liste.length })}>Vekâletname ekle</Dugme> : null}>
      {liste.length === 0 ? <BolumBos>Kayıtlı vekâletname yok.</BolumBos> : null}
      <ul className="lk-l">
        {sirali.map(({ v, i }) => {
          const d = vekaletDurumu(v.sonGun, bugun);
          return (
            <KayitSatiri
              key={`${v.tarih}-${v.yevmiye}-${i}`}
              ton="tas"
              ikon="anlasma"
              kutuTon="purple"
              baslik={[v.noter || "Vekâletname", v.yevmiye ? `yevmiye ${v.yevmiye}` : ""].filter(Boolean).join(" · ")}
              alt={[v.tarih ? `verildi ${gunMetni(v.tarih)}` : "", v.sonGun ? `bitiş ${gunMetni(v.sonGun)}` : "süresiz", v.yetkiler.join(", "), v.not].filter(Boolean).join(" · ")}
              sag={<Rozet ton={d.ton}>{d.ad}</Rozet>}
              eylemler={yazabilir ? <Dugme tur="yazi" kucuk onClick={() => setForm({ v, sira: i })}>Düzenle</Dugme> : undefined}
            />
          );
        })}
      </ul>
      {form ? (
        <Pencere baslik="Vekâletname" onKapat={() => setForm(null)} boyut="M" disKapatir={false}>
          <VekaletFormu no={no} ilk={form.v} sira={form.sira} onBitti={() => setForm(null)} onKapat={() => setForm(null)} />
        </Pencere>
      ) : null}
    </Bolum>
  );
}
