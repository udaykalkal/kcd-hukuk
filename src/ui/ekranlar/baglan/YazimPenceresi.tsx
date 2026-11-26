import { useEffect, useRef, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { BIRAKILDI_ADI, YAZIM_TURLERI, YAZIM_TUR_ADI, yazimAlanAdi, yazimOturumu, yazimTaramasi, type Duzeltme, type TaramaSonucu, type YazimTuru } from "../../../servis/yazim";
import { yazimKos, type YazimKosuSonucu } from "../../../servis/yazimKos";
import { Pencere, RakamKarti, RakamKutusu, SayfaliListe, Sekmeler, Tablo, useKalici, type TabloSutun } from "../../ds";
import { useOturum } from "../../kancalar";
import { KararGruplari, type KararSatiri } from "./KararGruplari";

const anahtar = (d: Duzeltme): string => `${d.tur}|${d.kayitNo}|${d.alan}`;
const bekle = (ms: number): Promise<void> => new Promise((coz) => setTimeout(coz, ms));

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
  const [yonetici, setYonetici] = useState(false);
  const durdurIstendi = useRef(false);

  useEffect(() => {
    let canli = true;
    void o.islem.anahtarDurumu().then((x) => {
      if (canli) setYonetici(x.ok && x.deger.yonetici);
    });
    return () => {
      canli = false;
    };
    // read once when the window opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  async function uygula(hepsi = false): Promise<void> {
    if (!tarama || kosuyor) return;
    const liste = tarama.duzeltmeler.filter((d) => hepsi || secilen.has(anahtar(d)));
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

  return { tarama, tur, setTur, secilen, sonuc, sekme, setSekme, kosuyor, ilerleme, durdurIstendi, tara, degistir, tumunuSec, uygula, yazabilir: o.profil !== null, yonetici };
}

export type YazimDurumu = ReturnType<typeof useYazim>;

/** "Yazımı denetle": the window of the writing check, with the corrections and the questions in a tab each. */
export function YazimPenceresi({ d, onKapat }: { d: YazimDurumu; onKapat: () => void }) {
  const { tarama, tur, secilen, sonuc, sekme, kosuyor, ilerleme, yazabilir } = d;
  const gorunen = (tarama?.duzeltmeler ?? []).filter((x) => tur === "hepsi" || x.tur === tur);
  const secilenSayi = (tarama?.duzeltmeler ?? []).filter((x) => secilen.has(anahtar(x))).length;
  const sorular: KararSatiri[] = (tarama?.birakilanlar ?? []).map((q) => ({ tur: BIRAKILDI_ADI[q.birakildi] ?? q.birakildi, deger: q.deger, metin: `${q.kayitNo} · ${yazimAlanAdi(q.alan)}: ${q.deger}` }));
  const [onay, setOnay] = useState(false);
  const sutunlar: TabloSutun<Duzeltme>[] = [
    { id: "sec", baslik: "Seç", hucre: (x) => <input type="checkbox" checked={secilen.has(anahtar(x))} disabled={kosuyor || !yazabilir} onChange={() => d.degistir(x)} aria-label={`${x.kayitNo} ${yazimAlanAdi(x.alan)}`} /> },
    { id: "kayit", baslik: "Kayıt", hucre: (x) => <strong>{x.kayitNo}</strong>, satirBasi: true },
    { id: "alan", baslik: "Alan", hucre: (x) => yazimAlanAdi(x.alan) },
    { id: "eski", baslik: "Şimdi", hucre: (x) => <span className="muted">{x.eski}</span> },
    { id: "yeni", baslik: "Düzeltilmiş", hucre: (x) => x.yeni },
  ];
  const tumDuzeltme = tarama?.duzeltmeler.length ?? 0;
  const tumKayit = new Set((tarama?.duzeltmeler ?? []).map((x) => `${x.tur}|${x.kayitNo}`)).size;

  return (
    <Pencere baslik="Yazımı denetle" boyut="L" onKapat={onKapat}>
      <div className="ayar-pencere">
        <p className="small muted">Adlar, mahkemeler, esas numaraları ve metinler tek biçimde yazılır. Önce liste çıkarılır; yalnız işaretlediğiniz düzeltmeler yazılır. Her düzeltme “Geri al” ile geri alınabilir.</p>
        <div className="btn-row">
          <button type="button" className={tarama ? "btn" : "btn primary"} disabled={kosuyor} onClick={d.tara}>Yazımı denetle</button>
        </div>
        {tarama ? (
          <>
            {tarama.duzeltmeler.length === 0 && tarama.birakilanlar.length === 0 ? <p role="status" className="small">Düzeltilecek bir şey yok.</p> : null}
            <Sekmeler etiket="Yazım denetimi" secili={sekme} onSec={d.setSekme} sekmeler={[{ id: "duzeltme", ad: "Düzeltmeler", sayi: tarama.duzeltmeler.length }, { id: "karar", ad: "Olduğu gibi bırakılanlar", sayi: tarama.birakilanlar.length }]} />
            {sekme === "duzeltme" ? (
              <div role="tabpanel" aria-label="Düzeltmeler" className="ayar-sekme-g">
                <RakamKarti etiket="Türe göre düzeltme sayısı">
                  {YAZIM_TURLERI.filter((t) => tarama.turSayisi[t] > 0).map((t) => <RakamKutusu key={t} ad={`${YAZIM_TUR_ADI[t]} düzeltmesi`} deger={tarama.turSayisi[t]} alt={`${tarama.satirSayisi[t]} kayıtta`} />)}
                </RakamKarti>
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
                            <Tablo ad="yazim-duzeltme" etiket="Önerilen düzeltmeler" sutunlar={sutunlar} satirlar={sayfa} anahtar={anahtar} />
                          </>
                        );
                      }}
                    />
                    {yazabilir ? (
                      <div className="btn-row">
                        <button type="button" className="btn primary" disabled={kosuyor || secilenSayi === 0} onClick={() => void d.uygula()}>Seçilenleri düzelt ({secilenSayi})</button>
                        {d.yonetici ? <button type="button" className="btn ghost" disabled={kosuyor || tumDuzeltme === 0} onClick={() => setOnay(true)}>Tümünü uygula</button> : null}
                        {kosuyor ? <button type="button" className="btn" onClick={() => { d.durdurIstendi.current = true; }}>Durdur</button> : null}
                      </div>
                    ) : (
                      <p className="small muted">Düzeltmeleri yazmak için önce kimin çalıştığını seçin.</p>
                    )}
                  </>
                ) : null}
                {onay ? (
                  <div role="group" aria-label="Tümünü uygulamayı onayla">
                    <p className="small">{tumKayit} kayıtta {tumDuzeltme} alan değişecek. Her değişiklik geçmişte yazılır ve “Geri al” ile geri alınabilir.</p>
                    <div className="btn-row">
                      <button type="button" className="btn primary" onClick={() => { setOnay(false); void d.uygula(true); }}>Evet, hepsini uygula</button>
                      <button type="button" className="btn ghost" onClick={() => setOnay(false)}>Vazgeç</button>
                    </div>
                  </div>
                ) : null}
                {kosuyor ? <p role="status" className="small">{ilerleme[0]} / {ilerleme[1]}</p> : null}
                {sonuc ? <Sonuc s={sonuc} /> : null}
              </div>
            ) : (
              <div role="tabpanel" aria-label="Olduğu gibi bırakılanlar" className="ayar-sekme-g">
                <p className="small muted">Kurallar bunları kesin bilemedi; yazıldığı gibi bırakıldı, hiçbir şey tahmin edilmedi. Önce tür, sonra değer, sonra kayıtlar.</p>
                <KararGruplari etiket="Olduğu gibi bırakılanlar" sorular={sorular} />
              </div>
            )}
          </>
        ) : null}
      </div>
    </Pencere>
  );
}

