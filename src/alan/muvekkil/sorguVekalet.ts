/** A power of attorney the office holds for a client (publish 3.4), kept with the office settings. */
export interface Vekalet {
  tarih: string;
  noter: string;
  yevmiye: string;
  yetkiler: string[];
  /** The last day it holds; "" for one without an end. */
  sonGun: string;
  not: string;
}
export const VEKALET_ONEKI = "vekalet.";
/** The special powers a lawyer checks before acting (HMK m. 74 and the usual enforcement ones). */
export const OZEL_YETKILER = ["Sulh", "Feragat", "Kabul", "Ahzu kabz", "Başkasını tevkil", "Arabuluculuk"] as const;

const gunler = (iso: string): number => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000;

export function vekaletler(deger: unknown): Vekalet[] {
  return Array.isArray(deger) ? deger.filter((x): x is Vekalet => typeof x === "object" && x !== null && typeof (x as Vekalet).tarih === "string" && Array.isArray((x as Vekalet).yetkiler)) : [];
}

/** Those that have ended or end within `gun` days, soonest first. */
export function vekaletUyarilari(ayarlar: Readonly<Record<string, unknown>>, bugun: string, gun = 30): { muvekkil: string; sonGun: string; kalan: number }[] {
  return Object.entries(ayarlar)
    .filter(([k]) => k.startsWith(VEKALET_ONEKI))
    .flatMap(([k, d]) => vekaletler(d).filter((v) => /^\d{4}-\d{2}-\d{2}$/.test(v.sonGun)).map((v) => ({ muvekkil: k.slice(VEKALET_ONEKI.length), sonGun: v.sonGun, kalan: gunler(v.sonGun) - gunler(bugun) })))
    .filter((u) => u.kalan <= gun)
    .sort((a, b) => a.kalan - b.kalan);
}

/** Where one power of attorney stands today: Geçerli (no end, or more than 30 days left), Yaklaşıyor (30 days or fewer, today included), Bitti (the end day has passed). */
export function vekaletDurumu(sonGun: string, bugun: string, gun = 30): { ad: "Geçerli" | "Yaklaşıyor" | "Bitti"; ton: "green" | "orange" | "red"; kalan: number | null } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sonGun)) return { ad: "Geçerli", ton: "green", kalan: null };
  const kalan = gunler(sonGun) - gunler(bugun);
  if (kalan < 0) return { ad: "Bitti", ton: "red", kalan };
  return kalan <= gun ? { ad: "Yaklaşıyor", ton: "orange", kalan } : { ad: "Geçerli", ton: "green", kalan };
}
