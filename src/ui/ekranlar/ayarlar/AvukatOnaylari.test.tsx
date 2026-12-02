// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { ListeKarti } from "../../ds";
import { OturumSaglayici } from "../../kancalar";
import { AvukatOnaylari } from "./AvukatOnaylari";

afterEach(() => {
  cleanup();
  localStorage.clear();
});
async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici: true } });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ayar = (t: SahteOturum, anahtar: string): Record<string, { kim: string; zaman: string }> | undefined => {
  const s = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").find((r) => r[0] === anahtar);
  return s ? JSON.parse(String(s[1])) : undefined;
};
async function ac(t: SahteOturum) {
  render(<OturumSaglayici oturum={t.oturum}><ListeKarti etiket="Ofis araçları"><AvukatOnaylari /></ListeKarti></OturumSaglayici>);
  fireEvent.click(await screen.findByRole("button", { name: /Avukat onayları/ }));
  return screen.findByRole("dialog", { name: "Avukat onayları" });
}
const BEKLEYEN = 15; // the legal rows A1…A5 and B1…B10 (none confirmed in the file)
const DENETIM = 5;

describe("20-UB-10: the lawyer's confirmation list", () => {
  it("every waiting row is listed in plain words with its source; nothing is ticked; Onayla is off until a row is ticked", async () => {
    const t = await hazir();
    const p = await ac(t);
    const kutular = within(p).getAllByRole("checkbox") as HTMLInputElement[];
    expect(kutular).toHaveLength(BEKLEYEN);
    expect(kutular.some((k) => k.checked)).toBe(false);
    expect(within(p).getAllByText("Denetim kuralı")).toHaveLength(DENETIM);
    expect(within(p).getAllByText(/^Kaynak: /).length).toBe(BEKLEYEN);
    expect((within(p).getByRole("button", { name: "Madde seçin" }) as HTMLButtonElement).disabled).toBe(true);
    expect(ayar(t, "hukukiSatirOnayi")).toBeUndefined();
  });

  it("two rows ticked, ONE Onayla: both are stored with the person and the day, the rest is untouched, the list moves them to Onaylananlar with who and when", async () => {
    const t = await hazir();
    const p = await ac(t);
    fireEvent.click(within(p).getByRole("checkbox", { name: "Denetim kuralı (A1)" }));
    fireEvent.click(within(p).getByRole("checkbox", { name: "Belge notu · Kefalet (B1)" }));
    fireEvent.click(within(p).getByRole("button", { name: "2 maddeyi onayla" }));
    await waitFor(() => expect(ayar(t, "hukukiSatirOnayi")).toBeDefined());
    expect(Object.keys(ayar(t, "hukukiSatirOnayi") ?? {}).sort()).toEqual(["A1", "B1"]);
    expect(ayar(t, "hukukiSatirOnayi")?.A1?.kim).toBeTruthy();
    expect(await screen.findByText("2 onaylandı")).toBeTruthy();
    const yeni = await screen.findByRole("dialog", { name: "Avukat onayları" });
    expect(within(yeni).getAllByRole("checkbox")).toHaveLength(BEKLEYEN - 2);
    const onaylananlar = within(yeni).getByRole("region", { name: "Onaylananlar" });
    expect(within(onaylananlar).getByText("Denetim kuralı").closest("li")?.textContent).toMatch(/\d{2}\.\d{2}\.\d{4}/);
  });

  it("Hepsini seç ticks all; one Onayla confirms all of them", async () => {
    const t = await hazir();
    const p = await ac(t);
    fireEvent.click(within(p).getByRole("button", { name: "Hepsini seç" }));
    fireEvent.click(within(p).getByRole("button", { name: `${BEKLEYEN} maddeyi onayla` }));
    await waitFor(() => expect(Object.keys(ayar(t, "hukukiSatirOnayi") ?? {})).toHaveLength(BEKLEYEN));
    expect(await screen.findByText("Onay bekleyen madde yok.")).toBeTruthy();
  });
});
