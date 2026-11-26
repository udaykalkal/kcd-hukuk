import { useMemo, useState } from "react";
import { AYAR_ANAHTARI, eskiKayitlariKur, temizBaslangic } from "../../../oturum/temizBaslangic";
import { Kapsul, Kart, ListeKarti, ListeSatiri, Pencere, TarihAlani } from "../../ds";
import { useKomut, useOturum, useSorgu, useYonetici } from "../../kancalar";

const SAYFA = 50;
const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/**
 * "Temiz başlangıç" in Ayarlar › Veri (yönetici only): the office's clean start date. A missing-information reminder counts
 * only records dated on or after it; older records are never deleted, hidden from search or changed. "Eski kayıtlar" opens the
 * list of what the date took out of the counters, for a look.
 */
export function TemizBaslangicKarti({ simdi = new Date() }: { simdi?: Date }) {
  const o = useOturum();
  const yonetici = useYonetici();
  const komut = useKomut();
  const kayitli = useSorgu(temizBaslangic);
  const [secilen, setSecilen] = useState<string | null>(null);
  const [liste, setListe] = useState(false);
  const [sayi, setSayi] = useState(SAYFA);
  const eski = useMemo(() => {
    if (!o.magaza || !o.profil) return [];
    return eskiKayitlariKur(o.magaza, { kim: o.profil.kisa, bekleyen: o.bekleyen, pasifler: o.pasifler }, simdi);
  }, [o.magaza, o.profil, o.bekleyen, o.pasifler, simdi]);
  if (!o.magaza || !yonetici) return null;

  const deger = secilen ?? kayitli;
  const degisti = /^\d{4}-\d{2}-\d{2}$/.test(deger) && deger !== kayitli;
  const yazabilir = o.profil !== null;
  const kaydet = async () => {
    await komut.calistir("ayarYaz", { anahtar: AYAR_ANAHTARI, deger: JSON.stringify(deger) });
    setSecilen(null);
  };

  return (
    <Kart
      baslik="Temiz başlangıç"
      aciklama="Bu tarihten önceki kayıtlar eksik bilgi uyarılarında sayılmaz; kayıtlar silinmez ve aranabilir kalır."
      dugmeler={degisti ? <button type="button" className="btn primary" disabled={!yazabilir || komut.calisiyor} onClick={() => void kaydet()}>Kaydet</button> : undefined}
    >
      <ul className="set-list">
        <li className="set-row">
          <div className="set-l"><div className="set-lt"><label className="set-label" htmlFor="temiz-baslangic">Başlangıç tarihi</label><div className="set-desc">Süre, ödeme ve geciken işler bundan etkilenmez.</div></div></div>
          <TarihAlani id="temiz-baslangic" deger={deger} onDegis={(iso) => setSecilen(iso)} simdi={simdi} kisayol={false} />
        </li>
        <li className="set-row">
          <div className="set-l"><div className="set-lt"><div className="set-label">Eski kayıtlar</div><div className="set-desc">{trGun(kayitli)} tarihinden öncesi, uyarıların dışında kalanlar.</div></div></div>
          <button type="button" className="btn ghost" disabled={eski.length === 0} aria-haspopup="dialog" onClick={() => { setSayi(SAYFA); setListe(true); }}>
            Eski kayıtlar: {eski.length} eksik bilgi
          </button>
        </li>
      </ul>
      {liste ? (
        <Pencere baslik="Eski kayıtlar" onKapat={() => setListe(false)} boyut="XL">
          <p className="small muted">Bunlar için uyarı gösterilmiyor. Kayıtlar yerinde duruyor; isterseniz tek tek açıp düzeltebilirsiniz.</p>
          <ListeKarti etiket="Eski kayıtlar">
            {eski.slice(0, sayi).map((k) => (
              <ListeSatiri
                key={k.id}
                ton="kum"
                baslik={k.baslik}
                alt={k.alt}
                sag={<Kapsul ton="kum">{k.sinif === "veri" ? "Veri" : "Duruşma"}</Kapsul>}
                href={k.dosya ? `#dosyalar?k=${encodeURIComponent(k.dosya)}` : undefined}
              />
            ))}
          </ListeKarti>
          {eski.length > sayi ? <button type="button" className="btn link" onClick={() => setSayi((n) => n + SAYFA)}>Daha fazla</button> : null}
        </Pencere>
      ) : null}
    </Kart>
  );
}
