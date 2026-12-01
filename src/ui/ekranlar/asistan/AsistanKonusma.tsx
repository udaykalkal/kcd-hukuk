import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { niyetOner, oneriler, turKur, type Oneri, type TurIs, type TurKarari } from "../../../alan/asistan/sorgular";
import { sablonTuru } from "../../../alan/belge/sorgular";
import { dosyaBul } from "../../../alan/dosya/sorgular";
import { dosyaSifati } from "../../../alan/dosya/sorguSifat";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import { bugun } from "../../../cekirdek/tarih";
import { asistanModelAdi } from "../../../oturum/asistanModeller";
import { ofisFotografi } from "../../../oturum/ortak";
import { asistanIste, kesikBelgeler, type AsistanIstegi } from "../../../servis/asistanIste";
import { ictihatAktarici, type IctihatPlug } from "../../../servis/ictihat";
import { useOturum, useYonetici } from "../../kancalar";
import { GIZLILIK, RAPORLAR, type AcikTaslak, type KonusmaDosyasi, type KonusmaYeri, type RaporTuru } from "./konusmaTipleri";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { grupAdresi } from "../ayarlar/gruplar";
import { BelgeSecici, type SeciliBelge } from "../belge/BelgeSecici";
import { kagitDosyasi } from "../belge/kagitDosya";
import { korunanTaslakAc } from "../belge/korunanTaslak";
import { dosyaMesajiEkle, dosyaSohbetiOku, mesajEkle, sohbetDinle, sohbetiSil, sohbetKisiKoy, sohbetOku, sonMesajiKaldir, type Mesaj, type MesajEk } from "../belge/sohbetDurum";
import { taslakBul, taslakYaz } from "../belge/taslakDurum";
import { IctihatPenceresi } from "../hukuk/IctihatArama";
import { ModelHataKarti } from "../ortak/ModelHataKarti";
import { AgentEmsal } from "./AgentEmsal";
import { aktarilanBelge } from "./belgeAktar";
import { belgeAcHazirla } from "./belgeAcHazirla";
import { Besteci, type BestecideCip, type BestecideEksik } from "./Besteci";
import { useBilgisayardanEk } from "./BilgisayardanEk";
import { DosyaBelgeleri } from "./DosyaBelgeleri";
import { type KomutKimligi } from "./komutlar";
import { useKlasorOnerisi } from "./klasorAgaci";
import { KlasorOnerisi } from "./KlasorOnerisi";
import { belgeOlarakAcilabilir } from "./yanitYeri";
import { turGirdisi } from "./turGirdisi";
import { KaynakDegisti, kaynakDosyalari } from "./KaynakDegisti";
import { KonusmaYerlesimi } from "./KonusmaYerlesimi";
import { ModelPaneli } from "./ModelPaneli";
import { BekleyenYanit, HataKarti, MesajKarti } from "./YanitKartlari";

export type { AcikTaslak, KonusmaDosyasi, KonusmaYeri } from "./konusmaTipleri";

type Izinli = Extract<TurKarari, { izinli: true }>;

/**
 * The Asistan: conversation and composer in one place, the same everywhere (`yer`). On the Asistan page (no `dosya`) the messages
 * live in the shared chat store; with a `dosya` they are that file's conversation, the same wherever the file's Asistan is shown.
 * The open draft, when there is one, comes in as `taslak`. The job of a turn is decided by `turKur`; this draws and sends.
 */
