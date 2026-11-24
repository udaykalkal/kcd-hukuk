import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { Pencere } from "../../ds";
import { useOturumOpsiyonel } from "../../kancalar";
import { ictihatAktarici, ictihatRest, type AramaIstegi, type IctihatAyar, type IctihatPlug, type KararOzeti, type KaynakDurumu } from "../../../servis/ictihat";

const ANAHTAR = "kcd2:ictihat";

function ayarOku(): IctihatAyar | null {
  try {
    const j = JSON.parse(localStorage.getItem(ANAHTAR) ?? "null") as Partial<IctihatAyar> | null;
    return j && typeof j.adres === "string" && typeof j.anahtar === "string" ? { adres: j.adres, anahtar: j.anahtar } : null;
  } catch {
    return null;
  }
}
function ayarYaz(a: IctihatAyar | null): void {
  try {
    if (a) localStorage.setItem(ANAHTAR, JSON.stringify(a));
    else localStorage.removeItem(ANAHTAR);
  } catch {
    /* the setting then lasts until the page is closed */
  }
}

const gb = (mb: number): string => (mb >= 1000 ? `${(mb / 1000).toFixed(1).replace(".", ",")} GB` : `${mb} MB`);
const trGun = (iso: string): string => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : iso);
/** A decision's heading. A decision without a court line is named by its source's own name, never by its code. */
const kunye = (k: { mahkeme: string; kaynak?: string; esas: string; karar: string; tarih: string }, adlar?: ReadonlyMap<string, string>): string =>
  `${k.mahkeme || (k.kaynak ? (adlar?.get(k.kaynak) ?? k.kaynak) : "")} · ${k.esas} E., ${k.karar} K.${k.tarih ? ` · ${trGun(k.tarih)}` : ""}`;
const regexKacir = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function Baglan({ onBaglan }: { onBaglan: (a: IctihatAyar) => void }) {
  const [adres, setAdres] = useState("http://127.0.0.1:8765");
  const [anahtar, setAnahtar] = useState("");
  return (
    <form className="sh-form" aria-label="İçtihat hizmeti" onSubmit={(e: FormEvent) => { e.preventDefault(); onBaglan({ adres, anahtar }); }}>
      <p className="small">İçtihat araması ayrı bir hizmettir ve kendi cihazınızda ya da ofis ağında çalışır (hizmet klasöründeki README). Adresi ve hizmetin yazdığı erişim anahtarını girin; ikisi bu cihazda kalır.</p>
      <label className="small" htmlFor="ic-adres">Hizmet adresi</label>
      <input id="ic-adres" className="input" value={adres} onChange={(e) => setAdres(e.target.value)} />
      <label className="small" htmlFor="ic-anahtar">Erişim anahtarı</label>
      <input id="ic-anahtar" className="input" type="password" autoComplete="off" value={anahtar} onChange={(e) => setAnahtar(e.target.value)} />
      <div className="btn-row"><button type="submit" className="btn primary" disabled={!adres.trim() || !anahtar.trim()}>Bağlan</button></div>
    </form>
  );
}

