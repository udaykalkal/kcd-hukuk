// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OturumSaglayici } from "../kancalar";
import { BaglanPaneli } from "../ekranlar/baglan/Baglan";
import { Kabuk } from "./Kabuk";
import { SAHTE_BAGLANTI_DOSYASI } from "../../oturum/sahteOfis";
import { sahteOturum } from "../../oturum/sahteOturum";

// the published build folds `SAHTE_YAPI` to false; here the switch is thrown by hand
const yapi = vi.hoisted(() => ({ sahte: true }));
vi.mock("../../cekirdek/yapi", () => ({
  get SAHTE_YAPI() {
    return yapi.sahte;
  },
}));
const uretim = () => void (yapi.sahte = false);

/** M-07: the published page has no e-mail/password picker, no plaintext account sheet reader, no made-up office. */
afterEach(() => {
  cleanup();
  yapi.sahte = true;
});

describe("production page cannot reach the test-only parts (M-07)", () => {
  it("in the tests the switch is on, so the older tests still use the picker", () => {
    expect(yapi.sahte).toBe(true);
  });

  it("kisiSec never reads the account sheet in production", async () => {
    uretim();
    const t = sahteOturum({});
    await t.oturum.ac();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    const once = t.sheets.cagriSayisi();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    expect(t.sheets.cagriSayisi()).toBe(once);
    expect(t.oturum.al().profil).toBeNull();
    expect(t.oturum.al().red).toEqual({ kod: "giris_yok" });
  });

  // the old "Nasıl açalım?" chooser could still appear when the page could not ask the office who is signed in
  it("with nobody signed in the published page says the office can not be reached, with no chooser of any kind", async () => {
    uretim();
    const t = sahteOturum({});
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
      </OturumSaglayici>,
    );
    expect(await screen.findByRole("heading", { name: "Büroya ulaşılamıyor" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Google ile giriş yap" }).getAttribute("href")).toBe("/aktarici/oturum/giris");
    for (const eski of ["Nasıl açalım?", "Modelsiz", "Büroyu aç", "Claude sayfası"]) expect(screen.queryByText(eski)).toBeNull();
    expect(screen.queryByLabelText("Şifre")).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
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
