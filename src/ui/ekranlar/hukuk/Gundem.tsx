import { useEffect, useState } from "react";
import { arabuluculukSatirlari, davaSatirlari, icraSatirlari, sorusturmaSatirlari, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { gundemIlgili, gundemSirala, type GundemDosya } from "../../../alan/hukuk/sorgular";
import { bugun } from "../../../cekirdek/tarih";
import { Bolum, Kapsul, ListeSatiri } from "../../ds";
import { sahteGazeteAcik, sahteGazeteGetir } from "../../../oturum/sahteGazete";
import { gazeteGetir, maddeBaglantisi, sayiBaglantisi, type GazeteMadde } from "../../../servis/gazete";
import { Ikon } from "../../app/Ikon";

function gunYaz(iso: string): string {
  const [yil, ay, gun] = iso.split("-");
  if (!yil || !ay || !gun) return iso;
  return `${gun}.${ay}.${yil}`;
}

function acikDosyalar(okuma: OfisIzgara | null): GundemDosya[] {
  if (!okuma) return [];
  const emekli = okuma.emekli;
  const satir = (tur: string, liste: Record<string, string>[]): GundemDosya[] =>
    liste.map((s) => ({ kayitNo: s.kayit ?? "", konu: s.konu ?? s.konuMetni ?? "", tur, durum: s.durum ?? "" }));
  return [
    ...satir("dava", davaSatirlari(okuma.davalar, emekli)),
    ...satir("icra", icraSatirlari(okuma.icra, emekli)),
    ...satir("sorusturma", sorusturmaSatirlari(okuma.sorusturma, emekli)),
    ...satir("arabuluculuk", arabuluculukSatirlari(okuma.arabuluculuk, emekli)),
  ];
}

/**
 * One title of the day. The badge and the line of files stand only where a real match was found (`gundemIlgili`: general words
 * never count, at most three files); a title the office might care about only by its area is ordered first, but wears no badge.
 */
export function GundemSatiri({ m, ilgili }: { m: GazeteMadde; ilgili: readonly string[] }) {
  const adres = maddeBaglantisi(m);
  return (
    <ListeSatiri
      ton={ilgili.length > 0 ? "gul" : "tas"}
      sinif="ls-serit-yok"
      baslik={adres ? <>{m.baslik} <span className="bg-dis" title="Resmî Gazete'de yeni sekmede açılır"><Ikon ad="disBaglanti" sm /></span></> : m.baslik}
      {...(adres ? { href: adres, yeniSekme: true, izsiz: true, etiket: `${m.baslik} (yeni sekmede açılır)` } : {})}
      alt={m.bolum}
      sag={ilgili.length > 0 ? <Kapsul ton="gul">İlgili olabilir</Kapsul> : <Kapsul ton="tas">{m.tur}</Kapsul>}
      ek={ilgili.length > 0 ? <p className="small">İlgili olabilecek dosyalar: {ilgili.slice(0, 3).map((no, i) => <span key={no}>{i > 0 ? ", " : ""}<a href={`#dosyalar?k=${encodeURIComponent(no)}`}>{no}</a></span>)}</p> : undefined}
    />
  );
}

export function Gundem({ okuma, simdi }: { okuma: OfisIzgara | null; simdi: Date }) {
  const [faz, setFaz] = useState<"okunuyor" | "hazir" | "hata">("okunuyor");
  const [maddeler, setMaddeler] = useState<GazeteMadde[]>([]);
  const [tarih, setTarih] = useState("");
  const [kesilen, setKesilen] = useState(0);
  const [hata, setHata] = useState("");
  const dosyalar = acikDosyalar(okuma);

  const gunIso = bugun(simdi);

  // the same service, the same day and the same way as the Bugün page reads it; read when the tab opens, again on "Yenile"
  const [sayac, setSayac] = useState(0);
  useEffect(() => {
    let iptal = false;
    setFaz("okunuyor");
    const getir: typeof fetch = import.meta.env.MODE === "sahte" ? (sahteGazeteAcik(location.search) ? sahteGazeteGetir(gunIso) : () => Promise.reject(new Error("no network"))) : fetch;
    void gazeteGetir(gunIso, import.meta.env.DEV, getir).then((sonuc) => {
      if (iptal) return;
      if (!sonuc.ok) {
        setHata(sonuc.metin);
        setFaz("hata");
        return;
      }
      setTarih(sonuc.tarih);
      setMaddeler(sonuc.maddeler);
      setKesilen(sonuc.kesilen ?? 0);
      setFaz("hazir");
    });
    return () => {
      iptal = true;
    };
  }, [gunIso, sayac]);

  return (
    <Bolum baslik="Gündem" eylemler={<button type="button" className="btn ghost sm" onClick={() => setSayac((n) => n + 1)} disabled={faz === "okunuyor"}>Yenile</button>}>
      <>
        <p className="small faint">{faz === "hazir" && tarih ? `${gunYaz(tarih)} sayısı. ` : ""}Kaynak Resmî Gazete. İstenen yalnız günün sayısıdır. Dosya adı ve müvekkil adı gitmez. İlan bölümü listelenmez.</p>
        {faz === "okunuyor" ? <p>Resmî Gazete okunuyor.</p> : null}
        {faz === "hata" ? <p className="err" role="status">{hata}</p> : null}
        {faz === "hazir" && maddeler.length === 0 ? <p>{gunYaz(tarih)} sayısında yürütme veya yargı başlığı seçilemedi.</p> : null}
        {faz === "hazir" && maddeler.length > 0 ? (
          <ul className="lk-l hk-gundem" aria-label="Resmî Gazete maddeleri">
            {gundemSirala(maddeler).map(({ madde: m }) => <GundemSatiri key={m.id} m={m} ilgili={gundemIlgili({ konular: m.konular }, dosyalar)} />)}
          </ul>
        ) : null}
        {faz === "hazir" && kesilen > 0 ? (
          <p className="small muted" role="status">
            +{kesilen} başlık daha{sayiBaglantisi(tarih) ? <> · <a href={sayiBaglantisi(tarih) as string} target="_blank" rel="noopener noreferrer">{gunYaz(tarih)} sayısının tamamı (yeni sekmede açılır)</a></> : null}
          </p>
        ) : null}
      </>
    </Bolum>
  );
}
