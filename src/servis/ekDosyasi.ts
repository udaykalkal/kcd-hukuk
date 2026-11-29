import { belgeOzu } from "./belgeOzu";
import { zipYap } from "./disaAktar";

/** Byte-preserving exhibit bundle. The manifest describes source files in lawyer-selected order. */
export async function ekDosyasiYap(dosya: string, ekler: readonly { dosya: File; sayfa: string }[]) {
  if (!ekler.length || ekler.length > 100 || ekler.reduce((n, e) => n + e.dosya.size, 0) > 50 * 1024 * 1024)
    throw new Error("Ek paketi en çok 100 dosya ve toplam 50 MB içerebilir.");
  const kayitlar = [];
  const parcalar: [string, Uint8Array][] = [];
  for (const [i, e] of ekler.entries()) {
    const b = new Uint8Array(await e.dosya.arrayBuffer());
    const ad = String(i + 1).padStart(3, "0") + "-" + (e.dosya.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_") || "ek");
    const oz = await belgeOzu(b);
    parcalar.push([ad, b]);
    kayitlar.push({
      sira: i + 1,
      asli: e.dosya.name,
      paketAdi: ad,
      sayfa: e.sayfa.trim(),
      boyut: b.length,
      sha256: oz,
    });
  }
  parcalar.push(["ek-listesi.json", new TextEncoder().encode(JSON.stringify({ dosya, ekler: kayitlar }, null, 2))]);
  return zipYap(parcalar);
}
