import type { Baglam, DosyaDeposu } from "../dosya/depo";
import { ayarYaz } from "../ayar/komut";
import { resmiTablo } from "../hukuk/tablolar";
import { reddet, type KomutSonuc } from "../ortak";
import { OFIS_ONAY_ANAHTARI, OFIS_ONAY_GECMIS_ANAHTARI, eksikRakamlar, onayKalemleri, onayHaritasi, onaylandiMi } from "./ofisOnay";
import { ayarDegeriOku } from "./ofisOnayOku";

/**
 * Office approval of many calculators in ONE command (rule 5c, task 20-K-13): each id is checked as the single "Onayla" is
 * (`eksikRakamlar`: no table figure missing); the ones that cannot be approved are listed with the reason and never fail the
 * batch; every approval is still its own entry in the map and its own line of the history, and can be taken back singly.
 */
export interface OfisOnaySatiri {
  id: string;
  ad: string;
  durum: "onaylanabilir" | "zaten" | "bekliyor";
  neden?: string;
  /** The tables whose figures are missing (the reason in data). */
  eksik?: string[];
}

const TABLO_ADI = (depo: DosyaDeposu, t: string): string => resmiTablo(depo, t)?.tanim.baslik ?? t;

/** What approving each id would do: the list a person sees before the one confirmation. */
export function ofisOnayTopluDenetle(depo: DosyaDeposu, idler: readonly string[]): OfisOnaySatiri[] {
  const kalemler = onayKalemleri();
  const harita = onayHaritasi(ayarDegeriOku(depo, OFIS_ONAY_ANAHTARI));
  const goruldu = new Set<string>();
  return idler.map((id): OfisOnaySatiri => {
    const k = kalemler.find((x) => x.id === id);
    if (!k) return { id, ad: id, durum: "bekliyor", neden: "Böyle bir hesap yok." };
    if (goruldu.has(id)) return { id, ad: k.ad, durum: "bekliyor", neden: "Aynı hesap iki kez istendi." };
    goruldu.add(id);
    if (onaylandiMi(harita, id)) return { id, ad: k.ad, durum: "zaten" };
    const eksik = eksikRakamlar(k, (t) => (resmiTablo(depo, t)?.satirlar.length ?? 0) > 0);
    if (eksik.length > 0) return { id, ad: k.ad, durum: "bekliyor", eksik, neden: `Önce Resmî tablolar'a rakamı girin: ${eksik.map((t) => TABLO_ADI(depo, t)).join(", ")}.` };
    return { id, ad: k.ad, durum: "onaylanabilir" };
  });
}

export function ofisOnayTopluYaz(ctx: Baglam, g: { komutId: string; idler: readonly string[]; not?: string }): KomutSonuc {
  if (g.idler.length === 0) return reddet("zorunlu_alan", ["idler"]);
  const liste = ofisOnayTopluDenetle(ctx.depo, g.idler);
  const yazilacak = liste.filter((x) => x.durum === "onaylanabilir");
  const bekleyen = liste.filter((x) => x.durum === "bekliyor");
  if (yazilacak.length === 0) return bekleyen.length > 0 ? reddet("deger_gecersiz", ["idler"], { satir: bekleyen[0]?.id ?? "", neden: bekleyen[0]?.neden ?? "" }) : reddet("degisiklik_yok");
  const zaman = ctx.simdi.toISOString();
  const not = g.not?.trim() ? { not: g.not.trim() } : {};
  const harita = Object.fromEntries(yazilacak.map((x) => [x.id, { kim: ctx.kim, zaman, ...not }]));
  const gecmis = yazilacak.map((x) => ({ id: x.id, ne: "onay", kim: ctx.kim, zaman, ...not }));
  const a = ayarYaz(ctx, { komutId: g.komutId, anahtar: OFIS_ONAY_ANAHTARI, deger: JSON.stringify(harita) });
  if (a.durum !== "plan") return a;
  const b = ayarYaz(ctx, { komutId: g.komutId, anahtar: OFIS_ONAY_GECMIS_ANAHTARI, deger: JSON.stringify(gecmis) });
  if (b.durum !== "plan") return b;
  const zatenSayi = liste.filter((x) => x.durum === "zaten").length;
  const ozet = `${yazilacak.length} onaylandı${bekleyen.length ? ` · ${bekleyen.length} bekliyor (${bekleyen[0]?.neden ?? ""})` : ""}${zatenSayi ? ` · ${zatenSayi} zaten onaylıydı` : ""}`;
  return { ...a, plan: { ...a.plan, ad: "Ofis onayları kaydedildi", adimlar: [...a.plan.adimlar, ...b.plan.adimlar], kirli: [...a.plan.kirli, ...b.plan.kirli] }, etkinlik: ozet };
}
