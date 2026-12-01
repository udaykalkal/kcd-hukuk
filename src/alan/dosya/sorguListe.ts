import { baslikNorm } from "../../cekirdek/metin";
import { liraMetni, type Kurus } from "../../cekirdek/para";
import { tarihOku } from "../../cekirdek/tarih";
import { gorunenEsas, gorunenMahkeme, gorunenTaraf, tarafKisa } from "../yazim";
import { rehberKur, type EkipKaydi } from "../kisi";
import { durusmaZamani, zamanOku } from "../takvim/zaman";
import { trKarsilastir } from "../../cekirdek/sirala";
import { kapandiMi } from "../../sema/durumlar";
import { kayitAnahtari } from "../../cekirdek/kayit";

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

const ARANAN = ["kayit", "muvekkil", "karsi", "merci", "esas", "konu", "konuMetni", "ad", "telefon", "eposta"] as const;

/** One search box over everything a case is remembered by: number, client, other side, court, esas, subject. */
export function eslesir(s: Satir, sorgu: string): boolean {
  const q = baslikNorm(sorgu);
  return !q || ARANAN.some((k) => baslikNorm(s[k] ?? "").includes(q));
}

export type Gorunum = "hepsi" | "benim" | "hafta" | "sureli" | "bos";

/** The choices of "Sonraki tarih": nothing coming, within a week, within this month. */
export const SONRAKI_SECENEKLERI = ["Yok", "Bu hafta", "Bu ay"] as const;

export interface Suzgec {
  sorgu: string;
  gorunum: Gorunum;
  /** Empty = every value. */
  durumlar: readonly string[];
  sorumlular: readonly string[];
  burolar: readonly string[];
  mahkemeler: readonly string[];
  turler: readonly string[];
  asamalar: readonly string[];
  /** Values of `SONRAKI_SECENEKLERI`. */
  sonrakiler: readonly string[];
}

export const BOS_SUZGEC: Suzgec = { sorgu: "", gorunum: "hepsi", durumlar: [], sorumlular: [], burolar: [], mahkemeler: [], turler: [], asamalar: [], sonrakiler: [] };

/** The filter choices that stand for an empty cell, so such files can be listed and put right. */
const BOS_ADI: Readonly<Record<string, string>> = { durum: "Durumu yok", sorumluGrup: "Atanmamış" };

/** `bos`: the choice that matches an empty value. */
const icinde = (liste: readonly string[], deger: string | undefined, bos = ""): boolean => liste.length === 0 || liste.includes((deger ?? "").trim() || bos);

/** Does the next dated thing of a row fall in one of the chosen "Sonraki tarih" windows? */
function sonrakiUyar(s: Satir, secili: readonly string[], zaman: string): boolean {
  if (secili.length === 0) return true;
  const o = siradakiOge(s, "", zaman);
  return secili.some((c) => {
    if (c === "Yok") return o.gun === null;
    if (o.gun === null || o.gun < 0) return false;
    if (c === "Bu hafta") return o.gun <= 7;
    return o.iso !== null && o.iso.slice(0, 7) === zaman.slice(0, 7);
  });
}

/** `ben`: the short name of the person at the keyboard, as the rows' sorumlu holds it. */
export function suz(satirlar: readonly Satir[], f: Suzgec, bugun: string, ben: string, planli?: ReadonlySet<string>): Satir[] {
  const benN = baslikNorm(ben);
  return satirlar.filter((s) => {
    if (!icinde(f.durumlar, s.durum, BOS_ADI.durum) || !icinde(f.sorumlular, s.sorumluGrup ?? s.sorumlu, BOS_ADI.sorumluGrup) || !icinde(f.burolar, s.buro)) return false;
    if (!icinde(f.mahkemeler, s.merciAd) || !icinde(f.turler, s.davaTuru) || !icinde(f.asamalar, s.asama)) return false;
    if (!sonrakiUyar(s, f.sonrakiler, bugun)) return false;
    if (f.gorunum === "benim" && (!benN || baslikNorm(s.sorumlu ?? "") !== benN)) return false;
    if (f.gorunum === "hafta") {
      const g = sonrakiBilgi(s.sonraki, bugun).gun;
      if (g === null || g < 0 || g > 7) return false;
    }
    if (f.gorunum === "sureli" && !(s.sureli ?? "").trim()) return false;
    // open files with no coming hearing, open deadline or open task (plan D21)
    if (f.gorunum === "bos" && (kapandiMi(s.durum ?? "") || planli?.has(kayitAnahtari(s.kayit ?? "")))) return false;
    return eslesir(s, f.sorgu);
  });
}

export type Sira = "sonraki" | "muvekkil" | "kayit";

