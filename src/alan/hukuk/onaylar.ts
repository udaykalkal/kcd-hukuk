import { kayitAnahtari } from "../../cekirdek/kayit";
import { ayarYaz } from "../ayar/komut";
import { metin, type Baglam, type DosyaDeposu } from "../dosya/depo";
import { reddet, type KomutSonuc } from "../ortak";
import { BELGE_NOTLARI } from "./belgeNotlari";
import { KONTROL_KURALLARI } from "./kontrolKurallari";
import { TARIFE_GUNU_KURALLARI } from "./tarifeGunu";

/**
 * The lawyers' confirmations of rows (release 2.20, 20-K-13). The rows of `kontrolKurallari.ts` and `belgeNotlari.ts` are
 * frozen files with `avukatOnayi: null`; a lawyer's yes is stored BESIDE them, in the office settings, as a map
 * `id → { kim, zaman }` (`hukukiSatirOnayi` for the legal rows A1…A5 and B1…B10, `tarifeGunuOnayi` for the tariff-day rows
 * of D-3). `onayUygula` puts the stored yes into a list of rows; the readers of the frozen files must call it (engine request).
 */
export const HUKUKI_SATIR_ONAYI = "hukukiSatirOnayi";
export const TARIFE_GUNU_ONAYI = "tarifeGunuOnayi";

export interface AvukatOnayi {
  kim: string;
  zaman: string;
}

export type OnayTuru = "hukuki" | "tarife";
const ANAHTAR: Record<OnayTuru, string> = { hukuki: HUKUKI_SATIR_ONAYI, tarife: TARIFE_GUNU_ONAYI };

/** A stored confirmation map, from the settings (empty when none; malformed entries are left out). */
export function onaylariOku(depo: DosyaDeposu, tur: OnayTuru): Record<string, AvukatOnayi> {
  const anahtar = ANAHTAR[tur];
  const k = depo.baglantiTablolari?.ayar?.kayitlar.find((x) => kayitAnahtari(x.kayitNo) === kayitAnahtari(anahtar));
  const ham = k ? metin(k, "deger").trim() : "";
  if (!ham) return {};
  try {
    const j = JSON.parse(ham) as unknown;
    if (!j || typeof j !== "object" || Array.isArray(j)) return {};
    return Object.fromEntries(Object.entries(j as Record<string, { kim?: unknown; zaman?: unknown }>).flatMap(([id, v]) => (typeof v?.kim === "string" && v.kim && typeof v.zaman === "string" && v.zaman ? [[id, { kim: v.kim, zaman: v.zaman }] as const] : [])));
  } catch {
    return {};
  }
}

const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/** The words a confirmed row carries: "evet, AY, 03.12.2026". */
export const onayMetni = (o: AvukatOnayi): string => `evet, ${o.kim}, ${trGun(o.zaman.slice(0, 10))}`;

/** The rows with the stored confirmations put in (a row confirmed in the file stays as it is). Pure; the frozen readers call it. */
export function onayUygula<T extends { id: string; avukatOnayi: string | null }>(satirlar: readonly T[], harita: Readonly<Record<string, AvukatOnayi>>): T[] {
  return satirlar.map((s) => (s.avukatOnayi?.trim() || !harita[s.id] ? s : { ...s, avukatOnayi: onayMetni(harita[s.id] as AvukatOnayi) }));
}

export interface OnayIstegi {
  tur: OnayTuru;
  /** `A1`…`A5`, `B1`…`B10`; or the table name of a tariff-day row. */
  id: string;
}
export interface OnaySatiri extends OnayIstegi {
  durum: "onaylanabilir" | "zaten" | "bekliyor";
  /** Why a row cannot be confirmed. */
  neden?: string;
}

/** What each requested row would do (the list a person sees before the one confirmation). */
export function avukatOnayiDenetle(depo: DosyaDeposu, istekler: readonly OnayIstegi[]): OnaySatiri[] {
  const harita = { hukuki: onaylariOku(depo, "hukuki"), tarife: onaylariOku(depo, "tarife") };
  const goruldu = new Set<string>();
  return istekler.map((i): OnaySatiri => {
    const anahtar = `${i.tur}|${i.id}`;
    if (goruldu.has(anahtar)) return { ...i, durum: "bekliyor", neden: "Aynı satır iki kez istendi." };
    goruldu.add(anahtar);
    const satir =
      i.tur === "hukuki"
        ? [...KONTROL_KURALLARI, ...BELGE_NOTLARI].find((x) => x.id === i.id)
        : TARIFE_GUNU_KURALLARI.map((k) => ({ id: k.tablo, avukatOnayi: k.avukatOnayi })).find((x) => x.id === i.id);
    if (!satir) return { ...i, durum: "bekliyor", neden: "Böyle bir satır yok." };
    if (satir.avukatOnayi?.trim() || harita[i.tur][i.id]) return { ...i, durum: "zaten" };
    return { ...i, durum: "onaylanabilir" };
  });
}

/**
 * Confirms many rows in ONE command (rule 5d): the date and the name of the person who confirms go on each row. Rows that cannot
 * be confirmed (unknown, repeated) do not stop the others: the answer's `etkinlik` says "9 onaylandı · 1 bekliyor"; a row already
 * confirmed is left as it is. Nothing is written when no row can be confirmed.
 */
export function avukatOnayiTopluYaz(ctx: Baglam, g: { komutId: string; satirlar: readonly OnayIstegi[] }): KomutSonuc {
  if (g.satirlar.length === 0) return reddet("zorunlu_alan", ["satirlar"]);
  const liste = avukatOnayiDenetle(ctx.depo, g.satirlar);
  const yazilacak = liste.filter((x) => x.durum === "onaylanabilir");
  const bekleyen = liste.filter((x) => x.durum === "bekliyor");
  if (yazilacak.length === 0) return bekleyen.length > 0 ? reddet("deger_gecersiz", ["satirlar"], { satir: bekleyen[0]?.id ?? "", neden: bekleyen[0]?.neden ?? "" }) : reddet("degisiklik_yok");
  const zaman = ctx.simdi.toISOString();
  const adimlar = [];
  const kirli = [];
  let ilk: Extract<KomutSonuc, { durum: "plan" }> | null = null;
  for (const tur of ["hukuki", "tarife"] as const) {
    const bu = yazilacak.filter((x) => x.tur === tur);
    if (bu.length === 0) continue;
    const harita = Object.fromEntries(bu.map((x) => [x.id, { kim: ctx.kim, zaman }]));
    const r = ayarYaz(ctx, { komutId: g.komutId, anahtar: ANAHTAR[tur], deger: JSON.stringify(harita) });
    if (r.durum !== "plan") return r;
    ilk ??= r;
    adimlar.push(...r.plan.adimlar);
    kirli.push(...r.plan.kirli);
  }
  if (!ilk) return reddet("degisiklik_yok");
  const zatenSayi = liste.filter((x) => x.durum === "zaten").length;
  const ozet = `${yazilacak.length} satır onaylandı${bekleyen.length ? ` · ${bekleyen.length} bekliyor (${bekleyen[0]?.neden ?? ""})` : ""}${zatenSayi ? ` · ${zatenSayi} zaten onaylıydı` : ""}`;
  return { ...ilk, plan: { ...ilk.plan, ad: "Avukat onayları kaydedildi", adimlar, kirli }, etkinlik: ozet };
}
