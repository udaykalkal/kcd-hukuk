import { describe, expect, it } from "vitest";
import { depoSahte } from "../google/depo.sahte";
import type { SheetsPlug } from "../google/sheets";
import { sheetsSahte } from "../google/sheets.sahte";
import { oturumKur } from "./oturum";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA, sahteOfisKur } from "./sahteOfis";

const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Refuses the Nth read after the first write, so each read after the write is refused in turn (the plan touches two files).
 * The command ties a Gelir row: Gelir is read in full again after a save (its other tabs may hold formulas), so the refused read
 * is the reload and the store must catch up later.
 */
async function dene(hangisi: number) {
  const sheets = sheetsSahte();
  sahteOfisKur(sheets);
  const GELIR = SAHTE_DOSYA.gelir ?? "";
  sheets.elleYaz(GELIR, "KCD Tahsilatlar", 2, 1, "T-0001");
  sheets.elleYaz(GELIR, "KCD Tahsilatlar", 2, 4, "Ada");
  sheets.elleYaz(GELIR, "KCD Tahsilatlar", 2, 8, "10,00");
  sheets.elleYaz(GELIR, "KCD Tahsilatlar", 2, 19, "Tahsil edildi");
  let yazildi = false;
  let sonra = 0;
  let engellendi = 0;
  const say = (): boolean => {
    if (!yazildi) return false;
    sonra += 1;
    if (sonra !== hangisi) return false;
    engellendi += 1;
    return true;
  };
  const plug: SheetsPlug = {
    ...sheets,
    yazCok: async (d, l) => {
      const s = await sheets.yazCok(d, l);
      yazildi = true;
      return s;
    },
    bilgi: async (d) => (say() ? { ok: false, kod: "kota" } : sheets.bilgi(d)),
    okuCok: async (d, a) => (say() ? { ok: false, kod: "kota" } : sheets.okuCok(d, a)),
  };
  let n = 0;
  const oturum = oturumKur({ depo: depoSahte(), sheets: async () => plug, simdi: () => new Date("2026-11-23T07:00:00Z"), uuid: () => `u${++n}`, cihaz: "test", bekle: async () => {} });
  await oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await oturum.baglan();
  await oturum.kisiSec("ayse@example.test", "gizli1");
  yazildi = false;
  sonra = 0;
  const y = await oturum.komut("kayitMuvekkileBagla", { komutId: "k1", tur: "tahsilat", kayitNolar: ["T-0001"], muvekkil: "M-0001" });
  return { y, oturum, engellendi };
}

describe("a store that fell behind the sheet", () => {
  it("when the read after a write is refused (budget or network), it is read again and the store catches up", async () => {
    let bulundu = false;
    for (const h of [1, 2, 3, 4, 5]) {
      const { y, oturum, engellendi } = await dene(h);
      if (y.yanit.durum !== "yazildi" || engellendi === 0) continue;
      const deger = () => oturum.al().magaza?.dosyalar.gelir?.tablolar.flatMap((t) => t.okuma?.kayitlar ?? []).find((k) => k.kayitNo === "T-0001")?.alanlar.muvekkilNo?.ham;
      if (deger() === "M-0001") continue; // the refused read was not the refresh
      bulundu = true;
      for (let i = 0; i < 80 && deger() !== "M-0001"; i++) await bekle(25);
      expect(deger()).toBe("M-0001");
    }
    expect(bulundu).toBe(true);
  });
});
