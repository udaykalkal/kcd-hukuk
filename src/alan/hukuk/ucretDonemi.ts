import { tarihOku } from "../../cekirdek/tarih";

export function ucretDonemi(ad: string): { bas: string; son: string } | null {
  const m = /^(\d{4}-\d{2}-\d{2}) – (\d{4}-\d{2}-\d{2})$/.exec(ad);
  if (!m) return null;
  const [bas, son] = [m[1]!, m[2]!];
  return tarihOku(bas).ok && tarihOku(son).ok && bas <= son ? { bas, son } : null;
}

/** One approved gross amount must cover the requested interval. An undated legacy figure remains identifiable. */
export function donemUcreti(rows: readonly { a: string; b: string }[], bas: string, son = bas): string | undefined {
  const dated = rows.filter((r) => ucretDonemi(r.a));
  if (!dated.length) return rows.find((r) => r.a === "Brüt asgari ücret")?.b;
  if (!tarihOku(bas).ok || !tarihOku(son).ok || son < bas) return undefined;
  const matching = dated.filter((r) => {
    const d = ucretDonemi(r.a)!;
    return d.bas <= son && bas <= d.son;
  });
  const first = matching[0];
  if (matching.length !== 1 || !first) return undefined;
  const d = ucretDonemi(first.a)!;
  return d.bas <= bas && son <= d.son ? first.b : undefined;
}

export function aylikUcretler(rows: readonly { a: string; b: string }[], yil: string): string[] | null {
  if (!/^\d{4}$/.test(yil)) return null;
  const aylar: string[] = [];
  for (let ay = 1; ay <= 12; ay++) {
    const bas = yil + "-" + String(ay).padStart(2, "0") + "-01";
    const son = new Date(Date.UTC(Number(yil), ay, 0)).toISOString().slice(0, 10);
    const tutar = donemUcreti(rows, bas, son);
    if (tutar === undefined) return null;
    aylar.push(tutar);
  }
  return aylar;
}
