import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { dosyaBul, kapandiMi, durusmaDosya, durusmaSatirlari, durusmaSonra, muvekkilSatirlari, type DosyaTur, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { durusmaGorunen } from "../../../servis/goster";
import { baslikNorm } from "../../../cekirdek/metin";
import { bugun } from "../../../cekirdek/tarih";
import { AgentKutu } from "../belge/AgentKutu";
import { BelgePencere } from "../belge/BelgePencere";
import { agentDosyasi, kagitDosyasi } from "../belge/kagitDosya";
import { taslaklariDinle, taslaklarDosya, taslaklarOku } from "../belge/taslakDurum";
import { YeniBelge } from "../belge/YeniBelge";
import type { Giris } from "../ayarlar/tercih";
import { Ikon } from "../../app/Ikon";
import { kayitSatiri } from "../../kayitDurumu";
import { useKomut, useOturum } from "../../kancalar";
import { IsBlok } from "./IsBlok";
import { DegisimDD } from "./DegisimDD";
import { NedenFormu } from "./NedenFormu";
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
  const yazabilir = o.magaza !== null && o.profil !== null;
  const kapali = kapandiMi(hucre(satir, "durum"));
  const adimlar = ASAMA[tur];
  const asama = hucre(satir, "asama");
  const sira = adimlar.findIndex((ad) => baslikNorm(ad) === baslikNorm(asama));
  const konu = hucre(satir, "konu") || hucre(satir, "kayit");
  const muvekkil = muvekkilSatirlari(okuma?.muvekkiller, okuma?.emekli).find((m) => m.ad === hucre(satir, "muvekkil"));
  const sonraki = hucre(satir, "sonraki");
  const sureli = hucre(satir, "sureli");
  const durusmalar = durusmaSonra(durusmaDosya(durusmaSatirlari(okuma?.durusmalar, okuma?.emekli), hucre(satir, "kayit")), bugun(simdi));
  const kagit = kagitDosyasi(tur, satir);
  const taslak = taslaklar.find((t) => t.id === taslakId) ?? taslaklarDosya(hucre(satir, "kayit"))[0];

  return (
    <div className="split dosya-split">
      {form ? (
        <NedenFormu
          baslik={form === "kapat" ? "Dosyayı kapat" : "Dosyayı yeniden aç"}
          dugme={form === "kapat" ? "Kapat" : "Yeniden aç"}
          mesgul={komut.calisiyor}
          onGonder={async (neden) => {
            const y = await (form === "kapat" ? komut.calistir("dosyaKapat", { dosya: hucre(satir, "kayit"), neden }) : komut.calistir("dosyaYenidenAc", { dosya: hucre(satir, "kayit"), neden }));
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
                {muvekkil ? <a href={"#dosyalar?m=" + encodeURIComponent(muvekkil.kayit ?? "")}>{hucre(satir, "muvekkil")}</a> : hucre(satir, "muvekkil")}
              </div>
              <h2 className="dh-title serif">{konu}</h2>
              <div className="dh-meta">
                <span className="ellipsis-2">{hucre(satir, "merci")} · <span className="num">{hucre(satir, "esas")}</span> · <span className="num">{hucre(satir, "kayit")}</span></span>
              </div>
              <div className="dh-chips">
                <span className="chip">{TUR_AD[tur]}</span>
                {hucre(satir, "buro") ? <span className="chip">{hucre(satir, "buro")}</span> : null}
                {hucre(satir, "durum") ? <span className="chip">{hucre(satir, "durum")}</span> : null}
                {hucre(satir, "sorumlu") ? <span className="chip">{hucre(satir, "sorumlu")}</span> : null}
              </div>
            </div>
            <div className="dh-tools" ref={menuKutu}>
              <button type="button" className="btn" disabled title="Yazma kapalı. Taslak oluşturulmaz.">Müvekkile yaz</button>
              <button type="button" className="btn" aria-expanded={menu} aria-haspopup="menu" onClick={() => setMenu((v) => !v)}>İşlemler</button>
            </div>
          </div>
          {menu ? (
            <div className="pop open" role="menu" ref={acilirKutu} style={{ position: "absolute", right: 24, top: 8, zIndex: 30 }}>
              <div className="menu">
                <button type="button" className="mi" disabled={!yazabilir || kapali} title={yazabilir ? undefined : YAZMA_KAPALI} onClick={() => { setMenu(false); setForm("kapat"); }}>Kapat</button>
                <button type="button" className="mi" disabled={!yazabilir || !kapali} title={yazabilir ? undefined : YAZMA_KAPALI} onClick={() => { setMenu(false); setForm("ac"); }}>Yeniden aç</button>
                {["Türünü değiştir", "Müvekkili değiştir", "Büroyu değiştir"].map((ad) => (
                  <button key={ad} type="button" className="mi" disabled title="Yazma kapali">{ad}</button>
                ))}
                <div className="menu-sep" />
                <button type="button" className="mi" disabled title="Klasör listesi bu okumada yok.">Klasörü Drive’da aç</button>
                <button type="button" className="mi" disabled title="Tablo bu ekrandan açılmaz.">Tabloda aç</button>
              </div>
            </div>
          ) : null}
          <div className="status">
            <ol className="steps" aria-label={asama ? `Durum: ${asama}` : "Durum"}>
              {adimlar.map((ad, i) => (
                <li key={ad} className={sira < 0 ? "step" : i < sira ? "step done" : i === sira ? "step cur" : "step"} aria-current={i === sira ? "step" : undefined}>
                  <span className="mk">{i < sira ? <Ikon ad="check" sm /> : null}</span>
                  <span className="lbl">{ad}</span>
                </li>
              ))}
            </ol>
            <div className="next-act">
              <span className="small muted">Sıradaki adım</span>
              <button type="button" className="btn" disabled title="Yazma kapali">{sureli || "Belge yazılmaz"}</button>
            </div>
          </div>
          <section className="card next-card">
            <div className="card-h">
              <h3 className="card-t">Sıradaki</h3>
              <span className="grow" />
              <button type="button" className="btn ghost sm" disabled title="Yazma kapalı.">Görev</button>
            </div>
            <div className="card-b">
              {durusmalar.length || sonraki || sureli ? (
                <ul className="rows nx-list">
                  {durusmalar.map((d) => (
                    <li key={d.kayit || d.tarih} className="row tall nx">
                      <span className="when num">{d.tarih} {d.saat}</span>
                      <span className="main"><span className="t">{d.mahkeme || "Duruşma"}</span><span className="s num">{[d.esas, durusmaGorunen(d)].filter(Boolean).join(" · ")}</span></span>
                    </li>
                  ))}
                  {sonraki && durusmalar.length === 0 ? <li className="row tall nx"><span className="when num">{sonraki}</span><span className="main"><span className="t">Sonraki tarih</span></span></li> : null}
                  {sureli ? <li className="row tall nx"><span className="main"><span className="t">{sureli}</span><span className="s">Süreli iş</span></span></li> : null}
                </ul>
              ) : (
                <div className="empty compact"><p>Yaklaşan duruşma, süre ya da görev yok.</p></div>
              )}
            </div>
          </section>
          <SureBlok dosyaNo={hucre(satir, "kayit")} sureli={sureli} sureler={sureTablosu(okuma)} simdi={simdi} tur={tur} />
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
                  <span className="small">{hucre(satir, "drive") || "Drive klasörü bu satırda boş."}</span>
                  <span className="grow" />
                  <span className="small">{kayitSatiri({ tur: "kapali" })}</span>
                  <button type="button" className="btn ghost sm" disabled title="Yazma kapalı. Dosya yüklenmez.">Belge yükle</button>
                  <button type="button" className="btn sm" onClick={() => setYeni(true)}>Yeni belge</button>
                </div>
                {taslaklarDosya(hucre(satir, "kayit")).length ? (
                  <ul className="rows">
                    {taslaklarDosya(hucre(satir, "kayit")).map((t) => (
                      <li key={t.id} className="row">
                        <button type="button" className="btn ghost sm" onClick={() => { setTaslakId(t.id); setPanel("belge"); }}>{t.ad}</button>
                        <span className="chip">{kayitSatiri({ tur: "kapali" })}</span>
                        <a className="btn sm" href={`#dosyalar?k=${encodeURIComponent(hucre(satir, "kayit"))}&b=${encodeURIComponent(t.id)}`}>Tam sayfa</a>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="empty compact"><p>Klasördeki belgeler bu okumada listelenmedi. İşaretlenmeyen belge modele gitmez.</p></div>
              </div>
            ) : null}
            {sekme === "is" ? <IsBlok dosyaNo={hucre(satir, "kayit")} okuma={okuma} /> : null}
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
      <aside className="dock insp panel" style={{ width: 380 }} aria-label="Dosya paneli">
        <div className="panel-h">
          <span className="seg" role="tablist" aria-label="Panel">
            <button type="button" role="tab" aria-selected={panel === "bilgi"} onClick={() => setPanel("bilgi")}>Bilgiler</button>
            <button type="button" role="tab" aria-selected={panel === "agent"} onClick={() => setPanel("agent")}>Agent</button>
            <button type="button" role="tab" aria-selected={panel === "belge"} onClick={() => setPanel("belge")}>Belge</button>
          </span>
        </div>
        {panel === "bilgi" ? (
          <div className="panel-b insp-b">
            <section className="insp-sec">
              <h3 className="insp-t">Kayıt</h3>
              <dl className="kv">
                <dt>Kayıt no</dt><dd className="num">{hucre(satir, "kayit")}</dd>
                <dt>Konu</dt><DegisimDD no={hucre(satir, "kayit")} alan="konu">{hucre(satir, "konu")}</DegisimDD>
                <dt>Durum</dt><DegisimDD no={hucre(satir, "kayit")} alan="durum">{hucre(satir, "durum")}</DegisimDD>
                <dt>Hangi aşamada</dt><dd>{asama}</dd>
                <dt>Süreli iş</dt><dd>{sureli}</dd>
                <dt>Sorumlu</dt><DegisimDD no={hucre(satir, "kayit")} alan="sorumlu">{hucre(satir, "sorumlu")}</DegisimDD>
                <dt>Büro</dt><DegisimDD no={hucre(satir, "kayit")} alan="buro">{hucre(satir, "buro")}</DegisimDD>
                <dt>Açılış</dt><DegisimDD no={hucre(satir, "kayit")} alan="acilis" sinif="num">{hucre(satir, "acilis")}</DegisimDD>
                <dt>Bağlı dosya</dt><dd>{hucre(satir, "bagli")}</dd>
                <dt>Önceki dosya</dt><dd>{hucre(satir, "onceki")}</dd>
                <dt>Drive klasörü</dt><dd>{hucre(satir, "drive")}</dd>
              </dl>
            </section>
            <section className="insp-sec">
              <h3 className="insp-t">Taraflar</h3>
              <dl className="kv">
                <dt>Müvekkil</dt><DegisimDD no={hucre(satir, "kayit")} alan="muvekkil">{hucre(satir, "muvekkil")}</DegisimDD>
                <dt>Sıfat</dt><DegisimDD no={hucre(satir, "kayit")} alan="sifat">{hucre(satir, "sifat")}</DegisimDD>
                <dt>{KARSI[tur]}</dt><DegisimDD no={hucre(satir, "kayit")} alan="karsi">{hucre(satir, "karsi")}</DegisimDD>
              </dl>
            </section>
            <section className="insp-sec">
              <h3 className="insp-t">{MERCI[tur]}</h3>
              <dl className="kv">
                <dt>{MERCI[tur]}</dt><DegisimDD no={hucre(satir, "kayit")} alan="merci">{hucre(satir, "merci")}</DegisimDD>
                <dt>Esas no</dt><DegisimDD no={hucre(satir, "kayit")} alan="esas" sinif="num">{hucre(satir, "esas")}</DegisimDD>
                <dt>Teminat</dt><dd>{[hucre(satir, "teminatTur"), hucre(satir, "teminat")].filter(Boolean).join(" · ")}</dd>
                <dt>Not</dt><DegisimDD no={hucre(satir, "kayit")} alan="not">{hucre(satir, "not")}</DegisimDD>
              </dl>
            </section>
          </div>
        ) : panel === "agent" ? (
          <div className="panel-b">
            <p className="small muted">
              {giris === "deneme"
                ? "Bu dosya deneme hattına gitmez. Deneme sorusu dosyasız Asistan’da sorulur."
                : "İşaretlenmeyen belge gitmez. İstek hazırlanır ve ağ çağrısı yapılmaz."}
            </p>
            <AgentKutu deneme={giris === "deneme"} simdi={bugun(simdi)} kim="oturum" dosya={agentDosyasi(kagit)} />
          </div>
        ) : taslak ? (
          <BelgePencere taslak={taslak} mode="dock" deneme={giris === "deneme"} simdi={bugun(simdi)} kim="oturum" dosya={agentDosyasi(kagit)} onKapat={() => setPanel("bilgi")} />
        ) : (
          <div className="panel-b"><div className="empty compact"><p>Bu dosyada taslak yok.</p><button type="button" className="btn sm" onClick={() => setYeni(true)}>Yeni belge</button></div></div>
        )}
      </aside>
      {yeni ? (
        <YeniBelge
          dosya={kagit}
          zaman={bugun(simdi)}
          kim="oturum"
          onKapat={() => setYeni(false)}
          onAc={(id) => {
            setYeni(false);
            setTaslakId(id);
            location.hash = `dosyalar?k=${encodeURIComponent(hucre(satir, "kayit"))}&b=${encodeURIComponent(id)}`;
          }}
        />
      ) : null}
    </div>
  );
}
