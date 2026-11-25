import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AtifGirdisi } from "../../../alan/belge/sorgular";
import { atifMetni } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import type { IctihatPlug, KararOzeti } from "../../../servis/ictihat";
import { Anahtar, Kapsul, ListeKarti, ListeSatiri, Pencere } from "../../ds";

/** The decision a button of the tab acts on. */
export type SecilenKarar = AtifGirdisi & { kimlik: string };

const gunMetni = (t: string): string => (/^\d{4}-\d{2}-\d{2}/.test(t) ? `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)}` : t);
const girdi = (k: KararOzeti): SecilenKarar => ({ kimlik: k.kimlik, mahkeme: k.mahkeme, kaynak: k.kaynak, esas: k.esas, karar: k.karar, tarih: k.tarih });

/** What a result carries when it is dragged onto the paper. */
export const KARAR_SURUKLE = "application/x-kcd-karar";

/**
 * The İçtihat tab of the document window: it opens already searched (`ilkSorgu`: the selected words, else the question of the
 * draft), the lawyer refines the words, and each decision can be cited at the caret, quoted (a passage chosen from its text),
 * handed to the Agent, or dragged onto the paper. What was added is collected at the end of the draft when `kaynakca` is on.
 */
export function BelgeIctihat({
  plug,
  ilkSorgu,
  kaynakca,
  onKaynakca,
  onAtif,
  onAlinti,
  onAgent,
}: {
  plug: IctihatPlug;
  ilkSorgu: string;
  kaynakca: boolean;
  onKaynakca: (a: boolean) => void;
  onAtif: (k: SecilenKarar) => void;
  /** The chosen passage of the decision's text. */
  onAlinti: (k: SecilenKarar, secilen: string) => void;
  onAgent: (k: SecilenKarar, metin: string) => void;
}) {
  const [q, setQ] = useState(ilkSorgu);
  const [sonuc, setSonuc] = useState<KararOzeti[] | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  const [alinti, setAlinti] = useState<SecilenKarar | null>(null);
  const sira = useRef(0);

  async function ara(soru: string) {
    const bu = (sira.current += 1);
    if (!soru.trim()) {
      setSonuc(null);
      return;
    }
    setMesgul(true);
    setHata("");
    const r = await plug.ara({ q: soru, limit: 15 });
    if (bu !== sira.current) return;
    setMesgul(false);
    if (r.ok) setSonuc(r.deger);
    else setHata(r.kod === "ictihat_uyuyor" ? "Arama hazırlanıyor; birkaç saniye sonra yeniden arayın." : hataMetni(r.kod, r.p ?? {}));
  }
  useEffect(() => {
    void ara(ilkSorgu);
    // the opening search only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function agenteVer(k: SecilenKarar) {
    const r = await plug.karar(k.kimlik);
    if (!r.ok) {
      setHata(hataMetni(r.kod, r.p ?? {}));
      return;
    }
    onAgent(k, r.deger.metin);
  }

  return (
    <div className="bic">
      <form className="bic-ara" onSubmit={(e: FormEvent) => { e.preventDefault(); void ara(q); }}>
        <input className="input" type="search" aria-label="İçtihatta ara" placeholder="Karar ara" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" className="btn sm" disabled={mesgul || !q.trim()}>Ara</button>
      </form>
      <Anahtar etiket="Sona kaynakça ekle" aciklama="Eklenen kararlar taslağın sonunda “EMSAL KARARLAR” altında toplanır." acik={kaynakca} onDegis={onKaynakca} />
      {mesgul ? <p className="small muted" role="status">Aranıyor…</p> : null}
      {hata ? <p className="err" role="alert">{hata}</p> : null}
      {sonuc && sonuc.length === 0 && !mesgul && !hata ? <p className="small muted">Bu sözlerle karar bulunamadı.</p> : null}
      {sonuc && sonuc.length > 0 ? (
        <ListeKarti etiket="Kararlar" sinif="bic-liste">
          {sonuc.map((k) => {
            const g = girdi(k);
            return (
              <ListeSatiri
                key={k.kimlik}
                ton="gok"
                baslik={k.mahkeme || k.kaynak}
                alt={`${k.tarih ? `${gunMetni(k.tarih)} · ` : ""}E. ${k.esas}, K. ${k.karar}`}
                sag={k.puan !== undefined ? <Kapsul ton="gok" baslik="Aramanıza uyum">{k.puan}</Kapsul> : undefined}
                surukle={(e) => {
                  e.dataTransfer.setData(KARAR_SURUKLE, JSON.stringify(g));
                  e.dataTransfer.setData("text/plain", atifMetni(g));
                  e.dataTransfer.effectAllowed = "copy";
                }}
                ek={
                  <>
                    {k.parca ? <p className="bic-ozet">{k.parca}</p> : null}
                    <div className="bic-eylem">
                      <button type="button" className="btn sm" onClick={() => onAtif(g)}>Atıf ekle</button>
                      <button type="button" className="btn sm" onClick={() => setAlinti(g)}>Alıntıyla ekle</button>
                      <button type="button" className="btn sm ghost" onClick={() => void agenteVer(g)}>Agent'a ver</button>
                    </div>
                  </>
                }
              />
            );
          })}
        </ListeKarti>
      ) : null}
      {alinti ? <AlintiPenceresi plug={plug} karar={alinti} onKapat={() => setAlinti(null)} onEkle={(secilen) => { onAlinti(alinti, secilen); setAlinti(null); }} /> : null}
    </div>
  );
}

/** The decision's text in a sheet: the lawyer selects a passage and adds it. */
function AlintiPenceresi({ plug, karar, onKapat, onEkle }: { plug: IctihatPlug; karar: SecilenKarar; onKapat: () => void; onEkle: (secilen: string) => void }) {
  const [metin, setMetin] = useState<string | null>(null);
  const [hata, setHata] = useState("");
  const [secilen, setSecilen] = useState("");
  const govde = useRef<HTMLDivElement>(null);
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
  return (
    <Pencere
      baslik="Alıntıyla ekle"
      altBaslik={atifMetni(karar)}
      boyut="L"
      onKapat={onKapat}
      alt={
        <>
          <span className="small muted">Karardan eklemek istediğiniz kısmı seçin.</span>
          <button type="button" className="btn primary" disabled={!secilen.trim()} onClick={() => onEkle(secilen)}>Seçili kısmı ekle</button>
        </>
      }
    >
      {hata ? <p className="err" role="alert">{hata}</p> : metin === null ? <p className="small muted" role="status">Karar açılıyor…</p> : <div ref={govde} className="ic-metin" data-karar-metni="">{metin}</div>}
    </Pencere>
  );
}
