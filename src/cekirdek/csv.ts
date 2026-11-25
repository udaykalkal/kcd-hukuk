/** A cell that a spreadsheet would run as a formula (starts with = + @ or a dash before a non-digit) is written as text. */
function hucre(h: string): string {
  const s = /^[=+@\t\r]/.test(h) || /^-(?![\d.,\s])/.test(h) ? `'${h}` : h;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * A CSV the Turkish Excel opens as it is: semicolon between cells, a byte-order mark first (so ç ğ ı ö ş ü survive), lines
 * ending in CRLF. Amounts are given as the text the page shows ("1.250,50 TL"); nothing is calculated here.
 */
export function csvMetni(basliklar: readonly string[], satirlar: readonly (readonly string[])[]): string {
  return `﻿${[basliklar, ...satirlar].map((s) => s.map(hucre).join(";")).join("\r\n")}\r\n`;
}
