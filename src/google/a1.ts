/** A1 notation helpers shared by the Sheets adapter and its fake. Pure. */

export interface Aralik {
  sekme: string | null;
  /** 1-based, inclusive. `null` end means the range is open (`A2:C`). */
  sutun1: number;
  satir1: number;
  sutun2: number | null;
  satir2: number | null;
}

export function sutunNo(harf: string): number {
  let n = 0;
  for (const c of harf.toUpperCase()) n = n * 26 + (c.charCodeAt(0) - 64);
  return n;
}

export function sutunAd(no: number): string {
  let s = "";
  let n = no;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function sekmeAdi(ad: string): string {
  return `'${ad.replace(/'/g, "''")}'`;
}

/** `'Tab'!A1:C3`, `A1:C3`, `A:C`, `A2:C`, `A1`, and a whole tab `'Tab'`. Returns null for anything else. */
export function araligiOku(metin: string): Aralik | null {
  let sekme: string | null = null;
  let gövde = metin;
  const ayrac = metin.lastIndexOf("!");
  // a whole tab: just its quoted name
  if (ayrac < 0 && metin.length >= 2 && metin.startsWith("'") && metin.endsWith("'")) return { sekme: metin.slice(1, -1).replace(/''/g, "'"), sutun1: 1, satir1: 1, sutun2: null, satir2: null };
  if (ayrac >= 0) {
    const ham = metin.slice(0, ayrac);
    sekme = ham.startsWith("'") && ham.endsWith("'") ? ham.slice(1, -1).replace(/''/g, "'") : ham;
    gövde = metin.slice(ayrac + 1);
  }
  const m = gövde.match(/^([A-Za-z]{1,3})(\d*)(?::([A-Za-z]{1,3})(\d*))?$/);
  if (!m) return null;
  const sutun1 = sutunNo(m[1] ?? "");
  const satir1 = m[2] ? Number(m[2]) : 1;
  if (m[3] === undefined) return { sekme, sutun1, satir1, sutun2: sutun1, satir2: m[2] ? satir1 : null };
  return { sekme, sutun1, satir1, sutun2: sutunNo(m[3]), satir2: m[4] ? Number(m[4]) : null };
}

export function araligiYaz(a: { sekme: string; sutun1: number; satir1: number; sutun2: number; satir2: number }): string {
  return `${sekmeAdi(a.sekme)}!${sutunAd(a.sutun1)}${a.satir1}:${sutunAd(a.sutun2)}${a.satir2}`;
}
