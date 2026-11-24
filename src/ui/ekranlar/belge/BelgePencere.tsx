import { useState } from "react";
import { alanUygula, alanlar, gonderildiIsaretle, KANALLAR, oneriKoy, oneriSil, uygula, type Kanal, type Taslak } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import { ekranKaydi, kayitSatiri } from "../../kayitDurumu";
import { disaAktar } from "../../../servis/disaAktar";
import { belgeyiDriveKaydet } from "../../../servis/belgeDrive";
import { useOturumOpsiyonel } from "../../kancalar";
import { AgentKutu } from "./AgentKutu";
import { taslakSil, taslakYaz } from "./taslakDurum";

const YAZMA = "Yazma kapalı. Kopya üzerinde revizyon kontrolü doğrulanmadan dosya kaydedilmez.";

const SEKME = ["kontrol", "kaynak", "alan", "surum", "ictihat"] as const;
type Sekme = (typeof SEKME)[number] | "paper";
const SEKME_AD: Record<Exclude<Sekme, "paper">, string> = {
  kontrol: "Kontrol",
  kaynak: "Kaynaklar",
  alan: "Alanlar",
  surum: "Sürümler",
  ictihat: "İçtihat",
};

function parcala(metin: string) {
  return metin.split(/(\[DOLDURULACAK:[^\]]+\])/g).map((p, i) => (
    p.startsWith("[DOLDURULACAK:") ? <mark key={i} className="gap">{p}</mark> : <span key={i}>{p}</span>
  ));
}

function tr(iso: string): string {
  const [y, a, g] = iso.split("-");
  return y && a && g ? `${g}.${a}.${y}` : iso;
}