function Kaynaklar({ plug, kaynaklar, yenile, ofis = false }: { plug: IctihatPlug; kaynaklar: KaynakDurumu[]; yenile: () => void; ofis?: boolean }) {
  const [not, setNot] = useState("");
  const islem = async (is: () => ReturnType<IctihatPlug["indir"]>) => {
    const r = await is();
    setNot(r.ok ? "" : hataMetni(r.kod, r.p ?? {}));
    yenile();
  };
  return (
    <section aria-label="Kaynaklar" className="ic-kaynaklar">
      <p className="small muted">{ofis ? "Kararlar ofisin arama makinesinde durur. Hangi kaynakların yükleneceğini yönetici seçer." : "Hangi kararların bu cihazda aranabileceğini siz seçersiniz. Her kaynak ayrı iner; diskte, indirilen boyutun birkaç katı yer tutar."}</p>
      {kaynaklar.map((k) => {
        const calisiyor = k.is.durum === "iniyor" || k.is.durum === "indeksleniyor";
        return (
          <div key={k.kaynak} className="ic-kaynak" role="group" aria-label={k.ad}>
            <strong>{k.ad}</strong>
            <span className="small muted">{k.karar.toLocaleString("tr-TR")} karar · {k.yil}</span>
            {k.hazir ? (
              <span className="small">Hazır · {(k.indirilen_karar ?? 0).toLocaleString("tr-TR")} karar</span>
            ) : calisiyor ? (
              <span className="small" role="status">{k.is.durum === "iniyor" ? "İniyor" : "Dizine alınıyor"} · dosya {k.is.dosya ?? 0}/{k.is.toplam ?? "?"}</span>
            ) : k.is.durum === "hata" ? (
              <span className="small" role="alert">Olmadı: {k.is.hata}</span>
            ) : (
              <span className="small muted">İndirilmedi</span>
            )}
            <span className="small muted">{k.hazir ? (k.disk_mb ? `diskte ${gb(k.disk_mb)}` : "") : `indirme ${gb(k.indirme_mb)}`}</span>
            <span className="ic-kaynak-d">
              {k.hazir ? (
                <button type="button" className="btn ghost sm" onClick={() => void islem(() => plug.kaldir(k.kaynak))}>Kaldır</button>
              ) : !calisiyor ? (
                <button type="button" className="btn sm" onClick={() => void islem(() => plug.indir(k.kaynak))}>{k.is.durum === "hata" ? "Yeniden dene" : "İndir"}</button>
              ) : null}
            </span>
          </div>
        );
      })}
      {not ? <p className="small" role="alert">{not}</p> : null}
    </section>
  );
}

/** The whole decision: a find-in-text bar (matches highlighted, counted, stepped) and a copy-the-citation button. */
function KararPenceresi({ ad, metin, onKapat }: { ad: string; metin: string; onKapat: () => void }) {
  const [bul, setBul] = useState("");
  const [sira, setSira] = useState(0);
  const [kopyalandi, setKopyalandi] = useState(false);
  const govde = useRef<HTMLDivElement>(null);
  const parcalar = useMemo(() => {
    const t = bul.trim();
    return t ? metin.split(new RegExp(`(${regexKacir(t)})`, "gi")) : null;
  }, [metin, bul]);
  const adet = parcalar ? Math.floor(parcalar.length / 2) : 0;
  const gecerli = adet ? Math.min(sira, adet - 1) : 0;
  useEffect(() => {
    govde.current?.querySelector<HTMLElement>("mark.su")?.scrollIntoView?.({ block: "center" });
  }, [gecerli, bul]);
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
    <Pencere baslik={ad} onKapat={onKapat} boyut="genis">
      <div className="ic-arac">
        <input className="input" aria-label="Metinde ara" placeholder="Metinde ara" value={bul} onChange={(e) => { setBul(e.target.value); setSira(0); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); git(e.shiftKey ? -1 : 1); } }} />
        <span className="small muted" aria-label="Eşleşme sayısı">{bul.trim() ? `${adet ? gecerli + 1 : 0} / ${adet}` : ""}</span>
        <button type="button" className="btn ghost sm" disabled={!adet} onClick={() => git(-1)}>Önceki</button>
        <button type="button" className="btn ghost sm" disabled={!adet} onClick={() => git(1)}>Sonraki</button>
        <button type="button" className="btn sm" onClick={() => void kopyala()}>Künyeyi kopyala</button>
        {kopyalandi ? <span className="small" role="status">Kopyalandı</span> : null}
      </div>
      <div ref={govde} className="ic-metin">
        {parcalar ? parcalar.map((p, i) => {
          if (i % 2 === 0) return p;
          n += 1;
          return <mark key={i} className={n === gecerli ? "su" : undefined}>{p}</mark>;
        }) : metin}
      </div>
    </Pencere>
  );
}

