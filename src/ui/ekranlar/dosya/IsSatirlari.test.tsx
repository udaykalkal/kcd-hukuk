// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { NotSatiri } from "./IsSatirlari";

afterEach(cleanup);

const METIN = "Kıdem tazminatı hesabı\nSonuç: 100.000,00 TL\nAylık giydirilmiş brüt ücret = 60.000,00";
const not = (tur: string) => ({ kayit: "N-0001-AB", metin: METIN, kim: "AY", tarih: "2026-11-20", tur });
const DONEM_ESKI = 'hesap|[{"tablo":"kidem-tavani","gun":"2026-08-15","bas":"2026-07-01","bit":"2026-09-30"}]';

async function ac(tur: string) {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  await t.oturum.komut("resmiTabloSatirEkle", { komutId: "k1", tablo: "kidem-tavani", a: "2026-07-01 – 2026-12-31", b: "50.000,50" });
  return render(<OturumSaglayici oturum={t.oturum}><ul><NotSatiri n={not(tur)} dosya="D-0001" /></ul></OturumSaglayici>);
}

describe("19-SA-03: Yeni oranla karşılaştır on the note row", () => {
  it("a saved calculation whose stored period was replaced shows the quiet line", async () => {
    await ac(DONEM_ESKI);
    expect(screen.getByRole("status").textContent).toContain("sonradan değişti");
    expect(screen.getByRole("button", { name: "Yeni oranla karşılaştır" })).toBeTruthy();
  });
  it("an old note without a stored period, and a plain note, show nothing", async () => {
    await ac("not");
    expect(screen.queryByRole("status")).toBeNull();
    cleanup();
    await ac("");
    expect(screen.queryByRole("status")).toBeNull();
  });
});
