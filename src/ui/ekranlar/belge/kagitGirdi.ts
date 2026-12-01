import type { ClipboardEvent as ReactClipboardEvent } from "react";
import {
  duzMetindenParagraflar,
  enter,
  geriSil,
  htmlOku,
  htmlOlustur,
  ileriSil,
  metinEkle,
  secimBosMu,
  secimDegistirilmis,
  secimDuzelt,
  secimParagraflari,
  sil,
  yapistir,
  type BicimliParagraf,
  type Paragraf,
  type Secim,
} from "../../../alan/belge/sorgular";
import { secimOku } from "./kagitDom";
import { idUretici, imlec, yeniAdim, type Sonuc } from "./kagitYardim";

/** What the paper's edit functions need of the editor: its refs and its own change functions (all read at the moment of use). */
export interface KagitBaglami {
  kokRef: { current: HTMLElement | null };
  parRef: { current: Paragraf[] };
  sonSecim: { current: Secim | null };
  son: { current: { duzenlenebilir: boolean } };
  secimAl(): Secim | null;
  degistir(yeni: Paragraf[], s: Secim | null, grup: string): void;
  uygula(f: (par: Paragraf[], s: Secim) => Sonuc | null, grup?: string): void;
  geri(): void;
  ileri(): void;
}

export function disaridanEkle(b: KagitBaglami, gelen: readonly BicimliParagraf[], secenek: { hedef?: Secim; nokta?: { x: number; y: number }; bosluk?: boolean; secimSonrasi?: boolean; sonra?: (par: Paragraf[], yeniId: () => string) => Paragraf[] } = {}): boolean {
  const nokta = secenek.nokta;
  const kok = b.kokRef.current;
  if (!kok || !b.son.current.duzenlenebilir || gelen.length === 0) return false;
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
      if (oku) b.sonSecim.current = oku;
    }
  }
  const par = b.parRef.current;
  const sonP = par.length - 1;
  let s = secenek.hedef ?? b.secimAl() ?? imlec(sonP, (par[sonP]?.metin ?? "").length);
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
  const adim = yeniAdim();
  b.degistir(secenek.sonra ? secenek.sonra(r.par, yeniId) : r.par, r.secim, `dis-${adim}`);
  return true;
}

export function secimiDegistir(b: KagitBaglami, s: Secim, yeni: string): Secim | null {
  if (!b.son.current.duzenlenebilir) return null;
  const par = b.parRef.current;
  const d = secimDuzelt(par, s);
  const r = secimDegistirilmis(par, d, yeni, idUretici(par));
  const adim = yeniAdim();
  b.degistir(r.par, r.secim, `dis-${adim}`);
  return { bas: d.bas, son: r.secim.son };
}

export function secilenMetin(b: KagitBaglami): string {
  const s = b.secimAl();
  if (!s || secimBosMu(secimDuzelt(b.parRef.current, s))) return "";
  return secimParagraflari(b.parRef.current, s).map((p) => p.metin).join(" ");
}

export function beforeInputIsle(b: KagitBaglami, e: InputEvent) {
  if (!b.son.current.duzenlenebilir) {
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
    if (tur === "historyUndo") b.geri();
    else b.ileri();
    return;
  }
  const s = b.secimAl();
  if (!s) return;
  const par = b.parRef.current;
  const bos = secimBosMu(secimDuzelt(par, s));
  const yap = (r: Sonuc | null, grup = "yapi"): boolean => {
    if (!r) return false;
    e.preventDefault();
    b.degistir(r.par, r.secim, grup);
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

export function kopyalaIsle(b: KagitBaglami, e: ReactClipboardEvent<HTMLElement>, kes: boolean) {
  const s = b.secimAl();
  if (!s || secimBosMu(secimDuzelt(b.parRef.current, s))) return;
  const parca = secimParagraflari(b.parRef.current, s);
  e.clipboardData.setData("text/html", htmlOlustur(parca, { kimlik: false }));
  e.clipboardData.setData("text/plain", parca.map((p) => p.metin).join("\n"));
  e.preventDefault();
  if (kes && b.son.current.duzenlenebilir) b.uygula((par, sec) => sil(par, sec), "yapi");
}


export function yapistirIsle(b: KagitBaglami, e: ReactClipboardEvent<HTMLElement>) {
  e.preventDefault();
  if (!b.son.current.duzenlenebilir) return;
  const html = e.clipboardData.getData("text/html");
  let gelen = html ? htmlOku(html) : [];
  if (gelen.length === 0) gelen = duzMetindenParagraflar(e.clipboardData.getData("text/plain"));
  if (gelen.every((p) => p.metin === "")) return;
  b.uygula((par, s) => yapistir(par, s, gelen, idUretici(par)), "yapi");
}

