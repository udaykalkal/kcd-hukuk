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

describe("19-F2-05 (point 9): the colour rail has no legend on the page", () => {
  it("the kinds and their colours are in the Filtre sheet only, in the week and in the month alike", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    await t.oturum.komut("durusmaEkle", { komutId: "d1", dosya: "D-0001", tarih: "2026-11-25", saat: "10:00", sekil: "Fiziki" });
    render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T07:00:00Z")} /></OturumSaglayici>);
    await screen.findByRole("grid", { name: "Hafta" });
    expect(screen.queryByRole("list", { name: "Renklerin anlamı" })).toBeNull();
    fireEvent.click(within(screen.getByRole("toolbar", { name: "Takvim araçları" })).getByRole("button", { name: /^Filtre/ }));
    expect(within(screen.getByRole("dialog", { name: "Filtre" })).getByRole("button", { name: "Duruşma" })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("toolbar", { name: "Takvim araçları" })).getByRole("button", { name: "Ay" }));
    await screen.findByRole("grid", { name: "Ay" });
    expect(screen.queryByRole("list", { name: "Renklerin anlamı" })).toBeNull();
  });
});
