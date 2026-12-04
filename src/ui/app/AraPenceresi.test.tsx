// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../oturum/sahteOfis";
import { sahteOturum } from "../../oturum/sahteOturum";
import { OturumSaglayici } from "../kancalar";
import { ARA_SON_ANAHTAR } from "./araSon";
import { Kabuk } from "./Kabuk";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  location.hash = "#bugun";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function ac(baglan: boolean) {
  const o = sahteOturum().oturum;
  render(
    <OturumSaglayici oturum={o}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
  if (baglan) {
    await o.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await act(async () => {
      await o.baglan();
    });
    await waitFor(() => expect(screen.getAllByRole("img", { name: /^Kayıtlar okundu/ }).length).toBeGreaterThan(0));
  }
}
// the side menu's büro switch is a combobox too
const kutu = () => screen.getByRole("combobox", { name: /komut ara$/ });
const secenekAl = () => within(screen.getByRole("listbox", { name: "Sonuçlar" })).queryAllByRole("option");
const ackomut = () => fireEvent.keyDown(window, { key: "k", metaKey: true });

describe("⌘K window", () => {
  it("puts the caret in the box when opened with the key and with the rail button", async () => {
    await ac(false);
    ackomut();
    expect(screen.getByRole("dialog", { name: "Ara veya komut" })).toBeTruthy();
    expect(document.activeElement).toBe(kutu());
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Ara veya komut" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ara veya komut" }));
    expect(document.activeElement).toBe(kutu());
  });

  it("sends a key typed with the focus elsewhere into the box, and closes on Escape from anywhere", async () => {
    await ac(false);
    ackomut();
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(document.body, { key: "n" });
    expect((kutu() as HTMLInputElement).value).toBe("n");
    // the "n" shortcut of Yeni did not fire
    expect(screen.queryByRole("heading", { name: /^Yeni$/ })).toBeNull();
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Ara veya komut" })).toBeNull();
  });

  it("lists the commands with an empty query, and the arrows move through them", async () => {
    await ac(false);
    ackomut();
    const secenekler = secenekAl();
    expect(secenekler.map((s) => s.textContent)).toEqual(expect.arrayContaining(["Yeni dosya", "Yeni müvekkil", "Yeni tahsilat", "Yeni masraf", "Yeni duruşma", "Bugün", "Ayarlar"]));
    expect(kutu().getAttribute("aria-activedescendant")).toBe(secenekler[0]?.id);
    fireEvent.keyDown(kutu(), { key: "ArrowDown" });
    expect(kutu().getAttribute("aria-activedescendant")).toBe(secenekler[1]?.id);
    expect(secenekler[1]?.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(kutu(), { key: "ArrowUp" });
    fireEvent.keyDown(kutu(), { key: "ArrowUp" });
    expect(kutu().getAttribute("aria-activedescendant")).toBe(secenekler[secenekler.length - 1]?.id);
  });

  it("runs a command: Yeni masraf opens the Yeni window on that kind", async () => {
    await ac(false);
    ackomut();
    fireEvent.click(screen.getByRole("option", { name: "Yeni masraf" }));
    expect(screen.queryByRole("dialog", { name: "Ara veya komut" })).toBeNull();
    // 19-DS-07: a kind given goes straight to its form (the grid is not shown); this replaces the pressed tile of the old window
    expect(document.querySelector(".yn-tur")?.textContent).toBe("Masraf");
    expect(screen.queryByRole("group", { name: "Ne eklenecek" })).toBeNull();
  });

  it("finds a dosya by its number, opens it with Enter and remembers it", async () => {
    await ac(true);
    ackomut();
    fireEvent.change(kutu(), { target: { value: "d-0001" } });
    const grup = secenekAl().find((s) => within(s).queryByText("D-0001"));
    expect(grup).toBeTruthy();
    expect(grup?.textContent).toMatch(/Dava|İcra|Soruşturma|Arabuluculuk/);
    fireEvent.keyDown(kutu(), { key: "Enter" });
    expect(location.hash).toBe("#dosyalar?k=D-0001");
    expect(JSON.parse(localStorage.getItem(ARA_SON_ANAHTAR) ?? "[]")).toEqual(["dosya:D-0001"]);
    // the next time the box is empty it offers that record first
    ackomut();
    expect(secenekAl()[0]?.textContent).toContain("D-0001");
  });

  it("says so when nothing is found, and still offers matching commands", async () => {
    await ac(true);
    ackomut();
    fireEvent.change(kutu(), { target: { value: "yeni tah" } });
    expect(screen.getByRole("status").textContent).toContain("bulunamadı");
    expect(secenekAl().map((s) => s.textContent)).toEqual(["Yeni tahsilat"]);
  });
});
