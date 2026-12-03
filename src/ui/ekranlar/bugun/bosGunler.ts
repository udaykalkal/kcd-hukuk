import { ayAdi, gunAdi, gunNo, haftaGunu } from "../../../alan/bugun/sorgular";

/** One day of the list: its date and whether anything stands on it (a task finished on this page still counts). */
export interface GunDurumu {
  gun: string;
  dolu: boolean;
}

/** What the list draws: a day with work (its block), today when empty (one row of its own), or a run of empty days (one quiet row). */
export type GunBlogu = { tur: "gun"; gun: string } | { tur: "bugunBos"; gun: string } | { tur: "bos"; gunler: string[] };

/** Days with work keep their block; consecutive empty days merge into one row; today is never merged away. */
export function bosGunGrupla(gunler: readonly GunDurumu[], bugun: string): GunBlogu[] {
  const cikti: GunBlogu[] = [];
  for (const g of gunler) {
    if (g.dolu) cikti.push({ tur: "gun", gun: g.gun });
    else if (g.gun === bugun) cikti.push({ tur: "bugunBos", gun: g.gun });
    else {
      const son = cikti[cikti.length - 1];
      if (son?.tur === "bos") son.gunler.push(g.gun);
      else cikti.push({ tur: "bos", gunler: [g.gun] });
    }
  }
  return cikti;
}

/** "5–7 Aralık · boş", "Pazar 6 Aralık · boş", "30 Kasım – 1 Aralık · boş"; today: "Bugün · Perşembe 3 Aralık · iş yok". */
export function bosGunEtiketi(b: Exclude<GunBlogu, { tur: "gun" }>): string {
  if (b.tur === "bugunBos") return `Bugün · ${gunAdi(b.gun)} ${gunNo(b.gun)} ${ayAdi(b.gun)} · iş yok`;
  const ilk = b.gunler[0] ?? "";
  const son = b.gunler[b.gunler.length - 1] ?? ilk;
  if (b.gunler.length === 1) return `${gunAdi(ilk)} ${gunNo(ilk)} ${ayAdi(ilk)} · boş`;
  return ayAdi(ilk) === ayAdi(son) ? `${gunNo(ilk)}–${gunNo(son)} ${ayAdi(son)} · boş` : `${gunNo(ilk)} ${ayAdi(ilk)} – ${gunNo(son)} ${ayAdi(son)} · boş`;
}

const BAS_HARF = ["P", "P", "S", "Ç", "P", "C", "C"];
/** The grey weekday initial above a number of the strip: P S Ç P C C P from Monday (index by `haftaGunu`, 0 = Sunday). */
export const gunBasHarfi = (iso: string): string => BAS_HARF[haftaGunu(iso)] ?? "";
