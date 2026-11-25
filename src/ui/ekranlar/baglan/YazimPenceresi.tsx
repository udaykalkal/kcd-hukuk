import { useRef, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { YAZIM_TURLERI, YAZIM_TUR_ADI, yazimAlanAdi, yazimOturumu, yazimTaramasi, type Duzeltme, type TaramaSonucu, type YazimTuru } from "../../../servis/yazim";
import { yazimKos, type YazimKosuSonucu } from "../../../servis/yazimKos";
import { Pencere, SayfaliListe, Sekmeler, useKalici } from "../../ds";
import { useOturum } from "../../kancalar";
import { KararGruplari, type KararSatiri } from "./KararGruplari";

const anahtar = (d: Duzeltme): string => `${d.tur}|${d.kayitNo}|${d.alan}`;
const bekle = (ms: number): Promise<void> => new Promise((coz) => setTimeout(coz, ms));

/** The kind of a question from its words: what comes before the first colon, semicolon or bracket. */
const soruTuru = (soru: string): string => (soru.split(/[:;("]/)[0] ?? soru).trim().replace(/\.$/, "") || soru;

/**
 * The state of the writing check: the last list (kept while the page is open), the ticks, the last result, and the run
 * that is going on. The card holds it, so closing and opening the window shows the same list with nothing run again.
 */
export function useYazim() {
  const o = useOturum();
  const [tarama, setTarama] = useKalici<TaramaSonucu | null>("yazim.tarama", null);
  const [tur, setTur] = useKalici<YazimTuru | "hepsi">("yazim.tur", "hepsi");
  const [secilen, setSecilen] = useKalici<ReadonlySet<string>>("yazim.secilen", () => new Set());
  const [sonuc, setSonuc] = useKalici<YazimKosuSonucu | null>("yazim.sonuc", null);
  const [sekme, setSekme] = useKalici<string>("yazim.sekme", "duzeltme");
  const [kosuyor, setKosuyor] = useState(false);
  const [ilerleme, setIlerleme] = useState<[number, number]>([0, 0]);
  const durdurIstendi = useRef(false);

  function tara(): void {
    setTarama(yazimTaramasi(o.magaza));
    setSecilen(new Set());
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

  function tumunuSec(liste: readonly Duzeltme[], hepsiSecili: boolean): void {
    setSecilen((s) => {
      const y = new Set(s);
      for (const d of liste) {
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
    } finally {
      setKosuyor(false);
    }
  }

  return { tarama, tur, setTur, secilen, sonuc, sekme, setSekme, kosuyor, ilerleme, durdurIstendi, tara, degistir, tumunuSec, uygula, yazabilir: o.profil !== null };
}

export type YazimDurumu = ReturnType<typeof useYazim>;

/** "Yazımı denetle": the window of the writing check, with the corrections and the questions in a tab each. */
export function YazimPenceresi({ d, onKapat }: { d: YazimDurumu; onKapat: () => void }) {
  const { tarama, tur, secilen, sonuc, sekme, kosuyor, ilerleme, yazabilir } = d;
  const gorunen = (tarama?.duzeltmeler ?? []).filter((x) => tur === "hepsi" || x.tur === tur);
  const secilenSayi = (tarama?.duzeltmeler ?? []).filter((x) => secilen.has(anahtar(x))).length;
  const sorular: KararSatiri[] = (tarama?.sorular ?? []).map((q) => {
    const adlar = q.adlar ?? [];
    return { tur: soruTuru(q.soru), deger: q.deger, metin: `${q.kayitNo} · ${yazimAlanAdi(q.alan)}: ${q.deger} — ${q.soru}${adlar.length > 1 ? ` Önerilen ayrı adlar: ${adlar.join(" · ")}` : ""}` };
  });

  return (
    <Pencere baslik="Yazımı denetle" boyut="genis" onKapat={onKapat}>
      <div className="ayar-pencere">
        <p className="small muted">Adlar, mahkemeler, esas numaraları ve metinler tek biçimde yazılır. Önce liste çıkarılır; yalnız işaretlediğiniz düzeltmeler yazılır. Her düzeltme “Geri al” ile geri alınabilir.</p>
        <div className="btn-row">
          <button type="button" className="btn primary" disabled={kosuyor} onClick={d.tara}>Yazımı denetle</button>
        </div>
        {tarama ? (
          <>
            <p role="status" className="small">
              {tarama.duzeltmeler.length === 0 && tarama.sorular.length === 0
                ? "Düzeltilecek bir şey yok."
                : `${tarama.duzeltmeler.length} düzeltme önerildi · ${tarama.sorular.length} soru`}
            </p>
            <Sekmeler etiket="Yazım denetimi" secili={sekme} onSec={d.setSekme} sekmeler={[{ id: "duzeltme", ad: "Düzeltmeler", sayi: tarama.duzeltmeler.length }, { id: "karar", ad: "Karar bekleyenler", sayi: tarama.sorular.length }]} />
            {sekme === "duzeltme" ? (
              <div role="tabpanel" aria-label="Düzeltmeler" className="ayar-sekme-g">
                <ul className="set-list ayar-sayilar" aria-label="Türe göre düzeltme sayısı">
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
                    <select id="yd-tur-suz" className="select" value={tur} onChange={(e) => d.setTur(e.target.value as YazimTuru | "hepsi")}>
                      <option value="hepsi">Hepsi ({tarama.duzeltmeler.length})</option>
                      {YAZIM_TURLERI.filter((t) => tarama.turSayisi[t] > 0).map((t) => <option key={t} value={t}>{YAZIM_TUR_ADI[t]} ({tarama.turSayisi[t]})</option>)}
                    </select>
                    <SayfaliListe
                      key={tur}
                      etiket="Düzeltmeler"
                      ogeler={gorunen}
                      metin={(x) => `${x.kayitNo} ${yazimAlanAdi(x.alan)} ${x.eski} ${x.yeni}`}
                      satirlar={(sayfa, suzulen) => {
                        const hepsiSecili = suzulen.length > 0 && suzulen.every((x) => secilen.has(anahtar(x)));
                        return (
                          <>
                            <label className="small"><input type="checkbox" checked={hepsiSecili} disabled={kosuyor || !yazabilir} onChange={() => d.tumunuSec(suzulen, hepsiSecili)} /> Tümünü seç ({suzulen.length})</label>
                            <ul className="set-list" aria-label="Önerilen düzeltmeler">
                              {sayfa.map((x) => (
                                <li key={anahtar(x)} className="set-row">
                                  <label className="small">
                                    <input type="checkbox" checked={secilen.has(anahtar(x))} disabled={kosuyor || !yazabilir} onChange={() => d.degistir(x)} aria-label={`${x.kayitNo} ${yazimAlanAdi(x.alan)}`} />{" "}
                                    <strong>{x.kayitNo}</strong> · {yazimAlanAdi(x.alan)}: <span className="muted">{x.eski}</span> → <span>{x.yeni}</span>
                                  </label>
                                </li>
                              ))}
                            </ul>
                          </>
                        );
                      }}
                    />
                    {yazabilir ? (
                      <div className="btn-row">
                        <button type="button" className="btn primary" disabled={kosuyor || secilenSayi === 0} onClick={() => void d.uygula()}>Seçilenleri düzelt ({secilenSayi})</button>
                        {kosuyor ? <button type="button" className="btn" onClick={() => { d.durdurIstendi.current = true; }}>Durdur</button> : null}
                      </div>
                    ) : (
                      <p className="small muted">Düzeltmeleri yazmak için önce kimin çalıştığını seçin.</p>
                    )}
                  </>
                ) : null}
                {kosuyor ? <p role="status" className="small">{ilerleme[0]} / {ilerleme[1]}</p> : null}
                {sonuc ? <Sonuc s={sonuc} /> : null}
              </div>
            ) : (
              <div role="tabpanel" aria-label="Karar bekleyenler" className="ayar-sekme-g">
                <p className="small muted">Kurallar bunlara karar veremedi; hiçbiri değiştirilmez. Kayıt sayfasından elle düzeltin.</p>
                <KararGruplari etiket="Karar bekleyenler" sorular={sorular} />
              </div>
            )}
          </>
        ) : null}
      </div>
    </Pencere>
  );
}

function Sonuc({ s }: { s: YazimKosuSonucu }) {
  return (
    <div role="status" className="small">
      <p>
        {s.yazilan} düzeltme yazıldı{s.atlanan ? ` · ${s.atlanan} zaten düzgündü` : ""}{s.hatalar.length ? ` · ${s.hatalar.length} kayıt yazılamadı` : ""}
        {s.durduruldu ? " · durduruldu" : ""}
      </p>
      {s.beklemede ? <p>İstek sınırı nedeniyle bir yazım bekleme listesinde; Ayarlar › Veri bölümünden izleyebilirsiniz. Düzeltme burada durdu.</p> : null}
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
