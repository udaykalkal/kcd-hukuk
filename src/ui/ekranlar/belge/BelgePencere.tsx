import { useEffect, useMemo, useRef, useState } from "react";
import {
  alanUygula,
  duzMetindenParagraflar,
  sablonaDuzelt,
  sabitKalip, sablonaUygunMu,
  atifListeMetni,
  type Taslak,
} from "../../../alan/belge/sorgular";
import { dosyaOzeti } from "../../../alan/kayit/sorguOzet";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { ictihatAktarici, type IctihatPlug } from "../../../servis/ictihat";
import { useOturumOpsiyonel } from "../../kancalar";
import { taslakKaydi } from "../../../oturum/belgeVeri";
import { useYanKontrol, YanPanel } from "../../ds";
import { Ikon } from "../../app/Ikon";
import { saat, yazdir } from "./belgeYardim";
import { EmsalleGuclendir } from "./EmsalleGuclendir";
import { type SecilenKarar } from "./BelgeIctihat";
import type { EmsalBaglami } from "./EmsalBul";
import { KagitEditor, type KagitIslemleri } from "./KagitEditor";
import { KorunanBelge } from "./KorunanBelge";
import { useSecimAgent } from "./secimAgentKanca";
import { type AcikTaslak } from "../asistan/AsistanKonusma";
import { taslakTarafi } from "./taslakTarafi";
import { bulguSayilari, canliBulgular, useDogrulanacak } from "./dogrulanacak";
import { BelgePencereleri } from "./BelgePencereleri";
import { BelgeUst } from "./BelgeUst";
import { BelgeYanIcerik } from "./BelgeYanIcerik";
import { SEKME, SEKME_AD, SEKME_IKON, type BelgeAgent, type BelgeDosyaBilgisi, type BelgeIstemi, type Ileti, type PanelSekme, type Pencere, type Sekme } from "./belgeSekmeler";
import { useAcikTaslak } from "./useAcikTaslak";
import { useBelgeAtif } from "./useBelgeAtif";
import { useBelgeKayit } from "./useBelgeKayit";
import { adDegistir, kararAlintisiEkle, metniDegistir, surumEkle, taslakBul, taslakMetni, taslakYaz } from "./taslakDurum";
import { oneriSil } from "../../../alan/belge/sorgular";

export type { BelgeAgent } from "./belgeSekmeler";

/**
 * The document window: a draft (written by the lawyer or the Agent) becomes a paper that is saved to Drive and filed.
 * Every change of the paper goes to the draft store at once; a version is added when the paper is saved to Drive or
 * when the lawyer takes one.
 */
const SON_SEKME = "kcd2:belgeYanSekme";
const sonSekmeOku = (): string | null => { try { return sessionStorage.getItem(SON_SEKME); } catch { return null; } };
const sonSekmeYaz = (g: string): void => { try { sessionStorage.setItem(SON_SEKME, g); } catch { /* storage may be unavailable */ } };

export function BelgePencere(p:Parameters<typeof SerbestBelge>[0]) {
  return p.taslak.asil ? <KorunanBelge key={p.taslak.id} taslak={p.taslak} kim={p.kim} zaman={p.simdi} onKapat={p.onKapat} onTaslakAc={p.onTaslakAc} dosyadayiz={p.dosyadayiz}/> : <SerbestBelge key={p.taslak.id} {...p}/>;
}

