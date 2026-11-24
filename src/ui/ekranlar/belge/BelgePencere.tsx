import { useEffect, useMemo, useRef, useState } from "react";
import { alanUygula, alanlar, gonderildiIsaretle, KANALLAR, oneriSil, type Kanal, type Taslak } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import { asistanIste } from "../../../servis/asistanIste";
import { belgeyiDriveKaydet } from "../../../servis/belgeDrive";
import { disaAktar, type Bicim } from "../../../servis/disaAktar";
import { ictihatAktarici, type IctihatPlug } from "../../../servis/ictihat";
import { useOturumOpsiyonel } from "../../kancalar";
import { IctihatPenceresi } from "../hukuk/IctihatArama";
import { AcilirMenu } from "../ortak/AcilirMenu";
import { BICIMLER, MIME, saat, tr, yazdir } from "./belgeYardim";
import { DriveFormu, SunulduFormu } from "./BelgeFormlari";
import { BelgeParagraf, type AgentAkisi, type ParagrafIslemleri } from "./BelgeParagraf";
import {
  adDegistir,
  bosluklarYeri,
  kararAlintisiEkle,
  metniDegistir,
  paragrafEkle,
  paragrafSil,
  paragrafTasi,
  rolDegistir,
  surumEkle,
  taslakBul,
  taslakMetni,
  taslakSil,
  taslakYaz,
  turkceDisiHarf,
} from "./taslakDurum";

const SEKME = ["kontrol", "alan", "surum"] as const;
type Sekme = (typeof SEKME)[number] | "paper";
const SEKME_AD: Record<(typeof SEKME)[number], string> = { kontrol: "Kontrol", alan: "Alanlar", surum: "Sürümler" };

/**
 * The document window: a draft (written by the lawyer or the Agent) becomes a paper that is saved to Drive and filed.
 * Every change of the paper goes to the draft store at once; a version is added when the paper is saved to Drive or
 * when the lawyer takes one.
 */
