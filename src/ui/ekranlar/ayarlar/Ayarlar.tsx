import { useOturum } from "../../kancalar";
import { BaglanPaneli } from "../baglan/Baglan";
import { BekleyenPaneli } from "../baglan/Bekleyen";
import { DuzenPaneli } from "../baglan/Duzen";
import { BuroEkip } from "./BuroEkip";
import { Denetim } from "./Denetim";
import { useEffect, useState, type ReactNode } from "react";
import type { AnahtarDurumu, ModelSecenekleri } from "../../../oturum/oturum";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { hataMetni } from "../../../cekirdek/hata";
import { taslaklariTemizle } from "../belge/taslakDurum";
import { apiEkle, profilGuncelle, profilleriYukle, type AyarSayfa, type Hat, type Profil, type Tercih } from "./tercih";

const MENU: { id: AyarSayfa; ad: string; ikon: IkonAd }[] = [
  { id: "ben", ad: "Ben", ikon: "user" },
  { id: "buro", ad: "Büro ve ekip", ikon: "users" },
  { id: "asistan", ad: "Asistan", ikon: "spark" },
  { id: "baglanti", ad: "Bağlantı ve durum", ikon: "signal" },
];

const ISLER = [
  ["Tablolar", "Altı ofis tablosu"],
  ["Drive", "Müvekkil ve dosya klasörleri"],
  ["Takvim", "Duruşma takvimi"],
  ["E-posta", "Taslak; gönderim sizde"],
  ["Yapay zeka", "Bu bilgisayarın anahtarı"],
  ["İçtihat", "Arama servisi henüz yok"],
];

const TABLOLAR = ["Dosya listesi", "Müvekkil listesi", "Duruşma listesi", "Gelir tablosu", "Masraf listesi", "Uygulama kayıtları"];

function Grup({ baslik, children, eylem }: { baslik: string; children: ReactNode; eylem?: ReactNode }) {
  return (
    <section className="set-group">
      <div className="set-gh">
        <h3 className="card-t">{baslik}</h3>
        <span className="grow" />
        {eylem}
      </div>
      <div className="card set-card">{children}</div>
    </section>
  );
}

function Satir({ ad, aciklama, children }: { ad: string; aciklama?: string; children?: ReactNode }) {
  return (
    <div className="set-row">
      <div className="set-l">
        <div className="set-lt">
          <div className="set-label">{ad}</div>
          {aciklama ? <div className="set-desc">{aciklama}</div> : null}
        </div>
      </div>
      <div className="set-c">{children}</div>
    </div>
  );
}

export function Ayarlar({
  tercih,
  anahtarVar,
  claude = false,
  onTercih,
  onAnahtar,
  tablolarOkundu = false,
}: {
  tercih: Tercih;
  anahtarVar: boolean;
  claude?: boolean;
  onTercih: (sonraki: Tercih) => void;
  onAnahtar: (varMi: boolean) => void;
  tablolarOkundu?: boolean;
}) {
  const kimlikli = useOturum().kimlikli;
  const sayfa = MENU.find((m) => m.id === tercih.sayfa) ?? MENU[0];

  return (
    <div className="page ayar">
      <nav className="set-nav" aria-label="Ayarlar sayfaları">
        {MENU.map((m) => (
          <button key={m.id} type="button" className="set-item" aria-current={tercih.sayfa === m.id ? "page" : undefined} onClick={() => onTercih({ ...tercih, sayfa: m.id })}>
            <Ikon ad={m.ikon} />
            <span>{m.ad}</span>
          </button>
        ))}
      </nav>
      <div className="set-body">
        <h2 className="page-title">{sayfa?.ad}</h2>
        {tercih.sayfa === "ben" ? <Ben tercih={tercih} onTercih={onTercih} /> : null}
        {tercih.sayfa === "buro" ? <BuroEkip /> : null}
        {tercih.sayfa === "asistan" ? (
          kimlikli ? <Anahtarim /> : <Zeka tercih={tercih} claude={claude} onTercih={onTercih} onAnahtar={onAnahtar} />
        ) : null}
        {tercih.sayfa === "baglanti" ? <Baglanti anahtarVar={anahtarVar} tablolarOkundu={tablolarOkundu} /> : null}
      </div>
    </div>
  );
}

