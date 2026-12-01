import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useReducer, useRef, useState, type ClipboardEvent as ReactClipboardEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  gecmisBos,
  gecmiseEkle,
  geriAl,
  hizaUygula,
  htmlOlustur,
  isaretDurumu,
  isaretUygula,
  rolHizalari,
  secimBosMu,
  secimDuzelt,
  secimMetni,
  yinele,
  type Anlik,
  type Gecmis,
  type Hiza,
  type Isaret,
  type Paragraf,
  type Secim,
} from "../../../alan/belge/sorgular";
import { AgentKarti, ParagrafYan, SablonSatiri } from "./BelgeParagraf";
import { KARAR_SURUKLE } from "./BelgeIctihat";
import { SecimCubugu, SecimKarti } from "./SecimAgent";
import { KagitAraclari } from "./KagitAraclari";
import { KagitDock } from "./KagitDock";
import { beforeInputIsle, disaridanEkle as disaridanEkleIsle, kopyalaIsle, secilenMetin as secilenMetinIsle, secimiDegistir as secimiDegistirIsle, yapistirIsle, type KagitBaglami } from "./kagitGirdi";
import { ayniParagraflar, domdanOku, secimOku, secimYaz } from "./kagitDom";
import { ayniSecim, idUretici, imlec, type KagitIslemleri, type KagitOzellikleri, type Sonuc } from "./kagitYardim";

export type { KagitIslemleri } from "./kagitYardim";

/**
 * The paper as one continuous editable page with the formatting toolbar above it. The DOM of the page is not drawn from state
 * on each keystroke (the caret would jump): typing is read back from it, and it is drawn again only when the paragraphs change
 * by something other than typing (a toolbar command, Enter, paste, undo, or the draft changing from outside).
 */
