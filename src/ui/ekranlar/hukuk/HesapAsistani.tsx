import { useEffect, useRef, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { asistanIste } from "../../../servis/asistanIste";
import { Bekle, useToast } from "../../ds";
import { useOturum } from "../../kancalar";
import { YanitMetni } from "../asistan/YanitMetni";

/** What the Asistan can do with a calculator: check a result, or estimate where an official table is missing. */
export type HesapIsi = "denetle" | "tahmin";

const SORU: Record<HesapIsi, string> = {
  denetle: "Açık belgedeki hesabı bağımsız olarak denetle: girdilerin yorumunu, adımları, aritmetiği ve dayanağı. Programın rakamlarını değiştirme, yeni bir sonuç yazma; yanlış ya da eksik gördüğün yeri adım numarasıyla ve gerekçesiyle söyle. Emin olmadığın resmî oran ya da tutar için “doğrulanmalı” de. Sonunda tek cümlelik bir sonuç ver.",
  tahmin: "Program bu hesabı yapamıyor, çünkü gereken resmî tablo girilmemiş. Açık belgedeki girdilerle adım adım bir tahmin yap. Kullandığın her resmî oran ve tutarın yanına “(doğrulanmalı)” yaz; bilmediğin rakamı uydurma, yerine [DOLDURULACAK: ad] bırak. Yanıtın başında bunun resmî sonuç olmadığını söyle.",
};
const DUGME: Record<HesapIsi, string> = { denetle: "Asistanla doğrula", tahmin: "Asistanla tahmin et" };
const BASLIK: Record<HesapIsi, string> = { denetle: "Asistanın incelemesi", tahmin: "Asistanın tahmini" };
const UYARI: Record<HesapIsi, string> = {
  denetle: "Programın rakamları değişmez. İnceleme yanlış olabilir; dosyaya ya da rapora yazılmaz.",
  tahmin: "Resmî sonuç değildir: avukat kontrol etmeden kullanılmaz. Dosyaya ya da rapora yazılmaz.",
};

interface Yanit {
  is: HesapIsi;
  /** The values the answer was asked about. */
  dokum: string;
  metin: string;
  model: string;
}

/**
 * The Asistan under a calculator's answer: nothing until something was typed and a model is set up, one quiet line to ask,
 * the answer in its own card. It never writes into the calculation, the note, the report or the print.
 */
export function HesapAsistani({ ad, is, dokum, bugun }: { ad: string; is: HesapIsi | null; /** The typed values and what the program says, as text. */ dokum: string; bugun: string }) {
  const o = useOturum();
  const bildir = useToast();
  const [yanit, setYanit] = useState<Yanit | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState("");
  const kes = useRef<AbortController | null>(null);
  useEffect(() => () => kes.current?.abort(), []);
  if (!o.modelli) return null;

  async function sor(tur: HesapIsi) {
    const denetim = new AbortController();
    kes.current = denetim;
    const sorulan = dokum;
    setBekliyor(true);
    setHata("");
    setYanit(null);
    try {
      const s = await asistanIste(o.islem, { is: "cevap", soru: SORU[tur], kip: "yapili", tekAtim: true, belgeler: [], acikBelge: { ad: `${ad} hesabı`, metin: sorulan } }, bugun, { sinyal: denetim.signal });
      if (denetim.signal.aborted) return;
      if (s.durum === "yanit") setYanit({ is: tur, dokum: sorulan, metin: s.metin, model: s.model });
      else if (s.durum === "red") setHata(s.kod === "anahtar_yok" || s.kod === "anahtar_red" ? "Model anahtarı yok ya da kabul edilmedi. Ayarlar › Asistan’dan bakın." : hataMetni(s.kod, s.p ?? {}));
      else setHata("İstek gönderilmedi. Yeniden deneyin.");
    } finally {
      if (kes.current === denetim) {
        kes.current = null;
        setBekliyor(false);
      }
    }
  }
  function vazgec() {
    kes.current?.abort();
    kes.current = null;
    setBekliyor(false);
  }
  async function kopyala(y: Yanit) {
    try {
      await navigator.clipboard.writeText(`${BASLIK[y.is]} · ${ad}\n${UYARI[y.is]}\n\n${y.metin}`);
      bildir({ metin: "Yanıt kopyalandı.", tur: "tamam" });
    } catch {
      bildir({ metin: "Kopyalanamadı. Metni seçip kopyalayın.", tur: "hata" });
    }
  }

  const eski = yanit !== null && (yanit.dokum !== dokum || yanit.is !== is);
  const sorulur = is !== null && !bekliyor && (yanit === null || eski);
  if (!sorulur && !bekliyor && !yanit && !hata) return null;
  return (
    <div className="hk-asistan">
      {yanit ? (
        <section className="lk hk-asistan-yanit" aria-label={BASLIK[yanit.is]}>
          <p className="hk-alt-baslik">{BASLIK[yanit.is]} <span className="small muted">· {yanit.model}</span></p>
          <p className="small hk-uyari">{UYARI[yanit.is]}</p>
          {eski ? <p className="small muted" role="status">Değerler değişti: bu yanıt önceki değerlere göredir.</p> : null}
          <YanitMetni metin={yanit.metin} />
          <p className="hk-asistan-eylem">
            <button type="button" className="btn link" onClick={() => void kopyala(yanit)}>Kopyala</button>
            <button type="button" className="btn link" onClick={() => setYanit(null)}>Kapat</button>
          </p>
        </section>
      ) : null}
      <Bekle mesgul={bekliyor} metin="Asistan hesaba bakıyor…" sinif="small muted" onVazgec={vazgec} />
      {hata ? <p className="err small" role="alert">{hata}</p> : null}
      {sorulur && is ? <p className="hk-asistan-sor"><button type="button" className="btn link" onClick={() => void sor(is)}>{DUGME[is]}</button></p> : null}
    </div>
  );
}
