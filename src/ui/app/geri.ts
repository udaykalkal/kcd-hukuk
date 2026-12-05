import { useEffect, useState, useSyncExternalStore, type MouseEvent } from "react";
import { belgeOku, kayitOku, YER_ADI, yerOku } from "./rota";

/**
 * "Back" goes to where the lawyer was. Each history entry keeps where it was reached from, so the answer survives a reload
 * and the browser's own Back and Forward. A page's tabs and filters are one page: leaving it by "Back" skips over them,
 * and the list that is returned to has its search, filters and scroll as they were. An address opened on its own has no
 * such trace, and each screen names a sensible parent instead.
 */
export interface Iz {
  /** The address that was left, as it stood (with its tab and filters). */
  adres: string;
  /** How many history entries back it is. */
  adim: number;
  /** Where that page itself was reached from. */
  once: Iz | null;
}

interface Durum {
  kcdIz?: Iz | null;
  kcdNo?: number;
}

const DERINLIK = 6;

/** One page for "Back": a document, a record, an open calculator, or a whole place with its tabs and filters. */
export function sayfaKimligi(adres: string): string {
  const yer = yerOku(adres);
  if (yer === "belgeler" || yer === "dosyalar" || yer === "muvekkiller") {
    const belge = belgeOku(adres);
    if (belge) return `belge:${belge}`;
    const kayit = kayitOku(adres);
    if (kayit) return `${kayit.tur}:${kayit.no.toUpperCase()}`;
  }
  if (yer === "hukuk") {
    const p = new URLSearchParams(adres.split("?")[1] ?? "");
    const modul = p.get("s") === "hesap" ? p.get("modul") : null;
    if (modul) return `hesap:${modul}`;
  }
  return yer;
}

/** The destination as a back link names it. */
export function hedefAdi(adres: string): string {
  const kimlik = sayfaKimligi(adres);
  if (kimlik.startsWith("belge:")) return "Belge";
  if (kimlik.startsWith("dosya:")) return kimlik.slice("dosya:".length);
  if (kimlik.startsWith("muvekkil:")) return "Müvekkil";
  return YER_ADI[yerOku(adres)];
}

const kisalt = (iz: Iz | null, kalan: number): Iz | null => (iz && kalan > 0 ? { ...iz, once: kisalt(iz.once, kalan - 1) } : null);

/** What a new history entry keeps, from the entry that was left and the address that is entered. */
export function sonrakiIz(onceki: { adres: string; iz: Iz | null }, yeni: string): Iz | null {
  const kimlik = sayfaKimligi(yeni);
  // a tab or a filter of the same page: one more entry between it and where the page was reached from
  if (kimlik === sayfaKimligi(onceki.adres)) return onceki.iz ? { ...onceki.iz, adim: onceki.iz.adim + 1 } : null;
  // a record, paper or calculator left by an ordinary link for the page it was opened from: that page keeps its own origin.
  // A whole place is never "closed" into where it came from: what is opened from it leads back to it
  if (onceki.iz && sayfaKimligi(onceki.adres).includes(":") && kimlik === sayfaKimligi(onceki.iz.adres)) {
    const once = onceki.iz.once;
    return once ? { ...once, adim: once.adim + onceki.iz.adim + 1 } : null;
  }
  return { adres: onceki.adres, adim: 1, once: kisalt(onceki.iz, DERINLIK) };
}

let kuruldu = false;
let simdiki: { adres: string; iz: Iz | null; no: number } = { adres: "", iz: null, no: 0 };
let sayac = 0;
const dinleyici = new Set<() => void>();
const kaydirma = new Map<number, number>();

const govde = (): HTMLElement | null => document.querySelector<HTMLElement>("main.view");
const durumOku = (): Durum => (history.state as Durum | null) ?? {};
const parca = (url: string): string => (url.includes("#") ? url.slice(url.indexOf("#")) : "");

function isaretle(iz: Iz | null, no: number): void {
  try {
    history.replaceState({ ...durumOku(), kcdIz: iz, kcdNo: no }, "");
  } catch {
    // Safari refuses after very many in a few seconds: the entry goes unnoted, the trace in hand still answers
  }
}

