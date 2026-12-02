import { useMemo, useState } from "react";
import { maliOzet, sorumluyaGore } from "../../../alan/mali/sorgular";
import type { MaliGirdi, MaliSecenek, Secim } from "../../../alan/mali/tip";
import { Kart } from "../../ds";
import { useEslesmemisTurSayisi } from "../ortak/EslesmemisDugmesi";
import { AylikTahsilat, Grup, Sayi } from "./MaliKartlar";
import { MaliOzetUst, type AnlasmaOzeti } from "./MaliOzetUst";
import { Tutar, SatirlarPenceresi } from "./MaliOrtak";
import { ayAdi, durumAdresi, paraEsit, paraVar, type MaliDurum } from "./maliDurum";
import { alinacakKutusu } from "./alinacak";

interface Acik {
  baslik: string;
  secim: Secim;
}

/**
 * Mali › Özet: the cards of the chosen period (each opens the rows behind it), the unmatched rows kept in front, then
 * tahsilat by month with last year beside it, masraf by nevi, the ten biggest müvekkiller and the sorumlu table.
 */
export function MaliOzet({ girdi, secenek, bos, durum, anlasmalar = [], onBagla }: { girdi: MaliGirdi; secenek: MaliSecenek; bos: boolean; durum: MaliDurum; anlasmalar?: readonly AnlasmaOzeti[]; onBagla?: (tur: "tahsilat" | "masraf") => void }) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const [uyariAcik, setUyariAcik] = useState(false);
  const ozet = useMemo(() => maliOzet(girdi, secenek), [girdi, secenek]);
  const sorumlu = useMemo(() => sorumluyaGore(girdi, secenek), [girdi, secenek]);
  const ac = (baslik: string, secim: Secim) => () => setAcik({ baslik, secim });
  const gelirEs = useEslesmemisTurSayisi("tahsilat");
  const masrafEs = useEslesmemisTurSayisi("masraf");
  const adres = (sekme: "gelir" | "masraf") => durumAdresi({ ...durum, sekme, p: true, es: null });
  const t = ozet.tarihsiz;
  const uyariSayisi = [gelirEs > 0, masrafEs > 0, t.tahsilatAdet + t.masrafAdet > 0, ozet.esmmKesilmemis.adet > 0, ozet.sayilmayan > 0].filter(Boolean).length;
  // a card that only repeats another, or has no value, is not drawn: one tahsilat figure until the sheet carries brüt, KDV, stopaj and makbuz
  const brutGoster = !paraEsit(ozet.tahsilat.brut, ozet.tahsilat.net);
  const esmmGoster = ozet.esmmKesilen > 0 && ozet.esmmKesilmemis.adet > 0;
  const bakiye = alinacakKutusu(ozet.masraf.alinacak);
  const yansitilanGoster = ozet.masraf.yansitilan !== ozet.masraf.gider;
  const taksitGoster = ozet.taksit.acik.adet > 0;

  if (bos) {
    return (
      <div className="empty kartta">
        <h3>Bu dönemde ve bu süzgeçlerle kayıt yok</h3>
        <p>Dönemi ya da Filtreleri değiştirin; ya da Yeni ile ilk kaydı girin.</p>
      </div>
    );
  }

  return (
    <div className="mali-ozet">
      <MaliOzetUst girdi={girdi} secenek={secenek} donem={durum.donem} anlasmalar={anlasmalar} onAy={(ay) => setAcik({ baslik: `Tahsilat · ${ayAdi(ay)}`, secim: { hedef: "tahsilat", ay } })} onBagla={(t) => onBagla?.(t)} />
      <div className="mali-ozet-sira">
      <Grup baslik="Tahsilat">
        <Sayi ad={`Net · ${ozet.tahsilat.adet} kayıt`} deger={ozet.tahsilat.net} acik={ac("Tahsilat (net)", { hedef: "tahsilat" })} />
        {brutGoster ? <Sayi ad="Brüt" deger={ozet.tahsilat.brut} acik={ac("Tahsilat (brüt)", { hedef: "brut" })} /> : null}
        {paraVar(ozet.tahsilat.kdv) ? <Sayi ad="KDV" deger={ozet.tahsilat.kdv} acik={ac("KDV", { hedef: "kdv" })} /> : null}
        {paraVar(ozet.tahsilat.stopaj) ? <Sayi ad="Stopaj" deger={ozet.tahsilat.stopaj} acik={ac("Stopaj", { hedef: "stopaj" })} /> : null}
        {esmmGoster ? <Sayi ad={`e-SMM kesilmemiş · ${ozet.esmmKesilmemis.adet} kayıt`} deger={ozet.esmmKesilmemis.tutar} acik={ac("e-SMM kesilmemiş", { hedef: "esmmKesilmemis" })} /> : null}
      </Grup>
      <Grup baslik="Masraf">
        <Sayi ad={`Gider · ${ozet.masraf.adet} masraf`} deger={ozet.masraf.gider} acik={ac("Masraf gideri", { hedef: "gider" })} />
        {yansitilanGoster ? <Sayi ad="Müvekkile yansıtılan" deger={ozet.masraf.yansitilan} acik={ac("Yansıtılan masraf", { hedef: "yansitilan" })} /> : null}
        <Sayi ad="Tahsil edilen (avans)" deger={ozet.masraf.tahsilEdilen} acik={ac("Tahsil edilen masraf avansı", { hedef: "tahsilEdilen" })} />
        <Sayi ad={bakiye.ad} deger={bakiye.deger} borc={bakiye.borc} acik={ac("Yansıtılan masraf", { hedef: "yansitilan" })} />
      </Grup>
      </div>
      {taksitGoster ? (
      <Grup baslik="Taksitler">
        <Sayi ad={`Vadesi geçen · ${ozet.taksit.vadesiGecen.adet} taksit`} deger={ozet.taksit.vadesiGecen.tutar} acik={ac("Vadesi geçen taksitler", { hedef: "taksitGecen" })} />
        <Sayi ad={`Bu ay vadesi gelen · ${ozet.taksit.buAy.adet} taksit`} deger={ozet.taksit.buAy.tutar} acik={ac("Bu ay vadesi gelen taksitler", { hedef: "taksitBuAy" })} />
        <Sayi ad={`Açık taksitlerin tümü · ${ozet.taksit.acik.adet}`} deger={ozet.taksit.acik.tutar} acik={ac("Açık taksitler", { hedef: "taksitAcik" })} />
      </Grup>
      ) : null}
      {uyariSayisi > 0 ? (
        <div className="mali-serit" role="group" aria-label="Dikkat">
          <button type="button" className="chip warn" aria-expanded={uyariAcik} onClick={() => setUyariAcik((a) => !a)}>Uyarılar ({uyariSayisi})</button>
          {uyariAcik ? (
            <>
              {gelirEs > 0 ? <a className="btn sm" href={adres("gelir")}>Gelirde {gelirEs} eşleşmemiş · tüm yıllar</a> : null}
              {masrafEs > 0 ? <a className="btn sm" href={adres("masraf")}>Masrafta {masrafEs} eşleşmemiş · tüm yıllar</a> : null}
              {t.tahsilatAdet + t.masrafAdet > 0 ? <button type="button" className="chip warn" title="Yalnız “Tümü” döneminde sayılırlar." onClick={ac("Tarihi okunamayan kayıtlar", { hedef: "tarihsiz" })}>{t.tahsilatAdet + t.masrafAdet} kayıtta tarih okunamadı</button> : null}
              {ozet.esmmKesilmemis.adet > 0 ? <button type="button" className="chip" onClick={ac("e-SMM kesilmemiş", { hedef: "esmmKesilmemis" })}>Makbuz takibi · {ozet.esmmKesilmemis.adet} tahsilat</button> : null}
              {ozet.sayilmayan > 0 ? <button type="button" className="chip" title="Silinmiş, iptal ya da iade edilmiş kayıtlar hiçbir rakamda sayılmaz." onClick={ac("Sayılmayan kayıtlar", { hedef: "sayilmayan" })}>{ozet.sayilmayan} kayıt sayılmıyor</button> : null}
            </>
          ) : null}
        </div>
      ) : null}
      <details className="mali-yil-karsi">
        <summary>Aylara göre, geçen yılla birlikte</summary>
        <AylikTahsilat girdi={girdi} secenek={secenek} onSec={(ay) => setAcik({ baslik: `Tahsilat · ${ayAdi(ay)}`, secim: { hedef: "tahsilat", ay } })} />
      </details>
      <div className="mali-grafikler">
        <Kart baslik="Sorumluya göre" aciklama="Kaydın kendi sorumlusu, yoksa müvekkilinin sorumlusu." etiket="Sorumluya göre">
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
