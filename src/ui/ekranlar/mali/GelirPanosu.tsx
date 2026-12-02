import { useMemo, useState } from "react";
import { ayinSonGunu } from "../../../cekirdek/donem";
import { maliOzet } from "../../../alan/mali/sorgular";
import { aylikKarsilastirma, ayEkle, enCokOdeyenler, gelirKartlari, kontrolListesi, tahsilatTablosu, type TahsilatSatiri } from "../../../alan/mali/sorguPano";
import type { MaliGirdi, MaliSecenek, Secim } from "../../../alan/mali/tip";
import { Cubuklar, Kart, SayfaliListe } from "../../ds";
import { PanoKartlari, type PanoKartiTanimi } from "./MaliKartlar";
import { SatirMenusu, SatirlarPenceresi, muvAdresi } from "./MaliOrtak";
import { ayAdi, gunMetni, kurusMetni, paraMetni, type DonemId } from "./maliDurum";
import { ayDan, ayUc, ayYalin, degisimMetni, donemAdi, payMetni, sayiIyelik } from "./maliMetin";
import { BeklemeIsareti } from "../ortak/BeklemeIsareti";

interface Acik {
  baslik: string;
  secim: Secim;
  secenek: MaliSecenek;
}

const aySecenegi = (s: MaliSecenek, ay: string): MaliSecenek => ({ ...s, bas: `${ay}-01`, bit: ayinSonGunu(ay) });

/**
 * Mali › Gelir: four cards (the period against the same months of last year, this month against last, the 12-month average,
 * the clients who paid), the months of this year beside last year, the ten clients who paid most, the payments by month and what
 * waits to be checked. A block is drawn only when it has something to say: nothing is drawn empty or as "—".
 */
