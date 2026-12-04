import { useMemo, useRef, useState, type DragEvent } from "react";
import { bugun, gunMetni } from "../../../cekirdek/tarih";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { eslestir, okunamadiMi, tani } from "../../../alan/uyap/sorgular";
import { dosyaDurusmalari, evrakDurumu, oneriler, uyapDosyalari, type EvrakDurumu } from "../../../alan/uyap/sorguOneri";
import { EVRAK_AZAMI, evrakOku } from "../../../servis/uyapOku";
import { Ikon } from "../../app/Ikon";
import { Kapsul, ListeKarti, ListeSatiri, type ListeTon } from "../../ds";
import { useOturum } from "../../kancalar";
import { evrakBasligi, evrakEkle, useUyapEvraklari, type UyapEvraki, evrakSimdi } from "./uyapDepo";
import { UyapPencere } from "./UyapPencere";

type Gorunum = "gelen" | "tebligat" | "fark";
const GORUNUMLER: { id: Gorunum; ad: string }[] = [
  { id: "gelen", ad: "Gelen" },
  { id: "tebligat", ad: "Tebligatlar" },
  { id: "fark", ad: "Duruşma farkları" },
];

const TON: Record<EvrakDurumu, ListeTon> = { Tanındı: "deniz", Eşleşmedi: "kum", Onaylandı: "yaprak", Bekliyor: "kum", Okunamadı: "kiremit" };

const altSatir = (e: UyapEvraki): string => [e.tani.esasNo.deger ? `${e.tani.esasNo.deger} Esas` : "", e.tani.tarih.deger ? gunMetni(e.tani.tarih.deger) : ""].filter(Boolean).join(" · ") || e.ad;

/**
 * Hukuk › UYAP (level 1): the lawyer drops the papers downloaded from UYAP; each is read on
 * this device (a PDF that cannot be, through Drive), matched to a dosya and shown with what it proposes. No record is written before "Onayla ve kaydet".
 */
