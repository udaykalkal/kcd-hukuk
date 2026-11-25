import { useMemo, useState } from "react";
import { enBuyukMuvekkiller, maliOzet, muvekkileGore, kategoriyeGore } from "../../../alan/mali/sorgular";
import type { MaliGirdi, MaliSecenek, Secim } from "../../../alan/mali/tip";
import { Cubuklar, DIGER_ID, Kart } from "../../ds";
import { AylikTahsilat, Grup, PanoKutusu, Sayi } from "./MaliKartlar";
import { useOtomatikSayisi } from "../ortak/Eslesmemis";
import { SatirlarPenceresi, Tutar, muvAdresi } from "./MaliOrtak";
import { ayAdi, durumAdresi, kurusMetni, lira, paraEsit, paraVar, type MaliDurum } from "./maliDurum";

interface Acik {
  baslik: string;
  secim: Secim;
}

const ES_ID = "__eslesmemis__";
const yuzde = (pay: number): string => (pay / 100).toLocaleString("tr-TR", { maximumFractionDigits: 1 });

interface Girdiler {
  girdi: MaliGirdi;
  secenek: MaliSecenek;
  /** Opens the Eşleşmemiş pop-up of this tab; `true` opens it on the chip of the rows the program tied by itself. */
  esAc: (otomatik?: boolean) => void;
}

/**
 * The dashboard strip of the Gelir tab: the tahsilat cards (each opens the rows behind it), the unmatched amount (opens the
 * Eşleşmemiş pop-up), tahsilat by month and the ten biggest müvekkiller with the unmatched rows as the last bar.
 */
export function GelirPanosu({ girdi, secenek, esAc }: Girdiler) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const ozet = useMemo(() => maliOzet(girdi, secenek), [girdi, secenek]);
  const buyuk = useMemo(() => enBuyukMuvekkiller(girdi, secenek, 10), [girdi, secenek]);
  const ac = (baslik: string, secim: Secim) => () => setAcik({ baslik, secim });
  const toplamTL = lira(ozet.tahsilat.net);
  const e = ozet.eslesmemis;
  const oto = useOtomatikSayisi("tahsilat");
  const esTL = e.tutar.TRY ?? 0;
  const esPay = toplamTL > 0 ? Math.round((esTL * 10000) / toplamTL) : 0;
  return (
    <PanoKutusu>
      <Grup baslik="Tahsilat">
        <Sayi ad={`Tahsilat (net) · ${ozet.tahsilat.adet} kayıt`} deger={ozet.tahsilat.net} acik={ac("Tahsilat (net)", { hedef: "tahsilat" })} />
        {!paraEsit(ozet.tahsilat.brut, ozet.tahsilat.net) ? <Sayi ad="Brüt" deger={ozet.tahsilat.brut} acik={ac("Tahsilat (brüt)", { hedef: "brut" })} /> : null}
        {paraVar(ozet.tahsilat.kdv) ? <Sayi ad="KDV" deger={ozet.tahsilat.kdv} acik={ac("KDV", { hedef: "kdv" })} /> : null}
        {paraVar(ozet.tahsilat.stopaj) ? <Sayi ad="Stopaj" deger={ozet.tahsilat.stopaj} acik={ac("Stopaj", { hedef: "stopaj" })} /> : null}
        {ozet.esmmKesilen > 0 && ozet.esmmKesilmemis.adet > 0 ? <Sayi ad={`e-SMM kesilmemiş · ${ozet.esmmKesilmemis.adet} kayıt`} deger={ozet.esmmKesilmemis.tutar} acik={ac("e-SMM kesilmemiş", { hedef: "esmmKesilmemis" })} /> : null}
        {e.adet > 0 || oto > 0 ? <Sayi ad={`Eşleşmemiş · ${e.adet} kayıt · bu dönem`} deger={e.tutar} acik={() => esAc()} {...(oto > 0 ? { alt: { metin: `${oto} satır otomatik bağlandı · gözden geçir`, ac: () => esAc(true) } } : {})} /> : null}
      </Grup>
      <div className="mali-grafikler">
        <AylikTahsilat girdi={girdi} secenek={secenek} onSec={(ay) => setAcik({ baslik: `Tahsilat · ${ayAdi(ay)}`, secim: { hedef: "tahsilat", ay } })} />
        <Kart baslik="En büyük on müvekkil" aciklama="Dönemin liradaki net tahsilatına göre." etiket="En büyük on müvekkil">
          <Cubuklar
            ad="En büyük on müvekkil"
            ozet={`${buyuk.length} müvekkil${esTL > 0 ? ", eşleşmemiş tahsilat ayrıca" : ""}`}
            yon="yatay"
            veri={[...buyuk.map((b) => ({ id: b.anahtar, etiket: `${b.ad} (%${yuzde(b.pay)})`, deger: b.tahsilat, metin: kurusMetni(b.tahsilat) })), ...(esTL > 0 ? [{ id: ES_ID, etiket: `Eşleşmemiş (%${yuzde(esPay)})`, deger: esTL, metin: kurusMetni(esTL), uyari: true }] : [])]}
            onSec={(id) => (id === ES_ID ? esAc() : setAcik({ baslik: `Tahsilat · ${buyuk.find((b) => b.anahtar === id)?.ad ?? id}`, secim: { hedef: "tahsilat", muvekkil: id } }))}
          />
        </Kart>
      </div>
      {acik ? <SatirlarPenceresi baslik={acik.baslik} secim={acik.secim} girdi={girdi} secenek={secenek} onKapat={() => setAcik(null)} /> : null}
    </PanoKutusu>
  );
}

