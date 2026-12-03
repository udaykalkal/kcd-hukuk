// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { OnayIsareti } from "./OnayIsareti";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** An office whose settings hold approvals given on 20.11.2026 (before release 2.20 changed some calculators). */
async function hazir(onaylar: string[]): Promise<SahteOturum> {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  const t = sahteOturum();
  const satirlar = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR");
  const deger = JSON.stringify(Object.fromEntries(onaylar.map((id) => [id, { kim: "AY", zaman: "2026-11-20T09:00:00Z" }])));
  t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satirlar.length + 1, 1, "ofisOnay");
  t.sheets.elleYaz(SAHTE_BAGLANTI_DOSYASI, "AYARLAR", satirlar.length + 1, 2, deger);
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
const ac = (t: SahteOturum, ui: React.ReactNode) => render(<OturumSaglayici oturum={t.oturum}>{ui}</OturumSaglayici>);

describe("20-UB-02: the approval mark counts only an approval that still holds", () => {
  it("an approval given before the calculator changed in 2.20 looks like no approval at all (it must not look approved)", async () => {
    const t = await hazir(["kidem", "fazlamesai"]);
    ac(t, <><OnayIsareti id="kidem" /><OnayIsareti id="fazlamesai" /></>);
    expect(screen.getAllByText("Ofis onayı bekliyor")).toHaveLength(1); // kidem waits again
    expect(screen.getByText("Ofis onayladı · 20.11.2026")).toBeTruthy(); // fazlamesai did not change
    expect(screen.getByText("Ofis onayı bekliyor").getAttribute("title") ?? screen.getByText("Ofis onayı bekliyor").closest("[title]")?.getAttribute("title")).toMatch(/^2\.\d\d'de hesap değişti: /); // the reason is the core's own words
  });

  it("in a list only the waiting ones are marked; an approved one carries no label", async () => {
    const t = await hazir(["fazlamesai"]);
    ac(t, <><OnayIsareti id="fazlamesai" sadeceBekleyen /><OnayIsareti id="ihbar" sadeceBekleyen /></>);
    expect(screen.queryByText(/Ofis onayladı/)).toBeNull();
    expect(screen.getAllByText("Ofis onayı bekliyor")).toHaveLength(1);
  });
});
