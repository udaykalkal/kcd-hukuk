import { useMemo, useState, type ReactNode } from "react";
import { ayaGore, enBuyukMuvekkiller, maliOzet, neviyeGore, sorumluyaGore } from "../../../alan/mali/sorgular";
import type { MaliGirdi, MaliSecenek, Para, Secim } from "../../../alan/mali/tip";
import { Cubuklar, DIGER_ID, Kart, Rakam } from "../../ds";
import { Tutar, SatirlarPenceresi } from "./MaliOrtak";
import { ayAdi, ayKisa, kurusMetni, lira, olumsuzMu, paraMetni } from "./maliDurum";

const ES_ID = "__eslesmemis__";
const yuzde = (pay: number): string => (pay / 100).toLocaleString("tr-TR", { maximumFractionDigits: 1 });

interface Acik {
  baslik: string;
  secim: Secim;
}

/** One figure of the Özet: a button that opens the rows behind it. Zero reads "—", a negative amount takes the danger tone. */
function Sayi({ ad, deger, acik }: { ad: string; deger: Para | number; acik: () => void }) {
  const metin = typeof deger === "number" ? kurusMetni(deger) : paraMetni(deger);
  return (
    <button type="button" className={`mali-kart${olumsuzMu(deger) ? " mali-eksi" : ""}`} aria-label={`${ad}: ${metin}. Satırları aç`} onClick={acik}>
      <Rakam sayi={metin} ad={ad} />
    </button>
  );
}

function Grup({ baslik, children }: { baslik: string; children: ReactNode }) {
  return (
    <section className="mali-grup" aria-label={baslik}>
      <h3 className="card-t">{baslik}</h3>
      <div className="ayar-rakamlar mali-rakamlar">{children}</div>
    </section>
  );
}

/**
 * Mali › Özet: the cards of the chosen period (each opens the rows behind it), the unmatched rows kept in front, then
 * tahsilat by month with last year beside it, masraf by nevi, the ten biggest müvekkiller and the sorumlu table.
 */
export function MaliOzet({ girdi, secenek, bos }: { girdi: MaliGirdi; secenek: MaliSecenek; bos: boolean }) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const ozet = useMemo(() => maliOzet(girdi, secenek), [girdi, secenek]);
  const aylar = useMemo(() => ayaGore(girdi, secenek), [girdi, secenek]);
  const nevi = useMemo(() => neviyeGore(girdi, secenek), [girdi, secenek]);
  const buyuk = useMemo(() => enBuyukMuvekkiller(girdi, secenek, 10), [girdi, secenek]);
  const sorumlu = useMemo(() => sorumluyaGore(girdi, secenek), [girdi, secenek]);
  const ac = (baslik: string, secim: Secim) => () => setAcik({ baslik, secim });
  const toplamTL = lira(ozet.tahsilat.net);
  const yabanci = Object.entries(ozet.tahsilat.net).filter(([k]) => k !== "TRY");
  const e = ozet.eslesmemis;
  const esTL = e.tutar.TRY ?? 0;
  const esPay = toplamTL > 0 ? Math.round((esTL * 10000) / toplamTL) : 0;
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
      {e.adet + e.masrafAdet > 0 ? (
        <Kart
          baslik="Eşleşmemiş kayıtlar"
          aciklama="Müvekkile bağlanmamış tahsilat ve masraf satırları. Müvekkil tablolarında ayrı bir satırdır; müvekkile eşlenmeden o müvekkilin ekstresinde görünmez."
          durum={<>{e.adet} tahsilat · <Tutar p={e.tutar} />{e.masrafAdet > 0 ? <> · {e.masrafAdet} masraf · <Tutar p={e.masrafGider} /></> : null}</>}
          dugmeler={
            <>
              <button type="button" className="btn" onClick={ac("Eşleşmemiş kayıtlar", { hedef: "eslesmemis" })}>Satırları aç</button>
              <a className="btn primary" href="#mali?s=eslesmemis">Eşleştir</a>
            </>
          }
        />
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
        <Kart baslik="Aylara göre tahsilat" aciklama="Her ayın net tahsilatı, yanında bir yıl öncesi. Bir çubuğa basınca o ayın kayıtları açılır." etiket="Aylara göre tahsilat">
          <Cubuklar
            ad="Aylara göre tahsilat"
            ozet={`${aylar.aylar.length} ay, toplam ${paraMetni({ TRY: toplamTL })}`}
            yon="dikey"
            oncekiAdi="Bir yıl önce"
            veri={aylar.aylar.map((a) => ({ id: a.ay, etiket: ayKisa(a.ay), deger: lira(a.tahsilat), metin: paraMetni(a.tahsilat), onceki: { deger: lira(a.onceki.tahsilat), metin: paraMetni(a.onceki.tahsilat) } }))}
            onSec={(ay) => setAcik({ baslik: `Tahsilat · ${ayAdi(ay)}`, secim: { hedef: "tahsilat", ay } })}
          />
          {yabanci.length > 0 ? <p className="small muted">Grafik yalnız lirayı gösterir; ayrıca {paraMetni(Object.fromEntries(yabanci))} tahsil edilmiş.</p> : null}
        </Kart>
        <Kart baslik="Masraf — en büyük kalemler" aciklama="Dönemin masraf giderleri, nevi sütununa göre; en büyük on ve kalanı." etiket="Masraf — en büyük kalemler">
          <Cubuklar
            ad="Masraf — en büyük kalemler"
            ozet={`${nevi.satirlar.length} kalem, toplam ${kurusMetni(nevi.toplam)}`}
            yon="yatay"
            enFazla={10}
            toplamMetni={kurusMetni}
            veri={nevi.satirlar.map((n) => ({ id: n.nevi, etiket: `${n.nevi} (${n.adet})`, deger: n.gider, metin: kurusMetni(n.gider) }))}
            onSec={(id) => setAcik(id === DIGER_ID ? { baslik: "Masraf · diğer kalemler", secim: { hedef: "gider", neviDisinda: nevi.satirlar.slice(0, 10).map((n) => n.nevi) } } : { baslik: `Masraf · ${id}`, secim: { hedef: "gider", nevi: id } })}
          />
        </Kart>
        <Kart baslik="En büyük on müvekkil" aciklama="Dönemin liradaki net tahsilatına göre." etiket="En büyük on müvekkil">
          <Cubuklar
            ad="En büyük on müvekkil"
            ozet={`${buyuk.length} müvekkil${esTL > 0 ? ", eşleşmemiş tahsilat ayrıca" : ""}`}
            yon="yatay"
            veri={[...buyuk.map((b) => ({ id: b.anahtar, etiket: `${b.ad} (%${yuzde(b.pay)})`, deger: b.tahsilat, metin: kurusMetni(b.tahsilat) })), ...(esTL > 0 ? [{ id: ES_ID, etiket: `Eşleşmemiş (%${yuzde(esPay)})`, deger: esTL, metin: kurusMetni(esTL), uyari: true }] : [])]}
            onSec={(id) => id === ES_ID ? (window.location.hash = "#mali?s=eslesmemis") : setAcik({ baslik: `Tahsilat · ${buyuk.find((b) => b.anahtar === id)?.ad ?? id}`, secim: { hedef: "tahsilat", muvekkil: id } })}
          />
        </Kart>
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
