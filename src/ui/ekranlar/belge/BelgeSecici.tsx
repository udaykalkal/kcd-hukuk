import { gizliSablonlar, sablonKoku } from "./ofisSablonlari";
import { sablonTuru } from "../../../alan/belge/sorgular";
import { useEffect, useRef, useState } from "react";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import type { BelgeKlasoru, BelgeKoku, BelgeOgesi } from "../../../oturum/oturum";
import { BELGE_AZAMI } from "../../../servis/asistanIste";
import { Ikon } from "../../app/Ikon";
import { Pencere } from "../../ds";
import { useOturum } from "../../kancalar";

export interface SeciliBelge {
  id: string;
  ad: string;
  mime?: string;
}

interface Hata {
  kod: HataKodu;
  p?: Record<string, string>;
}

/** A folder cell may hold a Drive link or a bare id: either way the id. */
export function klasorKimligi(deger: string): string {
  const t = deger.trim();
  return /\/folders\/([A-Za-z0-9_-]{10,})/.exec(t)?.[1] ?? t;
}

export function tarihMetni(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : "";
}

export function boyutMetni(b: number): string {
  if (b <= 0) return "";
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
  return `${(b / (1024 * 1024)).toLocaleString("tr", { maximumFractionDigits: 1 })} MB`;
}