/** İçtihat: search over the decisions the office downloaded to its own İçtihat service (Y-09). Nothing here writes a sheet. */
export function Ictihat({ plug: verilen }: { plug?: IctihatPlug }) {
  const [ayar, setAyar] = useState<IctihatAyar | null>(ayarOku);
  const oturum = useOturumOpsiyonel();
  // served by the office relay: the search is already connected for every signed-in member, nothing to type
  const ofis = !verilen && oturum?.kimlikli === true;
  const [yonetici, setYonetici] = useState(false);
  useEffect(() => {
    if (!ofis || !oturum) return;
    let iptal = false;
    void oturum.islem.anahtarDurumu().then((s) => {
      if (!iptal && s.ok) setYonetici(s.deger.yonetici);
    });
    return () => {
      iptal = true;
    };
    // asked once per open tab
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ofis]);
  const plug = useMemo(() => verilen ?? (ofis ? ictihatAktarici((u, i) => fetch(u, i)) : ayar ? ictihatRest(ayar, (u, i) => fetch(u, i)) : null), [verilen, ayar, ofis]);
  const [kaynaklar, setKaynaklar] = useState<KaynakDurumu[] | null>(null);
  const adlar = new Map((kaynaklar ?? []).map((x) => [x.kaynak, x.ad] as const));
  const [hata, setHata] = useState("");
  const [q, setQ] = useState("");
  const [mahkeme, setMahkeme] = useState("");
  const [yilBas, setYilBas] = useState("");
  const [yilSon, setYilSon] = useState("");
  const [sonuc, setSonuc] = useState<KararOzeti[] | null>(null);
  const [acik, setAcik] = useState<{ ad: string; metin: string } | null>(null);
  const [aranior, setAraniyor] = useState(false);
  const [aramaHata, setAramaHata] = useState("");
  // the sources picked as chips; empty means every ready source
  const [secili, setSecili] = useState<string[]>([]);

  const yenile = useCallback(async () => {
    if (!plug) return;
    const r = await plug.durum();
    if (r.ok) {
      setKaynaklar(r.deger);
      setHata("");
    } else {
      setHata(hataMetni(r.kod, r.p ?? {}));
      setKaynaklar(null);
    }
  }, [plug]);

  useEffect(() => {
    void yenile();
  }, [yenile]);
  // while a download runs the list is read again every few seconds
  const calisan = kaynaklar?.some((k) => k.is.durum === "iniyor" || k.is.durum === "indeksleniyor") ?? false;
  useEffect(() => {
    if (!calisan) return;
    const t = setInterval(() => void yenile(), 3000);
    return () => clearInterval(t);
  }, [calisan, yenile]);

  if (!plug) {
    return <section className="card sh"><div className="card-b"><Baglan onBaglan={(a) => { ayarYaz(a); setAyar(a); }} /></div></section>;
  }
  const hazirlar = (kaynaklar ?? []).filter((k) => k.hazir);

  async function ara(e: FormEvent) {
    e.preventDefault();
    if (!plug || !q.trim()) return;
    setAraniyor(true);
    setAramaHata("");
    const sec = secili.filter((x) => hazirlar.some((h) => h.kaynak === x));
    const istek: AramaIstegi = { q, limit: 20, ...(sec.length ? { kaynak: sec } : {}), ...(mahkeme.trim() ? { mahkeme: mahkeme.trim() } : {}), ...(Number(yilBas) ? { yilBas: Number(yilBas) } : {}), ...(Number(yilSon) ? { yilSon: Number(yilSon) } : {}) };
    const r = await plug.ara(istek);
    setAraniyor(false);
    if (r.ok) {
      setSonuc(r.deger);
      setHata("");
    } else {
      setSonuc(null);
      setAramaHata(hataMetni(r.kod, r.p ?? {}));
    }
  }

  async function ac(k: KararOzeti) {
    const r = await plug?.karar(k.kimlik);
    if (r?.ok) setAcik({ ad: kunye(k, adlar), metin: r.deger.metin });
    else if (r) setHata(hataMetni(r.kod, r.p ?? {}));
  }

  function cipDegistir(kaynak: string) {
    const simdi = secili.length === 0 ? hazirlar.map((h) => h.kaynak) : secili;
    const yeni = simdi.includes(kaynak) ? simdi.filter((x) => x !== kaynak) : [...simdi, kaynak];
    setSecili(yeni.length === hazirlar.length || yeni.length === 0 ? [] : yeni);
  }

  return (
    <section className="card sh">
      <div className="card-h">
        <h3 className="card-t">İçtihat</h3>
        {!verilen && !ofis ? <button type="button" className="btn ghost sm" onClick={() => { ayarYaz(null); setAyar(null); setKaynaklar(null); setSonuc(null); }}>Bağlantıyı değiştir</button> : null}
      </div>
      <div className="card-b ic-ekran">
        {hata ? <p className="small" role="alert">{hata}</p> : null}
        {hazirlar.length > 0 ? (
          <form className="ic-ara" aria-label="İçtihat ara" onSubmit={(e) => void ara(e)}>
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
              {(kaynaklar ?? []).map((k) => {
                if (k.hazir) {
                  const acikMi = secili.length === 0 || secili.includes(k.kaynak);
                  return <button key={k.kaynak} type="button" className={`chip toggle lg${acikMi ? " accent" : ""}`} aria-pressed={acikMi} onClick={() => cipDegistir(k.kaynak)}>{k.ad}</button>;
                }
                const hazirlaniyor = k.is.durum === "iniyor" || k.is.durum === "indeksleniyor";
                return <button key={k.kaynak} type="button" className="chip lg" disabled>{k.ad}{hazirlaniyor ? ` · hazırlanıyor ${k.is.dosya ?? 0}/${k.is.toplam ?? "?"}` : " · hazır değil"}</button>;
              })}
            </div>
            <p className="small muted ic-yardim">Aramaya müvekkil adı ya da kimlik bilgisi yazmayın; konu kelimeleri yeter. "Tırnak içi" ifade aynen aranır; kelime ekleri hoşgörülür.</p>
          </form>
        ) : null}
        <div className="ic-sonuclar">
          {aranior ? <p className="ic-bos" role="status">Aranıyor…</p> : aramaHata ? <p className="ic-bos" role="alert">Arama olmadı: {aramaHata}</p> : sonuc ? (
            sonuc.length === 0 ? <p className="ic-bos">Bu aramayla karar bulunamadı.</p> : (
              <>
                <p className="small muted ic-adet">{sonuc.length.toLocaleString("tr-TR")} karar</p>
                <ul aria-label="Sonuçlar" className="ic-liste">
                  {sonuc.map((k) => (
                    <li key={k.kimlik}>
                      <button type="button" className="ic-satir" aria-label="Kararı aç" onClick={() => void ac(k)}>
                        <strong className="ic-kunye">{kunye(k, adlar)}</strong>
                        <span className="ic-parca">{k.parca}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )
          ) : kaynaklar && hazirlar.length === 0 ? (
            <p className="ic-bos">Henüz aranabilir kaynak yok. Aramak için en az bir kaynağın indirilmesi gerekir; bu, aşağıdaki "Kaynaklar (yönetici)" bölümünden yapılır.</p>
          ) : hazirlar.length > 0 ? (
            <p className="ic-bos">Henüz arama yapmadınız. Konu kelimelerini yazıp Ara'ya basın.</p>
          ) : null}
        </div>
        <p className="small muted">Veri seti kamuya açık kararlardan derlenmiştir; eksik ya da hatalı kayıt olabilir. Bir kararı kullanmadan önce kaynağından doğrulayın.</p>
        {kaynaklar && (!ofis || yonetici) ? (
          <details className="ic-yonetim">
            <summary>Kaynaklar (yönetici)</summary>
            <Kaynaklar plug={plug} kaynaklar={kaynaklar} yenile={() => void yenile()} ofis={ofis} />
          </details>
        ) : null}
      </div>
      {acik ? <KararPenceresi ad={acik.ad} metin={acik.metin} onKapat={() => setAcik(null)} /> : null}
    </section>
  );
}
