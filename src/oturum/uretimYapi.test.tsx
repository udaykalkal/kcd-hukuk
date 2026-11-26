// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { depoSahte } from "../google/depo.sahte";
import { sheetsSahte } from "../google/sheets.sahte";
import { OturumSaglayici } from "../ui/kancalar";
import { BaglanPaneli } from "../ui/ekranlar/baglan/Baglan";
import { GirisEkrani } from "../ui/app/Giris";
import { kaynakOku } from "./kaynakSecimi";
import { oturumKur, type OturumKaynagi } from "./oturum";
import { SAHTE_BAGLANTI_DOSYASI, sahteOfisKur } from "./sahteOfis";
import { sahteOturum } from "./sahteOturum";
import { tercihYukle } from "../ui/ekranlar/ayarlar/tercih";

// the published build folds `SAHTE_YAPI` to false; here the switch is thrown by hand
const yapi = vi.hoisted(() => ({ sahte: true }));
vi.mock("../cekirdek/yapi", () => ({
  get SAHTE_YAPI() {
    return yapi.sahte;
  },
}));
const uretim = () => void (yapi.sahte = false);

/** M-07: the published page has no e-mail/password picker, no plaintext account sheet reader, no `?kaynak=` switch and no made-up office. */
afterEach(() => {
  cleanup();
  yapi.sahte = true;
});

describe("production page cannot reach the test-only parts (M-07)", () => {
  it("in the tests the switch is on, so the older tests still use the picker", () => {
    expect(yapi.sahte).toBe(true);
  });

  it("`?kaynak=veritabani` in the address changes nothing in production", () => {
    uretim();
    const yazilan: string[] = [];
    const depo = { getItem: () => null, setItem: (_k: string, v: string) => void yazilan.push(v) };
    expect(kaynakOku(depo, "?kaynak=veritabani")).toBe("tablo");
    expect(yazilan).toEqual([]);
  });

  it("kisiSec never reads the account sheet in production", async () => {
    uretim();
    const sheets = sheetsSahte();
    sahteOfisKur(sheets);
    let n = 0;
    let okunan = 0;
    const kaynak: OturumKaynagi = {
      depo: depoSahte(),
      sheets: async () => {
        okunan++;
        return sheets;
      },
      simdi: () => new Date("2026-11-23T07:00:00Z"),
      uuid: () => `u${++n}`,
    };
    const o = oturumKur(kaynak);
    await o.ac();
    await o.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await o.baglan();
    const once = okunan;
    await o.kisiSec("ayse@example.test", "gizli1");
    expect(okunan).toBe(once);
    expect(o.al().profil).toBeNull();
    expect(o.al().red).toEqual({ kod: "giris_yok" });
  });

  it("the sign-in chooser has no e-mail/password card in production", () => {
    uretim();
    render(<GirisEkrani tercih={tercihYukle()} claude={false} onTercih={() => undefined} onAnahtar={() => undefined} />);
    expect(screen.queryByLabelText("Şifre")).toBeNull();
    expect(screen.queryByLabelText("E-posta")).toBeNull();
    expect(screen.getByText("Modelsiz")).toBeTruthy();
  });

  it("the connect panel has no 'Kim çalışıyor' form in production", async () => {
    uretim();
    const t = sahteOturum({});
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <BaglanPaneli />
      </OturumSaglayici>,
    );
    await waitFor(() => expect(t.oturum.al().acilis).not.toBeNull());
    expect(screen.queryByRole("form", { name: "Kim çalışıyor" })).toBeNull();
  });
});