export function AsistanKonusma({
  simdi,
  yer,
  dosya,
  onBelgeAc,
  onTaslakAc,
  taslak,
  istem,
  ictihat,
}: {
  simdi: Date;
  /** Where it is drawn; default: "dosya" with a `dosya`, else "sayfa". */
  yer?: KonusmaYeri;
  dosya?: KonusmaDosyasi;
  /** "Belge olarak aç": the page decides where the draft opens. */
  onBelgeAc: (baslik: string, metin: string) => string | void;
  /** The draft that is open beside the conversation (the document window): answers can be applied to it. */
  onTaslakAc?: (id: string) => void;
  taslak?: AcikTaslak;
  /** Something handed over from another tab (an İçtihat result): the job, the sentence and the decision join the box, once per `n`. */
  istem?: { n: number; yazi: string; karar: { ad: string; metin: string } };
  /** The İçtihat service to search from the composer; by default the office relay's, when the session has it. */
  ictihat?: IctihatPlug;
}) {
  const [yazi, setYazi] = useState("");
  const [is, setIs] = useState<TurIs>("sor");
  const [rapor, setRapor] = useState<RaporTuru>("Durum");
  const [adlariGizle, setAdlariGizle] = useState(false);
  const [belgeler, setBelgeler] = useState<readonly SeciliBelge[]>([]);
  const [sablon, setSablon] = useState<SeciliBelge | null>(null);
  const [secici, setSecici] = useState<"belge" | "sablon" | null>(null);
  // court decisions added to the request as sources (named by their künye), and the side window that finds them
  const [kararlar, setKararlar] = useState<readonly { ad: string; metin: string }[]>([]);
  const [ictihatAcik, setIctihatAcik] = useState(false);
  const [panel, setPanel] = useState<"model" | "klasor" | null>(null);
  // "Emsal bul" of a dosya's Asistan takes the panel, with a way back to the conversation
  const [emsalAcik, setEmsalAcik] = useState(false);
  // ticked documents that will be cut: said beside the send button, never a refusal
  const [kesik, setKesik] = useState<string[]>([]);
  const [odak, setOdak] = useState(0);
  const uretilen = useRef(new WeakMap<Mesaj, string>());
  // the Asistan page has one shared chat; a dosya's Asistan has the chat of that dosya, the same wherever it is shown
  const oku = (): readonly Mesaj[] => (dosya ? dosyaSohbetiOku(dosya.kayitNo) : sohbetOku());
  const mesaj = useSyncExternalStore(sohbetDinle, oku, oku);
  const [uygulanan, setUygulanan] = useState<number | null>(null);
  const [kopyalanan, setKopyalanan] = useState<number | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  // the one error card (ModelHataKarti): the true reason of the last refused request, until the next send
  const [hataKarti, setHataKarti] = useState<{ kod: HataKodu; p?: Record<string, string> } | { metin: string } | null>(null);
  // the answer while it is being written, the seconds waited, and the handle that stops it
  const [akan, setAkan] = useState("");
  const [dusunuyor, setDusunuyor] = useState(false);
  const [gecen, setGecen] = useState(0);
  // what the wait is for: the documents being read, then the step of a two-step draft
  const [bekleme, setBekleme] = useState("");
  const durdurucu = useRef<AbortController | null>(null);
  const oturum = useOturum();
  // the person at the keyboard gets their conversations back from this device
  const eposta = oturum.profil?.eposta ?? "";
  useEffect(() => { sohbetKisiKoy(eposta); }, [eposta]);
  // the file the Asistan page's sources belong to, when a source says so (a picker that names the file fills `dosya`)
  const sohbetDosyasi = useRef<string | null>(null);
  const yonetici = useYonetici();
  const modelli = oturum.modelli;
  const belgeli = oturum.belgeli;
  const ictihatPlug = useMemo(() => ictihat ?? (oturum.kimlikli ? ictihatAktarici((u, i) => fetch(u, i)) : null), [ictihat, oturum.kimlikli]);
  const ek = useBilgisayardanEk(modelli && !gonderiliyor);
  const yerAdi: KonusmaYeri = yer ?? (dosya ? "dosya" : "sayfa");

  useEffect(() => {
    if (!gonderiliyor) return;
    setGecen(0);
    const t = setInterval(() => setGecen((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [gonderiliyor]);

  useEffect(() => {
    let iptal = false;
    void kesikBelgeler(oturum.islem, belgeler).then((k) => { if (!iptal) setKesik(k); });
    return () => { iptal = true; };
  }, [belgeler, oturum.islem]);

  // "Asistan'a ver" from another screen: the document joins the ticked ones, once
  useEffect(() => {
    if (dosya) return;
    const b = aktarilanBelge();
    if (b) setBelgeler((l) => (l.some((x) => x.id === b.id) ? l : [...l, b]));
    // only when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!istem) return;
    setIs("dilekce");
    setYazi(istem.yazi);
    setKararlar((l) => (l.some((x) => x.ad === istem.karar.ad) ? l : [...l, istem.karar]));
    setOdak((n) => n + 1);
    // only when a new hand-over arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [istem?.n]);

  function ekle(kim: Mesaj["kim"], metin: string, at: number, ekBilgi?: MesajEk) {
    const belge = ekBilgi?.hedef?.belge ?? taslak?.baglam?.()?.hedef.belge;
    if (dosya) dosyaMesajiEkle(dosya.kayitNo, { kim, metin, at, ...(belge ? { belge } : {}), ...(ekBilgi ? { ek: ekBilgi } : {}) });
    else mesajEkle(kim, metin, at, ekBilgi);
  }
  const yanitEkle = (metin: string, ekBilgi?: MesajEk) => ekle("model", metin, Date.now(), ekBilgi);

  /** "Yeni sohbet": the messages, the ticked documents and the added decisions go. Nothing was saved anywhere, so nothing is lost but the screen. */
  function yeniSohbet(kaynakKalsin = false) {
    sohbetiSil(dosya?.kayitNo);
    sohbetDosyasi.current = null;
    setUygulanan(null);
    setKararlar([]);
    if (!kaynakKalsin) { setBelgeler([]); ek.temizle(); }
    setSablon(null);
    setIs("sor");
    setYazi("");
    setAkan("");
    setHataKarti(null);
  }

  // ---- what this turn is: asked of `turKur`, never decided here
  const baglam = taslak?.baglam?.();
  const sablonKorunan = sablon !== null && ["docx", "udf"].includes(sablonTuru(sablon.ad, sablon.mime ?? "") ?? "");
  const { oneriListesi, secili, secimiYaz, klasorDurumu } = useKlasorOnerisi(dosya?.klasor ?? "", belgeli && dosya !== undefined, is);
  const girdi = (j: TurIs, y: string, say = secili.size) => turGirdisi({
    yer: yerAdi, dosya: dosya ? { klasor: klasorDurumu, sayi: say } : null, baglam, is: j, rapor, secilen: belgeler.length, ek: ek.ekler, kararlar, kesik,
    sablon: sablon ? (sablonKorunan ? "korunan" : "duz") : null, yazi: y,
  });
  const karar: TurKarari = turKur(girdi(is, yazi));
  // would the folder be proposed (whatever is ticked)? asked of the engine with every proposed document counted
  const oneriVar = (() => { const k = turKur(girdi(is, yazi, oneriListesi.length)); return k.izinli && k.klasordenOner; })();
  const oneriListesiBos = oneriler({ dosyaVar: dosya !== undefined, durusmaGunSonra: dosya?.oneri?.durusmaGunSonra ?? null, acikSure: dosya?.oneri?.acikSure ?? null });
  /** Pressing a suggestion sends a turn at once; when the engine says it lacks something, the job is chosen instead and the need is shown. */
  function oneriGonder(o: Oneri) {
    const k = turKur(girdi(o.is, o.soru));
    if (k.izinli) void gonder({ karar: k, soru: o.soru });
    else isSec(o.is);
  }
  // a quiet line when the sentence clearly asks for another job; nothing changes by itself
  const niyet = is === "sor" ? niyetOner(yazi, belgeler.length + ek.ekler.length) : null;
  const gonderilebilir = modelli && !gonderiliyor && karar.izinli;

  function belgeSecAc() {
    if (dosya && belgeli) setPanel("klasor");
    else setSecici("belge");
  }
  const eksik: BestecideEksik | null =
    !karar.izinli && is !== "sor"
      ? { metin: karar.eksik, ...(belgeli && (karar.eylem === "dosyaSec" || karar.eylem === "belgeSec" || karar.eylem === "ikiBelgeSec") ? { eylem: { ad: "Seç", calistir: belgeSecAc } } : {}) }
      : null;

  async function gonder(verilen?: { karar: Izinli; soru: string }) {
    const tur = verilen ?? (karar.izinli ? { karar, soru: karar.korunanSablonAc && sablon && !yazi.trim() ? sablon.ad : karar.soru } : null);
    if (!tur || !modelli || gonderiliyor) return;
    const { karar: k, soru } = tur;
    // a suggestion is sent as given: the box and the chip are not touched. What the lawyer typed comes back if the turn fails.
    const yazilan = verilen ? (k.motorIs === "cevap" ? soru : "") : yazi.trim();
    const isDegeri = verilen ? "sor" : is;
    if (!verilen) {
      setYazi("");
      setIs("sor");
    }
    setHataKarti(null);
    setGonderiliyor(true);
    sohbetDosyasi.current ??= kaynakDosyalari(belgeler)[0] ?? null;
    ekle("ben", soru, simdi.getTime());
    // an error is a card, never a message: the thread is as it was, the question and the job return
    const geri = () => { sonMesajiKaldir(dosya?.kayitNo); setYazi(yazilan); setIs(isDegeri); setOdak((n) => n + 1); };
    try {
      const sablonTur = sablon && sablonTuru(sablon.ad, sablon.mime ?? "");
      if (k.korunanSablonAc && sablon && (sablonTur === "docx" || sablonTur === "udf")) {
        try {
          const foto = ofisFotografi(oturum.magaza);
          const bulunan = dosya ? dosyaBul(izgaraGorunumu(foto), dosya.kayitNo) : null;
          const d0 = bulunan ? kagitDosyasi(bulunan.tur, bulunan.satir) : kagitDosyasi("dava", { kayit: dosya?.kayitNo ?? "" });
          // the client's side as the file stores it (C-sifat), never an empty guess
          const d = dosya ? { ...d0, sifat: dosyaSifati(foto, dosya.kayitNo) } : d0;
          const t = await korunanTaslakAc(oturum.islem, sablon, sablonTur, d, bugun(simdi), oturum.profil?.kisa ?? "oturum", soru);
          taslakYaz({ ...t, okunacaklar: [...belgeler], ekler: [...ek.ekler.map((e) => ({ ...e, belge: true as const })), ...kararlar] });
          if (onTaslakAc) onTaslakAc(t.id);
          else location.hash = dosya ? "#dosyalar?k=" + encodeURIComponent(dosya.kayitNo) + "&b=" + encodeURIComponent(t.id) : "#belgeler?b=" + encodeURIComponent(t.id);
        } catch (e) { geri(); setHataKarti({ metin: e instanceof Error ? e.message : "Şablon açılamadı." }); }
        return;
      }
      const belge = taslak?.baglam?.();
      // the last six turns of this file's conversation, whatever document is open (the engine keeps each one's beginning and end)
      const gecmis = mesaj.slice(-6).map((m) => `${m.kim === "ben" ? "Avukat" : "Asistan"}: ${m.metin}`).join("\n");
      const okunacak: readonly SeciliBelge[] = k.klasordenOner ? [...belgeler, ...oneriListesi.filter((b) => secili.has(b.id)).map((b) => ({ id: b.id, ad: b.ad }))] : belgeler;
      const kaynaklar = [...ek.ekler.map((e) => ({ ...e, belge: true as const })), ...kararlar];
      const istek: AsistanIstegi = {
        is: k.motorIs,
        soru,
        adlariGizle,
        ...(gecmis ? { konusma: gecmis } : {}),
        ...(belge?.secilen ? { secim: belge.secilen } : {}),
        ...(belge ? { acikBelge: { ad: belge.ad, metin: belge.metin } } : {}),
        belgeler: okunacak,
        ...(dosya ? { dosya: dosya.kayitNo } : {}),
        ...(k.rapor ? { rapor: k.rapor } : {}),
        ...(k.motorIs === "yaz" && sablon ? { sablon } : {}),
        ...(kaynaklar.length ? { ekKaynaklar: kaynaklar } : {}),
      };
      const kes = new AbortController();
      durdurucu.current = kes;
      let toplanan = "";
      setAkan("");
      setDusunuyor(false);
      setBekleme(okunacak.length + ek.ekler.length > 0 ? `${okunacak.length + ek.ekler.length} belge okunuyor…` : "");
      const basladi = Date.now();
      const s = await asistanIste(oturum.islem, istek, bugun(simdi), { asama: (a) => setBekleme(a), parca: (p) => { if (!p) { setDusunuyor(true); return; } toplanan += p; setAkan(toplanan); }, sinyal: kes.signal });
      if (s.durum === "red" && s.kod === "claude_durduruldu") {
        // what was written before Durdur is kept as it is, marked unfinished
        yanitEkle(toplanan.trim() ? `${toplanan}\n\n(Durduruldu. Yanıt yarım.)` : "Durduruldu.");
      } else if (s.durum === "yanit") {
        const imlecte = k.imlec && belge !== undefined;
        yanitEkle(s.metin, { ...(imlecte ? { hedef: belge.hedef } : {}), ...(imlecte && belge.secilen ? { karsilastirma: { ad: belge.ad, once: belge.secilen, ...(belge.kayitliSurum ? { surum: belge.kayitliSurum } : {}) } } : {}), okunan: s.okunan.map((o) => o.ad), kesik: s.okunan.filter((o) => o.kisaltildi).map((o) => o.ad), sigmayan: s.sigmayan, ...(asistanModelAdi(oturum.magaza, s.model) ? { rol: asistanModelAdi(oturum.magaza, s.model) as string } : {}), sn: Math.round((Date.now() - basladi) / 1000), acilabilir: belgeOlarakAcilabilir(s.metin, k.hedef === "belgeKarti"), kart: k.hedef === "belgeKarti", baslik: soru, ...(s.kontrol ? { kontrol: s.kontrol } : {}), ...(k.motorIs === "yaz" && sablon ? { sablon: { id: sablon.id, ad: sablon.ad } } : {}) });
      } else if (s.durum === "okunamadi") {
        geri();
        setHataKarti({ metin: `Şu belgeler okunamadı; istek gönderilmedi: ${s.okunamayan.map((o) => `${o.ad} (${hataMetni(o.kod)})`).join("; ")}` });
      } else {
        geri();
        setHataKarti({ kod: s.kod, ...(s.p ? { p: s.p } : {}) });
      }
    } finally {
      durdurucu.current = null;
      setAkan("");
      setGonderiliyor(false);
    }
  }

  function isSec(yeni: TurIs) {
    if (yeni === "emsal") { setEmsalAcik(true); return; }
    setIs(yeni);
    if (yeni !== "dilekce") setSablon(null);
    // a job that needs documents opens the picker first (in a file: the folder's list), never a message in the thread
    const k = turKur(girdi(yeni, ""));
    if (!k.izinli && belgeli && (k.eylem === "dosyaSec" || k.eylem === "belgeSec" || k.eylem === "ikiBelgeSec")) belgeSecAc();
  }
  function ayarKomutu(k: "model" | "maskele" | "yeni") {
    if (k === "yeni") yeniSohbet();
    else if (k === "maskele") setAdlariGizle((v) => !v);
    else setPanel("model");
  }
  async function kopyala(i: number, metin: string) {
    try {
      await navigator.clipboard.writeText(metin);
      setKopyalanan(i);
    } catch {
      setKopyalanan(null);
    }
  }

  const komutlar: KomutKimligi[] = ["ozetle", "karsilastir", "takvim", "eksik", "arastir", "gozden", "dilekce", "eposta", "rapor", "model", "maskele", "yeni"];
  if (dosya && ictihatPlug) komutlar.splice(6, 0, "emsal");

  const cipler: BestecideCip[] = [
    ...(belgeli ? belgeler.map((b) => ({ anahtar: "b" + b.id, ad: b.ad, kaldirEtiketi: `Kaldır: ${b.ad}`, kaldir: () => setBelgeler(belgeler.filter((x) => x.id !== b.id)) })) : []),
    ...(belgeli && is === "dilekce" && sablon ? [{ anahtar: "sablon", ad: `Şablon: ${sablon.ad}`, kaldirEtiketi: `Şablonu kaldır: ${sablon.ad}`, kaldir: () => setSablon(null) }] : []),
    ...kararlar.map((k) => ({ anahtar: "k" + k.ad, ad: `⚖ ${k.ad}`, kaldirEtiketi: `Kararı kaldır: ${k.ad}`, kaldir: () => setKararlar(kararlar.filter((x) => x.ad !== k.ad)) })),
    ...(adlariGizle ? [{ anahtar: "maske", ad: "Taraf adları maskeli", kaldirEtiketi: "Maskelemeyi kapat", kaldir: () => setAdlariGizle(false) }] : []),
  ];

  const baglamSatiri = dosya ? (
    <span className="bst-ad">Dosya: {dosya.baslik && dosya.baslik !== dosya.kayitNo ? `${dosya.baslik} · ${dosya.kayitNo}` : dosya.kayitNo}{baglam ? ` · Belge: ${baglam.ad}` : ""}</span>
  ) : (
    <span className="bst-ad">Genel sohbet{baglam ? ` · Belge: ${baglam.ad}` : ""}</span>
  );

  const besteci = (
    <Besteci
      yazi={yazi}
      onYazi={setYazi}
      is={is}
      onIs={isSec}
      komutlar={komutlar}
      onAyarKomutu={ayarKomutu}
      rapor={rapor}
      raporlar={RAPORLAR}
      onRapor={(r) => setRapor(r as RaporTuru)}
      cipler={cipler}
      ek={ek}
      kaynakMenusu={{
        ...(belgeli ? { dosyadanSec: belgeSecAc, dosyadanSecAd: dosya ? "Dosya klasöründen seç" : "Dosyadan seç" } : {}),
        bilgisayardanEkle: modelli,
        ...(ictihatPlug ? { ictihatEkle: () => setIctihatAcik(true) } : {}),
      }}
      jobEylemi={belgeli && is === "dilekce" ? <button type="button" className="btn ghost sm" disabled={gonderiliyor} onClick={() => setSecici("sablon")}>{sablon ? "Şablonu değiştir" : "Şablon seç"}</button> : undefined}
      panel={panel === "model" ? <ModelPaneli /> : panel === "klasor" && dosya ? <DosyaBelgeleri klasor={dosya.klasor} dosya={dosya.kayitNo} secili={belgeler} onDegis={setBelgeler} onBaska={() => setSecici("belge")} kapali={gonderiliyor} /> : null}
      onPanelKapat={() => setPanel(null)}
      eksik={eksik}
      not={karar.izinli ? karar.uyari : undefined}
      gonderilebilir={gonderilebilir}
      gonderiliyor={gonderiliyor}
      kapali={!modelli || gonderiliyor}
      gonder={() => void gonder()}
      baglam={baglamSatiri}
      niyet={niyet ? { etiket: niyet.etiket, sec: () => isSec(niyet.is) } : undefined}
      oneri={<>{!dosya && mesaj.length > 0 && sohbetDosyasi.current !== null && kaynakDosyalari(belgeler).some((d) => d !== sohbetDosyasi.current) ? <KaynakDegisti onYeni={() => yeniSohbet(true)} /> : null}{oneriVar ? <KlasorOnerisi belgeler={oneriListesi} secili={secili} onDegis={secimiYaz} kapali={gonderiliyor} /> : null}</>}
      gizlilik={modelli ? GIZLILIK : "Bu oturumda model yok. Soru gönderilmez."}
      odak={odak}
      kutuId="as-in"
      etiket="Asistana yazın"
    />
  );

  const secimler = (
    <>
      {secici === "belge" ? <BelgeSecici baslik="Okunacak belgeler" secili={belgeler} onDegis={(y) => setBelgeler(y)} onKapat={() => setSecici(null)} /> : null}
      {secici === "sablon" && !belgeli ? <p role="alert">Şablon klasörüne erişilemiyor. Ayarlar → Ofis → Şablon klasörü bağlantısını kontrol edin. <button type="button" className="btn sm" onClick={() => setSecici(null)}>Kapat</button></p> : null}
      {secici === "sablon" && belgeli ? <BelgeSecici baslik="Şablon seç" tekli kokRolu="uygulama şablonları" secili={sablon ? [sablon] : []} onDegis={(y) => { const secilen = y[0]; setSablon(secilen ?? null); if (secilen) { setIs("dilekce"); setOdak((n) => n + 1); } }} onKapat={() => setSecici(null)} /> : null}
      {ictihatAcik && ictihatPlug ? (
        <IctihatPenceresi
          plug={ictihatPlug}
          onKapat={() => setIctihatAcik(false)}
          eylemler={(k) => (
            <button type="button" className="btn sm primary" onClick={() => { setKararlar((l) => (l.some((x) => x.ad === k.ad) ? l : [...l, { ad: k.ad, metin: k.metin }])); setIctihatAcik(false); }}>Sohbete ekle</button>
          )}
        />
      ) : null}
    </>
  );

  const hataKutusu = hataKarti === null ? null : "metin" in hataKarti ? <HataKarti metin={hataKarti.metin} /> : <ModelHataKarti kod={hataKarti.kod} p={hataKarti.p} onYeniden={() => void gonder()} onDuzelt={() => { setOdak((n) => n + 1); setHataKarti(null); }} />;

  const konusma = (
    <>
      {mesaj.map((m, i) => {
        const burada = m.ek ?? null;
        const kopyalanabilir = m.kim === "model";
        const uygulanabilir = taslak !== undefined && m.kim === "model" && Boolean(m.ek?.hedef) && m.metin.trim() !== "";
        return (
          <MesajKarti
            key={i}
            m={m}
            eylem={{
              kopyala: kopyalanabilir,
              kopyalandi: kopyalanan === i,
              onKopyala: () => void kopyala(i, burada?.acilabilir && burada.kontrol ? burada.kontrol.temizMetin : m.metin),
              ...(taslak && uygulanabilir ? { uygula: { etiket: m.ek?.karsilastirma ? "Taslağa uygula" : "İmlece ekle", uygulandi: uygulanan === i, onUygula: () => { if (taslak.uygula(m.metin, m.ek?.hedef)) setUygulanan(i); }, onGeriAl: () => { if (taslak.geriAl() !== false) setUygulanan(null); } } } : {}),
              ...(burada?.acilabilir ? { onAc: () => {
                const id = uretilen.current.get(m);
                if (id && taslakBul(id) && onTaslakAc) { onTaslakAc(id); return; }
                const hazir = belgeAcHazirla(m.metin, burada);
                const yeni = onBelgeAc(burada.baslik, hazir.metin);
                if (yeni) { uretilen.current.set(m, yeni); void hazir.sonra(yeni, oturum.islem, { simdi: bugun(simdi), ...(dosya ? { dosyaNo: dosya.kayitNo } : {}) }); }
              } } : {}),
            }}
          />
        );
      })}
      {modelli && gonderiliyor ? <BekleyenYanit akan={akan} dusunuyor={dusunuyor} bekleme={bekleme} gecen={gecen} onDurdur={() => durdurucu.current?.abort()} /> : null}
      {hataKutusu}
    </>
  );

  if (dosya && !modelli) {
    return (
      <div className="ag-kok">
        {yonetici ? (
          <p className="ag-yok">Bu dosya için model seçin: <a href={grupAdresi("asistan")}>Ayarlar › Asistan</a></p>
        ) : (
          <p className="ag-yok">Asistan henüz hazır değil.</p>
        )}
      </div>
    );
  }
  return (
    <KonusmaYerlesimi
      dosyali={dosya !== undefined}
      basladi={mesaj.length > 0 || gonderiliyor || hataKarti !== null}
      ek={ek}
      besteci={besteci}
      konusma={konusma}
      oneriler={modelli ? <ul className="bst-oneriler" aria-label="Öneriler">{oneriListesiBos.map((o) => <li key={o.etiket}><button type="button" className="btn ghost bst-oneriler-dugme" disabled={gonderiliyor} onClick={() => oneriGonder(o)}>{o.etiket}</button></li>)}</ul> : null}
      secimler={secimler}
      emsal={dosya && emsalAcik && ictihatPlug ? <AgentEmsal plug={ictihatPlug} dosya={dosya} bugun={bugun(simdi)} taslak={taslak} onGeri={() => setEmsalAcik(false)} /> : null}
    />
  );
}
