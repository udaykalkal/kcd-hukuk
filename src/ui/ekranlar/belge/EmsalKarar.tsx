import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { atifListeMetni, aynenAl, birebirBul, ilgiliBolumler, ozetIstemi, ozetiOku, RUBRIK, type HukukiSoru, type Puan } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import { kararOzetiMetni } from "../../../servis/kararKes";
import type { IctihatPlug, KararOzeti } from "../../../servis/ictihat";
import { Pencere } from "../../ds";
import { kunyeGirdisi, YON_AD } from "./EmsalBul";
import { emsalSor, type EmsalOturumu } from "./emsalIstek";

const kacir = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A decision opened beside the draft (§4i A 4–5): the künye on top, the whole text, the relevant passage highlighted and
 * scrolled to — only where it stands word for word in the stored text — "Sonraki ilgili bölüm" through the others, and a
 * find box. "Dilekçeye ekle" puts in the selected words (or the highlighted passage) copied from the stored text by the
 * program; "Kendi cümlemle özetle" asks the Agent for one sentence that is never put in quotation marks.
 */
const PUAN_PARCALARI = [["soru", "Soru"], ["olay", "Olay"], ["mahkeme", "Mahkeme"], ["guncel", "Güncellik"], ["gerekce", "Gerekçe"]] as const;

