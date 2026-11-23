import { kayitAnahtari } from "../cekirdek/kayit";
import type { Red, Sonuc } from "../cekirdek/yanit";
import { red, tamam } from "../cekirdek/yanit";
import { bildirimGerekmiyor, dosyaBuroTasi, dosyaDurumIlerlet, dosyaKapat, dosyaYenidenAc } from "../alan/dosya/durum";
import { DOSYA_TURLERI, type DosyaDeposu, type DosyaTuru, type Tablo } from "../alan/dosya/depo";
import { dosyaAc, dosyaAlanDuzenle } from "../alan/dosya/komut";
import { farkliKisiler, muvekkilAktifYap, muvekkilAlanDuzenle, muvekkilEkle, muvekkilPasifYap } from "../alan/muvekkil/komut";
import type { Baglam } from "../alan/dosya/depo";
import type { KomutSonuc } from "../alan/ortak";
import { TUR } from "../sema/tur";
import { emekliNumaralar } from "../veri/oku";
import type { DosyaIcerik, Magaza, TabloIcerik } from "./baglan";

/**
 * Commands as data: each takes the store and one input and answers a plan or a refusal. The session looks them up by
 * name, so a screen, a chat and a test all reach the same planner (docs/MIMARI.md §4).
 */
export const KOMUTLAR = {
  dosyaAc,
  dosyaAlanDuzenle,
  dosyaDurumIlerlet,
  dosyaKapat,
  dosyaYenidenAc,
  dosyaBuroTasi,
  bildirimGerekmiyor,
  muvekkilEkle,
  muvekkilAlanDuzenle,
  muvekkilPasifYap,
  muvekkilAktifYap,
  farkliKisiler,
} as const;

export type KomutAdi = keyof typeof KOMUTLAR;
export type KomutGirdi<A extends KomutAdi> = Parameters<(typeof KOMUTLAR)[A]>[1];

/** The files a command reads and may write, re-read before every command (D-62). */
export const KOMUT_DOSYALARI: readonly string[] = ["muvekkil", "dosya", "durusma"];

function tabloAl(d: DosyaIcerik | undefined, tur: string): Sonuc<{ t: TabloIcerik; tablo: Tablo }> {
  if (!d || d.hata) return red(d?.hata ?? "dosya_yok");
  const t = d.tablolar.find((x) => x.sekme.tur === tur);
  if (!t) return red("sekme_yok", { sekme: tur });
  if (t.hata || !t.okuma) return red(t.hata ?? "sekme_yok", { sekme: tur });
  return tamam({ t, tablo: { dosya: d.id, sekmeId: t.sekme.sheetId, kayitlar: t.okuma.kayitlar, eksik: new Set(t.okuma.eksikAlanlar) } });
}

/** A retired kayıt stays in its tab (removal copies) but is no longer a live row: no planner sees it, counts leave it out. */
function canli(t: Tablo, emekli: ReadonlySet<string>): Tablo {
  return { ...t, kayitlar: t.kayitlar.filter((k) => !emekli.has(kayitAnahtari(k.kayitNo))) };
}

function emekliKume(d: DosyaIcerik | undefined): Set<string> {
  const t = d?.tablolar.find((x) => x.sekme.tur === TUR.silinen);
  return t?.okuma ? emekliNumaralar(t.okuma) : new Set();
}

/**
 * What the planners read, built from the files as this session holds them. A file or tab that is not readable stops
 * the command with the reason; nothing is planned on a store that is only partly there.
 */
export function depoKur(m: Magaza): Sonuc<DosyaDeposu> {
  const b = m.baglanti;
  if (!b) return red("bagli_degil");
  const dosya = m.dosyalar.dosya;
  const emekli = { dosya: emekliKume(dosya), muvekkil: emekliKume(m.dosyalar.muvekkil) };
  const dosyalar = {} as Record<DosyaTuru, Tablo>;
  for (const tur of DOSYA_TURLERI) {
    const s = tabloAl(dosya, TUR[tur]);
    if (!s.ok) return s;
    dosyalar[tur] = canli(s.deger.tablo, emekli.dosya);
  }
  const muv = tabloAl(m.dosyalar.muvekkil, TUR.muvekkil);
  if (!muv.ok) return muv;
  const dur = tabloAl(m.dosyalar.durusma, TUR.durusma);
  const durEmekli = emekliKume(m.dosyalar.durusma);
  const ekip = b.ekip.filter((e) => e.aktif).map((e) => e.kisa);
  return tamam({
    dosyalar,
    muvekkil: canli(muv.deger.tablo, emekli.muvekkil),
    ...(dur.ok ? { durusma: canli(dur.deger.tablo, durEmekli) } : {}),
    emekli,
    tavan: { D: b.numaralar.D ?? 0, M: b.numaralar.M ?? 0 },
    burolar: b.burolar.map((x) => x.kod),
    anaBuro: b.anaBuro,
    ekip,
  });
}

/** The command's own planner, by name. A name that is not a command is refused (never a throw). */
export function komutPlanla(ad: string, ctx: Baglam, girdi: unknown): KomutSonuc {
  const f = (KOMUTLAR as Record<string, ((c: Baglam, g: never) => KomutSonuc) | undefined>)[ad];
  if (!f) return { durum: "reddedildi", kod: "komut_yok", p: { komut: ad } };
  return f(ctx, girdi as never);
}

/**
 * True when the clashes are a kayıt no already taken: for every new row that clashes, its own number cell already holds
 * that number (the other cells then clash too, with the row someone else started). A new number can be asked for and
 * the command planned again; any other clash is someone's edit and stays a conflict.
 */
export function numaraCakismasi(cakismalar: readonly { ref: { kayitNo: string }; tablodaki: unknown; benimki: unknown }[]): boolean {
  if (cakismalar.length === 0) return false;
  const grup = new Map<string, boolean>();
  for (const c of cakismalar) {
    const no = kayitAnahtari(c.ref.kayitNo);
    const numara = kayitAnahtari(String(c.tablodaki)) === no && kayitAnahtari(String(c.benimki)) === no;
    grup.set(no, (grup.get(no) ?? false) || numara);
  }
  return [...grup.values()].every(Boolean);
}

export type { Red };
