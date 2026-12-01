import type { Magaza } from "./baglan";

/** Every bound expense file role (`masraf:<year>`), newest year first. The one place that knows how those roles are named. */
export function masrafRolleri(m: Magaza): string[] {
  return Object.keys(m.dosyalar).filter((r) => r.startsWith("masraf:")).sort().reverse();
}

/** The year a `masraf:<year>` role stands for, as written after the colon. */
export function masrafYili(rol: string): string {
  return rol.slice("masraf:".length);
}
