import { useState, type FormEvent } from "react";
import { emsalSirala, kapaliDaire, KAPALI_DAIRE_NOTU } from "../../../alan/hukuk/sorguEmsalSira";
import { hataMetni } from "../../../cekirdek/hata";
import { basarisizNotu, type IctihatPlug, type KararOzeti } from "../../../servis/ictihat";
import { KaydetDugmesi, Bekle, Kapsul, ListeKarti, ListeSatiri, Pencere } from "../../ds";
import { useKomut } from "../../kancalar";
import { KayitSecici, type Secim } from "../ortak/KayitSecici";
import { kaynakAdi } from "../../../servis/kaynakAdi";
import { kunye } from "./IctihatArama";
import { kayitSonucu } from "../../../oturum/kayitSonucu";

/**
 * "Emsal ekle" of Hukuk › Emsal: the lawyer searches the case law, picks one decision, picks the dosya, and the decision
 * is kept in that dosya's Emsal list (the same command the document window uses). A decision already on the dosya is said, not added twice.
 */
export function EmsalEkle({ plug, bugun, onKapat }: { plug: IctihatPlug; bugun: string; onKapat: () => void }) {
  const komut = useKomut();
  const [q, setQ] = useState("");
  const [sonuc, setSonuc] = useState<KararOzeti[] | null>(null);
  const [secili, setSecili] = useState<KararOzeti | null>(null);
  const [dosya, setDosya] = useState<Secim | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");

  async function ara(e: FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setMesgul(true);
    setHata("");
    const r = await plug.ara({ q, limit: 30 });
    setMesgul(false);
    if (r.ok) {
      setSonuc(Object.assign(emsalSirala(r.deger, { sira: "ilgili", bugun, adet: 15 }), r.deger.basarisiz ? { basarisiz: r.deger.basarisiz } : {}));
      setSecili(null);
    } else setHata(r.kod === "ictihat_uyuyor" ? "Arama hazırlanıyor; birkaç saniye sonra yeniden arayın." : hataMetni(r.kod, r.p ?? {}));
  }

  async function ekle() {
    if (!secili || !dosya) return;
    const y = await komut.calistir("emsalEkle", { dosya: dosya.no, kunye: kunye(secili) });
    if (kayitSonucu(y)?.kapanabilir) onKapat();
  }

  return (
    <Pencere
      baslik="Emsal ekle"
      boyut="L"
      disKapatir={false}
      onKapat={onKapat}
      alt={
        <div className="btn-row">
          <KaydetDugmesi type="button" calisiyor={komut.calisiyor} disabled={!secili || !dosya} sirasinda="Ekleniyor…" onClick={() => void ekle()}>Ekle</KaydetDugmesi>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      }
    >
      <form className="bic-ara" onSubmit={(e) => void ara(e)}>
        <input className="input" type="search" aria-label="Karar ara" placeholder="Karar ara" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" className="btn sm" disabled={mesgul || !q.trim()}>Ara</button>
      </form>
      <Bekle mesgul={mesgul} sinif="small muted" metin="Aranıyor…" />
      {hata ? <p className="err" role="alert">{hata}</p> : null}
      {sonuc && basarisizNotu(sonuc) ? <p className="small muted" role="status">{basarisizNotu(sonuc)}</p> : null}
      {sonuc && sonuc.length === 0 && !mesgul && !hata ? <p className="small muted">Bu sözlerle karar bulunamadı.</p> : null}
      {sonuc && sonuc.length > 0 ? (
        <ListeKarti etiket="Kararlar" sinif="bic-liste">
          {sonuc.map((k) => (
            <ListeSatiri
              key={k.kimlik}
              ton="gok"
              baslik={<><span className="ic-koken">{kaynakAdi(k.kaynak)}</span>{k.mahkeme || kaynakAdi(k.kaynak)}</>}
              alt={`E. ${k.esas}, K. ${k.karar}`}
              onClick={() => setSecili(k)}
              secili={secili?.kimlik === k.kimlik}
              sag={secili?.kimlik === k.kimlik ? <Kapsul ton="gok">Seçili</Kapsul> : kapaliDaire(k) ? <Kapsul ton="tas" baslik={KAPALI_DAIRE_NOTU}>Kapatılmış daire</Kapsul> : undefined}
            />
          ))}
        </ListeKarti>
      ) : null}
      {secili ? <KayitSecici dosya muvekkil={false} deger={dosya} onSec={setDosya} bugun={bugun} etiket="Hangi dosyanın emsali?" /> : null}
    </Pencere>
  );
}
