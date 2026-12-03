import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { niyetOner, oneriler, turKur, type TurIs, type TurKarari } from "../../../alan/asistan/sorgular";
import { sablonTuru } from "../../../alan/belge/sorgular";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import { bugun } from "../../../cekirdek/tarih";
import { yanitRolu } from "./yanitRolu";
import { asistanIste, kesikBelgeler } from "../../../servis/asistanIste";
import { ictihatAktarici, type IctihatPlug } from "../../../servis/ictihat";
import { alindi } from "../../../oturum/kayitSonucu";
import { useYeni } from "../../app/yeniBaglam";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { GIZLILIK, GIZLILIK_KISA, RAPORLAR, type AcikTaslak, type KonusmaDosyasi, type KonusmaYeri, type RaporTuru } from "./konusmaTipleri";
import { grupAdresi } from "../ayarlar/gruplar";
import { type SeciliBelge } from "../belge/BelgeSecici";
import { dosyaEtkinAnahtar, dosyaMesajiEkle, dosyaSohbetiOku, dosyaYeniKonusma, sohbetCalisiyor, sohbetDinle, sohbetKisiKoy, sonMesajiKaldir, type Mesaj, type MesajEk } from "../belge/sohbetDurum";
import { taslakBul } from "../belge/taslakDurum";
import { ModelHataKarti } from "../ortak/ModelHataKarti";
import { AgentEmsal } from "./AgentEmsal";
import { aktarilanBelge } from "./belgeAktar";
import { belgeAcHazirla } from "./belgeAcHazirla";
import { Besteci, type BestecideEksik } from "./Besteci";
import { useBilgisayardanEk } from "./BilgisayardanEk";
import { DosyaBelgeleri } from "./DosyaBelgeleri";
import { isAdi, type KomutKimligi } from "./komutlar";
import { useKlasorOnerisi } from "./klasorAgaci";
import { KlasorOnerisi } from "./KlasorOnerisi";
import { belgeOlarakAcilabilir } from "./yanitYeri";
import { sablonAdi, turuneGore, useSablonlar } from "./YazSecimi";
import { BELGE_TURLERI } from "../../../alan/belge/sorgular";
import type { SureSatiri } from "./sureAyikla";
import { turGirdisi } from "./turGirdisi";
import { cipListesi } from "./cipler";
import { istekKur } from "./istekKur";
import { korunanSablonuAc } from "./korunanAc";
import { Secimler } from "./Secimler";
import { KaynakDegisti, kaynakDosyalari } from "./KaynakDegisti";
import { paragrafNolari } from "../belge/paragrafNo";
import { kaynaklariKur } from "./kaynakIsareti";
import { onayDeposu, onayliKurallar } from "./ofisOnaylari";
import { KonusmaYerlesimi } from "./KonusmaYerlesimi";
import { SonKonusmalar } from "./SonKonusmalar";
import { selam } from "../../../cekirdek/selam";
import { buroEkipGorunumu } from "../../../oturum/ayarVeri";
import { AsistanIsareti } from "../../app/AsistanIsareti";
import { Ikon } from "../../app/Ikon";
import { tamTarih } from "../ortak/tamTarih";
import { ModelPaneli } from "./ModelPaneli";
import { BekleyenYanit, HataKarti, MesajKarti } from "./YanitKartlari";

export type { AcikTaslak, KonusmaDosyasi, KonusmaYeri } from "./konusmaTipleri";

type Izinli = Extract<TurKarari, { izinli: true }>;

