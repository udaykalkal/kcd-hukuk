import { useMemo, useRef, useState } from "react";
import type { GorevOnerisi } from "../../../alan/kayit/sorguTemizle";
import { bugun, gunMetni } from "../../../cekirdek/tarih";
import { gorevTemizlikListesi } from "../../../oturum/gorevTemizlikVeri";
import { gorevleriTemizle, gorevTemizleGeriAl, gorevTemizleOturumu } from "../../../servis/gorevTemizleKos";
import { Kart, Pencere, SayfaliListe } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";

const sayi = (n: number): string => n.toLocaleString("tr-TR");

/** The day cell of a row: the day the title carries (with its time), or the day the sheet already holds, or what to look at. */
function gunHucresi(x: GorevOnerisi): string {
  if (x.kontrol) return `${gunMetni(x.mevcutGun)} (başlıkta ${gunMetni(x.tarih)})`;
  if (x.gunYaz) return `${gunMetni(x.tarih)}${x.saat ? ` ${x.saat}` : ""}`;
  return x.mevcutGun ? gunMetni(x.mevcutGun) : "—";
}

function GorevTemizlePenceresi({ onKapat }: { onKapat: () => void }) {
  const o = useOturum();
  const gun = useMemo(() => bugun(new Date()), []);
  const liste = useMemo(() => gorevTemizlikListesi(o.magaza, gun), [o.magaza, gun]);
  // a row is ticked unless it needs a look; a person's own tick or untick wins
  const [isaret, setIsaret] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [tamamla, setTamamla] = useState<ReadonlySet<string>>(new Set());
  const [onay, setOnay] = useState(false);
  const [calisan, setCalisan] = useState<{ yapilan: number; toplam: number } | null>(null);
  const [son, setSon] = useState<{ komutlar: string[]; mesaj: string } | null>(null);
  const durdurIstendi = useRef(false);
  const secili = (x: GorevOnerisi): boolean => isaret.get(x.kayitNo) ?? !x.kontrol;
  const secilenler = liste.filter(secili);
  const say = { gunTasinan: liste.filter((x) => x.gunYaz).length, kontrol: liste.filter((x) => x.kontrol).length, tamamla: liste.filter((x) => x.tamamlaOner).length };
  const isaretle = (no: string, deger: boolean) => setIsaret(new Map(isaret).set(no, deger));
  const tamamlaDegistir = (no: string) => {
    const k = new Set(tamamla);
    if (!k.delete(no)) k.add(no);
    setTamamla(k);
  };
  const mesgul = calisan !== null;

  async function uygula(): Promise<void> {
    setOnay(false);
    setSon(null);
    durdurIstendi.current = false;
    const gorevler = secilenler.map((x) => x.kayitNo);
    setCalisan({ yapilan: 0, toplam: gorevler.length });
    const r = await gorevleriTemizle({
      oturum: gorevTemizleOturumu(o.islem),
      gorevler,
      tamamla: new Set(gorevler.filter((n) => tamamla.has(n))),
      durdur: () => durdurIstendi.current,
      ilerleme: (yapilan, toplam) => setCalisan({ yapilan, toplam }),
      bekle: (ms) => new Promise((tamam) => setTimeout(tamam, ms)),
    });
    setCalisan(null);
    const mesaj = r.durduruldu ? `Durduruldu: ${r.yazilan} / ${r.toplam} görev düzenlendi.` : r.beklemede ? `${r.yazilan} / ${r.toplam} görev düzenlendi; kalanı bekleme listesinde (istek sınırı).` : r.hatalar.length > 0 ? `${r.yazilan} / ${r.toplam} görev düzenlendi; ${r.toplam - r.yazilan} görev yazılamadı.` : `Kaydedildi: ${r.yazilan} görev düzenlendi.`;
    setSon({ komutlar: r.komutlar, mesaj });
  }

  async function geriAl(): Promise<void> {
    if (!son) return;
    const r = await gorevTemizleGeriAl(gorevTemizleOturumu(o.islem), son.komutlar, (ms) => new Promise((tamam) => setTimeout(tamam, ms)));
    setSon({ komutlar: r.hata ? son.komutlar.slice(0, son.komutlar.length - r.geriAlinan) : [], mesaj: r.hata ? `${r.geriAlinan} / ${son.komutlar.length} parça geri alındı; kalanı alınamadı.` : "Geri alındı." });
  }

  const alt = (
    <div className="gt-alt">
      {calisan ? (
        <p role="status" className="small gt-durum">Düzenleniyor · {calisan.yapilan} / {calisan.toplam} <button type="button" className="btn sm" onClick={() => { durdurIstendi.current = true; }}>Durdur</button></p>
      ) : son ? (
        <p role="status" className="small gt-durum">{son.mesaj}{son.komutlar.length > 0 ? <> <button type="button" className="btn sm" onClick={() => void geriAl()}>Geri al</button></> : null}</p>
      ) : null}
      {onay ? (
        <div role="group" aria-label="Uygulamayı onayla" className="gt-onay">
          <span className="small">{sayi(secilenler.length)} görevin başlığı düzenlenecek. Eski başlık görevin notunda saklanır; hiçbir görev silinmez.</span>
          <button type="button" className="btn primary" onClick={() => void uygula()}>Evet, uygula</button>
          <button type="button" className="btn ghost" onClick={() => setOnay(false)}>Vazgeç</button>
        </div>
      ) : (
        <button type="button" className="btn primary" disabled={mesgul || secilenler.length === 0} onClick={() => setOnay(true)}>Seçilenleri uygula ({sayi(secilenler.length)})</button>
      )}
    </div>
  );

  return (
    <Pencere baslik="İçe aktarılan görevleri düzenle" altBaslik={`${sayi(liste.length)} görev`} boyut="genis" disKapatir={false} onKapat={onKapat} alt={alt}>
      <div className="ayar-pencere gt-g">
        <ul className="gt-sayilar" aria-label="Özet">
          <li><strong>{sayi(liste.length)}</strong><span>düzenlenecek görev</span></li>
          <li><strong>{sayi(say.gunTasinan)}</strong><span>günü başlıktan çıkarılacak</span></li>
          <li><strong>{sayi(say.kontrol)}</strong><span>kontrol edilecek</span></li>
          <li><strong>{sayi(say.tamamla)}</strong><span>tamamlandı önerisi</span></li>
        </ul>
        <p className="small muted">Başlığa yazılmış gün ve saat kendi alanına taşınır; “(Drive incelemesi — kontrol edin)” eki kaldırılır. Eski başlık görevin notunda “Önceki başlık” olarak kalır. Kontrol edilecek görevlerde tabloda başka bir gün yazılıdır; işaretlerseniz o gün korunur.</p>
        <SayfaliListe
          etiket="Görevler"
          ogeler={liste}
          metin={(x) => `${x.once} ${x.sonra} ${x.kayitNo}`}
          bos="Düzenlenecek görev yok."
          satirlar={(sayfa) => (
            <table className="ayar-tablo gt-tablo" aria-label="Düzenlenecek görevler">
              <thead>
                <tr><th scope="col"><span className="sr-only">Seç</span></th><th scope="col">Önce</th><th scope="col">Sonra</th><th scope="col">Gün</th></tr>
              </thead>
              <tbody>
                {sayfa.map((x) => (
                  <tr key={x.kayitNo}>
                    <td><input type="checkbox" checked={secili(x)} disabled={mesgul} aria-label={`${x.sonra} görevini seç`} onChange={(e) => isaretle(x.kayitNo, e.target.checked)} /></td>
                    <td className="muted">{x.once}</td>
                    <td>
                      {x.sonra}
                      {x.tamamlaOner ? (
                        <label className="small gt-tamam"><input type="checkbox" checked={tamamla.has(x.kayitNo)} disabled={mesgul || !secili(x)} onChange={() => tamamlaDegistir(x.kayitNo)} /> Tamamlandı olarak işaretle</label>
                      ) : null}
                    </td>
                    <td className={x.kontrol ? "gt-kontrol" : undefined}>{gunHucresi(x)}{x.kontrol ? <span className="small"> · kontrol edin</span> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        />
      </div>
    </Pencere>
  );
}

/**
 * İçe aktarılan görevleri düzenle (Ayarlar › Yönetim), the card: how many görev still carry the day in the title or the Drive tail, and the
 * button that opens the window. Only a yönetici sees it. Looking changes nothing; a title changes only in the window, after the lawyer ticked it.
 */
export function GorevTemizleKarti() {
  const o = useOturum();
  const yonetici = useYonetici();
  const [acik, setAcik] = useState(false);
  const gun = useMemo(() => bugun(new Date()), []);
  const adet = useMemo(() => gorevTemizlikListesi(o.magaza, gun).length, [o.magaza, gun]);
  if (!o.magaza || !yonetici) return null;
  return (
    <Kart
      baslik="İçe aktarılan görevleri düzenle"
      aciklama="Başlığına gün ve saat yazılmış ya da “Drive incelemesi” eki kalmış görevleri temizler. Eski başlık görevin notunda saklanır; hiçbir görev silinmez."
      durum={adet === 0 ? "Düzenlenecek görev yok" : `${sayi(adet)} görev`}
      dugmeler={<button type="button" className="btn" onClick={() => setAcik(true)}>Aç</button>}
    >
      {acik ? <GorevTemizlePenceresi onKapat={() => setAcik(false)} /> : null}
    </Kart>
  );
}
