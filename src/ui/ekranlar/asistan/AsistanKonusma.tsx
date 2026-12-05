import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type SetStateAction } from "react";
import { adliYer, emsalKonusu, istekAnla, klasorIsi, oneriler, soruyaDonus, turKur, yonlendirAnla, type KayitIstegi, type TurIs, type TurKarari } from "../../../alan/asistan/sorgular";
import { sablonTuru } from "../../../alan/belge/sorgular";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import { bugun } from "../../../cekirdek/tarih";
import { yanitRolu } from "./yanitRolu";
import { asistanIste, kesikBelgeler, type OkumaBellegi } from "../../../servis/asistanIste";
import { ictihatAktarici, type IctihatPlug } from "../../../servis/ictihat";
import { alindi } from "../../../oturum/kayitSonucu";
import { useYeni } from "../../app/yeniBaglam";
import { taslakBurosu } from "../../../oturum/buroVeri";
import { useBuro, useKomut, useOturum, useYonetici } from "../../kancalar";
import { GIZLILIK, GIZLILIK_KISA, RAPORLAR, type AcikTaslak, type KonusmaDosyasi, type KonusmaYeri, type RaporTuru } from "./konusmaTipleri";
import { grupAdresi } from "../ayarlar/gruplar";
import { type SeciliBelge } from "../belge/BelgeSecici";
import { dosyaEtkinAnahtar, dosyaMesajiEkle, dosyaSohbetiOku, dosyaYeniKonusma, sohbetBurolu, sohbetBuroluIsaretle, sohbetCalisiyor, sohbetDinle, sohbetKisiKoy, sonMesajiKaldir, type Mesaj, type MesajEk } from "../belge/sohbetDurum";
import { taslagiYanitaBagla, taslaklariDinle, taslaklarOku } from "../belge/taslakDurum";
import { silinenKopyalar } from "../../../oturum/belgeVeri";
import { ModelHataKarti } from "../ortak/ModelHataKarti";
import { AgentEmsal } from "./AgentEmsal";
import { aktarilanBelge } from "./belgeAktar";
import { belgeAcHazirla } from "./belgeAcHazirla";
import { sablonKagidi } from "./sablonKagidi";
import { Besteci, type BestecideEksik } from "./Besteci";
import { useBilgisayardanEk } from "./BilgisayardanEk";
import { DosyaBelgeleri } from "./DosyaBelgeleri";
import { belgeIstegiAl, belgeIstegiDinle } from "./belgeIstegi";
import { isAdi, type KomutKimligi, sablonIstegi } from "./komutlar";
import { useKlasorOnerisi } from "./klasorAgaci";
import { KlasorOnerisi } from "./KlasorOnerisi";
import { belgeOlarakAcilabilir, kagitBasligiVar, UZUN_YANIT } from "./yanitYeri";
import { sablonAdi, turuneGore, useSablonlar } from "./YazSecimi";
import type { SureSatiri } from "./sureAyikla";
import { turGirdisi } from "./turGirdisi";
import { baslangicListesi, type Baslangic } from "./baslangiclar";
import { cipListesi } from "./cipler";
import { istekKur } from "./istekKur";
import { korunanSablonuAc } from "./korunanAc";
import { Secimler } from "./Secimler";
import { KaynakDegisti, kaynakDosyalari } from "./KaynakDegisti";
import { paragrafNolari } from "../belge/paragrafNo";
import { adliParagrafBaglami, duzenlemeBaglami, tamDegisiklik } from "../belge/paragrafHedefi";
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
import { yonlendirmeEylemi } from "./yonlendirme";
import { birlesik, BOS_KAYNAK, kaynakDinle, kaynakOku, kaynakYaz } from "../belge/kaynakDurum";

export type { AcikTaslak, KonusmaDosyasi, KonusmaYeri } from "./konusmaTipleri";

type Izinli = Extract<TurKarari, { izinli: true }>;

