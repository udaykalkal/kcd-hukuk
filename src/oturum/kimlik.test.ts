import { describe, expect, it } from "vitest";
import { depoSahte } from "../google/depo.sahte";
import { sheetsSahte } from "../google/sheets.sahte";
import { isaretciSec } from "./isaretci";
import { oturumKur } from "./oturum";
import { sahteOfisKur } from "./sahteOfis";

const BAGLANTI = "baglantiDosyasiId000001";

async function kur(kimlik: string | null, otomatikBaglan = false) {
  const sheets = sheetsSahte();
  sahteOfisKur(sheets, []);
  const depo = depoSahte();
  let n = 0;
  await isaretciSec(depo, BAGLANTI, () => "u0", new Date("2026-11-23T07:00:00Z"));
  const oturum = oturumKur({ depo, sheets: async () => sheets, simdi: () => new Date("2026-11-23T07:00:00Z"), uuid: () => `u${++n}`, cihaz: "test", kimlik: async () => kimlik, otomatikBaglan });
  return { oturum };
}

describe("the host proves who is at the keyboard (relay sign-in, Y-49)", () => {
  it("connect chooses the person from the proved e-mail: no password, no HESAPLAR read", async () => {
    const { oturum } = await kur("AYSE@example.test");
    await oturum.ac();
    expect(oturum.al().profil).toBeNull();
    await oturum.baglan();
    expect(oturum.al().asama).toBe("bagli");
    expect(oturum.al().profil).toEqual({ eposta: "ayse@example.test", kisa: "AY" });
    expect(oturum.al().red).toBeNull();
  });

  it("an e-mail that is not an active team row connects but chooses nobody, and says why", async () => {
    const { oturum } = await kur("yabanci@example.test");
    await oturum.ac();
    await oturum.baglan();
    expect(oturum.al().asama).toBe("bagli");
    expect(oturum.al().profil).toBeNull();
    expect(oturum.al().red).toEqual({ kod: "kayit_yok" });
  });

  it("with otomatikBaglan the page connects at open, so the person presses nothing", async () => {
    const { oturum } = await kur("ayse@example.test", true);
    await oturum.ac();
    expect(oturum.al().asama).toBe("bagli");
    expect(oturum.al().profil?.kisa).toBe("AY");
  });

  it("without a host identity nothing changes: connect chooses nobody", async () => {
    const { oturum } = await kur(null);
    await oturum.ac();
    await oturum.baglan();
    expect(oturum.al().profil).toBeNull();
    expect(oturum.al().red).toBeNull();
  });
});
