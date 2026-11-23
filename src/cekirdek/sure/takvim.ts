/** Calendar-day arithmetic. No `Date`: the clock stays in `tarih.ts`. */

export function isoYaz(yil: number, ay: number, gun: number): string {
  return `${String(yil).padStart(4, "0")}-${String(ay).padStart(2, "0")}-${String(gun).padStart(2, "0")}`;
}

export function isoParca(iso: string): { yil: number; ay: number; gun: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return { yil: Number(m[1]), ay: Number(m[2]), gun: Number(m[3]) };
}

/** Gregorian day number. Adding days is a difference of these numbers. */
export function gunSayisi(yil: number, ay: number, gun: number): number {
  const a = Math.floor((14 - ay) / 12);
  const y = yil + 4800 - a;
  const m = ay + 12 * a - 3;
  return gun + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

export function sayidanGun(n: number): { yil: number; ay: number; gun: number } {
  const a = n + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const gun = e - Math.floor((153 * m + 2) / 5) + 1;
  const ay = m + 3 - 12 * Math.floor(m / 10);
  const yil = 100 * b + d - 4800 + Math.floor(m / 10);
  return { yil, ay, gun };
}

export function gunEkle(iso: string, n: number): string {
  const p = isoParca(iso);
  if (!p) return iso;
  const g = sayidanGun(gunSayisi(p.yil, p.ay, p.gun) + n);
  return isoYaz(g.yil, g.ay, g.gun);
}

export function gunFark(bas: string, son: string): number {
  const a = isoParca(bas);
  const b = isoParca(son);
  if (!a || !b) return 0;
  return gunSayisi(b.yil, b.ay, b.gun) - gunSayisi(a.yil, a.ay, a.gun);
}

/** 0 Sunday … 6 Saturday. 2026-11-02 is Monday. */
export function haftaGunu(iso: string): number {
  return ((1 + gunFark("2026-11-02", iso)) % 7 + 7) % 7;
}

export function artikYil(yil: number): boolean {
  return (yil % 4 === 0 && yil % 100 !== 0) || yil % 400 === 0;
}

export function ayUzunlugu(yil: number, ay: number): number {
  const u = [31, artikYil(yil) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return u[ay - 1] ?? 30;
}

/** Same calendar day n months later, clamped to the month's last day. */
export function ayEkle(iso: string, n: number): string {
  const p = isoParca(iso);
  if (!p) return iso;
  const toplam = p.ay - 1 + n;
  const yil = p.yil + Math.floor(toplam / 12);
  const ay = ((toplam % 12) + 12) % 12 + 1;
  const gun = Math.min(p.gun, ayUzunlugu(yil, ay));
  return isoYaz(yil, ay, gun);
}

export function gunYaz(iso: string): string {
  const p = isoParca(iso);
  if (!p) return iso;
  return `${String(p.gun).padStart(2, "0")}.${String(p.ay).padStart(2, "0")}.${p.yil}`;
}

export function yilOku(iso: string): number {
  return isoParca(iso)?.yil ?? 0;
}
