import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ilgiliParagraflar } from "./ilgiliParagraf";
import type { AtifGirdisi, HukukiSoru, Yon } from "../../../alan/belge/sorgular";
import { atifMetni } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import type { IctihatPlug, KararOzeti } from "../../../servis/ictihat";
import { Anahtar, Kapsul, ListeKarti, ListeSatiri, Pencere } from "../../ds";
import { adayDurumu, type EmsalAday } from "./emsalDurum";
import { EmsalBul, kunyeGirdisi as girdi, type EmsalBaglami } from "./EmsalBul";
import { EmsalKarar } from "./EmsalKarar";
import { kaynakAdi } from "../../../servis/kaynakAdi";
/** The decision a button of the tab acts on. */
export type SecilenKarar = AtifGirdisi & { kimlik: string };

/** What a decision of the emsal work puts into the draft: a passage copied from its text, or the lawyer's summary sentence. */
export type EmsalEki = { alinti: string } | { ozet: string };

const gunMetni = (t: string): string => (/^\d{4}-\d{2}-\d{2}/.test(t) ? `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)}` : t);

/** What a result carries when it is dragged onto the paper. */
export const KARAR_SURUKLE = "application/x-kcd-karar";

/**
 * The İçtihat tab of the document window: it opens already searched (`ilkSorgu`: the selected words, else the question of the
 * draft), the lawyer refines the words, and each decision can be cited at the caret, quoted (a passage chosen from its text),
 * handed to the Agent, or dragged onto the paper. What was added is collected at the end of the draft when `kaynakca` is on.
 */
export function BelgeIctihat({
  plug,
  emsal,
  guclendir,
  ust,
  onEmsal,
  ilkSorgu,
  kaynakca,
  onKaynakca,
  onAtif,
  onAlinti,
  onAgent,
}: {
  plug: IctihatPlug;
  /** The emsal work (§4i A); null without a model key: the tab is then the search alone, with one line saying why. */
  emsal: EmsalBaglami | null;
  /** "Emsalle güçlendir" for the selected claim, drawn first. */
  guclendir?: ReactNode;
  /** The Atıf kontrolü of the draft, drawn under the emsal work. */
  ust?: ReactNode;
  /** A decision of the emsal work goes into the draft; false when nothing could be put in. */
  onEmsal: (k: SecilenKarar, ek: EmsalEki, soru: HukukiSoru | undefined, yon: Yon | undefined) => boolean;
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
  const [acik, setAcik] = useState<{ a: EmsalAday; soru: HukukiSoru } | null>(null);
  // a key that the model refuses turns the tab into the search alone for this open window
  const [anahtarYok, setAnahtarYok] = useState(false);
  const calisma = anahtarYok ? null : emsal;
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

  function kararAc(a: EmsalAday, soru: HukukiSoru) {
    if (emsal) adayDurumu(emsal.taslakId, a.k.kimlik, "incelendi");
    setAcik({ a, soru });
  }
  function emsalEkle(ek: EmsalEki) {
    if (!acik || !onEmsal(girdi(acik.a.k), ek, acik.soru, acik.a.puan?.yon)) return;
    if (emsal) adayDurumu(emsal.taslakId, acik.a.k.kimlik, "eklendi");
    setAcik(null);
  }

  return (
    <div className="bic">
      {guclendir}
      {calisma ? <EmsalBul
          plug={plug}
          baglam={calisma}
          onAc={kararAc}
          onAnahtarYok={() => setAnahtarYok(true)}
          eylem={(a) => (
            <>
              <button type="button" className="btn sm ghost" onClick={() => onAtif(girdi(a.k))}>Atıf ekle</button>
              <button type="button" className="btn sm ghost" onClick={() => setAlinti(girdi(a.k))}>Alıntıyla ekle</button>
            </>
          )}
        /> : <p className="small muted">Emsal bul için bir model anahtarı gerekir (Ayarlar › Asistan). Sözcükle arama çalışır.</p>}
      {ust}
      {calisma ? <h3 className="em-ara-b">Sözcükle ara</h3> : null}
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
                baslik={<><span className="ic-koken">{kaynakAdi(k.kaynak)}</span>{k.mahkeme || kaynakAdi(k.kaynak)}</>}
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
                      <button type="button" className="btn sm ghost" onClick={() => void agenteVer(g)}>Asistan’a ver</button>
                    </div>
                  </>
                }
              />
            );
          })}
        </ListeKarti>
      ) : null}
      {acik ? (
        <EmsalKarar
          plug={plug}
          karar={acik.a.k}
          soru={acik.soru}
          puan={acik.a.puan}
          ozet={calisma ? { oturum: calisma.oturum, bugun: calisma.bugun } : undefined}
          onKapat={() => setAcik(null)}
          onAlinti={(parca) => emsalEkle({ alinti: parca })}
          onOzet={(cumle) => emsalEkle({ ozet: cumle })}
        />
      ) : null}
      {alinti ? <AlintiPenceresi plug={plug} sorgu={q} karar={alinti} onKapat={() => setAlinti(null)} onEkle={(secilen) => { onAlinti(alinti, secilen); setAlinti(null); }} /> : null}
    </div>
  );
}

/** The decision's text in a sheet: the lawyer selects a passage and adds it. */
function AlintiPenceresi({ plug, karar, onKapat, onEkle, sorgu = "" }: { /** The search words: their paragraphs are set apart. */ sorgu?: string; plug: IctihatPlug; karar: SecilenKarar; onKapat: () => void; onEkle: (secilen: string) => void }) {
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
          <span className="small muted">Karardan eklemek istediğiniz kısmı seçin. Arama sözlerinizin geçtiği paragraflar işaretlidir.</span>
          <button type="button" className="btn primary" disabled={!secilen.trim()} onClick={() => onEkle(secilen)}>Seçili kısmı ekle</button>
        </>
      }
    >
      {hata ? <p className="err" role="alert">{hata}</p> : metin === null ? <p className="small muted" role="status">Karar açılıyor…</p> : <div ref={govde} className="ic-metin" data-karar-metni="">
        {ilgiliParagraflar(metin, sorgu).map((x, i) => (
          <Fragment key={i}>{i > 0 ? "\n" : ""}{x.ilgili ? <mark>{x.metin}</mark> : x.metin}</Fragment>
        ))}
      </div>}
    </Pencere>
  );
}
