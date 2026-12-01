import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import { ModelHataKarti } from "../ortak/ModelHataKarti";
import { asistanIste, kesikBelgeler, type AsistanIs, type AsistanIstegi } from "../../../servis/asistanIste";
import { ictihatAktarici, type IctihatPlug } from "../../../servis/ictihat";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { KAYIT_IKONU } from "../../ikonHaritasi";
import { useOturum, useYonetici } from "../../kancalar";
import { grupAdresi } from "../ayarlar/gruplar";
import { ModelSecici } from "../ayarlar/ModelSecici";
import { YanitMetni } from "./YanitMetni";
import { sablonTuru } from "../../../alan/belge/sorgular";
import { korunanTaslakAc } from "../belge/korunanTaslak";
import {taslakBul,taslakYaz} from "../belge/taslakDurum";
import {kagitDosyasi} from "../belge/kagitDosya";
import {dosyaBul} from "../../../alan/dosya/sorgular";
import { dosyaSifati } from "../../../alan/dosya/sorguSifat";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { BelgeSecici, type SeciliBelge } from "../belge/BelgeSecici";
import { dosyaMesajiEkle, dosyaSohbetiniTemizle, dosyaSohbetiOku, mesajEkle, sohbetDeposu, sohbetDinle, sohbetOku, type Mesaj, type MesajEk, type OneriHedefi } from "../belge/sohbetDurum";
import { IctihatPenceresi } from "../hukuk/IctihatArama";
import { aktarilanBelge } from "./belgeAktar";
import { DosyaBelgeleri } from "./DosyaBelgeleri";
import { AgentEmsal } from "./AgentEmsal";
import type { HukukiSoru, Yon } from "../../../alan/belge/sorgular";
import type { EmsalEki, SecilenKarar } from "../belge/BelgeIctihat";
import { OkunanSatiri } from "./OkunanSatiri";
import { KontrolBilgisi } from "./KontrolBilgisi";
import { belgeAcHazirla } from "./belgeAcHazirla";
import { EkDugmesi, EkListesi, useBilgisayardanEk } from "./BilgisayardanEk";

type Rapor = NonNullable<AsistanIstegi["rapor"]>;

const ISLER: readonly (readonly [AsistanIs, string])[] = [
  ["cevap", "Sor"],
  ["yaz", "Dilekçe ya da belge yaz"],
  ["rapor", "Rapor"],
  ["eksik", "Eksikleri bul"],
  ["arastir", "Belgelerde ara"],
  ["eposta", "Müvekkile e-posta taslağı"],
  ["takvim", "Tarih ve süreleri çıkar"],
];
/** Jobs with no card of their own: reached from two small buttons under the cards. */
const EK_ISLER: readonly (readonly [AsistanIs, string])[] = [
  ["rapor", "Rapor hazırla"],
  ["arastir", "Belgelerde ara"],
];
const isAdi = (k: AsistanIs): string => ISLER.find(([x]) => x === k)?.[1] ?? k;
const RAPORLAR: readonly Rapor[] = ["Durum", "İnceleme", "Karşılaştır", "Kronoloji"];
/** The jobs whose answer is a paper the lawyer may open as a draft. */
const BELGE_ISLERI: readonly AsistanIs[] = ["yaz", "rapor", "eposta"];

/** The quick actions of a dosya: the job, whether the şablon picker opens, and the sentence put in the box. */
const HIZLI: readonly { ad: string; ne: string; ikon: IkonAd; is: AsistanIs; sablon?: true; cumle: string }[] = [
  { ad: "Dilekçe yaz", ikon: KAYIT_IKONU.dilekce, ne: "Seçtiğiniz belgelerden", is: "yaz", cumle: "Bu dosya için dilekçe yaz: " },
  { ad: "Şablonla yaz", ikon: KAYIT_IKONU.sablon, ne: "Sözleşme, dilekçe, rapor…", is: "yaz", sablon: true, cumle: "Seçtiğim şablonla bu dosya için yaz: " },
  { ad: "Belgeleri karşılaştır", ikon:KAYIT_IKONU.belge, ne:"İki sürüm ve hukuki etkileri",is:"rapor",cumle:"Seçtiğim iki sürümü madde madde karşılaştır. Değişiklikleri ve hukuki etkilerini göster." },
  { ad: "Belgeleri özetle", ikon: KAYIT_IKONU.belge, ne: "İşaretlediğiniz belgeler", is: "cevap", cumle: "İşaretlediğim belgeleri özetle: " },
  { ad: "Süreleri çıkar", ikon: KAYIT_IKONU.sure, ne: "Belgelerdeki tarihler", is: "takvim", cumle: "İşaretlediğim belgelerden süreleri ve tarihleri çıkar: " },
  { ad: "Eksikleri bul", ikon: KAYIT_IKONU.sorusturma, ne: "Okunan belgeler", is: "eksik", cumle: "Bu dosyada eksik olan belge ve bilgileri bul: " },
  { ad: "Müvekkile yaz", ikon: KAYIT_IKONU.tebligat, ne: "Taslak; siz gönderirsiniz", is: "eposta", cumle: "Müvekkile bu dosyanın durumunu anlatan bir e-posta taslağı yaz: " },
];

