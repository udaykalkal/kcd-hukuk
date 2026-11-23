// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Oturum } from "../../oturum/oturum";
import { SAHTE_BAGLANTI_DOSYASI } from "../../oturum/sahteOfis";
import { sahteOturum } from "../../oturum/sahteOturum";
import { OturumSaglayici } from "../kancalar";
import { Kabuk } from "./Kabuk";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#dosyalar";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

function oturum(): Oturum {
  return sahteOturum().oturum;
}

function ac(o: Oturum) {
  return render(
    <OturumSaglayici oturum={o}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
}

describe("shell reads only through the session", () => {
  it("starts empty: no rows, chip says not connected, nothing is fetched from disk", async () => {
    const o = oturum();
    ac(o);
    await waitFor(() => expect(o.al().acilis).not.toBeNull());
    expect(screen.getAllByText("Bağlı değil").length).toBeGreaterThan(0);
    expect(screen.queryByText("D-0001")).toBeNull();
  });

  it("shows the records after the session connects, and goes empty again on disconnect", async () => {
    const o = oturum();
    ac(o);
    await o.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await act(async () => {
      await o.baglan();
    });
    await waitFor(() => expect(screen.getAllByText("Tablolar okundu").length).toBeGreaterThan(0));
    expect(document.body.textContent).toContain("D-0001");
    expect(document.body.textContent).not.toContain("D-0002");
    await act(async () => {
      o.baglantiyiKes();
    });
    await waitFor(() => expect(screen.queryByText("D-0001")).toBeNull());
    expect(screen.getAllByText("Bağlı değil").length).toBeGreaterThan(0);
  });

  it("offers the connect panel in settings", async () => {
    const o = oturum();
    location.hash = "#ayarlar";
    localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "baglanti", saglayici: "claude", giris: "agentsiz", kisi: "" }));
    ac(o);
    expect(await screen.findByText("Bağlantı dosyasını seçin")).toBeTruthy();
    const kutu = screen.getByLabelText("Bağlantı dosyası bağlantısı");
    expect(within(kutu.closest("section") as HTMLElement).getByRole("button", { name: "Seç" })).toBeTruthy();
    fireEvent.change(kutu, { target: { value: "" } });
  });
});
