import { useState } from "react";
import { SECENEK_VARSAYILAN, SECIM_EYLEMLERI, type Secim } from "../../../alan/belge/sorgular";
import { Ikon } from "../../app/Ikon";

/** The Agent's alternatives for the words the lawyer selected, and what was done with them. */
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
  oneri: SecimOneri | null;
  /** The lawyer's recent instructions for this draft, newest first. */
  gecmis: readonly string[];
}

export interface SecimIslemleri {
  iste(secim: Secim, eski: string, talimat: string, adet: number, tumBelge?: boolean): void;
  durdur(): void;
  uygula(i: number): void;
  geriAl(): void;
  vazgec(): void;
}

/** The small bar over selected words: five quick actions, "3 seçenek", and a box to tell the Agent anything. */
export function SecimCubugu({ konum, gecmis, onIste }: { konum: { top: number; left: number } | null; gecmis: readonly string[]; onIste(talimat: string, adet: number, tumBelge: boolean): void }) {
  const [yazi, setYazi] = useState("");
  const [tumBelge, setTumBelge] = useState(false);
  const tut = (e: { preventDefault(): void }) => e.preventDefault();
  const gonder = (talimat: string, adet: number) => {
    onIste(talimat, adet, tumBelge);
    setYazi("");
  };
  return (
    <div className="bw-sc" role="toolbar" aria-label="Seçili metin için Agent" style={konum ? { top: konum.top, left: konum.left } : undefined}>
      <div className="bw-sc-sira">
        {SECIM_EYLEMLERI.map((e) => (
          <button key={e.ad} type="button" className="btn ghost sm" onMouseDown={tut} onClick={() => gonder(e.talimat, 1)}>{e.ad}</button>
        ))}
        <button type="button" className="btn ghost sm bw-sc-coklu" onMouseDown={tut} onClick={() => gonder(yazi.trim() || SECENEK_VARSAYILAN, 3)}>
          <Ikon ad="spark" sm />3 seçenek
        </button>
      </div>
      <form
        className="bw-sc-sira"
        onSubmit={(e) => {
          e.preventDefault();
          if (yazi.trim()) gonder(yazi.trim(), 1);
        }}
      >
        <input className="input" aria-label="Agent’a söyle" placeholder="Agent’a söyle…" value={yazi} onChange={(e) => setYazi(e.target.value)} />
        <button type="submit" className="btn sm" disabled={!yazi.trim()}>Gönder</button>
      </form>
      <label className="small muted bw-sc-tum" onMouseDown={tut} title="Seçili metinle birlikte belgenin tamamı modele gönderilir; kapalıyken yalnız seçim ve çevresindeki paragraflar gider.">
        <input type="checkbox" checked={tumBelge} onChange={(e) => setTumBelge(e.target.checked)} /> Tüm belgeyle
      </label>
      {gecmis.length ? (
        <div className="bw-sc-sira bw-sc-gecmis">
          {gecmis.slice(0, 3).map((t) => (
            <button key={t} type="button" className="btn ghost sm bw-sc-chip" onMouseDown={tut} onClick={() => gonder(t, 1)} title={`Aynı talimatı yeniden ver: ${t}`}>{t.length > 40 ? `${t.slice(0, 40).trimEnd()}…` : t}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Below the paper: the waiting, an error, or the alternatives as old / new, each with Uygula; Geri al once one is in. */
export function SecimKarti({ durum, islem }: { durum: SecimDurum; islem: SecimIslemleri }) {
  const { akis, hata, oneri } = durum;
  return (
    <div className="bw-agent bw-sk" aria-label="Agent önerileri">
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
      {hata ? (
        <div className="diff">
          <p className="err small" role="alert">{hata}</p>
          <div className="btn-row"><button type="button" className="btn ghost sm" onClick={islem.vazgec}>Tamam</button></div>
        </div>
      ) : null}
      {oneri ? (
        <div className="diff">
          <div className="diff-h">
            <span>{oneri.model ? `Agent önerisi · ${oneri.model}` : "Agent önerisi"}</span>
            <span className="grow" />
            {oneri.adimlar.length ? <button type="button" className="btn sm" aria-label="Öneriyi geri al" onClick={islem.geriAl}>Geri al</button> : null}
            <button type="button" className="btn ghost sm" onClick={islem.vazgec}>Vazgeç</button>
          </div>
          <div className="diff-old">{oneri.eski}</div>
          {oneri.sablonlu ? (
            <p className="small faint">
              {oneri.sabit.length ? `Şablonun sabit bölümüne değiyor (${oneri.sabit.join(", ")}): biçimi ve sabit metni kontrol edin. ` : ""}
              Uygularken sabit metin kontrol edilir. Önerinin hukuki anlamını ve üslubunu gözden geçirin.
            </p>
          ) : null}
          {oneri.secenekler.map((s, i) => (
            <div key={i} className="bw-sk-sec">
              <div className="bw-sk-yan">
                <div className="diff-new">{s}</div>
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
