import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ilgiliParagraflar } from "./ilgiliParagraf";
import type { AtifGirdisi, HukukiSoru, Yon } from "../../../alan/belge/sorgular";
import { atifMetni } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import { basarisizNotu, type IctihatPlug, type KararOzeti } from "../../../servis/ictihat";
import { BekleSatiri, Bekle, ListeKarti, ListeSatiri, Pencere } from "../../ds";
import { AcilirMenu, MenuOgesi } from "../ortak/AcilirMenu";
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
  kaynakSatiri,
  secimVar,
  taslakId,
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
  /** The one line before anything is read: where the search starts from. */
  kaynakSatiri: string;
  /** Text is selected in the paper (with a found decision it lets "Emsalle güçlendir" show). */
  secimVar: boolean;
  taslakId: string;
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
  // "Sona kaynakça ekle" is asked at the moment a decision is added, once per draft (never a standing switch)
  type Bekleyen = { tur: "atif"; k: SecilenKarar };
  const [bekleyen, setBekleyen] = useState<Bekleyen | null>(null);
  const [kararVerildi, setKararVerildi] = useState(false);
  // "Emsalle güçlendir" is drawn when it can act (words selected AND a decision found) and then stays while its work is open
  const [guclendirGorunur, setGuclendirGorunur] = useState(false);
  useEffect(() => {
    if (secimVar && sonuc && sonuc.length > 0) setGuclendirGorunur(true);
  }, [secimVar, sonuc]);
  const anahtar = `kcd2:kaynakcaSoruldu:${taslakId}`;
  const soruldu = (): boolean => { try { return sessionStorage.getItem(anahtar) === "1"; } catch { return false; } };
  const sorRu = (b: Bekleyen): boolean => { if (soruldu()) return false; setBekleyen(b); return true; };
  function kaynakcaSec(evet: boolean) {
    try { sessionStorage.setItem(anahtar, "1"); } catch { /* storage may be unavailable */ }
    onKaynakca(evet);
    setKararVerildi(true);
  }
  // runs with the fresh props, after the choice has been stored
  useEffect(() => {
    if (!kararVerildi || !bekleyen) return;
    const b = bekleyen;
    setBekleyen(null);
    setKararVerildi(false);
    onAtif(b.k);

    // the stored action runs once, when the choice was made
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kararVerildi]);
  const atifEkle = (k: SecilenKarar) => { if (!sorRu({ tur: "atif", k })) onAtif(k); };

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
  // nothing is searched on opening: the field offers the selected words (or stays empty) and waits for "Ara" / Enter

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
    if (!acik) return;
    if (!onEmsal(girdi(acik.a.k), ek, acik.soru, acik.a.puan?.yon)) return;
    if (emsal) adayDurumu(emsal.taslakId, acik.a.k.kimlik, "eklendi");
    setAcik(null);
  }

  return (
    <div className="bic">
      {guclendirGorunur ? guclendir : null}
      {calisma ? <EmsalBul
          bilgi={kaynakSatiri}
          plug={plug}
          baglam={calisma}
          onAc={kararAc}
          onAnahtarYok={() => setAnahtarYok(true)}
          eylem={(a) => (
            <>
              <button type="button" className="btn sm ghost" onClick={() => atifEkle(girdi(a.k))}>Atıf ekle</button>
              <button type="button" className="btn sm ghost" onClick={() => setAlinti(girdi(a.k))}>Alıntıyla ekle</button>
            </>
          )}
        /> : <p className="small muted">{kaynakSatiri} · Emsal bul için bir model anahtarı gerekir (Ayarlar › Asistan). Sözcükle arama çalışır.</p>}
      {ust}
      {calisma ? <h3 className="em-ara-b">Sözcükle ara</h3> : null}
      <form className="bic-ara" onSubmit={(e: FormEvent) => { e.preventDefault(); void ara(q); }}>
        <input className="input" type="search" aria-label="İçtihatta ara" placeholder="Karar ara" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" className="btn sm" disabled={mesgul || !q.trim()}>Ara</button>
      </form>
      {bekleyen ? (
        <p className="small bic-sor" role="group" aria-label="Kaynakça">
          Eklenen kararlar taslağın sonunda “Emsal kararlar” altında da toplansın mı?{" "}
          <button type="button" className="btn link" onClick={() => kaynakcaSec(true)}>Evet</button>{" "}
          <button type="button" className="btn link" onClick={() => kaynakcaSec(false)}>Hayır</button>
        </p>
      ) : null}
      <Bekle mesgul={mesgul} sinif="small muted" metin="Aranıyor…" />
      {hata ? <p className="err" role="alert">{hata}</p> : null}
      {sonuc && basarisizNotu(sonuc) ? <p className="small muted" role="status">{basarisizNotu(sonuc)}</p> : null}
      {sonuc && sonuc.length === 0 && !mesgul && !hata ? <p className="small muted">Bu sözlerle karar bulunamadı.</p> : null}
      {sonuc && sonuc.length > 0 ? (
        <ListeKarti etiket="Kararlar" sinif="bic-liste">
          {sonuc.map((k) => {
            const g = girdi(k);
            return (
              <ListeSatiri
                key={k.kimlik}
                ton="tas"
                sinif="ls-serit-yok"
                baslik={`${k.mahkeme || kaynakAdi(k.kaynak)} · E. ${k.esas}, K. ${k.karar}`}
                alt={[k.tarih ? gunMetni(k.tarih) : "", k.parca].filter(Boolean).join(" · ")}
                surukle={(e) => {
                  e.dataTransfer.setData(KARAR_SURUKLE, JSON.stringify(g));
                  e.dataTransfer.setData("text/plain", atifMetni(g));
                  e.dataTransfer.effectAllowed = "copy";
                }}
                eylemler={
                  <AcilirMenu etiket="Belgeye ekle" sinif="btn link" baslik="Belgeye ekle">
                    {(kapat) => (
                      <>
                        <MenuOgesi ikon="ictihat" onClick={() => { kapat(); atifEkle(g); }}>Atıf ekle</MenuOgesi>
                        <MenuOgesi ikon="ictihat" onClick={() => { kapat(); setAlinti(g); }}>Alıntıyla ekle</MenuOgesi>
                        <MenuOgesi ikon="spark" onClick={() => { kapat(); void agenteVer(g); }}>Asistan’a ver</MenuOgesi>
                      </>
                    )}
                  </AcilirMenu>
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
      {hata ? <p className="err" role="alert">{hata}</p> : metin === null ? <BekleSatiri sinif="small muted" metin="Karar açılıyor…" /> : <div ref={govde} className="ic-metin" data-karar-metni="">
        {ilgiliParagraflar(metin, sorgu).map((x, i) => (
          <Fragment key={i}>{i > 0 ? "\n" : ""}{x.ilgili ? <mark>{x.metin}</mark> : x.metin}</Fragment>
        ))}
      </div>}
    </Pencere>
  );
}
