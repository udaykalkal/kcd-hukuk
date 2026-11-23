import { describe, expect, it } from "vitest";
import { depoSahte } from "../google/depo.sahte";
import type { SheetsPlug } from "../google/sheets";
import { sheetsSahte } from "../google/sheets.sahte";
import { oturumKur } from "./oturum";
import { SAHTE_BAGLANTI_DOSYASI, sahteOfisKur } from "./sahteOfis";

const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Refuses the Nth `bilgi` after the first write, so each read after the write is refused in turn (the plan touches two files). */
async function dene(hangisi: number) {
  const sheets = sheetsSahte();
  sahteOfisKur(sheets);
  let yazildi = false;
  let sonra = 0;
  let engellendi = 0;
  const plug: SheetsPlug = {
    ...sheets,
    yaz: async (d, a, v) => {
      const s = await sheets.yaz(d, a, v);
      yazildi = true;
      return s;
    },
    bilgi: async (d) => {
      if (yazildi) {
        sonra += 1;
        if (sonra === hangisi) {
          engellendi += 1;
          return { ok: false, kod: "kota" };
        }
      }
      return sheets.bilgi(d);
    },
  };
  let n = 0;
  const oturum = oturumKur({ depo: depoSahte(), sheets: async () => plug, simdi: () => new Date("2026-11-23T07:00:00Z"), uuid: () => `u${++n}`, cihaz: "test", bekle: async () => {} });
  await oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await oturum.baglan();
  await oturum.kisiSec("ayse@example.test", "gizli1");
  yazildi = false;
  sonra = 0;
  const y = await oturum.komut("ayarYaz", { komutId: "k1", anahtar: "otomatikKilit", deger: "60" });
  return { y, oturum, engellendi };
}

describe("a store that fell behind the sheet", () => {
  it("when the read after a write is refused (budget or network), it is read again and the store catches up", async () => {
    let bulundu = false;
    for (const h of [1, 2, 3, 4, 5]) {
      const { y, oturum, engellendi } = await dene(h);
      if (y.yanit.durum !== "yazildi" || engellendi === 0) continue;
      const deger = () => oturum.al().magaza?.baglanti?.ayarlar.otomatikKilit;
      if (deger() === 60) continue; // the refused read was not the refresh
      bulundu = true;
      for (let i = 0; i < 80 && deger() !== 60; i++) await bekle(25);
      expect(deger()).toBe(60);
    }
    expect(bulundu).toBe(true);
  });
});
