import { useMemo, useState } from "react";
import { ayinSonGunu } from "../../../cekirdek/donem";
import { kategoriyeGore, neviMetni } from "../../../alan/mali/sorgular";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { masrafKartlari } from "../../../alan/mali/sorguPano";
import type { DefterSatiri } from "../../../alan/masraf/defter";
import type { MaliGirdi, MaliSecenek, Secim } from "../../../alan/mali/tip";
import { Cubuklar, DIGER_ID, Kart, SayfaliListe, Tablo, type TabloSutun } from "../../ds";
import { liraMetni, type Kurus } from "../../../cekirdek/para";
import { PanoKartlari, type PanoKartiTanimi } from "./MaliKartlar";
import { SatirMenusu, SatirlarPenceresi, muvAdresi } from "./MaliOrtak";
import { gunMetni, kurusMetni, type DonemId } from "./maliDurum";
import { ayDa, donemAdi, sayiIyelik } from "./maliMetin";

interface Acik {
  baslik: string;
  secim: Secim;
  secenek: MaliSecenek;
}

const BANT = [
  { ad: "0–30 gün", sinif: "mpk-b0" },
  { ad: "31–90 gün", sinif: "mpk-b1" },
  { ad: "90+ gün", sinif: "mpk-b2" },
] as const;

type Bakiye = ReturnType<typeof masrafKartlari>["yas"]["bakiyeler"][number];
const BAKIYE_SUTUNLARI: readonly TabloSutun<Bakiye>[] = [
  { id: "muvekkil", baslik: "Müvekkil", hucre: (b) => <a href={muvAdresi(b.muv)}>{gorunenTaraf(b.ad)}</a> },
  { id: "bakiye", baslik: "Bakiye", sag: true, hucre: (b) => <span className={`num${b.bakiye < 0 ? " mali-eksi" : ""}`}>{bakiyeMetni(b.bakiye)} {b.bakiye < 0 ? "borçlu" : "avans"}</span> },
  { id: "eski", baslik: "En eski", sag: true, hucre: (b) => (b.bakiye < 0 && b.enEskiGun !== null ? `${b.enEskiGun} gün` : "") },
  { id: "ekstre", baslik: "Ekstre", hucre: (b) => <a className="link" href={muvAdresi(b.muv)} aria-label={`Ekstre · ${b.ad}`}>Ekstre</a> },
];

// the word says the side; no minus or plus sign beside it
const bakiyeMetni = (b: number): string => `${liraMetni(Math.abs(b) as Kurus)} TL`;

/**
 * Mali › Masraf: what the office holds for clients and what clients owe (cards), how old that debt is, the clients' balances with a
 * link to each statement, masraf by KATEGORİ once the column has values, and the ledger. A block is drawn only when it has something
 * to say: nothing is drawn empty or as "—".
 */
