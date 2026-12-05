import { useEffect, useRef, useState, useSyncExternalStore, type MutableRefObject } from "react";
import { secimDegistirilmis, sabitKalip, sablonaUygunMu, kaybolanBilgi, sabitBolumler, SECENEK_VARSAYILAN, SECIM_EYLEMLERI, secenekleriOku, secimAyniMi, secimIstemiAyrik, secimMetni, talimatGecmisi, type Secim, type Taslak } from "../../../alan/belge/sorgular";
import { turKur } from "../../../alan/asistan/sorgular";
import type { HataKodu } from "../../../cekirdek/hata";
import { talimatlariOku, talimatlariYaz } from "../../../oturum/agentTalimat";
import type { Oturum } from "../../../oturum/oturum";
import { asistanIste } from "../../../servis/asistanIste";
import type { KagitIslemleri } from "./KagitEditor";
import type { SecimDurum, SecimIslemleri, SecimOneri } from "./SecimAgent";
import { birlesik, BOS_KAYNAK, kaynakDinle, kaynakOku } from "./kaynakDurum";
import { dosyaEtkinAnahtar, sohbetDinle } from "./sohbetDurum";
import { secimBaglamiKur } from "./secimBaglamiKur";
import { surumEkle, taslakYaz } from "./taslakDurum";

/** The lawyer's recent instructions per draft, kept while the page is open. */
const GECMISLER = new Map<string, string[]>();

/**
 * The Asistan working on the words the lawyer selected: one request (1 or 3 alternatives), the answer kept as old / new, an
 * alternative put in as one undo step (and one line in Sürümler) over the very words it was asked about.
 */
