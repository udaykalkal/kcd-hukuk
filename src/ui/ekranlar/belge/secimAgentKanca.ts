import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { secimDegistirilmis, sablonaUygunMu, kaybolanBilgi, sabitBolumler, SECENEK_VARSAYILAN, SECIM_EYLEMLERI, secenekleriOku, secimAyniMi, secimIstemiAyrik, secimMetni, talimatGecmisi, type Secim, type Taslak } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import type { Oturum } from "../../../oturum/oturum";
import { asistanIste } from "../../../servis/asistanIste";
import type { KagitIslemleri } from "./KagitEditor";
import type { SecimDurum, SecimIslemleri, SecimOneri } from "./SecimAgent";
import { secimBaglamiKur } from "./secimBaglamiKur";
import { surumEkle, taslakYaz } from "./taslakDurum";

/** The lawyer's recent instructions per draft, kept while the page is open. */
const GECMISLER = new Map<string, string[]>();

/**
 * The Agent working on the words the lawyer selected: one request (1 or 3 alternatives), the answer kept as old / new, an
 * alternative put in as one undo step (and one line in Sürümler) over the very words it was asked about.
 */
export function useSecimAgent({
  taslakId,
  oturum,
  guncel,
  kagit,
  simdi,
  kim,
}: {
  taslakId: string;
  oturum: Pick<Oturum, "al" | "modelSor" | "belgeMetni"> | null;
  guncel(): Taslak;
  kagit: MutableRefObject<KagitIslemleri | null>;
  simdi: string;
  kim: string;
}): { durum: SecimDurum; islem: SecimIslemleri; paragraflarDegisti(par: Taslak["paragraflar"]): void } {
  const [akis, setAkis] = useState<{ akan: string; dusunuyor: boolean; coklu: boolean } | null>(null);
  const [gecen, setGecen] = useState(0);
  const [hata, setHata] = useState("");
  const [oneri, setOneri] = useState<SecimOneri | null>(null);
  const [gecmis, setGecmis] = useState<string[]>(() => GECMISLER.get(taslakId) ?? []);
  const kes = useRef<AbortController | null>(null);
  const ic = useRef(false);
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
    const liste = talimatGecmisi(GECMISLER.get(taslakId) ?? [], isEylem(talimat) || talimat === SECENEK_VARSAYILAN ? "" : talimat);
    GECMISLER.set(taslakId, liste);
    setGecmis(liste);
    setHata("");
    setOneri(null);
    const denetim = new AbortController();
    kes.current = denetim;
    let toplanan = "";
    setAkis({ akan: "", dusunuyor: false, coklu: adet > 1 });
    try {
      // the question holds the instruction only; the selected words (with their neighbours, or the whole paper) go as `secim`
      const { soru } = secimIstemiAyrik(talimat, eski, adet);
      const s = await asistanIste(
        oturum,
        { is: "duzenle", soru, secim: secimBaglamiKur(t.paragraflar, secim, eski, tumBelge), kip: adet > 1 ? "yapili" : "belge", tekAtim: true, belgeler: [], ...(t.dosyaNo ? { dosya: t.dosyaNo } : {}) },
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
        if (!secenekler.length) setHata("Agent bu metin için yeni bir şey öneremedi. Talimatı değiştirip yeniden deneyin.");
        else setOneri({ aralik: secim, eski, mevcut: eski, secenekler, uygulanan: null, adimlar: [], model: s.model, kayip: secenekler.map((x) => kaybolanBilgi(eski, x)), sabit: sabitBolumler(guncel().paragraflar, secim), sablonlu: t.sablon !== "Şablonsuz" });
      } else if (s.durum === "okunamadi") setHata("Belge okunamadı; istek gönderilmedi.");
      else if (s.kod === "claude_durduruldu") setHata("Durduruldu.");
      else setHata(s.kod === "anahtar_red" || s.kod === "anahtar_yok" ? "Model anahtarı yok ya da kabul edilmedi. Ayarlar › Asistan’dan anahtarınızı girin." : hataMetni(s.kod, s.p));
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
      setHata("Bu metin değişti. Seçimi yeniden yapıp Agent’a tekrar sorun.");
      return;
    }
    const t = guncel();
    if (t.kalip) {
      let n=0;
      const denenmis=secimDegistirilmis(t.paragraflar,o.aralik,yeni,()=>"onerilen-"+(++n)).par;
      const once=new Set(sablonaUygunMu(t.kalip,t.paragraflar).sapmalar.map(x=>JSON.stringify(x)));
      if(sablonaUygunMu(t.kalip,denenmis).sapmalar.some(x=>!once.has(JSON.stringify(x)))) { setHata("Bu öneri şablonun sabit metnini değiştiriyor."); return; }
    }
    ic.current = true;
    const aralik = k.secimiDegistir(o.aralik, yeni);
    ic.current = false;
    if (!aralik) return;
    taslakYaz(surumEkle(guncel(), kim, "Agent önerisi uygulandı", simdi));
    setOneri({ ...o, aralik, mevcut: secimMetni(guncel().paragraflar, aralik), uygulanan: i, adimlar: [...o.adimlar, { aralik: o.aralik, mevcut: o.mevcut, uygulanan: o.uygulanan }] });
  }

  function geriAl() {
    const o = oneriRef.current;
    const son = o?.adimlar[o.adimlar.length - 1];
    if (!o || !son) return;
    ic.current = true;
    kagit.current?.geriAl();
    ic.current = false;
    taslakYaz(surumEkle(guncel(), kim, "Agent önerisi geri alındı", simdi));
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
    durum: { akis: akis ? { ...akis, gecen } : null, hata, oneri, gecmis },
    islem: {
      iste: (s, e, t, a, w) => void iste(s, e, t, a, w),
      durdur: () => kes.current?.abort(),
      uygula,
      geriAl,
      vazgec: () => {
        setOneri(null);
        setHata("");
      },
    },
    paragraflarDegisti,
  };
}

const SECIM_TALIMATLARI = new Set(SECIM_EYLEMLERI.map((e) => e.talimat));
const isEylem = (t: string): boolean => SECIM_TALIMATLARI.has(t);
