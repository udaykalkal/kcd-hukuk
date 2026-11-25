/** The days a calendar view draws; pure date arithmetic on `YYYY-AA-GG` strings, the week starts on Monday. */
export const gunEkle = (iso: string, n: number): string => new Date(new Date(`${iso}T12:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

/** The Monday on or before a day. */
export const pazartesi = (iso: string): string => gunEkle(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));

/** 0 = Monday ... 6 = Sunday. */
export const haftaSirasi = (iso: string): number => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;

/** Monday to Sunday of the week that holds the day. */
export function haftaIzgarasi(gun: string): string[] {
  const p = pazartesi(gun);
  return Array.from({ length: 7 }, (_, i) => gunEkle(p, i));
}

/** The ISO week number (the week of its Thursday; the week starts on Monday): 23 Kasım 2026 is in week 48. */
export function haftaNo(gun: string): number {
  const persembe = gunEkle(pazartesi(gun), 3);
  const ocak1 = `${persembe.slice(0, 4)}-01-01`;
  return Math.floor(((new Date(`${persembe}T12:00:00Z`).getTime() - new Date(`${ocak1}T12:00:00Z`).getTime()) / 86_400_000) / 7) + 1;
}

export interface AyHucresi {
  gun: string;
  /** False for the neighbouring months' days that only fill the first and last row (drawn dimmed). */
  buAy: boolean;
}

/** Six rows of seven: from the Monday on or before the 1st; the days of other months are marked `buAy: false`. */
export function ayIzgarasi(gun: string): AyHucresi[] {
  const ay = gun.slice(0, 7);
  const ilk = pazartesi(`${ay}-01`);
  return Array.from({ length: 42 }, (_, i) => {
    const g = gunEkle(ilk, i);
    return { gun: g, buAy: g.slice(0, 7) === ay };
  });
}

/** The first day of the month `n` months from the one the day is in. */
export const ayEkle = (gun: string, n: number): string => {
  const a = Number(gun.slice(5, 7)) - 1 + n;
  const yil = Number(gun.slice(0, 4)) + Math.floor(a / 12);
  const ay = ((a % 12) + 12) % 12;
  return `${String(yil).padStart(4, "0")}-${String(ay + 1).padStart(2, "0")}-01`;
};

/** The same day of the month `n` months on (the last day when that month is shorter: 31 Ocak + 1 gives 28 Şubat). */
export function ayKaydir(gun: string, n: number): string {
  const ilk = ayEkle(gun, n);
  const sonGun = new Date(Date.UTC(Number(ilk.slice(0, 4)), Number(ilk.slice(5, 7)), 0)).getUTCDate();
  return `${ilk.slice(0, 8)}${String(Math.min(Number(gun.slice(8, 10)), sonGun)).padStart(2, "0")}`;
}

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"] as const;
export const ayAdi = (iso: string): string => AYLAR[Number(iso.slice(5, 7)) - 1] ?? "";
const sayi = (iso: string): number => Number(iso.slice(8, 10));

/** "24–30 Kasım 2026", "30 Kasım – 6 Aralık 2026", "28 Aralık 2026 – 3 Ocak 2027". */
export function haftaMetni(gun: string): string {
  const g = haftaIzgarasi(gun);
  const a = g[0] ?? gun;
  const b = g[6] ?? gun;
  if (a.slice(0, 7) === b.slice(0, 7)) return `${sayi(a)}–${sayi(b)} ${ayAdi(a)} ${a.slice(0, 4)}`;
  if (a.slice(0, 4) === b.slice(0, 4)) return `${sayi(a)} ${ayAdi(a)} – ${sayi(b)} ${ayAdi(b)} ${a.slice(0, 4)}`;
  return `${sayi(a)} ${ayAdi(a)} ${a.slice(0, 4)} – ${sayi(b)} ${ayAdi(b)} ${b.slice(0, 4)}`;
}

/** "Kasım 2026". */
export const ayMetni = (gun: string): string => `${ayAdi(gun)} ${gun.slice(0, 4)}`;

/** "3 Aralık 2026". */
export const gunMetni = (iso: string): string => `${sayi(iso)} ${ayAdi(iso)} ${iso.slice(0, 4)}`;

const GUN_ADI = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"] as const;
const GUN_KISA = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"] as const;
/** "Pzt", "Sal", ... "Cmt", "Paz": three letters that tell the seven days apart. */
export const gunKisaAdi = (iso: string): string => GUN_KISA[new Date(`${iso}T12:00:00Z`).getUTCDay()] ?? "";

export const gunAdi = (iso: string): string => GUN_ADI[new Date(`${iso}T12:00:00Z`).getUTCDay()] ?? "";
