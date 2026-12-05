import { enterMi } from "../../ds/klavye";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { emsalSirala, kapaliDaire, KAPALI_DAIRE_NOTU, type EmsalSirasi } from "../../../alan/hukuk/sorguEmsalSira";
import { hataMetni } from "../../../cekirdek/hata";
import { yerleriBul } from "../../../cekirdek/katla";
import { bugun } from "../../../cekirdek/tarih";
import { Kapsul, ListeSatiri, Pencere, Segment } from "../../ds";
import { OFIS_KAYNAGI, basarisizNotu, type AramaIstegi, type IctihatPlug, type KararKunyesi, type KararOzeti, type KaynakDurumu } from "../../../servis/ictihat";
import { kapaliMi, makineAc, uyaniyorMu, uykuDinle, uykuOku, uykuYaz } from "../../../servis/ictihatUyku";
import { kaynakAdi } from "../../../servis/kaynakAdi";
import { useMakineYoklama } from "./MakineDugmesi";

const trGun = (iso: string): string => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : iso);
/** A decision's heading. A decision without a court line is named by its source's own name, never by its code. */
export const kunye = (k: { mahkeme: string; kaynak?: string; esas: string; karar: string; tarih: string }, adlar?: ReadonlyMap<string, string>): string =>
  `${k.mahkeme || (k.kaynak ? (adlar?.get(k.kaynak) ?? k.kaynak) : "")} · ${k.esas} E., ${k.karar} K.${k.tarih ? ` · ${trGun(k.tarih)}` : ""}`;

/** The list of sources of a service and the sentence to show when it cannot be read; read again every few seconds while a download runs. */
/** A search shows its best fifteen decisions, scored and sorted (owner, 24.11.2026). */
const EN_IYI = 15;
/** How many the machine is asked for, so that court and age can lift a decision into the fifteen (2.28). */
const EN_ADAY = 30;
const SIRALAR = [{ id: "ilgili", ad: "En ilgili" }, { id: "yeni", ad: "En yeni" }];
/** A sleeping search machine takes about a minute to wake: ask again every ten seconds, for three minutes at most. */
export const UYKU_YENIDEN_MS = 10_000;
export const UYKU_EN_COK_DENEME = 18;
const HAZIRLANIYOR = "Arama hazırlanıyor — yaklaşık 1 dakika";
/** One calm line, with a spinner, while the machine wakes. */
function HazirlikSatiri() {
  return <p className="ic-bos ia-hazirlik" role="status"><span className="spin-dot" aria-hidden="true" /> {HAZIRLANIYOR}</p>;
}
/** One calm line while the machine is off: what it means and the one button that fixes it. */
function KapaliSatiri({ bekliyor, dugmeVar }: { bekliyor: boolean; /** The screen has the machine switch of its own: the line only says it. */ dugmeVar: boolean }) {
  return (
    <p className="ic-bos ia-kapali" role="status">
      <span>{bekliyor ? "İçtihat makinesi kapanıyor." : "İçtihat makinesi kapalı. Arama için önce açın."}</span>
      {bekliyor || dugmeVar ? null : <button type="button" className="btn sm" onClick={() => void makineAc((u, i) => fetch(u, i))}>Aç</button>}
    </p>
  );
}
const bekle = (ms: number): Promise<void> => new Promise((coz) => setTimeout(coz, ms));

export function useKaynaklar(plug: IctihatPlug | null): { kaynaklar: KaynakDurumu[] | null; hata: string; yenile: () => Promise<void>; sifirla: () => void } {
  const [kaynaklar, setKaynaklar] = useState<KaynakDurumu[] | null>(null);
  const [hata, setHata] = useState("");
  const [uyuyor, setUyuyor] = useState(false);
  const yenile = useCallback(async () => {
    if (!plug) return;
    const r = await plug.durum();
    if (r.ok) {
      setKaynaklar(r.deger);
      setHata("");
      setUyuyor(false);
      if (uyaniyorMu(uykuOku())) uykuYaz("hazir");
    } else if (r.kod === "ictihat_uyuyor") {
      // the machine is off or waking: no error. Off stays off (a person presses Aç); waking is waited for and asked again
      if (!kapaliMi(uykuOku())) uykuYaz("baslatiliyor");
      setHata("");
      setUyuyor(true);
    } else {
      setHata(hataMetni(r.kod, r.p ?? {}));
      setKaynaklar(null);
    }
  }, [plug]);
  useEffect(() => {
    void yenile();
  }, [yenile]);
  const calisan = kaynaklar?.some((k) => k.is.durum === "iniyor" || k.is.durum === "indeksleniyor") ?? false;
  useEffect(() => {
    if (!calisan) return;
    const t = setInterval(() => void yenile(), 3000);
    return () => clearInterval(t);
  }, [calisan, yenile]);
  useEffect(() => {
    if (!uyuyor) return;
    const t = setInterval(() => void yenile(), UYKU_YENIDEN_MS);
    return () => clearInterval(t);
  }, [uyuyor, yenile]);
  return { kaynaklar, hata, yenile, sifirla: () => setKaynaklar(null) };
}

