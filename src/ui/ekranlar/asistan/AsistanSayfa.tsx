import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { hataMetni } from "../../../cekirdek/hata";
import { asistanIste, type AsistanIs, type AsistanIstegi } from "../../../servis/asistanIste";
import { denemeSor } from "../../../servis/deneme";
import { Ikon } from "../../app/Ikon";
import { useOturum } from "../../kancalar";
import { ModelSecici } from "../ayarlar/ModelSecici";
import { anahtarOku, type Giris } from "../ayarlar/tercih";
import { BelgePencere } from "../belge/BelgePencere";
import { BelgeSecici, type SeciliBelge } from "../belge/BelgeSecici";
import { mesajEkle, sohbetDinle, sohbetOku } from "../belge/sohbetDurum";
import { taslakMetinden, taslaklariDinle, taslaklarOku } from "../belge/taslakDurum";

type Rapor = NonNullable<AsistanIstegi["rapor"]>;

const ISLER: readonly (readonly [AsistanIs, string])[] = [
  ["cevap", "Sor"],
  ["yaz", "Dilekçe ya da belge yaz"],
  ["rapor", "Rapor"],
  ["eksik", "Eksikleri bul"],
  ["arastir", "Belgelerde ara"],
  ["eposta", "Müvekkile e-posta taslağı"],
  ["takvim", "Tarih ve süreleri çıkar"],
];
const RAPORLAR: readonly Rapor[] = ["Durum", "İnceleme", "Karşılaştır", "Kronoloji"];
/** The jobs whose answer is a paper the lawyer may open as a draft. */
const BELGE_ISLERI: readonly AsistanIs[] = ["yaz", "rapor", "eposta"];

const ORNEK: readonly (readonly [string, string, AsistanIs])[] = [
  ["Cevap dilekçesi yaz", "Seçili dosyanın belgelerinden", "yaz"],
  ["Süreleri çıkar", "İşaretlenen evraktan", "takvim"],
  ["Müvekkile not yaz", "Taslak, siz gönderirsiniz", "eposta"],
  ["Eksik belgeyi söyle", "Yalnızca okunan dosyalar", "eksik"],
];

/** What sits under an answer: the scope line, the model, and whether it may become a draft. */
interface Ek {
  metin: string;
  kapsam: string;
  model: string;
  acilabilir: boolean;
  baslik: string;
}