/** An open draft the Agent may write into: "Taslağa uygula" puts an answer into the paper, "Geri al" takes the last one back. */
export interface AcikTaslak {
  baglam?(): { ad: string; metin: string; secilen: string; kayitliSurum?: number; hedef: OneriHedefi } | undefined;
  uygula(metin: string, hedef?: OneriHedefi): boolean;
  geriAl(): boolean | void;
  /** "Taslağa ekle" on an emsal candidate: the künye goes in at the caret. */
  atifEkle?(k: SecilenKarar): boolean;
  /** A passage or the lawyer's summary of an emsal decision goes into the paper. */
  emsalEkle?(k: SecilenKarar, ek: EmsalEki, soru: HukukiSoru | undefined, yon: Yon | undefined): boolean;
}

/** The dosya a conversation belongs to: its kayıt no, a short title and its Drive folder (empty when none is bound). */
export interface KonusmaDosyasi {
  kayitNo: string;
  baslik: string;
  klasor: string;
  /** What "Emsal bul" reads when no draft is open: the dosya's fields, saved Dava özeti and latest notes as one text, and the names that never go into a search. */
  emsal?: { metin: string; adlar: readonly string[] };
}

/**
 * The working conversation with the model: messages, job, documents, şablon, the streamed answer, Durdur. On the Asistan
 * page (no `dosya`) it keeps its messages in the shared chat store and has the page's own greeting. With a `dosya` it
 * is the Agent of that dosya: quick actions, the dosya's own documents to tick, every request carries the kayıt no, and
 * its messages stay in this component (so the page keeps it mounted while the dosya is open).
 */
