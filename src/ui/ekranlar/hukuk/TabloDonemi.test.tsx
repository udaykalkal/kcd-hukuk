// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#hukuk";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  await t.oturum.komut("resmiTabloSatirEkle", { komutId: "k1", tablo: "kidem-tavani", a: "2026-01-01 – 2026-06-30", b: "40.000,00" });
  await t.oturum.komut("resmiTabloSatirEkle", { komutId: "k2", tablo: "kidem-tavani", a: "2026-07-01 – 2026-12-31", b: "50.000,50" });
  return t;
}

async function kidemAc(t: SahteOturum, cikis: string) {
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
  fireEvent.click(await screen.findByRole("tab", { name: "Hesapla" }));
  fireEvent.click(await screen.findByRole("button", { name: /^Kıdem tazminatı/ }));
  fireEvent.change(await screen.findByLabelText("İşten çıkış tarihi"), { target: { value: cikis } });
}

describe("16-U-04 · dated tables on the result card", () => {
  it("names the period and the source of the severance ceiling it used", async () => {
    const t = await hazir();
    await kidemAc(t, "15.09.2026");
    expect(await screen.findByText(/Kıdem tazminatı tavanı.*01\.07\.2026 – 31\.12\.2026 dönemi · Kaynak: /)).toBeTruthy();
    expect(screen.queryByText("Seçilen tarih son onaylı dönemden sonradır")).toBeNull();
  });

  it("a date after the last approved period says so, in the words of the plan", async () => {
    const t = await hazir();
    await kidemAc(t, "10.03.2027");
    expect(await screen.findByText(/Seçilen tarih son onaylı dönemden sonradır/)).toBeTruthy();
    expect(screen.getByText(/Son onaylı dönem: 01\.07\.2026 – 31\.12\.2026/)).toBeTruthy();
  });

  it("the saved or copied note stores the table period", async () => {
    const t = await hazir();
    const yaz = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText: yaz }, configurable: true });
    await kidemAc(t, "15.09.2026");
    fireEvent.change(screen.getByLabelText("Aylık giydirilmiş brüt ücret"), { target: { value: "30000" } });
    fireEvent.change(screen.getByLabelText("İşe giriş tarihi"), { target: { value: "01.01.2020" } });
    fireEvent.click(within(screen.getByText("Damga vergisi oranı (%)").closest(".fk-s") as HTMLElement).getByRole("button", { name: "Bu hesapta farklı değer kullan" }));
    fireEvent.change(screen.getByLabelText("Damga vergisi oranı (%)"), { target: { value: "0,759" } });
    fireEvent.click(await screen.findByRole("button", { name: "Paragraf olarak kopyala" }));
    await waitFor(() => expect(yaz).toHaveBeenCalled());
    expect(String((yaz.mock.calls[0] as unknown[])[0])).toMatch(/01\.07\.2026 – 31\.12\.2026 dönemi/);
  });
});
