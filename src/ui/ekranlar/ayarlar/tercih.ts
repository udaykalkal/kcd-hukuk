import { red, tamam, type Sonuc } from "../../../cekirdek/yanit";

/** Device preferences. Profiles mirror the office rows until that file is written. */

export type Tema = "acik" | "koyu" | "sistem";
/** The colour family of the whole app, built only from Apple's system colours. Gökyüzü is the base look. */
export type Palet = "gokyuzu" | "lagun" | "zumrut" | "alacakaranlik";
export const PALETLER: readonly { id: Palet; ad: string; not: string }[] = [
  { id: "gokyuzu", ad: "Gökyüzü", not: "Mavi ana renk, klasik Apple görünümü" },
  { id: "lagun", ad: "Lagün", not: "Turkuaz ana renk, ferah ve sakin" },
  { id: "zumrut", ad: "Zümrüt", not: "Yeşil ana renk, doğal tonlar" },
  { id: "alacakaranlik", ad: "Alacakaranlık", not: "İndigo ana renk, koyu modda en iyisi" },
];
export type AyarSayfa = "ben" | "buro" | "asistan" | "takvim" | "veri" | "yonetim";
/** How this computer opens. `sor` shows the choice again. */
export type Giris = "sor" | "agentsiz" | "anahtar" | "claude" | "deneme";
export type Hat = "ofis" | "deneme";

export interface Tercih {
  tema: Tema;
  palet: Palet;
  kilit: number;
  sayfa: AyarSayfa;
  /** The provider name the person chose. Any name, not a fixed list. */
  saglayici: string;
  giris: Giris;
  /** The signed-in email. Empty until a profile opens the office. */
  kisi: string;
}

export interface ApiSatiri {
  saglayici: string;
  anahtar: string;
  hat: Hat;
}

export interface Profil {
  id: string;
  sifre: string;
  apiler: ApiSatiri[];
}

export const VARSAYILAN: Tercih = {
  tema: "acik",
  palet: "gokyuzu",
  kilit: 15,
  sayfa: "ben",
  saglayici: "claude",
  giris: "sor",
  kisi: "",
};

const TERCIH = "kcd2:tercihler";
const ANAHTAR = "kcd2:yz";
const PROFILLER = "kcd2:profiller";

const TEMALAR: readonly Tema[] = ["acik", "koyu", "sistem"];
const SAYFALAR: readonly AyarSayfa[] = ["ben", "buro", "asistan", "takvim", "veri", "yonetim"];
/** The page ids of the earlier Ayarlar, so a stored choice or an old address still opens the right group. */
const ESKI_SAYFA: Readonly<Record<string, AyarSayfa>> = { baglanti: "veri" };

/** A group id as stored or written in an address, old ones included; null when it is none. */
export function sayfaOku(deger: unknown): AyarSayfa | null {
  if (typeof deger !== "string") return null;
  return (SAYFALAR as readonly string[]).includes(deger) ? (deger as AyarSayfa) : (ESKI_SAYFA[deger] ?? null);
}
const GIRISLER: readonly Giris[] = ["sor", "agentsiz", "anahtar", "claude", "deneme"];
const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function saglayiciAdi(deger: unknown): string | null {
  if (typeof deger !== "string") return null;
  const ad = deger.trim().replace(/\s+/g, " ");
  if (ad.length < 1 || ad.length > 40) return null;
  return ad;
}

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
      palet: biri(PALETLER.map((p) => p.id), o.palet, VARSAYILAN.palet),
      kilit: typeof kilit === "number" && Number.isInteger(kilit) && kilit >= 1 && kilit <= 240 ? kilit : VARSAYILAN.kilit,
      sayfa: sayfaOku(o.sayfa) ?? VARSAYILAN.sayfa,
      saglayici: saglayiciAdi(o.saglayici) ?? VARSAYILAN.saglayici,
      giris: biri(GIRISLER, o.giris, VARSAYILAN.giris),
      kisi: eposta(o.kisi) ?? "",
    };
  } catch {
    return { ...VARSAYILAN };
  }
}

