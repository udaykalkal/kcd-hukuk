import { useMemo, useState } from "react";
import { maliOzet, sorumluyaGore } from "../../../alan/mali/sorgular";
import type { MaliGirdi, MaliSecenek, Secim } from "../../../alan/mali/tip";
import { Kart } from "../../ds";
import { useEslesmemisTurSayisi } from "../ortak/EslesmemisDugmesi";
import { AylikTahsilat, Grup, Sayi } from "./MaliKartlar";
import { Tutar, SatirlarPenceresi } from "./MaliOrtak";
import { ayAdi, durumAdresi, type MaliDurum } from "./maliDurum";

interface Acik {
  baslik: string;
  secim: Secim;
}

/**
 * Mali › Özet: the cards of the chosen period (each opens the rows behind it), the unmatched rows kept in front, then
 * tahsilat by month with last year beside it, masraf by nevi, the ten biggest müvekkiller and the sorumlu table.
 */
export function MaliOzet({ girdi, secenek, bos, durum }: { girdi: MaliGirdi; secenek: MaliSecenek; bos: boolean; durum: MaliDurum }) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const ozet = useMemo(() => maliOzet(girdi, secenek), [girdi, secenek]);
  const sorumlu = useMemo(() => sorumluyaGore(girdi, secenek), [girdi, secenek]);
  const ac = (baslik: string, secim: Secim) => () => setAcik({ baslik, secim });
  const gelirEs = useEslesmemisTurSayisi("tahsilat");
  const masrafEs = useEslesmemisTurSayisi("masraf");
  const adres = (sekme: "gelir" | "masraf") => durumAdresi({ ...durum, sekme, p: true, es: null });
  const t = ozet.tarihsiz;

  if (bos) {
    return (
      <div className="empty">
        <h3>Bu dönemde ve bu süzgeçlerle kayıt yok</h3>
        <p>Dönemi ya da Filtreleri değiştirin; ya da “Tahsilat ekle” ile ilk kaydı girin.</p>
      </div>
    );
  }

  return (
    <div className="mali-ozet">
      {gelirEs + masrafEs > 0 ? (
        <p className="mali-es-baglar">
          {gelirEs > 0 ? <a className="btn" href={adres("gelir")}>Gelirde {gelirEs} eşleşmemiş</a> : null}
          {masrafEs > 0 ? <a className="btn" href={adres("masraf")}>Masrafta {masrafEs} eşleşmemiş</a> : null}
        </p>
      ) : null}

      <Grup baslik="Tahsilat">
        <Sayi ad={`Tahsilat (net) · ${ozet.tahsilat.adet} kayıt`} deger={ozet.tahsilat.net} acik={ac("Tahsilat (net)", { hedef: "tahsilat" })} />
        <Sayi ad="Brüt" deger={ozet.tahsilat.brut} acik={ac("Tahsilat (brüt)", { hedef: "brut" })} />
        <Sayi ad="KDV" deger={ozet.tahsilat.kdv} acik={ac("KDV", { hedef: "kdv" })} />
        <Sayi ad="Stopaj" deger={ozet.tahsilat.stopaj} acik={ac("Stopaj", { hedef: "stopaj" })} />
        <Sayi ad={`e-SMM kesilmemiş · ${ozet.esmmKesilmemis.adet} kayıt`} deger={ozet.esmmKesilmemis.tutar} acik={ac("e-SMM kesilmemiş", { hedef: "esmmKesilmemis" })} />
      </Grup>
      <Grup baslik="Masraf">
        <Sayi ad={`Masraf gideri · ${ozet.masraf.adet} satır`} deger={ozet.masraf.gider} acik={ac("Masraf gideri", { hedef: "gider" })} />
        <Sayi ad="Müvekkile yansıtılan" deger={ozet.masraf.yansitilan} acik={ac("Yansıtılan masraf", { hedef: "yansitilan" })} />
        <Sayi ad="Tahsil edilen (avans)" deger={ozet.masraf.tahsilEdilen} acik={ac("Tahsil edilen masraf avansı", { hedef: "tahsilEdilen" })} />
        <Sayi ad="Alınacak" deger={ozet.masraf.alinacak} acik={ac("Yansıtılan masraf", { hedef: "yansitilan" })} />
      </Grup>
      <Grup baslik="Taksitler">
        <Sayi ad={`Vadesi geçen · ${ozet.taksit.vadesiGecen.adet} taksit`} deger={ozet.taksit.vadesiGecen.tutar} acik={ac("Vadesi geçen taksitler", { hedef: "taksitGecen" })} />
        <Sayi ad={`Bu ay vadesi gelen · ${ozet.taksit.buAy.adet} taksit`} deger={ozet.taksit.buAy.tutar} acik={ac("Bu ay vadesi gelen taksitler", { hedef: "taksitBuAy" })} />
        <Sayi ad={`Açık taksitlerin tümü · ${ozet.taksit.acik.adet}`} deger={ozet.taksit.acik.tutar} acik={ac("Açık taksitler", { hedef: "taksitAcik" })} />
      </Grup>
      {t.tahsilatAdet + t.masrafAdet > 0 ? (
        <p className="small mali-not">
          <b>{t.tahsilatAdet + t.masrafAdet} kayıtta tarih okunamadı</b> ({t.tahsilatAdet} tahsilat, {t.masrafAdet} masraf). Yalnız “Tümü” döneminde sayılırlar.{" "}
          <button type="button" className="btn link" onClick={ac("Tarihi okunamayan kayıtlar", { hedef: "tarihsiz" })}>Göster</button>
        </p>
      ) : null}
      {ozet.sayilmayan > 0 ? (
        <p className="small muted">
          {ozet.sayilmayan} kayıt silinmiş, iptal ya da iade; hiçbir rakamda sayılmaz. <button type="button" className="btn link" onClick={ac("Sayılmayan kayıtlar", { hedef: "sayilmayan" })}>Göster</button>
        </p>
      ) : null}

      <div className="mali-grafikler">
        <AylikTahsilat girdi={girdi} secenek={secenek} onSec={(ay) => setAcik({ baslik: `Tahsilat · ${ayAdi(ay)}`, secim: { hedef: "tahsilat", ay } })} />
        <Kart baslik="Sorumluya göre" aciklama="Satırın kendi sorumlusu, yoksa müvekkilinin sorumlusu." etiket="Sorumluya göre">
          {sorumlu.satirlar.length + (sorumlu.bos ? 1 : 0) === 0 ? <p className="small muted">Bu dönemde kayıt yok.</p> : (
            <div className="grid-box mali-tablo">
              <table className="grid" aria-label="Sorumluya göre">
                <thead><tr><th><div className="th">Sorumlu</div></th><th className="r"><div className="th">Tahsilat</div></th><th className="r"><div className="th">Masraf</div></th></tr></thead>
                <tbody>
                  {[...sorumlu.satirlar, ...(sorumlu.bos ? [sorumlu.bos] : [])].map((s) => (
                    <tr key={s.anahtar}>
                      <td>{s.ad}</td>
                      <td className="num r"><button type="button" className="btn link" onClick={ac(`Tahsilat · ${s.ad}`, { hedef: "tahsilat", sorumlu: s.ad })}><Tutar p={s.tahsilat} /></button></td>
                      <td className="num r"><button type="button" className="btn link" onClick={ac(`Masraf · ${s.ad}`, { hedef: "gider", sorumlu: s.ad })}><Tutar p={s.masraf} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Kart>
      </div>
      {acik ? <SatirlarPenceresi baslik={acik.baslik} secim={acik.secim} girdi={girdi} secenek={secenek} onKapat={() => setAcik(null)} /> : null}
    </div>
  );
}
