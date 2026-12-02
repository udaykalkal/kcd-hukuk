import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { YayinIncelemesi } from "./YayinIncelemesi";
import { sahteOranAcik, sahteOranGetir } from "../../../oturum/sahteOran";
import { oneriGrupla, type OneriGrubu } from "./oneriGruplari";
import { oneriDogrula, yayinIncelendi, oneriSatirlari, oranAnahtariKoy, oranDurumuOku, yoksayilanEkle, yoksayilanlariOku, type OneriSatiri, type OranDurumu, type OranGetir } from "../../../servis/resmiOran";
import { ListeKarti, ListeSatiri, Pencere, PencereAlt, useToast } from "../../ds";
import { alindi } from "../../../oturum/kayitSonucu";
import { useKomut } from "../../kancalar";

const SAYFA_GETIR: OranGetir = import.meta.env.MODE === "sahte" && sahteOranAcik(location.search) ? sahteOranGetir : (u, i) => fetch(u, i);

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
  const bildir = useToast();
  const [acikGrup, setAcikGrup] = useState<ReadonlySet<string>>(new Set());
  const [onaySor, setOnaySor] = useState<OneriGrubu | null>(null);
  const [toplu, setToplu] = useState(false);
  useEffect(() => {
    let canli = true;
    void oranDurumuOku(getir).then((d) => canli && setDurum(d));
    return () => {
      canli = false;
    };
  }, [getir]);
  const satirlar = useMemo(() => (durum ? oneriSatirlari(durum.oneriler, gorunum, yoksayilan) : []), [durum, gorunum, yoksayilan]);
  const gruplar = useMemo(() => oneriGrupla(satirlar, (ad) => gorunum.find((t) => t.tanim.ad === ad)?.tanim.baslik ?? ad), [satirlar, gorunum]);
  if (!durum) return null;

  /** One yes for a whole table: each row is checked at the service again just before it is written, and the first refusal stops the rest. */
  async function hepsiniOnayla(g: OneriGrubu) {
    setToplu(true);
    let yazilan = 0;
    try {
      for (const s of g.satirlar) {
        const kontrol = await oneriDogrula(getir, s);
        if (kontrol.durum) setDurum(kontrol.durum);
        if (kontrol.uyari) {
          setIleti(`${yazilan} değer onaylandı; durdu: ${kontrol.uyari}`);
          return;
        }
        const y = await komut.calistir(s.komut, s.girdi);
        if (!y || !alindi(y)) {
          setIleti(`${yazilan} değer onaylandı; biri yazılamadı, kalanlar bekliyor.`);
          return;
        }
        yazilan += 1;
      }
      setIleti("");
      bildir({ metin: `${g.baslik}: ${yazilan} değer onaylandı.`, tur: "tamam" });
    } finally {
      setToplu(false);
      setOnaySor(null);
    }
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
      <ListeKarti baslik="Güncel oranlar" etiket="Güncel oranlar" sinif="go-karti">
        {durum.acik ? (
          <ListeSatiri sinif="ls-serit-yok" ton="deniz" baslik={`TCMB · son kontrol ${durum.sonKontrol ? sonKontrolMetni(durum.sonKontrol) : "henüz yapılmadı"}`} alt={satirlar.length === 0 ? "Bekleyen tutar önerisi yok" : undefined} eylemler={<>{durum.anahtarli === false ? <button type="button" className="btn sm ghost" onClick={() => setAnahtarAcik(true)}>Anahtar ekle</button> : null}<a className="btn sm" href="#hukuk?s=hesap">Hesaplara git</a></>} />
        ) : (
          <ListeSatiri sinif="ls-serit-yok" ton="tas" baslik="Kaynak bağlantısı kapalı" alt="TCMB veri servisinden anahtar ekleyin" eylemler={<button type="button" className="btn sm" onClick={() => setAnahtarAcik(true)}>Anahtar ekle</button>} />
        )}
        {durum.eksikKaynaklar?.length ? <p className="small" role="status">Okunamayan kaynaklar · {durum.eksikKaynaklar.map(id=>gorunum.find(t=>t.tanim.ad===id)?.tanim.baslik??id).join(", ")}</p> : null}
        {durum.asgariHata ? <p className="small" role="status">{durum.asgariHata}</p> : null}
        {gruplar.flatMap((g) => {
          const satirGor = (s: OneriSatiri) => (
            <ListeSatiri sinif="ls-serit-yok"
              key={s.anahtar}
              ton="kum"
              baslik={s.baslik}
              alt={s.fark + " · " + s.alt}
              eylemler={
                <>
                  <button type="button" className="btn sm" disabled={bekliyor || toplu || komut.calisiyor} aria-label={`${s.baslik} onayla`} onClick={() => void onayla(s)}>Onayla</button>
                  <button type="button" className="btn sm ghost" aria-label={`${s.baslik} yoksay`} onClick={() => setYoksayilan(yoksayilanEkle(s.anahtar))}>Yoksay</button>
                </>
              }
            />
          );
          // a table with one proposal is one row as before; a table with many is ONE line with its count, its rows on a press
          if (g.satirlar.length === 1) return g.satirlar.map(satirGor);
          const acik = acikGrup.has(g.tablo);
          return [
            <ListeSatiri sinif="ls-serit-yok"
              key={`g-${g.tablo}`}
              ton="kum"
              baslik={`${g.baslik} · ${g.satirlar.length} yeni değer`}
              alt={g.kaynak}
              eylemler={
                <>
                  <button type="button" className="btn sm ghost" aria-expanded={acik} aria-label={`${g.baslik} değerlerini ${acik ? "gizle" : "göster"}`} onClick={() => setAcikGrup((a) => { const y = new Set(a); if (y.has(g.tablo)) y.delete(g.tablo); else y.add(g.tablo); return y; })}>{acik ? "Gizle" : "Göster"}</button>
                  <button type="button" className="btn sm" disabled={bekliyor || toplu || komut.calisiyor} aria-label={`${g.baslik} hepsini onayla`} onClick={() => setOnaySor(g)}>Hepsini onayla</button>
                </>
              }
            />,
            ...(acik ? g.satirlar.map(satirGor) : []),
          ];
        })}
      </ListeKarti>
      {(durum.yayinlar ?? []).filter(y => y.hata || y.acikIs || y.pasaj !== y.kabul).map(y =>
        <YayinIncelemesi key={y.tablo} yayin={y} baslik={gorunum.find(t=>t.tanim.ad===y.tablo)?.tanim.baslik}
          onTablo={onTablo} adaylar={{ getir, gorunum }} incele={async (eylem,not) => {
            const d = await yayinIncelendi(getir, y.tablo, y.surum!, eylem, not);
            if (d) setDurum(d); else setIleti("Yayın değişmiş olabilir. Yeniden kontrol edin.");
          }} />
      )}
      {ileti ? <p className="small hk-uyari" role="status">{ileti}</p> : null}
      {onaySor ? (
        <Pencere baslik={`${onaySor.baslik}: hepsini onayla`} boyut="S" onKapat={() => setOnaySor(null)} disKapatir={false} alt={<PencereAlt onVazgec={() => setOnaySor(null)} eylem={`${onaySor.satirlar.length} değeri onayla`} onEylem={() => void hepsiniOnayla(onaySor)} calisiyor={toplu} />}>
          <p>{onaySor.satirlar.length} yeni değer {onaySor.baslik} tablosuna yazılacak. Kaynak: {onaySor.kaynak}.</p>
          <p className="small muted">İlk değer: {onaySor.satirlar[0]?.fark}. Son değer: {onaySor.satirlar[onaySor.satirlar.length - 1]?.fark}. Her değer yazılmadan önce kaynakla yeniden denetlenir; biri tutmazsa işlem durur. Yazılmış hiçbir değer silinmez.</p>
        </Pencere>
      ) : null}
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
