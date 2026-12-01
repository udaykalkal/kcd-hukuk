import { tarihOku } from "../../cekirdek/tarih";
import type { BelgeSatiri } from "../belge/liste";
import { basHarf, mahkemeKisa } from "../dosya/sorguListe";
import { gorunenEsas, gorunenMahkeme, gorunenTaraf } from "../yazim";
import { arabuluculukSatirlari, davaSatirlari, durusmaSatirlari, icraSatirlari, muvekkilSatirlari, sorusturmaSatirlari, type DosyaTur, type OfisIzgara } from "../dosya/sorgular";
import { katla } from "../ortak";

export type AraTur = "dosya" | "muvekkil" | "durusma" | "belge";
export type AraBelge = Pick<BelgeSatiri, "kayitNo" | "taslakId" | "ad" | "tur" | "dosya" | "dosyaEtiketi" | "muvekkil" | "neZaman">;

export interface AraSonuc {
  /** `dosya:D-0276`: stable, also what the recents remember. */
  id: string;
  tur: AraTur;
  /** The kind word on the chip: Dava, İcra, Soruşturma, Arabuluculuk, Müvekkil, Duruşma, Belge. */
  chip: string;
  /** Initials of a müvekkil (its avatar). */
  bas?: string;
  baslik: string;
  alt: string;
  /** The number or date on the right. */
  sag: string;
  adres: string;
}

export interface AraGrup {
  ad: "Dosyalar" | "Müvekkiller" | "Duruşmalar" | "Belgeler";
  sonuclar: AraSonuc[];
}

export interface AraGirdi {
  izgara: OfisIzgara | null;
  belgeler: readonly AraBelge[];
  /** Today as `YYYY-MM-DD`. */
  bugun: string;
}

export const GRUP_SINIRI = 5;
export const SON_SAYISI = 8;
/** Hearings are searched from this many days back to this many days ahead. */
const GERI_GUN = 7;
const ILERI_GUN = 30;

/** Folded for matching: Turkish letters to A–Z, punctuation to a space, the word ESAS dropped (`2025/385` = `2025-385` = `2025 385 Esas`). */
export function aramaMetni(s: string): string {
  return katla(s).split(" ").filter((w) => w && w !== "ESAS").join(" "); // katman: baslik-degil
}

interface Alan {
  /** Folded text. */
  n: string;
  /** A kayıt or esas number: equal to the whole query is the best match. */
  tam?: boolean;
}
const alan = (s: string | undefined, tam = false): Alan => ({ n: aramaMetni(s ?? ""), ...(tam ? { tam: true } : {}) });

/** 100 exact kayıt/esas · 20+ every word starts a word · 10+ every word is contained · 0 no match. */
function puan(alanlar: readonly Alan[], q: string): number {
  if (!q) return 0;
  if (alanlar.some((a) => a.tam && a.n === q)) return 100;
  const sozcukler = alanlar.flatMap((a) => a.n.split(" ").filter(Boolean));
  const hepsi = alanlar.map((a) => a.n).join(" ");
  let alt = 2;
  for (const t of q.split(" ")) {
    if (sozcukler.some((w) => w.startsWith(t))) continue;
    if (hepsi.includes(t)) alt = 1;
    else return 0;
  }
  return alt * 10 + (alanlar.some((a) => a.n.startsWith(q)) ? 5 : 0);
}

const TUR_ADI: Record<DosyaTur, string> = { dava: "Dava", icra: "İcra", sorusturma: "Soruşturma", arabuluculuk: "Arabuluculuk" };
const DOSYA_TURLERI: readonly DosyaTur[] = ["dava", "icra", "sorusturma", "arabuluculuk"];

const sayi = (no: string): number => Number(/(\d+)\s*$/.exec(no)?.[1] ?? 0);
const ayrik = (p: (string | undefined)[], ayirac = " · "): string => p.map((x) => (x ?? "").trim()).filter(Boolean).join(ayirac);

function dosyaSonucu(tur: DosyaTur, s: Record<string, string>): AraSonuc {
  const no = (s.kayit ?? "").trim();
  // shown as the lists show them (U3): the sheet keeps what was typed
  const taraflar = ayrik([gorunenTaraf(s.muvekkil ?? ""), gorunenTaraf(s.karsi ?? "")], " – ");
  return {
    id: `dosya:${no}`,
    tur: "dosya",
    chip: TUR_ADI[tur],
    baslik: ayrik([taraflar, s.konu, s.konuMetni !== s.konu ? s.konuMetni : ""]) || no,
    alt: ayrik([mahkemeKisa(s.merci ?? ""), gorunenEsas(s.esas ?? "")]),
    sag: no,
    adres: `#dosyalar?k=${encodeURIComponent(no)}`,
  };
}