export function Asistan({ giris, simdi }: { giris: Giris; simdi: Date }) {
  const [yazi, setYazi] = useState("");
  const mesaj = useSyncExternalStore(sohbetDinle, sohbetOku, sohbetOku);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  // the answer while it is being written, the seconds waited, and the handle that stops it
  const [akan, setAkan] = useState("");
  const [dusunuyor, setDusunuyor] = useState(false);
  const [gecen, setGecen] = useState(0);
  const durdurucu = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!gonderiliyor) return;
    setGecen(0);
    const t = setInterval(() => setGecen((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [gonderiliyor]);
  const taslaklar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const belge = taslaklar[0];
  const oturum = useOturum();
  const deneme = giris === "deneme";
  const modelli = oturum.modelli;
  const belgeli = oturum.belgeli;
  const acik = deneme || modelli;
  const [is, setIs] = useState<AsistanIs>("cevap");
  const [rapor, setRapor] = useState<Rapor>("Durum");
  const [belgeler, setBelgeler] = useState<readonly SeciliBelge[]>([]);
  const [sablon, setSablon] = useState<SeciliBelge | null>(null);
  const [secici, setSecici] = useState<"belge" | "sablon" | null>(null);
  const [ekler, setEkler] = useState<Readonly<Record<number, Ek>>>({});
  const not = modelli
    ? "Soru gizlilik kapısından geçer: gelir tutarları ve 11 haneli numaralar gitmez. Model sayfaya ve tabloya yazmaz."
    : giris === "agentsiz"
    ? "Bu oturumda model yok. Soru gönderilmez."
    : giris === "deneme"
      ? "Deneme hattı. Dosya, esas, belge, müvekkil adı ve kimlik numarası gitmez."
      : giris === "claude"
        ? "Model, Claude sayfasının hesabı. Dosya sorusu gizlilik kapısından geçince gider."
        : "Anahtar bu bilgisayarda. Dosya ve belge, gizlilik kapısı kurulunca gider.";

  function yanitEkle(metin: string, ek?: Ek) {
    const yer = sohbetOku().length;
    mesajEkle("model", metin, Date.now());
    if (ek) setEkler((e) => ({ ...e, [yer]: ek }));
  }

  async function gonder() {
    const soru = yazi;
    if (!acik || gonderiliyor) return;
    setYazi("");
    setGonderiliyor(true);
    mesajEkle("ben", soru, simdi.getTime());
    try {
      if (modelli) {
        const istek: AsistanIstegi = { is, soru, belgeler, ...(is === "rapor" ? { rapor } : {}), ...(is === "yaz" && sablon ? { sablon } : {}) };
        const kes = new AbortController();
        durdurucu.current = kes;
        let toplanan = "";
        setAkan("");
        setDusunuyor(false);
        const s = await asistanIste(oturum.islem, istek, bugun(simdi), { parca: (p) => { if (!p) { setDusunuyor(true); return; } toplanan += p; setAkan(toplanan); }, sinyal: kes.signal });
        if (s.durum === "red" && s.kod === "claude_durduruldu") {
          // what was written before Durdur is kept as it is, marked unfinished
          yanitEkle(toplanan.trim() ? `${toplanan}\n\n(Durduruldu. Yanıt yarım.)` : "Durduruldu.");
        } else if (s.durum === "yanit") {
          yanitEkle(s.metin, { metin: s.metin, kapsam: s.kapsam, model: s.model, acilabilir: BELGE_ISLERI.includes(is), baslik: soru });
        } else if (s.durum === "okunamadi") {
          yanitEkle(`Şu belgeler okunamadı; istek gönderilmedi: ${s.okunamayan.map((o) => `${o.ad} (${hataMetni(o.kod)})`).join("; ")}`);
        } else {
          yanitEkle(s.kod === "anahtar_red" || s.kod === "anahtar_yok" ? "Model anahtarı yok ya da kabul edilmedi. Ayarlar › Asistan’dan anahtarınızı girin." : hataMetni(s.kod, s.p));
        }
      } else {
        const sonuc = await denemeSor(soru, anahtarOku(), bugun(simdi));
        mesajEkle("model", sonuc.ok ? sonuc.deger : hataMetni(sonuc.kod, sonuc.p), Date.now());
      }
    } finally {
      durdurucu.current = null;
      setAkan("");
      setGonderiliyor(false);
    }
  }

  function belgeOlarakAc(ek: Ek) {
    taslakMetinden(ek.baslik, ek.metin, new Date().toISOString(), oturum.profil?.kisa ?? "oturum");
  }

  return (
    <div className="split as-split">
      <aside className="as-list" aria-label="Sohbetler">
        <div className="as-list-h"><b>Sohbetler</b></div>
        <p className="small faint" style={{ padding: "8px 12px" }}>{mesaj.length ? "Bu oturum" : "Henüz sohbet yok."} Sohbet yalnız bellekte durur. Sayfa yenilenince, çıkışta, kişi değişince ve 30 günden sonra silinir.</p>
      </aside>
      {belge ? (
        <aside className="as-list as-belge" aria-label="Belge penceresi">
          <BelgePencere taslak={belge} mode="dock" deneme={deneme} simdi={bugun(simdi)} kim="oturum" />
        </aside>
      ) : null}
      <div className="pane grow as-main">
        <div className="as-ctx">
          <button type="button" className="chip lg" disabled><Ikon ad="folder" />Bağlam: tüm büro</button>
          {modelli ? <ModelSecici dar /> : null}
          <span className="small faint">{not}</span>
        </div>
        <div className="as-msgs">
          {mesaj.length === 0 ? (
            <div className="as-hello">
              <h2>Ne yapalım?</h2>
              <p className="muted">{not} Model sayfaya yazmaz.</p>
              <div className="ex-grid">
                {ORNEK.map(([t, s, j]) => (
                  <button key={t} type="button" className="ex" disabled={!acik} title={acik ? "Soruyu kutuya yazar. Göndermez." : "Bu açılışta soru gitmez."} onClick={() => { setYazi(t); if (modelli) setIs(j); }}>
                    <span className="t">{t}</span>
                    <span className="s">{s}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="card-b">
              {mesaj.map((m, i) => {
                const ek = ekler[i];
                const burada = ek && ek.metin === m.metin ? ek : null;
                return (
                  <div key={i} className="as2-mesaj">
                    <p className={m.kim === "ben" ? "" : "muted"}>{m.metin}</p>
                    {burada ? (
                      <div className="as2-alt">
                        <span className="as2-kapsam">{burada.kapsam} · {burada.model}</span>
                        {burada.acilabilir ? <button type="button" className="btn sm" onClick={() => belgeOlarakAc(burada)}>Belge olarak aç</button> : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {modelli && gonderiliyor ? (
                <div className="as2-mesaj as2-akan">
                  {akan ? <p className="muted">{akan}</p> : null}
                  <div className="as2-alt">
                    <span className="as2-kapsam"><span role="status">{akan ? "Yazıyor…" : dusunuyor ? "Model düşünüyor…" : "Yanıt bekleniyor…"}</span> {gecen} sn</span>
                    <button type="button" className="btn sm" onClick={() => durdurucu.current?.abort()}>Durdur</button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
        <div className="as-comp">
          {modelli ? (
            <div className="as2-secenek">
              <select className="input" aria-label="İş" value={is} disabled={gonderiliyor} onChange={(e) => setIs(e.target.value as AsistanIs)}>
                {ISLER.map(([k, ad]) => (
                  <option key={k} value={k}>{ad}</option>
                ))}
              </select>
              {is === "rapor" ? (
                <select className="input" aria-label="Rapor türü" value={rapor} disabled={gonderiliyor} onChange={(e) => setRapor(e.target.value as Rapor)}>
                  {RAPORLAR.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              ) : null}
              {belgeli && is === "yaz" ? <button type="button" className="btn sm" disabled={gonderiliyor} onClick={() => setSecici("sablon")}>Şablon seç</button> : null}
            </div>
          ) : null}
          {modelli && belgeli && (belgeler.length > 0 || (is === "yaz" && sablon)) ? (
            <div className="as2-cipler">
              {is === "yaz" && sablon ? (
                <span className="chip">Şablon: {sablon.ad}<button type="button" className="as2-x" aria-label={`Şablonu kaldır: ${sablon.ad}`} onClick={() => setSablon(null)}>×</button></span>
              ) : null}
              {belgeler.map((b) => (
                <span key={b.id} className="chip">{b.ad}<button type="button" className="as2-x" aria-label={`Kaldır: ${b.ad}`} onClick={() => setBelgeler(belgeler.filter((x) => x.id !== b.id))}>×</button></span>
              ))}
            </div>
          ) : null}
          <div className="composer big">
            <label className="sr-only" htmlFor="as-in">Asistana yazın</label>
            <textarea id="as-in" className="textarea" rows={2} placeholder={modelli ? "Sorunuzu yazın" : deneme ? "Deneme sorusu" : "Bu açılışta soru gitmez"} value={yazi} disabled={!acik || gonderiliyor} onChange={(e) => setYazi(e.target.value)} />
            <div className="composer-b">
              {modelli && belgeli ? (
                <button type="button" className="btn ghost sm" disabled={gonderiliyor} onClick={() => setSecici("belge")}><Ikon ad="paperclip" sm />Belge seç</button>
              ) : (
                <button type="button" className="btn ghost icon sm" disabled title="Belge, gizlilik kapısından geçmeden gitmez." aria-label="Dosya ekle"><Ikon ad="paperclip" sm /></button>
              )}
              <span className="grow" />
              <button type="button" className="btn icon send" disabled={!acik || gonderiliyor || !yazi.trim()} aria-label="Gönder" onClick={() => void gonder()}><Ikon ad="send" /></button>
            </div>
          </div>
        </div>
      </div>
      {secici === "belge" ? <BelgeSecici baslik="Okunacak belgeler" secili={belgeler} onDegis={(y) => setBelgeler(y)} onKapat={() => setSecici(null)} /> : null}
      {secici === "sablon" ? <BelgeSecici baslik="Şablon seç" tekli kokRolu="uygulama şablonları" secili={sablon ? [sablon] : []} onDegis={(y) => setSablon(y[0] ?? null)} onKapat={() => setSecici(null)} /> : null}
    </div>
  );
}