export function useSecimAgent({
  taslakId,
  oturum,
  guncel,
  kagit,
  simdi,
  kim,
  kisi = "",
  uygulandi,
}: {
  taslakId: string;
  oturum: Pick<Oturum, "al" | "modelSor" | "belgeMetni"> | null;
  guncel(): Taslak;
  kagit: MutableRefObject<KagitIslemleri | null>;
  simdi: string;
  kim: string;
  /** The person at the keyboard: the instructions they gave are kept for them on this device. */
  kisi?: string;
  /** An alternative was put into the paper (a şablon check starts from the first one). */
  uygulandi?: () => void;
}): { durum: SecimDurum; islem: SecimIslemleri; paragraflarDegisti(par: Taslak["paragraflar"]): void } {
  const [akis, setAkis] = useState<{ akan: string; dusunuyor: boolean; coklu: boolean } | null>(null);
  const [gecen, setGecen] = useState(0);
  const [hata, setHata] = useState("");
  const [red, setRed] = useState<{ kod: HataKodu; p?: Record<string, string> | undefined } | null>(null);
  const [oneri, setOneri] = useState<SecimOneri | null>(null);
  const [gecmis, setGecmis] = useState<string[]>(() => GECMISLER.get(taslakId) ?? (typeof localStorage === "undefined" ? [] : talimatlariOku(localStorage, kisi)));
  const kes = useRef<AbortController | null>(null);
  const ic = useRef(false);
  // the documents ticked in the case's Asistan are read for the selected words too; how many is said on the bubble first
  const dosyaNo = guncel().dosyaNo ?? "";
  const oAnahtar = () => dosyaEtkinAnahtar(dosyaNo);
  const anahtar = useSyncExternalStore(sohbetDinle, oAnahtar, oAnahtar);
  const oKaynak = () => (dosyaNo ? kaynakOku(anahtar) : BOS_KAYNAK);
  const isaretli = birlesik(useSyncExternalStore(kaynakDinle, oKaynak, oKaynak));
  const oneriRef = useRef(oneri);
  oneriRef.current = oneri;

  useEffect(() => {
    if (!akis) return;
    setGecen(0);
    const t = setInterval(() => setGecen((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [akis !== null]);

  async function iste(secim: Secim, eski: string, talimat: string, adet: number, tumBelge = false) {
    if (!oturum || akis || !eski.trim()) return;
    const t = guncel();
    const liste = talimatGecmisi(GECMISLER.get(taslakId) ?? gecmis, isEylem(talimat) || talimat === SECENEK_VARSAYILAN ? "" : talimat);
    GECMISLER.set(taslakId, liste);
    setGecmis(liste);
    if (typeof localStorage !== "undefined" && kisi) talimatlariYaz(localStorage, kisi, liste);
    setHata("");
    setRed(null);
    setOneri(null);
    const denetim = new AbortController();
    kes.current = denetim;
    let toplanan = "";
    setAkis({ akan: "", dusunuyor: false, coklu: adet > 1 });
    try {
      // the question holds the instruction only; the selected words (with their neighbours, or the whole paper) go as `secim`
      const { soru } = secimIstemiAyrik(talimat, eski, adet);
      // what kind of turn this is (mode, one shot, the question) is `turKur`'s decision, never made here
      const karar = turKur({
        yer: "secimBalonu",
        dosya: t.dosyaNo ? { tur: "dosya", klasor: "bagli_degil", klasorBelgeSayisi: 0 } : null,
        belge: { gorunur: true, sunuldu: Boolean(t.gonderim), korunan: false, sablonlu: Boolean(sabitKalip(t.kalip)) },
        secimVar: true,
        is: "duzenle",
        kaynak: { secilen: isaretli.length, ek: 0, kararlar: 0, kaynakKarakter: 0, kesikAdlar: [] },
        sablon: null,
        yazi: soru,
        secenekSayisi: adet,
      });
      if (!karar.izinli) {
        setHata(karar.eksik);
        return;
      }
      const s = await asistanIste(
        oturum,
        { is: karar.motorIs, soru: karar.soru, secim: secimBaglamiKur(t.paragraflar, secim, eski, tumBelge), kip: karar.kip, tekAtim: karar.tekAtim, belgeler: isaretli.map((b) => ({ id: b.id, ad: b.ad })), ...(t.dosyaNo ? { dosya: t.dosyaNo } : {}) },
        simdi,
        {
          parca: (x) => {
            if (!x) {
              setAkis((a) => (a ? { ...a, dusunuyor: true } : a));
              return;
            }
            toplanan += x;
            setAkis((a) => (a ? { ...a, akan: toplanan } : a));
          },
          sinyal: denetim.signal,
        },
      );
      if (s.durum === "yanit") {
        if (s.metin.trim().startsWith("YETERSIZ_KAYNAK")) { setHata(s.metin.trim().replace("YETERSIZ_KAYNAK","Gerekli kaynak")); return; }
        const secenekler = secenekleriOku(s.metin, adet, eski);
        if (!secenekler.length) setHata("Asistan bu metin için yeni bir şey öneremedi. Talimatı değiştirip yeniden deneyin.");
        else setOneri({ aralik: secim, eski, mevcut: eski, secenekler, uygulanan: null, adimlar: [], model: s.model, kayip: secenekler.map((x) => kaybolanBilgi(eski, x)), sabit: sabitBolumler(guncel().paragraflar, secim), sablonlu: Boolean(sabitKalip(t.kalip)) });
      } else if (s.durum === "okunamadi") setHata(`Şu belgeler okunamadı; istek gönderilmedi: ${s.okunamayan.map((b) => b.ad).join("; ")}. Asistan sekmesinde işaretini kaldırıp yeniden deneyin.`);
      else if (s.kod === "claude_durduruldu") setHata("Durduruldu.");
      else setRed({ kod: s.kod, p: s.p });
    } finally {
      kes.current = null;
      setAkis(null);
    }
  }

  function uygula(i: number) {
    const o = oneriRef.current;
    const k = kagit.current;
    const yeni = o?.secenekler[i];
    if (!o || !k || yeni === undefined) return;
    if (!secimAyniMi(guncel().paragraflar, o.aralik, o.mevcut)) {
      setOneri(null);
      setHata("Bu metin değişti. Seçimi yeniden yapıp Asistana tekrar sorun.");
      return;
    }
    const t = guncel();
    const kalip = sabitKalip(t.kalip);
    if (kalip) {
      let n=0;
      const denenmis=secimDegistirilmis(t.paragraflar,o.aralik,yeni,()=>"onerilen-"+(++n)).par;
      const once=new Set(sablonaUygunMu(kalip,t.paragraflar).sapmalar.map(x=>JSON.stringify(x)));
      if(sablonaUygunMu(kalip,denenmis).sapmalar.some(x=>!once.has(JSON.stringify(x)))) { setHata("Bu öneri şablonun sabit metnini değiştiriyor."); return; }
    }
    ic.current = true;
    const aralik = k.secimiDegistir(o.aralik, yeni);
    ic.current = false;
    if (!aralik) return;
    taslakYaz(surumEkle(guncel(), kim, "Asistan önerisi uygulandı", simdi));
    uygulandi?.();
    setOneri({ ...o, aralik, mevcut: secimMetni(guncel().paragraflar, aralik), uygulanan: i, adimlar: [...o.adimlar, { aralik: o.aralik, mevcut: o.mevcut, uygulanan: o.uygulanan }] });
  }

  function geriAl() {
    const o = oneriRef.current;
    const son = o?.adimlar[o.adimlar.length - 1];
    if (!o || !son) return;
    ic.current = true;
    kagit.current?.geriAl();
    ic.current = false;
    taslakYaz(surumEkle(guncel(), kim, "Asistan önerisi geri alındı", simdi));
    setOneri({ ...o, aralik: son.aralik, mevcut: son.mevcut, uygulanan: son.uygulanan, adimlar: o.adimlar.slice(0, -1) });
  }

  /** The paper was edited by the lawyer: words that changed under a proposal drop it; an edit elsewhere only ends Geri al. */
  function paragraflarDegisti(par: Taslak["paragraflar"]) {
    const o = oneriRef.current;
    if (ic.current || !o) return;
    if (!secimAyniMi(par, o.aralik, o.mevcut)) setOneri(null);
    else if (o.adimlar.length) setOneri({ ...o, adimlar: [] });
  }

  return {
    durum: { akis: akis ? { ...akis, gecen } : null, hata, red, oneri, gecmis, belgeSayisi: isaretli.length },
    islem: {
      iste: (s, e, t, a, w) => void iste(s, e, t, a, w),
      durdur: () => kes.current?.abort(),
      uygula,
      geriAl,
      vazgec: () => {
        setOneri(null);
        setHata("");
        setRed(null);
      },
    },
    paragraflarDegisti,
  };
}

const SECIM_TALIMATLARI = new Set(SECIM_EYLEMLERI.map((e) => e.talimat));
const isEylem = (t: string): boolean => SECIM_TALIMATLARI.has(t);
