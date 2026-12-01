// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { taslaklariTemizle } from "../belge/taslakDurum";

const SIMDI = new Date("2026-11-23T12:00:00Z");

beforeEach(() => {
  localStorage.clear();
  taslaklariTemizle();
});
afterEach(cleanup);

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  // a second client, so the file can move to it
  const g = t.sheets.hucreler(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER") as string[][];
  const b = g.findIndex((r) => r.includes("KCD NO"));
  t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", g.length + 1, (g[b] ?? []).indexOf("KCD NO") + 1, "M-0002");
  t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", g.length + 1, (g[b] ?? []).indexOf("AD / UNVAN") + 1, "Başka AŞ");
  t.sheets.elleYaz(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER", g.length + 1, (g[b] ?? []).indexOf("DURUM") + 1, "Aktif");
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const satir = (t: SahteOturum): Record<string, string> => {
  const g = t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR") as string[][];
  const b = g.findIndex((r) => r.includes("KCD NO"));
  const r = g.slice(b + 1).find((x) => x[0] === "D-0001") ?? [];
  return Object.fromEntries((g[b] ?? []).map((h, i) => [h, r[i] ?? ""]));
};
async function ac(t: SahteOturum) {
  location.hash = "#dosyalar?k=D-0001";
  render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={SIMDI} /></OturumSaglayici>);
  fireEvent.click(await screen.findByRole("button", { name: "İşlemler" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Dosyayı düzenle…" }));
  return screen.findByRole("dialog", { name: "Dosyayı düzenle" });
}

describe("19-UA-01: the one sheet that changes who and what a file is", () => {
  it("shows the five things in one window, the button is dead until something changes, Vazgeç leaves", async () => {
    const t = await hazir();
    const p = await ac(t);
    for (const e of ["Müvekkil", "Sorumlu avukat", "Büro", "Durum"]) expect(within(p).getByLabelText(e)).toBeTruthy();
    expect(within(p).getByRole("button", { name: "Türünü değiştir…" })).toBeTruthy();
    expect((within(p).getByRole("button", { name: "Kaydet" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(p).getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByRole("dialog", { name: "Dosyayı düzenle" })).toBeNull();
  });

  it("saves the sorumlu", async () => {
    const t = await hazir();
    const p = await ac(t);
    fireEvent.change(within(p).getByLabelText("Sorumlu avukat"), { target: { value: "SK" } });
    await act(async () => { fireEvent.click(within(p).getByRole("button", { name: "Kaydet" })); });
    await waitFor(() => expect(satir(t)["SORUMLU AVUKAT"]).toBe("SK"));
  });

  it("saves the büro", async () => {
    const t = await hazir();
    const p = await ac(t);
    fireEvent.change(within(p).getByLabelText("Büro"), { target: { value: "AYH" } });
    await act(async () => { fireEvent.click(within(p).getByRole("button", { name: "Kaydet" })); });
    await waitFor(() => expect(satir(t)["BÜRO"]).toBe("AYH"));
  });

  it("saves the durum", async () => {
    const t = await hazir();
    const p = await ac(t);
    fireEvent.change(within(p).getByLabelText("Durum"), { target: { value: "İstinaf" } });
    await act(async () => { fireEvent.click(within(p).getByRole("button", { name: "Kaydet" })); });
    await waitFor(() => expect(satir(t)["DURUM"]).toBe("İstinaf"));
  });

  it("saves the müvekkil chosen by searching, and nothing is chosen for the lawyer", async () => {
    const t = await hazir();
    const p = await ac(t);
    const alan = within(p).getByRole("combobox", { name: "Müvekkil" });
    fireEvent.focus(alan);
    fireEvent.change(alan, { target: { value: "Başka" } });
    fireEvent.click(await within(p).findByRole("option", { name: /Başka A\.Ş\./ }));
    await act(async () => { fireEvent.click(within(p).getByRole("button", { name: "Kaydet" })); });
    await waitFor(() => expect(satir(t)["MÜVEKKİL"]).toBe("Başka AŞ"));
  });
});
