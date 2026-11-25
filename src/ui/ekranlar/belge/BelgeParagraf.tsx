import { useEffect, useRef, useState } from "react";
import type { Oneri, Taslak } from "../../../alan/belge/sorgular";

type Paragraf = Taslak["paragraflar"][number];

const ROLLER: readonly (readonly [Paragraf["rol"], string])[] = [
  ["baslik", "Başlık"],
  ["bolum", "Bölüm"],
  ["govde", "Paragraf"],
  ["imza", "İmza"],
];
const ROL_AD: Record<Paragraf["rol"], string> = { baslik: "Başlık", taraf: "Taraf", bolum: "Bölüm", madde: "Madde", govde: "Paragraf", ek: "Ek", imza: "İmza" };

/** An Agent rewrite of this paragraph while it is being written. */
export interface AgentAkisi {
  akan: string;
  dusunuyor: boolean;
  gecen: number;
}

function parcala(metin: string) {
  return metin.split(/(\[DOLDURULACAK:[^\]]+\])/g).map((p, i) => (
    p.startsWith("[DOLDURULACAK:") ? <mark key={i} className="gap">{p}</mark> : <span key={i}>{p}</span>
  ));
}

export interface ParagrafIslemleri {
  /** The textarea closed: the new text, or null when the lawyer cancelled. */
  bitir(id: string, metin: string | null): void;
  duzenle(id: string): void;
  odakla(id: string): void;
  rol(id: string, rol: Paragraf["rol"]): void;
  tasi(id: string, yon: -1 | 1): void;
  ekle(id: string): void;
  agentIste(id: string, talimat: string): void;
  durdur(): void;
  uygula(): void;
  vazgec(): void;
}

/**
 * One paragraph of the paper: shown as text, edited in an auto-growing box on a click (or Enter). The small row under the
 * focused paragraph changes its role, moves it, adds one below and, when a model is open, asks the Agent to rewrite it.
 */
export function BelgeParagraf({
  taslakId,
  p,
  sira,
  adet,
  duzenleniyor,
  odakta,
  modelli,
  oneri,
  akis,
  hata,
  islem,
}: {
  taslakId: string;
  p: Paragraf;
  sira: number;
  adet: number;
  duzenleniyor: boolean;
  odakta: boolean;
  modelli: boolean;
  /** The Agent's proposal for this paragraph, when there is one. */
  oneri: Oneri | undefined;
  akis: AgentAkisi | null;
  hata: string;
  islem: ParagrafIslemleri;
}) {
  const alan = useRef<HTMLTextAreaElement>(null);
  const kapali = useRef(false);
  const [soruAcik, setSoruAcik] = useState(false);
  const [talimat, setTalimat] = useState("");

  function boyutla() {
    const a = alan.current;
    if (!a) return;
    a.style.height = "auto";
    a.style.height = `${a.scrollHeight}px`;
  }

  useEffect(() => {
    if (!duzenleniyor) return;
    kapali.current = false;
    const a = alan.current;
    if (!a) return;
    a.focus();
    a.setSelectionRange(a.value.length, a.value.length);
    boyutla();
    a.scrollIntoView?.({ block: "nearest" });
    // only the moment the box opens: later changes of the stored text must not reset what is being typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duzenleniyor]);

  function bitir(kaydet: boolean) {
    if (kapali.current) return;
    kapali.current = true;
    islem.bitir(p.id, kaydet ? (alan.current?.value ?? p.metin) : null);
  }

  const bicim = p.rol === "baslik" || p.rol === "bolum" ? "c" : p.rol === "imza" ? "r" : "";
  const hedef = oneri?.paragrafId === p.id && oneri.model !== undefined ? oneri : null;
  const kimlik = `bw-${taslakId}-${p.id}`;

  return (
    <div id={kimlik} className={hedef ? "pb bw-pb target" : "pb bw-pb"} data-odak={odakta ? "1" : undefined} onFocus={() => islem.odakla(p.id)}>
      {duzenleniyor ? (
        <textarea
          ref={alan}
          className={`bw-yazi ${bicim}`}
          aria-label={`Paragraf ${sira + 1} metni`}
          defaultValue={p.metin}
          rows={1}
          onChange={boyutla}
          onBlur={() => bitir(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              bitir(false);
            } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              bitir(true);
            }
          }}
        />
      ) : (
        <p
          className={`bw-m ${bicim}${p.metin === "" ? " bw-bos" : ""}`}
          tabIndex={0}
          title="Düzenlemek için tıklayın"
          onClick={() => islem.duzenle(p.id)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.target === e.currentTarget) {
              e.preventDefault();
              islem.duzenle(p.id);
            }
          }}
        >
          {parcala(p.metin)}
        </p>
      )}
      {odakta ? (
        <div className="bw-satir" role="toolbar" aria-label="Paragraf işlemleri">
          <select className="input bw-rol" aria-label="Rol" value={p.rol} onChange={(e) => islem.rol(p.id, e.target.value as Paragraf["rol"])}>
            {ROLLER.some(([k]) => k === p.rol) ? null : <option value={p.rol}>{ROL_AD[p.rol]}</option>}
            {ROLLER.map(([k, ad]) => (
              <option key={k} value={k}>{ad}</option>
            ))}
          </select>
          <button type="button" className="btn ghost sm" title="Yukarı taşı" disabled={sira === 0} onClick={() => islem.tasi(p.id, -1)}>↑</button>
          <button type="button" className="btn ghost sm" title="Aşağı taşı" disabled={sira === adet - 1} onClick={() => islem.tasi(p.id, 1)}>↓</button>
          <button type="button" className="btn ghost sm" onClick={() => islem.ekle(p.id)}>+ Paragraf</button>
          {modelli ? <button type="button" className="btn ghost sm" aria-expanded={soruAcik} disabled={akis !== null} onClick={() => setSoruAcik((v) => !v)}>Agent’a düzelt</button> : null}
        </div>
      ) : null}
      {modelli && soruAcik && !akis ? (
        <form
          className="bw-soru"
          onSubmit={(e) => {
            e.preventDefault();
            if (!talimat.trim()) return;
            islem.agentIste(p.id, talimat.trim());
            setSoruAcik(false);
            setTalimat("");
          }}
        >
          <input className="input" aria-label="Agent’a talimat" placeholder="ör. daha kısa ve resmî yaz" value={talimat} onChange={(e) => setTalimat(e.target.value)} />
          <button type="submit" className="btn sm" disabled={!talimat.trim()}>Yeniden yaz</button>
          <button type="button" className="btn ghost sm" onClick={() => setSoruAcik(false)}>Vazgeç</button>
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
      {hedef ? (
        <div className="diff">
          <div className="diff-h"><span>{hedef.model ? `Agent önerisi · ${hedef.model}` : "Agent önerisi"}</span></div>
          <div className="diff-old">{hedef.eski}</div>
          <div className="diff-new">{hedef.yeni}</div>
          <div className="btn-row">
            <button type="button" className="btn sm" onClick={islem.uygula}>Uygula</button>
            <button type="button" className="btn ghost sm" onClick={islem.vazgec}>Vazgeç</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