export function BelgePencere({
  taslak,
  mode,
  deneme,
  simdi,
  kim,
  dosya,
  onKapat,
}: {
  taslak: Taslak;
  mode: "dock" | "page";
  deneme: boolean;
  simdi: string;
  kim: string;
  dosya?: { kayitNo?: string; muvekkil?: string; tur?: string; karsi?: string; mahkeme?: string; esas?: string; konu?: string };
  onKapat?: () => void;
}) {
  const [gorunum, setGorunum] = useState<Sekme>(mode === "dock" ? "paper" : "kontrol");
  const [alan, setAlan] = useState<Record<string, string>>({});
  const [kanal, setKanal] = useState<Kanal>(KANALLAR[0]);
  const [tarih, setTarih] = useState(tr(simdi));
  const [gonder, setGonder] = useState(false);
  const [uyari, setUyari] = useState("");
  const [oneriYazi, setOneriYazi] = useState("");
  const [klasor, setKlasor] = useState("");
  const oturum = useOturumOpsiyonel();
  const [driveDurum, setDriveDurum] = useState("");
  const baglandi = oturum?.magaza != null && oturum.profil != null;
  const bosluklar = alanlar(taslak);
  const kayit = kayitSatiri(ekranKaydi(klasor));
  const panel = mode === "page" ? (gorunum === "paper" ? "kontrol" : gorunum) : gorunum;

  function yaz(sonraki: Taslak) {
    taslakYaz(sonraki);
  }

  const paragraflar = taslak.paragraflar.map((p) => ({ metin: p.metin }));

  /** Word on this computer: a download, nothing is written to a sheet. */
  function wordIndir() {
    const r = disaAktar(paragraflar, "docx");
    if (!r.ok) {
      setUyari(hataMetni(r.kod, r.p ?? {}));
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([new Uint8Array(r.deger)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
    a.download = `${taslak.ad}.docx`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function driveKaydet() {
    if (!oturum) return;
    const drive = await oturum.islem.drive();
    if (!drive) {
      setDriveDurum("Drive bağlı değil. Belge bu cihazda duruyor.");
      return;
    }
    const r = await belgeyiDriveKaydet({ drive, oturum: oturum.islem, paragraflar, bicim: "docx", baslik: taslak.ad, surum: 1, tarih: simdi, ...(taslak.dosyaNo ? { dosya: taslak.dosyaNo } : {}), ...(dosya?.muvekkil ? { muvekkil: dosya.muvekkil } : {}), ...(dosya?.esas ? { esas: dosya.esas } : {}) });
    setDriveDurum(r.ok ? `Drive'a kaydedildi: ${r.deger.ad}` : `Kaydedilmedi. ${hataMetni(r.kod, r.p ?? {})} Belge bu cihazda duruyor, yeniden deneyin.`);
  }

  function isaretle() {
    const sonuc = gonderildiIsaretle(taslak, kanal, tarih, simdi, kim);
    if (!sonuc.ok) {
      setUyari(hataMetni(sonuc.kod, sonuc.p ?? {}));
      return;
    }
    yaz(sonuc.deger);
    setGonder(false);
    setUyari("");
  }

  return (
    <div className={mode === "page" ? "docwin is-page" : "docwin is-dock"} data-view={mode === "page" ? "paper" : gorunum}>
      <div className="dw-h">
        {mode === "page" ? <a className="btn ghost sm" href={`#dosyalar?k=${encodeURIComponent(taslak.dosyaNo)}`}>Dosyaya dön</a> : null}
        <div className="dw-name">
          <h2>{taslak.ad}</h2>
          <div className="dw-meta">
            <span className="chip">{taslak.dosyaNo}</span>
            <span className="chip">{taslak.sablon}</span>
            <span className="chip" role="status">{kayit}</span>
            {driveDurum ? <span className="chip" role="status">{driveDurum}</span> : null}
            {taslak.gonderim ? <span className="chip">İşaret · {taslak.gonderim.kanal} · {tr(taslak.gonderim.tarih)}. Başvuru yapılmadı.</span> : null}
          </div>
        </div>
        <div className="dw-acts">
          <button type="button" className="btn" onClick={wordIndir}>Dışa aktar (Word)</button>
          <button type="button" className="btn" disabled={!baglandi} title={baglandi ? "" : "Önce tablolara bağlanın"} onClick={() => void driveKaydet()}>Drive’a kaydet</button>
          <button type="button" className="btn" disabled title={YAZMA}>Yazdır</button>
          <button type="button" className="btn" onClick={() => setGonder((v) => !v)}>Gönderildi</button>
          <button type="button" className="btn" title={YAZMA}>Şablon ekle</button>
          <button type="button" className="btn" onClick={() => { taslakSil(taslak.id); onKapat?.(); }}>Sil</button>
          {mode === "dock" ? <a className="btn sm" href={`#dosyalar?k=${encodeURIComponent(taslak.dosyaNo)}&b=${encodeURIComponent(taslak.id)}`}>Tam sayfa</a> : null}
        </div>
      </div>
      <p className="small muted" style={{ padding: "0 16px" }}>{YAZMA} Taslak yalnız bellekte durur. Sayfa yenilenince silinir.</p>
      <div className="dw-ask">
        <label htmlFor={`dw-klasor-${taslak.id}`}>Klasör</label>
        <input id={`dw-klasor-${taslak.id}`} className="input" value={klasor} onChange={(e) => setKlasor(e.target.value)} />
        <p className="small muted">{klasor.trim() ? "Seçilen klasör bellekte. Dosya yüklenmedi." : "Dosya yüklenmedi."}</p>
      </div>
      {gonder ? (
        <div className="dw-ask">
          <p>Bu bir işaret. UYAP’a başvuru yapılmadı ve e-posta gönderilmedi.</p>
          <div className="seg" role="group" aria-label="Kanal">
            {KANALLAR.map((k) => (
              <button key={k} type="button" aria-pressed={kanal === k} onClick={() => setKanal(k)}>{k}</button>
            ))}
          </div>
          <label className="sr-only" htmlFor="gn-tarih">Tarih</label>
          <input id="gn-tarih" className="input num" value={tarih} onChange={(e) => setTarih(e.target.value)} />
          {uyari ? <p className="err">{uyari}</p> : null}
          <button type="button" className="btn sm" onClick={isaretle}>İşaretle</button>
        </div>
      ) : null}
      {mode === "dock" ? (
        <div className="tabs dw-dtabs" role="tablist" aria-label="Belge görünümü">
          <button type="button" className="tab" role="tab" aria-selected={gorunum === "paper"} onClick={() => setGorunum("paper")}>Belge</button>
          {SEKME.map((id) => (
            <button key={id} type="button" className="tab" role="tab" aria-selected={gorunum === id} onClick={() => setGorunum(id)}>{SEKME_AD[id]}</button>
          ))}
        </div>
      ) : null}
      <div className="dw-body">
        <div className="dw-paper-wrap">
          <article className="paper serif" aria-label="Belge metni">
            {taslak.paragraflar.map((p) => (
              <div key={p.id} className={taslak.oneri?.paragrafId === p.id ? "pb target" : "pb"}>
                <p className={p.rol === "baslik" || p.rol === "bolum" ? "c" : p.rol === "imza" ? "r" : undefined}>{parcala(p.metin)}</p>
                {taslak.oneri?.paragrafId === p.id ? (
                  <div className="diff">
                    <div className="diff-h"><span>Model çağrılmadı. Bu cümle sizin yazdığınız.</span></div>
                    <div className="diff-old">{taslak.oneri.eski}</div>
                    <div className="diff-new">{taslak.oneri.yeni}</div>
                    <div className="btn-row">
                      <button type="button" className="btn sm" onClick={() => yaz(uygula(taslak, kim, simdi))}>Uygula</button>
                      <button type="button" className="btn ghost sm" onClick={() => yaz(oneriSil(taslak))}>Vazgeç</button>
                    </div>
                  </div>
                ) : null}
              </div>
            ))}
          </article>
          <div className="dw-ask">
            <label className="sr-only" htmlFor="oneri-in">Paragraf önerisi</label>
            <input id="oneri-in" className="input" value={oneriYazi} placeholder="Hangi paragraf değişsin?" onChange={(e) => setOneriYazi(e.target.value)} />
            <button type="button" className="btn sm" onClick={() => { if (oneriYazi.trim()) yaz(oneriKoy(taslak, oneriYazi)); }}>Öner</button>
          </div>
          <AgentKutu
            deneme={deneme}
            simdi={simdi}
            kim={kim}
            {...(dosya ? { dosya } : {})}
            acik={{ ad: taslak.ad, metin: taslak.paragraflar.map((p) => p.metin).join("\n") }}
          />
        </div>
        <aside className="dw-panel" aria-label="Kontrol, kaynaklar, alanlar, sürümler">
          {mode === "page" ? (
            <div className="tabs dw-tabs" role="tablist" aria-label="Belge paneli">
              {SEKME.map((id) => (
                <button key={id} type="button" className="tab" role="tab" aria-selected={panel === id} onClick={() => setGorunum(id)}>{SEKME_AD[id]}</button>
              ))}
            </div>
          ) : null}
          <div className="dw-panel-b" role="tabpanel">
            {panel === "kontrol" ? (
              bosluklar.length ? (
                <ul className="rows">{bosluklar.map((a) => <li key={a} className="row tall kt"><span className="kt-ic bad" /><span className="main"><span className="t">Boşluk: {a}</span></span></li>)}</ul>
              ) : <div className="empty compact"><p>Kontrol edilecek bir şey yok.</p></div>
            ) : null}
            {panel === "kaynak" ? <div className="empty compact"><p>İşaretlenen belge yok. Okunamayan tarama okunamadı olarak kalır.</p></div> : null}
            {panel === "alan" ? (
              <div>
                {bosluklar.map((a) => (
                  <div key={a} className="field">
                    <label htmlFor={`alan-${taslak.id}-${a}`}>{a}</label>
                    <input id={`alan-${taslak.id}-${a}`} className="input" value={alan[a] ?? ""} onChange={(e) => setAlan({ ...alan, [a]: e.target.value })} />
                  </div>
                ))}
                <button type="button" className="btn sm" onClick={() => yaz(alanUygula(taslak, alan, kim, simdi))}>Alanları metne uygula</button>
              </div>
            ) : null}
            {panel === "surum" ? (
              <ul className="rows">{taslak.surumler.map((s) => <li key={s.no} className="row tall"><span className="main"><span className="t">v{s.no} · {s.ne}</span><span className="s">{s.zaman}</span></span></li>)}</ul>
            ) : null}
            {panel === "ictihat" || panel === "paper" ? <div className="empty compact"><p>Karar arşivi bu sayfada yok.</p></div> : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