export function EmsalKarar({
  plug,
  karar,
  soru,
  puan,
  ozet,
  onKapat,
  onAlinti,
  onOzet,
}: {
  plug: IctihatPlug;
  karar: KararOzeti;
  soru?: HukukiSoru | undefined;
  puan?: Puan | undefined;
  /** The session for "Kendi cümlemle özetle"; absent without a model key. */
  ozet?: { oturum: EmsalOturumu; bugun: string } | undefined;
  onKapat: () => void;
  /** The passage, copied from the stored text; absent where no draft is open (the decision is then only read). */
  onAlinti?: ((parca: string) => void) | undefined;
  onOzet?: ((cumle: string) => void) | undefined;
}) {
  const [metin, setMetin] = useState<string | null>(null);
  const [hata, setHata] = useState("");
  const [bul, setBul] = useState("");
  const [bulSira, setBulSira] = useState(0);
  const [bolumSira, setBolumSira] = useState(0);
  const [secilen, setSecilen] = useState("");
  const [ozetDurum, setOzetDurum] = useState<{ yukleniyor: boolean; cumle: string; hata: string }>({ yukleniyor: false, cumle: "", hata: "" });
  const govde = useRef<HTMLDivElement>(null);
  const kunye = atifListeMetni(kunyeGirdisi(karar));

  useEffect(() => {
    let iptal = false;
    void plug.karar(karar.kimlik).then((r) => {
      if (iptal) return;
      if (r.ok) setMetin(r.deger.metin);
      else setHata(hataMetni(r.kod, r.p ?? {}));
    });
    return () => {
      iptal = true;
    };
  }, [plug, karar.kimlik]);

  const bolumler = useMemo(() => (metin ? ilgiliBolumler(metin, puan?.alinti ? [puan.alinti] : [], soru?.sozler ?? "") : []), [metin, puan?.alinti, soru?.sozler]);
  const bulunan = useMemo(() => {
    const t = bul.trim();
    if (!metin || !t) return null;
    return [...metin.matchAll(new RegExp(kacir(t), "giu"))].map((m) => ({ bas: m.index ?? 0, son: (m.index ?? 0) + m[0].length }));
  }, [metin, bul]);
  const isaretler = bulunan ?? bolumler;
  const sira = bulunan ? (bulunan.length ? bulSira % bulunan.length : 0) : bolumler.length ? bolumSira % bolumler.length : 0;

  useEffect(() => {
    govde.current?.querySelector<HTMLElement>("mark.su")?.scrollIntoView?.({ block: "center" });
  }, [sira, isaretler, metin]);

  useEffect(() => {
    const oku = () => {
      const s = window.getSelection?.();
      const kutu = govde.current;
      if (!s || !kutu || s.isCollapsed || !s.anchorNode || !s.focusNode || !kutu.contains(s.anchorNode) || !kutu.contains(s.focusNode)) setSecilen("");
      else setSecilen(s.toString());
    };
    document.addEventListener("selectionchange", oku);
    return () => document.removeEventListener("selectionchange", oku);
  }, []);

  /** What "Dilekçeye ekle" takes: the selected words, else the highlighted passage — always the stored words. */
  const eklenecek = (): string | null => {
    if (!metin) return null;
    if (secilen.trim()) {
      const y = birebirBul(metin, secilen);
      return y ? aynenAl(metin, y) : null;
    }
    const b = bolumler[bolumSira % Math.max(1, bolumler.length)];
    return !bulunan && b ? aynenAl(metin, b) : null;
  };
  const ekle = () => {
    const p = eklenecek();
    if (p) onAlinti?.(p);
    else setHata("Seçilen bölüm kararda aynen bulunamadı. Kararın metninden yeniden seçin.");
  };

  async function ozetle() {
    if (!ozet || !metin) return;
    setOzetDurum({ yukleniyor: true, cumle: "", hata: "" });
    const y = await emsalSor(ozet.oturum, { soru: ozetIstemi(soru?.soru ?? ""), acikBelge: { ad: kunye, metin: kararOzetiMetni(metin, `${soru?.soru ?? ""} ${soru?.sozler ?? ""}`) } }, ozet.bugun);
    const cumle = y.ok ? ozetiOku(y.metin) : "";
    setOzetDurum({ yukleniyor: false, cumle, hata: y.ok ? (cumle ? "" : "Asistan bir özet yazmadı. Yeniden deneyin.") : y.metin });
  }

  let govdeIcerik: ReactNode = metin;
  if (metin && isaretler.length) {
    const parcalar: ReactNode[] = [];
    let son = 0;
    isaretler.forEach((b, i) => {
      if (b.bas > son) parcalar.push(metin.slice(son, b.bas));
      parcalar.push(<mark key={i} className={i === sira ? "su" : undefined}>{metin.slice(b.bas, b.son)}</mark>);
      son = b.son;
    });
    parcalar.push(metin.slice(son));
    govdeIcerik = parcalar;
  }
  const hazir = metin !== null;
  const eklenebilir = hazir && (secilen.trim() !== "" || (!bulunan && bolumler.length > 0));

  return (
    <Pencere
      baslik={kunye}
      {...(soru?.soru ? { altBaslik: soru.soru } : {})}
      ikon="ictihat"
      boyut="XL"
      onKapat={onKapat}
      {...(onAlinti ? { alt: (
        <>
          <span className="small muted">{secilen.trim() ? "Seçtiğiniz bölüm eklenir." : bolumler.length ? "İşaretli bölüm eklenir; başka bir yer için metinden seçin." : "Eklemek istediğiniz bölümü metinden seçin."}</span>
          {ozet && onOzet ? <button type="button" className="btn" disabled={!hazir || ozetDurum.yukleniyor} onClick={() => void ozetle()}>{ozetDurum.yukleniyor ? "Özetleniyor…" : "Kendi cümlemle özetle"}</button> : null}
          <button type="button" className="btn primary" disabled={!eklenebilir} onMouseDown={(e) => e.preventDefault()} onClick={ekle}>Dilekçeye ekle</button>
        </>
      ) } : {})}
    >
      {hata ? <p className="err" role="alert">{hata}</p> : null}
      {!hazir && !hata ? <p className="small muted" role="status">Karar açılıyor…</p> : null}
      {hazir ? (
        <>
          {puan ? (
            <p className="small muted" role="note" aria-label="Puan">
              <strong>{`Puan ${puan.toplam} / 100 · ${YON_AD[puan.yon]}`}</strong>{` · ${PUAN_PARCALARI.map(([k, ad]) => `${ad} ${puan.parcalar[k]}/${RUBRIK[k]}`).join(" · ")}`}{puan.neden ? ` — ${puan.neden}` : ""} (Asistan’ın tahmini)
            </p>
          ) : null}
          <div className="ic-arac">
            <input className="input" aria-label="Metinde ara" placeholder="Metinde ara" value={bul} onChange={(e) => { setBul(e.target.value); setBulSira(0); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setBulSira((n) => n + (e.shiftKey ? -1 + (bulunan?.length ?? 1) : 1)); } }} />
            {bulunan ? (
              <>
                <span className="small muted" aria-label="Eşleşme sayısı">{`${bulunan.length ? sira + 1 : 0} / ${bulunan.length}`}</span>
                <button type="button" className="btn ghost sm" disabled={!bulunan.length} onClick={() => setBulSira((n) => n + 1)}>Sonraki</button>
              </>
            ) : (
              <>
                <span className="small muted">{bolumler.length ? `İlgili bölüm ${sira + 1} / ${bolumler.length}` : "İlgili bölüm işaretlenmedi"}</span>
                <button type="button" className="btn ghost sm" disabled={bolumler.length < 2} onClick={() => setBolumSira((n) => n + 1)}>Sonraki ilgili bölüm</button>
              </>
            )}
          </div>
          {ozetDurum.cumle || ozetDurum.hata ? (
            <div className="em-ozet" role="status">
              {ozetDurum.hata ? <p className="err small">{ozetDurum.hata}</p> : (
                <>
                  <p>{ozetDurum.cumle}</p>
                  <div className="em-bas">
                    <button type="button" className="btn sm primary" onMouseDown={(e) => e.preventDefault()} onClick={() => onOzet?.(ozetDurum.cumle)}>Özeti ekle</button>
                    <span className="small muted">Özet tırnak içinde değil, künyesiyle eklenir.</span>
                  </div>
                </>
              )}
            </div>
          ) : null}
          <div ref={govde} className="ic-metin" data-karar-metni="">{govdeIcerik}</div>
        </>
      ) : null}
    </Pencere>
  );
}