/** Takes the entry that is open as the known one (the first look, or an address put there without a `hashchange`). */
function tani(): void {
  const d = durumOku();
  if (d.kcdIz === undefined) {
    sayac += 1;
    isaretle(null, sayac);
    simdiki = { adres: location.hash, iz: null, no: sayac };
  } else {
    simdiki = { adres: location.hash, iz: d.kcdIz, no: d.kcdNo ?? 0 };
    sayac = Math.max(sayac, simdiki.no);
  }
}

/** The list that is returned to is scrolled to where it was, once it has drawn far enough. */
function kaydir(yer: number, deneme = 0): void {
  requestAnimationFrame(() => {
    const g = govde();
    if (!g) return;
    g.scrollTop = yer;
    if (Math.abs(g.scrollTop - yer) > 2 && deneme < 20) kaydir(yer, deneme + 1);
  });
}

function degisti(e: HashChangeEvent): void {
  const birakilan = parca(e.oldURL) || simdiki.adres;
  // the page that is left is still drawn: its scroll is read before anything moves
  const g = govde();
  if (g) kaydirma.set(simdiki.no, g.scrollTop);
  const d = durumOku();
  if (d.kcdIz === undefined) {
    const iz = sonrakiIz({ adres: birakilan, iz: simdiki.iz }, location.hash);
    sayac += 1;
    isaretle(iz, sayac);
    simdiki = { adres: location.hash, iz, no: sayac };
  } else {
    // an entry seen before: the browser's own Back or Forward, or ours
    const ayniSayfa = sayfaKimligi(birakilan) === sayfaKimligi(location.hash);
    simdiki = { adres: location.hash, iz: d.kcdIz, no: d.kcdNo ?? 0 };
    const yer = kaydirma.get(simdiki.no);
    if (!ayniSayfa && yer !== undefined) kaydir(yer);
  }
  for (const f of dinleyici) f();
}

/** Starts keeping the trace. It listens ahead of the screens (capture), so a screen drawn for the new address sees it. */
export function geriKur(): void {
  if (kuruldu || typeof window === "undefined") return;
  kuruldu = true;
  tani();
  window.addEventListener("hashchange", degisti, true);
}

const hafiza = new Map<string, unknown>();

/** A bit of a list's state that is not in its address (how far it was opened out), kept while the page lives so "Back" finds the same rows. */
export function useSayfaHafizasi<T>(ad: string, ilk: T): [T, (yeni: T) => void] {
  const [deger, setDeger] = useState<T>(() => (hafiza.has(ad) ? (hafiza.get(ad) as T) : ilk));
  return [deger, (yeni) => { hafiza.set(ad, yeni); setDeger(yeni); }];
}

function abone(f: () => void): () => void {
  dinleyici.add(f);
  return () => void dinleyici.delete(f);
}

export interface GeriBagi {
  /** Where the link points: where the lawyer came from, else the screen's own parent. */
  href: string;
  /** The destination's name. */
  ad: string;
  /** Whether the trace answered (false: the parent is used). */
  izli: boolean;
  /** Leaves the page the same way the link does (for a screen that closes itself). */
  git: () => void;
  onClick: (e: MouseEvent<HTMLElement>) => void;
}

/** A back link of a screen. `yedek` is the parent used when the page was opened on its own. */
export function useGeri(yedek: { href: string; ad: string }): GeriBagi {
  geriKur();
  const iz = useSyncExternalStore(abone, () => simdiki.iz);
  // an address that was put there without a `hashchange` before this screen was drawn
  useEffect(() => {
    if (simdiki.adres !== location.hash) {
      tani();
      for (const f of dinleyici) f();
    }
  }, []);
  return {
    href: iz ? iz.adres || "#bugun" : yedek.href,
    ad: iz ? hedefAdi(iz.adres) : yedek.ad,
    izli: iz !== null,
    git: () => {
      if (iz) history.go(-iz.adim);
      else location.hash = yedek.href;
    },
    onClick: (e) => {
      // a click that asks for a new tab is the browser's
      if (!iz || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      history.go(-iz.adim);
    },
  };
}

geriKur();
