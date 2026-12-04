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
  type Eslesme,
  type Gecmis,
  type Hiza,
  type Isaret,
  type Paragraf,
  type Secim,
} from "../../../alan/belge/sorgular";
import { ParagrafYan, SablonSatiri } from "./BelgeParagraf";
import { KARAR_SURUKLE } from "./BelgeIctihat";
import { SecimBalon, SecimKarti } from "./SecimAgent";
import { balonYeri, type BalonYeri } from "./secimBalonYeri";
import { KagitAraclari } from "./KagitAraclari";
import { BulCubugu } from "./BulCubugu";
import { beforeInputIsle, disaridanEkle as disaridanEkleIsle, kopyalaIsle, secilenMetin as secilenMetinIsle, secimiDegistir as secimiDegistirIsle, yapistirIsle, type KagitBaglami } from "./kagitGirdi";
import { ayniParagraflar, domdanOku, numaralariYaz, secimOku, secimYaz, yerKutulari, type Kutu } from "./kagitDom";
import { ayniSecim, idUretici, imlec, yeniAdim, type KagitIslemleri, type KagitOzellikleri, type Sonuc } from "./kagitYardim";

export type { KagitIslemleri } from "./kagitYardim";

/**
 * The paper as one continuous editable page with the formatting toolbar above it. The DOM of the page is not drawn from state
 * on each keystroke (the caret would jump): typing is read back from it, and it is drawn again only when the paragraphs change
 * by something other than typing (a toolbar command, Enter, paste, undo, or the draft changing from outside).
 */
