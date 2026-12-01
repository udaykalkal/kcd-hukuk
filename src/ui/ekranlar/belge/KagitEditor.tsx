import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useReducer, useRef, useState, type ClipboardEvent as ReactClipboardEvent, type KeyboardEvent as ReactKeyboardEvent, type MutableRefObject, type ReactNode } from "react";
import {
  bicimiTemizle,
  duzMetindenParagraflar,
  enter,
  geriAl,
  geriSil,
  gecmisBos,
  gecmiseEkle,
  girintiUygula,
  hizaUygula,
  htmlOku,
  htmlOlustur,
  ileriSil,
  isaretDurumu,
  isaretUygula,
  listeUygula,
  metinEkle,
  rolHizalari,
  rolUygula,
  secimBosMu,
  secimDegistirilmis,
  secimDuzelt,
  secimMetni,
  secimParagraflari,
  sil,
  yapistir,
  yinele,
  type Anlik,
  type BicimliParagraf,
  type Gecmis,
  type Hiza,
  type Isaret,
  type Oneri,
  type Paragraf,
  type Secim,
} from "../../../alan/belge/sorgular";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { AgentKarti, ParagrafYan, SablonSatiri, type AgentAkisi, type AgentIslemleri } from "./BelgeParagraf";
import { KARAR_SURUKLE } from "./BelgeIctihat";
import { SecimCubugu, SecimKarti, type SecimDurum, type SecimIslemleri } from "./SecimAgent";
import { ayniParagraflar, domdanOku, secimOku, secimYaz } from "./kagitDom";

type Sonuc = { par: Paragraf[]; secim: Secim };

const STILLER: readonly (readonly [Paragraf["rol"], string])[] = [
  ["baslik", "Başlık"],
  ["bolum", "Bölüm başlığı"],
  ["govde", "Gövde"],
  ["madde", "Madde"],
  ["ek", "Ek"],
  ["imza", "İmza"],
];

/** What the pages around the paper (the Agent, the İçtihat tab) may do to it: put paragraphs in, take the last one back. */
export interface KagitIslemleri {
  /**
   * Puts paragraphs where the caret is: they replace the selected words when there are some, else go in at the caret,
   * else (the paper was never touched) at its end. `nokta` is a drop point on the screen: the caret goes there first.
   * One undo step. False when the paper cannot be edited.
   */
  ekle(par: readonly BicimliParagraf[], secenek?: { hedef?: Secim; nokta?: { x: number; y: number }; /** A single inline piece gets a space before it when the caret follows a word. */ bosluk?: boolean; /** Selected words stay: the piece goes in after them instead of replacing them. */ secimSonrasi?: boolean; sonra?: (par: Paragraf[], yeniId: () => string) => Paragraf[] }): boolean;
  geriAl(): void;
  /** The words selected in the paper now (or last), "" when none. */
  secilen(): string;
  hedef(): Secim;
  /** Puts `yeni` over exactly these words (one undo step); the words' new place, null when the paper cannot be edited. */
  secimiDegistir(s: Secim, yeni: string): Secim | null;
  /** The text of the paragraph that holds the caret (or last held it). */
  imlecMetni(): string;
}

let kimlikSayaci = 0;
let adimSayaci = 0;
/** A paragraph id nobody used in this paper (ids of removed paragraphs are not handed out again in this session). */
function idUretici(par: readonly Paragraf[]): () => string {
  const kullanilan = new Set(par.map((p) => p.id));
  return () => {
    let id = "";
    do {
      kimlikSayaci += 1;
      id = `e${kimlikSayaci}`;
    } while (kullanilan.has(id));
    kullanilan.add(id);
    return id;
  };
}

