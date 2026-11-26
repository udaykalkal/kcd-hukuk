import type { Deger } from "../cekirdek/kayit";

/**
 * A short hash of the cells the executor's guard read right before a write. The relay reads the same ranges again inside
 * its write turn and compares: a different hash means someone wrote in between (PLAN 4a.3). The same function, byte for
 * byte, is `beklenenOzeti` in `hizmet/aktarici/tabloDeposu.mjs`; both have a test with the same known value.
 */
export function beklenenOzeti(araliklar: readonly (readonly (readonly Deger[])[])[]): string {
  const duz = araliklar
    .map((r) => {
      const satirlar = r.map((s) => {
        const h = s.map((x) => (x === null || x === undefined ? "" : String(x)));
        while (h.length && h[h.length - 1] === "") h.pop();
        return h;
      });
      while (satirlar.length && satirlar[satirlar.length - 1]?.length === 0) satirlar.pop();
      return JSON.stringify(satirlar);
    })
    .join("|");
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < duz.length; i++) {
    const c = duz.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