export function KagitEditor({
  taslakId,
  paragraflar,
  oneri,
  duzenlenebilir,
  modelli,
  akisId,
  akis,
  hata,
  islem,
  onDegis,
  onOdak,
  odakIste,
  islemRef,
  onKararBirak,
  talimatGecmisi,
  sablon,
  ek,
  asistanAlani,
  onAsistan,
  secimAgent,
}: KagitOzellikleri) {
  const kokRef = useRef<HTMLElement>(null);
  const yanRef = useRef<HTMLDivElement>(null);
  const parRef = useRef<Paragraf[]>(paragraflar as Paragraf[]);
  const gecmis = useRef<Gecmis<Paragraf>>(gecmisBos());
  const sonSecim = useRef<Secim | null>(null);
  const [secim, setSecim] = useState<Secim | null>(null);
  const [yanId, setYanId] = useState<string | null>(null);
  const [soru, setSoru] = useState<string | null>(null);
  const sarmaRef = useRef<HTMLDivElement>(null);
  const [cubukAcik, setCubukAcik] = useState(false);
  const [cubukYeri, setCubukYeri] = useState<{ top: number; left: number } | null>(null);
  const [, yenile] = useReducer((n: number) => n + 1, 0);

  // the latest props for the listeners that are attached once
  const son = useRef({ duzenlenebilir, onDegis, onOdak, oneri });
  son.current = { duzenlenebilir, onDegis, onOdak, oneri };

  function hedefIsaretle() {
    const kok = kokRef.current;
    if (!kok) return;
    const o = son.current.oneri;
    const hedef = o && o.model !== undefined ? o.paragrafId : null;
    for (const b of Array.from(kok.children)) b.classList.toggle("target", hedef !== null && b.getAttribute("data-id") === hedef);
  }

  /** Draws the paragraphs on the page and puts the selection back. */
  function ciz(par: readonly Paragraf[], s: Secim | null) {
    const kok = kokRef.current;
    if (!kok) return;
    kok.innerHTML = htmlOlustur(par, { bosluk: true, onek: `bw-${taslakId}-`, varsayilanHiza: true });
    hedefIsaretle();
    if (s) secimYaz(kok, s);
  }

  useLayoutEffect(() => {
    ciz(parRef.current, null);
    // only when the page is first made
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(hedefIsaretle, [oneri]);

  // a change that did not come from here: the Agent's proposal applied, a version restored, a field filled, a quotation added
  useEffect(() => {
    if (paragraflar === parRef.current) return;
    gecmis.current = gecmiseEkle(gecmis.current, { par: parRef.current, secim: sonSecim.current }, "dis", Date.now());
    parRef.current = paragraflar as Paragraf[];
    const kok = kokRef.current;
    const odakta = !!kok && document.activeElement === kok && sonSecim.current !== null;
    ciz(paragraflar, odakta && sonSecim.current ? secimDuzelt(paragraflar, sonSecim.current) : null);
    yenile();
    // `ciz` only reads refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paragraflar]);

  /** The bar hangs just under the selected words, inside the paper's column. */
  function cubukKonumla(kok: HTMLElement) {
    const sarma = sarmaRef.current;
    const sel = window.getSelection();
    if (!sarma || !sel || typeof sel.getRangeAt !== "function" || sel.rangeCount === 0 || sel.isCollapsed) return;
    const r = sel.getRangeAt(0).getBoundingClientRect?.();
    const k = sarma.getBoundingClientRect();
    if (!r || !kok.contains(sel.anchorNode)) return;
    setCubukYeri({ top: Math.max(r.bottom - k.top + 8, 0), left: Math.min(Math.max(r.left - k.left, 0), Math.max(k.width - 580, 0)) });
  }

  useEffect(() => {
    const dinle = () => {
      const kok = kokRef.current;
      if (!kok) return;
      const s = secimOku(kok);
      if (!s) return;
      sonSecim.current = s;
      setSecim((o) => (ayniSecim(o, s) ? o : s));
      setCubukAcik(!secimBosMu(secimDuzelt(parRef.current, s)));
      cubukKonumla(kok);
      const id = parRef.current[s.son.p]?.id ?? null;
      setYanId(id);
      son.current.onOdak(id);
    };
    document.addEventListener("selectionchange", dinle);
    return () => document.removeEventListener("selectionchange", dinle);
  }, []);

  // the handle sits at the top of the paragraph that holds the caret
  const yanSira = yanId === null ? -1 : paragraflar.findIndex((p) => p.id === yanId);
  useLayoutEffect(() => {
    const kok = kokRef.current;
    const blok = kok?.children[yanSira] as HTMLElement | undefined;
    if (yanRef.current && blok) yanRef.current.style.top = `${blok.offsetTop}px`;
  }, [yanSira, paragraflar, secim]);

  useEffect(() => {
    if (!odakIste) return;
    const kok = kokRef.current;
    if (!kok) return;
    const i = Array.from(kok.children).findIndex((b) => b.getAttribute("data-id") === odakIste.id);
    const blok = kok.children[i];
    if (!blok) return;
    blok.scrollIntoView?.({ block: "center" });
    if (odakIste.odakla) {
      kok.focus({ preventScroll: true });
      const s = imlec(i, (blok.textContent ?? "").length);
      secimYaz(kok, s);
      sonSecim.current = s;
      setSecim(s);
      setYanId(odakIste.id);
    }
    // only when a new request arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [odakIste?.n]);

  /** The selection to work on: the live one when it is in the paper, else the last one that was. */
  function secimAl(): Secim | null {
    const kok = kokRef.current;
    return (kok ? secimOku(kok) : null) ?? sonSecim.current;
  }

  /** Records, stores and draws a changed list of paragraphs, and puts the selection where the change leaves it. */
  function degistir(yeni: Paragraf[], s: Secim | null, grup: string) {
    const onceki = parRef.current;
    if (ayniParagraflar(yeni, onceki)) return;
    gecmis.current = gecmiseEkle(gecmis.current, { par: onceki, secim: sonSecim.current }, grup, Date.now());
    parRef.current = yeni;
    son.current.onDegis(yeni);
    kokRef.current?.focus({ preventScroll: true });
    ciz(yeni, s);
    sonSecim.current = s;
    setSecim(s);
    yenile();
  }

  function uygula(f: (par: Paragraf[], s: Secim) => Sonuc | null, grup = "bicim") {
    if (!son.current.duzenlenebilir) return;
    const s = secimAl();
    if (!s) return;
    const r = f(parRef.current, s);
    if (r) degistir(r.par, r.secim, grup);
  }

  function anlikUygula(a: Anlik<Paragraf>) {
    parRef.current = a.par as Paragraf[];
    son.current.onDegis(parRef.current);
    kokRef.current?.focus({ preventScroll: true });
    const s = a.secim ? secimDuzelt(a.par, a.secim) : null;
    ciz(a.par, s);
    sonSecim.current = s;
    setSecim(s);
    yenile();
  }
  function geri() {
    const r = geriAl(gecmis.current, { par: parRef.current, secim: sonSecim.current });
    if (!r) return;
    gecmis.current = r.g;
    anlikUygula(r.anlik);
  }
  function ileri() {
    const r = yinele(gecmis.current, { par: parRef.current, secim: sonSecim.current });
    if (!r) return;
    gecmis.current = r.g;
    anlikUygula(r.anlik);
  }

  const baglam: KagitBaglami = { kokRef, parRef, sonSecim, son, secimAl, degistir, uygula, geri, ileri };
  const disaridanEkle: KagitIslemleri["ekle"] = (gelen, secenek) => disaridanEkleIsle(baglam, gelen, secenek);
  const secimiDegistir = (s: Secim, yeni: string): Secim | null => secimiDegistirIsle(baglam, s, yeni);
  const secilenMetin = (): string => secilenMetinIsle(baglam);
  if (islemRef) islemRef.current = { ekle: disaridanEkle, geriAl: geri, hedef: () => secimAl() ?? imlec(parRef.current.length - 1, parRef.current.at(-1)?.metin.length ?? 0), secilen: secilenMetin, secimiDegistir, imlecMetni: () => parRef.current[(secimAl() ?? imlec(0, 0)).son.p]?.metin ?? "" };

  const isaretDegistir = (a: Isaret) => uygula((par, s) => ({ par: isaretUygula(par, s, a), secim: s }));
  const hizala = (h: Hiza) => uygula((par, s) => ({ par: hizaUygula(par, s, h), secim: s }));

  // typing: the browser changed the text of a paragraph; read it back without drawing the page again
  function girdi() {
    const kok = kokRef.current;
    if (!kok || !son.current.duzenlenebilir) return;
    const { par, duzelt } = domdanOku(kok, parRef.current, idUretici(parRef.current));
    if (ayniParagraflar(par, parRef.current)) return;
    gecmis.current = gecmiseEkle(gecmis.current, { par: parRef.current, secim: sonSecim.current }, "yaz", Date.now());
    parRef.current = par;
    son.current.onDegis(par);
    if (duzelt) ciz(par, secimOku(kok));
    yenile();
  }

  const beforeInput = (e: InputEvent) => beforeInputIsle(baglam, e);

  // the native listener is attached once; it always calls the latest closure
  const beforeInputRef = useRef(beforeInput);
  beforeInputRef.current = beforeInput;
  useEffect(() => {
    const kok = kokRef.current;
    if (!kok) return;
    const f = (e: Event) => beforeInputRef.current(e as InputEvent);
    kok.addEventListener("beforeinput", f);
    return () => kok.removeEventListener("beforeinput", f);
  }, []);

  function tus(e: ReactKeyboardEvent<HTMLElement>) {
    if (!duzenlenebilir || !(e.metaKey || e.ctrlKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    const kod = e.code;
    const eylem = (f: () => void) => {
      e.preventDefault();
      f();
    };
    if (k === "b" || kod === "KeyB") eylem(() => isaretDegistir("k"));
    else if (k === "i" || k === "ı" || kod === "KeyI") eylem(() => isaretDegistir("i"));
    else if (k === "u" || kod === "KeyU") eylem(() => isaretDegistir("a"));
    else if (k === "z" || kod === "KeyZ") eylem(e.shiftKey ? ileri : geri);
    else if (k === "y" || kod === "KeyY") eylem(ileri);
    else if ((k === "j" || kod === "KeyJ") && modelli && akis === null) eylem(() => setSoru(yanId ?? parRef.current[0]?.id ?? null));
  }

  const kopyala = (e: ReactClipboardEvent<HTMLElement>, kes: boolean) => kopyalaIsle(baglam, e, kes);
  const yapistirOlay = (e: ReactClipboardEvent<HTMLElement>) => yapistirIsle(baglam, e);

  const p0 = secim ? paragraflar[secim.bas.p] : undefined;
  const isaret = secim ? isaretDurumu(paragraflar, secim) : { k: false, i: false, a: false };
  const hiza = p0?.hiza ?? (secim ? (rolHizalari(paragraflar)[secim.bas.p] ?? "sol") : "sol");
  const hedef = oneri && oneri.model !== undefined ? oneri : null;
  const kartId = soru ?? akisId ?? hata?.id ?? hedef?.paragrafId ?? null;
  const kartSira = kartId === null ? -1 : paragraflar.findIndex((p) => p.id === kartId);
  const kartParagraf = kartSira >= 0 ? paragraflar[kartSira] : undefined;

  const kartGorunur = kartId !== null && !!kartParagraf && (soru !== null || !!akis || !!hata || !!hedef);
  const dockVar = kartGorunur || !!ek;
  const [dockAcik, setDockAcik] = useState(false);
  // every draft starts with the dock closed; only the button or a proposal opens it, never a resize
  useEffect(() => {
    setDockAcik(false);
  }, [taslakId]);
  useEffect(() => {
    if (kartGorunur) setDockAcik(true);
  }, [kartGorunur, kartId]);

  const kart = kartId !== null && kartParagraf && (soru !== null || akis || hata || hedef) ? (
        <AgentKarti
          key={`${taslakId}-${kartId}`}
          id={kartId}
          gecmis={talimatGecmisi ?? []}
          ozet={`Paragraf ${kartSira + 1}: ${kartParagraf.metin.slice(0, 50)}${kartParagraf.metin.length > 50 ? "…" : ""}`}
          soruAcik={soru === kartId}
          akis={akisId === kartId ? akis : null}
          hata={hata?.id === kartId ? hata.metin : ""}
          oneri={hedef?.paragrafId === kartId ? hedef : null}
          islem={islem}
          onSoruKapat={() => setSoru(null)}
        />
      ) : null;
  const secimKarti = secimAgent && (secimAgent.durum.akis || secimAgent.durum.hata || secimAgent.durum.oneri) ? <SecimKarti durum={secimAgent.durum} islem={secimAgent.islem} /> : null;
  const panelGerekli = kartGorunur || Boolean(secimKarti);
  useEffect(() => {
    if (panelGerekli && asistanAlani !== undefined) onAsistan?.();
  }, [panelGerekli, kartId]);
  return (
    <div className="bw-kab" onKeyDown={(e) => { if (e.key === "Escape" && secimAgent) { setCubukAcik(false); if (secimAgent.durum.oneri || secimAgent.durum.hata) secimAgent.islem.vazgec(); } }} data-dock={dockVar ? (dockAcik ? "acik" : "kapali") : "yok"} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) { setYanId(null); setCubukAcik(false); son.current.onOdak(null); } }}>
      {duzenlenebilir ? (
        <KagitAraclari g={{ p0, isaret, hiza, gerilebilir: gecmis.current.geri.length > 0, yinelenebilir: gecmis.current.ileri.length > 0, uygula, isaretDegistir, hizala, geri, ileri }} />
      ) : null}
      <div className="bw-kaydir">
      <div className="bw-sarma" ref={sarmaRef}>
        <article
          ref={kokRef}
          className="paper serif bw-kagit"
          aria-label="Belge metni"
          lang="tr"
          {...(duzenlenebilir ? { role: "textbox", "aria-multiline": true } : {})}
          contentEditable={duzenlenebilir}
          suppressContentEditableWarning
          spellCheck={duzenlenebilir}
          onInput={girdi}
          onKeyDown={tus}
          onCopy={(e) => kopyala(e, false)}
          onCut={(e) => kopyala(e, true)}
          onPaste={yapistirOlay}
          onDragOver={(e) => { if (onKararBirak && e.dataTransfer.types.includes(KARAR_SURUKLE)) e.preventDefault(); }}
          onDrop={(e) => {
            e.preventDefault();
            const veri = e.dataTransfer.getData(KARAR_SURUKLE);
            if (veri && onKararBirak) onKararBirak(veri, { x: e.clientX, y: e.clientY });
          }}
        />
        {duzenlenebilir && yanSira >= 0 ? (
          <div ref={yanRef} className="bw-yan" role="toolbar" aria-label="Paragraf işlemleri">
            <ParagrafYan
              sira={yanSira}
              adet={paragraflar.length}
              modelli={modelli}
              agentMesgul={akis !== null}
              onTasi={(yon) => {
                const par = [...parRef.current];
                const a = par[yanSira];
                const b = par[yanSira + yon];
                if (!a || !b) return;
                par[yanSira] = b;
                par[yanSira + yon] = a;
                degistir(par, imlec(yanSira + yon, 0), "yapi");
              }}
              onSil={() => {
                if (parRef.current.length <= 1) return;
                const par = parRef.current.filter((_, i) => i !== yanSira);
                degistir(par, imlec(Math.min(yanSira, par.length - 1), 0), "yapi");
              }}
              onAgent={() => setSoru(yanId)}
            />
          </div>
        ) : null}
        {secimAgent && duzenlenebilir && modelli && cubukAcik && secim && !secimBosMu(secimDuzelt(paragraflar, secim)) && !secimAgent.durum.akis && !secimAgent.durum.oneri && !secimAgent.durum.hata ? (
          <SecimCubugu
            konum={cubukYeri}
            gecmis={secimAgent.durum.gecmis}
            onIste={(talimat, adet, tumBelge) => {
              const s = secimAl();
              const eski = s ? secimMetni(parRef.current, s) : "";
              if (s && eski) secimAgent.islem.iste(secimDuzelt(parRef.current, s), eski, talimat, adet, tumBelge);
            }}
          />
        ) : null}
      </div>
      {sablon ? <SablonSatiri sapma={sablon.sapma} donuldu={sablon.donuldu} notlar={sablon.notlar} onDuzelt={sablon.onDuzelt} onGeriAl={sablon.onGeriAl} /> : null}
      {asistanAlani === undefined ? secimKarti : null}
      </div>
      {asistanAlani && (kart || secimKarti) ? createPortal(<>{kart}{secimKarti}</>, asistanAlani) : null}
      {asistanAlani === undefined && dockVar ? (
        <KagitDock dockAcik={dockAcik} setDockAcik={setDockAcik} kart={kart} ek={ek} />
      ) : null}
    </div>
  );
}