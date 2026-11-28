import { kayitAnahtari, type RowRef } from "../../cekirdek/kayit";
import type { Adim } from "../../veri/plan";
import { sorumluDegistir } from "../ayar/komut";
import { reddet, type KomutSonuc } from "../ortak";
import type { Baglam } from "./depo";
import { dosyaDurumSec } from "./durum";

/** Changed cells one save may carry per workbook: the relay re-reads two cells for each and takes at most 200 in a request. */
export const TOPLU_HUCRE_SINIRI = 90;

export interface TopluGirdi {
  komutId: string;
  dosyalar: string[];
  /** The new responsible lawyer; absent leaves it. */
  sorumlu?: string;
  /** The new status; absent leaves it. */
  durum?: string;
  /** The previous lawyer's open tasks and deadlines on these files move too. */
  acikIsler?: boolean;
}

/** Two writes to one row become one step, so the row's guard and its "updated" stamp are written once. */
function birlestir(adimlar: readonly Adim[]): Adim[] {
  const cikti: Adim[] = [];
  const yerler = new Map<string, number>();
  for (const a of adimlar) {
    if (a.tur !== "yaz") {
      cikti.push(a);
      continue;
    }
    const anahtar = `${a.ref.dosya}|${a.ref.sekmeId}|${kayitAnahtari(a.ref.kayitNo)}`;
    const yer = yerler.get(anahtar);
    const eski = yer === undefined ? undefined : cikti[yer];
    if (yer === undefined || eski?.tur !== "yaz") {
      yerler.set(anahtar, cikti.length);
      cikti.push(a);
      continue;
    }
    const hucreler = new Map(eski.hucreler.map((h) => [h.alan, h]));
    for (const h of a.hucreler) hucreler.set(h.alan, { ...h, once: hucreler.get(h.alan)?.once ?? h.once });
    cikti[yer] = { ...eski, hucreler: [...hucreler.values()] };
  }
  return cikti;
}

/**
 * "Toplu değiştir" (publish 1.34): one lawyer and/or one status for many files, in one plan, undone as one. A file that
 * already has the value is passed over; any other refusal stops the whole save.
 */
export function topluDosyaDegistir(ctx: Baglam, g: TopluGirdi): KomutSonuc {
  const dosyalar = [...new Map(g.dosyalar.map((n) => [kayitAnahtari(n), n])).values()];
  if (dosyalar.length === 0) return reddet("zorunlu_alan", ["dosyalar"]);
  if (!g.sorumlu && !g.durum) return reddet("zorunlu_alan", ["sorumlu"]);
  const adimlar: Adim[] = [];
  const kirli: RowRef[] = [];
  const degisen = new Set<string>();
  for (const no of dosyalar) {
    const parcalar: KomutSonuc[] = [];
    if (g.durum) parcalar.push(dosyaDurumSec(ctx, { komutId: g.komutId, dosya: no, durum: g.durum }));
    if (g.sorumlu) parcalar.push(sorumluDegistir(ctx, { komutId: g.komutId, tur: "dosya", no, sorumlu: g.sorumlu, acikIsler: g.acikIsler ?? false }));
    for (const p of parcalar) {
      if (p.durum !== "plan") {
        if (p.kod === "degisiklik_yok") continue;
        return p;
      }
      adimlar.push(...p.plan.adimlar);
      kirli.push(...p.plan.kirli);
      degisen.add(no);
    }
  }
  if (degisen.size === 0) return reddet("degisiklik_yok");
  const tek = birlestir(adimlar);
  const hucre = new Map<string, number>();
  for (const a of tek) if (a.tur === "yaz") hucre.set(a.ref.dosya, (hucre.get(a.ref.dosya) ?? 0) + a.hucreler.length);
  if ([...hucre.values()].some((n) => n > TOPLU_HUCRE_SINIRI)) return reddet("toplu_cok");
  const ne = [g.sorumlu ? `sorumlu ${g.sorumlu}` : "", g.durum ?? ""].filter(Boolean).join(" · ");
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Toplu değişiklik", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: tek, kirli },
    uyarilar: [],
    etkinlik: `Toplu değişiklik · ${degisen.size} dosya · ${ne}`,
  };
}
