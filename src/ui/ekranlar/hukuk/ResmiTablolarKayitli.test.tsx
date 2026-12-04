// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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

async function hazir(yonetici = true): Promise<SahteOturum> {
  const t = sahteOturum({ anahtarlar: { yonetici } });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
const ayarlar = (t: SahteOturum) => (t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR") as string[][]).slice(1);

// every test here draws the whole program; on the publish machine that has taken more than the usual five seconds
describe("Resmî tablolar, saved", { timeout: 20_000 }, () => {
  it("19-F2-05 (point 9): with nothing entered the head line says so once; no row repeats it", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: /^Resmî tablolar/ }));
    expect(await screen.findByText(/tablo girilmedi/)).toBeTruthy();
    expect(screen.queryAllByText("Girilmedi")).toHaveLength(0);
  });

  it("19-F2-03: a table row carries no coloured rail; its capsule says the state", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: /^Resmî tablolar/ }));
    // 2.21: the row of the one table; no coloured rail on it, the state is a pill
    const satir = (await screen.findByRole("button", { name: "Gecikme zammı" })).closest("tr");
    expect(satir?.querySelector(".ls-cubuk, [class*='serit']")).toBeNull();
  });

  it("not connected: the values stay on the page, as before", async () => {
    ac(sahteOturum());
    fireEvent.click(await screen.findByRole("tab", { name: /^Resmî tablolar/ }));
    expect(screen.getByText(/bu bilgisayarda kalır/)).toBeTruthy();
  });

  it("20-UB-05 (replaces the old row window): a row is saved from the one editor, marked current, and shows its history", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: /^Resmî tablolar/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Gecikme zammı" }));
    const acik = await screen.findByRole("dialog", { name: "Gecikme zammı" });
    expect(within(acik).queryByRole("button", { name: /Güncel olarak işaretle|Geçmiş/ })).toBeNull();
    const f = within(acik).getByRole("form", { name: "Yeni yıl ekle" });
    fireEvent.change(within(f).getByLabelText("Yıl"), { target: { value: "2026" } });
    fireEvent.change(within(f).getByLabelText(/^Oran/), { target: { value: "3,5" } });
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(ayarlar(t).some((r) => r[0] === "resmiTablo.gecikme-zammi")).toBe(true));
    const satir = ayarlar(t).find((r) => r[0] === "resmiTablo.gecikme-zammi");
    expect(JSON.parse(String(satir?.[1])).satirlar).toEqual([{ a: "2026 · 6183 aylık oran", b: 3500 }]);
    const yeni = await screen.findByRole("dialog", { name: "Gecikme zammı" });
    expect(await within(yeni).findByText(/2026 · 6183 aylık oran/)).toBeTruthy();
    fireEvent.click(within(yeni).getByRole("button", { name: "Gecikme zammı işlemleri" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Güncel olarak işaretle" }));
    await waitFor(() => expect(JSON.parse(String(ayarlar(t).find((r) => r[0] === "resmiTablo.gecikme-zammi")?.[1])).elle).not.toBeNull());
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Gecikme zammı" })).getByRole("button", { name: "Gecikme zammı işlemleri" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Geçmiş" }));
    expect((await screen.findAllByText(/Elle güncel olarak işaretlendi/)).length).toBeGreaterThan(0);
    fireEvent.click(await screen.findByRole("button", { name: "Pencereyi kapat" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Gecikme zammı" })).toBeNull());
    expect(within((await screen.findByRole("button", { name: "Gecikme zammı" })).closest("tr") as HTMLElement).getByText("Güncel")).toBeTruthy();
  });

  it("a rate that is not one stays in the form and nothing is written", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: /^Resmî tablolar/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Yasal faiz" }));
    const f = within(await screen.findByRole("dialog", { name: "Yasal faiz" })).getByRole("form", { name: "Yeni dönem ekle" });
    fireEvent.change(within(f).getByLabelText("Yürürlük günü"), { target: { value: "01.01.2026" } });
    fireEvent.change(within(f).getByLabelText(/^Oran/), { target: { value: "abc" } });
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    expect(await within(f).findByRole("alert")).toBeTruthy();
    expect(ayarlar(t).some((r) => r[0] === "resmiTablo.yasal-faiz")).toBe(false);
  });

  it("20-UB-08: a lawyer who is not an administrator sees the tables and their states only: no row opens an editor, nothing about proposals", async () => {
    const t = await hazir(false);
    ac(t);
    fireEvent.click(await screen.findByRole("tab", { name: /^Resmî tablolar/ }));
    expect(await screen.findByText("Gecikme zammı")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Gecikme zammı" })).toBeNull();
    expect(screen.queryByText(/öneri bekliyor|Reddedilenler|Ayrıntı/)).toBeNull();
    expect(document.body.textContent).not.toMatch(/Resmî yayını aç|Yayın incelemesi|Yoksay/);
  });
});
