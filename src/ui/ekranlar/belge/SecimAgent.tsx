import { useState } from "react";
import { SECIM_EYLEMLERI, kelimeFarki, type Secim } from "../../../alan/belge/sorgular";
import type { HataKodu } from "../../../cekirdek/hata";
import { ModelHataKarti } from "../ortak/ModelHataKarti";
import { DegisiklikMetni } from "./DegisiklikMetni";
import type { BalonYeri } from "./secimBalonYeri";

/** The Asistan's alternatives for the words the lawyer selected, and what was done with them. */
export interface SecimOneri {
  /** Where the words are now (they move when an alternative is put in). */
  aralik: Secim;
  /** The words as they were when asked. */
  eski: string;
  /** The words at `aralik` now: `eski`, or the alternative put in last. */
  mevcut: string;
  secenekler: readonly string[];
  /** Which alternative is in the paper now. */
  uygulanan: number | null;
  /** What each application changed, newest last: Geri al takes the last one back. */
  adimlar: readonly { aralik: Secim; mevcut: string; uygulanan: number | null }[];
  model: string;
  /** Per alternative: the facts of the old words it no longer carries. */
  kayip: readonly (readonly string[])[];
  /** The fixed parts of the şablon the words touch. */
  sabit: readonly string[];
  /** The draft was made from a şablon. */
  sablonlu: boolean;
}

export interface SecimDurum {
  akis: { akan: string; dusunuyor: boolean; gecen: number; coklu: boolean } | null;
  hata: string;
  /** The model could not answer: the one error card shows the real reason. */
  red?: { kod: HataKodu; p?: Record<string, string> | undefined } | null;
  oneri: SecimOneri | null;
  /** The lawyer's recent instructions for this draft, newest first. */
  gecmis: readonly string[];
  /** Documents ticked in the case's Asistan: they are read with the selected words. */
  belgeSayisi?: number;
}

export interface SecimIslemleri {
  iste(secim: Secim, eski: string, talimat: string, adet: number, tumBelge?: boolean): void;
  durdur(): void;
  uygula(i: number): void;
  geriAl(): void;
  vazgec(): void;
}

/** The four presets of the bubble: a name the lawyer reads, and the instruction the model gets (the office's own wording of the engine's list). */
const HAZIRLAR: readonly { ad: string; talimat: string }[] = [
  { ad: "Sadeleştir", talimat: hazirTalimat("Sadeleştir") },
  { ad: "Güçlendir", talimat: hazirTalimat("Güçlendir") },
  { ad: "Kısalt", talimat: hazirTalimat("Kısalt") },
  { ad: "Resmî dile çevir", talimat: hazirTalimat("Hukuki dili düzelt") },
];
function hazirTalimat(ad: string): string {
  return SECIM_EYLEMLERI.find((e) => e.ad === ad)?.talimat ?? ad;
}

/**
 * The one bubble over the selected words or the current paragraph: four presets, a free line, and two quiet switches
 * ("3 seçenek", "Tüm belgeyle"). It hangs under the words and never leaves the paper (`balonYeri`).
 */
