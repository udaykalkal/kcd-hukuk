// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { OzetKart } from "./OzetKart";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

async function yaz(t: SahteOturum, metin: string) {
  render(
    <OturumSaglayici oturum={t.oturum}>
      <OzetKart dosyaNo="D-0001" klasor="" okunan={null} simdi={new Date("2026-11-24T07:00:00Z")} />
    </OturumSaglayici>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Elle yaz" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Dava özeti" }), { target: { value: metin } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
  });
}

describe("Dava özeti: what the card says after Kaydet (result contract)", () => {
  it("a saved summary is shown as saved, with no waiting line", async () => {
    const t = await hazir();
    await yaz(t, "Dava devam ediyor.");
    await waitFor(() => expect(screen.getByText("Dava devam ediyor.")).toBeTruthy());
    expect(screen.queryByText(/kaydedilmeyi bekliyor/i)).toBeNull();
  });

  it("a save that only waits on the list says 'kaydedilmeyi bekliyor' and never shows the text as saved", async () => {
    const t = await hazir();
    t.hava.yazHatasi = true;
    await yaz(t, "Dava devam ediyor.");
    await waitFor(() => expect(screen.getByText(/kaydedilmeyi bekliyor/i)).toBeTruthy());
    expect(t.oturum.al().bekleyen).toHaveLength(1);
    // it is not signed with the person and the day as a saved summary is
    expect(document.body.textContent).not.toContain("24.11.2026");
    expect(screen.queryByText("Kaydedildi.")).toBeNull();
  });
});

describe("the card is named after the kind of file (2.9)", () => {
  it.each([["dava", "Dava özeti"], ["icra", "Takip özeti"], ["sorusturma", "Soruşturma özeti"], ["arabuluculuk", "Arabuluculuk özeti"]] as const)("%s → %s", async (tur, baslik) => {
    const t = await hazir();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <OzetKart dosyaNo="D-0001" klasor="" okunan={null} simdi={new Date("2026-11-24T07:00:00Z")} tur={tur} />
      </OturumSaglayici>,
    );
    expect(screen.getByRole("region", { name: baslik })).toBeTruthy();
  });
});