export function GelirPanosu({ girdi, secenek, donem, esAc, onSil, onDuzenle }: { girdi: MaliGirdi; secenek: MaliSecenek; donem: DonemId; esAc: (otomatik?: boolean) => void; onSil: (kayitNo: string) => void; onDuzenle?: (kayitNo: string) => void }) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const kartlar = useMemo(() => gelirKartlari(girdi, secenek), [girdi, secenek]);
  const aylik = useMemo(() => aylikKarsilastirma(girdi, secenek), [girdi, secenek]);
  const odeyen = useMemo(() => enCokOdeyenler(girdi, secenek, 10), [girdi, secenek]);
  const tablo = useMemo(() => tahsilatTablosu(girdi, secenek), [girdi, secenek]);
  const kontrol = useMemo(() => kontrolListesi(girdi, secenek), [girdi, secenek]);
  const yabanci = useMemo(() => Object.entries(maliOzet(girdi, secenek).tahsilat.net).filter(([k]) => k !== "TRY"), [girdi, secenek]);
  const ac = (baslik: string, secim: Secim, s: MaliSecenek = secenek) => () => setAcik({ baslik, secim, secenek: s });

  const adi = donemAdi(donem);
  const kt: PanoKartiTanimi[] = [];
  const d = kartlar.donem;
  if (d.tutar > 0) {
    const degisim = degisimMetni(d.yuzde);
    kt.push({ id: "donem", ad: `Tahsilat · ${adi}`, deger: kurusMetni(d.tutar), ...(degisim ? { alt: `${degisim} ${donem === "buAy" ? "geçen yılın aynı ayından" : "geçen yılın aynı döneminden"}` } : {}), acik: ac(`Tahsilat · ${adi}`, { hedef: "tahsilat" }) });
  }
  const b = kartlar.buAy;
  // with "Bu ay" chosen the period card already is this month
  if (b.tutar > 0 && donem !== "buAy") {
    const degisim = degisimMetni(b.yuzde);
    kt.push({ id: "ay", ad: ayYalin(b.ay), deger: kurusMetni(b.tutar), ...(degisim ? { alt: `${degisim} ${ayDan(ayEkle(b.ay, -1))}` } : {}), acik: ac(`Tahsilat · ${ayAdi(b.ay)}`, { hedef: "tahsilat" }, aySecenegi(secenek, b.ay)) });
  }
  const o = kartlar.ortalama;
  if (o) {
    const en = o.enIyi;
    const enAd = en ? (en.ay.slice(0, 4) === secenek.simdi.slice(0, 4) ? ayYalin(en.ay) : ayAdi(en.ay)) : "";
    const ilk = ayEkle(secenek.simdi.slice(0, 7), -12);
    kt.push({ id: "ortalama", ad: "Aylık ortalama · son 12 ay", deger: kurusMetni(o.tutar), ...(en ? { alt: `en iyi ay: ${enAd}` } : {}), acik: ac("Tahsilat · son 12 ay", { hedef: "tahsilat" }, { ...secenek, bas: `${ilk}-01`, bit: ayinSonGunu(ayEkle(secenek.simdi.slice(0, 7), -1)) }) });
  }
  if (kartlar.odeyen.adet > 0) {
    const yeni = kartlar.odeyen.yeni;
    kt.push({ id: "odeyen", ad: `Ödeyen müvekkil · ${adi}`, deger: String(kartlar.odeyen.adet), ...(yeni !== null && yeni > 0 ? { alt: `${sayiIyelik(yeni)} yeni` } : {}) });
  }

  const aylarVar = aylik.aylar.some((a) => a.bu > 0 || a.onceki > 0);
  const buToplam = aylik.aylar.reduce((t, a) => t + a.bu, 0);
  const oncekiToplam = aylik.aylar.reduce((t, a) => t + a.onceki, 0);
  const enYuksekPay = Math.max(1, ...odeyen.satirlar.map((x) => x.pay), odeyen.diger?.pay ?? 0, odeyen.eslesmemis?.pay ?? 0);
  const odeyenVar = odeyen.satirlar.length > 0 || odeyen.eslesmemis !== null;

  const satirlar = tablo.aylar.flatMap((a) => a.satirlar);
  const aySonu = (liste: readonly TahsilatSatiri[], i: number): boolean => liste[i + 1]?.ay !== liste[i]?.ay;
  const kolon = (tur: boolean, dosya: boolean): number => 4 + (tur ? 1 : 0) + (dosya ? 1 : 0);
  const dosyaVar = satirlar.some((x) => x.dosyaNo !== "");

  return (
    <div className="mali-ozet">
      <PanoKartlari etiket="Gelir kartları" kartlar={kt} />

      {aylarVar || odeyenVar ? (
        <div className="mpk-izgara">
          {aylarVar ? (
            <Kart baslik="Aylara göre tahsilat" aciklama={`${aylik.yil} ve ${aylik.oncekiYil}: her ayın tahsilatı yan yana. Bir çubuğa basınca o ayın tahsilatları açılır.`} etiket="Aylara göre tahsilat">
              <Cubuklar
                ad="Aylara göre tahsilat"
                ozet={`${aylik.yil}: ${kurusMetni(buToplam)}, ${aylik.oncekiYil}: ${kurusMetni(oncekiToplam)}`}
                yon="dikey"
                buAdi={aylik.yil}
                oncekiAdi={aylik.oncekiYil}
                veri={aylik.aylar.map((a) => ({ id: a.ay, etiket: ayUc(a.ay), deger: a.bu, metin: a.gelecek ? "henüz başlamadı" : a.bu > 0 ? kurusMetni(a.bu) : "tahsilat yok", onceki: { deger: a.onceki, metin: a.onceki > 0 ? kurusMetni(a.onceki) : "tahsilat yok" } }))}
                onSec={(ay) => ac(`Tahsilat · ${ayAdi(ay)}`, { hedef: "tahsilat" }, aySecenegi(secenek, ay))()}
              />
              {yabanci.length > 0 ? <p className="small muted">Grafik yalnız lirayı gösterir; ayrıca {paraMetni(Object.fromEntries(yabanci))} tahsil edilmiş.</p> : null}
            </Kart>
          ) : null}
          {odeyenVar ? (
            <Kart baslik={odeyen.satirlar.length >= 10 ? "En çok ödeyen 10 müvekkil" : "En çok ödeyen müvekkiller"} aciklama={`${adi} · payı`} etiket="En çok ödeyen müvekkiller">
              <div className="grid-box mali-tablo">
                <table className="grid" aria-label="En çok ödeyen müvekkiller">
                  <thead><tr><th><div className="th">Müvekkil</div></th><th className="r"><div className="th">Tutar</div></th><th className="mpk-pay-b"><div className="th">Payı</div></th></tr></thead>
                  <tbody>
                    {odeyen.satirlar.map((x) => (
                      <tr key={x.anahtar}>
                        <td>{x.muvekkilNo ? <a href={muvAdresi(x.muvekkilNo)}>{x.ad}</a> : x.ad}</td>
                        <td className="num r"><button type="button" className="btn link" onClick={ac(`Tahsilat · ${x.ad}`, { hedef: "tahsilat", muvekkil: x.anahtar })}><span className="num">{kurusMetni(x.tutar)}</span></button></td>
                        <td><span className="mpk-pay"><span className="mpk-cubuk" aria-hidden="true"><i style={{ width: `${Math.max(2, (x.pay / enYuksekPay) * 100)}%` }} /></span><span className="num">{payMetni(x.pay)}</span></span></td>
                      </tr>
                    ))}
                    {odeyen.diger ? (
                      <tr>
                        <td>Diğer ({odeyen.diger.adet} müvekkil)</td>
                        <td className="num r"><span className="num">{kurusMetni(odeyen.diger.tutar)}</span></td>
                        <td><span className="mpk-pay"><span className="mpk-cubuk" aria-hidden="true"><i style={{ width: `${Math.max(2, (odeyen.diger.pay / enYuksekPay) * 100)}%` }} /></span><span className="num">{payMetni(odeyen.diger.pay)}</span></span></td>
                      </tr>
                    ) : null}
                    {odeyen.eslesmemis ? (
                      <tr>
                        <td><button type="button" className="btn link" onClick={() => esAc()}>Müvekkile bağlanmamış</button></td>
                        <td className="num r"><span className="num">{kurusMetni(odeyen.eslesmemis.tutar)}</span></td>
                        <td><span className="mpk-pay"><span className="mpk-cubuk" aria-hidden="true"><i style={{ width: `${Math.max(2, (odeyen.eslesmemis.pay / enYuksekPay) * 100)}%` }} /></span><span className="num">{payMetni(odeyen.eslesmemis.pay)}</span></span></td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </Kart>
          ) : null}
        </div>
      ) : null}

      {satirlar.length > 0 ? (
        <section className="card mpk-liste" aria-label="Tahsilatlar">
          <div className="mpk-baslik"><h3 className="card-t">Tahsilatlar</h3><span className="small muted">{adi}</span></div>
          <SayfaliListe
            etiket="Tahsilatlar"
            ogeler={satirlar}
            sayfaBoyu={10}
            metin={(s) => `${s.ad} ${s.dosyaNo} ${s.tur} ${gunMetni(s.tarih, s.ay)} ${s.aciklama}`}
            satirlar={(sayfa, suzulen) => (
              <div className="grid-box mali-tablo">
                <table className="grid" aria-label="Tahsilatlar tablosu">
                  <thead>
                    <tr>
                      <th><div className="th">Tarih</div></th>
                      <th><div className="th">Müvekkil</div></th>
                      {dosyaVar ? <th><div className="th">Dosya</div></th> : null}
                      {tablo.turVar ? <th><div className="th">Tür</div></th> : null}
                      <th className="r"><div className="th">Tutar</div></th>
                      <th><div className="th"><span className="sr-only">İşlemler</span></div></th>
                    </tr>
                  </thead>
                  <tbody>
                    {sayfa.flatMap((s) => {
                      const i = suzulen.indexOf(s);
                      const satir = (
                        <tr key={s.id}>
                          <td className="num gp-tarih">{gunMetni(s.tarih, s.ay) || "Tarih yok"}{s.tarih === "" && s.ay !== "" ? <span className="mpk-sessiz"> gün yok</span> : null}</td>
                          <td className="gp-ad">
                            {s.muvekkilNo ? <a href={muvAdresi(s.muvekkilNo)}>{s.ad || "Müvekkil"}</a> : s.ad}
                            {s.otomatik ? <button type="button" className="mpk-oto" title={s.otomatik} onClick={() => esAc(true)}>otomatik</button> : null}
                            <BeklemeIsareti kayitNo={s.kayitNo} />
                          </td>
                          {dosyaVar ? <td className="num gp-ek">{s.dosyaNo ? <a href={`#dosyalar?k=${encodeURIComponent(s.dosyaNo)}`}>{s.dosyaNo}</a> : null}</td> : null}
                          {tablo.turVar ? <td className="gp-ek">{s.tur}</td> : null}
                          <td className="num r gp-tutar"><span className="num">{paraMetni({ [s.kod]: s.tutar })}</span></td>
                          <td className="gp-islem"><SatirMenusu ad={`${s.ad || "Tahsilat"} tahsilatı`} onSil={() => onSil(s.kayitNo)} {...(onDuzenle ? { onDuzenle: () => onDuzenle(s.kayitNo) } : {})} /></td>
                        </tr>
                      );
                      if (!aySonu(suzulen, i)) return [satir];
                      const grup = suzulen.filter((x) => x.ay === s.ay);
                      const toplam: Record<string, number> = {};
                      for (const x of grup) toplam[x.kod] = (toplam[x.kod] ?? 0) + x.tutar;
                      return [
                        satir,
                        <tr key={`t-${s.ay}`} className="mpk-toplam">
                          <td className="gp-toplam-ad" colSpan={kolon(tablo.turVar, dosyaVar) - 2}>{s.ay === "" ? "Tarihi okunamayanların toplamı" : `${ayAdi(s.ay)} toplamı`}</td>
                          <td className="num r gp-toplam-tutar"><span className="num">{paraMetni(toplam)}</span></td>
                          <td className="gp-islem" />
                        </tr>,
                      ];
                    })}
                  </tbody>
                </table>
              </div>
            )}
          />
        </section>
      ) : null}

      {kontrol.length > 0 ? (
        <section className="card mpk-liste" aria-label="Kontrol edilecek">
          <div className="mpk-baslik"><h3 className="card-t">Kontrol edilecek</h3></div>
          <ul className="mpk-kontrol">
            {kontrol.map((k) => {
              const ad = k.kod === "makbuz" ? "Makbuz kesilmemiş" : k.kod === "muvekkil" ? "Müvekkile bağlanmamış" : "Vadesi geçen taksit";
              const ac1 = k.kod === "makbuz" ? ac("Makbuz kesilmemiş", { hedef: "esmmKesilmemis" }) : k.kod === "muvekkil" ? () => esAc() : ac("Vadesi geçen taksitler", { hedef: "taksitGecen" });
              return (
                <li key={k.kod}>
                  <button type="button" className="mpk-kontrol-d" onClick={ac1}>
                    <span className="mpk-kontrol-ad">{ad}</span>
                    <span className="num">{k.adet} · {paraMetni(k.tutar)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {acik ? <SatirlarPenceresi baslik={acik.baslik} secim={acik.secim} girdi={girdi} secenek={acik.secenek} onKapat={() => setAcik(null)} /> : null}
    </div>
  );
}