const imlec = (p: number, o: number): Secim => ({ bas: { p, o }, son: { p, o } });
const ayniSecim = (a: Secim | null, b: Secim | null): boolean => a === b || (!!a && !!b && a.bas.p === b.bas.p && a.bas.o === b.bas.o && a.son.p === b.son.p && a.son.o === b.son.o);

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
}: {
  taslakId: string;
  paragraflar: readonly Paragraf[];
  oneri: Oneri | undefined;
  duzenlenebilir: boolean;
  modelli: boolean;
  /** The paragraph the Agent is rewriting now, and how far it is. */
  akisId: string | null;
  akis: AgentAkisi | null;
  hata: { id: string; metin: string } | null;
  islem: AgentIslemleri;
  /** The paragraphs after an edit made here. */
  onDegis(par: Paragraf[]): void;
  /** The paragraph that holds the caret (null when the paper lost focus). */
  onOdak(id: string | null): void;
  /** Asks the paper to show a paragraph (and put the caret in it when `odakla`). */
  odakIste: { id: string; odakla: boolean; n: number } | null;
  /** Filled with the paper's own commands for the panels beside it. */
  islemRef?: MutableRefObject<KagitIslemleri | null>;
  /** A decision dragged from the İçtihat tab was dropped on the paper at this point. */
  onKararBirak?: ((veri: string, nokta: { x: number; y: number }) => void) | undefined;
  /** The person's last Agent instructions, newest first. */
  talimatGecmisi?: readonly string[];
  /** For a draft that came from a şablon: how far it has left it; null when the check is not shown. */
  sablon?: { sapma: number; donuldu: boolean; notlar: { yer: string; mevcut: string }[]; onDuzelt(): void; onGeriAl(): void } | null;
  /** More of the Agent bar, drawn under the paragraph's own Agent card. */
  ek?: ReactNode;
  asistanAlani?: HTMLElement | null | undefined;
  onAsistan?(): void;
  /** The Agent over selected words: its state and commands (absent without a model). */
  secimAgent?: { durum: SecimDurum; islem: SecimIslemleri } | undefined;
}) {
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

  function disaridanEkle(gelen: readonly BicimliParagraf[], secenek: { hedef?: Secim; nokta?: { x: number; y: number }; bosluk?: boolean; secimSonrasi?: boolean; sonra?: (par: Paragraf[], yeniId: () => string) => Paragraf[] } = {}): boolean {
    const nokta = secenek.nokta;
    const kok = kokRef.current;
    if (!kok || !son.current.duzenlenebilir || gelen.length === 0) return false;
    if (nokta) {
      const d = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null };
      const yer = d.caretPositionFromPoint?.(nokta.x, nokta.y);
      let aralik: Range | null = null;
      if (yer) {
        aralik = document.createRange();
        aralik.setStart(yer.offsetNode, yer.offset);
      } else aralik = d.caretRangeFromPoint?.(nokta.x, nokta.y) ?? null;
      if (aralik && kok.contains(aralik.startContainer)) {
        aralik.collapse(true);
        const s = window.getSelection();
        s?.removeAllRanges();
        s?.addRange(aralik);
        const oku = secimOku(kok);
        if (oku) sonSecim.current = oku;
      }
    }
    const par = parRef.current;
    const sonP = par.length - 1;
    let s = secenek.hedef ?? secimAl() ?? imlec(sonP, (par[sonP]?.metin ?? "").length);
    if (secenek.secimSonrasi) {
      const geride = s.bas.p > s.son.p || (s.bas.p === s.son.p && s.bas.o > s.son.o);
      const son = geride ? s.bas : s.son;
      s = { bas: son, son };
    }
    const yeniId = idUretici(par);
    const onceki = par[s.bas.p]?.metin.slice(Math.max(s.bas.o - 1, 0), s.bas.o) ?? "";
    const ilk = gelen[0];
    const girenler = secenek.bosluk && gelen.length === 1 && ilk && secimBosMu(secimDuzelt(par, s)) && onceki !== "" && !/\s/.test(onceki) ? [{ ...ilk, metin: ` ${ilk.metin}` }] : gelen;
    const r = yapistir(par, s, girenler, yeniId);
    adimSayaci += 1;
    degistir(secenek.sonra ? secenek.sonra(r.par, yeniId) : r.par, r.secim, `dis-${adimSayaci}`);
    return true;
  }
  function secimiDegistir(s: Secim, yeni: string): Secim | null {
    if (!son.current.duzenlenebilir) return null;
    const par = parRef.current;
    const d = secimDuzelt(par, s);
    const r = secimDegistirilmis(par, d, yeni, idUretici(par));
    adimSayaci += 1;
    degistir(r.par, r.secim, `dis-${adimSayaci}`);
    return { bas: d.bas, son: r.secim.son };
  }
  function secilenMetin(): string {
    const s = secimAl();
    if (!s || secimBosMu(secimDuzelt(parRef.current, s))) return "";
    return secimParagraflari(parRef.current, s).map((p) => p.metin).join(" ");
  }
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

  function beforeInput(e: InputEvent) {
    if (!son.current.duzenlenebilir) {
      e.preventDefault();
      return;
    }
    const tur = e.inputType;
    if (tur.startsWith("format") || tur === "insertFromPaste" || tur === "insertFromDrop" || tur === "insertFromYank" || tur === "deleteByDrag") {
      e.preventDefault();
      return;
    }
    if (tur === "historyUndo" || tur === "historyRedo") {
      e.preventDefault();
      if (tur === "historyUndo") geri();
      else ileri();
      return;
    }
    const s = secimAl();
    if (!s) return;
    const par = parRef.current;
    const bos = secimBosMu(secimDuzelt(par, s));
    const yap = (r: Sonuc | null, grup = "yapi"): boolean => {
      if (!r) return false;
      e.preventDefault();
      degistir(r.par, r.secim, grup);
      return true;
    };
    if (tur === "insertParagraph") {
      yap(enter(par, s, idUretici(par)()));
    } else if (tur === "insertLineBreak") {
      yap(metinEkle(par, s, "\n"));
    } else if (tur === "deleteContentBackward" || tur === "deleteWordBackward" || tur === "deleteSoftLineBackward" || tur === "deleteHardLineBackward") {
      const r = geriSil(par, s);
      // inside the text of one paragraph the browser deletes by itself; a range and a paragraph's start are ours
      if (!bos || s.bas.o === 0) {
        if (!yap(r) && s.bas.o === 0) e.preventDefault();
      }
    } else if (tur === "deleteContentForward" || tur === "deleteWordForward") {
      yap(ileriSil(par, s));
    } else if (tur === "deleteByCut") {
      if (!bos) yap(sil(par, s));
    } else if (tur === "insertText" && !bos && e.data) {
      yap(metinEkle(par, s, e.data));
    }
  }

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

  function kopyala(e: ReactClipboardEvent<HTMLElement>, kes: boolean) {
    const s = secimAl();
    if (!s || secimBosMu(secimDuzelt(parRef.current, s))) return;
    const parca = secimParagraflari(parRef.current, s);
    e.clipboardData.setData("text/html", htmlOlustur(parca, { kimlik: false }));
    e.clipboardData.setData("text/plain", parca.map((p) => p.metin).join("\n"));
    e.preventDefault();
    if (kes && duzenlenebilir) uygula((par, sec) => sil(par, sec), "yapi");
  }

  function yapistirOlay(e: ReactClipboardEvent<HTMLElement>) {
    e.preventDefault();
    if (!duzenlenebilir) return;
    const html = e.clipboardData.getData("text/html");
    let gelen = html ? htmlOku(html) : [];
    if (gelen.length === 0) gelen = duzMetindenParagraflar(e.clipboardData.getData("text/plain"));
    if (gelen.every((p) => p.metin === "")) return;
    uygula((par, s) => yapistir(par, s, gelen, idUretici(par)), "yapi");
  }

  const p0 = secim ? paragraflar[secim.bas.p] : undefined;
  const isaret = secim ? isaretDurumu(paragraflar, secim) : { k: false, i: false, a: false };
  const hiza = p0?.hiza ?? (secim ? (rolHizalari(paragraflar)[secim.bas.p] ?? "sol") : "sol");
  const dugme = (ad: string, ikon: IkonAd, tikla: () => void, basili?: boolean, kapali?: boolean, kisayol?: string) => (
    <button
      key={ad}
      type="button"
      className="btn ghost sm bw-ab"
      aria-label={ad}
      title={kisayol ? `${ad} (${kisayol})` : ad}
      {...(basili === undefined ? {} : { "aria-pressed": basili })}
      disabled={kapali}
      onMouseDown={(e) => e.preventDefault()}
      onClick={tikla}
    >
      <Ikon ad={ikon} />
    </button>
  );
  const harf = (ad: string, kisayol: string, sinif: string, a: Isaret, yazi: string) => (
    <button key={ad} type="button" className="btn ghost sm bw-ab" aria-label={ad} title={`${ad} (${kisayol})`} aria-pressed={isaret[a]} onMouseDown={(e) => e.preventDefault()} onClick={() => isaretDegistir(a)}>
      <span className={sinif} aria-hidden="true">{yazi}</span>
    </button>
  );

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
        <div className="bw-arac" role="toolbar" aria-label="Biçim araçları">
          <select
            className="select bw-stil"
            aria-label="Stil"
            title="Paragraf stili"
            value={p0?.rol ?? "govde"}
            onChange={(e) => uygula((par, s) => ({ par: rolUygula(par, s, e.target.value as Paragraf["rol"]), secim: s }))}
          >
            {STILLER.some(([k]) => k === (p0?.rol ?? "govde")) ? null : <option value={p0?.rol}>Taraf</option>}
            {STILLER.map(([k, ad]) => (
              <option key={k} value={k}>{ad}</option>
            ))}
          </select>
          <span className="bw-grup" role="group" aria-label="Yazı biçimi">
            {harf("Kalın", "Ctrl+B", "bw-k", "k", "K")}
            {harf("İtalik", "Ctrl+I", "bw-i", "i", "İ")}
            {harf("Altı çizili", "Ctrl+U", "bw-a", "a", "A")}
          </span>
          <span className="bw-grup" role="group" aria-label="Listeler">
            {dugme("Madde işaretli liste", "listBul", () => uygula((par, s) => ({ par: listeUygula(par, s, "madde"), secim: s })), p0?.liste === "madde")}
            {dugme("Numaralı liste", "listNum", () => uygula((par, s) => ({ par: listeUygula(par, s, "numara"), secim: s })), p0?.liste === "numara")}
            {dugme("Girintiyi azalt", "indentOut", () => uygula((par, s) => ({ par: girintiUygula(par, s, -1), secim: s })), undefined, (p0?.girinti ?? 0) === 0)}
            {dugme("Girintiyi artır", "indentIn", () => uygula((par, s) => ({ par: girintiUygula(par, s, 1), secim: s })), undefined, (p0?.girinti ?? 0) >= 3)}
          </span>
          <span className="bw-grup" role="group" aria-label="Hizalama">
            {dugme("Sola hizala", "alignL", () => hizala("sol"), hiza === "sol")}
            {dugme("Ortala", "alignC", () => hizala("orta"), hiza === "orta")}
            {dugme("Sağa hizala", "alignR", () => hizala("sag"), hiza === "sag")}
            {dugme("İki yana yasla", "alignJ", () => hizala("iki"), hiza === "iki")}
          </span>
          <span className="bw-grup" role="group" aria-label="Geri al">
            {dugme("Geri al", "undo", geri, undefined, gecmis.current.geri.length === 0, "Ctrl+Z")}
            {dugme("Yinele", "redo", ileri, undefined, gecmis.current.ileri.length === 0, "Ctrl+Shift+Z")}
            {dugme("Biçimi temizle", "clearFormat", () => uygula((par, s) => ({ par: bicimiTemizle(par, s), secim: s })))}
          </span>
        </div>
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
        <div
          className="bw-dock"
          data-acik={dockAcik ? "acik" : "kapali"}
          onKeyDown={(e) => {
            if (e.key === "Escape" && dockAcik) { e.stopPropagation(); setDockAcik(false); }
          }}
        >
          <div className="bw-dock-bas">
            <span className="bw-dock-tut" aria-hidden="true" />
            <button type="button" className="btn ghost sm bw-dock-dugme" aria-expanded={dockAcik} aria-label={dockAcik ? "Agent bölümünü kapat" : "Agent bölümünü aç"} onMouseDown={(e) => e.preventDefault()} onClick={() => setDockAcik((a) => !a)}>
              <Ikon ad="spark" sm /><span>Agent</span>
            </button>
            {dockAcik ? <button type="button" className="btn ghost icon sm bw-dock-x" aria-label="Kapat" onClick={() => setDockAcik(false)}>×</button> : null}
          </div>
          <div className="bw-dock-ic">
            {kart}
      {ek}
          </div>
        </div>
      ) : null}
    </div>
  );
}