/** What a screen hands to the decision view for its own buttons: the heading, the whole text and the words the lawyer selected in it. */
export interface KararBilgisi {
  ad: string;
  metin: string;
  secilen: string;
  /** Which decision this is: its id in the search service and its source ("ofis" = added by the office). */
  kimlik: string;
  kaynak: string;
  /** The künye as the service holds it (court and daire in one line). */
  kunye: KararKunyesi;
  /** Closes the opened decision. */
  kapat: () => void;
}

/** The whole decision: a find-in-text bar (matches highlighted, counted, stepped), a copy-the-citation button and the screen's own actions. */
function KararGorunumu({ ad, metin, kimlik, kaynak, kunye: kunyesi, kapat, eylemler }: { ad: string; metin: string; kimlik: string; kaynak: string; kunye: KararKunyesi; kapat: () => void; eylemler?: (k: KararBilgisi) => ReactNode }) {
  const [bul, setBul] = useState("");
  const [sira, setSira] = useState(0);
  const [kopyalandi, setKopyalandi] = useState(false);
  const [secilen, setSecilen] = useState("");
  const govde = useRef<HTMLDivElement>(null);
  const parcalar = useMemo(() => {
    if (!bul.trim()) return null;
    // text between the places at the even indexes, the found words at the odd ones
    let son = 0;
    const p = yerleriBul(metin, bul).flatMap((y) => {
      const once = metin.slice(son, y.bas);
      son = y.son;
      return [once, metin.slice(y.bas, y.son)];
    });
    return [...p, metin.slice(son)];
  }, [metin, bul]);
  const adet = parcalar ? Math.floor(parcalar.length / 2) : 0;
  const gecerli = adet ? Math.min(sira, adet - 1) : 0;
  useEffect(() => {
    govde.current?.querySelector<HTMLElement>("mark.su")?.scrollIntoView?.({ block: "center" });
  }, [gecerli, bul]);
  // the words selected inside the decision text, and only there
  useEffect(() => {
    if (!eylemler) return;
    const oku = () => {
      const s = window.getSelection?.();
      const kutu = govde.current;
      if (!s || !kutu || s.isCollapsed || !s.anchorNode || !s.focusNode || !kutu.contains(s.anchorNode) || !kutu.contains(s.focusNode)) {
        setSecilen("");
        return;
      }
      setSecilen(s.toString());
    };
    document.addEventListener("selectionchange", oku);
    return () => document.removeEventListener("selectionchange", oku);
  }, [eylemler]);
  const git = (d: number) => setSira(adet ? (gecerli + d + adet) % adet : 0);
  const kopyala = async () => {
    try {
      await navigator.clipboard.writeText(ad);
      setKopyalandi(true);
    } catch {
      setKopyalandi(false);
    }
  };
  let n = -1;
  return (
    <>
      <div className="ic-arac">
        <input className="input" aria-label="Metinde ara" placeholder="Metinde ara" value={bul} onChange={(e) => { setBul(e.target.value); setSira(0); }} onKeyDown={(e) => { if (enterMi(e)) { e.preventDefault(); git(e.shiftKey ? -1 : 1); } }} />
        <span className="small muted" aria-label="Eşleşme sayısı">{bul.trim() ? `${adet ? gecerli + 1 : 0} / ${adet}` : ""}</span>
        <button type="button" className="btn ghost sm" disabled={!adet} onClick={() => git(-1)}>Önceki</button>
        <button type="button" className="btn ghost sm" disabled={!adet} onClick={() => git(1)}>Sonraki</button>
        <button type="button" className="btn sm" onClick={() => void kopyala()}>Künyeyi kopyala</button>
        {eylemler?.({ ad, metin, secilen, kimlik, kaynak, kunye: kunyesi, kapat })}
        {kopyalandi ? <span className="small" role="status">Kopyalandı</span> : null}
      </div>
      <div ref={govde} className="ic-metin" data-karar-metni="">
        {parcalar ? parcalar.map((p, i) => {
          if (i % 2 === 0) return p;
          n += 1;
          return <mark key={i} className={n === gecerli ? "su" : undefined}>{p}</mark>;
        }) : metin}
      </div>
    </>
  );
}

