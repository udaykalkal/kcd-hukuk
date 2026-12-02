/** Device preferences: looks and the last settings page. */

export type Tema = "acik" | "koyu" | "sistem";
/** The colour family of the whole app (release 2.21): six looks. Klasik mavi is the base look; the removed Gökyüzü reads as Klasik mavi. */
export type Palet = "klasik" | "grafit" | "lagun" | "zumrut" | "alacakaranlik" | "pudra";
export const PALETLER: readonly { id: Palet; ad: string }[] = [
  { id: "klasik", ad: "Klasik mavi" },
  { id: "grafit", ad: "Grafit" },
  { id: "lagun", ad: "Lagün" },
  { id: "zumrut", ad: "Zümrüt" },
  { id: "alacakaranlik", ad: "Alacakaranlık" },
  { id: "pudra", ad: "Pudra" },
];
export type AyarSayfa = "ben" | "ofis" | "asistan" | "veri";
export interface Tercih {
  tema: Tema;
  palet: Palet;
  ozelRenk?: string;
  kilit: number;
  sayfa: AyarSayfa;
  /** The signed-in email. Empty until a profile opens the office. */
  kisi: string;
}

export const VARSAYILAN: Tercih = {
  tema: "acik",
  palet: "klasik",
  kilit: 15,
  sayfa: "ben",
  kisi: "",
};

const TERCIH = "kcd2:tercihler";

const TEMALAR: readonly Tema[] = ["acik", "koyu", "sistem"];
const SAYFALAR: readonly AyarSayfa[] = ["ben", "ofis", "asistan", "veri"];
/** The page ids of the earlier Ayarlar, so a stored choice or an old address still opens the right group. */
const ESKI_SAYFA: Readonly<Record<string, AyarSayfa>> = { baglanti: "veri", yonetim: "veri", buro: "ofis", takvim: "ofis" };

/** A page id as stored or written in an address, old ones included; null when it is none. */
export function sayfaOku(deger: unknown): AyarSayfa | null {
  if (typeof deger !== "string") return null;
  return (SAYFALAR as readonly string[]).includes(deger) ? (deger as AyarSayfa) : (ESKI_SAYFA[deger] ?? null);
}
const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function eposta(deger: unknown): string | null {
  if (typeof deger !== "string") return null;
  const id = deger.trim().toLocaleLowerCase("tr");
  return EPOSTA.test(id) ? id : null;
}

function biri<T extends string>(liste: readonly T[], deger: unknown, yedek: T): T {
  return typeof deger === "string" && (liste as readonly string[]).includes(deger) ? (deger as T) : yedek;
}

export function tercihOkuMetin(metin: string | null): Tercih {
  if (!metin) return { ...VARSAYILAN };
  try {
    const o = JSON.parse(metin) as Record<string, unknown>;
    const kilit = o.kilit;
    return {
      tema: biri(TEMALAR, o.tema, VARSAYILAN.tema),
      palet: biri(PALETLER.map((p) => p.id), o.palet === "gokyuzu" ? "klasik" : o.palet, VARSAYILAN.palet),
      ...(typeof o.ozelRenk === "string" && /^#[0-9a-f]{6}$/i.test(o.ozelRenk) ? { ozelRenk: o.ozelRenk } : {}),
      kilit: typeof kilit === "number" && Number.isInteger(kilit) && kilit >= 1 && kilit <= 240 ? kilit : VARSAYILAN.kilit,
      sayfa: sayfaOku(o.sayfa) ?? VARSAYILAN.sayfa,
      kisi: eposta(o.kisi) ?? "",
    };
  } catch {
    return { ...VARSAYILAN };
  }
}

interface Depo {
  getItem(anahtar: string): string | null;
  setItem(anahtar: string, deger: string): void;
  removeItem(anahtar: string): void;
}

function depo(): Depo | null {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function tercihYukle(): Tercih {
  const d = depo();
  if (!d) return { ...VARSAYILAN };
  try {
    return tercihOkuMetin(d.getItem(TERCIH));
  } catch {
    return { ...VARSAYILAN };
  }
}

export function tercihKaydet(tercih: Tercih): void {
  const d = depo();
  if (!d) return;
  try {
    d.setItem(TERCIH, JSON.stringify(tercih));
  } catch {
    /* a full or blocked store leaves the choice for this session only */
  }
}