export function AsistanKonusma({
  simdi,
  dosya,
  onBelgeAc,
  onTaslakAc,
  taslak,
  istem,
  ictihat,
}: {
  simdi: Date;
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
  const [intent,setIntent]=useState<"sor"|"yaz"|"incele">("sor");
  // the card that filled the box: the question has not gone yet (2.13)
  const [kartDolu, setKartDolu] = useState<string | null>(null);
  // ticked documents that would be cut: the review jobs refuse them, so their cards are locked
  const [kesik, setKesik] = useState<string[]>([]);
  const uretilen=useRef(new WeakMap<Mesaj,string>());
  const [yazi, setYazi] = useState("");
  // the Asistan page has one shared chat; a dosya's Agent has the chat of that dosya, the same wherever the dosya's Agent is shown
  const oku = (): readonly Mesaj[] => (dosya ? dosyaSohbetiOku(dosya.kayitNo) : sohbetOku());
  const mesaj = useSyncExternalStore(sohbetDinle, oku, oku);
  const [uygulanan, setUygulanan] = useState<number | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  // the one error card (ModelHataKarti): the true reason of the last refused request, until the next send
  const [hataKarti, setHataKarti] = useState<{ kod: HataKodu; p?: Record<string, string> } | null>(null);
  const sonSoru = useRef("");
  // the answer while it is being written, the seconds waited, and the handle that stops it
  const [akan, setAkan] = useState("");
  const [dusunuyor, setDusunuyor] = useState(false);
  const [gecen, setGecen] = useState(0);
  const durdurucu = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!gonderiliyor) return;
    setGecen(0);
    const t = setInterval(() => setGecen((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [gonderiliyor]);
  const oturum = useOturum();
  const yonetici = useYonetici();
  const modelli = oturum.modelli;
  const belgeli = oturum.belgeli;
  const acik = modelli;
  const ictihatPlug = useMemo(() => ictihat ?? (oturum.kimlikli ? ictihatAktarici((u, i) => fetch(u, i)) : null), [ictihat, oturum.kimlikli]);
  const [is, setIs] = useState<AsistanIs>("cevap");
  const [adlariGizle,setAdlariGizle]=useState(false);
  const [rapor, setRapor] = useState<Rapor>("Durum");
  const [belgeler, setBelgeler] = useState<readonly SeciliBelge[]>([]);
  const [sablon, setSablon] = useState<SeciliBelge | null>(null);
  const [secici, setSecici] = useState<"belge" | "sablon" | null>(null);
  // court decisions added to the request as sources (named by their künye), and the side window that finds them
  const [kararlar, setKararlar] = useState<readonly { ad: string; metin: string }[]>([]);
  const [ictihatAcik, setIctihatAcik] = useState(false);
  const ek = useBilgisayardanEk(modelli && !gonderiliyor);
  const [araclarAcik, setAraclarAcik] = useState(false);
  // "Emsal bul" of a dosya's Agent takes the panel, with a way back to the conversation
  const [emsalAcik, setEmsalAcik] = useState(false);
  const [kopyalanan, setKopyalanan] = useState<number | null>(null);
  const kutu = useRef<HTMLTextAreaElement>(null);
  const [odak, setOdak] = useState(0);
  useEffect(() => {
    let iptal = false;
    void kesikBelgeler(oturum.islem, belgeler).then((k) => { if (!iptal) setKesik(k); });
    return () => { iptal = true; };
  }, [belgeler, oturum.islem]);
  const not = modelli ? "Gelir tutarları, telefon ve T.C. numaraları modele gitmez; yalnız seçtiğiniz ya da eklediğiniz belgeler okunur." : "Bu oturumda model yok. Soru gönderilmez.";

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
    setIs("yaz");
    setYazi(istem.yazi);
    setKararlar((l) => (l.some((x) => x.ad === istem.karar.ad) ? l : [...l, istem.karar]));
    setOdak((n) => n + 1);
    // only when a new hand-over arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [istem?.n]);

  // after a quick action the cursor goes to the end of the sentence put in the box
  useEffect(() => {
    if (odak === 0) return;
    const k = kutu.current;
    if (!k) return;
    k.focus();
    k.setSelectionRange(k.value.length, k.value.length);
  }, [odak]);

  function ekle(kim: Mesaj["kim"], metin: string, at: number, ek?: MesajEk) {
    const belge = ek?.hedef?.belge ?? taslak?.baglam?.()?.hedef.belge;
    if (dosya) dosyaMesajiEkle(dosya.kayitNo, { kim, metin, at, ...(belge ? { belge } : {}), ...(ek ? { ek } : {}) });
    else mesajEkle(kim, metin, at, ek);
  }

  /** "Yeni sohbet": the messages, the ticked documents and the added decisions go; the model and the job stay as chosen. Nothing was saved anywhere, so nothing is lost but the screen. */
  function yeniSohbet() {
    if (dosya) dosyaSohbetiniTemizle(dosya.kayitNo);
    else sohbetDeposu.temizle();
    setUygulanan(null);
    setKararlar([]);
    setBelgeler([]);
    ek.temizle();
    setSablon(null);
    setYazi("");
    setAkan("");
  }
  const yeniDugme = (
    <button type="button" className="btn sm as3-yeni" disabled={gonderiliyor || mesaj.length === 0} title="Bu konuşmayı kapatıp boş bir sohbet başlatır" onClick={yeniSohbet}><Ikon ad="plus" sm />Yeni sohbet</button>
  );

  function yanitEkle(metin: string, ek?: MesajEk) {
    ekle("model", metin, Date.now(), ek);
  }

  /** Enter sends, Shift+Enter starts a new line; an Enter that only finishes composing a letter is left alone. */
  function enterGonder(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (yazi.trim() && !gonderiliyor) void gonder();
  }

  async function gonder(yeniden?: string) {
    const soru = yeniden ?? (yazi.trim() || (sablon ? sablon.ad : ""));
    if (!acik || gonderiliyor) return;
    if (yeniden === undefined) setYazi("");
    setHataKarti(null);
    setKartDolu(null);
    sonSoru.current = soru;
    setGonderiliyor(true);
    if (yeniden === undefined) ekle("ben", soru, simdi.getTime());
    try {
      if (modelli) {
        const tur = sablon && sablonTuru(sablon.ad, sablon.mime ?? "");
        if (is==="yaz" && sablon && (tur === "docx" || tur === "udf")) {
          try {
            const foto=ofisFotografi(oturum.magaza);
            const bulunan=dosya ? dosyaBul(izgaraGorunumu(foto),dosya.kayitNo) : null;
            const d0=bulunan ? kagitDosyasi(bulunan.tur,bulunan.satir) : kagitDosyasi("dava",{kayit:dosya?.kayitNo ?? ""});
            // the client's side as the file stores it (C-sifat), never an empty guess
            const d=dosya ? {...d0,sifat:dosyaSifati(foto,dosya.kayitNo)} : d0;
            const t=await korunanTaslakAc(oturum.islem,sablon,tur,d,bugun(simdi),oturum.profil?.kisa ?? "oturum",soru);
            taslakYaz({...t,okunacaklar:[...belgeler],ekler:[...ek.ekler.map(e=>({...e,belge:true as const})),...kararlar]});
            if (onTaslakAc) onTaslakAc(t.id);
            else location.hash=dosya ? "#dosyalar?k="+encodeURIComponent(dosya.kayitNo)+"&b="+encodeURIComponent(t.id) : "#belgeler?b="+encodeURIComponent(t.id);
          } catch(e) {yanitEkle(e instanceof Error ? e.message : "Şablon açılamadı.");}
          return;
        }
        const belge = taslak?.baglam?.();
        const gecmis = mesaj.filter((m) => m.belge === belge?.hedef.belge).slice(-8).map((m) => `${m.kim === "ben" ? "Avukat" : "Asistan"}: ${m.metin.slice(0, 1600)}`).join("\n");
        const kaynaklar = [...ek.ekler.map((e) => ({ ...e, belge: true as const })), ...kararlar];

        const istek: AsistanIstegi = {
          is,
          soru,adlariGizle,
          ...(gecmis ? {konusma:gecmis} : {}),
          ...(belge?.secilen ? {secim:belge.secilen} : {}),
          ...(belge ? { acikBelge: { ad: belge.ad, metin: belge.metin } } : {}),
          belgeler,
          ...(dosya ? { dosya: dosya.kayitNo } : {}),
          ...(is === "rapor" ? { rapor } : {}),
          ...(is === "yaz" && sablon ? { sablon } : {}),
          ...(kaynaklar.length ? { ekKaynaklar: kaynaklar } : {}),
        };
        const kes = new AbortController();
        durdurucu.current = kes;
        let toplanan = "";
        setAkan("");
        setDusunuyor(false);
        const s = await asistanIste(oturum.islem, istek, bugun(simdi), { parca: (p) => { if (!p) { setDusunuyor(true); return; } toplanan += p; setAkan(toplanan); }, sinyal: kes.signal });
        if (s.durum === "red" && s.kod === "claude_durduruldu") {
          // what was written before Durdur is kept as it is, marked unfinished
          yanitEkle(toplanan.trim() ? `${toplanan}\n\n(Durduruldu. Yanıt yarım.)` : "Durduruldu.");
        } else if (s.durum === "yanit") {
          yanitEkle(s.metin, { ...(belge ? { hedef: belge.hedef, karsilastirma: { ad: belge.ad, once: belge.secilen, ...(belge.kayitliSurum ? { surum: belge.kayitliSurum } : {}) } } : {}), okunan: s.okunan.map((o) => o.ad), kesik: s.okunan.filter((o) => o.kisaltildi).map((o) => o.ad), sigmayan: s.sigmayan, acilabilir: BELGE_ISLERI.includes(is), baslik: soru, ...(s.kontrol ? { kontrol: s.kontrol } : {}), ...(is === "yaz" && sablon ? { sablon: { id: sablon.id, ad: sablon.ad } } : {}) });
        } else if (s.durum === "okunamadi") {
          yanitEkle(`Şu belgeler okunamadı; istek gönderilmedi: ${s.okunamayan.map((o) => `${o.ad} (${hataMetni(o.kod)})`).join("; ")}`);
        } else {
          setHataKarti({ kod: s.kod, ...(s.p ? { p: s.p } : {}) });
        }
      }
    } finally {
      durdurucu.current = null;
      setAkan("");
      setGonderiliyor(false);
    }
  }

  function hizliIs(h: (typeof HIZLI)[number]) {
    if (h.sablon) { setSecici("sablon"); return; }
    setSablon(null);
    setIs(h.is);
    if(h.ad === "Belgeleri karşılaştır") setRapor("Karşılaştır");
    setYazi(h.cumle);
    setOdak((n) => n + 1);
    setKartDolu(h.ad);
  }

  async function kopyala(i: number, metin: string) {
    try {
      await navigator.clipboard.writeText(metin);
      setKopyalanan(i);
    } catch {
      setKopyalanan(null);
    }
  }

  const secimler = (
    <>
      {secici === "belge" ? <BelgeSecici baslik="Okunacak belgeler" secili={belgeler} onDegis={(y) => setBelgeler(y)} onKapat={() => setSecici(null)} /> : null}
      {secici === "sablon" && !belgeli ? <p role="alert">Şablon klasörüne erişilemiyor. Ayarlar → Ofis → Şablon klasörü bağlantısını kontrol edin. <button type="button" className="btn sm" onClick={()=>setSecici(null)}>Kapat</button></p> : null}
      {secici === "sablon" && belgeli ? <BelgeSecici baslik="Şablon seç" tekli kokRolu="uygulama şablonları" secili={sablon ? [sablon] : []} onDegis={(y) => { const secilen=y[0]; setSablon(secilen ?? null); if(secilen){setYazi(v=>HIZLI.some(h=>h.cumle===v)?"":v);setIs("yaz");setOdak(n=>n+1);} }} onKapat={() => setSecici(null)} /> : null}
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

  // the job is chosen by a card (or one of the two small buttons) and shows as a chip in the composer; free typing is "Sor"
  const secenekler = modelli && (is === "rapor" || (belgeli && is === "yaz")) ? (
    <div className="as2-secenek">
      {is === "rapor" ? (
        <>
        <span className="as2-etiket">Tür</span>
        <select className="select sm" aria-label="Rapor türü" value={rapor} disabled={gonderiliyor} onChange={(e) => setRapor(e.target.value as Rapor)}>
          {RAPORLAR.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        </>
      ) : null}
      {belgeli && is === "yaz" ? <button type="button" className="btn sm" disabled={gonderiliyor} onClick={() => setSecici("sablon")}>{sablon ? "Şablonu değiştir" : "Şablon seç"}</button> : null}
      {sablon && is==="yaz" && <button type="button" className="btn sm primary" disabled={gonderiliyor} onClick={()=>void gonder()}>{["docx","udf"].includes(sablonTuru(sablon.ad,sablon.mime??"")??"") ? "Şablonu düzenleyicide aç" : "Şablonla taslak yaz"}</button>}
    </div>
  ) : null;

  const INCELEME_ISLERI: readonly AsistanIs[] = ["rapor", "eksik", "arastir"];
  const kilitNedeni = kesik.length ? `${kesik.join(", ")} tam okunamıyor; inceleme işi bu belgeyle çalışmaz. Belgeyi çıkarın ya da bölümlere ayırın.` : "";
  const kilitli = (is: AsistanIs): boolean => kesik.length > 0 && INCELEME_ISLERI.includes(is);
  const gitmedi = kartDolu && yazi.trim() ? (
    <p className="as3-gitmedi" role="status"><span className="chip warn">Henüz gitmedi</span> <span className="small muted">“{kartDolu}” kutuya yazıldı. Okuyup düzeltin; Gönder’e basınca gider.</span></p>
  ) : null;
  const ekIsler = modelli && intent === "incele" ? (
    <p className="as3-diger">
      <span className="muted">Ayrıca:</span>
      {EK_ISLER.map(([k, ad]) => (
        <button key={k} type="button" className="btn ghost sm" disabled={gonderiliyor || kilitli(k)} onClick={() => { setIs(k); setOdak((n) => n + 1); }}>{ad}</button>
      ))}
    </p>
  ) : null;

  const isSecili: boolean = is !== "cevap";
  const sablonSecili: boolean = (is as AsistanIs) === "yaz" && sablon !== null;
  const cipler =
    modelli && (isSecili || (belgeli && (belgeler.length > 0 || sablonSecili)) || kararlar.length > 0) ? (
      <div className="as2-cipler">
        {isSecili ? (
          <span className="chip">{isAdi(is)}<button type="button" className="as2-x" aria-label={`İşi kaldır: ${isAdi(is)}`} disabled={gonderiliyor} onClick={() => setIs("cevap")}>×</button></span>
        ) : null}
        {belgeli && is === "yaz" && sablon ? (
          <span className="chip">Şablon: {sablon.ad}<button type="button" className="as2-x" aria-label={`Şablonu kaldır: ${sablon.ad}`} onClick={() => setSablon(null)}>×</button></span>
        ) : null}
        {belgeli ? belgeler.map((b) => (
          <span key={b.id} className="chip">{b.ad}<button type="button" className="as2-x" aria-label={`Kaldır: ${b.ad}`} onClick={() => setBelgeler(belgeler.filter((x) => x.id !== b.id))}>×</button></span>
        )) : null}
        {kararlar.map((k) => (
          <span key={k.ad} className="chip">⚖ {k.ad}<button type="button" className="as2-x" aria-label={`Kararı kaldır: ${k.ad}`} onClick={() => setKararlar(kararlar.filter((x) => x.ad !== k.ad))}>×</button></span>
        ))}
      </div>
    ) : null;

  const hataKutusu = hataKarti ? <ModelHataKarti kod={hataKarti.kod} p={hataKarti.p} onYeniden={() => void gonder(sonSoru.current)} onDuzelt={() => { setYazi(sonSoru.current); setHataKarti(null); }} /> : null;
  const akanKutu =
    modelli && gonderiliyor ? (
      <div className="as2-mesaj as2-model">
        {akan ? <YanitMetni metin={akan} /> : null}
        <div className="as2-alt">
          <span className="as2-kapsam"><span role="status">{akan ? "Yazıyor…" : dusunuyor ? "Model düşünüyor…" : "Yanıt bekleniyor…"}</span> {gecen} sn</span>
          <button type="button" className="btn sm" onClick={() => durdurucu.current?.abort()}>Durdur</button>
        </div>
      </div>
    ) : null;

  function mesajlar() {
    return mesaj.map((m, i) => {
      const burada = m.ek ?? null;
      const kopyalanabilir = dosya !== undefined && m.kim === "model";
      const uygulanabilir = taslak !== undefined && m.kim === "model" && Boolean(m.ek?.hedef) && m.metin.trim() !== "";
      return (
        <div key={i} className={`as2-mesaj ${m.kim === "ben" ? "as2-ben" : "as2-model"}`}>
          {m.kim === "ben" ? <p>{m.metin}</p> : m.ek?.karsilastirma ? (
            <div className="as-oneri">
              <strong>{m.ek.karsilastirma.ad} · {m.ek.karsilastirma.surum ? "v" + m.ek.karsilastirma.surum : "Çalışma taslağı"}</strong>
              <p className="small muted">Mevcut metin</p>
              <p className="as-once">{m.ek.karsilastirma.once || "İmleç konumuna eklenecek."}</p>
              <p className="small muted">Önerilen metin</p>
              <YanitMetni metin={m.metin} />
            </div>
          ) : <YanitMetni metin={m.metin} />}
          {burada?.acilabilir && burada.kontrol ? <KontrolBilgisi bulgular={burada.kontrol.bulgular} /> : null}
          {burada || kopyalanabilir || uygulanabilir ? (
            <div className="as2-alt">
              {burada ? <OkunanSatiri adlar={burada.okunan} {...(burada.kesik ? { kesik: burada.kesik } : {})} {...(burada.sigmayan ? { sigmayan: burada.sigmayan } : {})} /> : null}
              {taslak && uygulanabilir ? (
                uygulanan === i ? (
                  <>
                    <span className="as2-kapsam" role="status">Taslağa uygulandı</span>
                    <button type="button" className="btn sm" onClick={() => { if (taslak.geriAl() !== false) setUygulanan(null); }}>Geri al</button>
                  </>
                ) : (
                  <button type="button" className="btn sm primary" onClick={() => { if (taslak.uygula(m.metin, m.ek?.hedef)) setUygulanan(i); }}>Taslağa uygula</button>
                )
              ) : null}
              {burada?.acilabilir && !m.ek?.hedef ? <button type="button" className="btn sm" onClick={() => {
                const id=uretilen.current.get(m);
                if(id && taslakBul(id) && onTaslakAc){onTaslakAc(id);return;}
                const hazir=belgeAcHazirla(m.metin,burada);
                const yeni=onBelgeAc(burada.baslik,hazir.metin);
                if(yeni){uretilen.current.set(m,yeni);void hazir.sonra(yeni,oturum.islem,{simdi:bugun(simdi),...(dosya?{dosyaNo:dosya.kayitNo}:{})});}
              }}>Belge olarak aç</button> : null}
              {kopyalanabilir ? <button type="button" className="btn ghost sm" onClick={() => void kopyala(i, burada?.acilabilir && burada.kontrol ? burada.kontrol.temizMetin : m.metin)}>{kopyalanan === i ? "Kopyalandı" : "Kopyala"}</button> : null}
            </div>
          ) : null}
        </div>
      );
    });
  }

  if (dosya) {
    if (!modelli) {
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
    const basladi = mesaj.length > 0 || gonderiliyor;
    // the search opens in a strip under the conversation, which stays on screen (2.14)
    const emsalSeridi = emsalAcik && ictihatPlug ? (
      <div className="ag-emsal-serit" role="region" aria-label="Emsal araması">
        <AgentEmsal plug={ictihatPlug} dosya={dosya} bugun={bugun(simdi)} taslak={taslak} onGeri={() => setEmsalAcik(false)} />
      </div>
    ) : null;
    const konusmaBolumu = (
      <>
      <div className="ag-kok ag-sade" {...ek.birakma}>
        {ek.ortu}
        {basladi && <div className="as-msgs ag-msgs"><div className="card-b">{mesajlar()}{akanKutu}{hataKutusu}</div></div>}
        <div className="ag-yazim">
          {cipler}{secenekler}<EkListesi ek={ek}/>
          {gitmedi}
          <div className="ag-soru">
            <textarea ref={kutu} className="textarea" aria-label="Agent’a yazın" rows={2}
              placeholder="Dosya hakkında sorun…" value={yazi} disabled={gonderiliyor}
              onChange={e=>setYazi(e.target.value)} onKeyDown={enterGonder}/>
            <button type="button" className="btn icon send" aria-label="Gönder" disabled={gonderiliyor || !yazi.trim()} onClick={()=>void gonder()}><Ikon ad="send"/></button>
          </div>
          <div className="ag-kisayollar">
            {!sablon && <button type="button" className="btn sm" disabled={gonderiliyor} onClick={()=>setSecici("sablon")}>Şablonla yaz</button>}
            <button type="button" className="btn ghost sm" aria-expanded={araclarAcik} onClick={()=>setAraclarAcik(!araclarAcik)}>Araçlar <Ikon ad={araclarAcik?"chevD":"chevR"} sm/></button>
            {belgeler.length > 0 && <span className="small muted">Belgeler ({belgeler.length})</span>}
            {adlariGizle && <span className="small muted">Adlar maskeli</span>}
          </div>
          {araclarAcik && <div className="ag-arac-listesi">
            <section aria-label="Belge işlemleri"><h4>Belge işlemleri</h4>
              {HIZLI.filter(h=>!h.sablon).map(h=><button key={h.ad} type="button" className="btn ghost sm" disabled={gonderiliyor || kilitli(h.is)} title={kilitli(h.is) ? kilitNedeni : undefined} onClick={()=>{setAraclarAcik(false);hizliIs(h);}}>{h.ad}</button>)}
              {EK_ISLER.map(([k,ad])=><button key={k} type="button" className="btn ghost sm" disabled={gonderiliyor || kilitli(k)} title={kilitli(k) ? kilitNedeni : undefined} onClick={()=>{setAraclarAcik(false);setIs(k);setOdak(n=>n+1);}}>{ad}</button>)}
            </section>
            <section aria-label="Kaynaklar"><h4>Kaynaklar</h4>
              {belgeli && <button type="button" className="btn ghost sm" onClick={()=>setSecici("belge")} disabled={gonderiliyor}>Belge seç</button>}
              <EkDugmesi ek={ek}/>
              {ictihatPlug && <><button type="button" className="btn ghost sm" onClick={()=>setIctihatAcik(true)}>İçtihat</button><button type="button" className="btn ghost sm" onClick={()=>{setAraclarAcik(false);setEmsalAcik(true);}}>Emsal bul</button></>}
              <a className="btn ghost sm" href={"#hukuk?s=hesap&dosya="+encodeURIComponent(dosya.kayitNo)}>Hesap aç</a>
              {belgeli && <details><summary>Dosya klasörü{belgeler.length > 0 && " · " + belgeler.length + " seçili"}</summary><DosyaBelgeleri klasor={dosya.klasor} dosya={dosya.kayitNo} secili={belgeler} onDegis={setBelgeler} onBaska={()=>setSecici("belge")} kapali={gonderiliyor}/></details>}
            </section>
            <section aria-label="Sohbet ayarları"><h4>Sohbet ayarları</h4>
              <label className="small"><input type="checkbox" checked={adlariGizle} onChange={e=>setAdlariGizle(e.target.checked)}/> Taraf adlarını maskele</label>
              <ModelSecici satir/>{basladi && yeniDugme}
            </section>
          </div>}
        </div>
      </div>
      {secimler}
      </>
    );
    return emsalSeridi ? (
      <div className="ag-kok ag-emsal-ikili">
        <div className="ag-emsal-konusma">{konusmaBolumu}</div>
        {emsalSeridi}
      </div>
    ) : konusmaBolumu;
  }

  const start = mesaj.length === 0;
  const sourceCount = belgeler.length + kararlar.length + ek.ekler.length + Number(!!sablon && is === "yaz");
  const composer = (
<div className="as-comp">
        {modelli && mesaj.length > 0 ? (
          <div className="ag-hizli" role="group" aria-label="Hızlı işler">
            {HIZLI.slice(0, 4).map((h) => (
              <button key={h.ad} type="button" className="btn sm" disabled={gonderiliyor} onClick={() => hizliIs(h)}>{h.ad}</button>
            ))}
          </div>
        ) : null}
        {secenekler}
        {cipler}
        <EkListesi ek={ek} />
        {gitmedi}
        <div className="composer big">
          <label className="sr-only" htmlFor="as-in">Asistana yazın</label>
          <textarea id="as-in" ref={kutu} className="textarea" rows={2} placeholder={modelli ? "Sorunuzu yazın" : "Bu açılışta soru gitmez"} value={yazi} disabled={!acik || gonderiliyor} onChange={(e) => setYazi(e.target.value)} onKeyDown={enterGonder} />
          <div className="composer-b">
            <a className="btn ghost sm" href="#hukuk?s=hesap">Hesap aç</a>
            {modelli && belgeli ? (
              <button type="button" className="btn ghost sm" disabled={gonderiliyor} onClick={() => setSecici("belge")}><Ikon ad="paperclip" sm />Belge seç</button>
            ) : (
              <button type="button" className="btn ghost icon sm" disabled title="Belge, gizlilik kapısından geçmeden gitmez." aria-label="Dosya ekle"><Ikon ad="paperclip" sm /></button>
            )}
            {modelli ? <EkDugmesi ek={ek} /> : null}
            {modelli && ictihatPlug ? <button type="button" className="btn ghost sm" disabled={gonderiliyor} onClick={() => setIctihatAcik(true)}>İçtihat</button> : null}
            <span className="grow" />
            <button type="button" className="btn icon send" disabled={!acik || gonderiliyor || !yazi.trim()} aria-label="Gönder" onClick={() => void gonder()}><Ikon ad="send" /></button>
          </div>
        </div>
        <p className="as3-ozel">{not}</p>
      </div>
  );
  return (
    <>
    <div className="pane grow as-main" {...ek.birakma}>
      {ek.ortu}
      <div className="as-ctx">
        <span className="as-scope"><Ikon ad="folder"/>{sourceCount ? "Seçilen kaynaklar · "+sourceCount : "Genel sohbet · Kaynak eklenmedi"}</span>
        <span className="as3-ust-bos" />
        {modelli ? <ModelSecici dar /> : null}
        {yeniDugme}
      </div>
      <div className="as-msgs">
        {mesaj.length === 0 ? (
          <div className="as3-hello as-start">
            <h2>Nasıl yardımcı olabilirim?</h2><p className="as-sub">Doğrudan sorabilir veya dosyanızdan bir kaynak ekleyebilirsiniz.</p>
            <div className="seg as-intent" role="group" aria-label="Çalışma türü">{(["sor","yaz","incele"] as const).map(k=><button type="button" key={k} aria-pressed={intent===k} onClick={()=>setIntent(k)}>{k==="sor"?"Sor":k==="yaz"?"Yaz":"İncele"}</button>)}</div>
            {composer}
            {kilitNedeni && intent === "incele" ? <p className="as3-kilit small" role="status">{kilitNedeni}</p> : null}
            <div className="as3-kartlar">
              {HIZLI.filter(h=>(intent==="sor" ? h.is==="cevap" : intent==="yaz" ? ["yaz","eposta"].includes(h.is) : !["yaz","eposta","cevap"].includes(h.is))).map((h) => (
                <button key={h.ad} type="button" className="as3-kart" disabled={!acik || gonderiliyor || kilitli(h.is)} title={kilitli(h.is) ? kilitNedeni : acik ? "Kutuya yazar. Göndermez." : "Bu açılışta soru gitmez."} onClick={() => hizliIs(h)}>
                  <Ikon ad={h.ikon} />
                  <span className="t">{h.ad}</span>
                  <span className="s">{h.ne}</span>
                </button>
              ))}
            </div>
            {ekIsler}
          </div>
        ) : (
          <div className="card-b">
            {mesajlar()}
            {akanKutu}
            {hataKutusu}
          </div>
        )}
      </div>
      {!start && composer}
    </div>
    {secimler}
    </>
  );
}

/** The one quiet line under an answer that read documents ("3 belge okundu"); a tap lists their names. */
