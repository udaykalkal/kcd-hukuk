import { useId } from "react";
import type { AktarimKonumu } from "../../../servis/aktarim";
import { Pencere, Sekmeler, Tablo } from "../../ds";
import { ad, CiftSekmesi, DenetimSekmesi, DigerSekmesi, DuzeltmelerSekmesi, EslesmeSekmesi, KararSekmesi, KisaListelerSekmesi, EslesmemisSekmesi, OzetSekmesi, ozetSayilari } from "./AktarimRaporu";
import type { AktarimDurumu } from "./useAktarim";

function DevamEt({ konum, yaziyor, yaz }: { konum: AktarimKonumu; yaziyor: boolean; yaz: (g: { basla: AktarimKonumu }) => Promise<void> }) {
  return (
    <div className="btn-row">
      <button type="button" className="btn" disabled={yaziyor} onClick={() => void yaz({ basla: konum })}>Kaldığı yerden devam et</button>
    </div>
  );
}

/** "Veritabanı" tab: what the database holds beside the preview, the day's allowance, and the write with its yes. */
function VeritabaniSekmesi({ d }: { d: AktarimDurumu }) {
  const { sayilar, durum, kapi, yaziyor, sonuc, onayBekliyor, ilerleme } = d;
  const adlar = [...new Set([...Object.keys(sayilar?.koleksiyonlar ?? {}), ...Object.keys(durum?.sayilar ?? {})])];
  return (
    <div role="tabpanel" aria-label="Veritabanı" className="ayar-sekme-g">
      {kapi ? (
        <>
          <div className="btn-row">
            <button type="button" className="btn" disabled={yaziyor} onClick={() => void d.veritabaniniGor()}>Veritabanında ne var?</button>
          </div>
          {d.durumHata ? <p role="alert" className="small bad">{d.durumHata}</p> : null}
          {durum ? (
            <>
              <p role="status" className="small">Bugünkü yazma hakkı: {durum.kota.yazilan} yazıldı · {durum.kota.kalan} kaldı ({durum.kota.sinir} üzerinden)</p>
              <Tablo
                ad="aktarim-veritabani"
                etiket="Veritabanındaki kayıt sayısı"
                satirlar={adlar}
                anahtar={(k) => k}
                sutunlar={[
                  { id: "tur", baslik: "Tür", hucre: (k) => ad(k) },
                  { id: "onizleme", baslik: "Önizleme", sag: true, hucre: (k) => sayilar?.koleksiyonlar[k] ?? "—" },
                  { id: "veritabani", baslik: "Veritabanında", sag: true, hucre: (k) => durum.sayilar[k] ?? 0 },
                ]}
              />
            </>
          ) : null}
        </>
      ) : null}
      {sayilar ? (
        kapi ? (
          <>
            <div className="btn-row">
              <button type="button" className="btn primary" disabled={yaziyor || sayilar.toplam === 0 || d.engel !== null} onClick={() => d.setOnayBekliyor(true)}>Deneme veritabanına yaz</button>
              {yaziyor ? <button type="button" className="btn" onClick={d.durdur}>Durdur</button> : null}
            </div>
            {d.engel ? <p role="alert" className="small bad">{d.engel}</p> : null}
            {onayBekliyor ? (
              <div role="group" aria-label="Yazmayı onayla">
                <p className="small">{sayilar.toplam} kayıt deneme veritabanına yazılacak. Tablolardaki hiçbir şey değişmez; aynı kayıt tekrar yazılırsa üstüne yazılır.</p>
                <div className="btn-row">
                  <button type="button" className="btn primary" onClick={() => void d.yaz()}>Evet, yaz</button>
                  <button type="button" className="btn ghost" onClick={() => d.setOnayBekliyor(false)}>Vazgeç</button>
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <p className="small muted">Bu sayfa veritabanına bağlı değil; yazma yapılamaz.</p>
        )
      ) : (
        <p className="small muted">Yazmak için önce önizleyin.</p>
      )}
      {yaziyor && ilerleme ? <p role="status" className="small">{ad(ilerleme.koleksiyon)} {ilerleme.yazilan} / {ilerleme.toplam}</p> : null}
      {sonuc ? (
        <div role="status" className={sonuc.durum === "bitti" ? "small" : "small bad"}>
          <p>{sonuc.mesaj}</p>
          {sonuc.durum === "gunluk_sinir" || sonuc.durum === "durduruldu" || sonuc.durum === "hata" ? (
            sonuc.konum ? <DevamEt konum={sonuc.konum} yaziyor={yaziyor} yaz={d.yaz} /> : null
          ) : null}
          {sonuc.durum === "sigmiyor" ? (
            <div className="btn-row">
              <button type="button" className="btn" disabled={yaziyor} onClick={() => void d.yaz({ kismen: true })}>Bugün yazılabilenleri yaz</button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * "Veritabanına aktarım (deneme)": the day and the preview at the top, then one tab each for the totals, the corrections,
 * the questions, the matches that wait for a yes, the short lists, the rest of the findings and the database itself.
 */
export function AktarimPenceresi({ d, onKapat }: { d: AktarimDurumu; onKapat: () => void }) {
  const kimlik = useId();
  const { onizleme, sayilar, yaziyor, sekme } = d;
  const o = onizleme ? ozetSayilari(onizleme) : null;
  const sekmeler = [
    { id: "ozet", ad: "Özet" },
    { id: "duzeltme", ad: "Düzeltmeler", ...(o ? { sayi: o.degisiklik } : {}) },
    { id: "karar", ad: "Olduğu gibi bırakılanlar", ...(o ? { sayi: o.soru } : {}) },
    { id: "cift", ad: "Olası çift müvekkil", ...(o ? { sayi: o.cift } : {}) },
    { id: "denetim", ad: "Denetimler", ...(onizleme ? { sayi: onizleme.rapor.denetimler.filter((x) => !x.gecti && x.tur === "engel").length } : {}) },
    { id: "eslesmemis", ad: "Eşleşmemiş", ...(onizleme ? { sayi: Object.values(onizleme.rapor.eslesmemis).reduce((n, t) => n + t.satir, 0) } : {}) },
    { id: "eslesme", ad: "Onay bekleyen eşleşmeler", ...(onizleme ? { sayi: onizleme.rapor.kismiEslesmeler.length } : {}) },
    { id: "kisa", ad: "Kısa listeler", ...(onizleme ? { sayi: onizleme.kisaListeler.sureler.length + onizleme.kisaListeler.gorevler.length + onizleme.kisaListeler.durusmalar.length } : {}) },
    { id: "diger", ad: "Diğer bulgular" },
    { id: "veritabani", ad: "Veritabanı" },
  ];
  const secili = onizleme || sekme === "veritabani" ? sekme : "veritabani";
  return (
    <Pencere
      baslik="Veritabanına aktarım (deneme)"
      boyut="L"
      onKapat={onKapat}
      alt={onizleme ? <button type="button" className="btn" onClick={d.raporuIndir}>Raporu indir</button> : undefined}
    >
      <div className="ayar-pencere">
        <p className="small muted">Tablolardaki kayıtlar yazım kurallarından geçirilip veritabanının biçimine çevrilir. Önizleme hiçbir şey yazmaz; yazma yalnız deneme veritabanına gider ve tablolarda hiçbir şey değişmez.</p>
        <div className="ayar-gun">
          <div>
            <label className="small" htmlFor={`${kimlik}-gun`}>Devir günü</label>
            <input id={`${kimlik}-gun`} className="input" type="date" value={d.devirGunu} onChange={(e) => d.setDevirGunu(e.target.value)} />
          </div>
          <button type="button" className="btn primary" disabled={yaziyor || d.devirGunu === ""} onClick={d.onizle}>Önizle</button>
        </div>
        <p className="small muted">Bu günden önceki duruşma, görev ve süreler geçmiş sayılır; bu günden sonrakiler iş olarak kalır.</p>
        {onizleme && sayilar ? <p role="status" className="small">Önizleme hazır: {sayilar.toplam} kayıt, {Object.keys(sayilar.koleksiyonlar).length} tür.</p> : null}
        <Sekmeler etiket="Aktarım raporu" secili={secili} onSec={d.setSekme} sekmeler={onizleme ? sekmeler : sekmeler.filter((s) => s.id === "veritabani")} />
        {onizleme && sayilar && secili === "ozet" ? <OzetSekmesi sonuc={onizleme} sayilar={sayilar} /> : null}
        {onizleme && secili === "duzeltme" ? <DuzeltmelerSekmesi sonuc={onizleme} /> : null}
        {onizleme && secili === "karar" ? <KararSekmesi sonuc={onizleme} /> : null}
        {onizleme && secili === "cift" ? <CiftSekmesi sonuc={onizleme} /> : null}
        {onizleme && secili === "denetim" ? <DenetimSekmesi sonuc={onizleme} onEslesmemis={() => d.setSekme("eslesmemis")} /> : null}
        {onizleme && secili === "eslesmemis" ? <EslesmemisSekmesi sonuc={onizleme} /> : null}
        {onizleme && secili === "eslesme" ? <EslesmeSekmesi sonuc={onizleme} /> : null}
        {onizleme && secili === "kisa" ? <KisaListelerSekmesi sonuc={onizleme} /> : null}
        {onizleme && secili === "diger" ? <DigerSekmesi sonuc={onizleme} /> : null}
        {secili === "veritabani" ? <VeritabaniSekmesi d={d} /> : null}
      </div>
    </Pencere>
  );
}