export function KagitEditor({
  taslakId,
  paragraflar,
  duzenlenebilir,
  modelli,
  onDegis,
  onOdak,
  odakIste,
  islemRef,
  onKararBirak,
  sablon,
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
  const sarmaRef = useRef<HTMLDivElement>(null);
  const [cubukAcik, setCubukAcik] = useState(false);
  const [cubukYeri, setCubukYeri] = useState<BalonYeri | null>(null);
  const [bulAcik, setBulAcik] = useState(false);
  const [bulunan, setBulunan] = useState<Eslesme | null>(null);
  const [bulKutulari, setBulKutulari] = useState<Kutu[]>([]);
  const [, yenile] = useReducer((n: number) => n + 1, 0);

  // the latest props for the listeners that are attached once
  const son = useRef({ duzenlenebilir, onDegis, onOdak });
  son.current = { duzenlenebilir, onDegis, onOdak };

  /** Draws the paragraphs on the page and puts the selection back. */
  function ciz(par: readonly Paragraf[], s: Secim | null) {
    const kok = kokRef.current;
    if (!kok) return;
    kok.innerHTML = htmlOlustur(par, { bosluk: true, onek: `bw-${taslakId}-`, varsayilanHiza: true });
    numaralariYaz(kok);
    if (s) secimYaz(kok, s);
  }

  useLayoutEffect(() => {
    ciz(parRef.current, null);
    // only when the page is first made
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  /** The bubble hangs just under the selected words and stays inside the paper (`balonYeri`). */
  function cubukKonumla(kok: HTMLElement) {
    const sarma = sarmaRef.current;
    const sel = window.getSelection();
    if (!sarma || !sel || typeof sel.getRangeAt !== "function" || sel.rangeCount === 0 || sel.isCollapsed) return;
    const r = sel.getRangeAt(0).getBoundingClientRect?.();
    if (!r || !kok.contains(sel.anchorNode)) return;
    setCubukYeri(balonYeri(r, sarma.getBoundingClientRect(), kok.getBoundingClientRect()));
  }

  /** The paragraph's handle and Ctrl+J: the whole paragraph is selected and the same bubble opens over it. */
  function paragrafiDuzelt(id: string | null) {
    const kok = kokRef.current;
    const i = id === null ? 0 : parRef.current.findIndex((p) => p.id === id);
    const p = parRef.current[i];
    if (!kok || !p || p.metin.trim() === "") return;
    const s: Secim = { bas: { p: i, o: 0 }, son: { p: i, o: p.metin.length } };
    secimYaz(kok, s);
    sonSecim.current = s;
    setSecim(s);
    setCubukAcik(true);
    cubukKonumla(kok);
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
    // the paragraph the lawyer was taken to is marked for a moment
    blok.classList.add("target");
    const unut = window.setTimeout(() => blok.classList.remove("target"), 2600);
    if (odakIste.odakla) {
      kok.focus({ preventScroll: true });
      const s = imlec(i, (blok.textContent ?? "").length);
      secimYaz(kok, s);
      sonSecim.current = s;
      setSecim(s);
      setYanId(odakIste.id);
    }
    return () => {
      window.clearTimeout(unut);
      blok.classList.remove("target");
    };
    // only when a new request arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [odakIste?.n]);

  // the place "Bul" shows is brought into view and marked over the page; the page's own selection stays where the lawyer types
  useLayoutEffect(() => {
    const kok = kokRef.current;
    const sarma = sarmaRef.current;
    if (!kok || !sarma || !bulunan) { setBulKutulari([]); return; }
    (kok.children[bulunan.p] as HTMLElement | undefined)?.scrollIntoView?.({ block: "nearest" });
    setBulKutulari(yerKutulari(kok, sarma, bulunan));
  }, [bulunan, paragraflar]);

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
    else numaralariYaz(kok);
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

  function bulKapat() {
    setBulAcik(false);
    setBulunan(null);
    kokRef.current?.focus({ preventScroll: true });
  }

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
    else if (k === "h" || k === "f" || kod === "KeyH" || kod === "KeyF") eylem(() => setBulAcik(true));
    else if ((k === "j" || kod === "KeyJ") && modelli && secimAgent && !secimAgent.durum.akis) eylem(() => paragrafiDuzelt(yanId ?? parRef.current[0]?.id ?? null));
  }

  const kopyala = (e: ReactClipboardEvent<HTMLElement>, kes: boolean) => kopyalaIsle(baglam, e, kes);
  const yapistirOlay = (e: ReactClipboardEvent<HTMLElement>) => yapistirIsle(baglam, e);

  const p0 = secim ? paragraflar[secim.bas.p] : undefined;
  const isaret = secim ? isaretDurumu(paragraflar, secim) : { k: false, i: false, a: false };
  const hiza = p0?.hiza ?? (secim ? (rolHizalari(paragraflar)[secim.bas.p] ?? "sol") : "sol");
  const secimKarti = secimAgent && (secimAgent.durum.akis || secimAgent.durum.hata || secimAgent.durum.red || secimAgent.durum.oneri) ? <SecimKarti durum={secimAgent.durum} islem={secimAgent.islem} /> : null;
  const panelGerekli = Boolean(secimKarti);
  useEffect(() => {
    if (panelGerekli && asistanAlani !== undefined) onAsistan?.();
  }, [panelGerekli]);
  return (
    <div className="bw-kab" onKeyDown={(e) => { if (e.key === "Escape" && secimAgent) { setCubukAcik(false); if (secimAgent.durum.oneri || secimAgent.durum.hata || secimAgent.durum.red) secimAgent.islem.vazgec(); } }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) { setYanId(null); setCubukAcik(false); son.current.onOdak(null); } }}>
      {duzenlenebilir ? (
        <KagitAraclari g={{ p0, isaret, hiza, gerilebilir: gecmis.current.geri.length > 0, yinelenebilir: gecmis.current.ileri.length > 0, uygula, isaretDegistir, hizala, geri, ileri, bulAcik, bul: () => (bulAcik ? bulKapat() : setBulAcik(true)) }} />
      ) : null}
      {duzenlenebilir && bulAcik ? (
        <BulCubugu paragraflar={paragraflar} onGoster={setBulunan} onKapat={bulKapat} onDegistir={(par, s) => degistir(par, s, `dis-${yeniAdim()}`)} />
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
        {bulKutulari.map((k, i) => <span key={i} className="bw-bul-yer" aria-hidden="true" style={k} />)}
        {duzenlenebilir && yanSira >= 0 ? (
          <div ref={yanRef} className="bw-yan" role="toolbar" aria-label="Paragraf işlemleri">
            <ParagrafYan
              sira={yanSira}
              adet={paragraflar.length}
              modelli={modelli}
              mesgul={Boolean(secimAgent?.durum.akis)}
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
              onDuzelt={() => paragrafiDuzelt(yanId)}
            />
          </div>
        ) : null}
        {secimAgent && duzenlenebilir && modelli && cubukAcik && secim && !secimBosMu(secimDuzelt(paragraflar, secim)) && !secimAgent.durum.akis && !secimAgent.durum.oneri && !secimAgent.durum.hata && !secimAgent.durum.red ? (
          <SecimBalon
            konum={cubukYeri}
            gecmis={secimAgent.durum.gecmis}
            belgeSayisi={secimAgent.durum.belgeSayisi ?? 0}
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
      {asistanAlani && secimKarti ? createPortal(secimKarti, asistanAlani) : null}
    </div>
  );
}