/**
 * Search and decision view over the decisions of the İçtihat service: the search row, the filters, the source chips, the
 * results, and the opened decision. The decision opens in its own window (`karar="pencere"`, the İçtihat page) or in a
 * pane beside the results (`karar="yan"`, the side window of a working page). The screen adds its own buttons to the
 * decision's toolbar through `eylemler`. Nothing here writes a sheet.
 */
export function IctihatArama({
  plug,
  kaynaklar,
  hata = "",
  karar = "pencere",
  eylemler,
  ilkSoz = "",
  makineDugmesiVar = false,
}: {
  makineDugmesiVar?: boolean;
  plug: IctihatPlug;
  /** The words the search opens with; when given, it is searched at once. */
  ilkSoz?: string;
  kaynaklar: KaynakDurumu[] | null;
  /** The sentence to show when the list of sources could not be read. */
  hata?: string;
  karar?: "pencere" | "yan";
  eylemler?: (k: KararBilgisi) => ReactNode;
}) {
  const adlar = new Map((kaynaklar ?? []).map((x) => [x.kaynak, x.ad] as const));
  const [q, setQ] = useState(ilkSoz);
  const [mahkeme, setMahkeme] = useState("");
  const [yilBas, setYilBas] = useState("");
  const [yilSon, setYilSon] = useState("");
  const [sonuc, setSonuc] = useState<KararOzeti[] | null>(null);
  const [acik, setAcik] = useState<{ ad: string; metin: string; kimlik: string; kaynak: string; kunye: KararKunyesi } | null>(null);
  const [aranior, setAraniyor] = useState(false);
  const [gecen, setGecen] = useState(0);
  const [aramaHata, setAramaHata] = useState("");
  const [durduruldu, setDurduruldu] = useState(false);
  const [hazirlaniyor, setHazirlaniyor] = useState(false);
  const uyku = useSyncExternalStore(uykuDinle, uykuOku, uykuOku);
  // the machine's real state is read while this screen is open; nothing here starts it except the lawyer's press on Aç
  useMakineYoklama();
  const [acmaHata, setAcmaHata] = useState("");
  // the sources picked as chips; empty means every ready source
  const [secili, setSecili] = useState<string[]>([]);
  const [sira, setSira] = useState<EmsalSirasi>("ilgili");
  const kes = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!aranior) return;
    setGecen(0);
    const t = setInterval(() => setGecen((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [aranior]);
  // a window closed in the middle of a search stops the request
  useEffect(() => () => kes.current?.abort(), []);

  const hazirlar = (kaynaklar ?? []).filter((k) => k.hazir);

  async function ara(e?: FormEvent) {
    e?.preventDefault();
    if (!q.trim() || aranior) return;
    const benim = new AbortController();
    kes.current = benim;
    setAraniyor(true);
    setAramaHata("");
    setDurduruldu(false);
    const sec = secili.filter((x) => hazirlar.some((h) => h.kaynak === x));
    const istek: AramaIstegi = { q, limit: EN_ADAY, sinyal: benim.signal, ...(sec.length ? { kaynak: sec } : {}), ...(mahkeme.trim() ? { mahkeme: mahkeme.trim() } : {}), ...(Number(yilBas) ? { yilBas: Number(yilBas) } : {}), ...(Number(yilSon) ? { yilSon: Number(yilSon) } : {}) };
    let r = await plug.ara(istek);
    // the search machine sleeps when nobody works: wait for it to wake and search again, quietly
    for (let n = 0; !r.ok && r.kod === "ictihat_uyuyor" && n < UYKU_EN_COK_DENEME && !kapaliMi(uykuOku()); n++) {
      if (kes.current !== benim || benim.signal.aborted) return;
      setHazirlaniyor(true);
      if (!uyaniyorMu(uykuOku())) uykuYaz("baslatiliyor");
      await bekle(UYKU_YENIDEN_MS);
      if (kes.current !== benim || benim.signal.aborted) return;
      r = await plug.ara(istek);
    }
    // a search the lawyer gave up on (Vazgeç) or replaced leaves nothing behind
    if (kes.current !== benim || benim.signal.aborted) return;
    kes.current = null;
    setAraniyor(false);
    setHazirlaniyor(false);
    if (r.ok) {
      setSonuc(r.deger);
      if (uyaniyorMu(uykuOku())) uykuYaz("hazir");
    } else {
      setSonuc(null);
      setAramaHata(r.kod === "ictihat_uyuyor" ? (kapaliMi(uykuOku()) ? "İçtihat makinesi kapalı. Açıldıktan sonra yeniden arayın." : "Arama henüz hazır değil. Birkaç dakika sonra Ara'ya yeniden basın.") : hataMetni(r.kod, r.p ?? {}));
    }
  }

  useEffect(() => {
    if (ilkSoz.trim()) void ara();
    // the opening search only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function vazgec() {
    kes.current?.abort();
    kes.current = null;
    setAraniyor(false);
    setHazirlaniyor(false);
    setDurduruldu(true);
  }

  async function ac(k: KararOzeti) {
    const r = await plug.karar(k.kimlik);
    if (r.ok) {
      setAcik({ ad: kunye(k, adlar), metin: r.deger.metin, kimlik: k.kimlik, kaynak: k.kaynak, kunye: { mahkeme: k.mahkeme, daire: "", esas: k.esas, karar: k.karar, tarih: k.tarih } });
      setAcmaHata("");
    } else setAcmaHata(hataMetni(r.kod, r.p ?? {}));
  }

  function cipDegistir(kaynak: string) {
    const simdi = secili.length === 0 ? hazirlar.map((h) => h.kaynak) : secili;
    const yeni = simdi.includes(kaynak) ? simdi.filter((x) => x !== kaynak) : [...simdi, kaynak];
    setSecili(yeni.length === hazirlar.length || yeni.length === 0 ? [] : yeni);
  }

  const yanda = karar === "yan" && acik !== null;
  const sonuclar = (
    <div className="ic-sonuclar ia-sonuc">
      {aranior ? (
        <p className="ic-bos ia-bekle" role="status">
          {hazirlaniyor ? <><span className="spin-dot" aria-hidden="true" /><span>{HAZIRLANIYOR}</span></> : <><span>Aranıyor…</span> <span>{gecen} sn</span></>}
          <button type="button" className="btn sm" onClick={vazgec}>Vazgeç</button>
        </p>
      ) : aramaHata ? <p className="ic-bos" role="alert">Arama olmadı: {aramaHata}</p> : durduruldu ? <p className="ic-bos">Arama durduruldu.</p> : sonuc ? (
        sonuc.length === 0 ? <><p className="ic-bos">Bu aramayla karar bulunamadı.</p>{basarisizNotu(sonuc, adlar) ? <p className="small muted" role="status">{basarisizNotu(sonuc, adlar)}</p> : null}</> : (
          <>
            {basarisizNotu(sonuc, adlar) ? <p className="small muted" role="status">{basarisizNotu(sonuc, adlar)}</p> : null}
            <div className="ic-sira">
              <p className="small muted ic-adet">{sonuc.length <= EN_IYI ? `${sonuc.length} karar` : `En uygun ${EN_IYI} karar`} · {sira === "ilgili" ? "uygunluk, mahkeme ve yeniliğe göre sıralı" : "en yeniden eskiye"}</p>
              <Segment tur="secim" etiket="Sıralama" secenekler={SIRALAR} deger={sira} onDegis={(v) => setSira(v === "yeni" ? "yeni" : "ilgili")} />
            </div>
            <section className="lk ic-liste">
              <ul className="lk-l" aria-label="Sonuçlar">
              {emsalSirala(sonuc, { sira, bugun: bugun(new Date()), adet: EN_IYI }).map((k) => (
                <ListeSatiri
                  key={k.kimlik}
                  sinif="ic-satir"
                  ton="gul"
                  etiket="Kararı aç"
                  baslik={<><span className="ic-koken">{adlar.get(k.kaynak) ?? kaynakAdi(k.kaynak)}</span><strong className="ic-kunye">{kunye(k, adlar)}</strong></>}
                  alt={k.parca}
                  sag={
                    <>
                      {kapaliDaire(k) ? <Kapsul ton="tas" baslik={KAPALI_DAIRE_NOTU}>Kapatılmış daire</Kapsul> : null}
                      {k.kaynak === OFIS_KAYNAGI ? <Kapsul ton="gok" baslik="Ofisin kendi eklediği karar">Ofis kararı</Kapsul> : null}
                      {k.puan !== undefined ? <Kapsul ton={k.puan >= 80 ? "yaprak" : "tas"} baslik="Bu aramaya uygunluk puanı (100 üzerinden)">{k.puan}</Kapsul> : null}
                    </>
                  }
                  onClick={() => void ac(k)}
                />
              ))}
              </ul>
            </section>
          </>
        )
      ) : kaynaklar && hazirlar.length === 0 ? (
        <p className="ic-bos">Henüz aranabilir kaynak yok. Yönetici bir kaynak hazırladığında arama burada açılır.</p>
      ) : hazirlar.length > 0 ? (
        <p className="ic-bos">Henüz arama yapmadınız. Konu kelimelerini yazıp Ara'ya basın.</p>
      ) : null}
    </div>
  );

  return (
    <div className={yanda ? "ia-kok ia-yanda" : "ia-kok"}>
      {hata || acmaHata ? <p className="small" role="alert">{hata || acmaHata}</p> : null}
      {kapaliMi(uyku) && !aranior ? <KapaliSatiri bekliyor={uyku === "kapaniyor"} dugmeVar={makineDugmesiVar} /> : null}
      {uyaniyorMu(uyku) && !aranior ? <HazirlikSatiri /> : null}
      {hazirlar.length > 0 ? (
        <form className="ic-ara ia-ust" aria-label="İçtihat ara" onSubmit={(e) => void ara(e)}>
          <div className="ic-kutu">
            <input className="input ic-q" aria-label="Ne arıyorsunuz" placeholder="Konu kelimeleri: ör. kira tespit emsal bedel" value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="submit" className="btn primary" disabled={aranior || !q.trim()}>Ara</button>
          </div>
          <div className="ic-suzgec">
            <input className="input" aria-label="Mahkeme / daire" placeholder="Mahkeme / daire" value={mahkeme} onChange={(e) => setMahkeme(e.target.value)} />
            <input className="input ic-yil" aria-label="En erken yıl" placeholder="En erken yıl" inputMode="numeric" value={yilBas} onChange={(e) => setYilBas(e.target.value)} />
            <input className="input ic-yil" aria-label="En geç yıl" placeholder="En geç yıl" inputMode="numeric" value={yilSon} onChange={(e) => setYilSon(e.target.value)} />
          </div>
          <div className="ic-cipler" role="group" aria-label="Aranacak kaynaklar">
            {hazirlar.map((k) => {
              const acikMi = secili.length === 0 || secili.includes(k.kaynak);
              return <button key={k.kaynak} type="button" className={`chip toggle lg${acikMi ? " accent" : ""}`} aria-pressed={acikMi} onClick={() => cipDegistir(k.kaynak)}>{k.ad}</button>;
            })}
          </div>
          <p className="small muted ic-yardim">Aramaya müvekkil adı ya da kimlik bilgisi yazmayın; konu kelimeleri yeter. "Tırnak içi" ifade aynen aranır; kelime ekleri hoşgörülür.</p>
        </form>
      ) : null}
      {karar === "yan" ? (
        <div className="ia-govde">
          {sonuclar}
          {acik ? (
            <section className="ia-karar" aria-label="Karar">
              <header className="ia-karar-h">
                <strong className="ia-karar-ad">{acik.ad}</strong>
                <button type="button" className="btn ghost sm" aria-label="Kararı kapat" onClick={() => setAcik(null)}>Kapat</button>
              </header>
              <KararGorunumu key={acik.kimlik} ad={acik.ad} metin={acik.metin} kimlik={acik.kimlik} kaynak={acik.kaynak} kunye={acik.kunye} kapat={() => setAcik(null)} {...(eylemler ? { eylemler } : {})} />
            </section>
          ) : null}
        </div>
      ) : sonuclar}
      <p className="small muted">Veri seti kamuya açık kararlardan derlenmiştir; eksik ya da hatalı kayıt olabilir. Bir kararı kullanmadan önce kaynağından doğrulayın.</p>
      {karar === "pencere" && acik ? (
        <Pencere baslik={acik.ad} onKapat={() => setAcik(null)} boyut="XL">
          <KararGorunumu ad={acik.ad} metin={acik.metin} kimlik={acik.kimlik} kaynak={acik.kaynak} kunye={acik.kunye} kapat={() => setAcik(null)} {...(eylemler ? { eylemler } : {})} />
        </Pencere>
      ) : null}
    </div>
  );
}

/** The side window "İçtihat" of a working page: the search and the decision beside it, with the page's own buttons on a decision. */
export function IctihatPenceresi({ plug, onKapat, eylemler }: { plug: IctihatPlug; onKapat: () => void; eylemler?: (k: KararBilgisi) => ReactNode }) {
  const { kaynaklar, hata } = useKaynaklar(plug);
  return (
    <Pencere baslik="İçtihat" ikon="ictihat" onKapat={onKapat} boyut="XL">
      <div className="ia-pencere">
        <IctihatArama plug={plug} kaynaklar={kaynaklar} hata={hata} karar="yan" {...(eylemler ? { eylemler } : {})} />
      </div>
    </Pencere>
  );
}
