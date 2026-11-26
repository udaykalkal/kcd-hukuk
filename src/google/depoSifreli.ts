import { coz, sifrele } from "../cekirdek/sifreli";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { Depo } from "./depo";

/**
 * A store whose chosen collections hold only encrypted values (security audit M-03): the waiting list of unsent changes
 * carries names and amounts and lives in the browser, so it is encrypted at rest with the device's key (`cekirdek/sifreli`).
 *  - a write the browser cannot encrypt, or any write on a shared computer, answers `depo_yok`: the list then stays in memory;
 *  - an older plain value is read once and written back encrypted (or removed when that is not possible);
 *  - a value that no longer opens (another key) is skipped.
 */
export function depoSifreli(ic: Depo, o: { koleksiyonlar: readonly string[]; anahtarAdi: string; ortak: () => boolean }): Depo {
  /** The collection of a path; a device prefix (`<device>~collection`) is not part of its name. */
  const korunan = (yol: string): boolean => o.koleksiyonlar.includes((yol.split("/")[0] ?? "").split("~").pop() ?? "");
  const sarMi = (d: unknown): d is { sifreli: string } => typeof d === "object" && d !== null && typeof (d as { sifreli?: unknown }).sifreli === "string" && Object.keys(d).length === 1;

  async function ac(yol: string, deger: unknown): Promise<{ deger: unknown } | null> {
    if (deger === null || deger === undefined) return { deger: null };
    if (sarMi(deger)) {
      const acik = await coz(o.anahtarAdi, deger.sifreli);
      if (acik === null) return null;
      try {
        return { deger: JSON.parse(acik) as unknown };
      } catch {
        return null;
      }
    }
    // an older plain value: encrypt it now, or take it off the device
    const k = o.ortak() ? null : await sifrele(o.anahtarAdi, JSON.stringify(deger));
    if (k === null) {
      await ic.sil(yol);
      return { deger: null };
    }
    await ic.yaz(yol, { sifreli: k });
    return { deger };
  }

  return {
    async oku(yol): Promise<Sonuc<unknown | null>> {
      const s = await ic.oku(yol);
      if (!s.ok || !korunan(yol)) return s;
      return tamam((await ac(yol, s.deger))?.deger ?? null);
    },
    async yaz(yol, deger): Promise<Sonuc<void>> {
      if (!korunan(yol)) return ic.yaz(yol, deger);
      if (o.ortak()) return red("depo_yok");
      const k = await sifrele(o.anahtarAdi, JSON.stringify(deger));
      if (k === null) return red("depo_yok");
      return ic.yaz(yol, { sifreli: k });
    },
    sil: (yol) => ic.sil(yol),
    async liste(koleksiyon, sinir) {
      const s = await ic.liste(koleksiyon, sinir);
      if (!s.ok || !korunan(`${koleksiyon}/x`)) return s;
      const cikti: { yol: string; deger: unknown }[] = [];
      for (const x of s.deger) {
        const a = await ac(x.yol, x.deger);
        if (a && a.deger !== null) cikti.push({ yol: x.yol, deger: a.deger });
      }
      return tamam(cikti);
    },
  };
}
