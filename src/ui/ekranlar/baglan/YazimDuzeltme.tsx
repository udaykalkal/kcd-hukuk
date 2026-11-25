import { useRef, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { YAZIM_TURLERI, YAZIM_TUR_ADI, yazimAlanAdi, yazimOturumu, yazimTaramasi, type Duzeltme, type TaramaSonucu, type YazimTuru } from "../../../servis/yazim";
import { yazimKos, type YazimKosuSonucu } from "../../../servis/yazimKos";
import { useOturum } from "../../kancalar";

const SAYFA = 50;
const anahtar = (d: Duzeltme): string => `${d.tur}|${d.kayitNo}|${d.alan}`;
const bekle = (ms: number): Promise<void> => new Promise((coz) => setTimeout(coz, ms));

/**
 * Yazım düzeltme (docs/VERITABANI.md §8.2b): the writing rules run over the tables on demand, the proposed corrections are
 * listed old → new with a tick each, and the ticked ones are written one record at a time. Nothing runs by itself.
 */
export function YazimDuzeltmePaneli() {
  const o = useOturum();
  const [tarama, setTarama] = useState<TaramaSonucu | null>(null);
  const [tur, setTur] = useState<YazimTuru | "hepsi">("hepsi");
  const [sayfa, setSayfa] = useState(0);
  const [secilen, setSecilen] = useState<ReadonlySet<string>>(new Set());
  const [kosuyor, setKosuyor] = useState(false);
  const [ilerleme, setIlerleme] = useState<[number, number]>([0, 0]);
  const [sonuc, setSonuc] = useState<YazimKosuSonucu | null>(null);
  const durdurIstendi = useRef(false);
  if (!o.magaza) return null;
  const yazabilir = o.profil !== null;

  const gorunen = (tarama?.duzeltmeler ?? []).filter((d) => tur === "hepsi" || d.tur === tur);
  const sayfaSayisi = Math.max(1, Math.ceil(gorunen.length / SAYFA));
  const sayfaSatirlari = gorunen.slice(sayfa * SAYFA, (sayfa + 1) * SAYFA);
  const hepsiSecili = gorunen.length > 0 && gorunen.every((d) => secilen.has(anahtar(d)));
  const secilenSayi = (tarama?.duzeltmeler ?? []).filter((d) => secilen.has(anahtar(d))).length;

  function tara(): void {
    setTarama(yazimTaramasi(o.magaza));
    setSecilen(new Set());
    setSayfa(0);
    setSonuc(null);
  }

  function degistir(d: Duzeltme): void {
    const k = anahtar(d);
    setSecilen((s) => {
      const y = new Set(s);
      if (y.has(k)) y.delete(k);
      else y.add(k);
      return y;
    });
  }

  function tumunuSec(): void {
    setSecilen((s) => {
      const y = new Set(s);
      for (const d of gorunen) {
        if (hepsiSecili) y.delete(anahtar(d));
        else y.add(anahtar(d));
      }
      return y;
    });
  }

  async function uygula(): Promise<void> {
    if (!tarama || kosuyor) return;
    const liste = tarama.duzeltmeler.filter((d) => secilen.has(anahtar(d)));
    if (liste.length === 0) return;
    durdurIstendi.current = false;
    setKosuyor(true);
    setSonuc(null);
    try {
      const s = await yazimKos({ oturum: yazimOturumu(o.islem), secilen: liste, durdur: () => durdurIstendi.current, ilerleme: (a, b) => setIlerleme([a, b]), bekle });
      setSonuc(s);
      // the list is made again from the store as it is now
      setTarama(yazimTaramasi(o.islem.al().magaza));
      setSecilen(new Set());
      setSayfa(0);
    } finally {
      setKosuyor(false);
    }
  }

  return (
    <section className="card" aria-label="Yazım düzeltme">
      <div className="card-h"><h2 className="card-t">Yazım düzeltme</h2></div>
      <div className="card-b">
        <p className="small muted">Adlar, mahkemeler, esas numaraları ve metinler tek biçimde yazılır. Önce liste çıkarılır; yalnız işaretlediğiniz düzeltmeler yazılır. Her düzeltme “Geri al” ile geri alınabilir.</p>
        <button type="button" className="btn" disabled={kosuyor} onClick={tara}>Yazımı denetle</button>
        {tarama ? (
          <>
            <p role="status" className="small">
              {tarama.duzeltmeler.length === 0 && tarama.sorular.length === 0
                ? "Düzeltilecek bir şey yok."
                : `${tarama.duzeltmeler.length} düzeltme önerildi · ${tarama.sorular.length} soru`}
            </p>
            <ul className="set-list" aria-label="Türe göre düzeltme sayısı">
              {YAZIM_TURLERI.map((t) => (
                <li key={t} className="set-row">
                  <span className="set-n">{YAZIM_TUR_ADI[t]}</span>
                  <span className="set-status">{tarama.turSayisi[t]} düzeltme · {tarama.satirSayisi[t]} kayıt</span>
                </li>
              ))}
            </ul>
            {tarama.duzeltmeler.length > 0 ? (
              <>
                <label className="small" htmlFor="yd-tur-suz">Tür</label>
                <select id="yd-tur-suz" className="select" value={tur} onChange={(e) => { setTur(e.target.value as YazimTuru | "hepsi"); setSayfa(0); }}>
                  <option value="hepsi">Hepsi ({tarama.duzeltmeler.length})</option>
                  {YAZIM_TURLERI.filter((t) => tarama.turSayisi[t] > 0).map((t) => <option key={t} value={t}>{YAZIM_TUR_ADI[t]} ({tarama.turSayisi[t]})</option>)}
                </select>
                <label className="small"><input type="checkbox" checked={hepsiSecili} disabled={kosuyor || !yazabilir} onChange={tumunuSec} /> Tümünü seç ({gorunen.length})</label>
                <ul className="set-list" aria-label="Önerilen düzeltmeler">
                  {sayfaSatirlari.map((d) => (
                    <li key={anahtar(d)} className="set-row">
                      <label className="small">
                        <input type="checkbox" checked={secilen.has(anahtar(d))} disabled={kosuyor || !yazabilir} onChange={() => degistir(d)} aria-label={`${d.kayitNo} ${yazimAlanAdi(d.alan)}`} />{" "}
                        <strong>{d.kayitNo}</strong> · {yazimAlanAdi(d.alan)}: <span className="muted">{d.eski}</span> → <span>{d.yeni}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                <div className="btn-row">
                  <button type="button" className="btn ghost sm" disabled={sayfa === 0} onClick={() => setSayfa(sayfa - 1)}>Önceki</button>
                  <span className="small">Sayfa {sayfa + 1} / {sayfaSayisi}</span>
                  <button type="button" className="btn ghost sm" disabled={sayfa + 1 >= sayfaSayisi} onClick={() => setSayfa(sayfa + 1)}>Sonraki</button>
                </div>
                {yazabilir ? (
                  <div className="btn-row">
                    <button type="button" className="btn primary" disabled={kosuyor || secilenSayi === 0} onClick={() => void uygula()}>Seçilenleri düzelt ({secilenSayi})</button>
                    {kosuyor ? <button type="button" className="btn" onClick={() => { durdurIstendi.current = true; }}>Durdur</button> : null}
                  </div>
                ) : (
                  <p className="small muted">Düzeltmeleri yazmak için önce kimin çalıştığını seçin.</p>
                )}
              </>
            ) : null}
            {kosuyor ? <p role="status" className="small">{ilerleme[0]} / {ilerleme[1]}</p> : null}
            {sonuc ? <Sonuc s={sonuc} /> : null}
            {tarama.sorular.length > 0 ? (
              <>
                <h3 className="card-t">Karar bekleyenler ({tarama.sorular.length})</h3>
                <p className="small muted">Kurallar bunlara karar veremedi; hiçbiri değiştirilmez. Kayıt sayfasından elle düzeltin.</p>
                <ul className="set-list" aria-label="Karar bekleyenler">
                  {tarama.sorular.map((q) => {
                    const adlar = q.adlar ?? [];
                    return (
                      <li key={`${q.tur}|${q.kayitNo}|${q.alan}`} className="set-row">
                        <span className="small">
                          <strong>{q.kayitNo}</strong> · {yazimAlanAdi(q.alan)}: {q.deger}
                          <br />
                          <span className="yazim-soru">{q.soru}</span>
                          {adlar.length > 1 ? <><br /><span className="muted">Önerilen ayrı adlar: {adlar.join(" · ")}</span></> : null}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}

function Sonuc({ s }: { s: YazimKosuSonucu }) {
  return (
    <div role="status" className="small">
      <p>
        {s.yazilan} düzeltme yazıldı{s.atlanan ? ` · ${s.atlanan} zaten düzgündü` : ""}{s.hatalar.length ? ` · ${s.hatalar.length} kayıt yazılamadı` : ""}
        {s.durduruldu ? " · durduruldu" : ""}
      </p>
      {s.beklemede ? <p>İstek sınırı nedeniyle bir yazım bekleme listesinde; Bağlantı bölümünden izleyebilirsiniz. Düzeltme burada durdu.</p> : null}
      {s.hatalar.length > 0 ? (
        <ul className="set-list" aria-label="Yazılamayan kayıtlar">
          {s.hatalar.map((h) => (
            <li key={`${h.tur}|${h.kayitNo}`} className="set-row">
              <span className="small bad">{h.kayitNo}: {h.kod === "cakisma" ? "Başka biri aynı hücreyi değiştirmiş." : h.kod === "bekliyor" ? "Bekleme listesinde." : hataMetni(h.kod)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
