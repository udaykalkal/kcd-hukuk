import type { TabloDegeri } from "../../../alan/hukuk/sorgular";

const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/** "01.07.2026 – 31.12.2026" (an open last period: "01.07.2026 ve sonrası"). */
export const donemAraligi = (d: TabloDegeri["donem"]): string => (d.bit ? `${trGun(d.bas)} – ${trGun(d.bit)}` : `${trGun(d.bas)} ve sonrası`);

/** What a result card adds to the table's line: the period the figure was read from and where it came from. */
export const donemSatiri = (t: TabloDegeri): string => ` · ${donemAraligi(t.donem)} dönemi · Kaynak: ${t.kaynak}`;

/** The quiet notice for a day after the last approved period (the plan's exact sentence, then the last period). */
export const sonDonemMetni = (t: TabloDegeri): string => `Seçilen tarih son onaylı dönemden sonradır. Son onaylı dönem: ${donemAraligi(t.donem)}.`;