/** `sonraki`: what comes soonest first, then cases with no date, then dates already past. `muvekkil`: by the name as it is shown (Turkish collation), not the raw sheet text. */
export function sirala(satirlar: readonly Satir[], sira: Sira, bugun: string): Satir[] {
  const ad = (s: Satir) => gorunenTaraf((s.muvekkil ?? s.ad ?? "").trim());
  if (sira === "muvekkil") return [...satirlar].sort((a, b) => trKarsilastir(ad(a), ad(b)) || (a.kayit ?? "").localeCompare(b.kayit ?? ""));
  if (sira === "kayit") return [...satirlar].sort((a, b) => (a.kayit ?? "").localeCompare(b.kayit ?? ""));
  const agirlik = (s: Satir): number => {
    const g = siradakiOge(s, "", bugun).gun;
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
  return [...m].map(([deger, adet]) => ({ deger, adet })).sort((a, b) => b.adet - a.adet || trKarsilastir(a.deger, b.deger));
}

/** The filter groups of the list: the field each reads and the filter list it fills. */
const GRUP_ALAN = { durum: "durum", sorumlu: "sorumluGrup", buro: "buro", mahkeme: "merciAd", tur: "davaTuru", asama: "asama" } as const;
const GRUP_SUZGEC = { durum: "durumlar", sorumlu: "sorumlular", buro: "burolar", mahkeme: "mahkemeler", tur: "turler", asama: "asamalar" } as const;
export type SuzgecGrubu = keyof typeof GRUP_ALAN | "sonraki";

/**
 * The choices of one filter group with a count each: every value the tab holds (a choice at 0 stays), counted over the rows
 * that pass the search, the view and the other groups, but not this group itself: a choice never promises rows the list will not show.
 */
export function secenekSayimi(satirlar: readonly Satir[], f: Suzgec, grup: SuzgecGrubu, bugun: string, ben: string): { deger: string; adet: number }[] {
  if (grup === "sonraki") return SONRAKI_SECENEKLERI.map((deger) => ({ deger, adet: suz(satirlar, { ...f, sonrakiler: [deger] }, bugun, ben).length }));
  const alan = GRUP_ALAN[grup];
  const kalan = suz(satirlar, { ...f, [GRUP_SUZGEC[grup]]: [] }, bugun, ben);
  const gecen = new Map(sayim(kalan, alan).map((x) => [x.deger, x.adet]));
  const cikti = sayim(satirlar, alan).map((x) => ({ deger: x.deger, adet: gecen.get(x.deger) ?? 0 }));
  const bosMu = (s: Satir) => !(s[alan] ?? "").trim();
  const ad = BOS_ADI[alan];
  // a tab without the column at all gets no blank choice
  return ad && cikti.length > 0 && satirlar.some(bosMu) ? [...cikti, { deger: ad, adet: kalan.filter(bosMu).length }] : cikti;
}

/** The value a row's sorumlu groups under when the person directory cannot place it. */
export const DIGER = "Diğer";

/**
 * Rows made ready for the list: the sorumlu placed through the person directory (one person, whatever the spelling: a full
 * name in capitals, initials, an e-mail), the court in its shown form for the Mahkeme filter. A value nobody owns groups under
 * "Diğer"; with no team list the values stay as written.
 */
export function satirlariHazirla(satirlar: readonly Satir[], ekip: readonly EkipKaydi[]): Satir[] {
  const rehber = rehberKur(ekip);
  const takimVar = rehber.kisiler.length > 0;
  return satirlar.map((s) => {
    const ham = (s.sorumlu ?? "").trim();
    const kisi = takimVar && ham ? rehber.coz(ham) : null;
    const merci = (s.merci ?? "").trim();
    return {
      ...s,
      ...(ham ? { sorumlu: kisi ? kisi.kisa || kisi.ad : ham, sorumluGrup: !takimVar ? ham : kisi ? kisi.kisa || kisi.ad : DIGER } : {}),
      ...(merci ? { merciAd: gorunenMahkeme(merci) } : {}),
    };
  });
}

/** The Müvekkil page's list of dosyalar: the same placing of the sorumlu, from the team's short and full names alone. */
export function sorumluKisaYap(satirlar: readonly Satir[], ekip: readonly { kisa: string; ad: string }[]): Satir[] {
  return satirlariHazirla(satirlar, ekip);
}

/** "İstanbul 23. İş Mahkemesi" gives "İstanbul 23. İş": the court as the second line of a row names it. */
export function mahkemeKisa(merci: string): string {
  return gorunenMahkeme(merci.trim()).replace(/\s+Mahkemesi$/u, "");
}

const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
export const kisaGun = (iso: string): string => `${Number(iso.slice(8, 10))} ${AYLAR[Number(iso.slice(5, 7)) - 1] ?? ""}`;

export interface Oge {
  /** "Duruşma 30 Kas 11:00", "Süre 9 Ara", "Sonuç bekleniyor"; empty when there is nothing. */
  ana: string;
  /** A second small line ("bugün 10:35"); empty when there is none. */
  alt: string;
  /** The kind's tone: the hearing's, the süre's, the waiting-for-result one. */
  ton: Ton;
  bekliyor: boolean;
  /** Days from today and the date, when the thing has one. */
  gun: number | null;
  iso: string | null;
}

const BOS_OGE: Oge = { ana: "", alt: "", ton: "tas", bekliyor: false, gun: null, iso: null };
const ETIKET_TON: Record<string, Ton> = { "Duruşma": "deniz", "Toplantı": "gok" }; // katman: baslik-degil

/**
 * What comes next on a row, in its kind and tone: the hearing (named `etiket`, "Duruşma" on a dava) or the süre, whichever is
 * nearer. A hearing whose hour has passed, or whose day has, waits for its result and comes first. `zaman` is the day with the
 * hour ("2026-11-25T15:00"); with the day only no hour has passed.
 */
export function siradakiOge(r: Satir, etiket: string, zaman: string): Oge {
  const adaylar: Oge[] = [];
  const h = sonrakiBilgi(r.sonraki, zaman);
  if (h.ton !== "yok") {
    const saat = /(\d{1,2}:\d{2})/.exec(r.sonraki ?? "")?.[1] ?? "";
    if (h.iso === null || h.gun === null) {
      adaylar.push({ ...BOS_OGE, ana: etiket ? `${etiket} ${h.ana}` : h.ana, ton: ETIKET_TON[etiket] ?? "kum" });
    } else if (h.ton === "bekliyor" || h.ton === "gecmis") {
      adaylar.push({ ana: "Sonuç bekleniyor", alt: h.gun === 0 ? `bugün ${saat}` : kisaGun(h.iso), ton: "kum", bekliyor: true, gun: h.gun, iso: h.iso });
    } else {
      adaylar.push({ ana: `${etiket ? `${etiket} ` : ""}${kisaGun(h.iso)}${saat ? ` ${saat}` : ""}`, alt: "", ton: ETIKET_TON[etiket] ?? "kum", bekliyor: false, gun: h.gun, iso: h.iso });
    }
  }
  const sure = (r.sureli ?? "").trim();
  if (sure) {
    const b = sonrakiBilgi(sure, zaman);
    if (b.iso !== null && b.gun !== null) adaylar.push({ ana: `Süre ${kisaGun(b.iso)}`, alt: b.gun < 0 ? "geçti" : "", ton: "kiremit", bekliyor: false, gun: b.gun, iso: b.iso });
    else adaylar.push({ ...BOS_OGE, ana: `Süre · ${sure}`, ton: "kiremit" });
  }
  const sira = (o: Oge): number => (o.bekliyor ? -1 : o.gun === null ? 1e6 : o.gun >= 0 ? o.gun : 2e6 - o.gun);
  return adaylar.sort((a, b) => sira(a) - sira(b))[0] ?? BOS_OGE;
}

/** The first line of a dosya row: "Kocabaş ve diğ. (4) – Özer", client then other side, as a lawyer names the file. */
export function dosyaBasligi(r: Satir): string {
  const biz = tarafKisa(r.muvekkil ?? "");
  const karsi = tarafKisa(r.karsi ?? "");
  return biz && karsi ? `${biz} – ${karsi}` : biz || karsi || "Müvekkil girilmemiş";
}

/** The second line of a dosya row: court · esas · subject; what is empty is left out. */
export function dosyaAltSatiri(r: Satir): string[] {
  const konu = (r.konu ?? "").trim();
  // icra and arabuluculuk keep the kind of takip or dispute in `konu` and the subject text in `konuMetni`: both are shown
  const konuMetni = (r.konuMetni ?? "").trim();
  return [mahkemeKisa(r.merci ?? ""), gorunenEsas(r.esas ?? ""), konu, konuMetni && konuMetni !== konu ? konuMetni : ""].filter(Boolean);
}

/** Is the dosya simply running? Only then its durum is not worth a chip. */
export function derdestMi(durum: string | undefined): boolean {
  return kucuk(durum) === "derdest";
}

/** The name of a client row: whatever the sheet has in capitals is shown in title case ("ÜMİT GÜMÜŞ" gives "Ümit Gümüş"). */
export function muvekkilAdi(r: Satir): string {
  return gorunenTaraf((r.ad ?? r.muvekkil ?? "").trim());
}

/** A balance as the client list says it, in words, never a minus sign: "borcu 1.240 TL", "bakiye 500,50 TL"; whole lira without ",00". */
export function bakiyeMetni(kurus: number): string {
  const m = liraMetni(Math.abs(kurus) as Kurus).replace(/,00$/, "");
  return kurus < 0 ? `borcu ${m} TL` : `bakiye ${m} TL`;
}

/** Is the client a company or an institution (the building icon) rather than a person? */
export function tuzelMi(tur: string | undefined): boolean {
  return /tüzel|şirket|kurum|dernek|vakıf/iu.test(tur ?? "");
}

/** The second line of a client row: "5 süren dosya · sıradaki 3 Ara · borcu 1.240 TL". What is not known is left out. */
export function muvekkilAltMetni(r: Satir, zaman: string): string {
  const adet = Number(r.suren ?? "");
  const o = siradakiOge({ sonraki: r.sonraki ?? "" }, "", zaman);
  return [
    r.suren !== undefined && Number.isFinite(adet) ? (adet === 0 ? "süren dosya yok" : `${adet} süren dosya`) : "",
    o.iso !== null && o.gun !== null && o.gun >= 0 ? `sıradaki ${kisaGun(o.iso)}` : "",
    r.bakiye !== undefined && r.bakiye !== "" ? bakiyeMetni(Number(r.bakiye)) : "",
  ].filter(Boolean).join(" · ");
}