export function MasrafPanosu({ girdi, secenek, donem, defter, onSil, onDuzenle, onGeriGetir, onOdendi, onOdendiTarih, onIncelendi }: { onOdendiTarih?: (kayitNo: string) => void; onOdendi?: (kayitNo: string) => void; onIncelendi?: (kayitNo: string) => void; girdi: MaliGirdi; secenek: MaliSecenek; donem: DonemId; defter: readonly DefterSatiri[]; onSil: (kayitNo: string) => void; onDuzenle?: (kayitNo: string) => void; onGeriGetir?: (kayitNo: string) => void }) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const defterSutunlari: TabloSutun<DefterSatiri>[] = [
    { id: "tarih", baslik: "Tarih", satirBasi: true, hucre: (s) => <span className={s.silindi ? "mali-silindi" : undefined}>{gunMetni(s.tarih) || "Tarih yok"}</span> },
    { id: "muvekkil", baslik: "Müvekkil", hucre: (s) => <span className={s.silindi ? "mali-silindi" : undefined}>{gorunenTaraf(s.muvekkil)}</span> },
    { id: "aciklama", baslik: "Açıklama", hucre: (s) => <span className={s.silindi ? "mali-silindi" : undefined}>{s.aciklama || neviMetni(s.nevi)}</span> },
    { id: "gelir", baslik: "Gelir", sag: true, hucre: (s) => (s.gelir ? <span className={`num${s.silindi ? " mali-silindi" : ""}`}>{kurusMetni(s.gelir)}</span> : "") },
    { id: "gider", baslik: "Gider", sag: true, hucre: (s) => (s.gider ? <span className={`num${s.silindi ? " mali-silindi" : ""}`}>{kurusMetni(s.gider)}</span> : "") },
    { id: "islem", baslik: "İşlemler", hucre: (s) => (s.silindi ? (onGeriGetir ? <button type="button" className="btn ghost sm" onClick={() => onGeriGetir(s.kayitNo)}>Geri getir</button> : "") : <SatirMenusu ad={`${gorunenTaraf(s.muvekkil) || neviMetni(s.nevi) || "Masraf"} masrafı`} onSil={() => onSil(s.kayitNo)} {...(onDuzenle ? { onDuzenle: () => onDuzenle(s.kayitNo) } : {})} ekler={[...(onOdendi && s.gider ? [{ ad: "Avukata ödendi (bugün)", calis: () => onOdendi(s.kayitNo) }] : []), ...(onOdendiTarih && s.gider ? [{ ad: "Avukata ödendi (tarih seç)", calis: () => onOdendiTarih(s.kayitNo) }] : []), ...(onIncelendi && s.durum.trim().toLocaleLowerCase("tr") === "incelenecek" ? [{ ad: "İncelendi", calis: () => onIncelendi(s.kayitNo) }] : [])]} />) },
  ];
  const k = useMemo(() => masrafKartlari(girdi, secenek), [girdi, secenek]);
  const kategori = useMemo(() => kategoriyeGore(girdi, secenek), [girdi, secenek]);
  const ac = (baslik: string, secim: Secim, s: MaliSecenek = secenek) => () => setAcik({ baslik, secim, secenek: s });
  const ay = k.buAy.ay;
  const buAySecenegi: MaliSecenek = { ...secenek, bas: `${ay}-01`, bit: ayinSonGunu(ay) };

  const kt: PanoKartiTanimi[] = [];
  if (k.avans.musteri > 0) kt.push({ id: "avans", ad: "Müvekkiller adına tutulan avans", deger: kurusMetni(k.avans.tutar), alt: `${k.avans.musteri} müvekkil` });
  if (k.alinacak.musteri > 0) kt.push({ id: "alinacak", ad: "Müvekkillerden alınacak", deger: kurusMetni(k.alinacak.tutar), alt: `${k.alinacak.musteri} müvekkil${k.alinacak.doksandanEski > 0 ? ` · ${sayiIyelik(k.alinacak.doksandanEski)} 90 günden eski` : ""}` });
  if (k.buAy.adet > 0) kt.push({ id: "ay", ad: `${ayDa(ay)} harcanan`, deger: kurusMetni(k.buAy.tutar), alt: `${k.buAy.adet} masraf`, acik: ac(`Masraf · ${ayDa(ay)} harcanan`, { hedef: "gider" }, buAySecenegi) });
  if (k.belgesiz && k.belgesiz.adet > 0) kt.push({ id: "belgesiz", ad: "Belgesiz gider", deger: String(k.belgesiz.adet), alt: `${kurusMetni(k.belgesiz.tutar)} · düzelt`, acik: ac("Belgesiz gider", { hedef: "gider", belgesiz: true }) });

  const yas = k.yas;
  const bantlar = BANT.map((b, i) => ({ ...b, tutar: yas.kovalar[i] ?? 0 })).filter((b) => b.tutar > 0);
  const adi = donemAdi(donem);

  return (
    <div className="mali-ozet">
      <PanoKartlari etiket="Masraf kartları" kartlar={kt} />

      {yas.toplamBorc > 0 ? (
        <Kart baslik="Alacağın yaşı" aciklama={`müvekkillerden alınacak ${kurusMetni(yas.toplamBorc)}, en eski hareketine göre`} etiket="Alacağın yaşı">
          <div className="mpk-yas" role="img" aria-label={`Alacağın yaşı: ${bantlar.map((b) => `${b.ad} ${kurusMetni(b.tutar)}`).join(", ")}`}>
            {bantlar.map((b) => <span key={b.ad} className={`mpk-bant ${b.sinif}`} style={{ flexGrow: b.tutar }} title={`${b.ad}: ${kurusMetni(b.tutar)}`} />)}
          </div>
          <ul className="mpk-yas-anahtar">
            {bantlar.map((b) => <li key={b.ad}><span className={`mpk-nokta ${b.sinif}`} aria-hidden="true" />{b.ad} · <span className="num">{kurusMetni(b.tutar)}</span></li>)}
          </ul>
        </Kart>
      ) : null}

      {yas.bakiyeler.length > 0 ? (
        <section className="card mpk-liste" aria-label="Müvekkil bakiyeleri">
          <div className="mpk-baslik"><h3 className="card-t">Müvekkil bakiyeleri</h3><span className="small muted">bugüne kadarki hareketlere göre</span></div>
          <SayfaliListe
            etiket="Müvekkil bakiyeleri"
            ogeler={yas.bakiyeler}
            sayfaBoyu={10}
            metin={(b) => b.ad}
            satirlar={(sayfa) => <Tablo ad="mali-bakiyeler" etiket="Müvekkil bakiyeleri tablosu" sutunlar={BAKIYE_SUTUNLARI} satirlar={sayfa} anahtar={(b) => b.muv} />}
          />
        </section>
      ) : null}

      {kategori.satirlar.length > 0 ? (
        <Kart baslik={`Kategoriye göre · ${adi}`} aciklama="Dönemin masrafı, kategoriye göre; en büyük on ve kalanı." etiket="Kategoriye göre">
          <Cubuklar
            ad="Kategoriye göre"
            ozet={`${kategori.satirlar.length} kategori, toplam ${kurusMetni(kategori.toplam)}`}
            yon="yatay"
            enFazla={10}
            toplamMetni={kurusMetni}
            veri={kategori.satirlar.map((n) => ({ id: n.kategori, etiket: `${n.kategori} (${n.adet})`, deger: n.gider, metin: kurusMetni(n.gider) }))}
            onSec={(id) => ac(id === DIGER_ID ? "Masraf · diğer kategoriler" : `Masraf · ${id}`, id === DIGER_ID ? { hedef: "gider", kategoriDisinda: kategori.satirlar.slice(0, 10).map((n) => n.kategori) } : { hedef: "gider", kategori: id })()}
          />
        </Kart>
      ) : null}

      {defter.length > 0 ? (
        <section className="card mpk-liste" aria-label="Masraf defteri">
          <div className="mpk-baslik"><h3 className="card-t">Masraf defteri</h3></div>
          <SayfaliListe
            etiket="Masraf defteri"
            ogeler={defter}
            sayfaBoyu={10}
            metin={(s) => `${s.muvekkil} ${s.aciklama} ${neviMetni(s.nevi)} ${gunMetni(s.tarih)}`}
            satirlar={(sayfa) => (
              <Tablo
                ad="mali-masraf-defteri"
                etiket="Masraf defteri tablosu"
                sutunlar={defterSutunlari}
                satirlar={sayfa}
                anahtar={(s) => s.kayitNo}
                sinif="mali-defter"
              />
            )}
          />
        </section>
      ) : null}

      {acik ? <SatirlarPenceresi baslik={acik.baslik} secim={acik.secim} girdi={girdi} secenek={acik.secenek} onKapat={() => setAcik(null)} /> : null}
    </div>
  );
}
