import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { YayinIncelemesi } from "./YayinIncelemesi";
import { oneriDogrula, yayinIncelendi, mevcutSatirlar, oneriSatirlari, oranAnahtariKoy, oranDurumuOku, oranKontrolEt, yoksayilanEkle, yoksayilanlariOku, type OneriSatiri, type OranDurumu, type OranGetir } from "../../../servis/resmiOran";
import { ListeKarti, ListeSatiri, Pencere } from "../../ds";
import { useKomut } from "../../kancalar";

const SAYFA_GETIR: OranGetir = (u, i) => fetch(u, i);

/** "2026-11-26T09:12:00.000Z" → "26.11.2026 09:12" in the office's time. */
function sonKontrolMetni(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  return p.replace(",", "");
}

function AnahtarPenceresi({ onKapat, onKaydet }: { onKapat: () => void; onKaydet: (anahtar: string) => Promise<boolean> }) {
  const [anahtar, setAnahtar] = useState("");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (anahtar.trim().length < 8 || mesgul) return;
    setMesgul(true);
    const tamam = await onKaydet(anahtar.trim());
    setMesgul(false);
    if (tamam) onKapat();
    else setHata("Anahtar kaydedilemedi. Boşluk bırakmadan, olduğu gibi yapıştırın.");
  }
  return (
    <Pencere baslik="Anahtar ekle" boyut="S" onKapat={onKapat} disKapatir={false}>
      <form aria-label="Anahtar ekle" onSubmit={(e) => void gonder(e)}>
        <label className="small" htmlFor="oran-anahtar">TCMB veri servisi anahtarı</label>
        <input id="oran-anahtar" className="input" autoComplete="off" spellCheck={false} value={anahtar} onChange={(e) => setAnahtar(e.target.value)} />
        {hata ? <p className="small hk-uyari" role="alert">{hata}</p> : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={mesgul || anahtar.trim().length < 8}>Kaydet</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}

/**
 * The yönetici's card "Güncel oranlar": the official rate service's new values wait here for a person's yes. Nothing is
 * written until "Onayla"; the calculators read only what was confirmed. Shown only when the relay answers (a yönetici at the host).
 */
export function GuncelOranlar({ gorunum, getir = SAYFA_GETIR, onTablo }: { onTablo?:(ad:string)=>void; gorunum: readonly TabloGorunumu[]; getir?: OranGetir }) {
  const komut = useKomut();
  const [durum, setDurum] = useState<OranDurumu | null>(null);
  const [anahtarAcik, setAnahtarAcik] = useState(false);
  const [yoksayilan, setYoksayilan] = useState<Set<string>>(() => yoksayilanlariOku());
  const [bekliyor, setBekliyor] = useState(false);
  const [ileti, setIleti] = useState("");
  useEffect(() => {
    let canli = true;
    void oranDurumuOku(getir).then((d) => canli && setDurum(d));
    return () => {
      canli = false;
    };
  }, [getir]);
  const satirlar = useMemo(() => (durum ? oneriSatirlari(durum.oneriler, gorunum, yoksayilan) : []), [durum, gorunum, yoksayilan]);
  if (!durum) return null;

  async function kontrol() {
    setBekliyor(true);
    setIleti("");
    const d = await oranKontrolEt(getir, mevcutSatirlar(gorunum));
    setBekliyor(false);
    if (!d) return setIleti("Kontrol şu an yapılamadı.");
    setDurum(d);
    setIleti(d.hata === "anahtar_red" ? "TCMB anahtarı kabul etmedi." : d.hata ? "TCMB şu an yanıt vermiyor." : "");
  }
  async function onayla(s: OneriSatiri) {
    setBekliyor(true);
    try {
      const kontrol = await oneriDogrula(getir, s);
      if (kontrol.durum) setDurum(kontrol.durum);
      setIleti(kontrol.uyari);
      if (!kontrol.uyari) await komut.calistir(s.komut, s.girdi);
    } finally { setBekliyor(false); }
  }

  return (
    <>
      <ListeKarti baslik="Güncel oranlar" etiket="Güncel oranlar">
        {durum.acik ? (
          <ListeSatiri ton="deniz" baslik={`TCMB · son kontrol ${durum.sonKontrol ? sonKontrolMetni(durum.sonKontrol) : "henüz yapılmadı"}`} alt={satirlar.length === 0 ? "Yeni oran yok" : undefined} eylemler={<>{durum.anahtarli === false ? <button type="button" className="btn sm ghost" onClick={() => setAnahtarAcik(true)}>Anahtar ekle</button> : null}<button type="button" className="btn sm" disabled={bekliyor} onClick={() => void kontrol()}>Şimdi kontrol et</button></>} />
        ) : (
          <ListeSatiri ton="tas" baslik="Otomatik kontrol kapalı" alt="TCMB veri servisinden anahtar ekleyin" eylemler={<button type="button" className="btn sm" onClick={() => setAnahtarAcik(true)}>Anahtar ekle</button>} />
        )}
        {durum.eksikKaynaklar?.length ? <p className="small" role="status">Okunamayan kaynaklar · {durum.eksikKaynaklar.map(id=>gorunum.find(t=>t.tanim.ad===id)?.tanim.baslik??id).join(", ")}</p> : null}
        {durum.asgariHata ? <p className="small" role="status">{durum.asgariHata}</p> : null}
        {satirlar.map((s) => (
          <ListeSatiri
            key={s.anahtar}
            ton="kum"
            baslik={s.baslik}
            alt={s.fark + " · " + s.alt}
            eylemler={
              <>
                <button type="button" className="btn sm" disabled={bekliyor || komut.calisiyor} aria-label={`${s.baslik} onayla`} onClick={() => void onayla(s)}>Onayla</button>
                <button type="button" className="btn sm ghost" aria-label={`${s.baslik} yoksay`} onClick={() => setYoksayilan(yoksayilanEkle(s.anahtar))}>Yoksay</button>
              </>
            }
          />
        ))}
      </ListeKarti>
      {(durum.yayinlar ?? []).filter(y => y.hata || y.pasaj !== y.kabul).map(y =>
        <YayinIncelemesi key={y.tablo} yayin={y} baslik={gorunum.find(t=>t.tanim.ad===y.tablo)?.tanim.baslik}
          onTablo={onTablo} incele={async () => {
            const d = await yayinIncelendi(getir, y.tablo, y.surum!);
            if (d) setDurum(d); else setIleti("Yayın değişmiş olabilir. Yeniden kontrol edin.");
          }} />
      )}
      {ileti ? <p className="small hk-uyari" role="status">{ileti}</p> : null}
      {anahtarAcik ? (
        <AnahtarPenceresi
          onKapat={() => setAnahtarAcik(false)}
          onKaydet={async (a) => {
            const d = await oranAnahtariKoy(getir, a);
            if (d) setDurum(d);
            return d !== null;
          }}
        />
      ) : null}
    </>
  );
}
