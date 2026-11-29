/** Deterministic comparison. Match exact text first, then only unique explicit clause numbers. */
export interface Fark {
  eski: number | null;
  yeni: number | null;
  once: string;
  sonra: string;
  tur: "Aynı" | "Taşındı" | "Değişti" | "Eklendi" | "Çıkarıldı";
}
const no = (s: string) => /^(?:madde\s+)?(\d+(?:\.\d+)*)(?:[.):-]|\s+[-–])\s*/iu.exec(s.trim())?.[1];
export function maddeFarklari(once: string, sonra: string): Fark[] {
  const satirlar = (s: string) =>
    s
      .replace(/\r\n?/g, "\n")
      .split(/\n+/)
      .filter((x) => x.trim());
  const a = satirlar(once),
    b = satirlar(sonra);
  const kullanilan = new Set<number>(),
    hedef = new Map<number, number>();
  function esle(anahtar: (s: string) => string | undefined) {
    const eski = new Map<string, number[]>(),
      yeni = new Map<string, number[]>();
    function ekle(m: Map<string, number[]>, k: string | undefined, i: number) {
      if (!k) return;
      const v = m.get(k);
      if (v) v.push(i);
      else m.set(k, [i]);
    }
    a.forEach((s, i) => {
      if (!hedef.has(i)) ekle(eski, anahtar(s), i);
    });
    b.forEach((s, i) => {
      if (!kullanilan.has(i)) ekle(yeni, anahtar(s), i);
    });
    for (const [k, l] of eski) {
      const r = yeni.get(k);
      if (l.length === 1 && r?.length === 1) {
        hedef.set(l[0]!, r[0]!);
        kullanilan.add(r[0]!);
      }
    }
  }
  esle((s) => s);
  esle(no);
  // A new or removed paragraph shifts indices. Only an inversion among matches is a move.
  const sirasiDegisen = new Set<number>();
  let enBuyuk = -1;
  for (let i = 0; i < a.length; i++) {
    const j = hedef.get(i);
    if (j === undefined) continue;
    if (j < enBuyuk) sirasiDegisen.add(i);
    enBuyuk = Math.max(enBuyuk, j);
  }
  let enKucuk = b.length;
  for (let i = a.length - 1; i >= 0; i--) {
    const j = hedef.get(i);
    if (j === undefined) continue;
    if (j > enKucuk) sirasiDegisen.add(i);
    enKucuk = Math.min(enKucuk, j);
  }
  const c: Fark[] = a.map((s, i) => {
    const j = hedef.get(i);
    return {
      eski: i + 1,
      yeni: j === undefined ? null : j + 1,
      once: s,
      sonra: j === undefined ? "" : b[j]!,
      tur: j === undefined ? "Çıkarıldı" : s !== b[j] ? "Değişti" : sirasiDegisen.has(i) ? "Taşındı" : "Aynı",
    };
  });
  b.forEach((s, j) => {
    if (!kullanilan.has(j)) c.push({ eski: null, yeni: j + 1, once: "", sonra: s, tur: "Eklendi" });
  });
  return c;
}