/** What one running turn shows while it is awaited; each conversation has its own, so a conversation left behind keeps running. */
interface TurDurumu {
  akan: string;
  dusunuyor: boolean;
  bekleme: string;
  basladi: number;
}
/** `devam`: some chosen documents cannot be read, the others can; the lawyer may send without them. */
type HataKartiDegeri = { kod: HataKodu; p?: Record<string, string> } | { metin: string; devam?: { verilen?: { karar: Izinli; soru: string }; disarida: string[] } };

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
  const [maskeNotu, setMaskeNotu] = useState(false);
  // “Web’de ara” (2.22.3): off until pressed, and only for the conversation it was pressed in
  const [webSohbeti, setWebSohbeti] = useState<string | null>(null);
  const [sablon, setSablon] = useState<SeciliBelge | null>(null);
  const [secici, setSecici] = useState<"belge" | null>(null);
  // "Belge yaz": the question "Şablonsuz / Şablonla" asked of a typed request or a "Belge" press, and the send waiting for its answer
  const [baslangicSor, setBaslangicSor] = useState(0);
  const soruldu = useRef(false);
  const [gonderSirada, setGonderSirada] = useState<"" | "sablon" | "uyarisizsa">("");
  const [kaynakIste, setKaynakIste] = useState(0);
  // the sentence the program already read a job into: with the job removed, the same words go as a plain question
  const anlasilanYazi = useRef("");
  // the job in the box is the program's own reading: "hayır, sadece soruyorum" takes it back (one the lawyer chose stays)
  const tahminIs = useRef<TurIs | null>(null);
  // the record form a sentence opened, said under the box while that sentence stands in it
  const [acilanForm, setAcilanForm] = useState<{ kalem: string; yazi: string } | null>(null);
  useEffect(() => {
    if (is === "sor" || tahminIs.current !== is || !soruyaDonus(yazi)) return;
    tahminIs.current = null;
    setIs("sor");
    setSablon(null);
    // only the words typed take it back
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yazi]);
  const [istenenSablon, setIstenenSablon] = useState("");
  // court decisions added to the request as sources (named by their künye), and the side window that finds them
  const [kararlar, setKararlar] = useState<readonly { ad: string; metin: string }[]>([]);
  const [ictihatAcik, setIctihatAcik] = useState(false);
  const [panel, setPanel] = useState<"model" | "klasor" | null>(null);
  // "Emsal bul" of a dosya's Asistan takes the panel, with a way back to the conversation
  const [emsalAcik, setEmsalAcik] = useState(false);
  const [emsalKonu, setEmsalKonu] = useState("");
  // ticked documents that will be cut: said beside the send button, never a refusal
  const [kesik, setKesik] = useState<string[]>([]);
  const [odak, setOdak] = useState(0);
  // the papers made from answers: an answer that has one opens it again and never makes a copy
  const kagitlar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  // the conversation shown: the file's current one, or the Asistan page's (kayıt no ""); each is kept, so a new one can be started beside it (2.22.1)
  const kayitNo = dosya?.kayitNo ?? "";
  const oku = (): readonly Mesaj[] => dosyaSohbetiOku(kayitNo);
  const mesaj = useSyncExternalStore(sohbetDinle, oku, oku);
  const aktifAnahtar = useSyncExternalStore(sohbetDinle, () => dosyaEtkinAnahtar(kayitNo), () => kayitNo);
  const aktifRef = useRef(aktifAnahtar);
  aktifRef.current = aktifAnahtar;
  // a task that proposes the folder chooses afresh; every other job also reads what an earlier task of this conversation read
  const tasinir = !klasorIsi(is) && is !== "karsilastir";
  const tasinirRef = useRef(tasinir);
  tasinirRef.current = tasinir;
  // each conversation keeps its own documents (kaynakDurum), the same wherever that conversation or its draft is shown
  const oKaynak = () => kaynakOku(aktifAnahtar);
  const buKaynak = useSyncExternalStore(kaynakDinle, oKaynak, oKaynak);
  const belgeler = useMemo(() => (tasinir ? birlesik(buKaynak) : buKaynak.secilen), [buKaynak, tasinir]);
  const setBelgeler = useCallback((v: SetStateAction<readonly SeciliBelge[]>) => kaynakYaz(aktifRef.current, (k) => {
    const gorunen = tasinirRef.current ? birlesik(k) : k.secilen;
    const yeni = typeof v === "function" ? v(gorunen) : v;
    if (!tasinirRef.current) return { ...k, secilen: yeni };
    return { secilen: yeni.filter((b) => !k.tasinan.some((t) => t.id === b.id)), tasinan: k.tasinan.filter((t) => yeni.some((b) => b.id === t.id)) };
  }), []);
  // the page's empty conversation opened with "Yeni konuşma": the conversation view with a header, not the start screen
  const [bosAcik, setBosAcik] = useState(false);
  const [uygulanan, setUygulanan] = useState<number | null>(null);
  const [degistiren, setDegistiren] = useState<number | null>(null);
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
  // with more than one büro: the one this conversation drafts for (the file's own, else the switch's)
  const buroSecimi = useBuro();
  const taslakBuro = taslakBurosu(oturum.magaza, dosya?.kayitNo, buroSecimi.durum.secili);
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
    setDegistiren(null);
    setKopyalanan(null);
    setNotlanan(new Set());
    sohbetDosyasi.current = null;
  }, [aktifAnahtar]);

  const okumaBellegi = useRef<OkumaBellegi>(new Map());
  useEffect(() => {
    let iptal = false;
    void kesikBelgeler(oturum.islem, belgeler, okumaBellegi.current, [...ek.ekler, ...kararlar]).then((k) => { if (!iptal) setKesik(k); });
    return () => { iptal = true; };
  }, [belgeler, ek.ekler, kararlar, oturum.modelSecimi, oturum.islem]);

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
    const mevcut = buKaynak;
    dosyaYeniKonusma(kayitNo);
    kaynakYaz(dosyaEtkinAnahtar(kayitNo), () => (kaynakKalsin ? mevcut : BOS_KAYNAK));
    setWebSohbeti(null);
    setMaskeNotu(false);
    sohbetDosyasi.current = null;
    setUygulanan(null);
    setKararlar([]);
    if (!kaynakKalsin) ek.temizle();
    setSablon(null);
    setIs("sor");
    setYazi("");
    setHataKarti(null);
    setBosAcik(!dosya && bos);
  }

  // ---- what this turn is: asked of `turKur`, never decided here
  const baglam = taslak?.baglam?.();
  // a paper the lawyer sees beside the conversation; on a file's own page its last paper is only kept ready, out of sight
  const yanda = yerAdi === "belge" || (yerAdi === "sayfa" && taslak !== undefined);
  // what an edit is asked of: on a paper in sight the whole of it when nothing smaller is meant; out of sight only what is named
  const hedefBaglami = <T extends Parameters<typeof duzenlemeBaglami>[0]>(b: T, y: string): T & { tum?: true } => (yanda ? duzenlemeBaglami(b, y) : adliParagrafBaglami(b, y));
  // an edit is offered only for a paper that is open and not yet filed
  const duzenlenir = Boolean(baglam && baglam.gorunur !== false && !baglam.sunuldu);
  const sablonKorunan = sablon !== null && ["docx", "udf"].includes(sablonTuru(sablon.ad, sablon.mime ?? "") ?? "");
  const { oneriListesi, kalan, secili, secimiYaz, klasorDurumu, listelenmeyen } = useKlasorOnerisi(dosya?.klasor ?? "", belgeli && dosya !== undefined, is);
  const girdi = (j: TurIs, y: string, say = secili.size) => turGirdisi({
    yer: yerAdi, dosya: dosya ? { klasor: klasorDurumu, sayi: say } : null, baglam: baglam && j === "duzenle" ? hedefBaglami(baglam, y) : baglam, is: j, rapor, secilen: belgeler.length, ek: ek.ekler, kararlar, kesik,
    sablon: sablon ? (sablonKorunan ? "korunan" : "duz") : null, yazi: y,
  });
  const karar: TurKarari = turKur(girdi(is, yazi));
  // would the folder be proposed (whatever is ticked)? asked of the engine with every proposed document counted
  const oneriVar = (() => { const k = turKur(girdi(is, yazi, oneriListesi.length)); return k.izinli && k.klasordenOner; })();
  const oneriListesiBos = oneriler({ dosyaVar: dosya !== undefined, durusmaGunSonra: dosya?.oneri?.durusmaGunSonra ?? null, acikSure: dosya?.oneri?.acikSure ?? null });
  const gonderilebilir = modelli && !gonderiliyor && karar.izinli;

  function belgeSecAc() {
    if (dosya && belgeli) setPanel("klasor");
    else setSecici("belge");
  }
  const eksik: BestecideEksik | null =
    !karar.izinli && is !== "sor"
      ? { metin: karar.eksik, ...(belgeli && (karar.eylem === "dosyaSec" || karar.eylem === "belgeSec" || karar.eylem === "ikiBelgeSec") ? { eylem: { ad: "Seç", calistir: belgeSecAc } } : {}) }
      : null;

  async function gonder(verilen?: { karar: Izinli; soru: string }, disarida?: readonly string[]) {
    if (!verilen && /^\s*\/maskele\s*$/i.test(yazi)) {
      setYazi("");
      ayarKomutu("maskele");
      return;
    }
    const tur = verilen ?? (karar.izinli ? { karar, soru: karar.korunanSablonAc && sablon && !yazi.trim() ? sablon.ad : karar.soru } : null);
    if (!tur || !modelli || gonderiliyor) return;
    setMaskeNotu(false);
    soruldu.current = false;
    // a plain sentence that asks for one of the jobs runs that job; the program reads it itself, whatever the model
    const kagit = taslak?.baglam?.();
    const sonYanit = [...mesaj].reverse().find((m) => m.kim === "model");
    const sozSonrasi = sonYanit !== undefined && !(sonYanit.ek?.duzenleme || sonYanit.ek?.hedef || sonYanit.ek?.kart || sonYanit.ek?.acilabilir);
    const oku = (acik: boolean) => istekAnla(yazi, { dosya: dosya !== undefined && belgeli, belgeSayisi: belgeler.length + ek.ekler.length, taslak: acik, secim: acik && Boolean(kagit?.secilen), konusma: mesaj.length > 0, sozSonrasi, bugun: bugun(simdi), isler: komutlar });
    // the paper a file's page keeps out of sight is not "the open paper": it is meant only when a paragraph or section of it is named
    const gizliKagitta = () => { const a = !yanda && kagit && adliYer(yazi) ? oku(true) : null; return a?.is === "duzenle" ? a : null; };
    const anlasilan = !verilen && is === "sor" && anlasilanYazi.current !== yazi.trim() && !soruyaDonus(yazi)
      ? (gizliKagitta() ?? oku(yanda))
      : null;
    anlasilanYazi.current = anlasilan ? yazi.trim() : "";
    if (anlasilan?.is === "kayit") { kayitFormuAc(anlasilan.kayit); return; }
    if (anlasilan) {
      // a paper is asked the one thing first; the answer sends it
      if (anlasilan.is === "dilekce") {
        setIs("dilekce");
        setSablon(null);
        tahminIs.current = "dilekce";
        soruldu.current = true;
        setBaslangicSor((n) => n + 1);
        return;
      }
      if (anlasilan.is === "rapor") setRapor(anlasilan.rapor);
      isSec(anlasilan.is);
      tahminIs.current = anlasilan.is;
      // a job that would read folder documents nobody ticked shows them and waits: nothing leaves unseen
      const klasorGosterilecek = dosya !== undefined && klasorIsi(anlasilan.is) && belgeler.length + ek.ekler.length + kararlar.length === 0;
      if (anlasilan.is !== "emsal" && !klasorGosterilecek) setGonderSirada("uyarisizsa");
      return;
    }
    const { soru } = tur;
    let k = tur.karar;
    // a Word or UYAP template with no marked place is written from, like a plain template; the lawyer is told after the answer
    let alansiz = false;
    // a suggestion is sent as given: the box and the chip are not touched. What the lawyer typed comes back if the turn fails.
    const yazilan = verilen ? (k.motorIs === "cevap" ? soru : "") : yazi.trim();
    const isDegeri = verilen ? "sor" : is;
    // the job and its template belong to this one turn; a turn that fails gets them back
    const secilenSablon = sablon;
    if (!verilen) {
      setYazi("");
      setIs("sor");
      setSablon(null);
    }
    setHataKarti(null);
    const turKimligi = aktifRef.current;
    turYaz(turKimligi, {});
    sohbetCalisiyor(turKimligi, true);
    const yanitEkle = (metin: string, ekBilgi?: MesajEk) => ekle("model", metin, Date.now(), ekBilgi, turKimligi);
    sohbetDosyasi.current ??= kaynakDosyalari(belgeler)[0] ?? null;
    // anything of the office in this turn closes web search for the conversation, whatever becomes of the answer
    if (dosya !== undefined || belgeler.length > 0 || ek.ekler.length > 0 || sablon !== null || k.klasordenOner || taslak?.baglam?.() !== undefined) sohbetBuroluIsaretle(turKimligi);
    // a protected template opened with an empty box has no words of the lawyer: its name is never posted as his message
    const sablonAcilir = k.korunanSablonAc === true;
    const benEklendi = !(sablonAcilir && !yazilan);
    if (benEklendi) ekle("ben", soru, Date.now(), undefined, turKimligi);
    // an error is a card, never a message: the thread is as it was, the question and the job return (when the lawyer has gone to another conversation, the question stays where it was asked)
    const geri = () => { if (aktifRef.current !== turKimligi) return; if (benEklendi) sonMesajiKaldir(kayitNo, turKimligi); setYazi(yazilan); setIs(isDegeri); setSablon(secilenSablon); setOdak((n) => n + 1); };
    try {
      // the ticked documents, and the folder's proposed ones as the lawyer left them ticked
      const okunacak: readonly SeciliBelge[] = k.klasordenOner ? [...belgeler, ...oneriListesi.filter((b) => secili.has(b.id)).map((b) => ({ id: b.id, ad: b.ad }))] : belgeler;
      const sablonTur = sablon && sablonTuru(sablon.ad, sablon.mime ?? "");
      if (k.korunanSablonAc && sablon && (sablonTur === "docx" || sablonTur === "udf")) {
        const eklenenler = [...ek.ekler.map((e) => ({ ...e, belge: true as const })), ...kararlar];
        try {
          const id = await korunanSablonuAc({ islem: oturum.islem, magaza: oturum.magaza, sablon, tur: sablonTur, dosyaNo: dosya?.kayitNo, buro: taslakBuro?.kod ?? "", simdi: bugun(simdi), kim: oturum.profil?.kisa ?? "oturum", soru, okunacaklar: okunacak, ekler: eklenenler, yazilacak: yazilan !== "" || okunacak.length + eklenenler.length > 0 });
          if (id !== null) {
            yanitEkle(`${sablonAdi(sablon.ad)} şablonu açıldı.`);
            if (onTaslakAc) onTaslakAc(id);
            else location.hash = dosya ? "#dosyalar?k=" + encodeURIComponent(dosya.kayitNo) + "&b=" + encodeURIComponent(id) : "#belgeler?b=" + encodeURIComponent(id);
            return;
          }
          const yazim = turKur({ ...girdi(isDegeri, yazilan || "Seçilen şablonun dili ve düzeniyle belgeyi yaz."), sablon: "duz" });
          if (!yazim.izinli) throw new Error(yazim.eksik);
          k = yazim;
          alansiz = true;
        } catch (e) { geri(); setHataKarti({ metin: e instanceof Error ? e.message : "Şablon açılamadı." }, turKimligi); return; }
      }
      const acikKagit = taslak?.baglam?.();
      const belge: (typeof acikKagit & { tum?: true }) | undefined = acikKagit && isDegeri === "duzenle" ? hedefBaglami(acikKagit, soru) : acikKagit;
      const istek = istekKur({ ...(dosya?.notlar ? { notlar: dosya.notlar } : {}), depo: onayDeposu(oturum.magaza), bugun: bugun(simdi), karar: k, soru, adlariGizle, mesajlar: mesaj, baglam: belge, belgeler: okunacak, dosyaNo: dosya?.kayitNo, dosyaBagli: sohbetDosyasi.current !== null || sohbetBurolu(turKimligi), webde: webOlur && webde, sablon, buro: taslakBuro?.ad, kaynaklar: [...ek.ekler.map((e) => ({ ...e, belge: true as const })), ...kararlar] });
      const kes = new AbortController();
      durdurucular.current.set(turKimligi, kes);
      let toplanan = "";
      turYaz(turKimligi, { akan: "", dusunuyor: false, bekleme: okunacak.length + ek.ekler.length > 0 ? `${okunacak.length + ek.ekler.length} belge okunuyor…` : "" });
      const basladi = Date.now();
      const okunanMetinler = new Map<string, string>();
      const okuyan = { al: () => oturum.islem.al(), modelSor: (...a: Parameters<typeof oturum.islem.modelSor>) => oturum.islem.modelSor(...a), belgeMetni: async (id: string) => { const r = await oturum.islem.belgeMetni(id); if (r.ok) okunanMetinler.set(id, r.deger.metin); return r; } };
      const s = await asistanIste(okuyan, { ...istek, ...(istek.sablon ? { sablonKagidi: sablonKagidi(oturum.magaza, dosya?.kayitNo, bugun(simdi), taslakBuro?.kod ?? "") } : {}), ...(disarida ? { disarida } : {}) }, bugun(simdi), { asama: (a) => turYaz(turKimligi, { bekleme: a }), parca: (p) => { if (!p) { turYaz(turKimligi, { dusunuyor: true }); return; } toplanan += p; turYaz(turKimligi, { akan: toplanan }); }, sinyal: kes.signal });
      if (s.durum === "red" && s.kod === "claude_durduruldu") {
        // what was written before Durdur is kept as it is, marked unfinished
        yanitEkle(toplanan.trim() ? `${toplanan}\n\n(Durduruldu. Yanıt yarım.)` : "Durduruldu.");
      } else if (s.durum === "red" && s.kod === "model_yarim" && toplanan.trim()) {
        // the model could not finish: what it did write stays in the thread, marked, and is never put into a paper by itself
        yanitEkle(`${toplanan}\n\n(Yanıt yarım kaldı: model bitiremedi. İsteği bölerek yeniden deneyin.)`);
      } else if (s.durum === "yanit") {
        // what the task read from the folder stays with this conversation for its follow-up questions
        if (k.klasordenOner) kaynakYaz(turKimligi, (x) => ({ ...x, tasinan: okunacak.filter((b) => !disarida?.includes(b.id) && !x.secilen.some((y) => y.id === b.id)) }));
        // a whole-paper edit is narrowed to the paragraphs it changes; an answer too small to be the paper is never put over it
        const tam = belge?.tum ? tamDegisiklik(belge.paragraflar ?? [], s.kontrol?.temizMetin ?? s.metin, soru) : undefined;
        if (tam === "ayni") { yanitEkle("Metinde bir değişiklik yapılmadı: gelen yanıt belgenin aynısı."); return; }
        const imlecte = k.imlec && belge !== undefined && tam !== null;
        const metin = tam ? tam.metin : s.metin;
        const hedef = imlecte ? (tam ? { ...belge.hedef, secim: tam.secim } : belge.hedef) : undefined;
        const once = tam ? tam.once : belge?.secilen;
        const kontrol = s.kontrol && tam ? { ...s.kontrol, temizMetin: tam.metin } : s.kontrol;
        // a plain question that asked for a decision, a sum or a last day: its own place is offered under the answer
        const yonlendir = k.motorIs === "cevap" ? yonlendirAnla(soru) : null;
        yanitEkle(metin, { ...(yonlendir ? { yonlendir } : {}), ...(hedef ? { hedef } : {}), ...(imlecte && once ? { karsilastirma: { ad: belge.ad, once, ...(belge.kayitliSurum ? { surum: belge.kayitliSurum } : {}) } } : {}), ...(k.motorIs === "duzenle" ? { duzenleme: tam ? "tum" as const : "parca" as const } : {}), okunan: s.okunan.map((o) => o.ad), kaynaklar: kaynaklariKur({ belgeler: okunacak, ekler: istek.ekKaynaklar ?? [], okunanIdler: s.okunan.map((o) => o.id), sigmayan: s.sigmayan, metinler: okunanMetinler }), kesik: s.okunan.filter((o) => o.kisaltildi).map((o) => o.ad), sigmayan: s.sigmayan, ...(s.okunamayan ? { okunamayan: s.okunamayan } : {}), ...yanitRolu(oturum.islem, oturum.magaza, s), sn: Math.round((Date.now() - basladi) / 1000), acilabilir: tam !== null && belgeOlarakAcilabilir(metin, k.hedef === "belgeKarti", k.motorIs === "duzenle"), kart: k.hedef === "belgeKarti", ...(k.motorIs === "takvim" ? { takvim: true } : {}), ...(k.motorIs === "gozden" ? { gozden: true } : {}), baslik: soru, ...(kontrol ? { kontrol } : {}), ...(s.web ? { web: s.web } : {}), ...(k.motorIs === "yaz" && sablon ? { sablon: { id: sablon.id, ad: sablon.ad } } : {}) });
        if (tam === null) yanitEkle("Yanıt belgenin tamamı değil, bu yüzden belgenin üstüne yazılmaz. Eklenecek ya da değişecek yeri seçip yeniden isteyin ya da metni kopyalayın.");
        if (alansiz) yanitEkle("Bu şablonda doldurulacak işaretli yer yok. Metin, şablonun dili ve düzeni örnek alınarak yazıldı; asıl dosyanın sayfa biçimi aktarılmadı. Biçimin korunması için şablonda değişecek yerleri {{…}} ile işaretleyin.");
      } else if (s.durum === "okunamadi") {
        geri();
        setHataKarti({ metin: `Şu belgeler okunamadı; istek gönderilmedi: ${s.okunamayan.map((o) => `${o.ad} (${hataMetni(o.kod)})`).join("; ")}`, ...(s.kalanVar ? { devam: { ...(verilen ? { verilen } : {}), disarida: s.okunamayan.map((o) => o.id) } } : {}) }, turKimligi);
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

  useEffect(() => {
    if (!gonderSirada || gonderiliyor) return;
    setGonderSirada("");
    // the template question is answered: folder papers nobody ticked or looked at are shown first, and Gönder sends them
    if (gonderSirada === "sablon" && dosya?.klasor && belgeli && belgeler.length + ek.ekler.length + kararlar.length === 0 && (klasorDurumu === "bagli_degil" || (karar.izinli && karar.klasordenOner && secili.size > 0))) {
      setKaynakIste((n) => n + 1);
      return;
    }
    // a warning of the job ("Belge okunmayacak…") is read before anything is sent on its own
    if (gonderilebilir && !(gonderSirada === "uyarisizsa" && karar.izinli && karar.uyari)) void gonder();
    // the send waits one render for the chosen job and template
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gonderSirada]);

  // "Belge" pressed elsewhere: this conversation takes it and asks the one thing
  useEffect(() => {
    if (yerAdi === "belge") return;
    const al = () => queueMicrotask(() => {
      const i = belgeIstegiAl(kayitNo);
      if (!i) return;
      setIs("dilekce");
      setSablon(null);
      if (i.sablonId) { setSablondanAc(true); setIstenenSablon(i.sablonId); } else setBaslangicSor((n) => n + 1);
    });
    al();
    return belgeIstegiDinle(al);
  }, [kayitNo, yerAdi]);

  /** "Öner" beside an observation of a review: the edit of that paragraph is written into the box; the lawyer sends it. */
  function gozlemiOner(sira: number, satir: string) {
    const gozlem = satir.replace(/^\s*(?:paragraf|¶)\s*[:#.]?\s*\(?\d{1,3}\)?\s*[:.)—–-]*\s*/i, "");
    soruldu.current = false;
    setIs("duzenle");
    setSablon(null);
    setYazi((y) => [`${sira}. paragrafı şu gözleme göre düzenle: ${gozlem}`, y.trim()].filter(Boolean).join("\n"));
    setOdak((n) => n + 1);
  }

  /** A record asked in a sentence: its form opens with what the sentence says. Nothing is sent, nothing is written until it is saved. */
  function kayitFormuAc({ kalem, ...soz }: KayitIstegi) {
    setAcilanForm({ kalem, yazi: yazi.trim() });
    yeni.ac(kalem, {
      ...(dosya && kalem !== "Müvekkil" && kalem !== "Dosya" ? { dosya: dosya.kayitNo } : {}),
      ilk: soz,
      ...(kalem === "Süre" && soz.tarih ? { sure: { tarih: soz.tarih.split("-").reverse().join("."), baslik: yazi.trim() } } : {}),
      ...(kalem === "Müvekkil" && soz.metin ? { on: { ad: soz.metin } } : {}),
    });
  }

  function isSec(yeni: TurIs) {
    soruldu.current = false;
    tahminIs.current = null;
    if (yeni === "emsal") { setEmsalKonu(emsalKonusu(yazi)); setEmsalAcik(true); return; }
    setIs(yeni);
    if (yeni !== "dilekce") setSablon(null);
    // a job that needs documents opens the picker first (in a file: the folder's list), never a message in the thread
    const k = turKur(girdi(yeni, ""));
    if (!k.izinli && belgeli && (k.eylem === "dosyaSec" || k.eylem === "belgeSec" || k.eylem === "ikiBelgeSec")) belgeSecAc();
  }
  /** A calm start: its job and, in a file, its sentence go into the box; the lawyer sends it. A paper is asked its one thing at once. */
  function basla(b: Baslangic) {
    if (b.soru) setYazi(b.soru);
    if (b.is === "dilekce") {
      soruldu.current = false;
      setIs("dilekce");
      setSablon(null);
      setBaslangicSor((n) => n + 1);
      return;
    }
    isSec(b.is);
    setOdak((n) => n + 1);
  }
  function ayarKomutu(k: "model" | "maskele" | "yeni") {
    if (k === "yeni") yeniSohbet();
    else if (k === "maskele") {
      if (!dosya) { setMaskeNotu(true); return; }
      setAdlariGizle((v) => !v);
    } else setPanel("model");
  }
  async function kopyala(i: number, metin: string) {
    try {
      await navigator.clipboard.writeText(metin);
      setKopyalanan(i);
    } catch {
      setKopyalanan(null);
    }
  }

  const komutlar: KomutKimligi[] = ["ozetle", "karsilastir", "takvim", "eksik", "arastir", "gozden", ...(duzenlenir ? ["duzenle" as const] : []), "dilekce", "eposta", "rapor", "model", "maskele", "yeni"];
  // "Emsal bul" starts from a dosya or from the open paper
  const emsalKagidi = Boolean(taslak?.baglam?.());
  if ((dosya || emsalKagidi) && ictihatPlug) komutlar.splice(6, 0, "emsal");

  const cipler = cipListesi({ belgeli, belgeler, onBelgeler: setBelgeler, sablon: null, onSablon: setSablon, kararlar, onKararlar: setKararlar, adlariGizle, onAdlariGizle: setAdlariGizle });

  // the file is named once, in the page's header; only an open document is named here (19-AS-01)
  const tamami = is === "duzenle" && baglam !== undefined && hedefBaglami(baglam, yazi).tum === true;
  const baglamSatiri = baglam ? <span className="bst-ad">Belge: {baglam.ad}{tamami ? " · tamamı düzenlenecek" : ""}</span> : null;
  // the situation orders the ＋ list (a hearing near, an open deadline); it draws no rows of its own
  const sureNeden = dosya?.oneri?.sureSonGun ? `son gün ${dosya.oneri.sureSonGun}` : dosya?.oneri?.acikSure?.trim() ?? "";
  const siralama = oneriListesiBos.map((o) => ({ is: o.is, neden: o.is === "ozetle" && o.etiket.startsWith("Duruşma") ? (dosya?.oneri?.durusmaZamani ?? "duruşma yakın") : o.is === "dilekce" ? sureNeden : "" }));
  // the ONE line of a chosen task (19-AS-02): kind or task, template, and how many documents will be read
  const [sablondanAc, setSablondanAc] = useState(sablon !== null);
  // "şablon", "şablon nerde": the box lists the templates itself, and choosing one starts the writing job with it
  const sablonIstendi = sablonIstegi(yazi);
  const sablonlar = useSablonlar(sablonIstendi || istenenSablon !== "" || (is === "dilekce" && sablondanAc), istenenSablon);
  useEffect(() => {
    if (!istenenSablon || sablonlar.durum === "yukleniyor") return;
    setSablon(sablonlar.liste.find((x) => x.id === istenenSablon) ?? null);
    setIstenenSablon("");
    setOdak((n) => n + 1);
  }, [istenenSablon, sablonlar.durum, sablonlar.liste]);
  const klasorSayisi = oneriVar ? oneriListesi.filter((b) => secili.has(b.id)).length : 0;
  const belgeSayisi = (belgeli ? belgeler.length : 0) + klasorSayisi + ek.ekler.length;
  const satirParcalari = is === "sor" ? [] : [is === "rapor" ? `${isAdi(is)} · ${rapor}` : isAdi(is), ...(is === "dilekce" && sablon ? [sablonAdi(sablon.ad)] : [])];
  const belgePaneli = oneriVar ? <KlasorOnerisi belgeler={oneriListesi} secili={secili} onDegis={secimiYaz} kapali={gonderiliyor} listelenmeyen={listelenmeyen} kalan={kalan} acik /> : null;
  // the switch is drawn only where a search may happen: a plain question of a conversation with nothing of the office attached
  const webOlur = !dosya && modelli && is === "sor" && !taslak?.baglam?.() && belgeSayisi === 0 && kararlar.length === 0 && !sablon && sohbetDosyasi.current === null && !sohbetBurolu(aktifAnahtar) && !mesaj.some((m) => (m.ek?.okunan?.length ?? 0) > 0);
  const webde = webSohbeti === aktifAnahtar;
  const besteci = (
    <Besteci
      yazi={yazi}
      onYazi={(v) => { setYazi(v); if (v.trim()) setMaskeNotu(false); }}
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
      not={maskeNotu ? "Burada gizlenecek taraf adı yok. Taraf adları, bir dosyanın içindeki sohbette /maskele ile gizlenir." : acilanForm && acilanForm.yazi === yazi.trim() ? `“${acilanForm.kalem}” formu açıldı; kaydetmeden hiçbir şey yazılmaz. Soru olarak sormak için yeniden Gönder’e basın.` : karar.izinli ? karar.uyari : undefined}
      gonderilebilir={gonderilebilir}
      gonderiliyor={gonderiliyor}
      kapali={!modelli || gonderiliyor}
      gonder={() => void gonder()}
      baglam={baglamSatiri}
      siralama={siralama}
      satir={{ parcalar: satirParcalari, belgeSayisi, sayiMetni: belgeSayisi > 0 ? `${belgeSayisi} belge` : oneriVar ? "Yalnız kayıt bilgilerine bakılacak" : null, belgePaneli, ...(oneriVar && kalan > 0 ? { altNot: `Klasörde ${kalan} belge daha var.` } : {}) }}
      yaz={{ onElle: () => { soruldu.current = false; }, sablondanAc: setSablondanAc, sablon: { durum: sablonlar.durum, liste: turuneGore(sablonlar.liste, yazi) }, onSablon: (id) => { setSablon(id === null ? null : (sablonlar.liste.find((x) => x.id === id) ?? null)); if (sablonIstendi) { setYazi(""); setIs("dilekce"); setSablondanAc(true); } else if (soruldu.current) { soruldu.current = false; setGonderSirada("sablon"); } setOdak((n) => n + 1); }, sablonAdi }}
      sablonIstendi={sablonIstendi}
      baslangicSor={baslangicSor}
      kaynakIste={kaynakIste}
      onBaslangicSoruldu={() => setBaslangicSor(0)}
      oneri={<>{!dosya && mesaj.length > 0 && sohbetDosyasi.current !== null && kaynakDosyalari(belgeler).some((d) => d !== sohbetDosyasi.current) ? <KaynakDegisti onYeni={() => yeniSohbet(true)} /> : null}</>}
      web={webOlur ? { acik: webde, degistir: (acik) => setWebSohbeti(acik ? aktifAnahtar : null) } : undefined}
      gizlilik={mesaj.length > 0 || gonderiliyor ? "" : modelli ? GIZLILIK_KISA : "Bu oturumda model yok. Soru gönderilmez."}
      gizlilikAyrinti={modelli ? GIZLILIK : undefined}
      odak={odak}
      kutuId="as-in"
      etiket="Asistana yazın"
    />
  );

  // an empty conversation with nothing written and no job chosen offers a few starts (not beside a paper: its panel is about that paper)
  const baslangiclar = modelli && yerAdi !== "belge" && mesaj.length === 0 && !gonderiliyor && hataKarti === null && is === "sor" && yazi === "" && panel === null
    ? baslangicListesi(dosya ? oneriListesiBos : null).filter((b) => komutlar.includes(b.is as KomutKimligi))
    : [];
  const baslangic = baslangiclar.length === 0 ? null : (
    <div className="as-baslangic" role="group" aria-label="Başlangıçlar">
      {baslangiclar.map((b) => <button key={b.ad} type="button" className="btn ghost sm" onClick={() => basla(b)}>{b.ad}</button>)}
    </div>
  );

  const secimler = <Secimler belgeSecici={secici === "belge"} belgeler={belgeler} onBelgeler={setBelgeler} onBelgeKapat={() => setSecici(null)} ictihat={ictihatAcik ? ictihatPlug : null} onIctihatKapat={() => setIctihatAcik(false)} onKarar={(k) => setKararlar((l) => (l.some((x) => x.ad === k.ad) ? l : [...l, k]))} />;

  const devam = hataKarti && "metin" in hataKarti ? hataKarti.devam : undefined;
  const hataKutusu = hataKarti === null ? null : "metin" in hataKarti ? <HataKarti metin={hataKarti.metin} {...(devam ? { eylem: { ad: "Okunanlarla devam et", calistir: () => void gonder(devam.verilen, devam.disarida) } } : {})} /> : <ModelHataKarti kod={hataKarti.kod} p={hataKarti.p} onYeniden={() => void gonder()} onDuzelt={() => { setOdak((n) => n + 1); setHataKarti(null); }} />;

  const gizliKagitlar = oturum.magaza ? silinenKopyalar(oturum.magaza, kagitlar) : new Set<string>();
  /** Opens a paper that is already there: in the window beside, else at its own address. */
  const kagidaGit = (id: string, dosyaNo: string) => {
    if (onTaslakAc && (!dosya || dosyaNo === dosya.kayitNo)) onTaslakAc(id);
    else location.hash = (dosyaNo ? "#dosyalar?k=" + encodeURIComponent(dosyaNo) + "&b=" : "#belgeler?b=") + encodeURIComponent(id);
  };

  const konusma = (
    <>
      {mesaj.map((m, i) => {
        // `kurallar` is asked only when a paper is opened from an answer that carries no check (the office's confirmed legal rows)
        const burada = m.ek ? { ...m.ek, kurallar: () => onayliKurallar(onayDeposu(oturum.magaza)) } : null;
        const kopyalanabilir = m.kim === "model";
        const kagidi = burada?.acilabilir ? kagitlar.find((t) => t.yanit === m.at && !gizliKagitlar.has(t.id)) : undefined;
        // beside an open paper nothing opens a second one: its text is edited, or replaced. The paper's own answer is in it already.
        const yazilabilir = yanda && Boolean(burada?.acilabilir) && !(kagidi !== undefined && kagidi.id === taslak?.belge);
        const uygulanabilir = taslak !== undefined && !baglam?.sunuldu && m.kim === "model" && (Boolean(m.ek?.hedef) || (yazilabilir && duzenlenir)) && degistiren !== i && m.metin.trim() !== "";
        // the whole text is replaced only by an answer written as a paper: a card, or a long one with a paper's headings
        const kagitMetni = burada?.kart === true || (kagitBasligiVar(m.metin) && m.metin.trim().length >= UZUN_YANIT);
        const yonlendirme = m.ek?.yonlendir ? yonlendirmeEylemi(m.ek.yonlendir, { dosyaNo: dosya?.kayitNo, ictihatVar: ictihatPlug !== null, burada: komutlar.includes("emsal") ? (konu) => { setEmsalKonu(konu); setEmsalAcik(true); } : undefined }) : undefined;
        return (
          <MesajKarti
            key={i}
            m={m}
            eylem={{
              kopyala: kopyalanabilir,
              kopyalandi: kopyalanan === i,
              onKopyala: () => void kopyala(i, burada?.acilabilir && burada.kontrol ? burada.kontrol.temizMetin : m.metin),
              ...(taslak && uygulanabilir ? { uygula: { etiket: m.ek?.karsilastirma ? "Taslağa uygula" : "İmlece ekle", uygulandi: uygulanan === i, onUygula: () => { const metin = burada?.acilabilir ? belgeAcHazirla(m.metin, burada).metin : m.metin; if (taslak.uygula(metin, m.ek?.hedef ?? taslak.baglam?.()?.hedef)) { setUygulanan(i); setDegistiren(null); } }, onGeriAl: () => { if (taslak.geriAl() !== false) setUygulanan(null); } } } : {}),
              ...(yonlendirme ? { yonlendir: yonlendirme } : {}),
              ...(m.ek?.gozden && taslak?.git ? { onGit: (n: number) => { const id = paragrafNolari(taslak.baglam?.()?.paragraflar ?? []).find((x) => x.no === n)?.id; if (id) taslak.git?.(id); }, ...(duzenlenir ? { onOner: gozlemiOner } : {}) } : {}),
              ...(m.ek?.takvim ? { onSure: (sr: SureSatiri) => { const b = { ...(dosya ? { dosya: dosya.kayitNo } : {}), sure: { tarih: sr.tarih, baslik: sr.satir } }; yeni.ac("Süre", b); } } : {}),
              ...(dosya && m.kim === "model" && m.ek && !m.ek.kart ? { nota: { kaydedildi: notlanan.has(i), onKaydet: () => void komutlari.calistir("notEkle", { dosya: dosya.kayitNo, metin: m.metin }).then((y) => { if (alindi(y)) setNotlanan((n) => new Set(n).add(i)); }) } } : {}),
              ...(taslak?.yeniden && duzenlenir && burada && !burada.duzenleme && yazilabilir && kagitMetni ? { yeniden: { yapildi: degistiren === i, onYap: () => {
                const hazir = belgeAcHazirla(m.metin, burada);
                const id = taslak.belge;
                if (!taslak.yeniden?.(hazir.metin)) return;
                setDegistiren(i);
                setUygulanan(null);
                if (id) void hazir.sonra(id, oturum.islem, { simdi: bugun(simdi), ...(dosya ? { dosyaNo: dosya.kayitNo } : {}) });
              }, onGeriAl: () => { if (taslak.geriAl() !== false) setDegistiren(null); } } } : {}),
              ...(burada?.acilabilir && burada.duzenleme !== "tum" && !yanda ? { acEtiketi: kagidi ? "Belgeyi aç" : "Belge olarak aç", onAc: () => {
                if (kagidi) { kagidaGit(kagidi.id, kagidi.dosyaNo); return; }
                const hazir = belgeAcHazirla(m.metin, burada);
                const yeni = onBelgeAc(burada.baslik, hazir.metin);
                if (yeni) { taslagiYanitaBagla(yeni, m.at); void hazir.sonra(yeni, oturum.islem, { simdi: bugun(simdi), ...(dosya ? { dosyaNo: dosya.kayitNo } : {}) }); }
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
      baslangic={baslangic}
      karsilama={<Karsilama simdi={simdi} ad={ilkAd} dosyali={dosya !== undefined} />}
      son={<SonKonusmalar simdi={simdi} />}
      konusma={konusma}
      secimler={secimler}
      emsal={(dosya || emsalKagidi) && emsalAcik && ictihatPlug ? <AgentEmsal plug={ictihatPlug} {...(dosya ? { dosya } : {})} konu={emsalKonu} bugun={bugun(simdi)} taslak={taslak} onGeri={() => setEmsalAcik(false)} /> : null}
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
