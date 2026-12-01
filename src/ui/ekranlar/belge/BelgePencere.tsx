import {taslakMetinden} from "./taslakDurum";
import { BelgeSurumleri } from "./BelgeSurumleri";
import { KorunanBelge } from "./KorunanBelge";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  alanUygula,
  alanlar,
  alintiliAtif,
  atifKontrolu,
  atifiKaydet,
  atifListeMetni,
  atifMetni,
  sablonaDuzelt,
  secimBaglami,
  secimIstemiAyrik,
  sablonaUygunMu,
  duzMetindenParagraflar,
  kaynakcayaEkle,
  ozetliAtif,
  type AtifSonucu,
  type BicimliParagraf,
  gonderildiIsaretle,
  type HukukiSoru,
  KANALLAR,
  type OkunanKarar,
  oneriSil,
  type Kanal,
  type Taslak,
  type Yon,
} from "../../../alan/belge/sorgular";
import { dosyaOzeti } from "../../../alan/kayit/sorguOzet";
import { hataMetni } from "../../../cekirdek/hata";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { asistanIste } from "../../../servis/asistanIste";
import { belgeyiDriveKaydet } from "../../../servis/belgeDrive";
import { disaAktar, type Bicim } from "../../../servis/disaAktar";
import { AGENT_TALIMAT_SAYISI, talimatEkle, talimatlariOku, talimatlariYaz } from "../../../oturum/agentTalimat";
import { ictihatAktarici, type IctihatPlug } from "../../../servis/ictihat";
import { useOturumOpsiyonel } from "../../kancalar";
import { IctihatPenceresi } from "../hukuk/IctihatArama";
import { EYLEM_IKONU, KAYIT_IKONU } from "../../ikonHaritasi";
import { AcilirMenu, MenuAyirac, MenuOgesi } from "../ortak/AcilirMenu";
import { BICIMLER, MIME, saat, tr, yazdir } from "./belgeYardim";
import { BelgeDurum } from "./BelgeDurum";
import { DriveFormu, SunulduFormu } from "./BelgeFormlari";
import { AcikSureOnerisi, DosyayaEklePenceresi } from "./DosyalaPencereleri";
import type { AgentAkisi, AgentIslemleri } from "./BelgeParagraf";
import { icerikSurumu, type OneriHedefi } from "./sohbetDurum";
import { BelgeIsAkisi } from "./BelgeIsAkisi";
import { BelgeSenaryo } from "./BelgeSenaryo";
import { BelgeIctihat, type EmsalEki, type SecilenKarar } from "./BelgeIctihat";
import type { EmsalBaglami } from "./EmsalBul";
import { emsalDosyayaKaydet } from "./emsalKaydet";
import { KagitEditor, type KagitIslemleri } from "./KagitEditor";
import { useSecimAgent } from "./secimAgentKanca";
import { AsistanKonusma, type AcikTaslak, type KonusmaDosyasi } from "../asistan/AsistanKonusma";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { bulguSatiri } from "./bulguMetni";
import { taslakTarafi } from "./taslakTarafi";
import { bulguSayilari, canliBulgular, dogrulanacakOku, useDogrulanacak } from "./dogrulanacak";
import { BekleSatiri, ListeKarti, ListeSatiri, NedenSatiri, Sekmeler, useYanKontrol, YanDugme, YanPanel } from "../../ds";
import {
  agentTaslagiMi,
  adDegistir,
  driveKaydiTamamla,
  bosluklarYeri,
  kararAlintisiEkle,
  metniDegistir,
  surumEkle,
  taslakBul,
  taslakMetni,
  taslakSil,
  taslakYaz,
  turkceDisiHarf,
} from "./taslakDurum";

/** How a save to Drive is written into the draft's history; the next file's version is counted from these lines. */
const DRIVE_IZI = "Drive'a kaydedildi";
const SEKME = ["kontrol", "alan", "surum", "isAkisi"] as const;
type PanelSekme = (typeof SEKME)[number] | "agent" | "ictihat";
type Sekme = PanelSekme | "paper";
const SEKME_AD: Record<PanelSekme, string> = { agent: "Agent", ictihat: "İçtihat", kontrol: "Kontrol", alan: "Alanlar", surum: "Sürümler", isAkisi: "İş akışı" };
const SEKME_IKON: Record<PanelSekme, IkonAd> = { agent: "spark", ictihat: "ictihat", kontrol: "check", alan: "note", surum: "file", isAkisi: "check" };

/** The Agent that works on this draft with the lawyer: the dosya's own conversation, the same one the dosya page shows. */
export interface BelgeAgent {
  simdi: Date;
  dosya: KonusmaDosyasi;
}

