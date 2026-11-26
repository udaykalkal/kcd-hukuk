import type { Rehber } from "../kisi/rehber";
import type { BugunVeri } from "../bugun/sorgular";
import { gunEkle } from "./izgara";
import { takvimOgeleri, type TakvimOgesi } from "./ogeler";

/** A hearing whose day has passed with no result entered, as one line of the list. The title is built from its fields, never its number. */
export interface SonucsuzDurusma {
  kayitNo: string;
  gun: string;
  saat: string;
  /** The court, else the dosya number, else "Duruşma · 12.03.2025". */
  baslik: string;
  mahkeme: string;
  esas: string;
  dosyaNo: string;
  muvekkil: string;
  karsi: string;
  sorumlu: string;
  /** Older than twelve months. */
  eski: boolean;
}

export interface SonucsuzSonuc {
  /** Newest first. */
  yeni: SonucsuzDurusma[];
  /** Older than twelve months, newest first; not part of the notice number. */
  eski: SonucsuzDurusma[];
}

const yerelGun = (simdi: Date): string => new Date(simdi.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);

/** Hearings with no result, for the people given (none: everybody), split at one year before today. */
export function sonucsuzDurusmalar(v: BugunVeri, p: { simdi: Date; kisiler?: readonly string[]; rehber?: Rehber }): SonucsuzSonuc {
  const bugun = yerelGun(p.simdi);
  const sinir = gunEkle(bugun, -365);
  const kisiler: (string | undefined)[] = p.kisiler && p.kisiler.length > 0 ? [...p.kisiler] : [undefined];
  const gorulen = new Map<string, TakvimOgesi>();
  for (const k of kisiler) {
    for (const o of takvimOgeleri(v, { bas: "0001-01-01", son: bugun, simdi: p.simdi, turler: ["durusma", "arabuluculuk"], ...(p.rehber ? { rehber: p.rehber } : {}), ...(k ? { kisi: k } : {}) })) {
      if (o.durum === "gecmis_sonucsuz") gorulen.set(o.id, o);
    }
  }
  const hepsi = [...gorulen.values()]
    .sort((a, b) => b.gun.localeCompare(a.gun) || (b.saat ?? "").localeCompare(a.saat ?? "") || a.kayitNo.localeCompare(b.kayitNo))
    .map((o): SonucsuzDurusma => ({ kayitNo: o.kayitNo, gun: o.gun, saat: o.saat ?? "", baslik: o.baslik, mahkeme: o.yer, esas: o.esas, dosyaNo: o.dosyaNo, muvekkil: o.muvekkil, karsi: o.karsi, sorumlu: o.kisiler.join(", "), eski: o.gun < sinir }));
  return { yeni: hepsi.filter((x) => !x.eski), eski: hepsi.filter((x) => x.eski) };
}

/** The text a search looks in. */
export const sonucsuzMetni = (x: SonucsuzDurusma): string => [`${x.gun.slice(8, 10)}.${x.gun.slice(5, 7)}.${x.gun.slice(0, 4)}`, x.saat, x.mahkeme, x.esas, x.dosyaNo, x.muvekkil, x.karsi, x.sorumlu].join(" ");
