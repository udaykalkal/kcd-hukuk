// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" })));
afterEach(() => {
  cleanup();
  localStorage.clear();
  location.hash = "";
});

/** An enforcement file with a takip date and a claim, added to the made-up office before it is read. */
async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  const d = SAHTE_DOSYA.dosya ?? "";
  ["KCD NO", "MÜVEKKİL", "TAKİP TARİHİ", "ALACAK TUTARI", "KARŞI TARAF"].forEach((b, i) => t.sheets.elleYaz(d, "İCRA", 1, i + 1, b));
  ["İ-0901", "Kurgu Ltd", "12.11.2026", "120.000,00 TL", "Ece İnşaat"].forEach((b, i) => t.sheets.elleYaz(d, "İCRA", 2, i + 1, b));
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) => render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);

describe("16-U-13: a calculator opened from a dosya", () => {
  it("the address opens the named calculator; the dates and amounts the file knows arrive filled and labelled 'Kaynak · Dosya …'", async () => {
    const t = await hazir();
    location.hash = "#hukuk?s=hesap&modul=icra-dosya&dosya=%C4%B0-0901";
    ac(t);
    const sayfa = await screen.findByRole("region", { name: "İcra dosya hesabı" });
    await waitFor(() => expect((within(sayfa).getByLabelText("Asıl alacak") as HTMLInputElement).value).toBe("120.000,00"));
    expect((within(sayfa).getByLabelText("Takip günü") as HTMLInputElement).value).toMatch(/12\.11\.2026|2026-11-12/);
    expect(within(sayfa).getByText("Kaynak · Dosya İ-0901 · Alacak tutarı")).toBeTruthy();
    expect(within(sayfa).getByText("Kaynak · Dosya İ-0901 · Takip tarihi")).toBeTruthy();
    // what the lawyer chooses alone stays empty
    expect((within(sayfa).getByLabelText("Hesap günü") as HTMLInputElement).value).toBe("");
  });

  it("editing a filled field drops its source label (the figure is no longer the file's)", async () => {
    const t = await hazir();
    location.hash = "#hukuk?s=hesap&modul=icra-dosya&dosya=%C4%B0-0901";
    ac(t);
    const sayfa = await screen.findByRole("region", { name: "İcra dosya hesabı" });
    await waitFor(() => expect(within(sayfa).getByText("Kaynak · Dosya İ-0901 · Alacak tutarı")).toBeTruthy());
    fireEvent.change(within(sayfa).getByLabelText("Asıl alacak"), { target: { value: "99.000,00" } });
    expect(within(sayfa).queryByText("Kaynak · Dosya İ-0901 · Alacak tutarı")).toBeNull();
    expect(within(sayfa).getByText("Kaynak · Dosya İ-0901 · Takip tarihi")).toBeTruthy();
  });

  it("without a dosya in the address the calculator opens empty, as before", async () => {
    const t = await hazir();
    location.hash = "#hukuk?s=hesap&modul=icra-dosya";
    ac(t);
    const sayfa = await screen.findByRole("region", { name: "İcra dosya hesabı" });
    expect((within(sayfa).getByLabelText("Asıl alacak") as HTMLInputElement).value).toBe("");
    expect(within(sayfa).queryByText(/^Kaynak · Dosya/)).toBeNull();
  });
});