/**
 * The document window: a draft (written by the lawyer or the Agent) becomes a paper that is saved to Drive and filed.
 * Every change of the paper goes to the draft store at once; a version is added when the paper is saved to Drive or
 * when the lawyer takes one.
 */
export function BelgePencere(p:Parameters<typeof SerbestBelge>[0]) {
  return p.taslak.asil ? <KorunanBelge key={p.taslak.id} taslak={p.taslak} kim={p.kim} zaman={p.simdi} onKapat={p.onKapat}/> : <SerbestBelge key={p.taslak.id} {...p}/>;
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
  dosya?: { kayitNo?: string; muvekkil?: string; tur?: string; karsi?: string; mahkeme?: string; esas?: string; konu?: string; sifat?: string };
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
  const modelli = oturum?.modelli === true;
  const [gorunum, setGorunum] = useState<Sekme>(mode === "dock" ? "paper" : agentAyar && agentTaslagiMi(taslak) ? "agent" : "kontrol");
  const yan = useYanKontrol("belge-yan");
  const [asistanAlani, setAsistanAlani] = useState<HTMLDivElement | null>(null);
  const kagit = useRef<KagitIslemleri | null>(null);
  const [alan, setAlan] = useState<Record<string, string>>({});
  const [adDuzeni, setAdDuzeni] = useState(false);
  const [adYazi, setAdYazi] = useState("");
  const [ileti, setIleti] = useState<{ hata: boolean; metin: string; eylem?: { ad: string; yap: () => void } } | null>(null);
  // what the program's checker found when the draft came from an answer of the Asistan (shown, never blocking)
  const dogrulanacakKayit = useDogrulanacak(taslak.id);
  const bulgular = canliBulgular(taslak, dogrulanacakKayit);
  const bulguSay = bulguSayilari(bulgular);
  const [silSor, setSilSor] = useState(false);
  const [pencere, setPencere] = useState<"drive" | "sunuldu" | "dosyala" | "sureler" | null>(null);
  const [bicim, setBicim] = useState<Bicim>("docx");
  const [kaydediyor, setKaydediyor] = useState(false);
  const [kanal, setKanal] = useState<Kanal>(KANALLAR[0]);
  const [tarih, setTarih] = useState(tr(simdi));
  const [evrak, setEvrak] = useState("");
  const [isaretHata, setIsaretHata] = useState("");
  const [agent, setAgent] = useState<{ id: string; akan: string; dusunuyor: boolean } | null>(null);
  const [agentHata, setAgentHata] = useState<{ id: string; metin: string } | null>(null);
  const [gecen, setGecen] = useState(0);
  // the Şablon check starts with the first Agent edit that was applied; "Düzelt" puts the fixed text back
  const [sablonDenetimi, setSablonDenetimi] = useState<"var" | "dondu" | null>(null);
  const [sablonNotlari, setSablonNotlari] = useState<{ yer: string; mevcut: string }[]>([]);
  // the person's last Agent instructions, kept on this device
  const kisi = oturum?.profil?.eposta ?? "";
  const [talimatlar, setTalimatlar] = useState<string[]>(() => (typeof localStorage === "undefined" ? [] : talimatlariOku(localStorage, kisi)));
  useEffect(() => {
    setTalimatlar(typeof localStorage === "undefined" ? [] : talimatlariOku(localStorage, kisi));
  }, [kisi]);
  const durdurucu = useRef<AbortController | null>(null);
  const bosluklar = alanlar(taslak);
  const ictihatSekmesi = mode === "page" && ictihatPlug !== null;
  const sekmeler: readonly PanelSekme[] = [...(agentAyar ? (["agent"] as const) : []), ...(ictihatSekmesi ? (["ictihat"] as const) : []), ...SEKME];
  const panel: Sekme = mode === "page" ? (gorunum === "paper" || !sekmeler.includes(gorunum) ? "kontrol" : gorunum) : gorunum;
  // what the lawyer cited is collected at the end of the draft unless they turn it off
  const [kaynakca, setKaynakca] = useState(true);
  const [istem, setIstem] = useState<{ n: number; yazi: string; karar: { ad: string; metin: string } } | undefined>(undefined);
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
  const [atifSonuc, setAtifSonuc] = useState<AtifSonucu[] | null>(null);
  const [atifBakiliyor, setAtifBakiliyor] = useState(false);
  const atifSira=useRef(0);
  const atifHatalari = (atifSonuc ?? []).filter((s) => !s.tamam);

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

  const secimAgent = useSecimAgent({ taslakId: taslak.id, oturum: oturum?.islem ?? null, guncel, kagit, simdi, kim });

  useEffect(() => {
    if (!agent) return;
    setGecen(0);
    const t = setInterval(() => setGecen((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [agent !== null]);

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

  /** What the file writers get: the paragraphs with their marks, alignment, indent, lists and the style the lawyer chose. */
  const paragraflar = () => guncel().paragraflar;

  function indir(b: Bicim) {
    if (b === "pdf") { yazdir(guncel()); return; }
    const r = disaAktar(paragraflar(), b, guncel().antet);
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
      // the file's version counts the saves to Drive: the first file is v1, whatever happened to the draft before
      const no = t.drive ? t.drive.no + 1 : t.surumler.filter((x) => x.ne.startsWith(DRIVE_IZI)).length + 1;
      const r = await belgeyiDriveKaydet({
        drive,
        oturum: oturum.islem,
        paragraflar: paragraflar(),
        bicim,
        ...(t.antet ? {antet:t.antet} : {}),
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
      const sonuc = driveKaydiTamamla(t, guncel(), { no, id:r.deger.id, oz:r.deger.oz, url: r.deger.url, ad: r.deger.ad }, kim, simdi);
      taslakYaz(sonuc);
      setIleti({ hata: false, metin: `Drive'a kaydedildi: ${r.deger.ad}${sonuc.degisti ? ". Sonraki düzenlemeler henüz kaydedilmedi." : ""}` });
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
    // the paper went out: the file's open deadlines are offered for closing
    setPencere(taslak.dosyaNo ? "sureler" : null);
    setIsaretHata("");
  }

  function adKaydet(yeni: string | null) {
    setAdDuzeni(false);
    if (yeni !== null) degistir((t) => adDegistir(t, yeni));
  }

  async function agentIste(id: string, talimat: string) {
    if (!oturum || agent) return;
    const yeniListe = talimatEkle(talimatlar.slice(0, AGENT_TALIMAT_SAYISI), talimat);
    setTalimatlar(yeniListe);
    if (typeof localStorage !== "undefined") talimatlariYaz(localStorage, kisi, yeniListe);
    const t = guncel();
    const p = t.paragraflar.find((x) => x.id === id);
    if (!p) return;
    // the question holds the instruction only; the paragraph (with its neighbours) travels as `secim`, fenced by the request builder
    const { soru } = secimIstemiAyrik(talimat, p.metin, 1);
    const secim = secimBaglami(t.paragraflar, [id]);
    const kes = new AbortController();
    durdurucu.current = kes;
    let toplanan = "";
    setAgent({ id, akan: "", dusunuyor: false });
    setAgentHata(null);
    try {
      const s = await asistanIste(
        oturum.islem,
        { is: "duzenle", soru, secim, kip: "belge", tekAtim: true, belgeler: [], ...(t.dosyaNo ? { dosya: t.dosyaNo } : {}) },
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
        else if (guncel().paragraflar.find(x => x.id === id) !== p || guncel().id !== t.id) setAgentHata({id,metin:"Paragraf değişti. Güncel metin için tekrar öneri isteyin."});
        else taslakYaz({ ...guncel(), oneri: { paragrafId: id, eski: p.metin, yeni, talimat, model: s.model } });
      } else if (s.durum === "okunamadi") setAgentHata({ id, metin: "Belge okunamadı; istek gönderilmedi." });
      else if (s.kod === "claude_durduruldu") setAgentHata({ id, metin: "Durduruldu." });
      else setAgentHata({ id, metin: s.kod === "anahtar_red" || s.kod === "anahtar_yok" ? "Model anahtarı yok ya da kabul edilmedi. Ayarlar › Asistan’dan anahtarınızı girin." : hataMetni(s.kod, s.p) });
    } finally {
      durdurucu.current = null;
      setAgent(null);
    }
  }

  /** "Taslağa uygula": an answer of the Agent goes into the paper (over the selection, else at the caret) as one undo step and one line in Sürümler. */
  const sonUygulama = useRef<Taslak["paragraflar"] | null>(null);
  function belgeBaglami() {
    const t = guncel();
    const secim = kagit.current?.hedef();
    if (!secim) return undefined;
    return { ad: t.ad, kayitliSurum: t.surumler[0]?.no ?? 0, metin: taslakMetni(t), secilen: kagit.current?.secilen() ?? "", hedef: { belge: t.id, surum: icerikSurumu(t.paragraflar), secim } };
  }
  function hedefGecerli(hedef: OneriHedefi) {
    const t = guncel();
    return !t.gonderim && hedef.belge === t.id && hedef.surum === icerikSurumu(t.paragraflar);
  }
  const acikTaslak = {
    baglam: belgeBaglami,
    uygula(metin: string, hedef?: OneriHedefi): boolean {
      if (!hedef || !hedefGecerli(hedef)) {
        setIleti({ hata: true, metin: "Bu önerinin dayandığı belge değişti. Güncel metin için yeniden öneri isteyin." });
        return false;
      }
      if (!kagit.current?.ekle(duzMetindenParagraflar(metin), { hedef: hedef.secim })) return false;
      sonUygulama.current = guncel().paragraflar;
      taslakYaz(surumEkle(guncel(), kim, "Agent yanıtı taslağa uygulandı", simdi));
      return true;
    },
    geriAl() {
      if (sonUygulama.current !== guncel().paragraflar) {
        setIleti({ hata: true, metin: "Öneriden sonra belge değişti. Önceki metni Sürümler bölümünden inceleyin." });
        return false;
      }
      kagit.current?.geriAl();
      sonUygulama.current = null;
      taslakYaz(surumEkle(guncel(), kim, "Agent yanıtı geri alındı", simdi));
      return true;
    },
    atifEkle: (k: SecilenKarar): boolean => atifEkle(k),
    emsalEkle: (k: SecilenKarar, ek: EmsalEki, soru: HukukiSoru | undefined, yon: Yon | undefined): boolean => emsalEkle(k, ek, soru, yon),
  };

  // one handle for the whole life of the window: it always calls the newest closures
  const kolRef = useRef(acikTaslak);
  kolRef.current = acikTaslak;
  const kol = useMemo<AcikTaslak>(
    () => ({
      baglam: () => kolRef.current.baglam(),
      uygula: (m, h) => kolRef.current.uygula(m, h),
      geriAl: () => kolRef.current.geriAl(),
      atifEkle: (k) => kolRef.current.atifEkle(k),
      emsalEkle: (k, ek, soru, yon) => kolRef.current.emsalEkle(k, ek, soru, yon),
    }),
    [],
  );
  useEffect(() => {
    onKol?.(kol);
    return () => onKol?.(null);
  }, [onKol, kol]);

  /** The words the İçtihat tab opens searched with: what is selected in the paper, else the dosya's subject and the paragraph under the caret. */
  const ictihatSorgusu = (): string => {
    const sorgu = (kagit.current?.secilen().trim() || [dosya?.konu, kagit.current?.imlecMetni().split(/\s+/).slice(0, 10).join(" ")].filter(Boolean).join(" ")).replace(/\s+/g, " ").slice(0, 200);
    return /^(sözleşme|dilekçe|taraflar|açıklamalar|konu)$/iu.test(sorgu.trim()) ? "" : sorgu;
  };

  /** The decision goes to the dosya's Emsal list, which is also the office's Emsal library; the legal question is its tag. */
  async function emsalaKaydet(k: SecilenKarar, soru?: HukukiSoru, yon?: Yon) {
    const islem = oturum?.islem;
    if (!islem || !baglandi || !taslak.dosyaNo) return;
    const s = await emsalDosyayaKaydet(islem, taslak.dosyaNo, k, soru, yon);
    if (s) setIleti(s);
  }

  /** One insert into the paper: one undo step, one line in Sürümler, and the decision in the list at the end of the draft. */
  function karariYaz(k: SecilenKarar, par: BicimliParagraf[], ne: string, secenek: { nokta?: { x: number; y: number }; bosluk?: boolean } = {}, emsal: { soru?: HukukiSoru | undefined; yon?: Yon | undefined; ozet?: true } = {}): boolean {
    // the words the search was made from stay: the citation goes in after them
    const sonra = kaynakca ? { sonra: (p: Taslak["paragraflar"], id: () => string) => kaynakcayaEkle(p, k, id) } : {};
    if (!kagit.current?.ekle(par, { ...secenek, secimSonrasi: true, ...sonra })) return false;
    // the same step also keeps the decision in the dosya's Emsal list (one already there is not added twice)
    void emsalaKaydet(k, emsal.soru, emsal.yon);
    // the draft remembers what it cites, for the Atıf kontrolü
    const t = surumEkle(guncel(), kim, `${ne} · ${atifListeMetni(k)}`, simdi);
    taslakYaz({ ...t, atiflar: atifiKaydet(t.atiflar, { ...k, ...(emsal.soru?.soru ? { soru: emsal.soru.soru } : {}), ...(emsal.ozet ? { ozet: true as const } : {}) }) });
    return true;
  }
  /** A decision of the emsal work: the passage copied from its text after the künye, or the lawyer's summary with no quotation marks. */
  const emsalEkle = (k: SecilenKarar, ek: EmsalEki, soru: HukukiSoru | undefined, yon: Yon | undefined): boolean =>
    "alinti" in ek
      ? karariYaz(k, [{ metin: "" }, { metin: alintiliAtif(k, ek.alinti), girinti: 1 }], "Emsal alıntısı eklendi", {}, { soru, yon })
      : karariYaz(k, [{ metin: ozetliAtif(k, ek.ozet) }], "Emsal özeti eklendi", { bosluk: true }, { soru, yon, ozet: true });

  /** "Atıf kontrolü": every decision the draft cites is read again from the case-law server. */
  async function atifKontroluYap(): Promise<AtifSonucu[]> {
    const atiflar = guncel().atiflar ?? [];
    const once=guncel();
    const sira=++atifSira.current;
    setAtifBakiliyor(true);
    const kararlar = new Map<string, OkunanKarar | "yok" | "hata">();
    await Promise.all(
      [...new Set(atiflar.map((a) => a.kimlik))].map(async (id) => {
        const r = await ictihatPlug?.karar(id);
        if (!r) {kararlar.set(id,"hata");return;}
        kararlar.set(id, r.ok ? r.deger : r.kod === "kayit_yok" ? "yok" : "hata");
      }),
    );
    const s = atifKontrolu(atiflar, once.paragraflar, kararlar);
    if(sira===atifSira.current) {setAtifSonuc(once===guncel() ? s : null);setAtifBakiliyor(false);}
    return s;
  }
  /**
   * Before a file leaves (to Drive or the computer) the citations are checked and the red findings of the program's checker are
   * shown; when there is something the lawyer is told and may go on. Nothing is blocked.
   */
  async function atifOnce(ad: string, devam: () => void) {
    const kirmiziTum = canliBulgular(guncel(), dogrulanacakOku(taslak.id)).filter((b) => b.seviye === "hata");
    const kirmiziYaz = (l: typeof kirmiziTum) => (l.length ? `${l.length} kırmızı bulgu var (${bulguSatiri(l[0] as (typeof l)[number])}${l.length > 1 ? " …" : ""})` : "");
    // nothing cited: the file leaves at once
    const once=guncel();
    if (!once.atiflar?.length && !atifKontrolu([],once.paragraflar,new Map()).length) {
      if (!kirmiziTum.length) devam();
      else setIleti({ hata: true, metin: `${kirmiziYaz(kirmiziTum)}; Kontrol sekmesinde işaretli.`, eylem: { ad, yap: devam } });
      return;
    }
    const kotu = (await atifKontroluYap()).filter((s) => !s.tamam).length;
    if (once !== guncel()) {setIleti({hata:true,metin:"Belge değişti. Güncel sürümde kontrolü yeniden çalıştırın."});return;}
    // one notice for a decision that is not among the supplied ones: the citation check already says it, so the checker's `atif` findings are not said again
    const kirmizi = kotu ? kirmiziTum.filter((b) => b.tur !== "atif") : kirmiziTum;
    if (!kotu && !kirmizi.length) devam();
    else setIleti({ hata: true, metin: `${[kotu ? `${kotu} atıf kontrolden geçmedi` : "", kirmiziYaz(kirmizi)].filter(Boolean).join("; ")}; Kontrol sekmesinde işaretli.`, eylem: { ad, yap: () => {if(once===guncel()) devam();else setIleti({hata:true,metin:"Belge değişti. Kontrolü yenileyin."});} } });
  }
  const atifEkle = (k: SecilenKarar, nokta?: { x: number; y: number }) => karariYaz(k, [{ metin: atifMetni(k) }], "İçtihat atfı eklendi", { bosluk: true, ...(nokta ? { nokta } : {}) });
  const alintiEkle = (k: SecilenKarar, secilen: string) => {
    const parca = secilen.replace(/\s+/g, " ").trim();
    if (parca) karariYaz(k, [{ metin: "" }, { metin: `\u201c${parca}\u201d`, girinti: 1 }, { metin: atifMetni(k), girinti: 1 }], "İçtihattan alıntı eklendi");
  };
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

  const sablonSonucu = sablonDenetimi && taslak.kalip ? sablonaUygunMu(taslak.kalip, taslak.paragraflar) : null;
  const sablonKarti = sablonSonucu && taslak.kalip
    ? {
        sapma: sablonSonucu.sapmalar.length,
        donuldu: sablonDenetimi === "dondu",
        notlar: sablonNotlari,
        onDuzelt() {
          const kalip = guncel().kalip;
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

  const senaryo =
    modelli && oturum && taslak.paragraflar.length > 0 && !taslak.gonderim ? (
      <BelgeSenaryo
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
            if (guncel().kalip) setSablonDenetimi("var");
            return true;
          },
          geriAl() {
            kagit.current?.geriAl();
            taslakYaz(surumEkle(guncel(), kim, "Agent: öneri geri alındı", simdi));
          },
          git,
        }}
      />
    ) : undefined;

  const akis: AgentAkisi | null = agent ? { akan: agent.akan, dusunuyor: agent.dusunuyor, gecen } : null;

  const islem: AgentIslemleri = {
    agentIste: (id, talimat) => void agentIste(id, talimat),
    durdur: () => durdurucu.current?.abort(),
    uygula() {
      const o = guncel().oneri;
      if (o && (guncel().gonderim || guncel().paragraflar.find(p => p.id === o.paragrafId)?.metin !== o.eski)) return setAgentHata({id:o.paragrafId,metin:"Paragraf değişti. Güncel metin için tekrar öneri isteyin."});
      if (o) degistir((t) => metniDegistir(t, o.paragrafId, o.yeni));
      if (o && guncel().kalip) {
        setSablonNotlari([]);
        setSablonDenetimi("var");
      }
    },
    vazgec: () => taslakYaz(oneriSil(guncel())),
  };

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

  const yabanci = turkceDisiHarf(taslak);
  const bos = bosluklarYeri(taslak);
  const bicimMenu = (oncul: string, kapat: () => void) =>
    BICIMLER.map(([b, ad]) => (
      <MenuOgesi key={b} ikon={EYLEM_IKONU.indir} onClick={() => { kapat(); void atifOnce("Yine de indir", () => indir(b)); }}>{oncul}{ad}</MenuOgesi>
    ));
  const dosyaAdresi = `#dosyalar?k=${encodeURIComponent(taslak.dosyaNo)}`;

  const durumChip = (
    <BelgeDurum
      kisaltilir
      d={
        taslak.gonderim
          ? { tur: "sunuldu", kanal: taslak.gonderim.kanal, tarih: taslak.gonderim.tarih }
          : taslak.degisti
            ? { tur: "kaydedilmedi", degisti: taslak.degisti }
            : taslak.drive
              ? { tur: "drive", no: taslak.drive.no, url: taslak.drive.url }
              : { tur: "kaydedilmedi" }
      }
    />
  );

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
  useEffect(()=>setAtifSonuc(null),[taslak.paragraflar,taslak.atiflar]);
  const atifBolumu = (taslak.atiflar?.length || atifKontrolu([],taslak.paragraflar,new Map()).length) ? (
    <div className="em-atif">
      <div className="em-bas">
        <button type="button" className="btn sm" disabled={atifBakiliyor} onClick={() => void atifKontroluYap()}>{atifBakiliyor ? "Atıflar okunuyor…" : "Atıf kontrolü"}</button>
        {atifSonuc && !atifBakiliyor ? <span className="small muted" role="status">{atifHatalari.length ? `${atifHatalari.length} atıf tutmuyor.` : `${atifSonuc.length} atıf için künye ve alıntı kontrolü tamamlandı. Hukuki dayanağı avukat değerlendirir.`}</span> : null}
      </div>
      {atifHatalari.length ? (
        <ListeKarti etiket="Tutmayan atıflar">
          {atifHatalari.map((s) => <ListeSatiri key={s.atif.kimlik} ton="kiremit" baslik={atifListeMetni(s.atif)} alt={s.neden} onClick={() => git(s.paragrafId)} />)}
        </ListeKarti>
      ) : null}
    </div>
  ) : null;

  const panelIci = (
    <>
          {mode === "page" ? (
            <div className="dw-panel-sekmeleri">
              <Sekmeler etiket="Belge paneli" secili={panel} sekmeler={sekmeler.map(id => ({ id, ad: SEKME_AD[id] }))}
                onSec={id => setGorunum(id as PanelSekme)} />
            </div>
          ) : null}
          {agentAyar ? (
            <div className="ag-sar dw-agent" hidden={panel !== "agent"}>
              <div ref={setAsistanAlani} />
              {senaryo}
              <AsistanKonusma {...(onTaslakAc ? {onTaslakAc} : {})} simdi={agentAyar.simdi} dosya={agentAyar.dosya} onBelgeAc={(ad,metin)=>{const yeni=taslakMetinden(ad,metin,simdi,kim,taslak.dosyaNo);if(onTaslakAc)onTaslakAc(yeni.id);else location.hash=(yeni.dosyaNo ? "#dosyalar?k="+encodeURIComponent(yeni.dosyaNo)+"&b=" : "#belgeler?b=")+encodeURIComponent(yeni.id);return yeni.id;}} taslak={acikTaslak} {...(istem ? { istem } : {})} />
            </div>
          ) : null}
          <div className="dw-panel-b" role="tabpanel" hidden={panel === "agent"}>
            {panel === "ictihat" && ictihatPlug ? (
              <BelgeIctihat
                plug={ictihatPlug}
                emsal={emsalBaglami}
                ust={atifBolumu}
                onEmsal={emsalEkle}
                ilkSorgu={ictihatSorgusu()}
                kaynakca={kaynakca}
                onKaynakca={setKaynakca}
                onAtif={atifEkle}
                onAlinti={alintiEkle}
                onAgent={agenteVer}
              />
            ) : null}
            {panel === "isAkisi" ? <BelgeIsAkisi taslak={taslak} kim={kim} zaman={simdi} /> : null}
            {panel === "kontrol" ? (
              bos.length || yabanci.length || atifHatalari.length || bulgular.length || dogrulanacakKayit?.notlar.length ? (
                <>
                <ul className="lk lk-l bw-kontrol">
                  {bulgular.filter((b) => !(atifHatalari.length && b.tur === "atif" && b.seviye === "hata")).map((b, i) => (
                    <li key={`k${i}`}>
                      <button type="button" className="bw-kt" onClick={() => (b.paragrafId ? git(b.paragrafId) : undefined)}><span className={`kt-ic ${b.seviye === "hata" ? "bad" : b.seviye === "uyari" ? "warn" : "plain"}`} aria-hidden="true" /><span>{bulguSatiri(b)}</span></button>
                    </li>
                  ))}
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
                  {atifHatalari.map((s) => (
                    <li key={`a${s.atif.kimlik}`}>
                      <button type="button" className="bw-kt" onClick={() => git(s.paragrafId)}><span className="kt-ic bad" aria-hidden="true" /><span>{s.neden}: {atifListeMetni(s.atif)}</span></button>
                    </li>
                  ))}
                </ul>
                {dogrulanacakKayit?.notlar.length ? (
                  <details className="small bw-kontrol-notlari">
                    <summary>Asistanın kontrol notları ({dogrulanacakKayit.notlar.length})</summary>
                    <ul>{dogrulanacakKayit.notlar.map((n, i) => <li key={i}>{n}</li>)}</ul>
                  </details>
                ) : null}
                </>
              ) : <div className="empty compact"><p>Açık alan veya yazı uyarısı bulunmadı. Hukuki içerik ayrıca incelenmelidir.</p></div>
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
            {panel === "surum" && <BelgeSurumleri taslak={taslak} kim={kim} zaman={simdi}/>}
          </div>
    </>
  );

  return (
    <div className={mode === "page" ? "docwin is-page bw" : "docwin is-dock bw"} data-view={mode === "page" ? "paper" : gorunum}>
      <div className="dw-h bw-h">
        {mode === "page" ? (
          <a className="btn ghost icon bw-geri" href={taslak.dosyaNo ? dosyaAdresi : "#dosyalar"} aria-label="Dosyaya dön" title="Dosyaya dön"><Ikon ad="chevL" /></a>
        ) : taslak.dosyaNo && !dosyadayiz ? (
          // the docked view has the same way back as the page (2.11)
          <a className="btn ghost sm bw-geri-yazili" href={dosyaAdresi}>← Dosyaya dön</a>
        ) : null}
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
            {taslak.dosyaNo ? (dosyadayiz ? <span className="chip bw-dosyachip">{taslak.dosyaNo}</span> : <a className="chip bw-dosyachip" href={dosyaAdresi}>{taslak.dosyaNo}</a>) : null}
            {durumChip}
          </div>
        </div>
        <div className="dw-acts bw-acts">
          <button type="button" className="btn primary" disabled={!baglandi || kaydediyor} title={baglandi ? "" : "Önce büro kayıtlarına bağlanın"} onClick={() => setPencere("drive")}>
            {kaydediyor ? "Kaydediliyor…" : "Drive’a kaydet"}
          </button>
          {baglandi ? null : <NedenSatiri neden="Önce büro kayıtlarına bağlanın." />}
          {mode === "page" ? <span className="bw-yandugme"><YanDugme kontrol={yan} ad="Belge paneli" belirtili="Belge panelini" /></span> : null}
          <AcilirMenu etiket="⋯" sinif="btn icon bw-diger" baslik="Diğer işlemler">
            {(kapat) => (
              <>
                {bicimMenu("İndir · ", kapat)}
                <MenuOgesi ikon={EYLEM_IKONU.yazdir} onClick={() => { kapat(); void atifOnce("Yine de yazdır", () => yazdir(guncel())); }}>Yazdır</MenuOgesi>
                <MenuAyirac />
                {ictihatPlug ? <MenuOgesi ikon="ictihat" onClick={() => { kapat(); setIctihatAcik(true); }}>İçtihat</MenuOgesi> : null}
                {mode === "page" && agentAyar ? <MenuOgesi ikon="sidebarR" onClick={() => { kapat(); yan.degistir(); }}>{yan.acik ? "Belge panelini gizle" : "Belge panelini göster"}</MenuOgesi> : null}
                <MenuOgesi ikon={KAYIT_IKONU.klasor} onClick={() => { kapat(); setPencere("dosyala"); }}>{taslak.dosyaNo ? "Başka dosyaya taşı" : "Dosyaya ekle"}</MenuOgesi>
                <MenuOgesi ikon={EYLEM_IKONU.tamamla} onClick={() => { kapat(); setIsaretHata(""); setPencere("sunuldu"); }}>Sunuldu olarak işaretle</MenuOgesi>
                {mode === "dock" ? (
                  <MenuOgesi ikon={EYLEM_IKONU.genislet} href={`#dosyalar?k=${encodeURIComponent(taslak.dosyaNo)}&b=${encodeURIComponent(taslak.id)}`}>Tam sayfa</MenuOgesi>
                ) : taslak.dosyaNo ? (
                  <MenuOgesi ikon={KAYIT_IKONU.klasor} href={dosyaAdresi}>Dosyaya dön</MenuOgesi>
                ) : null}
                <MenuAyirac />
                <MenuOgesi ikon={EYLEM_IKONU.arsivle} tehlikeli onClick={() => { kapat(); setSilSor(true); }}>Taslağı sil</MenuOgesi>
              </>
            )}
          </AcilirMenu>
        </div>
      </div>
      {bulguSay.dogrulanacak ? (
        // its own row: the header's meta line has no room for it on a phone
        <div className="bw-bulgu"><button type="button" className="chip warn" title="Programın kontrolünün işaretlediği yerler" onClick={bulgularaGit}>Doğrulanacak {bulguSay.dogrulanacak}</button></div>
      ) : null}
      {silSor ? (
        <div className="dw-ask bw-sor">
          <p>Bu taslak silinecek. Drive’a kaydedilmiş dosyalar silinmez.</p>
          <div className="btn-row">
            <button type="button" className="btn sm danger" onClick={() => { taslakSil(taslak.id); setSilSor(false); onKapat?.(); }}>Sil</button>
            <button type="button" className="btn ghost sm" onClick={() => setSilSor(false)}>Vazgeç</button>
          </div>
        </div>
      ) : null}
      {kaydediyor ? <BekleSatiri metin="Drive’a kaydediliyor…" sinif="bw-ileti" /> : null}
      {ileti ? (
        <div className={ileti.hata ? "bw-ileti bad" : "bw-ileti"} role="status">
          <span>{ileti.metin}</span>
          {ileti.eylem ? <button type="button" className="btn sm" onClick={() => { const y = ileti.eylem?.yap; setIleti(null); y?.(); }}>{ileti.eylem.ad}</button> : null}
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
        <div className="dw-paper-wrap bw-kagit-yer">
          <KagitEditor
            taslakId={taslak.id}
            paragraflar={taslak.paragraflar}
            oneri={taslak.oneri}
            duzenlenebilir={!taslak.gonderim}
            modelli={modelli}
            akisId={agent?.id ?? null}
            akis={akis}
            hata={agentHata}
            islem={islem}
            onDegis={paragraflarDegisti}
            onOdak={(id) => {
              if (id) sonOdak.current = id;
            }}
            odakIste={odakIste}
            islemRef={kagit}
            talimatGecmisi={talimatlar}
            sablon={sablonKarti}
            ek={agentAyar ? undefined : senaryo}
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
      {pencere === "drive" ? <DriveFormu taslak={taslak} bicim={bicim} onBicim={setBicim} onKaydet={() => { setPencere(null); void atifOnce("Yine de kaydet", () => void driveKaydet()); }} onKapat={() => setPencere(null)} /> : null}
      {pencere === "dosyala" ? <DosyayaEklePenceresi taslakId={taslak.id} onKapat={() => setPencere(null)} /> : null}
      {pencere === "sureler" && baglandi ? <AcikSureOnerisi dosyaNo={taslak.dosyaNo} gun={simdi.slice(0, 10)} onKapat={() => setPencere(null)} /> : null}
      {pencere === "sunuldu" ? (
        <SunulduFormu kanal={kanal} onKanal={setKanal} tarih={tarih} onTarih={setTarih} evrak={evrak} onEvrak={setEvrak} hata={isaretHata} onIsaretle={isaretle} onKapat={() => setPencere(null)} />
      ) : null}
    </div>
  );
}