export function BelgePencere({
  taslak,
  mode,
  simdi,
  kim,
  dosya,
  dosyadayiz = false,
  onKapat,
  ictihat,
}: {
  taslak: Taslak;
  mode: "dock" | "page";
  deneme: boolean;
  simdi: string;
  kim: string;
  dosya?: { kayitNo?: string; muvekkil?: string; tur?: string; karsi?: string; mahkeme?: string; esas?: string; konu?: string };
  /** True where the window sits inside its own dosya's page: the dosya no is then not a link. */
  dosyadayiz?: boolean;
  onKapat?: () => void;
  /** The İçtihat service to search from the window; by default the office relay's, when the session has it. */
  ictihat?: IctihatPlug;
}) {
  const oturum = useOturumOpsiyonel();
  const ictihatPlug = useMemo(() => ictihat ?? (oturum?.kimlikli ? ictihatAktarici((u, i) => fetch(u, i)) : null), [ictihat, oturum?.kimlikli]);
  const [ictihatAcik, setIctihatAcik] = useState(false);
  // the paragraph that was last focused (the click inside the İçtihat window clears `odak`), and the new one to scroll to
  const sonOdak = useRef<string | null>(null);
  const [kaydir, setKaydir] = useState<string | null>(null);
  const baglandi = oturum?.magaza != null && oturum.profil != null;
  const modelli = oturum?.modelli === true;
  const [gorunum, setGorunum] = useState<Sekme>(mode === "dock" ? "paper" : "kontrol");
  const [alan, setAlan] = useState<Record<string, string>>({});
  const [duzenle, setDuzenle] = useState<string | null>(null);
  const [odak, setOdak] = useState<string | null>(null);
  const [adDuzeni, setAdDuzeni] = useState(false);
  const [adYazi, setAdYazi] = useState("");
  const [ileti, setIleti] = useState<{ hata: boolean; metin: string } | null>(null);
  const [silSor, setSilSor] = useState(false);
  const [pencere, setPencere] = useState<"drive" | "sunuldu" | null>(null);
  const [bicim, setBicim] = useState<Bicim>("docx");
  const [kaydediyor, setKaydediyor] = useState(false);
  const [kanal, setKanal] = useState<Kanal>(KANALLAR[0]);
  const [tarih, setTarih] = useState(tr(simdi));
  const [evrak, setEvrak] = useState("");
  const [isaretHata, setIsaretHata] = useState("");
  const [agent, setAgent] = useState<{ id: string; akan: string; dusunuyor: boolean } | null>(null);
  const [agentHata, setAgentHata] = useState<{ id: string; metin: string } | null>(null);
  const [gecen, setGecen] = useState(0);
  const durdurucu = useRef<AbortController | null>(null);
  const kagit = useRef<HTMLElement>(null);
  const bosluklar = alanlar(taslak);
  const panel = mode === "page" ? (gorunum === "paper" ? "kontrol" : gorunum) : gorunum;

  /** The draft as it is in the store now: a click handler must not work on an older render's copy. */
  const guncel = (): Taslak => taslakBul(taslak.id) ?? taslak;
  /** A change made by the lawyer on this device: stored at once, no version. */
  function degistir(f: (t: Taslak) => Taslak) {
    const t = guncel();
    const s = f(t);
    if (s !== t) taslakYaz({ ...s, degisti: saat() });
  }

  useEffect(() => {
    if (!agent) return;
    setGecen(0);
    const t = setInterval(() => setGecen((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [agent !== null]);

  // a click outside the paper puts the paragraph row away
  useEffect(() => {
    const dis = (e: MouseEvent) => {
      if (!kagit.current?.contains(e.target as Node)) setOdak(null);
    };
    document.addEventListener("mousedown", dis);
    return () => document.removeEventListener("mousedown", dis);
  }, []);

  useEffect(() => {
    if (odak) sonOdak.current = odak;
  }, [odak]);
  useEffect(() => {
    if (!kaydir) return;
    document.getElementById(`bw-${taslak.id}-${kaydir}`)?.scrollIntoView?.({ block: "center" });
    setKaydir(null);
  }, [kaydir, taslak.id]);

  /** "Dilekçeye ekle": the selected words of the decision as one new paragraph, copied by the program, never rewritten. */
  function karardanEkle(kunye: string, secilen: string) {
    const t = guncel();
    const sonra = sonOdak.current && t.paragraflar.some((p) => p.id === sonOdak.current) ? sonOdak.current : undefined;
    const { taslak: yeni, id } = kararAlintisiEkle(t, kunye, secilen, sonra);
    if (!id) return;
    taslakYaz({ ...yeni, degisti: saat() });
    sonOdak.current = id;
    setIctihatAcik(false);
    setKaydir(id);
  }

  const paragraflar = () => guncel().paragraflar.map((p) => ({ metin: p.metin }));

  function indir(b: Bicim) {
    const r = disaAktar(paragraflar(), b);
    if (!r.ok) {
      setIleti({ hata: true, metin: hataMetni(r.kod, r.p ?? {}) });
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([new Uint8Array(r.deger)], { type: MIME[b] }));
    a.download = `${taslak.ad.replace(/[\\/:*?"<>|]/g, " ")}.${b}`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function driveKaydet() {
    setPencere(null);
    if (!oturum) return;
    setKaydediyor(true);
    try {
      const drive = await oturum.islem.drive();
      if (!drive) {
        setIleti({ hata: true, metin: "Drive bağlı değil. Belge bu cihazda duruyor." });
        return;
      }
      const t = guncel();
      const no = (t.surumler[0]?.no ?? 0) + 1;
      const r = await belgeyiDriveKaydet({
        drive,
        oturum: oturum.islem,
        paragraflar: paragraflar(),
        bicim,
        baslik: t.ad,
        surum: no,
        tarih: simdi,
        ...(t.dosyaNo ? { dosya: t.dosyaNo } : {}),
        ...(dosya?.muvekkil ? { muvekkil: dosya.muvekkil } : {}),
        ...(dosya?.esas ? { esas: dosya.esas } : {}),
      });
      if (!r.ok) {
        setIleti({ hata: true, metin: `Kaydedilmedi. ${hataMetni(r.kod, r.p ?? {})} Belge bu cihazda duruyor, yeniden deneyin.` });
        return;
      }
      const { degisti, ...kalan } = surumEkle(guncel(), kim, `Drive'a kaydedildi · ${bicim}`, simdi);
      void degisti;
      taslakYaz({ ...kalan, drive: { no, url: r.deger.url, ad: r.deger.ad } });
      setIleti({ hata: false, metin: `Drive'a kaydedildi: ${r.deger.ad}` });
    } finally {
      setKaydediyor(false);
    }
  }

  function isaretle() {
    const sonuc = gonderildiIsaretle(guncel(), kanal, tarih, simdi, kim);
    if (!sonuc.ok) {
      setIsaretHata(hataMetni(sonuc.kod, sonuc.p ?? {}));
      return;
    }
    const g = sonuc.deger.gonderim;
    taslakYaz(g && evrak.trim() ? { ...sonuc.deger, gonderim: { ...g, evrakNo: evrak.trim() } } : sonuc.deger);
    setPencere(null);
    setIsaretHata("");
  }

  function adKaydet(yeni: string | null) {
    setAdDuzeni(false);
    if (yeni !== null) degistir((t) => adDegistir(t, yeni));
  }

  async function agentIste(id: string, talimat: string) {
    if (!oturum || agent) return;
    const t = guncel();
    const p = t.paragraflar.find((x) => x.id === id);
    if (!p) return;
    const soru = `Aşağıdaki paragrafı şu talimata göre yeniden yaz: "${talimat}". Yalnız yeni paragrafı yaz; açıklama, başlık ya da tırnak ekleme.\n\nParagraf:\n${p.metin}`;
    const kes = new AbortController();
    durdurucu.current = kes;
    let toplanan = "";
    setAgent({ id, akan: "", dusunuyor: false });
    setAgentHata(null);
    try {
      const s = await asistanIste(
        oturum.islem,
        { is: "yaz", soru, belgeler: [], ...(t.dosyaNo ? { dosya: t.dosyaNo } : {}), acikBelge: { ad: t.ad, metin: taslakMetni(t) } },
        simdi,
        {
          parca: (x) => {
            if (!x) {
              setAgent((a) => (a ? { ...a, dusunuyor: true } : a));
              return;
            }
            toplanan += x;
            setAgent((a) => (a ? { ...a, akan: toplanan } : a));
          },
          sinyal: kes.signal,
        },
      );
      if (s.durum === "yanit") {
        const yeni = s.metin.trim();
        if (!yeni) setAgentHata({ id, metin: "Model boş yanıt verdi. Yeniden deneyin." });
        else taslakYaz({ ...guncel(), oneri: { paragrafId: id, eski: p.metin, yeni, talimat, model: s.model } });
      } else if (s.durum === "okunamadi") setAgentHata({ id, metin: "Belge okunamadı; istek gönderilmedi." });
      else if (s.kod === "claude_durduruldu") setAgentHata({ id, metin: "Durduruldu." });
      else setAgentHata({ id, metin: s.kod === "anahtar_red" || s.kod === "anahtar_yok" ? "Model anahtarı yok ya da kabul edilmedi. Ayarlar › Asistan’dan anahtarınızı girin." : hataMetni(s.kod, s.p) });
    } finally {
      durdurucu.current = null;
      setAgent(null);
    }
  }

  const akis: AgentAkisi | null = agent ? { akan: agent.akan, dusunuyor: agent.dusunuyor, gecen } : null;

  const islem: ParagrafIslemleri = {
    bitir(id, metin) {
      setDuzenle((d) => (d === id ? null : d));
      if (metin === null) return;
      const yeni = metin.trim();
      if (yeni === "" && guncel().paragraflar.length > 1) degistir((t) => paragrafSil(t, id));
      else degistir((t) => metniDegistir(t, id, yeni));
    },
    duzenle: (id) => {
      setDuzenle(id);
      setOdak(id);
    },
    odakla: (id) => setOdak(id),
    rol: (id, rol) => degistir((t) => rolDegistir(t, id, rol)),
    tasi: (id, yon) => degistir((t) => paragrafTasi(t, id, yon)),
    ekle(id) {
      const { taslak: yeni, id: yid } = paragrafEkle(guncel(), id);
      taslakYaz({ ...yeni, degisti: saat() });
      setDuzenle(yid);
      setOdak(yid);
    },
    agentIste: (id, talimat) => void agentIste(id, talimat),
    durdur: () => durdurucu.current?.abort(),
    uygula() {
      const o = guncel().oneri;
      if (o) degistir((t) => metniDegistir(t, o.paragrafId, o.yeni));
    },
    vazgec: () => taslakYaz(oneriSil(guncel())),
  };

  /** From the Kontrol list: show the paper, scroll to the paragraph and open it for typing. */
  function git(id: string) {
    if (mode === "dock") setGorunum("paper");
    setOdak(id);
    setDuzenle(id);
  }

  const yabanci = turkceDisiHarf(taslak);
  const bos = bosluklarYeri(taslak);
  const bicimMenu = (oncul: string, kapat: () => void) =>
    BICIMLER.map(([b, ad]) => (
      <button key={b} type="button" role="menuitem" className="mi" onClick={() => { kapat(); indir(b); }}>{oncul}{ad}</button>
    ));
  const dosyaAdresi = `#dosyalar?k=${encodeURIComponent(taslak.dosyaNo)}`;

  const durumChip = taslak.gonderim ? (
    <span className="chip good">Sunuldu · {taslak.gonderim.kanal} · {tr(taslak.gonderim.tarih)}</span>
  ) : taslak.degisti ? (
    <span className="chip">Taslak · bu cihazda {taslak.degisti}</span>
  ) : taslak.drive ? (
    <a className="chip good" href={taslak.drive.url} target="_blank" rel="noopener">Drive'da · v{taslak.drive.no}</a>
  ) : (
    <span className="chip">Taslak · bu cihazda</span>
  );

  return (
    <div className={mode === "page" ? "docwin is-page bw" : "docwin is-dock bw"} data-view={mode === "page" ? "paper" : gorunum}>
      <div className="dw-h bw-h">
        <div className="dw-name">
          {adDuzeni ? (
            <input
              className="input bw-ad-in"
              aria-label="Belge adı"
              value={adYazi}
              autoFocus
              onChange={(e) => setAdYazi(e.target.value)}
              onBlur={() => adKaydet(adYazi)}
              onKeyDown={(e) => {
                if (e.key === "Enter") adKaydet(adYazi);
                else if (e.key === "Escape") {
                  e.stopPropagation();
                  adKaydet(null);
                }
              }}
            />
          ) : (
            <h2 className="bw-ad">
              <button type="button" className="bw-ad-d" title="Adı değiştirmek için tıklayın" onClick={() => { setAdYazi(taslak.ad); setAdDuzeni(true); }}>{taslak.ad}</button>
            </h2>
          )}
          <div className="dw-meta">
            {taslak.dosyaNo ? (dosyadayiz ? <span className="chip">{taslak.dosyaNo}</span> : <a className="chip" href={dosyaAdresi}>{taslak.dosyaNo}</a>) : null}
            {durumChip}
          </div>
        </div>
        <div className="dw-acts bw-acts">
          <button type="button" className="btn primary" disabled={!baglandi || kaydediyor} title={baglandi ? "" : "Önce tablolara bağlanın"} onClick={() => setPencere("drive")}>
            {kaydediyor ? "Kaydediliyor…" : "Drive’a kaydet"}
          </button>
          {mode === "page" ? (
            <>
              {ictihatPlug ? <button type="button" className="btn" onClick={() => setIctihatAcik(true)}>İçtihat</button> : null}
              <AcilirMenu etiket="İndir" sinif="btn bw-caret" baslik="Bilgisayara indir">{(kapat) => bicimMenu("", kapat)}</AcilirMenu>
              <button type="button" className="btn" onClick={() => yazdir(guncel())}>Yazdır</button>
            </>
          ) : null}
          <AcilirMenu etiket="⋯" sinif="btn icon" baslik="Diğer işlemler">
            {(kapat) => (
              <>
                {mode === "dock" ? (
                  <>
                    {bicimMenu("İndir · ", kapat)}
                    <button type="button" role="menuitem" className="mi" onClick={() => { kapat(); yazdir(guncel()); }}>Yazdır</button>
                    <div className="menu-sep" />
                  </>
                ) : null}
                {ictihatPlug ? <button type="button" role="menuitem" className="mi" onClick={() => { kapat(); setIctihatAcik(true); }}>İçtihat</button> : null}
                <button type="button" role="menuitem" className="mi" onClick={() => { kapat(); setIsaretHata(""); setPencere("sunuldu"); }}>Sunuldu olarak işaretle</button>
                {mode === "dock" ? (
                  <a role="menuitem" className="mi" href={`#dosyalar?k=${encodeURIComponent(taslak.dosyaNo)}&b=${encodeURIComponent(taslak.id)}`}>Tam sayfa</a>
                ) : taslak.dosyaNo ? (
                  <a role="menuitem" className="mi" href={dosyaAdresi}>Dosyaya dön</a>
                ) : null}
                <div className="menu-sep" />
                <button type="button" role="menuitem" className="mi danger" onClick={() => { kapat(); setSilSor(true); }}>Taslağı sil</button>
              </>
            )}
          </AcilirMenu>
        </div>
      </div>
      {silSor ? (
        <div className="dw-ask bw-sor">
          <p>Bu taslak silinecek. Drive’a kaydedilmiş dosyalar silinmez.</p>
          <div className="btn-row">
            <button type="button" className="btn sm danger" onClick={() => { taslakSil(taslak.id); setSilSor(false); onKapat?.(); }}>Sil</button>
            <button type="button" className="btn ghost sm" onClick={() => setSilSor(false)}>Vazgeç</button>
          </div>
        </div>
      ) : null}
      {ileti ? (
        <div className={ileti.hata ? "bw-ileti bad" : "bw-ileti"} role="status">
          <span>{ileti.metin}</span>
          <button type="button" className="btn ghost sm" aria-label="İletiyi kapat" onClick={() => setIleti(null)}>×</button>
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
          <article ref={kagit} className="paper serif bw-kagit" aria-label="Belge metni">
            {taslak.paragraflar.map((p, i) => (
              <BelgeParagraf
                key={p.id}
                taslakId={taslak.id}
                p={p}
                sira={i}
                adet={taslak.paragraflar.length}
                duzenleniyor={duzenle === p.id}
                odakta={odak === p.id}
                modelli={modelli}
                oneri={taslak.oneri}
                akis={agent?.id === p.id ? akis : null}
                hata={agentHata?.id === p.id ? agentHata.metin : ""}
                islem={islem}
              />
            ))}
          </article>
        </div>
        <aside className="dw-panel" aria-label="Kontrol, alanlar, sürümler">
          {mode === "page" ? (
            <div className="tabs dw-tabs" role="tablist" aria-label="Belge paneli">
              {SEKME.map((id) => (
                <button key={id} type="button" className="tab" role="tab" aria-selected={panel === id} onClick={() => setGorunum(id)}>{SEKME_AD[id]}</button>
              ))}
            </div>
          ) : null}
          <div className="dw-panel-b" role="tabpanel">
            {panel === "kontrol" ? (
              bos.length || yabanci.length ? (
                <ul className="rows bw-kontrol">
                  {bos.map((b, i) => (
                    <li key={`b${i}`}>
                      <button type="button" className="bw-kt" onClick={() => git(b.paragrafId)}><span className="kt-ic bad" aria-hidden="true" /><span>Boşluk: {b.etiket}</span></button>
                    </li>
                  ))}
                  {yabanci.map((y) => (
                    <li key={`y${y.paragrafId}`}>
                      <button type="button" className="bw-kt" onClick={() => git(y.paragrafId)}><span className="kt-ic warn" aria-hidden="true" /><span>Türkçe dışı harf: {y.kelime}</span></button>
                    </li>
                  ))}
                </ul>
              ) : <div className="empty compact"><p>Kontrol edilecek bir şey yok.</p></div>
            ) : null}
            {panel === "alan" ? (
              bosluklar.length ? (
                <div>
                  {bosluklar.map((a) => (
                    <div key={a} className="field">
                      <label htmlFor={`alan-${taslak.id}-${a}`}>{a}</label>
                      <input id={`alan-${taslak.id}-${a}`} className="input" value={alan[a] ?? ""} onChange={(e) => setAlan({ ...alan, [a]: e.target.value })} />
                    </div>
                  ))}
                  <button type="button" className="btn sm" onClick={() => degistir((t) => alanUygula(t, alan, kim, simdi))}>Alanları metne uygula</button>
                </div>
              ) : <div className="empty compact"><p>Doldurulacak alan yok.</p></div>
            ) : null}
            {panel === "surum" ? (
              <div>
                <ul className="rows">{taslak.surumler.map((s) => <li key={s.no} className="row tall"><span className="main"><span className="t">v{s.no} · {s.ne}</span><span className="s">{s.zaman}</span></span></li>)}</ul>
                <button type="button" className="btn sm" onClick={() => taslakYaz(surumEkle(guncel(), kim, "Elle alınan sürüm", simdi))}>Sürüm al</button>
              </div>
            ) : null}
          </div>
        </aside>
      </div>
      {ictihatAcik && ictihatPlug ? (
        <IctihatPenceresi
          plug={ictihatPlug}
          onKapat={() => setIctihatAcik(false)}
          eylemler={(k) => (
            <button
              type="button"
              className="btn sm primary"
              disabled={!k.secilen.trim()}
              title={k.secilen.trim() ? "Seçili bölümü dilekçeye yeni bir paragraf olarak ekler" : "Önce karardan bir bölüm seçin"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => karardanEkle(k.ad, k.secilen)}
            >
              Dilekçeye ekle
            </button>
          )}
        />
      ) : null}
      {pencere === "drive" ? <DriveFormu taslak={taslak} bicim={bicim} onBicim={setBicim} onKaydet={() => void driveKaydet()} onKapat={() => setPencere(null)} /> : null}
      {pencere === "sunuldu" ? (
        <SunulduFormu kanal={kanal} onKanal={setKanal} tarih={tarih} onTarih={setTarih} evrak={evrak} onEvrak={setEvrak} hata={isaretHata} onIsaretle={isaretle} onKapat={() => setPencere(null)} />
      ) : null}
    </div>
  );
}
