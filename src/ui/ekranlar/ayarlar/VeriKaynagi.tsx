import { useEffect, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { Red } from "../../../cekirdek/yanit";
import { tabloKarsilastir, type TabloKaynagi, type VeriKaynagi } from "../../../oturum/kaynakSecimi";
import { Kart, Pencere, Tablo } from "../../ds";
import { useOturum } from "../../kancalar";

const AD: Record<VeriKaynagi, string> = { tablo: "Tablolar (Google Sheets)", veritabani: "Veritabanı (deneme)" };

/** Only a yönetici sees these cards, and only on a page served by the relay. */
function useYonetici(): { kaynak: TabloKaynagi | null; yonetici: boolean } {
  const o = useOturum();
  const [yonetici, setYonetici] = useState(false);
  useEffect(() => {
    let canli = true;
    void o.islem.anahtarDurumu().then((s) => {
      if (canli) setYonetici(s.ok && s.deger.yonetici);
    });
    return () => {
      canli = false;
    };
    // read once when the card opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { kaynak: o.islem.tabloKaynagi(), yonetici };
}

const redMetni = (r: Red): string => hataMetni(r.kod, r.p ?? {});

/**
 * "Veri kaynağı": where this device's program reads and writes the office tables. Changing it reloads the page after a
 * confirmation that says what changes; nothing is copied, moved or lost by switching.
 */
export function VeriKaynagiPaneli({ yenile = () => window.location.reload() }: { yenile?: () => void }) {
  const { kaynak, yonetici } = useYonetici();
  const [secim, setSecim] = useState<VeriKaynagi | null>(null);
  const [onay, setOnay] = useState(false);
  if (!kaynak || !yonetici) return null;
  const yeni = secim ?? kaynak.secili;
  const degisti = yeni !== kaynak.secili;
  return (
    <Kart
      baslik="Veri kaynağı"
      aciklama="Programın tabloları nereden okuyup nereye yazdığı. Yalnız bu bilgisayarda geçerlidir; öbür bilgisayarlar kendi seçimini kullanır."
      durum={`Şu an: ${AD[kaynak.secili]}`}
    >
      <fieldset className="ayar-sekme-g">
        <legend className="small muted">Kaynak</legend>
        {(["tablo", "veritabani"] as const).map((k) => (
          <label key={k} className="small">
            <input type="radio" name="veri-kaynagi" checked={yeni === k} onChange={() => { setSecim(k); setOnay(false); }} /> {AD[k]}
          </label>
        ))}
      </fieldset>
      <div className="btn-row">
        <button type="button" className="btn" disabled={!degisti} onClick={() => setOnay(true)}>Değiştir</button>
      </div>
      {onay && degisti ? (
        <div role="group" aria-label="Veri kaynağını değiştir">
          <p className="small">
            Program bundan sonra tabloları <b>{AD[yeni]}</b> içinden okuyacak ve yazacak. Hiçbir şey kopyalanmaz ve hiçbir şey silinmez: tablolardaki ve veritabanındaki veriler olduğu gibi kalır. Bundan sonra yaptığınız değişiklikler yalnız seçtiğiniz yere yazılır, öbürüne geçmez. Sayfa yeniden yüklenecek.
          </p>
          {yeni === "veritabani" ? <p className="small muted">Veritabanındaki kopya eski olabilir; önce “Tabloları veritabanına kopyala” ile güncelleyin.</p> : null}
          <div className="btn-row">
            <button type="button" className="btn primary" onClick={() => { kaynak.sec(yeni); yenile(); }}>Evet, değiştir</button>
            <button type="button" className="btn ghost" onClick={() => { setOnay(false); setSecim(null); }}>Vazgeç</button>
          </div>
        </div>
      ) : null}
    </Kart>
  );
}

interface Is {
  durum: "calisiyor" | "tamam" | "hata";
  metin: string;
}

/**
 * "Tabloları veritabanına kopyala": every bound workbook with its tabs and rows, a "Kopyala" that copies it from Google
 * Sheets into the database (the relay reads Sheets; nothing in the tables changes), the counts it copied, and a
 * "Karşılaştır" that reads each tab through both plugs and says whether every cell is the same.
 */
function KopyaPenceresi({ kaynak, onKapat }: { kaynak: TabloKaynagi; onKapat: () => void }) {
  const o = useOturum();
  const [isler, setIsler] = useState<Record<string, Is>>({});
  const [karsilastirma, setKarsilastirma] = useState<Record<string, Is>>({});
  const [onay, setOnay] = useState<string | null>(null);
  const dosyalar = [...Object.values(o.magaza?.dosyalar ?? {}).map((d) => ({ id: d.id, ad: d.rol, sekmeler: d.tablolar.flatMap((t) => (t.baslik ? [{ ad: t.baslik, satir: t.ham?.length ?? 0 }] : [])) })), ...(o.magaza?.baglantiDosyasi ? [{ id: o.magaza.baglantiDosyasi.id, ad: "baglanti", sekmeler: o.magaza.baglantiDosyasi.tablolar.flatMap((t) => (t.baslik ? [{ ad: t.baslik, satir: t.ham?.length ?? 0 }] : [])) }] : [])];

  async function kopyala(id: string): Promise<void> {
    setOnay(null);
    setIsler((s) => ({ ...s, [id]: { durum: "calisiyor", metin: "Kopyalanıyor…" } }));
    const y = await kaynak.veritabani.kopyala(id);
    setIsler((s) => ({
      ...s,
      [id]: y.ok
        ? { durum: "tamam", metin: `${y.deger.tablolar.length} sekme kopyalandı: ${y.deger.tablolar.map((t) => `${t.ad} ${t.doluSatir.toLocaleString("tr-TR")} satır`).join(" · ")}` }
        : { durum: "hata", metin: redMetni(y) },
    }));
  }

  async function karsilastir(id: string, sekmeler: readonly string[]): Promise<void> {
    setKarsilastirma((s) => ({ ...s, [id]: { durum: "calisiyor", metin: "Karşılaştırılıyor…" } }));
    let hucre = 0;
    for (const ad of sekmeler) {
      const s = await tabloKarsilastir(kaynak.tablolar, kaynak.veritabani, id, ad);
      if (!s.ok) {
        setKarsilastirma((x) => ({ ...x, [id]: { durum: "hata", metin: `“${ad}” okunamadı; önce kopyalandığından emin olun.` } }));
        return;
      }
      hucre += s.fark.sayi;
      if (!s.fark.esit && s.fark.ilkFark) {
        const f = s.fark.ilkFark;
        setKarsilastirma((x) => ({ ...x, [id]: { durum: "hata", metin: `Fark var. İlk fark: “${f.sekme}” ${f.hucre} — tablolarda “${f.tablolarda}”, veritabanında “${f.veritabaninda}”.` } }));
        return;
      }
    }
    setKarsilastirma((x) => ({ ...x, [id]: { durum: "tamam", metin: `Hepsi aynı (${hucre.toLocaleString("tr-TR")} dolu hücre karşılaştırıldı).` } }));
  }

  return (
    <Pencere baslik="Tabloları veritabanına kopyala" altBaslik="Tablolarda hiçbir şey değişmez" onKapat={onKapat} boyut="L">
      <p className="small muted">
        Her tablo dosyası Google Sheets’ten okunur ve veritabanına olduğu gibi yazılır. Veritabanında aynı dosyanın bir kopyası varsa tablonun şimdiki haliyle değiştirilir. Hiçbir şey silinmez.
      </p>
      {dosyalar.length === 0 ? <p className="small muted">Önce tablolara bağlanın.</p> : null}
      <Tablo
        ad="tablo-dosyalari"
        etiket="Tablo dosyaları"
        satirlar={dosyalar}
        anahtar={(d) => d.id}
        sutunlar={[
          { id: "dosya", baslik: "Dosya", satirBasi: true, hucre: (d) => <span title={d.sekmeler.map((s) => s.ad).join(" · ")}>{d.ad}</span> },
          { id: "sekme", baslik: "Sekme", sag: true, hucre: (d) => d.sekmeler.length },
          { id: "satir", baslik: "Satır", sag: true, hucre: (d) => d.sekmeler.reduce((n, s) => n + s.satir, 0).toLocaleString("tr-TR") },
          {
            id: "islem",
            baslik: "İşlem",
            hucre: (d) => {
              const is = isler[d.id];
              const kars = karsilastirma[d.id];
              return (
                <>
                  <div className="btn-row">
                    <button type="button" className="btn" disabled={is?.durum === "calisiyor"} aria-label={`${d.ad} dosyasını kopyala`} onClick={() => (kaynak.secili === "veritabani" ? setOnay(d.id) : void kopyala(d.id))}>Kopyala</button>
                    <button type="button" className="btn ghost" disabled={kars?.durum === "calisiyor"} aria-label={`${d.ad} dosyasını karşılaştır`} onClick={() => void karsilastir(d.id, d.sekmeler.map((s) => s.ad))}>Karşılaştır</button>
                  </div>
                  {onay === d.id ? (
                    <div role="group" aria-label="Üzerine yazmayı onayla">
                      <p className="small">Program şu an veritabanını kullanıyor. Kopyalama, bu dosyanın veritabanındaki halini tablonun şimdiki haliyle değiştirir; veritabanında bugüne kadar yapılmış ama tabloya geçmemiş değişiklikler kopyada kalmaz.</p>
                      <div className="btn-row">
                        <button type="button" className="btn primary" onClick={() => void kopyala(d.id)}>Evet, üzerine yaz</button>
                        <button type="button" className="btn ghost" onClick={() => setOnay(null)}>Vazgeç</button>
                      </div>
                    </div>
                  ) : null}
                  {is ? <p role="status" className={is.durum === "hata" ? "small bad" : "small"}>{is.metin}</p> : null}
                  {kars ? <p role="status" className={kars.durum === "hata" ? "small bad" : "small"}>{kars.metin}</p> : null}
                </>
              );
            },
          },
        ]}
      />
    </Pencere>
  );
}

export function TabloKopyasiPaneli() {
  const { kaynak, yonetici } = useYonetici();
  const [acik, setAcik] = useState(false);
  if (!kaynak || !yonetici) return null;
  return (
    <Kart
      baslik="Tabloları veritabanına kopyala"
      aciklama="Her tablo dosyası Google Sheets’ten okunup veritabanına olduğu gibi yazılır; sonra iki taraf hücre hücre karşılaştırılır. Tablolarda hiçbir şey değişmez."
      dugmeler={<button type="button" className="btn" onClick={() => setAcik(true)}>Aç</button>}
    >
      {acik ? <KopyaPenceresi kaynak={kaynak} onKapat={() => setAcik(false)} /> : null}
    </Kart>
  );
}
