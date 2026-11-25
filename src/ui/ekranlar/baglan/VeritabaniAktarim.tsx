import { useEffect, useId, useRef, useState } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { hataMetni } from "../../../cekirdek/hata";
import { AKTARIM_ORTAMI, aktarimiYaz, aktarimOnizle, aktarimRaporuMetni, aktarimSayilari, type AktarimIlerlemesi, type AktarimKonumu, type AktarimSonucu, type AktarimYazimSonucu, type DbDurumu } from "../../../servis/aktarim";
import { useOturum } from "../../kancalar";
import { AktarimRaporu, KOLEKSIYON_ADI } from "./AktarimRaporu";

const ad = (k: string): string => KOLEKSIYON_ADI[k] ?? k;

/** The report as a file the page builds itself: no server, no address, nothing sent. */
function dosyaIndir(metin: string, dosyaAdi: string): void {
  const url = URL.createObjectURL(new Blob([metin], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = dosyaAdi;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function DevamEt({ konum, yaziyor, yaz }: { konum: AktarimKonumu; yaziyor: boolean; yaz: (g: { basla: AktarimKonumu }) => Promise<void> }) {
  return (
    <div className="btn-row">
      <button type="button" className="btn" disabled={yaziyor} onClick={() => void yaz({ basla: konum })}>Kaldığı yerden devam et</button>
    </div>
  );
}

/**
 * Veritabanına aktarım (deneme): the conversion of the tables the session holds into the database's typed records, with its
 * cleaning report, and the write of those records to the trial database through the relay (docs/VERITABANI.md §8). Only the
 * yönetici sees it. The preview reads only; the write changes nothing in the tables.
 */
export function VeritabaniAktarimPaneli() {
  const o = useOturum();
  const kimlik = useId();
  const [yonetici, setYonetici] = useState<boolean | null>(null);
  const [devirGunu, setDevirGunu] = useState<string>(() => bugun(new Date()));
  const [onizleme, setOnizleme] = useState<AktarimSonucu | null>(null);
  const [onayBekliyor, setOnayBekliyor] = useState(false);
  const [yaziyor, setYaziyor] = useState(false);
  const [ilerleme, setIlerleme] = useState<AktarimIlerlemesi | null>(null);
  const [sonuc, setSonuc] = useState<AktarimYazimSonucu | null>(null);
  const [durum, setDurum] = useState<DbDurumu | null>(null);
  const [durumHata, setDurumHata] = useState("");
  const dur = useRef<AbortController | null>(null);
  const kapi = o.islem.veritabaniKapisi();

  useEffect(() => {
    let canli = true;
    void o.islem.anahtarDurumu().then((s) => {
      if (canli) setYonetici(s.ok && s.deger.yonetici);
    });
    return () => {
      canli = false;
    };
    // read once when the panel opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!o.magaza || yonetici !== true) return null;
  const sayilar = onizleme ? aktarimSayilari(onizleme.koleksiyonlar) : null;

  function onizle(): void {
    setOnizleme(aktarimOnizle(o.magaza, devirGunu));
    setOnayBekliyor(false);
    setSonuc(null);
    setIlerleme(null);
  }

  async function yaz(g: { basla?: AktarimKonumu; kismen?: boolean } = {}): Promise<void> {
    if (!onizleme || !kapi || yaziyor) return;
    const kontrol = new AbortController();
    dur.current = kontrol;
    setOnayBekliyor(false);
    setYaziyor(true);
    setSonuc(null);
    try {
      const s = await aktarimiYaz(onizleme.koleksiyonlar, kapi, { sinyal: kontrol.signal, ilerleme: setIlerleme, ...g });
      setSonuc(s);
    } finally {
      setYaziyor(false);
      dur.current = null;
    }
  }

  async function veritabaniniGor(): Promise<void> {
    if (!kapi) return;
    setDurumHata("");
    const s = await kapi.durum(AKTARIM_ORTAMI);
    if (s.ok) setDurum(s.deger);
    else {
      setDurum(null);
      setDurumHata(hataMetni(s.kod, s.p));
    }
  }

  const adlar = [...new Set([...Object.keys(sayilar?.koleksiyonlar ?? {}), ...Object.keys(durum?.sayilar ?? {})])];

  return (
    <section className="card" aria-label="Veritabanına aktarım">
      <div className="card-h"><h2 className="card-t">Veritabanına aktarım (deneme)</h2></div>
      <div className="card-b">
        <p className="small muted">Tablolardaki kayıtlar yazım kurallarından geçirilip veritabanının biçimine çevrilir. Önizleme hiçbir şey yazmaz; yazma yalnız deneme veritabanına gider ve tablolarda hiçbir şey değişmez.</p>
        <label className="small" htmlFor={`${kimlik}-gun`}>Devir günü</label>
        <input id={`${kimlik}-gun`} className="input" type="date" value={devirGunu} onChange={(e) => setDevirGunu(e.target.value)} />
        <p className="small muted">Bu günden önceki duruşma, görev ve süreler geçmiş sayılır; bu günden sonrakiler iş olarak kalır.</p>
        <div className="btn-row">
          <button type="button" className="btn" disabled={yaziyor || devirGunu === ""} onClick={onizle}>Önizle</button>
        </div>

        {onizleme && sayilar ? (
          <>
            <p role="status" className="small">Önizleme hazır: {sayilar.toplam} kayıt, {Object.keys(sayilar.koleksiyonlar).length} tür.</p>
            <ul className="set-list" aria-label="Türe göre kayıt sayısı">
              {Object.entries(sayilar.koleksiyonlar).map(([k, n]) => (
                <li key={k} className="set-row">
                  <span className="set-n">{ad(k)}</span>
                  <span className="set-status">{n} kayıt</span>
                </li>
              ))}
            </ul>
            <AktarimRaporu sonuc={onizleme} />
            <div className="btn-row">
              <button type="button" className="btn" onClick={() => dosyaIndir(aktarimRaporuMetni(onizleme, devirGunu), `aktarim-raporu-${devirGunu}.json`)}>Raporu indir</button>
            </div>

            <h3 className="card-t">Deneme veritabanına yaz</h3>
            {kapi ? (
              <>
                <div className="btn-row">
                  <button type="button" className="btn primary" disabled={yaziyor || sayilar.toplam === 0} onClick={() => setOnayBekliyor(true)}>Deneme veritabanına yaz</button>
                  {yaziyor ? <button type="button" className="btn" onClick={() => dur.current?.abort()}>Durdur</button> : null}
                </div>
                {onayBekliyor ? (
                  <div role="group" aria-label="Yazmayı onayla">
                    <p className="small">{sayilar.toplam} kayıt deneme veritabanına yazılacak. Tablolardaki hiçbir şey değişmez; aynı kayıt tekrar yazılırsa üstüne yazılır.</p>
                    <div className="btn-row">
                      <button type="button" className="btn primary" onClick={() => void yaz()}>Evet, yaz</button>
                      <button type="button" className="btn ghost" onClick={() => setOnayBekliyor(false)}>Vazgeç</button>
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="small muted">Bu sayfa veritabanına bağlı değil; yazma yapılamaz.</p>
            )}
            {yaziyor && ilerleme ? <p role="status" className="small">{ad(ilerleme.koleksiyon)} {ilerleme.yazilan} / {ilerleme.toplam}</p> : null}
            {sonuc ? (
              <div role="status" className={sonuc.durum === "bitti" ? "small" : "small bad"}>
                <p>{sonuc.mesaj}</p>
                {sonuc.durum === "gunluk_sinir" || sonuc.durum === "durduruldu" || sonuc.durum === "hata" ? (
                  sonuc.konum ? <DevamEt konum={sonuc.konum} yaziyor={yaziyor} yaz={yaz} /> : null
                ) : null}
                {sonuc.durum === "sigmiyor" ? (
                  <div className="btn-row">
                    <button type="button" className="btn" disabled={yaziyor} onClick={() => void yaz({ kismen: true })}>Bugün yazılabilenleri yaz</button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}

        {kapi ? (
          <>
            <div className="btn-row">
              <button type="button" className="btn" disabled={yaziyor} onClick={() => void veritabaniniGor()}>Veritabanında ne var?</button>
            </div>
            {durumHata ? <p role="alert" className="small bad">{durumHata}</p> : null}
            {durum ? (
              <>
                <p role="status" className="small">Bugünkü yazma hakkı: {durum.kota.yazilan} yazıldı · {durum.kota.kalan} kaldı ({durum.kota.sinir} üzerinden)</p>
                <ul className="set-list" aria-label="Veritabanındaki kayıt sayısı">
                  {adlar.map((k) => (
                    <li key={k} className="set-row">
                      <span className="set-n">{ad(k)}</span>
                      <span className="set-status">Önizleme: {sayilar?.koleksiyonlar[k] ?? "—"} · Veritabanında: {durum.sayilar[k] ?? 0}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}
