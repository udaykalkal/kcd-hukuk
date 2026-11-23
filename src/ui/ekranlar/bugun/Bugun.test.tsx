// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#bugun";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(kisi = true): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  if (kisi) await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );

describe("Bugün", () => {
  it("before connecting: tiles show a dash and nothing is invented", async () => {
    const t = sahteOturum();
    ac(t);
    expect((await screen.findAllByText("—")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("region", { name: "Karar bekleyen" })).toBeNull();
  });

  it("connected: greeting by first name, the date, the four tiles and the one inbox", async () => {
    const t = await hazir();
    ac(t);
    expect(await screen.findByText(/İyi günler, Ayşe/)).toBeTruthy();
    expect(screen.getByText(/23 Kasım 2026 Pazartesi/)).toBeTruthy();
    expect(screen.getByRole("region", { name: "Karar bekleyen" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Süreler" }).textContent).toContain("Açık süre yok.");
  });

  it("a hearing whose time passed with no result is in the inbox with 'Sonucu gir'", async () => {
    const t = await hazir();
    const g = t.sheets.hucreler(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR");
    const yaz = (ad: string, v: string) => t.sheets.elleYaz(SAHTE_DOSYA.durusma ?? "", "DURUŞMALAR", 2, (g[0] ?? []).indexOf(ad) + 1, v);
    yaz("KCD NO", "E-0600-k1");
    yaz("DOSYA KCD NO", "D-0001");
    yaz("TARİH", "20.11.2026");
    yaz("SAAT", "14:00");
    yaz("MAHKEME", "İst. 3. Asliye Hukuk");
    await t.oturum.baglan();
    ac(t);
    const kutu = await screen.findByRole("region", { name: "Karar bekleyen" });
    expect(kutu.textContent).toContain("Duruşma sonucu girilmedi");
    expect(within(kutu).getByRole("link", { name: "Sonucu gir" })).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(kutu).getAllByRole("button", { name: "Tamam" })[0] as HTMLElement);
    });
    expect(within(kutu).queryByText("Duruşma sonucu girilmedi")).toBeNull();
  });

  it("an open görev can be ticked off from the page", async () => {
    const t = await hazir();
    await t.oturum.komut("gorevEkle", { komutId: "g1", is: "Dilekçeyi yaz", dosya: "D-0001", son: "2026-11-25" });
    t.ileri(120_000);
    ac(t);
    const kutu = await screen.findByRole("region", { name: "Görevler" });
    await act(async () => {
      fireEvent.click(within(kutu).getByRole("checkbox", { name: "Dilekçeyi yaz tamamlandı" }));
    });
    const g = t.sheets.hucreler(SAHTE_DOSYA.uygulama ?? "", "GÖREVLER");
    expect(g[1]?.[(g[0] ?? []).indexOf("DURUM")]).toBe("Tamamlandı");
  });

  it("Benim / Herkes is remembered on this device", async () => {
    const t = await hazir();
    ac(t);
    fireEvent.click(await screen.findByRole("button", { name: "Benim" }));
    expect(localStorage.getItem("kcd2:bugunFiltre")).toBe("benim");
  });
});
