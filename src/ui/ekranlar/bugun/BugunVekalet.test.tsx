// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";

const verilen: string[] = [];
vi.mock("./VekaletUyarisi", () => ({ VekaletUyarisi: ({ bugun }: { bugun: string }) => (verilen.push(bugun), null) }));

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#bugun";
  verilen.length = 0;
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("2.15 the power-of-attorney warning counts from the Istanbul day", () => {
  it("at 01:30 Istanbul time (22:30 UTC the day before) the date handed to the warning is the new day", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    render(<OturumSaglayici oturum={t.oturum}><Kabuk simdi={new Date("2026-11-23T22:30:00Z")} /></OturumSaglayici>);
    await screen.findByText(/Günaydın|Merhaba|İyi/);
    expect(verilen.length).toBeGreaterThan(0);
    expect(verilen.every((g) => g === "2026-11-24")).toBe(true);
  });
});