function muvekkilSonucu(s: Record<string, string>): AraSonuc {
  const no = (s.kayit ?? "").trim();
  return { id: `muvekkil:${no}`, tur: "muvekkil", chip: "Müvekkil", bas: basHarf(s.ad), baslik: gorunenTaraf((s.ad ?? "").trim()) || no, alt: ayrik([s.tur, s.telefon]), sag: no, adres: `#dosyalar?m=${encodeURIComponent(no)}` };
}

const gunMetni = (iso: string): string => iso.split("-").reverse().join(".");

function durusmaSonucu(s: Record<string, string>, iso: string, dosyaNo: string): AraSonuc {
  const no = (s.kayit ?? "").trim();
  return {
    id: `durusma:${no}`,
    tur: "durusma",
    chip: "Duruşma",
    baslik: ayrik([gorunenMahkeme((s.mahkeme ?? "").trim()), ayrik([gorunenTaraf(s.davaci ?? ""), gorunenTaraf(s.davali ?? "")], " / ")]) || no,
    alt: ayrik([gorunenEsas(s.esas ?? ""), s.saat]),
    sag: gunMetni(iso),
    adres: dosyaNo ? `#dosyalar?k=${encodeURIComponent(dosyaNo)}` : "#takvim",
  };
}

function belgeSonucu(b: AraBelge): AraSonuc {
  const anahtar = b.kayitNo ?? b.taslakId ?? b.ad;
  return {
    id: `belge:${anahtar}`,
    tur: "belge",
    chip: "Belge",
    baslik: b.ad,
    alt: ayrik([b.dosyaEtiketi === "Dosyasız" ? "" : b.dosyaEtiketi, b.muvekkil, b.tur]),
    sag: (b.neZaman ?? "").trim().split(/\s+/)[0] ?? "",
    adres: b.taslakId ? `#belgeler?b=${encodeURIComponent(b.taslakId)}` : `#belgeler?ara=${encodeURIComponent(b.ad)}`,
  };
}

function dosyaSatirlari(g: OfisIzgara, tur: DosyaTur): Record<string, string>[] {
  if (tur === "dava") return davaSatirlari(g.davalar, g.emekli);
  if (tur === "icra") return icraSatirlari(g.icra, g.emekli);
  if (tur === "sorusturma") return sorusturmaSatirlari(g.sorusturma, g.emekli);
  return arabuluculukSatirlari(g.arabuluculuk, g.emekli);
}

const gunFarki = (a: string, b: string): number => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);

function durusmaTarihi(s: Record<string, string>): string | null {
  const t = tarihOku(s.tarih ?? "");
  return t.ok ? t.deger : null;
}

/** The hearings inside the window, with their date and the dosya they belong to. */
function pencereDurusmalari(g: OfisIzgara, bugun: string): { s: Record<string, string>; iso: string }[] {
  const cikti: { s: Record<string, string>; iso: string }[] = [];
  for (const s of durusmaSatirlari(g.durusmalar, g.emekli)) {
    const iso = durusmaTarihi(s);
    if (!iso) continue;
    const f = gunFarki(iso, bugun);
    if (f >= -GERI_GUN && f <= ILERI_GUN) cikti.push({ s, iso });
  }
  return cikti;
}

interface Puanli {
  puan: number;
  /** Equal scores: larger first. */
  sira: number;
  sonuc: AraSonuc;
}
const enIyi = (l: Puanli[]): AraSonuc[] => l.filter((x) => x.puan > 0).sort((a, b) => b.puan - a.puan || b.sira - a.sira).slice(0, GRUP_SINIRI).map((x) => x.sonuc);