export function Uyap({ okuma, simdi }: { okuma: OfisIzgara | null; simdi: Date }) {
  const o = useOturum();
  const ben = o.profil?.kisa ?? "";
  const evraklar = useUyapEvraklari(o.islem, ben).map((e) => evrakSimdi(e, o.bekleyen, o.islem.yazildiMi));
  const [gorunum, setGorunum] = useState<Gorunum>("gelen");
  const [acik, setAcik] = useState<string | null>(null);
  const [okunuyor, setOkunuyor] = useState(false);
  const [uzerinde, setUzerinde] = useState(false);
  const girdi = useRef<HTMLInputElement>(null);
  const bugunIso = bugun(simdi);
  const dosyalar = useMemo(() => uyapDosyalari(okuma), [okuma]);

  async function getir(liste: FileList | File[] | null) {
    const hepsi = Array.from(liste ?? []);
    if (hepsi.length === 0) return;
    setOkunuyor(true);
    try {
      for (const f of hepsi) {
        // a file over 25 MB is not read into memory at all: it is listed as unreadable (audit L-01)
        const bayt = f.size > EVRAK_AZAMI ? new Uint8Array(0) : new Uint8Array(await f.arrayBuffer());
        let okunan = f.size > EVRAK_AZAMI ? { ad: f.name, bicim: "diger" as const, metin: "" } : await evrakOku(f.name, bayt);
        // a PDF without readable words here (a scan, an unusual font) is read through Drive; every other paper stays on this computer
        if (okunan.bicim === "pdf" && okunamadiMi(okunan.metin)) {
          const s = await o.islem.yuklemeMetni(f.name, bayt);
          if (s.ok) okunan = { ...okunan, metin: s.deger };
        }
        const t = tani(okunan.metin);
        const e = eslestir(t, dosyalar);
        evrakEkle(o.islem, ben, { ad: f.name, bicim: okunan.bicim, bayt, okunamadi: okunamadiMi(okunan.metin), tani: t, dosya: e.tam?.kayit ?? "", onaylandi: false });
      }
      setGorunum("gelen");
    } finally {
      setOkunuyor(false);
    }
  }

  function birak(ev: DragEvent<HTMLDivElement>) {
    ev.preventDefault();
    setUzerinde(false);
    void getir(ev.dataTransfer.files);
  }

  const tebligatlar = evraklar.filter((e) => e.tani.tur.deger === "tebligat");
  const farklar = evraklar.flatMap((e) => {
    if (!e.dosya || e.onaylandi || e.bekliyor) return [];
    const d = oneriler({ tur: e.tani.tur.deger, mahkeme: e.tani.mahkeme.deger, tarih: e.tani.tarih.deger, durusmaTarihi: e.tani.durusmaTarihi.deger, durusmaSaati: e.tani.durusmaSaati, dosya: dosyalar.find((x) => x.kayit === e.dosya) ?? null, durusmalar: dosyaDurusmalari(okuma, e.dosya, bugunIso), bugun: bugunIso }).durusma;
    return d.durum === "farkli" ? [{ e, neden: d.neden }] : [];
  });
  const secili = evraklar.find((e) => e.id === acik) ?? null;

  return (
    <section
      className="hk-sayfa uyap"
      aria-label="UYAP" // katman: baslik-degil
    >
      <div
        className={uzerinde ? "uy-birak uzerinde" : "uy-birak"}
        onDragOver={(ev) => {
          ev.preventDefault();
          setUzerinde(true);
        }}
        onDragLeave={() => setUzerinde(false)}
        onDrop={birak}
      >
        {evraklar.length === 0 ? (
          <section className="lk uy-buyuk" aria-label="Evrak bırakma alanı">
            <span className="uy-buyuk-ikon" aria-hidden="true"><Ikon ad="tebligat" /></span>
            <p className="uy-buyuk-b">UYAP'tan indirdiğiniz evrakı buraya bırakın</p>
            <p className="small muted">{okunuyor ? "Okunuyor…" : "UDF veya PDF, birden çok dosya olabilir. Mahkeme, esas no, evrakın türü ve tarihleri okunur; siz onaylamadan hiçbir şey kaydedilmez."}</p>
            <p className="small muted">Burada okunamayan PDF (tarama gibi) Drive’da okunur; okuma kopyası büronun Drive’ında kalır.</p>
            <button type="button" className="btn tint" disabled={okunuyor} onClick={() => girdi.current?.click()}>Dosya seç</button>
          </section>
        ) : (
          <ListeKarti etiket="Evrak bırakma alanı">
          <ListeSatiri
            ton="accent"
            baslik="UYAP'tan indirdiğiniz evrakı buraya bırakın"
            alt={okunuyor ? "Okunuyor…" : "UDF veya PDF · birden çok dosya olabilir"}
            eylemler={<button type="button" className="btn" disabled={okunuyor} onClick={() => girdi.current?.click()}>Dosya seç</button>}
          />
          </ListeKarti>
        )}
        <input ref={girdi} type="file" className="kk-gizli" aria-label="UYAP evrakı" accept=".udf,.pdf" multiple onChange={(ev) => { void getir(ev.target.files); ev.target.value = ""; }} />
      </div>

      {evraklar.length === 0 ? null : (
        <>
          <div className="seg uy-gorunum" role="group" aria-label="UYAP görünümü">
            {GORUNUMLER.map((g) => (
              <button key={g.id} type="button" aria-pressed={gorunum === g.id} onClick={() => setGorunum(g.id)}>{g.ad}</button>
            ))}
          </div>
          {gorunum === "gelen" ? (
            <ListeKarti etiket="Gelen evrak">
              {evraklar.map((e) => {
                const durum = evrakDurumu(e);
                return <ListeSatiri key={e.id} ton={TON[durum]} baslik={evrakBasligi(e, true)} alt={altSatir(e)} sag={<Kapsul ton={TON[durum]}>{durum}</Kapsul>} onClick={() => setAcik(e.id)} />;
              })}
            </ListeKarti>
          ) : gorunum === "tebligat" ? (
            tebligatlar.length === 0 ? (
              <p className="small muted uy-bos">Gelen evrak arasında tebligat yok.</p>
            ) : (
              <ListeKarti etiket="Tebligatlar">
                {tebligatlar.map((e) => (
                  <ListeSatiri key={e.id} ton="sure" baslik={evrakBasligi(e, true)} alt={tebligatAlti(e)} sag={e.sonuc?.sonGun ? <Kapsul ton="sure">Son gün {gunMetni(e.sonuc.sonGun)}</Kapsul> : <Kapsul ton="kum">Bekliyor</Kapsul>} onClick={() => setAcik(e.id)} />
                ))}
              </ListeKarti>
            )
          ) : farklar.length === 0 ? (
            <p className="small muted uy-bos">UYAP'taki duruşma günleri listedekilerle aynı.</p>
          ) : (
            <ListeKarti etiket="Duruşma farkları">
              {farklar.map(({ e, neden }) => (
                <ListeSatiri key={e.id} ton="durusma" baslik={`${e.dosya} · ${evrakBasligi(e, true)}`} alt={neden} sag={<Kapsul ton="kum">Fark</Kapsul>} onClick={() => setAcik(e.id)} />
              ))}
            </ListeKarti>
          )}
        </>
      )}
      {secili ? <UyapPencere evrak={secili} okuma={okuma} dosyalar={dosyalar} simdi={simdi} onKapat={() => setAcik(null)} /> : null}
    </section>
  );
}

/** A tebligat's days: when it arrived, when it counts as served, as far as they are known. */
function tebligatAlti(e: UyapEvraki): string {
  const esas = e.tani.esasNo.deger ? `${e.tani.esasNo.deger} Esas` : "";
  if (e.sonuc) return [esas, `geldi ${gunMetni(e.sonuc.teblig)}`, e.sonuc.tebligSayilir !== e.sonuc.teblig ? `tebliğ sayılır ${gunMetni(e.sonuc.tebligSayilir)}` : ""].filter(Boolean).join(" · ");
  const gun = e.tani.ulasmaGunu || e.tani.tarih.deger;
  return [esas, gun ? `geldi ${gunMetni(gun)}` : ""].filter(Boolean).join(" · ") || e.ad;
}
