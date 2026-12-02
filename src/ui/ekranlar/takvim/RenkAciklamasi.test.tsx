// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#takvim";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("19-UB-05: the colour rail has one legend", () => {
  it("Takvim draws it once, for the kinds on the page, in the week and in the month alike", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    await t.oturum.komut("durusmaEkle", { komutId: "d1", dosya: "D-0001", tarih: "2026-11-25", saat: "10:00", sekil: "Fiziki" });
    render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);
    await screen.findByRole("grid", { name: "Hafta" });
    fireEvent.click(within(screen.getByRole("toolbar", { name: "Takvim araçları" })).getByRole("button", { name: /^Filtre/ }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Filtre" })).getByRole("button", { name: "Herkes" }));
    fireEvent.click(within(screen.getByRole("toolbar", { name: "Takvim araçları" })).getByRole("button", { name: "Ay" }));
    await screen.findByRole("grid", { name: "Ay" });
    const lejant = await screen.findAllByRole("list", { name: "Renklerin anlamı" });
    expect(lejant).toHaveLength(1); // once, not once per view part
    const adlar = within(lejant[0] as HTMLElement).getAllByRole("listitem").map((x) => x.textContent);
    expect(adlar.length).toBeGreaterThan(0);
    expect(new Set(adlar).size).toBe(adlar.length);
    // only the kinds on the page: an empty month draws none
    fireEvent.click(within(screen.getByRole("toolbar", { name: "Takvim araçları" })).getByRole("button", { name: "Sonraki ay" }));
    fireEvent.click(within(screen.getByRole("toolbar", { name: "Takvim araçları" })).getByRole("button", { name: "Sonraki ay" }));
    fireEvent.click(within(screen.getByRole("toolbar", { name: "Takvim araçları" })).getByRole("button", { name: "Sonraki ay" }));
    expect(screen.queryByRole("list", { name: "Renklerin anlamı" })).toBeNull();
  });
});