export function anahtarGecerli(anahtar: string): boolean {
  return anahtar.trim().length >= 12;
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

export function profilleriOkuMetin(metin: string | null): Profil[] {
  if (!metin) return [];
  try {
    const ham = JSON.parse(metin) as unknown;
    if (!Array.isArray(ham)) return [];
    const liste: Profil[] = [];
    for (const satir of ham) {
      if (!satir || typeof satir !== "object") continue;
      const o = satir as Record<string, unknown>;
      const id = eposta(o.id);
      if (!id || typeof o.sifre !== "string" || o.sifre.length < 4) continue;
      const apiler: ApiSatiri[] = [];
      if (Array.isArray(o.apiler)) {
        for (const api of o.apiler) {
          if (!api || typeof api !== "object") continue;
          const a = api as Record<string, unknown>;
          const saglayici = saglayiciAdi(a.saglayici);
          if (!saglayici || typeof a.anahtar !== "string" || !anahtarGecerli(a.anahtar)) continue;
          if (a.hat !== "ofis" && a.hat !== "deneme") continue;
          apiler.push({ saglayici, anahtar: a.anahtar.trim(), hat: a.hat });
        }
      }
      liste.push({ id, sifre: o.sifre, apiler });
    }
    return liste;
  } catch {
    return [];
  }
}

export function profilleriYukle(): Profil[] {
  const d = depo();
  if (!d) return [];
  try {
    return profilleriOkuMetin(d.getItem(PROFILLER));
  } catch {
    return [];
  }
}

export function profilleriKaydet(liste: readonly Profil[]): void {
  const d = depo();
  if (!d) return;
  try {
    d.setItem(PROFILLER, JSON.stringify(liste));
  } catch {
    /* this session only */
  }
}

export function profilGuncelle(profil: Profil): void {
  const liste = profilleriYukle().filter((p) => p.id !== profil.id);
  profilleriKaydet([...liste, profil]);
}

/** First visit creates the profile. A known email must match its password. No PIN. */
export function profilGiris(liste: readonly Profil[], idHam: string, sifre: string): Sonuc<{ liste: Profil[]; profil: Profil; yeni: boolean }> {
  const id = eposta(idHam);
  if (!id) return red("kimlik_bicimi");
  if (sifre.trim().length < 4) return red("sifre_kisa");
  const varOlan = liste.find((p) => p.id === id);
  if (varOlan) {
    if (varOlan.sifre !== sifre) return red("sifre_yanlis");
    return tamam({ liste: [...liste], profil: varOlan, yeni: false });
  }
  const profil: Profil = { id, sifre, apiler: [] };
  return tamam({ liste: [...liste, profil], profil, yeni: true });
}

export function apiEkle(profil: Profil, saglayiciHam: string, anahtar: string, hat: Hat): Sonuc<Profil> {
  const saglayici = saglayiciAdi(saglayiciHam);
  if (!saglayici) return red("saglayici_yok");
  if (!anahtarGecerli(anahtar)) return red("anahtar_yok");
  const satir: ApiSatiri = { saglayici, anahtar: anahtar.trim(), hat };
  const apiler = profil.apiler.filter((a) => !(a.saglayici === saglayici && a.hat === hat));
  return tamam({ ...profil, apiler: [...apiler, satir] });
}

export function anahtarOku(): string {
  const t = tercihYukle();
  const hat: Hat | null = t.giris === "deneme" ? "deneme" : t.giris === "anahtar" ? "ofis" : null;
  if (hat && t.kisi) {
    const profil = profilleriYukle().find((p) => p.id === t.kisi);
    const satir = profil?.apiler.find((a) => a.saglayici === t.saglayici && a.hat === hat);
    if (satir) return satir.anahtar;
  }
  const d = depo();
  if (!d) return "";
  try {
    const deger = d.getItem(ANAHTAR) ?? "";
    return anahtarGecerli(deger) ? deger.trim() : "";
  } catch {
    return "";
  }
}

export function anahtarVarMi(): boolean {
  const t = tercihYukle();
  const profil = t.kisi ? profilleriYukle().find((p) => p.id === t.kisi) : undefined;
  if (profil && profil.apiler.length > 0) return true;
  const d = depo();
  if (!d) return false;
  try {
    return anahtarGecerli(d.getItem(ANAHTAR) ?? "");
  } catch {
    return false;
  }
}

export function anahtarKaydet(anahtar: string): boolean {
  if (!anahtarGecerli(anahtar)) return false;
  const d = depo();
  if (!d) return false;
  try {
    d.setItem(ANAHTAR, anahtar.trim());
    return true;
  } catch {
    return false;
  }
}

export function anahtarSil(): void {
  const d = depo();
  if (!d) return;
  try {
    d.removeItem(ANAHTAR);
  } catch {
    /* already gone */
  }
}
