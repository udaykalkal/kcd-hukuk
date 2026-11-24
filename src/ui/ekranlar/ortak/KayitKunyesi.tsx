/** A day as the lawyer writes it: 2026-11-24 or 24.11.2026 in, "24.11.2026" out; anything else is shown as it came. */
export function trGun(g: string | undefined): string {
  const t = (g ?? "").trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : t;
}

/** "24.11.2026 10:30", "24.11.2026" or "10:30": the day and hour of a record, whichever is known. */
export function trGunSaat(gun: string | undefined, saat?: string): string {
  return [trGun(gun), (saat ?? "").trim()].filter(Boolean).join(" ");
}

/**
 * The one muted line under a window's title that names the record the window acts on: its title, then the dosya number
 * and (when known) the day and hour. Every window of the row actions starts with it.
 */
export function KayitKunyesi({ baslik, dosya, gun, saat }: { baslik: string; dosya?: string | undefined; gun?: string | undefined; saat?: string | undefined }) {
  const parcalar = [baslik.trim(), (dosya ?? "").trim(), trGunSaat(gun, saat)].filter(Boolean);
  if (parcalar.length === 0) return null;
  return <p className="small muted ke-kunye">{parcalar.join(" · ")}</p>;
}