/** Grouped results for a query; no group is returned when it has nothing. An empty query returns nothing (the recents are shown then). */
export function ara(girdi: AraGirdi, sorgu: string): AraGrup[] {
  const q = aramaMetni(sorgu);
  if (!q) return [];
  const gruplar: AraGrup[] = [];
  const g = girdi.izgara;
  if (g) {
    const dosyalar: Puanli[] = [];
    for (const tur of DOSYA_TURLERI) {
      for (const s of dosyaSatirlari(g, tur)) {
        const p = puan([alan(s.kayit, true), alan(s.esas, true), alan(s.muvekkil), alan(s.karsi), alan(s.merci), alan(s.konu), alan(s.konuMetni)], q);
        if (p > 0) dosyalar.push({ puan: p, sira: sayi(s.kayit ?? ""), sonuc: dosyaSonucu(tur, s) });
      }
    }
    const dg = enIyi(dosyalar);
    if (dg.length) gruplar.push({ ad: "Dosyalar", sonuclar: dg });

    const mler: Puanli[] = [];
    for (const s of muvekkilSatirlari(g.muvekkiller, g.emekli)) {
      const p = puan([alan(s.kayit, true), alan(s.ad)], q);
      if (p > 0) mler.push({ puan: p, sira: sayi(s.kayit ?? ""), sonuc: muvekkilSonucu(s) });
    }
    const mg = enIyi(mler);
    if (mg.length) gruplar.push({ ad: "Müvekkiller", sonuclar: mg });

    const dler: Puanli[] = [];
    for (const { s, iso } of pencereDurusmalari(g, girdi.bugun)) {
      const p = puan([alan(s.mahkeme), alan(s.esas, true), alan(s.davaci), alan(s.davali), alan(s.kayit, true), alan(gunMetni(iso)), alan(iso)], q);
      // nearest to today first within equal scores
      if (p > 0) dler.push({ puan: p, sira: -Math.abs(gunFarki(iso, girdi.bugun)), sonuc: durusmaSonucu(s, iso, (s.dosya ?? "").trim()) });
    }
    const drg = enIyi(dler);
    if (drg.length) gruplar.push({ ad: "Duruşmalar", sonuclar: drg });
  }
  const bler: Puanli[] = [];
  girdi.belgeler.forEach((b, i) => {
    const p = puan([alan(b.ad), alan(b.dosyaEtiketi), alan(b.dosya ?? "", true), alan(b.muvekkil)], q);
    // the list is newest first, so an earlier row is newer
    if (p > 0) bler.push({ puan: p, sira: -i, sonuc: belgeSonucu(b) });
  });
  const bg = enIyi(bler);
  if (bg.length) gruplar.push({ ad: "Belgeler", sonuclar: bg });
  return gruplar;
}

/** The commands (or any named rows) that match a query; all of them for an empty query. */
export function eslesenKomutlar<T extends { ad: string }>(liste: readonly T[], sorgu: string): T[] {
  const q = aramaMetni(sorgu);
  if (!q) return [...liste];
  return liste.filter((k) => puan([alan(k.ad)], q) > 0);
}

/** The recents (ids, newest first) as results, leaving out a record that is no longer there. */
export function sonuclariCoz(girdi: AraGirdi, idler: readonly string[]): AraSonuc[] {
  const g = girdi.izgara;
  const cikti: AraSonuc[] = [];
  for (const id of idler) {
    const [tur, ...r] = id.split(":");
    const no = r.join(":");
    let s: AraSonuc | undefined;
    if (g && tur === "dosya") {
      for (const t of DOSYA_TURLERI) {
        const satir = dosyaSatirlari(g, t).find((x) => x.kayit === no);
        if (satir) { s = dosyaSonucu(t, satir); break; }
      }
    } else if (g && tur === "muvekkil") {
      const satir = muvekkilSatirlari(g.muvekkiller, g.emekli).find((x) => x.kayit === no);
      if (satir) s = muvekkilSonucu(satir);
    } else if (g && tur === "durusma") {
      const satir = durusmaSatirlari(g.durusmalar, g.emekli).find((x) => x.kayit === no);
      const iso = satir ? durusmaTarihi(satir) : null;
      if (satir && iso) s = durusmaSonucu(satir, iso, (satir.dosya ?? "").trim());
    } else if (tur === "belge") {
      const b = girdi.belgeler.find((x) => (x.kayitNo ?? x.taslakId ?? x.ad) === no);
      if (b) s = belgeSonucu(b);
    }
    if (s && !cikti.some((c) => c.id === s.id)) cikti.push(s);
  }
  return cikti.slice(0, SON_SAYISI);
}

/** The recents list after opening one record: it goes first, no repeat, at most 8. */
export function sonaEkle(liste: readonly string[], id: string): string[] {
  return [id, ...liste.filter((x) => x !== id)].slice(0, SON_SAYISI);
}

/** Helper for tests and callers: how many rows a grouped answer holds. */
export const toplam = (gruplar: readonly AraGrup[]): number => gruplar.reduce((n, g) => n + g.sonuclar.length, 0);
