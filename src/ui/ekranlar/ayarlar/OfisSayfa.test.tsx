// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ofis", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#ayarlar";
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
const tab = (t: SahteOturum, ad: string) => t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, ad) as string[][];

describe("Ayarlar › Ofis: team and office profile", () => {
  it("not connected: says so and offers nothing to write", () => {
    ac(sahteOturum());
    expect(screen.getByText(/Önce büro kayıtlarına bağlanın/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Kişi ekle" })).toBeNull();
  });

  it("the add-person window closes with its Kapat button", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("button", { name: "Kişi ekle" }));
    const f = await screen.findByRole("dialog", { name: "Kişi ekle" });
    fireEvent.click(within(f).getByRole("button", { name: "Pencereyi kapat" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Kişi ekle" })).toBeNull());
  });

  it("a person is added to the team and shows in the list", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("button", { name: "Kişi ekle" }));
    const f = await screen.findByRole("dialog", { name: "Kişi ekle" });
    fireEvent.change(within(f).getByLabelText("Kısa ad"), { target: { value: "MK" } });
    fireEvent.change(within(f).getByLabelText("Ad soyad"), { target: { value: "Meriç Korkmaz" } });
    fireEvent.click(within(f).getByRole("button", { name: "Ekle" }));
    await waitFor(() => expect(tab(t, "EKİP").some((r) => r[0] === "MK")).toBe(true));
    expect(await screen.findByText(/Meriç Korkmaz · MK/)).toBeTruthy();
  });

  it("the büro profile is written as one settings row", async () => {
    const t = await hazir();
    ac(t);
    const kart = within((await screen.findAllByRole("region", { name: /^Büro profili/ }))[0] as HTMLElement);
    fireEvent.click(kart.getAllByRole("button", { name: "Düzenle" })[0] as HTMLElement);
    const f = await screen.findByRole("dialog", { name: /büro profili/ });
    fireEvent.change(within(f).getByLabelText("Büro adı"), { target: { value: "KCD Hukuk" } });
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(tab(t, "AYARLAR").some((r) => r[0] === "buroProfili.KCD" && String(r[1]).includes("KCD Hukuk"))).toBe(true));
    expect((await screen.findAllByText(/KCD Hukuk/)).length).toBeGreaterThan(0);
  });

  it("19-SB-06: editing a person is one form with the person's own values (no 'which field' list); only what changed is written", async () => {
    const t = await hazir();
    ac(t);
    const ekip = within(await screen.findByRole("region", { name: "Ekip" }));
    fireEvent.click(ekip.getAllByRole("button", { name: "Düzenle" })[0] as HTMLElement);
    const f = await screen.findByRole("dialog", { name: /düzenle/ });
    expect(within(f).queryByLabelText("Alan")).toBeNull();
    expect((within(f).getByLabelText("Ad") as HTMLInputElement).value).toBe("Ayşe Örnek");
    expect((within(f).getByLabelText("Rol") as HTMLSelectElement).value).toBe("Ortak");
    expect((within(f).getByLabelText("E-posta") as HTMLInputElement).value).toBe("ayse@example.test");
    fireEvent.change(within(f).getByLabelText("Ad"), { target: { value: "Ayşe Örnek Yılmaz" } });
    fireEvent.change(within(f).getByLabelText("Rol"), { target: { value: "Avukat" } });
    fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    await waitFor(() => expect(tab(t, "EKİP")[1]?.[2]).toBe("Ayşe Örnek Yılmaz"));
    await waitFor(() => expect(tab(t, "EKİP")[1]?.[3]).toBe("Avukat"));
    expect(tab(t, "EKİP")[1]?.[5]).toBe("ayse@example.test");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /düzenle/ })).toBeNull());
  });

  it("a person is made passive and the open work is handed to the successor", async () => {
    const t = await hazir();
    ac(t);
    const pasif = (await screen.findAllByRole("button", { name: "Pasif yap" }))[0] as HTMLElement;
    fireEvent.click(pasif);
    const f = await screen.findByRole("dialog", { name: /pasif yap/ });
    fireEvent.click(within(f).getByRole("button", { name: "Pasif yap" }));
    await waitFor(() => expect(tab(t, "EKİP").some((r) => r[6] === "H")).toBe(true));
  });

  it("a person who is not a yönetici sees the team but cannot change it; the office profile is shown but only an administrator is offered Düzenle (2.21)", async () => {
    const t = await hazir(false);
    ac(t);
    const ekip = within(await screen.findByRole("region", { name: "Ekip" }));
    expect(ekip.getByText("Ekibi yönetici düzenler.")).toBeTruthy();
    await new Promise((r) => setTimeout(r, 20));
    expect(ekip.queryByRole("button")).toBeNull();
    for (const k of screen.getAllByRole("region", { name: /^Büro profili/ })) expect(within(k).queryByRole("button", { name: "Düzenle" })).toBeNull();
  });

  it("the team card says who can sign in", async () => {
    ac(await hazir());
    expect(within(await screen.findByRole("region", { name: "Ekip" })).getByText(/Programa, bu listede e-posta adresi olan etkin kişiler girer/)).toBeTruthy();
  });
});
