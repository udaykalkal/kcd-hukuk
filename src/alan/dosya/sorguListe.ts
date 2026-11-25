import { baslikNorm } from "../../cekirdek/metin";
import { tarihOku } from "../../cekirdek/tarih";
import { sorumluKisa, type EkipUyesi } from "../yazim";
import { durusmaZamani, zamanOku } from "../takvim/zaman";

/**
 * What the Dosyalar list needs to look and filter the way the office looks for a case (owner, 24.11.2026): a tone for a
 * status, how near the next hearing is, search over every field a lawyer remembers a case by, filters and sorting.
 * Pure: rows in, rows or small values out.
 */
export type Satir = Record<string, string>;

/** The shared tones of every screen (ui/gorunum/tokens.css `--ton-*`). */
export type Ton = "gok" | "kum" | "yaprak" | "tas" | "deniz" | "gul" | "kiremit";

const kucuk = (s: string | undefined): string => (s ?? "").trim().toLocaleLowerCase("tr");

/** Derdest → sky, on appeal → sand, decided → leaf, closed or empty → stone. */
export function durumTonu(durum: string | undefined): Ton {
  const d = kucuk(durum);
  if (!d || d.includes("kapan") || d.includes("pasif") || d.includes("silindi")) return "tas";
  if (d.includes("karar")) return "yaprak";
  if (d.includes("istinaf") || d.includes("yargıtay") || d.includes("temyiz") || d.includes("kanun yolu")) return "kum";
  return "gok";
}

const GUN = 86_400_000;
const gunSayisi = (iso: string): number => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / GUN;

export interface Sonraki {
  /** `acil`: today or tomorrow. `yakin`: within a week. `gecmis`: the date has passed. `yok`: nothing written. */
  ton: "acil" | "yakin" | "normal" | "gecmis" | "bekliyor" | "yok";
  ana: string;
  alt: string;
  /** The date as ISO, when the cell held one. */
  iso: string | null;
  /** Days from today; null when there is no date. */
  gun: number | null;
}

/**
 * The "next hearing" cell as the office writes it ("27.11.2026", "27.11.2026 10:30", free words) against today. `bugun` may
 * carry the time of day ("2026-11-24T15:00"): a hearing of today whose hour plus an hour has passed is `bekliyor`.
 */
