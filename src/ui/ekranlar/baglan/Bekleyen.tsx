import { useState } from "react";
import type { BekleyenEylem } from "../../../oturum/bekleyen";
import { Kart, Pencere, PencereAlt } from "../../ds";
import { useBekleyen, useOturum } from "../../kancalar";

const ETIKET: Record<BekleyenEylem, string> = {
  simdiYaz: "Şimdi yaz",
  yenidenDene: "Yeniden dene",
  vazgec: "Vazgeç",
  benimkiniYaz: "Benimkini yaz",
  tablodakiniKoru: "Kayıttakini koru",
};

/**
 * The waiting list (K-039…K-043): changes that did not reach the sheet, each with its reason in plain Turkish and the
 * buttons that fit it. Only this person's items on this device can be acted on. Giving up needs a second click.
 */
export function BekleyenPaneli({ simdi }: { simdi: () => number }) {
  const b = useBekleyen(simdi);
  const [tumu, setTumu] = useState(false);
  if (b.sayi === 0) return null;
  const ilkler = new Map(b.satirlar.map((s) => [s.id, s]));
  const KART_SATIRI = 5;
  // the lines that carry buttons come first, so what a person can act on is never hidden behind the fifth line
  const eyleme = (s: (typeof b.satirlar)[number]): number => (s.eylemler.length > 0 && ilkler.get(s.id) === s ? 0 : 1);
  const kartSatirlari = [...b.satirlar].sort((x, y) => eyleme(x) - eyleme(y)).slice(0, KART_SATIRI);

  const liste = (satirlar: typeof b.satirlar) => (
    <ul className="set-list">
      {satirlar.map((s, i) => (
        <li key={`${s.id}-${i}`} className="set-row">
          <span className="set-n">{s.kayitNo} · {s.alan}{s.yeniDeger ? ` → ${s.yeniDeger}` : ""}</span>
          <span className="set-status">{s.nedenMetni}</span>
          {ilkler.get(s.id) === s || s.eylemler.length === 0
            ? s.eylemler.map((e) => (
                <button key={e} type="button" className="btn ghost sm" onClick={() => void b.eylem(e, s.id)}>
                  {e === "vazgec" && b.onay === s.id ? "Emin misiniz? Bir kez daha basın" : ETIKET[e]}
                </button>
              ))
            : null}
        </li>
      ))}
    </ul>
  );

  return (
    <Kart
      baslik="Yazılmayı bekleyenler"
      aciklama="Henüz kaydedilmeyen değişiklikler; her birinin nedeni ve yapılabilecek işlem yanında."
      durum={`${b.sayi} değişiklik bekliyor`}
      dugmeler={
        <>
          <button type="button" className="btn ghost" onClick={() => void navigator.clipboard?.writeText(b.kopya())}>Listeyi kopyala</button>
          {b.satirlar.length > KART_SATIRI ? <button type="button" className="btn ghost" onClick={() => setTumu(true)}>Tüm satırlar ({b.satirlar.length})</button> : null}
        </>
      }
    >
      {!b.kalici ? <p role="alert" className="small bad">Bu liste yalnız bu sayfanın belleğinde. Sayfayı kapatmayın.</p> : null}
      {liste(kartSatirlari)}
      {b.mesaj ? <p role="alert" className="small bad">{b.mesaj}</p> : null}
      {tumu ? (
        <Pencere baslik="Yazılmayı bekleyenler: tümü" boyut="L" onKapat={() => setTumu(false)} alt={<PencereAlt onVazgec={() => setTumu(false)} vazgec="Kapat" />}>
          {liste(b.satirlar)}
        </Pencere>
      ) : null}
    </Kart>
  );
}

/** The end-of-session dialog (K-040): changes are still waiting when Çıkış, a change of person or a disconnect was asked. */
export function OturumSonuDialog() {
  const o = useOturum();
  const [ikinci, setIkinci] = useState(false);
  const s = o.oturumSonu;
  if (!s) return null;

  async function kapat() {
    if (!ikinci) {
      setIkinci(true);
      return;
    }
    setIkinci(false);
    if (o.oturumSonuIslem === "cikis") await o.islem.cikisYap({ onay: true });
    else if (o.oturumSonuIslem === "profil") await o.islem.profiliDegistir({ onay: true });
    else o.islem.baglantiyiKes({ onay: true });
  }

  return (
    <Pencere baslik="Oturum sonu" onKapat={() => { setIkinci(false); o.islem.oturumSonuIptal(); }} disKapatir={false}>
      <div className="pencere-form">
        <p><strong>Kayıtlara yazılmamış {s.n} değişiklik var</strong></p>
        <ul>
          {s.satirlar.map((x, i) => (
            <li key={`${x.id}-${i}`}>{x.kayitNo} · {x.alan} — {x.nedenMetni}</li>
          ))}
          {s.formlar.map((f) => (
            <li key={f.ad}>{f.ad}</li>
          ))}
        </ul>
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={() => { setIkinci(false); o.islem.oturumSonuIptal(); }}>Forma dön</button>
          <button type="button" className="btn" onClick={() => void kapat()}>{ikinci ? "Emin misiniz? Kaybolur ve geri getirilemez." : "Vazgeç ve kapat"}</button>
        </div>
      </div>
    </Pencere>
  );
}
