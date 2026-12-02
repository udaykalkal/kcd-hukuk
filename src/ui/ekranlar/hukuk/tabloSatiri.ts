import { gunleriYaz, vergiSatirAdi } from "../../../servis/resmiGirdi";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { gecerliSatir } from "./tabloDurumu";

/** One table on one line of the Resmî tablolar page. */
export interface TabloSatiri {
  ad: string;
  baslik: string;
  /** Has a value. A program-owned table always has. */
  var: boolean;
  salt: boolean;
  /** The current value; empty when there is none. */
  deger: string;
  /** The same value in parts, a name and its figure, for the screen to set the figure apart. */
  parcalar: { ad: string; b: string }[];
  /** "yürürlük 01.01.2026", "güncel olarak işaretli 24.11.2026" or "güncel olarak işaretlenmedi"; empty when there is no value. */
  tarih: string;
  /** The value is entered but not marked current (a quiet note). */
  isaretsiz: boolean;
}

const gunOku = (z: string): string => /^\d{2}\.\d{2}\.\d{4}/.exec(z)?.[0] ?? "";

export function tabloSatiri(t: TabloGorunumu, bugunIso: string): TabloSatiri {
  const temel = { ad: t.tanim.ad, baslik: t.tanim.baslik, salt: t.tanim.salt === true };
  if (temel.salt) return { ...temel, var: true, deger: "Programın kendi verisi", parcalar: [], tarih: "", isaretsiz: false };
  if (t.satirlar.length === 0) return { ...temel, var: false, deger: "", parcalar: [], tarih: "", isaretsiz: false };
  if (t.tanim.tur === "oran") {
    const s = gecerliSatir(t, bugunIso);
    if (!s) return { ...temel, var:false, deger:"", parcalar:[], tarih:"Henüz yürürlükte kayıt yok", isaretsiz:false };
    const isaret = t.tanim.birim === "endeks" ? "" : "%";
    return { ...temel, var: true, deger: `${isaret}${s?.b ?? ""}`, parcalar: [{ ad: "", b: `${isaret}${s?.b ?? ""}` }], tarih: `yürürlük ${s?.goster ?? ""}`, isaretsiz: false };
  }
  const parcalar = t.satirlar.map((s) => ({ ad: gunleriYaz(s.a), b: `${t.tanim.degerler?.find((v) => v.ad === vergiSatirAdi(t.tanim.ad, s.a))?.tur === "yuzde" ? "%" : ""}${s.b}` }));
  const deger = parcalar.map((p) => `${p.ad} ${p.b}`).join(" · ");
  const gun = gunOku(t.elle?.z ?? "");
  return { ...temel, var: true, deger, parcalar, tarih: gun ? `güncel olarak işaretli ${gun}` : "güncel olarak işaretlenmedi", isaretsiz: !gun };
}

/** The tables as lines, the ones with no value first (the office has to enter them); program-owned tables last. */
export function tabloSatirlari(g: readonly TabloGorunumu[], bugunIso: string): TabloSatiri[] {
  const sira = (s: TabloSatiri): number => (s.salt ? 2 : s.var ? 1 : 0);
  return g.map((t) => tabloSatiri(t, bugunIso)).map((s, i) => ({ s, i })).sort((a, b) => sira(a.s) - sira(b.s) || a.i - b.i).map((x) => x.s);
}
