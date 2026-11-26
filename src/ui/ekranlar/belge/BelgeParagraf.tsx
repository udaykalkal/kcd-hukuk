import { Ikon } from "../../app/Ikon";
import { useState } from "react";
import type { Oneri } from "../../../alan/belge/sorgular";

/** An Agent rewrite of one paragraph while it is being written. */
export interface AgentAkisi {
  akan: string;
  dusunuyor: boolean;
  gecen: number;
}

export interface AgentIslemleri {
  agentIste(id: string, talimat: string): void;
  durdur(): void;
  uygula(): void;
  vazgec(): void;
}

/** The small handle beside the paragraph that holds the caret: move it, remove it, ask the Agent about it. */
export function ParagrafYan({
  sira,
  adet,
  modelli,
  agentMesgul,
  onTasi,
  onSil,
  onAgent,
}: {
  sira: number;
  adet: number;
  modelli: boolean;
  agentMesgul: boolean;
  onTasi(yon: -1 | 1): void;
  onSil(): void;
  onAgent(): void;
}) {
  const dugme = (ad: string, ic: string, tikla: () => void, kapali = false) => (
    <button type="button" className="btn ghost sm bw-yan-d" title={ad} aria-label={ad} disabled={kapali} onMouseDown={(e) => e.preventDefault()} onClick={tikla}>{ic}</button>
  );
  return (
    <>
      {dugme("Yukarı taşı", "↑", () => onTasi(-1), sira === 0)}
      {dugme("Aşağı taşı", "↓", () => onTasi(1), sira === adet - 1)}
      {dugme("Paragrafı sil", "×", onSil, adet <= 1)}
      {modelli ? (
        <button type="button" className="btn ghost sm" disabled={agentMesgul} onMouseDown={(e) => e.preventDefault()} onClick={onAgent} title="Bu paragrafı Agent’a düzelttir (Ctrl+J)"><Ikon ad="spark" sm /><span className="bw-yan-ad">Agent’a düzelt</span></button>
      ) : null}
    </>
  );
}

/**
 * The Agent's part of one paragraph, shown under the paper: the question, the answer as it is written, an error, and the
 * proposal as old / new with Uygula and Vazgeç. `ozet` names the paragraph it is about.
 */
export function AgentKarti({
  gecmis = [],
  ozet,
  soruAcik,
  akis,
  hata,
  oneri,
  islem,
  id,
  onSoruKapat,
}: {
  /** The person's last instructions, newest first. */
  gecmis?: readonly string[];
  ozet: string;
  soruAcik: boolean;
  akis: AgentAkisi | null;
  hata: string;
  oneri: Oneri | null;
  islem: AgentIslemleri;
  id: string;
  onSoruKapat(): void;
}) {
  const [talimat, setTalimat] = useState("");
  return (
    <div className="bw-agent" aria-label="Agent">
      <p className="small faint bw-agent-ust">{ozet}</p>
      {soruAcik && !akis ? (
        <form
          className="bw-soru"
          onSubmit={(e) => {
            e.preventDefault();
            if (!talimat.trim()) return;
            islem.agentIste(id, talimat.trim());
            onSoruKapat();
            setTalimat("");
          }}
        >
          <input className="input" aria-label="Agent’a talimat" placeholder="ör. daha kısa ve resmî yaz" value={talimat} autoFocus onChange={(e) => setTalimat(e.target.value)} />
          <button type="submit" className="btn sm" disabled={!talimat.trim()}>Yeniden yaz</button>
          <button type="button" className="btn ghost sm" onClick={onSoruKapat}>Vazgeç</button>
          <p className="small faint bw-ipucu">Kağıttayken Ctrl+J (Mac’te ⌘J) bu kutuyu açar.</p>
          {gecmis.length ? (
            <div className="bw-gecmis" role="group" aria-label="Son talimatlar">
              {gecmis.map((g) => (
                <button key={g} type="button" className="chip bw-gecmis-d" title={g} onClick={() => setTalimat(g)}>{g}</button>
              ))}
            </div>
          ) : null}
        </form>
      ) : null}
      {akis ? (
        <div className="diff bw-akis">
          {akis.akan ? <div className="diff-new">{akis.akan}</div> : null}
          <div className="diff-h">
            <span role="status">{akis.akan ? "Yazıyor…" : akis.dusunuyor ? "Model düşünüyor…" : "Yanıt bekleniyor…"} {akis.gecen} sn</span>
            <span className="grow" />
            <button type="button" className="btn sm" onClick={islem.durdur}>Durdur</button>
          </div>
        </div>
      ) : null}
      {hata ? <p className="err small" role="alert">{hata}</p> : null}
      {oneri ? (
        <div className="diff">
          <div className="diff-h"><span>{oneri.model ? `Agent önerisi · ${oneri.model}` : "Agent önerisi"}</span></div>
          <div className="diff-old">{oneri.eski}</div>
          <div className="diff-new">{oneri.yeni}</div>
          <div className="btn-row">
            <button type="button" className="btn sm" onClick={islem.uygula}>Uygula</button>
            <button type="button" className="btn ghost sm" onClick={islem.vazgec}>Vazgeç</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** One quiet line under the paper of a draft that came from a şablon: does it still follow it? */
export function SablonSatiri({
  sapma,
  donuldu,
  notlar,
  onDuzelt,
  onGeriAl,
}: {
  /** How many places left the şablon. */
  sapma: number;
  /** The fixed text was just put back by "Düzelt". */
  donuldu: boolean;
  /** Paragraphs put back where the typed part could not be found for certain: shown with the text they had. */
  notlar: { yer: string; mevcut: string }[];
  onDuzelt(): void;
  onGeriAl(): void;
}) {
  return (
    <div className="bw-sablon" role="status" aria-label="Şablon denetimi">
      {sapma === 0 ? (
        <>
          <span className="bw-sablon-ok"><Ikon ad="check" sm /></span>
          <span>{donuldu ? "Şablona döndürüldü" : "Şablona uygun"}</span>
          {donuldu && notlar.length > 0 ? <span>{`· ${notlar.length} yer elle kontrol edilmeli`}</span> : null}
          {donuldu ? <button type="button" className="btn ghost sm" onClick={onGeriAl}>Geri al</button> : null}
          {donuldu && notlar.length > 0 ? (
            <ul className="bw-sablon-not" aria-label="Elle kontrol edilecek yerler">
              {notlar.map((n) => (
                <li key={n.yer}>{`${n.yer}, önceki metin: ${n.mevcut}`}</li>
              ))}
            </ul>
          ) : null}
        </>
      ) : (
        <>
          <span>{`Şablondan ayrıldı · ${sapma} yer`}</span>
          <button type="button" className="btn sm" onClick={onDuzelt}>Düzelt</button>
        </>
      )}
    </div>
  );
}
