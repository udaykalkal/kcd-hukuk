import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { dosyaBul, kapandiMi, durusmaDosya, durusmaSatirlari, durusmaSonra, muvekkilSatirlari, type DosyaTur, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { durumTonu } from "../../../alan/dosya/sorguListe";
import { dosyaOzeti } from "../../../alan/kayit/sorguOzet";
import { sureNolulari } from "../../../alan/kayit/sorgular";
import { bugun } from "../../../cekirdek/tarih";
import { sureGorunum } from "../../../servis/sureGorunum";
import { AsistanKonusma } from "../asistan/AsistanKonusma";
import { BelgePencere } from "../belge/BelgePencere";
import { agentDosyasi, kagitDosyasi } from "../belge/kagitDosya";
import { taslakMetinden, taslaklariDinle, taslaklarDosya, taslaklarOku } from "../belge/taslakDurum";
import { YeniBelge } from "../belge/YeniBelge";
import type { Giris } from "../ayarlar/tercih";
import { useKomut, useOturum } from "../../kancalar";
import { AsamaCubugu } from "./AsamaCubugu";
import { DosyaBilgiler } from "./DosyaBilgiler";
import { DriveListesi, klasorAdresi } from "./DriveListesi";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { IsBlok } from "./IsBlok";
import { NedenFormu } from "./NedenFormu";
import { OzetKart } from "./OzetKart";
import { gorunenMahkeme, gorunenTaraf } from "../../../alan/yazim/sorgular";
import { zamanIso } from "../../../alan/takvim/sorgular";
import { siradakiler } from "./siradaki";
import { SureBlok, sureTablosu } from "./SureBlok";

const YAZMA_KAPALI = "Önce tablolara bağlanın ve kim olduğunuzu seçin.";

const TUR_AD: Record<DosyaTur, string> = {
  dava: "Dava",
  icra: "İcra takibi",
  sorusturma: "Soruşturma",
  arabuluculuk: "Arabuluculuk",
};

const ASAMA: Record<DosyaTur, readonly string[]> = {
  dava: ["Hazırlık", "Dilekçeler", "Yargılama", "Karar", "Kanun yolu süresi", "İstinaf", "Temyiz", "Kesinleşti"],
  icra: ["Takip açıldı", "Tebliğ ve itiraz süresi", "Kesinleşti", "Haciz", "Satış", "Tahsil", "Kapandı"],
  sorusturma: ["Şikâyet", "İfade", "Delil", "KYOK veya İddianame", "İtiraz", "Kapandı"],
  arabuluculuk: ["Başvuru", "Toplantı", "Sonuç", "Son tutanak", "Kapandı"],
};

const KARSI: Record<DosyaTur, string> = {
  dava: "Karşı taraf",
  icra: "Borçlu",
  sorusturma: "Karşı taraf",
  arabuluculuk: "Karşı taraf",
};

const MERCI: Record<DosyaTur, string> = {
  dava: "Mahkeme",
  icra: "İcra dairesi",
  sorusturma: "Savcılık",
  arabuluculuk: "Arabuluculuk bürosu",
};

type Sekme = "belgeler" | "is" | "mali" | "gecmis";

function hucre(satir: Record<string, string>, alan: string): string {
  return satir[alan] ?? "";
}

export function DosyaSayfa({ no, okuma, simdi, giris }: { no: string; okuma: OfisIzgara | null; simdi: Date; giris: Giris }) {
  const bulunan = dosyaBul(okuma, no);
  const [sekme, setSekme] = useState<Sekme>("belgeler");
  const [panel, setPanel] = useState<"bilgi" | "agent" | "belge">("bilgi");
  const [menu, setMenu] = useState(false);
  const [form, setForm] = useState<"kapat" | "ac" | null>(null);
  const o = useOturum();
  const komut = useKomut();
  const menuKutu = useRef<HTMLDivElement>(null);
  const acilirKutu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const kapat = (e: MouseEvent) => {
      if (e.target instanceof Node && (menuKutu.current?.contains(e.target) || acilirKutu.current?.contains(e.target))) return;
      setMenu(false);
    };
    const tus = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("mousedown", kapat);
    document.addEventListener("keydown", tus);
    return () => {
      document.removeEventListener("mousedown", kapat);
      document.removeEventListener("keydown", tus);
    };
  }, [menu]);
  const [yeni, setYeni] = useState(false);
  const [taslakId, setTaslakId] = useState<string | null>(null);
  // the Agent is mounted when first opened and then kept (hidden), so its conversation survives the tab switches
  const [agentAcildi, setAgentAcildi] = useState(false);
  const taslaklar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  if (!bulunan) {
    return (
      <div className="page">
        <div className="empty">
          <h3>Kayıt bulunamadı</h3>
          <p>Bu kayıt no okunan tablolarda yok.</p>
          <a className="btn" href="#dosyalar">Dosyalara dön</a>
        </div>
      </div>
    );
  }
  const { tur, satir } = bulunan;
  const kayit = hucre(satir, "kayit");
  const yazabilir = o.magaza !== null && o.profil !== null;
  const kapali = kapandiMi(hucre(satir, "durum"));
  const asama = hucre(satir, "asama");
  const konu = hucre(satir, "konu") || kayit;
  const muvekkil = muvekkilSatirlari(okuma?.muvekkiller, okuma?.emekli).find((m) => m.ad === hucre(satir, "muvekkil"));
  const sureli = hucre(satir, "sureli");
  const gun = bugun(simdi);
  const durusmalar = durusmaSonra(durusmaDosya(durusmaSatirlari(okuma?.durusmalar, okuma?.emekli), kayit), gun);
  const sureler = sureTablosu(okuma);
  const sira = siradakiler(durusmalar, hucre(satir, "sonraki"), sureNolulari(sureGorunum(sureler, kayit, gun, sureli, null, tur).acik, sureler, kayit), zamanIso(simdi));
  // a hearing whose hour has passed waits for its result; the next thing is the first one that is still ahead
  const bekleyen = sira.find((r) => r.bekliyor);
  const ilk = sira.find((r) => !r.bekliyor);
  const kagit = kagitDosyasi(tur, satir);
  const taslak = taslaklar.find((t) => t.id === taslakId) ?? taslaklarDosya(kayit)[0];
  const yazilanlar = taslaklarDosya(kayit);
  const drive = hucre(satir, "drive");
  const durum = hucre(satir, "durum");
  const bolumler = [
    {
      baslik: "Kayıt",
      alanlar: [
        { etiket: "Kayıt no", deger: kayit, sinif: "num" },
        { etiket: "Konu", deger: hucre(satir, "konu"), alan: "konu" },
        { etiket: "Durum", deger: durum, alan: "durum" },
        { etiket: "Hangi aşamada", deger: asama },
        { etiket: "Süreli iş", deger: sureli },
        { etiket: "Sorumlu", deger: hucre(satir, "sorumlu"), alan: "sorumlu" },
        { etiket: "Büro", deger: hucre(satir, "buro"), alan: "buro" },
        { etiket: "Açılış", deger: hucre(satir, "acilis"), alan: "acilis", sinif: "num" },
        { etiket: "Bağlı dosya", deger: hucre(satir, "bagli") },
        { etiket: "Önceki dosya", deger: hucre(satir, "onceki") },
        { etiket: "Drive", deger: drive, baglanti: true },
      ],
    },
    {
      baslik: "Taraflar",
      alanlar: [
        { etiket: "Müvekkil", deger: hucre(satir, "muvekkil"), alan: "muvekkil" },
        { etiket: "Sıfat", deger: hucre(satir, "sifat"), alan: "sifat" },
        { etiket: KARSI[tur], deger: hucre(satir, "karsi"), alan: "karsi", uzun: true },
      ],
    },
    {
      baslik: MERCI[tur],
      alanlar: [
        { etiket: MERCI[tur], deger: hucre(satir, "merci"), alan: "merci" },
        { etiket: "Esas no", deger: hucre(satir, "esas"), alan: "esas", sinif: "num" },
        { etiket: "Teminat", deger: [hucre(satir, "teminatTur"), hucre(satir, "teminat")].filter(Boolean).join(" · ") },
        { etiket: "Not", deger: hucre(satir, "not"), alan: "not", uzun: true },
      ],
    },
  ];

  return (
    <div className="split dosya-split">
      {form ? (
        <NedenFormu
          baslik={form === "kapat" ? "Dosyayı kapat" : "Dosyayı yeniden aç"}
          dugme={form === "kapat" ? "Kapat" : "Yeniden aç"}
          mesgul={komut.calisiyor}
          onGonder={async (neden) => {
            const y = await (form === "kapat" ? komut.calistir("dosyaKapat", { dosya: kayit, neden }) : komut.calistir("dosyaYenidenAc", { dosya: kayit, neden }));
            return y !== null && y.yanit.durum !== "reddedildi";
          }}
          onKapat={() => setForm(null)}
        />
      ) : null}
      <div className="pane grow dosya-main">
        <div className="dosya-in">
          <div className="dh-row">
            <div className="dh">
              <div className="dh-crumb small muted">
                <a href="#dosyalar">Dosyalar</a>
                <span>{" · "}</span>
                {muvekkil ? <a href={"#dosyalar?m=" + encodeURIComponent(muvekkil.kayit ?? "")}>{gorunenTaraf(hucre(satir, "muvekkil"))}</a> : gorunenTaraf(hucre(satir, "muvekkil"))}
              </div>
              <h2 className="dh-title serif">{konu}</h2>
              <div className="dh-meta">
                <span className="ellipsis-2">{gorunenMahkeme(hucre(satir, "merci"))} · <span className="num">{hucre(satir, "esas")}</span> · <span className="num">{kayit}</span></span>
              </div>
              <div className="dh-chips">
                <span className="chip">{TUR_AD[tur]}</span>
                {hucre(satir, "buro") ? <span className="chip">{hucre(satir, "buro")}</span> : null}
                {durum ? <span className={`dl2-pill dl2-t-${durumTonu(durum)}`}>{durum}</span> : null}
                {hucre(satir, "sorumlu") ? <span className="chip">{hucre(satir, "sorumlu")}</span> : null}
              </div>
              {bekleyen ? <p className="dy-siradaki dl2-s-bekliyor">{bekleyen.ne} · {bekleyen.zaman}</p> : null}
              {ilk ? <p className={`dy-siradaki dl2-s-${ilk.ton}`}>Sıradaki: {ilk.zaman} {ilk.ne}</p> : null}
            </div>
            <div className="dh-tools" ref={menuKutu}>
              {drive ? <a className="btn" href={klasorAdresi(drive)} target="_blank" rel="noopener">Klasörü Drive’da aç</a> : null}
              <button type="button" className="btn" aria-expanded={menu} aria-haspopup="menu" onClick={() => setMenu((v) => !v)}>İşlemler</button>
            </div>
          </div>
          {menu ? (
            <div className="pop open dy-menu" role="menu" ref={acilirKutu}>
              <div className="menu">
                <button type="button" className="mi" disabled={!yazabilir || kapali} title={yazabilir ? undefined : YAZMA_KAPALI} onClick={() => { setMenu(false); setForm("kapat"); }}>Kapat</button>
                <button type="button" className="mi" disabled={!yazabilir || !kapali} title={yazabilir ? undefined : YAZMA_KAPALI} onClick={() => { setMenu(false); setForm("ac"); }}>Yeniden aç</button>
              </div>
            </div>
          ) : null}
          <OzetKart dosyaNo={kayit} klasor={drive} okunan={dosyaOzeti(okuma?.ozetler, kayit, okuma?.emekli)} simdi={simdi} />
          <div className="status dy-durum">
            <AsamaCubugu adimlar={ASAMA[tur]} asama={asama} />
          </div>
          <section className="card next-card" aria-label="Sıradaki">
            <div className="card-h">
              <h3 className="card-t">Sıradaki</h3>
              <span className="grow" />
              <button type="button" className="btn ghost sm" onClick={() => setSekme("is")}>Görev</button>
            </div>
            <div className="card-b">
              {sira.length ? (
                <ul className="rows nx-list">
                  {sira.map((r) => (
                    <li key={r.anahtar} className="row tall nx">
                      <span className={`when num dl2-s-${r.ton}`}>{r.zaman}</span>
                      <span className="main"><span className="t">{r.ne}</span>{r.alt ? <span className="s num">{r.alt}</span> : null}</span>
                      {r.kayit && (r.tur === "durusma" || r.tur === "sure") ? <KayitEylemleri tur={r.tur} kayitNo={r.kayit} baslik={r.ad ?? r.ne} dosya={kayit} simdi={simdi} /> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="empty compact"><p>Yaklaşan duruşma ya da süre yok.</p></div>
              )}
            </div>
          </section>
          <SureBlok dosyaNo={kayit} sureli={sureli} sureler={sureler} simdi={simdi} tur={tur} kapaliBasla />
          <div className="tabs" role="tablist" aria-label="Dosya sekmeleri">
            {([
              ["belgeler", "Belgeler"],
              ["is", "İş"],
              ["mali", "Mali"],
              ["gecmis", "Geçmiş"],
            ] as const).map(([id, ad]) => (
              <button key={id} type="button" className="tab" role="tab" aria-selected={sekme === id} onClick={() => setSekme(id)}>{ad}</button>
            ))}
          </div>
          <div className="tab-body" role="tabpanel">
            {sekme === "belgeler" ? (
              <div>
                <div className="bel-head">
                  <h3 className="card-t">Dosya klasörü</h3>
                  <span className="grow" />
                  <button type="button" className="btn sm" onClick={() => setYeni(true)}>Yeni belge</button>
                </div>
                <DriveListesi klasor={drive} dosya={kayit} />
                <h3 className="card-t dy-alt-baslik">Bu dosyada yazılanlar</h3>
                {yazilanlar.length ? (
                  <ul className="rows">
                    {yazilanlar.map((t) => (
                      <li key={t.id} className="row">
                        <button type="button" className="btn ghost sm" onClick={() => { setTaslakId(t.id); setPanel("belge"); }}>{t.ad}</button>
                        <span className="grow" />
                        <a className="btn sm" href={`#dosyalar?k=${encodeURIComponent(kayit)}&b=${encodeURIComponent(t.id)}`}>Tam sayfa</a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">Bu dosyada henüz yazılmış belge yok.</p>
                )}
              </div>
            ) : null}
            {sekme === "is" ? <IsBlok dosyaNo={kayit} okuma={okuma} simdi={simdi} /> : null}
            {sekme === "mali" ? (
              <div className="stat-row">
                <div className="stat"><span className="eyebrow">Ücret anlaşması</span><span className="v num">—</span></div>
                <div className="stat"><span className="eyebrow">Tahsil edilen ücret</span><span className="v num">—</span></div>
                <div className="stat"><span className="eyebrow">Masraf bakiyesi</span><span className="v num">—</span></div>
              </div>
            ) : null}
            {sekme === "gecmis" ? <div className="empty compact"><p>Geçmiş bu okumada yok. Not ve yazışma hücre yazmaz.</p></div> : null}
          </div>
        </div>
      </div>
      <aside className="dock insp panel dy-yan" aria-label="Dosya paneli">
        <div className="panel-h">
          <span className="seg" role="tablist" aria-label="Panel">
            <button type="button" role="tab" aria-selected={panel === "bilgi"} onClick={() => setPanel("bilgi")}>Bilgiler</button>
            <button type="button" role="tab" aria-selected={panel === "agent"} onClick={() => { setPanel("agent"); setAgentAcildi(true); }}>Agent</button>
            <button type="button" role="tab" aria-selected={panel === "belge"} onClick={() => setPanel("belge")}>Belge</button>
          </span>
        </div>
        {agentAcildi ? (
          <div className="ag-sar" hidden={panel !== "agent"}>
            <AsistanKonusma
              key={kayit}
              giris={giris}
              simdi={simdi}
              dosya={{ kayitNo: kayit, baslik: konu, klasor: drive }}
              onBelgeAc={(baslik, metin) => {
                const t = taslakMetinden(baslik, metin, new Date().toISOString(), o.profil?.kisa ?? "oturum", kayit);
                setTaslakId(t.id);
                setPanel("belge");
              }}
            />
          </div>
        ) : null}
        {panel === "bilgi" ? (
          <DosyaBilgiler no={kayit} bolumler={bolumler} />
        ) : panel === "agent" ? null : taslak ? (
          <BelgePencere taslak={taslak} mode="dock" deneme={giris === "deneme"} simdi={gun} kim="oturum" dosya={agentDosyasi(kagit)} dosyadayiz onKapat={() => setPanel("bilgi")} />
        ) : (
          <div className="panel-b"><div className="empty compact"><p>Bu dosyada taslak yok.</p><button type="button" className="btn sm" onClick={() => setYeni(true)}>Yeni belge</button></div></div>
        )}
      </aside>
      {yeni ? (
        <YeniBelge
          dosya={kagit}
          zaman={gun}
          kim="oturum"
          onKapat={() => setYeni(false)}
          onAc={(id) => {
            setYeni(false);
            setTaslakId(id);
            location.hash = `dosyalar?k=${encodeURIComponent(kayit)}&b=${encodeURIComponent(id)}`;
          }}
        />
      ) : null}
    </div>
  );
}