function Sonuc({ s }: { s: YazimKosuSonucu }) {
  const sutunlar: TabloSutun<YazimKosuSonucu["hatalar"][number]>[] = [
    { id: "kayit", baslik: "Kayıt", hucre: (h) => <strong>{h.kayitNo}</strong>, satirBasi: true },
    { id: "neden", baslik: "Neden", hucre: (h) => (h.kod === "cakisma" ? "Başka biri aynı alanı değiştirmiş." : h.kod === "bekliyor" ? "Bekleme listesinde." : hataMetni(h.kod)) },
  ];
  return (
    <section className="card" aria-label="Düzeltme sonucu">
      <div className="card-h"><h3 className="card-t">Sonuç{s.durduruldu ? " · durduruldu" : ""}</h3></div>
      <div className="card-b" role="status">
        <RakamKarti>
          <RakamKutusu ad="düzeltme yazıldı" deger={s.yazilan} ton="good" />
          {s.atlanan ? <RakamKutusu ad="zaten düzgündü" deger={s.atlanan} /> : null}
          {s.hatalar.length ? <RakamKutusu ad="kayıt yazılamadı" deger={s.hatalar.length} ton="bad" /> : null}
        </RakamKarti>
        {s.beklemede ? <p className="small">İstek sınırı nedeniyle bir yazım bekleme listesinde; Ayarlar › Veri ve bakım bölümünden izleyebilirsiniz. Düzeltme burada durdu.</p> : null}
        {s.hatalar.length > 0 ? <Tablo ad="yazim-hatalar" etiket="Yazılamayan kayıtlar" sutunlar={sutunlar} satirlar={s.hatalar} anahtar={(h) => `${h.tur}|${h.kayitNo}`} /> : null}
      </div>
    </section>
  );
}