export function sonrakiBilgi(ham: string | undefined, bugun: string): Sonraki {
  const metin = (ham ?? "").trim();
  if (!metin) return { ton: "yok", ana: "", alt: "", iso: null, gun: null };
  const t = /(\d{1,2}\.\d{1,2}\.\d{4})/.exec(metin);
  const okunan = t ? tarihOku(t[1] ?? "") : null;
  if (!t || !okunan?.ok) return { ton: "normal", ana: metin, alt: "", iso: null, gun: null };
  const iso = String(okunan.deger);
  const gun = Math.round(gunSayisi(iso) - gunSayisi(bugun));
  const saat = /(\d{1,2}:\d{2})/.exec(metin)?.[1] ?? "";
  const tarih = `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
  if (gun < 0) return { ton: "gecmis", ana: tarih, alt: `${-gun} gün önce`, iso, gun };
  const an = zamanOku(bugun);
  if (gun === 0 && saat && an && durusmaZamani({ tarih: iso, saat }, an) === "sonuc_bekleniyor") return { ton: "bekliyor", ana: `Sonuç bekleniyor · bugün ${saat}`, alt: tarih, iso, gun };
  if (gun === 0) return { ton: "acil", ana: `Bugün${saat ? ` ${saat}` : ""}`, alt: tarih, iso, gun };
  if (gun === 1) return { ton: "acil", ana: `Yarın${saat ? ` ${saat}` : ""}`, alt: tarih, iso, gun };
  return { ton: gun <= 7 ? "yakin" : "normal", ana: tarih, alt: `${gun} gün${saat ? ` · ${saat}` : ""}`, iso, gun };
}

/** "Asena Doğan Kalkal" → "AD". One word gives its first two letters. */
export function basHarf(ad: string | undefined): string {
  const p = (ad ?? "").trim().split(/\s+/).filter(Boolean);
  if (p.length === 0) return "";
  const ilk = (s: string | undefined) => (s ?? "").slice(0, 1).toLocaleUpperCase("tr");
  return p.length === 1 ? (p[0] ?? "").slice(0, 2).toLocaleUpperCase("tr") : ilk(p[0]) + ilk(p[1]);
}

const ARANAN = ["kayit", "muvekkil", "karsi", "merci", "esas", "konu", "ad", "telefon", "eposta"] as const;

/** One search box over everything a case is remembered by: number, client, other side, court, esas, subject. */
export function eslesir(s: Satir, sorgu: string): boolean {
  const q = baslikNorm(sorgu);
  return !q || ARANAN.some((k) => baslikNorm(s[k] ?? "").includes(q));
}

export type Gorunum = "hepsi" | "benim" | "hafta" | "sureli";

export interface Suzgec {
  sorgu: string;
  gorunum: Gorunum;
  /** Empty = every value. */
  durumlar: readonly string[];
  sorumlular: readonly string[];
  burolar: readonly string[];
}

export const BOS_SUZGEC: Suzgec = { sorgu: "", gorunum: "hepsi", durumlar: [], sorumlular: [], burolar: [] };

const icinde = (liste: readonly string[], deger: string | undefined): boolean => liste.length === 0 || liste.includes((deger ?? "").trim());

/** `ben`: the full name of the person at the keyboard, as SORUMLU AVUKAT holds it. */
export function suz(satirlar: readonly Satir[], f: Suzgec, bugun: string, ben: string): Satir[] {
  const benN = baslikNorm(ben);
  return satirlar.filter((s) => {
    if (!icinde(f.durumlar, s.durum) || !icinde(f.sorumlular, s.sorumlu) || !icinde(f.burolar, s.buro)) return false;
    if (f.gorunum === "benim" && (!benN || baslikNorm(s.sorumlu ?? "") !== benN)) return false;
    if (f.gorunum === "hafta") {
      const g = sonrakiBilgi(s.sonraki, bugun).gun;
      if (g === null || g < 0 || g > 7) return false;
    }
    if (f.gorunum === "sureli" && !(s.sureli ?? "").trim()) return false;
    return eslesir(s, f.sorgu);
  });
}

export type Sira = "sonraki" | "muvekkil" | "kayit";

/** `sonraki`: what comes soonest first, then cases with no date, then dates already past. */
export function sirala(satirlar: readonly Satir[], sira: Sira, bugun: string): Satir[] {
  const ad = (s: Satir) => s.muvekkil ?? s.ad ?? "";
  if (sira === "muvekkil") return [...satirlar].sort((a, b) => ad(a).localeCompare(ad(b), "tr") || (a.kayit ?? "").localeCompare(b.kayit ?? ""));
  if (sira === "kayit") return [...satirlar].sort((a, b) => (a.kayit ?? "").localeCompare(b.kayit ?? ""));
  const agirlik = (s: Satir): number => {
    const g = sonrakiBilgi(s.sonraki, bugun).gun;
    return g === null ? 1e6 : g >= 0 ? g : 2e6 - g;
  };
  return satirlar.map((s, i) => ({ s, i, a: agirlik(s) })).sort((x, y) => x.a - y.a || x.i - y.i).map((x) => x.s);
}

/** How many rows carry each value of one field, most first: the numbers beside the filter boxes. */
export function sayim(satirlar: readonly Satir[], alan: string): { deger: string; adet: number }[] {
  const m = new Map<string, number>();
  for (const s of satirlar) {
    const v = (s[alan] ?? "").trim();
    if (v) m.set(v, (m.get(v) ?? 0) + 1);
  }
  return [...m].map(([deger, adet]) => ({ deger, adet })).sort((a, b) => b.adet - a.adet || a.deger.localeCompare(b.deger, "tr"));
}

/** The sorumlu of every row written as the team's short name when the naming rule can place it; other spellings stay. */
export function sorumluKisaYap(satirlar: readonly Satir[], ekip: readonly EkipUyesi[]): Satir[] {
  const bellek = new Map<string, string>();
  const kisa = (ham: string): string => {
    const onceki = bellek.get(ham);
    if (onceki !== undefined) return onceki;
    const y = sorumluKisa(ham, ekip);
    const sonuc = y && y.soru === undefined ? y.deger : ham;
    bellek.set(ham, sonuc);
    return sonuc;
  };
  return satirlar.map((s) => (s.sorumlu && s.sorumlu.trim() ? { ...s, sorumlu: kisa(s.sorumlu) } : s));
}

const GRUP_ALAN = { durum: "durumlar", sorumlu: "sorumlular", buro: "burolar" } as const;

/**
 * The choices of one filter group with a count each: every value the tab holds (a choice at 0 stays), counted over the rows
 * that pass the search, the view and the other groups, but not this group itself: a choice never promises rows the list will not show.
 */
export function secenekSayimi(satirlar: readonly Satir[], f: Suzgec, grup: keyof typeof GRUP_ALAN, bugun: string, ben: string): { deger: string; adet: number }[] {
  const gecen = new Map(sayim(suz(satirlar, { ...f, [GRUP_ALAN[grup]]: [] }, bugun, ben), grup).map((x) => [x.deger, x.adet]));
  return sayim(satirlar, grup).map((x) => ({ deger: x.deger, adet: gecen.get(x.deger) ?? 0 }));
}