function SerbestBelge({
  taslak,
  mode,
  simdi,
  kim,
  dosya,
  dosyadayiz = false,
  onKapat,
  onTaslakAc,
  ictihat,
  agent: agentAyar,
  onKol,
}: {
  taslak: Taslak;
  mode: "dock" | "page";
  simdi: string;
  kim: string;
  dosya?: BelgeDosyaBilgisi;
  /** True where the window sits inside its own dosya's page: the dosya no is then not a link. */
  dosyadayiz?: boolean;
  onKapat?: () => void;
  onTaslakAc?: (id:string) => void;
  /** The İçtihat service to search from the window; by default the office relay's, when the session has it. */
  ictihat?: IctihatPlug;
  /** The window of a page: the Agent tab of the right panel (the conversation of this draft's dosya). */
  agent?: BelgeAgent;
  /** Where the page keeps the open draft's handle, so an Agent panel elsewhere ("Emsal bul" of a dosya) can write into it; null when the window closes. */
  onKol?: (kol: AcikTaslak | null) => void;
}) {
  const oturum = useOturumOpsiyonel();
  const ictihatPlug = useMemo(() => ictihat ?? (oturum?.kimlikli ? ictihatAktarici((u, i) => fetch(u, i)) : null), [ictihat, oturum?.kimlikli]);
  const [ictihatAcik, setIctihatAcik] = useState(false);
  // the paragraph that last held the caret (clicking inside the İçtihat window takes the focus away), and the one to show next
  const sonOdak = useRef<string | null>(null);
  const [odakIste, setOdakIste] = useState<{ id: string; odakla: boolean; n: number } | null>(null);
  const baglandi = oturum?.magaza != null && oturum.profil != null;
  const kayitliSatir = oturum?.magaza && baglandi ? taslakKaydi(oturum.magaza, taslak) : null;
  const modelli = oturum?.modelli === true;
  // the panel opens on the tab the lawyer left it on; the first time on the first tab (Asistan when there is one)
  const [gorunum, setGorunumIc] = useState<Sekme>(() => (mode === "dock" ? "paper" : (sonSekmeOku() as Sekme | null) ?? (agentAyar ? "agent" : "kontrol")));
  const setGorunum = (g: Sekme) => { setGorunumIc(g); if (mode !== "dock" && g !== "paper") sonSekmeYaz(g); };
  const yan = useYanKontrol("belge-yan");
  const [asistanAlani, setAsistanAlani] = useState<HTMLDivElement | null>(null);
  const kagit = useRef<KagitIslemleri | null>(null);
  const [alan, setAlan] = useState<Record<string, string>>({});
  const [ileti, setIleti] = useState<Ileti>(null);
  // what the program's checker found when the draft came from an answer of the Asistan (shown, never blocking)
  const dogrulanacakKayit = useDogrulanacak(taslak.id);
  const bulgular = canliBulgular(taslak, dogrulanacakKayit);
  const bulguSay = bulguSayilari(bulgular);
  const [pencere, setPencere] = useState<Pencere>(null);
  // the Şablon check starts with the first Agent edit that was applied; "Düzelt" puts the fixed text back
  const [sablonDenetimi, setSablonDenetimi] = useState<"var" | "dondu" | null>(null);
  const [sablonNotlari, setSablonNotlari] = useState<{ yer: string; mevcut: string }[]>([]);
  const ictihatSekmesi = mode === "page" && ictihatPlug !== null;
  const sekmeler: readonly PanelSekme[] = [...(agentAyar ? (["agent"] as const) : []), ...(ictihatSekmesi ? (["ictihat"] as const) : []), ...SEKME];
  const panel: Sekme = mode === "page" ? (gorunum === "paper" || !sekmeler.includes(gorunum) ? (sekmeler[0] ?? "kontrol") : gorunum) : gorunum;
  const [istem, setIstem] = useState<BelgeIstemi | undefined>(undefined);
  const sayfayaVer = agentAyar?.sayfaninki?.istem;
  useEffect(() => { if (istem) sayfayaVer?.(istem); }, [istem, sayfayaVer]);
  // "Emsal bul" needs a model key: none with no model at all, none when the office's key list is empty
  const [anahtarVar, setAnahtarVar] = useState(false);
  useEffect(() => {
    if (!modelli || !oturum) {
      setAnahtarVar(false);
      return;
    }
    let canli = true;
    void oturum.islem.anahtarDurumu().then((s) => {
      // a host with no key store (the page's own model) answers by itself
      if (canli) setAnahtarVar(!s.ok || s.deger.kendiListe.length + s.deger.ofisListe.length > 0 || Boolean(s.deger.kendi ?? s.deger.ofis));
    });
    return () => {
      canli = false;
    };
    // asked once per open window
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelli]);
  // on a phone an open draft takes the whole screen: the page title row and the tab bar step aside (CSS keys on this class)
  useEffect(() => {
    if (mode !== "page") return;
    document.body.classList.add("belge-acik");
    return () => document.body.classList.remove("belge-acik");
  }, [mode]);

  /** The draft as it is in the store now: a click handler must not work on an older render's copy. */
  const guncel = (): Taslak => taslakBul(taslak.id) ?? taslak;
  /** A change made by the lawyer on this device: stored at once, no version. */
  function degistir(f: (t: Taslak) => Taslak) {
    const t = guncel();
    const s = f(t);
    if (s !== t) taslakYaz({ ...s, degisti: saat() });
  }

  const secimAgent = useSecimAgent({
    taslakId: taslak.id,
    oturum: oturum?.islem ?? null,
    guncel,
    kagit,
    simdi,
    kim,
    kisi: oturum?.profil?.eposta ?? "",
    // the Şablon check starts with the first alternative put in
    uygulandi: () => {
      if (sabitKalip(guncel().kalip)) {
        setSablonNotlari([]);
        setSablonDenetimi("var");
      }
    },
  });

  // the back link names the place it goes to; the page's title is the document's name
  const dosyaAdi = (agentAyar?.dosya.baslik && agentAyar.dosya.baslik !== taslak.dosyaNo ? agentAyar.dosya.baslik : taslak.dosyaNo) || "Dosyalar";
  useEffect(() => {
    if (mode !== "page") return;
    const onceki = document.title;
    document.title = `${taslak.ad} · KCD Hukuk`;
    return () => {
      document.title = onceki;
    };
  }, [mode, taslak.ad]);
  const kayit = useBelgeKayit({ oturum, taslak, simdi, kim, dosya, guncel, setIleti, setPencere });
  const atif = useBelgeAtif({ oturum, ictihatPlug, baglandi, taslak, guncel, kagit, kim, simdi, setIleti });
  const { atifEkle, emsalEkle } = atif;
  const { acikTaslak } = useAcikTaslak({ guncel, kagit, kim, simdi, gorunur: () => mode === "page" || gorunum === "paper", git, setIleti, atifEkle, emsalEkle, onKol });
  /** Asks the paper to scroll to a paragraph, and to put the caret in it when `odakla`. */
  function goster(id: string, odakla: boolean) {
    setOdakIste((o) => ({ id, odakla, n: (o?.n ?? 0) + 1 }));
  }

  /** The paper was edited: its paragraphs go to the draft store at once. A proposal of the Agent for a paragraph that was changed or removed is dropped. */
  function paragraflarDegisti(par: Taslak["paragraflar"]) {
    degistir((t) => {
      const o = t.oneri;
      const eski = o ? t.paragraflar.find((p) => p.id === o.paragrafId) : undefined;
      const yeni = o ? par.find((p) => p.id === o.paragrafId) : undefined;
      const kalan = o && (!yeni || yeni.metin !== eski?.metin) ? oneriSil(t) : t;
      return { ...kalan, paragraflar: par };
    });
    secimAgent.paragraflarDegisti(par);
  }

  /** "Dilekçeye ekle": the selected words of the decision as one new paragraph, copied by the program, never rewritten. */
  function karardanEkle(kunye: string, secilen: string) {
    const t = guncel();
    const sonra = sonOdak.current && t.paragraflar.some((p) => p.id === sonOdak.current) ? sonOdak.current : undefined;
    const { taslak: yeni, id } = kararAlintisiEkle(t, kunye, secilen, sonra);
    if (!id) return;
    taslakYaz({ ...yeni, degisti: saat() });
    sonOdak.current = id;
    setIctihatAcik(false);
    goster(id, false);
  }

  /** The words the İçtihat field offers when it opens: only what is selected in the paper, never sent until "Ara" (else empty). */
  const ictihatSorgusu = (): string => (kagit.current?.secilen().trim() ?? "").replace(/\s+/g, " ").slice(0, 200);

  const agenteVer = (k: SecilenKarar, metin: string) => {
    setIstem((o) => ({ n: (o?.n ?? 0) + 1, yazi: "Bu kararı dilekçedeki ilgili bölüme uygun şekilde yerleştir: ", karar: { ad: atifListeMetni(k), metin } }));
    yan.ac();
    setGorunum("agent");
  };
  function kararBirakildi(veri: string, nokta: { x: number; y: number }) {
    try {
      const k = JSON.parse(veri) as Partial<SecilenKarar>;
      if (typeof k.kimlik === "string" && typeof k.mahkeme === "string" && typeof k.esas === "string" && typeof k.karar === "string" && typeof k.tarih === "string") atifEkle(k as SecilenKarar, nokta);
    } catch { /* not one of ours */ }
  }

  // a template that marks no place has nothing to guard: no check, and nothing is "put back" over the paper
  const kalipli = sabitKalip(taslak.kalip);
  const sablonSonucu = sablonDenetimi && kalipli ? sablonaUygunMu(kalipli, taslak.paragraflar) : null;
  const sablonKarti = sablonSonucu
    ? {
        sapma: sablonSonucu.sapmalar.length,
        donuldu: sablonDenetimi === "dondu",
        notlar: sablonNotlari,
        onDuzelt() {
          const kalip = sabitKalip(guncel().kalip);
          let notlar: { yer: string; mevcut: string }[] = [];
          if (kalip) {
            const r = sablonaDuzelt(kalip, guncel().paragraflar);
            notlar = r.belirsiz.map((b) => ({ yer: b.yer, mevcut: b.mevcut }));
            degistir((t) => ({ ...t, paragraflar: r.paragraflar }));
          }
          setSablonNotlari(notlar);
          setSablonDenetimi("dondu");
        },
        onGeriAl() {
          kagit.current?.geriAl();
          setSablonNotlari([]);
          setSablonDenetimi("var");
        },
      }
    : null;

  // "Emsalle güçlendir" lives in the İçtihat tab, for the selected claim
  const guclendir =
    modelli && oturum && ictihatSekmesi && taslak.paragraflar.length > 0 && !taslak.gonderim ? (
      <EmsalleGuclendir
        b={{
          oturum: oturum.islem,
          simdi,
          plug: ictihatPlug,
          taslak: guncel,
          secilen: () => kagit.current?.secilen() ?? "",
          odakParagraf: () => sonOdak.current,
          dosyaMetni: Object.values(dosya ?? {}).join(" "),
          ...(dosya && (taslakTarafi(taslak) || dosya.sifat) ? { kontrolDosyasi: { ...(dosya.kayitNo ? { kayitNo: dosya.kayitNo } : {}), ...(dosya.muvekkil ? { muvekkil: dosya.muvekkil } : {}), sifat: taslakTarafi(taslak) || (dosya.sifat ?? ""), ...(dosya.karsi ? { karsi: dosya.karsi } : {}), ...(dosya.mahkeme ? { mahkeme: dosya.mahkeme } : {}), ...(dosya.esas ? { esas: dosya.esas } : {}) } } : {}),
          ...(dosya ? { dosya: { ...(dosya.konu ? { konu: dosya.konu } : {}), ...(dosya.mahkeme ? { mahkeme: dosya.mahkeme } : {}), ...(dosya.tur ? { tur: dosya.tur } : {}), taraflar: [dosya.muvekkil, dosya.karsi].filter((x): x is string => Boolean(x)) } } : {}),
          uygula({ tur, yeni, secili, paragrafId, ne }) {
            if (tur === "ekle") {
              if (!kagit.current?.ekle([{ metin: "" }, ...duzMetindenParagraflar(yeni)], { secimSonrasi: true })) return false;
            } else if (secili) {
              if (kagit.current?.secilen().trim() !== secili || !kagit.current.ekle(duzMetindenParagraflar(yeni))) return false;
            } else if (paragrafId && guncel().paragraflar.some((p) => p.id === paragrafId)) {
              degistir((t) => metniDegistir(t, paragrafId, yeni));
            } else return false;
            taslakYaz(surumEkle(guncel(), kim, ne, simdi));
            if (sabitKalip(guncel().kalip)) setSablonDenetimi("var");
            return true;
          },
          geriAl() {
            kagit.current?.geriAl();
            taslakYaz(surumEkle(guncel(), kim, "Asistan: öneri geri alındı", simdi));
          },
        }}
      />
    ) : undefined;

  /** From the Kontrol list: show the paper, scroll to the paragraph and put the caret in it. */
  function git(id: string) {
    if (mode === "dock") setGorunum("paper");
    goster(id, true);
  }
  /** The yellow "Doğrulanacak N" chip: the Kontrol list opens and the paper goes to the first flagged paragraph. */
  function bulgularaGit() {
    yan.ac();
    setGorunum("kontrol");
    const ilk = bulgular.find((b) => b.paragrafId && b.seviye !== "bilgi");
    if (ilk?.paragrafId) goster(ilk.paragrafId, true);
  }

  const izgara = oturum ? izgaraGorunumu(ofisFotografi(oturum.magaza)) : null;
  const emsalBaglami: EmsalBaglami | null =
    oturum && anahtarVar
      ? {
          taslakId: taslak.id,
          taslak: () => ({ ad: guncel().ad, metin: taslakMetni(guncel()) }),
          dosyaNo: taslak.dosyaNo,
          ozet: taslak.dosyaNo ? (dosyaOzeti(izgara?.ozetler, taslak.dosyaNo, izgara?.emekli)?.metin ?? "") : "",
          adlar: [dosya?.muvekkil ?? "", dosya?.karsi ?? ""].filter(Boolean),
          bugun: simdi,
          oturum: oturum.islem,
        }
      : null;

  const panelIci = (
    <BelgeYanIcerik
      mode={mode}
      taslak={taslak}
      simdi={simdi}
      kim={kim}
      panel={panel}
      sekmeler={sekmeler}
      setGorunum={setGorunum}
      agentAyar={agentAyar}
      setAsistanAlani={setAsistanAlani}
      guclendir={guclendir}
      onTaslakAc={onTaslakAc}
      acikTaslak={acikTaslak}
      istem={istem}
      ictihatPlug={ictihatPlug}
      emsalBaglami={emsalBaglami}
      ictihatSorgusu={ictihatSorgusu}
      ictihatKaynagi={() => (kagit.current?.secilen().trim() ? "Seçili metinden aranacak" : "Dosyanın konusundan aranacak")}
      secimVar={() => Boolean(kagit.current?.secilen().trim())}
      kaynakca={atif.kaynakca}
      setKaynakca={atif.setKaynakca}
      emsalEkle={emsalEkle}
      atifEkle={atifEkle}
      alintiEkle={atif.alintiEkle}
      agenteVer={agenteVer}
      bulgular={bulgular}
      dogrulanacakKayit={dogrulanacakKayit}
      atifSonuc={atif.atifSonuc}
      atifBakiliyor={atif.atifBakiliyor}
      atifHatalari={atif.atifHatalari}
      atifKontroluYap={atif.atifKontroluYap}
      git={git}
      alan={alan}
      setAlan={setAlan}
      alanlariUygula={() => degistir((t) => alanUygula(t, alan, kim, simdi))}
    />
  );

  return (
    <div className={mode === "page" ? "docwin is-page bw" : "docwin is-dock bw"} data-view={mode === "page" ? "paper" : gorunum}>
      <BelgeUst
        mode={mode}
        taslak={taslak}
        dosyaAdi={dosyaAdi}
        dosyadayiz={dosyadayiz}
        baglandi={baglandi}
        kaydediyor={kayit.kaydediyor}
        yan={yan}
        ictihatVar={ictihatPlug !== null}
        dogrulanacak={bulguSay.dogrulanacak}
        ileti={ileti}
        gorunum={gorunum}
        setIleti={setIleti}
        setGorunum={setGorunum}
        setPencere={setPencere}
        setIctihatAcik={setIctihatAcik}
        setIsaretHata={kayit.setIsaretHata}
        onAd={(yeni) => degistir((t) => adDegistir(t, yeni))}
        onBulgulara={bulgularaGit}
        onKapat={onKapat}
        onIndir={kayit.indir}
        onYazdir={() => yazdir(guncel())}
        atifOnce={atif.atifOnce}
        kayitliBelge={kayitliSatir?.taslakVar ? kayitliSatir : null}
      />
      <div className="dw-body">
        <div className="dw-paper-wrap bw-kagit-yer">
          <KagitEditor
            taslakId={taslak.id}
            paragraflar={taslak.paragraflar}
            duzenlenebilir={!taslak.gonderim}
            modelli={modelli}
            onDegis={paragraflarDegisti}
            onOdak={(id) => {
              if (id) sonOdak.current = id;
            }}
            odakIste={odakIste}
            islemRef={kagit}
            sablon={sablonKarti}
            asistanAlani={agentAyar ? asistanAlani : undefined}
            onAsistan={() => { yan.ac(); setGorunum("agent"); }}
            secimAgent={modelli ? secimAgent : undefined}
            onKararBirak={ictihatSekmesi ? kararBirakildi : undefined}
          />
        </div>
        {mode === "page" ? (
          <YanPanel
            kontrol={yan}
            etiket="Belge paneli"
            baslik={`${SEKME_AD[panel === "paper" ? "kontrol" : panel]} · ${taslak.ad}`}
            sinif="dw-panel"
            serit={sekmeler.map((id) => (
              <button key={id} type="button" className="btn ghost icon sm" aria-label={SEKME_AD[id]} title={SEKME_AD[id]} onClick={() => { yan.ac(); setGorunum(id); }}><Ikon ad={SEKME_IKON[id]} /></button>
            ))}
          >
            {panelIci}
          </YanPanel>
        ) : (
          <aside className="dw-panel" aria-label="Kontrol, alanlar, sürümler">
            {panelIci}
          </aside>
        )}
      </div>
      <BelgePencereleri
        taslak={taslak}
        simdi={simdi}
        kim={kim}
        baglandi={baglandi}
        pencere={pencere}
        setPencere={setPencere}
        ictihatPlug={ictihatPlug}
        ictihatAcik={ictihatAcik}
        setIctihatAcik={setIctihatAcik}
        karardanEkle={karardanEkle}
        atifOnce={atif.atifOnce}
        driveKaydet={kayit.driveKaydet}
        bicim={kayit.bicim}
        setBicim={kayit.setBicim}
        kanal={kayit.kanal}
        setKanal={kayit.setKanal}
        tarih={kayit.tarih}
        setTarih={kayit.setTarih}
        evrak={kayit.evrak}
        setEvrak={kayit.setEvrak}
        isaretHata={kayit.isaretHata}
        isaretle={kayit.isaretle}
      />
    </div>
  );
}