/** What one running turn shows while it is awaited; each conversation has its own, so a conversation left behind keeps running. */
interface TurDurumu {
  akan: string;
  dusunuyor: boolean;
  bekleme: string;
  basladi: number;
}
type HataKartiDegeri = { kod: HataKodu; p?: Record<string, string> } | { metin: string };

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
  // “Web’de ara” (2.22.3): off until pressed, and only for the conversation it was pressed in
  const [webSohbeti, setWebSohbeti] = useState<string | null>(null);
  const [belgeler, setBelgeler] = useState<readonly SeciliBelge[]>([]);
  const [sablon, setSablon] = useState<SeciliBelge | null>(null);
  const [secici, setSecici] = useState<"belge" | null>(null);
  // "Dilekçe ya da belge yaz": the kind of paper asked for (a word in the request, never in the box)
  const [yazTuru, setYazTuru] = useState("");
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
  // the conversation shown: the file's current one, or the Asistan page's (kayıt no ""); each is kept, so a new one can be started beside it (2.22.1)
  const kayitNo = dosya?.kayitNo ?? "";
  const oku = (): readonly Mesaj[] => dosyaSohbetiOku(kayitNo);
  const mesaj = useSyncExternalStore(sohbetDinle, oku, oku);
  const aktifAnahtar = useSyncExternalStore(sohbetDinle, () => dosyaEtkinAnahtar(kayitNo), () => kayitNo);
  const aktifRef = useRef(aktifAnahtar);
  aktifRef.current = aktifAnahtar;
  // the page's empty conversation opened with "Yeni konuşma": the conversation view with a header, not the start screen
  const [bosAcik, setBosAcik] = useState(false);
  const [uygulanan, setUygulanan] = useState<number | null>(null);
  const [kopyalanan, setKopyalanan] = useState<number | null>(null);
  // the one error card (ModelHataKarti): the true reason of the last refused request of a conversation, until its next send
  const [hataKaydi, setHataKaydi] = useState<{ anahtar: string; kart: HataKartiDegeri } | null>(null);
  const hataKarti = hataKaydi && hataKaydi.anahtar === aktifAnahtar ? hataKaydi.kart : null;
  const setHataKarti = (kart: HataKartiDegeri | null, anahtar: string = aktifRef.current) => setHataKaydi(kart === null ? null : { anahtar, kart });
  // the running turns, by conversation: the answer while it is written, what the wait is for (the documents being read, the step of a two-step draft), the handle that stops it
  const [turlar, setTurlar] = useState<Readonly<Record<string, TurDurumu>>>({});
  const durdurucular = useRef(new Map<string, AbortController>());
  const turYaz = (anahtar: string, yama: Partial<TurDurumu> | null) => setTurlar((t) => {
    if (yama === null) { const { [anahtar]: _, ...kalan } = t; return kalan; }
    const o = t[anahtar];
    return o ? { ...t, [anahtar]: { ...o, ...yama } } : { ...t, [anahtar]: { akan: "", dusunuyor: false, bekleme: "", basladi: Date.now(), ...yama } };
  });
  const buTur = turlar[aktifAnahtar];
  const gonderiliyor = buTur !== undefined;
  const akan = buTur?.akan ?? "";
  const dusunuyor = buTur?.dusunuyor ?? false;
  const bekleme = buTur?.bekleme ?? "";
  const [tik, setTik] = useState(0);
  const gecen = buTur ? Math.max(0, Math.floor((Date.now() - buTur.basladi) / 1000)) : 0;
  void tik;
  const oturum = useOturum();
  // the person at the keyboard gets their conversations back from this device
  const eposta = oturum.profil?.eposta ?? "";
  useEffect(() => { sohbetKisiKoy(eposta); }, [eposta]);
  // the file the Asistan page's sources belong to, when a source says so (a picker that names the file fills `dosya`)
  const sohbetDosyasi = useRef<string | null>(null);
  const yonetici = useYonetici();
  const yeni = useYeni();
  const komutlari = useKomut();
  const [notlanan, setNotlanan] = useState<ReadonlySet<number>>(new Set());
  const modelli = oturum.modelli;
  const belgeli = oturum.belgeli;
  const ictihatPlug = useMemo(() => ictihat ?? (oturum.kimlikli ? ictihatAktarici((u, i) => fetch(u, i)) : null), [ictihat, oturum.kimlikli]);
  const ek = useBilgisayardanEk(modelli && !gonderiliyor);
  const yerAdi: KonusmaYeri = yer ?? (dosya ? "dosya" : "sayfa");
  useEffect(() => {
    if (!gonderiliyor) return;
    const t = setInterval(() => setTik((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [gonderiliyor]);
  // another conversation is shown: what was marked by the position of a message in the last one means nothing here
  useEffect(() => {
    setUygulanan(null);
    setKopyalanan(null);
    setNotlanan(new Set());
    sohbetDosyasi.current = null;
  }, [aktifAnahtar]);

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

  /** A message goes to the conversation a turn started in (`anahtar`), which may no longer be the one on screen. */
  function ekle(kim: Mesaj["kim"], metin: string, at: number, ekBilgi: MesajEk | undefined, anahtar: string) {
    const belge = ekBilgi?.hedef?.belge ?? taslak?.baglam?.()?.hedef.belge;
    dosyaMesajiEkle(kayitNo, { kim, metin, at, ...(belge ? { belge } : {}), ...(ekBilgi ? { ek: ekBilgi } : {}) }, anahtar);
  }

  /**
   * "Yeni konuşma" (and "‹ Asistan" with `bos` false): the conversation on screen is kept and listed, an empty one starts. The ticked documents
   * and the added decisions of the old one go; a turn still running there keeps running.
   */
  function yeniSohbet(kaynakKalsin = false, bos = true) {
    dosyaYeniKonusma(kayitNo);
    setWebSohbeti(null);
    sohbetDosyasi.current = null;
    setUygulanan(null);
    setKararlar([]);
    if (!kaynakKalsin) { setBelgeler([]); ek.temizle(); }
    setSablon(null);
    setIs("sor");
    setYazi("");
    setHataKarti(null);
    setBosAcik(!dosya && bos);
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
    const turDegeri = yazTuru;
    if (!verilen) {
      setYazi("");
      setIs("sor");
      setYazTuru("");
    }
    setHataKarti(null);
    const turKimligi = aktifRef.current;
    turYaz(turKimligi, {});
    sohbetCalisiyor(turKimligi, true);
    const yanitEkle = (metin: string, ekBilgi?: MesajEk) => ekle("model", metin, Date.now(), ekBilgi, turKimligi);
    sohbetDosyasi.current ??= kaynakDosyalari(belgeler)[0] ?? null;
    // a protected template opened with an empty box has no words of the lawyer: its name is never posted as his message
    const sablonAcilir = k.korunanSablonAc === true;
    const benEklendi = !(sablonAcilir && !yazilan);
    if (benEklendi) ekle("ben", soru, simdi.getTime(), undefined, turKimligi);
    // an error is a card, never a message: the thread is as it was, the question and the job return (when the lawyer has gone to another conversation, the question stays where it was asked)
    const geri = () => { if (aktifRef.current !== turKimligi) return; if (benEklendi) sonMesajiKaldir(kayitNo, turKimligi); setYazi(yazilan); setIs(isDegeri); setYazTuru(turDegeri); setOdak((n) => n + 1); };
    try {
      const sablonTur = sablon && sablonTuru(sablon.ad, sablon.mime ?? "");
      if (k.korunanSablonAc && sablon && (sablonTur === "docx" || sablonTur === "udf")) {
        try {
          const id = await korunanSablonuAc({ islem: oturum.islem, magaza: oturum.magaza, sablon, tur: sablonTur, dosyaNo: dosya?.kayitNo, simdi: bugun(simdi), kim: oturum.profil?.kisa ?? "oturum", soru, okunacaklar: belgeler, ekler: [...ek.ekler.map((e) => ({ ...e, belge: true as const })), ...kararlar] });
          yanitEkle(`${sablonAdi(sablon.ad)} şablonu açıldı.`);
          if (onTaslakAc) onTaslakAc(id);
          else location.hash = dosya ? "#dosyalar?k=" + encodeURIComponent(dosya.kayitNo) + "&b=" + encodeURIComponent(id) : "#belgeler?b=" + encodeURIComponent(id);
        } catch (e) { geri(); setHataKarti({ metin: e instanceof Error ? e.message : "Şablon açılamadı." }, turKimligi); }
        return;
      }
      const belge = taslak?.baglam?.();
      const okunacak: readonly SeciliBelge[] = k.klasordenOner ? [...belgeler, ...oneriListesi.filter((b) => secili.has(b.id)).map((b) => ({ id: b.id, ad: b.ad }))] : belgeler;
      const istek = istekKur({ ...(dosya?.notlar ? { notlar: dosya.notlar } : {}), depo: onayDeposu(oturum.magaza), bugun: bugun(simdi), karar: k, soru, yazTuru, adlariGizle, mesajlar: mesaj, baglam: belge, belgeler: okunacak, dosyaNo: dosya?.kayitNo, dosyaBagli: sohbetDosyasi.current !== null, webde: webOlur && webde, sablon, kaynaklar: [...ek.ekler.map((e) => ({ ...e, belge: true as const })), ...kararlar] });
      const kes = new AbortController();
      durdurucular.current.set(turKimligi, kes);
      let toplanan = "";
      turYaz(turKimligi, { akan: "", dusunuyor: false, bekleme: okunacak.length + ek.ekler.length > 0 ? `${okunacak.length + ek.ekler.length} belge okunuyor…` : "" });
      const basladi = Date.now();
      const okunanMetinler = new Map<string, string>();
      const okuyan = { al: () => oturum.islem.al(), modelSor: (...a: Parameters<typeof oturum.islem.modelSor>) => oturum.islem.modelSor(...a), belgeMetni: async (id: string) => { const r = await oturum.islem.belgeMetni(id); if (r.ok) okunanMetinler.set(id, r.deger.metin); return r; } };
      const s = await asistanIste(okuyan, istek, bugun(simdi), { asama: (a) => turYaz(turKimligi, { bekleme: a }), parca: (p) => { if (!p) { turYaz(turKimligi, { dusunuyor: true }); return; } toplanan += p; turYaz(turKimligi, { akan: toplanan }); }, sinyal: kes.signal });
      if (s.durum === "red" && s.kod === "claude_durduruldu") {
        // what was written before Durdur is kept as it is, marked unfinished
        yanitEkle(toplanan.trim() ? `${toplanan}\n\n(Durduruldu. Yanıt yarım.)` : "Durduruldu.");
      } else if (s.durum === "yanit") {
        const imlecte = k.imlec && belge !== undefined;
        yanitEkle(s.metin, { ...(imlecte ? { hedef: belge.hedef } : {}), ...(imlecte && belge.secilen ? { karsilastirma: { ad: belge.ad, once: belge.secilen, ...(belge.kayitliSurum ? { surum: belge.kayitliSurum } : {}) } } : {}), okunan: s.okunan.map((o) => o.ad), kaynaklar: kaynaklariKur({ belgeler: okunacak, ekler: istek.ekKaynaklar ?? [], okunanIdler: s.okunan.map((o) => o.id), sigmayan: s.sigmayan, metinler: okunanMetinler }), kesik: s.okunan.filter((o) => o.kisaltildi).map((o) => o.ad), sigmayan: s.sigmayan, ...yanitRolu(oturum.islem, oturum.magaza, s), sn: Math.round((Date.now() - basladi) / 1000), acilabilir: belgeOlarakAcilabilir(s.metin, k.hedef === "belgeKarti"), kart: k.hedef === "belgeKarti", ...(k.motorIs === "takvim" ? { takvim: true } : {}), ...(k.motorIs === "gozden" ? { gozden: true } : {}), baslik: soru, ...(s.kontrol ? { kontrol: s.kontrol } : {}), ...(s.web ? { web: s.web } : {}), ...(k.motorIs === "yaz" && sablon ? { sablon: { id: sablon.id, ad: sablon.ad } } : {}) });
      } else if (s.durum === "okunamadi") {
        geri();
        setHataKarti({ metin: `Şu belgeler okunamadı; istek gönderilmedi: ${s.okunamayan.map((o) => `${o.ad} (${hataMetni(o.kod)})`).join("; ")}` }, turKimligi);
      } else {
        geri();
        setHataKarti({ kod: s.kod, ...(s.p ? { p: s.p } : {}) }, turKimligi);
      }
    } finally {
      sohbetCalisiyor(turKimligi, false);
      durdurucular.current.delete(turKimligi);
      turYaz(turKimligi, null);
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

  const cipler = cipListesi({ belgeli, belgeler, onBelgeler: setBelgeler, sablon: null, onSablon: setSablon, kararlar, onKararlar: setKararlar, adlariGizle, onAdlariGizle: setAdlariGizle });

  // the file is named once, in the page's header; only an open document is named here (19-AS-01)
  const baglamSatiri = baglam ? <span className="bst-ad">Belge: {baglam.ad}</span> : null;
  // the situation orders the ＋ list (a hearing near, an open deadline); it draws no rows of its own
  const sureNeden = dosya?.oneri?.sureSonGun ? `son gün ${dosya.oneri.sureSonGun}` : dosya?.oneri?.acikSure?.trim() ?? "";
  const siralama = oneriListesiBos.map((o) => ({ is: o.is, neden: o.is === "ozetle" && o.etiket.startsWith("Duruşma") ? (dosya?.oneri?.durusmaZamani ?? "duruşma yakın") : o.is === "dilekce" ? sureNeden : "" }));
  // the ONE line of a chosen task (19-AS-02): kind or task, template, and how many documents will be read
  const [sablondanAc, setSablondanAc] = useState(sablon !== null);
  const sablonlar = useSablonlar(is === "dilekce" && sablondanAc);
  const turAdi = BELGE_TURLERI.find((t) => t.id === yazTuru)?.ad ?? "";
  const klasorSayisi = oneriVar ? oneriListesi.filter((b) => secili.has(b.id)).length : 0;
  const belgeSayisi = (belgeli ? belgeler.length : 0) + klasorSayisi + ek.ekler.length;
  const satirParcalari = is === "sor" ? [] : [is === "dilekce" && turAdi ? turAdi : is === "rapor" ? `${isAdi(is)} · ${rapor}` : isAdi(is), ...(is === "dilekce" && sablon ? [sablonAdi(sablon.ad)] : [])];
  const belgePaneli = oneriVar ? <KlasorOnerisi belgeler={oneriListesi} secili={secili} onDegis={secimiYaz} kapali={gonderiliyor} acik /> : null;
  // the switch is drawn only where a search may happen: a plain question of a conversation with nothing of the office attached
  const webOlur = !dosya && modelli && is === "sor" && !taslak?.baglam?.() && belgeSayisi === 0 && kararlar.length === 0 && !sablon && sohbetDosyasi.current === null && !mesaj.some((m) => (m.ek?.okunan?.length ?? 0) > 0);
  const webde = webSohbeti === aktifAnahtar;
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
      panel={panel === "model" ? <ModelPaneli /> : panel === "klasor" && dosya ? <DosyaBelgeleri klasor={dosya.klasor} dosya={dosya.kayitNo} secili={belgeler} onDegis={setBelgeler} onBaska={() => setSecici("belge")} kapali={gonderiliyor} /> : null}
      onPanelKapat={() => setPanel(null)}
      eksik={eksik}
      not={karar.izinli ? karar.uyari : undefined}
      gonderilebilir={gonderilebilir}
      gonderiliyor={gonderiliyor}
      kapali={!modelli || gonderiliyor}
      gonder={() => void gonder()}
      baglam={baglamSatiri}
      siralama={siralama}
      niyet={niyet ? { etiket: niyet.etiket, sec: () => isSec(niyet.is) } : undefined}
      satir={{ parcalar: satirParcalari, belgeSayisi, sayiMetni: belgeSayisi > 0 ? `${belgeSayisi} belge` : oneriVar ? "Yalnız kayıt bilgilerine bakılacak" : null, belgePaneli }}
      yaz={{ turler: BELGE_TURLERI.filter((t) => t.id !== "bos-sayfa"), tur: yazTuru, onTur: setYazTuru, sablondanAc: setSablondanAc, sablon: { durum: sablonlar.durum, liste: turuneGore(sablonlar.liste, turAdi) }, onSablon: (id) => { setSablon(id === null ? null : (sablonlar.liste.find((x) => x.id === id) ?? null)); setOdak((n) => n + 1); }, sablonAdi }}
      oneri={<>{!dosya && mesaj.length > 0 && sohbetDosyasi.current !== null && kaynakDosyalari(belgeler).some((d) => d !== sohbetDosyasi.current) ? <KaynakDegisti onYeni={() => yeniSohbet(true)} /> : null}</>}
      web={webOlur ? { acik: webde, degistir: (acik) => setWebSohbeti(acik ? aktifAnahtar : null) } : undefined}
      gizlilik={mesaj.length > 0 || gonderiliyor ? "" : modelli ? GIZLILIK_KISA : "Bu oturumda model yok. Soru gönderilmez."}
      gizlilikAyrinti={modelli ? GIZLILIK : undefined}
      odak={odak}
      kutuId="as-in"
      etiket="Asistana yazın"
    />
  );

  const secimler = <Secimler belgeSecici={secici === "belge"} belgeler={belgeler} onBelgeler={setBelgeler} onBelgeKapat={() => setSecici(null)} ictihat={ictihatAcik ? ictihatPlug : null} onIctihatKapat={() => setIctihatAcik(false)} onKarar={(k) => setKararlar((l) => (l.some((x) => x.ad === k.ad) ? l : [...l, k]))} />;

  const hataKutusu = hataKarti === null ? null : "metin" in hataKarti ? <HataKarti metin={hataKarti.metin} /> : <ModelHataKarti kod={hataKarti.kod} p={hataKarti.p} onYeniden={() => void gonder()} onDuzelt={() => { setOdak((n) => n + 1); setHataKarti(null); }} />;

  const konusma = (
    <>
      {mesaj.map((m, i) => {
        // `kurallar` is asked only when a paper is opened from an answer that carries no check (the office's confirmed legal rows)
        const burada = m.ek ? { ...m.ek, kurallar: () => onayliKurallar(onayDeposu(oturum.magaza)) } : null;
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
              ...(m.ek?.gozden && taslak?.git ? { onGit: (n: number) => { const id = paragrafNolari(taslak.baglam?.()?.paragraflar ?? []).find((x) => x.no === n)?.id; if (id) taslak.git?.(id); } } : {}),
              ...(m.ek?.takvim ? { onSure: (sr: SureSatiri) => { const b = { ...(dosya ? { dosya: dosya.kayitNo } : {}), sure: { tarih: sr.tarih, baslik: sr.satir } }; yeni.ac("Süre", b); } } : {}),
              ...(dosya && m.kim === "model" && m.ek && !m.ek.kart ? { nota: { kaydedildi: notlanan.has(i), onKaydet: () => void komutlari.calistir("notEkle", { dosya: dosya.kayitNo, metin: m.metin }).then((y) => { if (alindi(y)) setNotlanan((n) => new Set(n).add(i)); }) } } : {}),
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
      {modelli && gonderiliyor ? <BekleyenYanit akan={akan} dusunuyor={dusunuyor} bekleme={bekleme} gecen={gecen} onDurdur={() => durdurucular.current.get(aktifAnahtar)?.abort()} /> : null}
      {hataKutusu}
    </>
  );

  // the first name of the person, from the team list (the short name when the list is not read)
  const ekipAd = oturum.magaza ? buroEkipGorunumu(oturum.magaza).ekip.find((e) => e.kisa === oturum.profil?.kisa)?.ad : "";
  const ilkAd = (ekipAd || oturum.profil?.kisa || "").replace(/^Av\.?\s+/i, "").trim().split(/\s+/)[0] ?? "";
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
      basladi={mesaj.length > 0 || gonderiliyor || hataKarti !== null || bosAcik}
      ust={dosya ? undefined : (
        <>
          <button type="button" className="btn ghost as-geri" onClick={() => yeniSohbet(false, false)}>‹ Asistan</button>
          <button type="button" className="btn ghost icon as-yeni" aria-label="Yeni konuşma" title="Yeni konuşma" disabled={mesaj.length === 0 && !gonderiliyor} onClick={() => yeniSohbet()}><Ikon ad="yeniKonusma" /></button>
        </>
      )}
      ek={ek}
      besteci={besteci}
      karsilama={<Karsilama simdi={simdi} ad={ilkAd} dosyali={dosya !== undefined} />}
      son={<SonKonusmalar simdi={simdi} />}
      konusma={konusma}
      secimler={secimler}
      emsal={dosya && emsalAcik && ictihatPlug ? <AgentEmsal plug={ictihatPlug} dosya={dosya} bugun={bugun(simdi)} taslak={taslak} onGeri={() => setEmsalAcik(false)} /> : null}
    />
  );
}

/**
 * The first screen of the Asistan page (2.22.2): the same header as Bugün: the date on the small line, then the greeting by the time of
 * day with the first name as the left-aligned title, the assistant's small mark beside it. In a file's panel it is the compact greeting.
 */
function Karsilama({ simdi, ad, dosyali }: { simdi: Date; ad: string; dosyali: boolean }) {
  const baslik = `${selam(simdi)}${ad ? `, ${ad}` : ""}`;
  if (dosyali) {
    return (
      <header className="as-karsilama as-karsilama-dar">
        <span className="as-isaret" aria-hidden="true"><AsistanIsareti boyut={30} /></span>
        <h1 className="as-selam">{baslik}</h1>
      </header>
    );
  }
  return (
    <header className="sayfa-basligi as-karsilama">
      <div className="sayfa-basligi-metin">
        <p className="sayfa-basligi-ust">{tamTarih(bugun(simdi))}</p>
        <h1><span className="as-isaret" aria-hidden="true"><AsistanIsareti boyut={30} /></span>{baslik}</h1>
      </div>
    </header>
  );
}