export function BelgeSecici({
  baslik,
  secili,
  onDegis,
  onKapat,
  baslangic,
  tekli,
  kokRolu,
  muvekkiller,
  azami = BELGE_AZAMI,
}: {
  baslik: string;
  secili: readonly SeciliBelge[];
  onDegis: (yeni: SeciliBelge[]) => void;
  onKapat: () => void;
  baslangic?: string;
  tekli?: boolean;
  kokRolu?: string;
  muvekkiller?: readonly { ad: string; klasor: string }[];
  azami?: number;
}) {
  const { islem,magaza } = useOturum();
  const ofisSecimi=tekli && kokRolu==="uygulama şablonları";
  const gizli=gizliSablonlar(magaza);
  function kullanilabilir(o:BelgeOgesi){return o.tur==="dosya" && (!ofisSecimi || (!!sablonTuru(o.ad,o.mime) && !gizli.includes(o.id)));}
  const [klasorId, setKlasorId] = useState<string | null>(baslangic ? klasorKimligi(baslangic) : null);
  const [kokler, setKokler] = useState<BelgeKoku[] | null>(null);
  const [veri, setVeri] = useState<{ klasor: BelgeKlasoru; ogeler: BelgeOgesi[] } | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState<Hata | null>(null);
  const aramaSirasi = useRef(0);
  const [araniyor, setAraniyor] = useState(false);
  const [sorgu, setSorgu] = useState("");
  const [sonuclar, setSonuclar] = useState<BelgeOgesi[] | null>(null);

  // The roots: shown as the start list, or used to find the root a role names.
  useEffect(() => {
    if (klasorId !== null) return;
    let iptal = false;
    setYukleniyor(true);
    void islem.belgeKokleri().then((s) => {
      if (iptal) return;
      if (!s.ok) {
        setHata({ kod: s.kod, ...(s.p ? { p: s.p } : {}) });
        setYukleniyor(false);
        return;
      }
      const eslesen=kokRolu?s.deger.filter(k=>k.rol===kokRolu):s.deger;
      setKokler(eslesen);
      const kok=kokRolu ? eslesen.find(k=>k.id===sablonKoku(magaza)?.id) ?? eslesen[0] : undefined;
      if (kok) setKlasorId(kok.id);
      else setYukleniyor(false);
    });
    return () => {
      iptal = true;
    };
    // The roots are read once, at the start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (klasorId === null) return;
    let iptal = false;
    setYukleniyor(true);
    setHata(null);
    void islem.belgeListesi(klasorId).then((s) => {
      if (iptal) return;
      if (s.ok) setVeri(s.deger);
      else setHata({ kod: s.kod, ...(s.p ? { p: s.p } : {}) });
      setYukleniyor(false);
    });
    return () => {
      iptal = true;
    };
  }, [klasorId, islem]);

  function kokler_() {
    aramaSirasi.current++;
    setAraniyor(false);
    setVeri(null);
    setHata(null);
    setSonuclar(null);
    setSorgu("");
    if (kokler) {
      setKlasorId(null);
      setYukleniyor(false);
      return;
    }
    setYukleniyor(true);
    void islem.belgeKokleri().then((s) => {
      if (s.ok) setKokler(kokRolu ? s.deger.filter(k => k.rol === kokRolu) : s.deger);
      else setHata({ kod: s.kod, ...(s.p ? { p: s.p } : {}) });
      setKlasorId(null);
      setYukleniyor(false);
    });
  }

  function gir(id: string) {
    aramaSirasi.current++;
    setAraniyor(false);
    setSonuclar(null);
    setSorgu("");
    setKlasorId(id);
  }

  function ust() {
    if (veri?.klasor.ust && !(ofisSecimi && kokler?.some(k => k.id === klasorId))) gir(veri.klasor.ust);
    else kokler_();
  }

  async function ara() {
    const sira = ++aramaSirasi.current;
    const q = sorgu.trim();
    if (q.length < 2) {
      setAraniyor(false);
      setSonuclar(null);
      return;
    }
    setAraniyor(true);
    setHata(null);
    if(ofisSecimi){
      setSonuclar((veri?.ogeler??[]).filter(o=>kullanilabilir(o) && o.ad.toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr"))));
      setAraniyor(false);
      return;
    }
    const s = await islem.belgeAra(q);
    if (sira !== aramaSirasi.current) return;
    if (s.ok) setSonuclar(s.deger.filter((o) => o.tur === "dosya"));
    else setHata({ kod: s.kod, ...(s.p ? { p: s.p } : {}) });
    setAraniyor(false);
  }

  function sorguDegisti(v: string) {
    if (sorgu !== v) {
      aramaSirasi.current++;
      setAraniyor(false);
      setSonuclar(null);
    }
    setSorgu(v);

  }

  const doldu = !tekli && secili.length >= azami;
  const secildi = (id: string) => secili.some((s) => s.id === id);

  function isaretle(o: BelgeOgesi, acik: boolean) {
    if (tekli) {
      onDegis([{ id: o.id, ad: o.ad, ...(!/\.[\w]+$/.test(o.ad) && o.mime ? {mime:o.mime} : {}) }]);
      onKapat();
      return;
    }
    if (!acik) onDegis(secili.filter((s) => s.id !== o.id));
    else if (!secildi(o.id) && secili.length < azami) onDegis([...secili, { id: o.id, ad: o.ad }]);
  }

  function hepsiniSec() {
    const yeni = [...secili];
    for (const o of veri?.ogeler ?? []) {
      if (o.tur !== "dosya" || yeni.some((s) => s.id === o.id) || yeni.length >= azami) continue;
      yeni.push({ id: o.id, ad: o.ad });
    }
    onDegis(yeni);
  }

  function dosyaSatiri(o: BelgeOgesi, klasorAdi: boolean) {
    const isaretli = secildi(o.id);
    const kapali = !isaretli && doldu;
    if (ofisSecimi) {

      return <li key={o.id} className="bs-satir"><button type="button" className="btn bs-sablon-sec" aria-label={o.ad} aria-pressed={isaretli} onClick={()=>isaretle(o,true)}><span>{o.ad}</span><span>{isaretli?"Seçili":"Seç"}</span></button></li>;
    }
    return (
      <li key={o.id} className="bs-satir">
        <label className="bs-dosya">
          <input type="checkbox" aria-label={o.ad} checked={isaretli} disabled={kapali} onChange={(e) => isaretle(o, e.target.checked)} />
          <span className="bs-ad">{o.ad}</span>
          <span className="bs-not">
            {klasorAdi && o.klasorAd ? <span>{o.klasorAd}</span> : null}
            {tarihMetni(o.degisti) ? <span>{tarihMetni(o.degisti)}</span> : null}
            {boyutMetni(o.boyut) ? <span>{boyutMetni(o.boyut)}</span> : null}
          </span>
        </label>
      </li>
    );
  }

  const klasorlerOge = (veri?.ogeler ?? []).filter((o) => o.tur === "klasor");
  const dosyalarOge = (veri?.ogeler ?? []).filter(kullanilabilir);
  const klasordeyiz = klasorId !== null && veri !== null;

  return (
    <Pencere baslik={baslik} onKapat={onKapat} boyut="L">
      <div className="bs-govde">
        <div className="bs-araclar">
          <form
            className="bs-ara"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              void ara();
            }}
          >
            <input type="search" className="input" aria-label={tekli?"Şablon ara":"Belge ara"} placeholder={tekli?"Bu klasörde şablon ara":"Bütün klasörlerde dosya adı ara"} value={sorgu} onChange={(e) => sorguDegisti(e.target.value)} />
            <button type="submit" className="btn sm"><Ikon ad="search" sm />Ara</button>
          </form>
          {!ofisSecimi && muvekkiller && muvekkiller.length > 0 ? (
            <select
              className="select bs-mv"
              aria-label="Müvekkil klasörü"
              value=""
              onChange={(e) => {
                if (e.target.value) gir(klasorKimligi(e.target.value));
              }}
            >
              <option value="">Müvekkil klasörüne git</option>
              {muvekkiller.map((m, i) => (
                <option key={`${m.klasor}-${i}`} value={m.klasor}>{m.ad}</option>
              ))}
            </select>
          ) : null}
        </div>

        <div className="bs-liste">
          {hata ? <p role="alert" className="bs-hata">{hataMetni(hata.kod, hata.p)}</p> : null}
          {yukleniyor || araniyor ? <p role="status" className="bs-bos">Okunuyor…</p> : null}
          {!yukleniyor && !araniyor && sonuclar ? (
            sonuclar.length === 0 ? (
              <p className="bs-bos">Bu aramada dosya yok.</p>
            ) : (
              <ul className="bs-ogeler">{sonuclar.map((o) => dosyaSatiri(o, true))}</ul>
            )
          ) : null}
          {!yukleniyor && !araniyor && !sonuclar && klasorId === null && !hata ? (
            kokler && kokler.length > 0 ? (
              <ul className="bs-ogeler">
                {kokler.map((k) => (
                  <li key={k.id} className="bs-satir">
                    <button type="button" className="bs-klasor" onClick={() => gir(k.id)}>
                      <Ikon ad="folder" sm />
                      <span className="bs-ad">{k.ad}</span>
                      {k.buro ? <span className="bs-rozet">{k.buro}</span> : null}
                      {!k.yazma ? <span className="bs-not">salt okunur</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="bs-bos">{ofisSecimi?"Ayarlar → Ofis bölümünde şablon klasörünü bağlayın.":"Bağlı klasör yok."}</p>
            )
          ) : null}
          {!yukleniyor && !araniyor && !sonuclar && klasordeyiz && veri ? (
            <>
              <div className="bs-yol">
                <button type="button" className="btn sm" onClick={ust}><Ikon ad="chevL" sm />Üst klasör</button>
                <b className="bs-ad">{veri.klasor.ad}</b>
              </div>
              {klasorlerOge.length+dosyalarOge.length === 0 ? (
                <p className="bs-bos">{ofisSecimi?"Bu klasörde kullanılabilir şablon yok.":"Bu klasör boş."}</p>
              ) : (
                <ul className="bs-ogeler">
                  {klasorlerOge.map((o) => (
                    <li key={o.id} className="bs-satir">
                      <button type="button" className="bs-klasor" onClick={() => gir(o.id)}>
                        <Ikon ad="folder" sm />
                        <span className="bs-ad">{o.ad}</span>
                        <Ikon ad="chevR" sm />
                      </button>
                    </li>
                  ))}
                  {dosyalarOge.map((o) => dosyaSatiri(o, false))}
                </ul>
              )}
            </>
          ) : null}
        </div>

        <div className="bs-alt">
          <span className="bs-say">{ofisSecimi ? (sonuclar ?? dosyalarOge).length+" şablon" : secili.length+" belge seçildi"}</span>
          {doldu ? <span className="bs-not">En çok {azami} belge seçilebilir.</span> : null}
          <span className="bs-bosluk" />
          {!ofisSecimi && <button type="button" className="btn sm" disabled={secili.length === 0} onClick={() => onDegis([])}>Temizle</button>}
          {!tekli && klasordeyiz && !sonuclar ? (
            <button type="button" className="btn sm" disabled={doldu || dosyalarOge.length === 0} onClick={hepsiniSec}>Bu klasördekilerin tümünü seç</button>
          ) : null}
          <button type="button" className={ofisSecimi?"btn sm":"btn primary sm"} onClick={onKapat}>{ofisSecimi?"Vazgeç":"Tamam"}</button>
        </div>
      </div>
    </Pencere>
  );
}