export function SecimBalon({ konum, gecmis, belgeSayisi = 0, onIste }: { konum: BalonYeri | null; gecmis: readonly string[]; belgeSayisi?: number; onIste(talimat: string, adet: number, tumBelge: boolean): void }) {
  const [yazi, setYazi] = useState("");
  const [tumBelge, setTumBelge] = useState(false);
  const [uc, setUc] = useState(false);
  // "3 seçenek" and "Tüm belgeyle" are not on the bubble until they are asked for: one ⋯ opens them (point 9)
  const [secenekAcik, setSecenekAcik] = useState(false);
  const tut = (e: { preventDefault(): void }) => e.preventDefault();
  const gonder = (talimat: string) => {
    onIste(talimat, uc ? 3 : 1, tumBelge);
    setYazi("");
  };
  return (
    <div className="bw-sc" role="toolbar" aria-label="Seçili metin için Asistan" style={konum ? { top: konum.top, left: konum.left, width: konum.width } : undefined}>
      <div className="bw-sc-sira">
        {HAZIRLAR.map((e) => (
          <button key={e.ad} type="button" className="btn ghost sm" onMouseDown={tut} onClick={() => gonder(e.talimat)}>{e.ad}</button>
        ))}
      </div>
      <form
        className="bw-sc-sira"
        onSubmit={(e) => {
          e.preventDefault();
          if (yazi.trim()) gonder(yazi.trim());
        }}
      >
        <input className="input" aria-label="Asistana söyle" placeholder="Ne yapılsın?" value={yazi} onChange={(e) => setYazi(e.target.value)} />
        <button type="submit" className="btn sm" disabled={!yazi.trim()}>Gönder</button>
        <button type="button" className="btn ghost sm" aria-label="Seçenekler" aria-expanded={secenekAcik} onMouseDown={tut} onClick={() => setSecenekAcik(!secenekAcik)}>⋯</button>
      </form>
      {belgeSayisi > 0 ? <div className="bw-sc-sira"><span className="small muted">{`İşaretli ${belgeSayisi} belge de okunur`}</span></div> : null}
      {secenekAcik ? (
      <div className="bw-sc-sira bw-sc-anahtar">
        <button type="button" className="btn ghost sm bw-sc-coklu" aria-pressed={uc} onMouseDown={tut} onClick={() => setUc(!uc)}>3 seçenek</button>
        <label className="small muted bw-sc-tum" onMouseDown={tut} title="Seçili metinle birlikte belgenin tamamı modele gönderilir; kapalıyken yalnız seçim ve çevresindeki paragraflar gider.">
          <input type="checkbox" checked={tumBelge} onChange={(e) => setTumBelge(e.target.checked)} /> Tüm belgeyle
        </label>
      </div>
      ) : null}
      {gecmis.length ? (
        <div className="bw-sc-sira bw-sc-gecmis">
          {gecmis.slice(0, 3).map((t) => (
            <button key={t} type="button" className="btn ghost sm bw-sc-chip" onMouseDown={tut} onClick={() => gonder(t)} title={`Aynı talimatı yeniden ver: ${t}`}>{t.length > 40 ? `${t.slice(0, 40).trimEnd()}…` : t}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Below the paper: the waiting, an error, or the alternatives as old / new, each with Uygula; Geri al once one is in. */
export function SecimKarti({ durum, islem }: { durum: SecimDurum; islem: SecimIslemleri }) {
  const { akis, hata, oneri, red } = durum;
  const farklar = oneri ? oneri.secenekler.map((s) => kelimeFarki(oneri.eski, s)) : [];
  return (
    <div className="bw-agent bw-sk" aria-label="Asistan önerileri">
      {akis ? (
        <div className="diff bw-akis">
          {/* the half-written text is not shown as the new text: only the status line and Durdur (2.12) */}
          <div className="diff-h">
            <span role="status">{akis.akan ? "Yazıyor…" : akis.dusunuyor ? "Model düşünüyor…" : "Yanıt bekleniyor…"} {akis.gecen} sn</span>
            <span className="grow" />
            <button type="button" className="btn sm" onClick={islem.durdur}>Durdur</button>
          </div>
        </div>
      ) : null}
      {red ? (
        <div className="diff">
          <ModelHataKarti kod={red.kod} p={red.p} />
          <div className="btn-row"><button type="button" className="btn ghost sm" onClick={islem.vazgec}>Tamam</button></div>
        </div>
      ) : null}
      {hata ? (
        <div className="diff">
          <p className="err small" role="alert">{hata}</p>
          <div className="btn-row"><button type="button" className="btn ghost sm" onClick={islem.vazgec}>Tamam</button></div>
        </div>
      ) : null}
      {oneri ? (
        <div className="diff">
          <div className="diff-h">
            <span>{oneri.model ? `Asistan önerisi · ${oneri.model}` : "Asistan önerisi"}</span>
            <span className="grow" />
            {oneri.adimlar.length ? <button type="button" className="btn sm" aria-label="Öneriyi geri al" onClick={islem.geriAl}>Geri al</button> : null}
            <button type="button" className="btn ghost sm" onClick={islem.vazgec}>Vazgeç</button>
          </div>
          {/* where the changes are marked inside the proposal the old words are already there */}
          {farklar.some((f) => f === null) ? <div className="diff-old">{oneri.eski}</div> : null}
          {oneri.sablonlu ? (
            <p className="small faint">
              {oneri.sabit.length ? `Şablonun sabit bölümüne değiyor (${oneri.sabit.join(", ")}): biçimi ve sabit metni kontrol edin. ` : ""}
              Uygularken sabit metin kontrol edilir. Önerinin hukuki anlamını ve üslubunu gözden geçirin.
            </p>
          ) : null}
          {oneri.secenekler.map((s, i) => (
            <div key={i} className="bw-sk-sec">
              <div className="bw-sk-yan">
                <div className={farklar[i] ? "diff-new kf-metin" : "diff-new"}>{farklar[i] ? <DegisiklikMetni parcalar={farklar[i]} /> : s}</div>
                {oneri.kayip[i]?.length ? <p className="small err" role="alert">Kontrol edilecek değişiklik: {oneri.kayip[i]?.join(", ")}. Uygulamadan önce kontrol edin.</p> : null}
              </div>
              {oneri.uygulanan === i ? (
                <span className="small faint" role="status">Uygulandı</span>
              ) : (
                <button type="button" className="btn sm" onClick={() => islem.uygula(i)}>Uygula</button>
              )}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