const EFOR_ADI: Record<string, string> = { low: "Düşük", medium: "Orta", high: "Yüksek", xhigh: "Çok yüksek", max: "En yüksek" };

/**
 * The two dropdowns a person may change whenever they like: which model answers, and with how much effort. The models
 * are the ones their key's provider lists. The choice is kept on this device and used from the next question on.
 */
export function ModelSecici({ dar = false, tazele = 0 }: { dar?: boolean; tazele?: number }) {
  const oturum = useOturum();
  const [sec, setSec] = useState<ModelSecenekleri | null>(null);
  const [ileti, setIleti] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const secim = oturum.modelSecimi;

  useEffect(() => {
    let iptal = false;
    void oturum.islem.modelSecenekleri().then((s) => {
      if (iptal) return;
      setSec(s.ok ? s.deger : null);
      setIleti(s.ok ? "" : s.kod === "anahtar_yok" ? "Henüz anahtar yok." : hataMetni(s.kod, s.p));
    });
    return () => {
      iptal = true;
    };
    // read when the panel opens and again after a key was saved or removed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tazele]);

  async function dene() {
    if (mesgul) return;
    setMesgul(true);
    setIleti("Deneniyor…");
    const s = await oturum.islem.anahtarDene();
    setMesgul(false);
    setIleti(s.ok ? `Çalışıyor${s.deger.model ? ` · ${s.deger.model}` : ""}` : `Çalışmadı. ${hataMetni(s.kod, s.p)}`);
  }

  if (!sec) return dar ? null : <p role="status" className="small faint" style={{ padding: "8px 12px" }}>{ileti || "Modeller okunuyor…"}</p>;
  const etkin = secim.model || sec.varsayilan;
  const liste = etkin && !sec.modeller.includes(etkin) ? [etkin, ...sec.modeller] : sec.modeller;
  const model = liste.length ? (
    <select className="input" aria-label="Model" value={etkin} onChange={(e) => void oturum.islem.modelSecimiYaz({ model: e.target.value })}>
      {etkin ? null : <option value="">Model seçin</option>}
      {liste.map((m) => <option key={m} value={m}>{m}</option>)}
    </select>
  ) : (
    <input className="input" aria-label="Model" placeholder="Model adını yazın" value={secim.model} onChange={(e) => void oturum.islem.modelSecimiYaz({ model: e.target.value })} />
  );
  const efor = (
    <select className="input" aria-label="Efor" value={secim.efor} onChange={(e) => void oturum.islem.modelSecimiYaz({ efor: e.target.value })}>
      <option value="">Efor: en yüksek (varsayılan)</option>
      {sec.eforlar.map((x) => <option key={x} value={x}>{`Efor: ${EFOR_ADI[x] ?? x}`}</option>)}
    </select>
  );
  if (dar) return <span className="model-sec" style={{ display: "inline-flex", gap: 6 }}>{model}{efor}</span>;
  return (
    <>
      <div className="set-row stack">
        <div className="set-l">
          <div className="set-lt">
            <div className="set-label">Model ve efor</div>
            <div className="set-desc">Modeller anahtarın sağlayıcısından okunur. Seçim bu cihazda durur; istediğiniz an değiştirin. Efor her modelde yoktur; olmayan modelde yok sayılır.</div>
          </div>
        </div>
        <div className="set-c">
          {model}
          {efor}
          <button type="button" className="btn" disabled={mesgul} onClick={() => void dene()}>Dene</button>
        </div>
      </div>
      {ileti ? <p role="status" className="small" style={{ padding: "8px 12px" }}>{ileti}</p> : null}
    </>
  );
}

/**
 * The model key of the person, and the office's (owners only), kept at the host. Any provider: the person picks it from
 * the list or lets the key speak for itself. A key is typed once and never shown again: the screen knows only the
 * provider, the last four characters and the day it was saved.
 */
export function Anahtarim() {
  const oturum = useOturum();
  const [durum, setDurum] = useState<AnahtarDurumu | null>(null);
  const [alan, setAlan] = useState({ kendi: "", ofis: "" });
  const [sag, setSag] = useState({ kendi: "", ofis: "" });
  const [taban, setTaban] = useState("");
  const [ileti, setIleti] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [tazele, setTazele] = useState(0);

  async function yukle() {
    const s = await oturum.islem.anahtarDurumu();
    if (s.ok) setDurum(s.deger);
    else setIleti(hataMetni(s.kod, s.p));
  }
  useEffect(() => {
    void yukle();
    // read once when the panel opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function kaydet(kapsam: "kendi" | "ofis") {
    const deger = alan[kapsam];
    if (!deger.trim() || mesgul) return;
    setMesgul(true);
    const s = await oturum.islem.anahtarKoy(deger, kapsam, { ...(sag[kapsam] ? { saglayici: sag[kapsam] } : {}), ...(sag[kapsam] === "diger" && taban.trim() ? { taban: taban.trim() } : {}) });
    setMesgul(false);
    if (!s.ok) {
      setIleti(`Kaydedilmedi. ${hataMetni(s.kod, s.p)}`);
      return;
    }
    setAlan({ ...alan, [kapsam]: "" });
    setIleti("Kaydedildi. Anahtar bir daha gösterilmez. Şimdi modeli seçin ve “Dene”ye basın.");
    await oturum.islem.modelSecimiYaz({ model: "" });
    await yukle();
    setTazele((n) => n + 1);
  }

  async function kaldir(kapsam: "kendi" | "ofis") {
    if (mesgul) return;
    setMesgul(true);
    const s = await oturum.islem.anahtarSil(kapsam);
    setMesgul(false);
    setIleti(s.ok ? "Kaldırıldı." : `Kaldırılmadı. ${hataMetni(s.kod, s.p)}`);
    await oturum.islem.modelSecimiYaz({ model: "" });
    await yukle();
    setTazele((n) => n + 1);
  }

  const adi = (id: string) => durum?.saglayicilar.find((x) => x.id === id)?.ad ?? id;
  const ozet = (o: AnahtarDurumu["kendi"], yok: string) => (o ? `Kayıtlı · ${adi(o.saglayici)} · sonu …${o.son4} · ${o.tarih}` : yok);
  const satir = (kapsam: "kendi" | "ofis", ad: string, etiket: string) => (
    <div className="set-c">
      <select className="input" aria-label={`${ad} sağlayıcısı`} value={sag[kapsam]} onChange={(e) => setSag({ ...sag, [kapsam]: e.target.value })}>
        <option value="">Sağlayıcı: anahtardan tanı</option>
        {(durum?.saglayicilar ?? []).filter((x) => x.id !== "diger" || durum?.yonetici).map((x) => <option key={x.id} value={x.id}>{x.ad}</option>)}
      </select>
      <input className="input" type="password" autoComplete="off" aria-label={ad} placeholder={etiket} value={alan[kapsam]} onChange={(e) => setAlan({ ...alan, [kapsam]: e.target.value })} />
      {sag[kapsam] === "diger" ? <input className="input" aria-label="Sağlayıcı adresi" placeholder="https://…/v1" value={taban} onChange={(e) => setTaban(e.target.value)} /> : null}
      <button type="button" className="btn primary" disabled={mesgul || !alan[kapsam].trim()} onClick={() => void kaydet(kapsam)}>Kaydet</button>
      <button type="button" className="btn ghost" disabled={mesgul || !durum?.[kapsam]} onClick={() => void kaldir(kapsam)}>Kaldır</button>
    </div>
  );
  return (
    <Grup baslik="Model anahtarı">
      <div className="set-row stack">
        <div className="set-l">
          <div className="set-lt">
            <div className="set-label">Anahtarım</div>
            <div className="set-desc">{ozet(durum?.kendi ?? null, "Yok. Ofis anahtarı varsa o kullanılır.")}</div>
          </div>
        </div>
        {satir("kendi", "Anahtarım", "Yeni anahtarı yapıştırın")}
      </div>
      <div className="set-row stack">
        <div className="set-l">
          <div className="set-lt">
            <div className="set-label">Ofis anahtarı</div>
            <div className="set-desc">{ozet(durum?.ofis ?? null, "Yok.")} {durum?.yonetici ? "Kendi anahtarı olmayan herkes bunu kullanır." : "Yönetici belirler."}</div>
          </div>
        </div>
        {durum?.yonetici ? satir("ofis", "Ofis anahtarı", "Ofis anahtarını yapıştırın") : null}
      </div>
      <ModelSecici tazele={tazele} />
      <Satir ad="Nerede durur" aciklama="Anahtar ofisin Google Cloud kasasında durur; bu cihazda ve tablolarda durmaz. Yalnız siz soru sorduğunuzda kullanılır. Sorunuz, seçtiğiniz sağlayıcıya gider." />
      {ileti ? <p role="status" className="small" style={{ padding: "8px 12px" }}>{ileti}</p> : null}
    </Grup>
  );
}

function Ben({ tercih, onTercih }: { tercih: Tercih; onTercih: (t: Tercih) => void }) {
  const oturum = useOturum();
  const temalar = [
    ["acik", "Açık", "sun"],
    ["koyu", "Koyu", "moon"],
    ["sistem", "Sistem", "monitor"],
  ] as const;
  return (
    <>
      <Grup baslik="Profil">
        <Satir ad="Bu bilgisayar" aciklama="Ad, tablolar bağlanınca ekip satırından gelir">
          <button type="button" className="btn" disabled title="Ad tablodan okunur. Bu ekran yazmaz.">Profili değiştir</button>
        </Satir>
        <Satir ad="Hesap" aciklama={oturum.kimlikli ? `${oturum.profil?.eposta ?? "Google hesabı"} · Google ile giriş` : tercih.kisi ? `${tercih.kisi} e-posta ve şifre ile açık. PIN sorulmaz.` : "Giriş e-posta ve şifredir. PIN sorulmaz."}>
          <button type="button" className="btn ghost" onClick={() => { void oturum.islem.cikisYap().then((tamam) => { if (!tamam) return; taslaklariTemizle(); onTercih({ ...tercih, giris: "sor", kisi: "" }); if (oturum.cikisAdresi) location.assign(oturum.cikisAdresi); }); }}>Çıkış</button>
        </Satir>
      </Grup>
      <Grup baslik="Görünüm">
        <Satir ad="Tema" aciklama="Sistem, cihazın açık veya koyu ayarını izler">
          <div className="seg" role="group" aria-label="Tema">
            {temalar.map(([id, ad, ikon]) => (
              <button key={id} type="button" aria-pressed={tercih.tema === id} onClick={() => onTercih({ ...tercih, tema: id })}>
                <Ikon ad={ikon} sm />
                {ad}
              </button>
            ))}
          </div>
        </Satir>
        <Satir ad="Kilit" aciklama={`Ekran ${tercih.kilit} dakika sonra kapanır. Büro bağlanınca ofisin süresi bunu değiştirir.`}>
          <div className="seg">
            {[5, 15, 60].map((n) => (
              <button key={n} type="button" aria-pressed={tercih.kilit === n} onClick={() => onTercih({ ...tercih, kilit: n })}>
                {n} dk
              </button>
            ))}
          </div>
        </Satir>
      </Grup>
    </>
  );
}

function Zeka({
  tercih,
  claude,
  onTercih,
  onAnahtar,
}: {
  tercih: Tercih;
  claude: boolean;
  onTercih: (t: Tercih) => void;
  onAnahtar: (varMi: boolean) => void;
}) {
  const [ad, setAd] = useState("");
  const [anahtar, setAnahtar] = useState("");
  const [deneme, setDeneme] = useState(false);
  const [uyari, setUyari] = useState("");
  const profil: Profil | undefined = tercih.kisi ? profilleriYukle().find((p) => p.id === tercih.kisi) : undefined;
  const hat: Hat = deneme ? "deneme" : "ofis";

  function sec(giris: Tercih["giris"], saglayici: string) {
    onTercih({ ...tercih, giris, saglayici });
  }

  function ekle() {
    if (!profil) {
      setUyari("Önce hesapla giriş yapın.");
      return;
    }
    const sonuc = apiEkle(profil, ad, anahtar, hat);
    if (!sonuc.ok) {
      setUyari(hataMetni(sonuc.kod, sonuc.p));
      return;
    }
    profilGuncelle(sonuc.deger);
    setAnahtar("");
    setUyari("");
    onAnahtar(true);
    onTercih({ ...tercih, saglayici: sonuc.deger.apiler.at(-1)?.saglayici ?? ad.trim(), giris: hat === "deneme" ? "deneme" : "anahtar" });
  }

  return (
    <Grup baslik="Model">
      <Satir ad="Bu kişi" aciklama={profil ? profil.id : "Hesap açık değil. Anahtar bir kişiye yazılır."} />
      <Satir ad="Çalışan model" aciklama={claude ? "Bu sayfa Claude içinde açık. Model, Claude’un hesabıdır." : "Claude sayfası, bu dosya Claude içinde açılınca seçilir. Bu pencereden Claude başlatılmaz."}>
        <div className="seg" role="group" aria-label="Çalışan model">
          <button type="button" aria-pressed={tercih.giris === "agentsiz"} onClick={() => sec("agentsiz", tercih.saglayici)}>Yok</button>
          <button type="button" aria-pressed={tercih.giris === "claude"} disabled={!claude} title={claude ? "Claude’un hesabı" : "Bu pencere Claude içinde değil."} onClick={() => sec("claude", "claude")}>Claude sayfası</button>
          {profil?.apiler.map((a) => (
            <button key={`${a.hat}-${a.saglayici}`} type="button" aria-pressed={(a.hat === "deneme" ? tercih.giris === "deneme" : tercih.giris === "anahtar") && tercih.saglayici === a.saglayici} onClick={() => sec(a.hat === "deneme" ? "deneme" : "anahtar", a.saglayici)}>
              {a.saglayici}{a.hat === "deneme" ? " · deneme" : ""}
            </button>
          ))}
        </div>
      </Satir>
      <div className="set-row stack">
        <div className="set-l">
          <div className="set-lt">
            <div className="set-label">Yeni anahtar</div>
            <div className="set-desc">Sağlayıcı herhangi bir ad. {uyari}</div>
          </div>
        </div>
        <div className="set-c">
          <input className="input" aria-label="Sağlayıcı" placeholder="Sağlayıcı" value={ad} onChange={(e) => setAd(e.target.value)} />
          <input className="input" type="password" autoComplete="off" aria-label="Anahtar" placeholder="Anahtar" value={anahtar} onChange={(e) => setAnahtar(e.target.value)} />
        </div>
      </div>
      <Satir ad="Deneme" aciklama="İşaretli anahtara müvekkil metni gitmez.">
        <button type="button" className="btn" aria-pressed={deneme} onClick={() => setDeneme((v) => !v)}>{deneme ? "Deneme" : "Büro hattı"}</button>
        <button type="button" className="btn primary" onClick={ekle}>Ekle</button>
      </Satir>
    </Grup>
  );
}

function Baglanti({ anahtarVar, tablolarOkundu }: { anahtarVar: boolean; tablolarOkundu: boolean }) {
  return (
    <>
      <BaglanPaneli />
      <BekleyenPaneli simdi={() => Date.now()} />
      <DuzenPaneli />
      <Denetim />
      <Grup baslik="Bağlantılar">
        {ISLER.map(([ad, aciklama]) => (
          <div className="set-row" key={ad}>
            <div className="set-l">
              <span className={(ad === "Tablolar" && tablolarOkundu) || (ad === "Yapay zeka" && anahtarVar) ? "light" : "light bad"} aria-hidden="true" />
              <div className="set-lt">
                <div className="set-label">{ad}</div>
                <div className="set-desc">{aciklama}</div>
              </div>
            </div>
            <div className="set-c">
              <span className="set-status">{ad === "Tablolar" && tablolarOkundu ? "Okundu" : ad === "Yapay zeka" && anahtarVar ? "Anahtar bu bilgisayarda" : "Bağlı değil"}</span>
            </div>
          </div>
        ))}
      </Grup>
      <Grup baslik="Klasörler">
        <Satir ad="KCD" aciklama="Bu büro. Bütün tablolar ve yeni dosyalar burada.">
          <span className="set-status">Yazılır</span>
        </Satir>
        <Satir ad="AYH" aciklama="Yüceaktaş Hukuk. Okunur. Drive yazmaya izin verse de program yazmaz.">
          <span className="set-status">Salt okunur</span>
        </Satir>
      </Grup>
      <Grup baslik="Tablolar">
        {TABLOLAR.map((ad) => (
          <Satir key={ad} ad={ad} aciklama="Son kontrol yok">
            <button type="button" className="btn ghost sm" disabled title="Tablo bu ekrandan açılmaz."><Ikon ad="table" sm />Tabloda aç</button>
          </Satir>
        ))}
        <div className="set-note">Altı tablo KCD içindeki ofis tablolarında. AYH klasörüne yazılmaz. Program henüz bir hücre yazmaz.</div>
      </Grup>
    </>
  );
}