/**
 * The dashboard strip of the Masraf tab: the masraf cards, masraf by KATEGORİ (ten biggest and the rest; drawn only once the column has values), and the ten müvekkiller
 * with the most masraf still to be collected, with a link to all of them.
 */
export function MasrafPanosu({ girdi, secenek, esAc, durum }: Girdiler & { durum: MaliDurum }) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const ozet = useMemo(() => maliOzet(girdi, secenek), [girdi, secenek]);
  const kategori = useMemo(() => kategoriyeGore(girdi, secenek), [girdi, secenek]);
  const muv = useMemo(
    () =>
      muvekkileGore(girdi, secenek).satirlar
        .map((x) => ({ x, alinacak: x.yansitilan - x.tahsilEdilenMasraf }))
        .filter((r) => r.alinacak > 0)
        .sort((a, b) => b.alinacak - a.alinacak || a.x.ad.localeCompare(b.x.ad, "tr"))
        .slice(0, 10),
    [girdi, secenek],
  );
  const ac = (baslik: string, secim: Secim) => () => setAcik({ baslik, secim });
  const e = ozet.eslesmemis;
  const oto = useOtomatikSayisi("masraf");
  return (
    <PanoKutusu>
      <Grup baslik="Masraf">
        <Sayi ad={`Masraf gideri · ${ozet.masraf.adet} satır`} deger={ozet.masraf.gider} acik={ac("Masraf gideri", { hedef: "gider" })} />
        {ozet.masraf.yansitilan !== ozet.masraf.gider ? <Sayi ad="Müvekkile yansıtılan" deger={ozet.masraf.yansitilan} acik={ac("Yansıtılan masraf", { hedef: "yansitilan" })} /> : null}
        <Sayi ad="Tahsil edilen (avans)" deger={ozet.masraf.tahsilEdilen} acik={ac("Tahsil edilen masraf avansı", { hedef: "tahsilEdilen" })} />
        <Sayi ad="Alınacak" deger={ozet.masraf.alinacak} acik={ac("Yansıtılan masraf", { hedef: "yansitilan" })} />
        {e.masrafAdet > 0 || oto > 0 ? <Sayi ad={`Eşleşmemiş · ${e.masrafAdet} satır · bu dönem`} deger={e.masrafGider} acik={() => esAc()} {...(oto > 0 ? { alt: { metin: `${oto} satır otomatik bağlandı · gözden geçir`, ac: () => esAc(true) } } : {})} /> : null}
      </Grup>
      <div className="mali-grafikler">
        {kategori.satirlar.length > 0 ? (
          <Kart baslik="Masraf — en büyük kalemler" aciklama="Dönemin masraf giderleri, kategoriye göre; en büyük on ve kalanı." etiket="Masraf — en büyük kalemler">
            <Cubuklar
              ad="Masraf — en büyük kalemler"
              ozet={`${kategori.satirlar.length} kalem, toplam ${kurusMetni(kategori.toplam)}`}
              yon="yatay"
              enFazla={10}
              toplamMetni={kurusMetni}
              veri={kategori.satirlar.map((n) => ({ id: n.kategori, etiket: `${n.kategori} (${n.adet})`, deger: n.gider, metin: kurusMetni(n.gider) }))}
              onSec={(id) => setAcik(id === DIGER_ID ? { baslik: "Masraf · diğer kalemler", secim: { hedef: "gider", kategoriDisinda: kategori.satirlar.slice(0, 10).map((n) => n.kategori) } } : { baslik: `Masraf · ${id}`, secim: { hedef: "gider", kategori: id } })}
            />
          </Kart>
        ) : null}
        <Kart baslik="Müvekkile göre masraf bakiyesi" aciklama="Müvekkile yansıtılıp henüz alınmamış masraf; en çok olan on müvekkil." etiket="Müvekkile göre masraf bakiyesi">
          {muv.length === 0 ? <p className="small muted">Alınacak masraf yok.</p> : (
            <div className="grid-box mali-tablo">
              <table className="grid" aria-label="Müvekkile göre masraf bakiyesi">
                <thead><tr><th><div className="th">Müvekkil</div></th><th className="r"><div className="th">Yansıtılan</div></th><th className="r"><div className="th">Alınacak</div></th></tr></thead>
                <tbody>
                  {muv.map(({ x, alinacak }) => (
                    <tr key={x.anahtar}>
                      <td><a href={muvAdresi(x.muvekkilNo || x.anahtar)}>{x.ad}</a></td>
                      <td className="num r"><Tutar p={x.yansitilan} /></td>
                      <td className="num r"><button type="button" className="btn link" onClick={ac(`Masraf · ${x.ad}`, { hedef: "yansitilan", muvekkil: x.anahtar })}><Tutar p={alinacak} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="small"><a className="link" href={durumAdresi({ ...durum, sekme: "muvekkil", sira: "bakiye", azalan: false, p: false, es: null })}>Tümü</a></p>
        </Kart>
      </div>
      {acik ? <SatirlarPenceresi baslik={acik.baslik} secim={acik.secim} girdi={girdi} secenek={secenek} onKapat={() => setAcik(null)} /> : null}
    </PanoKutusu>
  );
}
