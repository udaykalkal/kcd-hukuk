import { useEffect, useMemo, useRef, useState } from "react";
import { Anahtar, Dugme, Kart, NedenSatiri, Pencere, TarihAlani } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { BOS_SECIM, BUYUK_DOSYA_SATIRI, GRUPLAR, UYARI_METNI, dosyaYap, grubuIsaretle, grupDurumu, secilenToplam, tabloListesi, temizBaslangicOku, type TabloBilgi } from "../../../servis/veriDisaAktar";

const sayi = (n: number): string => n.toLocaleString("tr-TR");
const XLSX_TURU = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const PROGRAM = "KCD Hukuk 2.0";

/** The file the page builds itself: nothing is stored on a server and no address is opened. */
function indir(ad: string, bayt: Uint8Array): void {
  const url = URL.createObjectURL(new Blob([bayt as BlobPart], { type: XLSX_TURU }));
  const a = document.createElement("a");
  a.href = url;
  a.download = ad;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** One group of the tick list: the group's own tick, then its tables with their row counts. */
function GrupBolumu({ ad, tablolar, durum, secili, mesgul, onGrup, onTablo }: { ad: string; tablolar: TabloBilgi[]; durum: "tam" | "kismen" | "yok"; secili: ReadonlySet<string>; mesgul: boolean; onGrup: (isaret: boolean) => void; onTablo: (anahtar: string, isaret: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = durum === "kismen";
  }, [durum]);
  return (
    <section className="vda-grup" aria-label={ad}>
      <label className="vda-grup-ust">
        <input ref={ref} type="checkbox" checked={durum === "tam"} disabled={mesgul} aria-label={`${ad}: hepsini seç`} onChange={(e) => onGrup(e.target.checked)} />
        <span className="vda-grup-ad">{ad}</span>
      </label>
      <ul className="vda-liste">
        {tablolar.map((t) => (
          <li key={t.anahtar}>
            <label className="vda-satir">
              <input type="checkbox" checked={secili.has(t.anahtar)} disabled={mesgul} onChange={(e) => onTablo(t.anahtar, e.target.checked)} />
              <span className="vda-ad">{t.ad}</span>
              <span className="vda-say small muted">{t.okunamadi ? "okunamadı" : `${sayi(t.satir)} satır`}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DisaAktarPenceresi({ onKapat }: { onKapat: () => void }) {
  const o = useOturum();
  const liste = useMemo(() => tabloListesi(o.magaza), [o.magaza]);
  const temiz = useMemo(() => temizBaslangicOku(o.magaza), [o.magaza]);
  const [secili, setSecili] = useState<ReadonlySet<string>>(() => new Set(liste.map((t) => t.anahtar)));
  const [baslangic, setBaslangic] = useState("");
  const [bitis, setBitis] = useState("");
  const [eskiDahil, setEskiDahil] = useState(true);
  const [kimlik, setKimlik] = useState(true);
  const [calisan, setCalisan] = useState<{ ad: string; sira: number; toplam: number; satir: number } | null>(null);
  const [onayBekliyor, setOnayBekliyor] = useState(false);
  const [son, setSon] = useState<{ ad: string; tablo: number; satir: number; hatali: { ad: string; neden: string }[]; denetimYazildi: boolean } | { iptal: true } | null>(null);
  const durdurIstendi = useRef(false);
  const toplam = secilenToplam(liste, secili);
  const mesgul = calisan !== null;
  const gruplar = GRUPLAR.map((g) => ({ g, tablolar: liste.filter((t) => t.grup === g.no) })).filter((x) => x.tablolar.length > 0);
  const kim = o.profil?.kisa || o.profil?.eposta || "";

  async function baslat(): Promise<void> {
    if (!o.magaza || secili.size === 0) return;
    setOnayBekliyor(false);
    setSon(null);
    durdurIstendi.current = false;
    setCalisan({ ad: "", sira: 0, toplam: toplam.tablo, satir: 0 });
    let sonuc;
    try {
      sonuc = await dosyaYap({
        magaza: o.magaza,
        secim: { ...BOS_SECIM, tablolar: secili, baslangic, bitis, eskiDahil, kimlik },
        kim,
        simdi: new Date(),
        surum: PROGRAM,
        ilerleme: (p) => setCalisan(p),
        durdur: () => durdurIstendi.current,
        bekle: () => new Promise((tamam) => setTimeout(tamam, 0)),
      });
    } finally {
      setCalisan(null);
    }
    if (!sonuc.ok) {
      setSon({ iptal: true });
      return;
    }
    indir(sonuc.ad, sonuc.bayt);
    // the audit line comes after the file left; a line that cannot be written never takes the file back
    let denetimYazildi = true;
    try {
      const y = await o.islem.komut("disaAktarildi", { komutId: o.islem.komutNo(), tablo: sonuc.tablo, satir: sonuc.satir });
      denetimYazildi = y.yanit.durum !== "reddedildi";
    } catch {
      denetimYazildi = false;
    }
    setSon({ ad: sonuc.ad, tablo: sonuc.tablo, satir: sonuc.satir, hatali: sonuc.hatali, denetimYazildi });
  }

  const dugme = () => {
    if (toplam.satir > BUYUK_DOSYA_SATIRI && !onayBekliyor) setOnayBekliyor(true);
    else void baslat();
  };

  const alt = (
    <div className="vda-alt">
      <p className="small muted vda-durum" role="status" aria-live="polite">
        {calisan ? (calisan.ad ? `${calisan.ad} ${calisan.sira}/${calisan.toplam} · ${sayi(calisan.satir)} satır` : "Hazırlanıyor…") : `${sayi(toplam.tablo)} tablo · ${sayi(toplam.satir)} satır seçili`}
      </p>
      {calisan ? (
        <button type="button" className="btn ghost" onClick={() => (durdurIstendi.current = true)}>Vazgeç</button>
      ) : (
        <>
          <button type="button" className="btn ghost" onClick={onKapat}>Kapat</button>
          <button type="button" className="btn primary" disabled={toplam.tablo === 0} onClick={dugme}>{onayBekliyor ? "Yine de başla" : "Excel dosyasını indir"}</button>
        </>
      )}
    </div>
  );

  return (
    <Pencere baslik="Verileri dışa aktar" altBaslik={`${sayi(liste.length)} tablo`} boyut="L" disKapatir={false} onKapat={() => { durdurIstendi.current = true; onKapat(); }} alt={alt} sinif="vda-pencere">
      <div className="ayar-pencere vda-g">
        <p className="vda-uyari" role="note">{UYARI_METNI}</p>
        <p className="small muted">Seçtiğiniz tablolar tek bir Excel dosyasına yazılır: her tablo ayrı bir sayfadır, ilk sayfa (Okunuşu) neyin nerede olduğunu anlatır. Dosya bu cihazda hazırlanır ve indirilir; hiçbir yere kaydedilmez, hiçbir şey silinmez ya da değişmez.</p>

        <div className="btn-row">
          <Dugme disabled={mesgul} onClick={() => setSecili(new Set(liste.map((t) => t.anahtar)))}>Hepsini seç</Dugme>
          <Dugme disabled={mesgul} onClick={() => setSecili(new Set())}>Hiçbirini seçme</Dugme>
        </div>

        <div className="vda-gruplar">
          {gruplar.map(({ g, tablolar }) => (
            <GrupBolumu
              key={g.no}
              ad={g.ad}
              tablolar={tablolar}
              durum={grupDurumu(secili, liste, g.no)}
              secili={secili}
              mesgul={mesgul}
              onGrup={(isaret) => setSecili(grubuIsaretle(secili, liste, g.no, isaret))}
              onTablo={(anahtar, isaret) => {
                const y = new Set(secili);
                if (isaret) y.add(anahtar);
                else y.delete(anahtar);
                setSecili(y);
              }}
            />
          ))}
        </div>

        <section className="vda-secenek" aria-label="Seçenekler">
          <div className="vda-aralik">
            <div className="vda-alan">
              <label className="small" htmlFor="vda-bas">Başlangıç</label>
              <TarihAlani id="vda-bas" etiket="Başlangıç" deger={baslangic} onDegis={setBaslangic} kisayol={false} />
            </div>
            <div className="vda-alan">
              <label className="small" htmlFor="vda-bit">Bitiş</label>
              <TarihAlani id="vda-bit" etiket="Bitiş" deger={bitis} onDegis={setBitis} kisayol={false} />
            </div>
          </div>
          <p className="small muted">Tarih aralığı yalnız kendi tarihi olan tablolara uygulanır; tarihi boş satırlar ve tarihsiz tablolar her zaman yazılır. Boş bırakırsanız bütün kayıtlar yazılır.</p>
          {temiz ? <Anahtar etiket="Temiz başlangıçtan önceki eski kayıtları da dahil et" acik={eskiDahil} onDegis={setEskiDahil} aciklama="Dışa aktarma eksiksiz olsun diye açık gelir." devre={mesgul} /> : null}
          <Anahtar etiket="Kimlik sütunlarını da yaz" acik={kimlik} onDegis={setKimlik} aciklama="Kayıt numaraları (D-0118 gibi). Kapalıyken yalnız okunur adlar yazılır." devre={mesgul} />
        </section>

        {onayBekliyor ? <p className="vda-uyari" role="alert">Bu dosya {sayi(toplam.satir)} satır içerecek; hazırlanması ve açılması uzun sürebilir. Devam etmek için “Yine de başla”ya basın ya da seçimi daraltın.</p> : null}
        {son && "iptal" in son ? <p className="small" role="status">Vazgeçildi: hiçbir dosya indirilmedi.</p> : null}
        {son && "ad" in son ? (
          <div className="vda-sonuc" role="status">
            <p>İndirildi: <strong>{son.ad}</strong> · {sayi(son.tablo)} tablo · {sayi(son.satir)} satır.</p>
            {son.hatali.length > 0 ? (
              <>
                <p className="vda-uyari">Şu tablolar okunamadı; dosyada yerlerine bir not satırı yazıldı ve ilk sayfada (Okunuşu) görünüyor:</p>
                <ul className="vda-hatali">{son.hatali.map((h) => <li key={h.ad}><strong>{h.ad}</strong> · {h.neden}</li>)}</ul>
              </>
            ) : null}
            {son.denetimYazildi ? null : <p className="small muted">Denetim kaydına satır yazılamadı; dosya yine de indirildi.</p>}
          </div>
        ) : null}
      </div>
    </Pencere>
  );
}

/**
 * Ayarlar › Veri › "Verileri dışa aktar": the card and its window. Only a yönetici opens it; everyone else sees the card dimmed
 * with the reason beside the button. The window reads the session's tables (never writes to them) and hands over one Excel file.
 */
export function VeriDisaAktarKarti() {
  const o = useOturum();
  const yonetici = useYonetici();
  const [acik, setAcik] = useState(false);
  if (!o.magaza) return null;
  return (
    <>
      <Kart
        baslik="Verileri dışa aktar"
        aciklama="Ofisin bütün tablolarını ya da seçtiklerinizi tek bir Excel dosyası olarak indirin: her tablo ayrı bir sayfa, sütun başlıkları okunur, kimlikler adlarıyla birlikte."
        dugmeler={
          <>
            <Dugme disabled={!yonetici} onClick={() => setAcik(true)} ikon="disaAktar">Dışa aktar…</Dugme>
            <NedenSatiri neden={yonetici ? undefined : "Dışa aktarmayı yönetici yapar"} />
          </>
        }
      />
      {acik && yonetici ? <DisaAktarPenceresi onKapat={() => setAcik(false)} /> : null}
    </>
  );
}
