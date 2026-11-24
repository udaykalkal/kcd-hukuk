import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { hataMetni } from "../../../cekirdek/hata";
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

function Kaynaklar({ plug, kaynaklar, yenile, ofis = false, yonetir = true }: { plug: IctihatPlug; kaynaklar: KaynakDurumu[]; yenile: () => void; ofis?: boolean; yonetir?: boolean }) {
  const [not, setNot] = useState("");
  const islem = async (is: () => ReturnType<IctihatPlug["indir"]>) => {
    const r = await is();
    setNot(r.ok ? "" : hataMetni(r.kod, r.p ?? {}));
    yenile();
  };
  return (
    <section aria-label="Kaynaklar" className="sh-form">
      <h4>Kaynaklar</h4>
      <p className="small muted">{ofis ? (yonetir ? "Kararlar ofisin arama makinesinde durur. Hangi kaynakların yükleneceğini yönetici seçer." : "Kararlar ofisin arama makinesinde durur. Hazır olan kaynaklarda arama yapabilirsiniz.") : "Hangi kararların bu cihazda aranabileceğini siz seçersiniz. Her kaynak ayrı iner; diskte, indirilen boyutun birkaç katı yer tutar."}</p>
      {kaynaklar.map((k) => (
        <div key={k.kaynak} className="btn-row" role="group" aria-label={k.ad}>
          <span><strong>{k.ad}</strong> <span className="small muted">{k.karar.toLocaleString("tr-TR")} karar · {k.yil} · indirme {gb(k.indirme_mb)}</span></span>
          {k.hazir ? (
            <>
              <span className="small">Hazır · {(k.indirilen_karar ?? 0).toLocaleString("tr-TR")} karar{k.disk_mb ? ` · diskte ${gb(k.disk_mb)}` : ""}</span>
              {yonetir ? <button type="button" className="btn ghost sm" onClick={() => void islem(() => plug.kaldir(k.kaynak))}>Kaldır</button> : null}
            </>
          ) : k.is.durum === "iniyor" || k.is.durum === "indeksleniyor" ? (
            <span className="small" role="status">{k.is.durum === "iniyor" ? "İniyor" : "Dizine alınıyor"} · dosya {k.is.dosya ?? 0}/{k.is.toplam ?? "?"}</span>
          ) : (
            <>
              {k.is.durum === "hata" ? <span className="small" role="alert">Olmadı: {k.is.hata}</span> : null}
              {yonetir ? <button type="button" className="btn sm" onClick={() => void islem(() => plug.indir(k.kaynak))}>{k.is.durum === "hata" ? "Yeniden dene" : "İndir"}</button> : <span className="small muted">Yüklü değil</span>}
            </>
          )}
        </div>
      ))}
      {not ? <p className="small" role="alert">{not}</p> : null}
    </section>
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
  const [hata, setHata] = useState("");
  const [q, setQ] = useState("");
  const [mahkeme, setMahkeme] = useState("");
  const [yilBas, setYilBas] = useState("");
  const [yilSon, setYilSon] = useState("");
  const [sonuc, setSonuc] = useState<KararOzeti[] | null>(null);
  const [acik, setAcik] = useState<{ ad: string; metin: string } | null>(null);
  const [aranior, setAraniyor] = useState(false);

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
    const istek: AramaIstegi = { q, limit: 20, ...(mahkeme.trim() ? { mahkeme: mahkeme.trim() } : {}), ...(Number(yilBas) ? { yilBas: Number(yilBas) } : {}), ...(Number(yilSon) ? { yilSon: Number(yilSon) } : {}) };
    const r = await plug.ara(istek);
    setAraniyor(false);
    if (r.ok) {
      setSonuc(r.deger);
      setHata("");
    } else setHata(hataMetni(r.kod, r.p ?? {}));
  }

  async function ac(k: KararOzeti) {
    const r = await plug?.karar(k.kimlik);
    if (r?.ok) setAcik({ ad: `${k.mahkeme || k.kaynak} · ${k.esas} E., ${k.karar} K.`, metin: r.deger.metin });
    else if (r) setHata(hataMetni(r.kod, r.p ?? {}));
  }

  return (
    <section className="card sh">
      <div className="card-h">
        <h3 className="card-t">İçtihat</h3>
        {!verilen && !ofis ? <button type="button" className="btn ghost sm" onClick={() => { ayarYaz(null); setAyar(null); setKaynaklar(null); setSonuc(null); }}>Bağlantıyı değiştir</button> : null}
      </div>
      <div className="card-b">
        {hata ? <p className="small" role="alert">{hata}</p> : null}
        {kaynaklar ? <Kaynaklar plug={plug} kaynaklar={kaynaklar} yenile={() => void yenile()} ofis={ofis} yonetir={!ofis || yonetici} /> : null}
        {kaynaklar && hazirlar.length === 0 ? <p className="small">Aramak için yukarıdan en az bir kaynak indirin.</p> : null}
        {hazirlar.length > 0 ? (
          <form className="sh-form" aria-label="İçtihat ara" onSubmit={(e) => void ara(e)}>
            <p className="small muted">Aramaya müvekkil adı ya da kimlik bilgisi yazmayın; konu kelimeleri yeter. "Tırnak içi" ifade aynen aranır; kelime ekleri hoşgörülür.</p>
            <label className="small" htmlFor="ic-q">Ne arıyorsunuz</label>
            <input id="ic-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} />
            <label className="small" htmlFor="ic-mahkeme">Mahkeme (içinde geçen yazı)</label>
            <input id="ic-mahkeme" className="input" value={mahkeme} onChange={(e) => setMahkeme(e.target.value)} />
            <label className="small" htmlFor="ic-bas">En erken yıl</label>
            <input id="ic-bas" className="input" inputMode="numeric" value={yilBas} onChange={(e) => setYilBas(e.target.value)} />
            <label className="small" htmlFor="ic-son">En geç yıl</label>
            <input id="ic-son" className="input" inputMode="numeric" value={yilSon} onChange={(e) => setYilSon(e.target.value)} />
            <div className="btn-row"><button type="submit" className="btn primary" disabled={aranior || !q.trim()}>Ara</button></div>
          </form>
        ) : null}
        {sonuc ? (
          <ul aria-label="Sonuçlar" className="sh-form">
            {sonuc.length === 0 ? <li>Bu aramayla karar bulunamadı.</li> : sonuc.map((k) => (
              <li key={k.kimlik}>
                <strong>{k.mahkeme || k.kaynak}</strong> · {k.esas} E., {k.karar} K. · {trGun(k.tarih)}
                <div className="small">{k.parca}</div>
                <button type="button" className="btn ghost sm" onClick={() => void ac(k)}>Kararı aç</button>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="small muted">Veri seti kamuya açık kararlardan derlenmiştir; eksik ya da hatalı kayıt olabilir. Bir kararı kullanmadan önce kaynağından doğrulayın.</p>
      </div>
      {acik ? (
        <div className="scrim">
          <div className="cmd" role="dialog" aria-label={acik.ad}>
            <h3>{acik.ad}</h3>
            <pre style={{ whiteSpace: "pre-wrap", maxHeight: "60vh", overflow: "auto" }}>{acik.metin}</pre>
            <div className="btn-row"><button type="button" className="btn" onClick={() => setAcik(null)}>Kapat</button></div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
