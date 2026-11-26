// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gunMetni } from "../../../cekirdek/tarih";
import { HakkindaKarti } from "./HakkindaKarti";
import { SURUM_NOTLARI } from "./surumNotlari";

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const kart = () => within(screen.getByRole("region", { name: /^(Yenilikler|Hakkında)$/ }));
const son = SURUM_NOTLARI[0]!;

describe("Ayarlar › Veri ve bakım: Hakkında and Yenilikler", () => {
  it("after a release the card shows 'Yenilikler' once, with at most five lines", () => {
    render(<HakkindaKarti />);
    expect(screen.getByRole("region", { name: "Hakkında" })).toBeTruthy();
    const y = within(screen.getByRole("group", { name: "Yenilikler" }));
    expect(y.getAllByRole("listitem").map((l) => l.textContent)).toEqual([...son.maddeler]);
    expect(son.maddeler.length).toBeLessThanOrEqual(5);
    fireEvent.click(y.getByRole("button", { name: "Gördüm" }));
    expect(screen.queryByRole("group", { name: "Yenilikler" })).toBeNull();
    cleanup();
    render(<HakkindaKarti />);
    expect(screen.queryByRole("group", { name: "Yenilikler" })).toBeNull();
  });

  it("the next release shows it again", () => {
    localStorage.setItem("kcd2:yenilik", "1.9 2026-01-01");
    render(<HakkindaKarti />);
    expect(screen.getByRole("group", { name: "Yenilikler" })).toBeTruthy();
  });

  it("says the version and its day, and opens the release notes", () => {
    render(<HakkindaKarti />);
    expect(kart().getByText(`Sürüm ${son.surum} · ${gunMetni(son.tarih)}`)).toBeTruthy();
    fireEvent.click(kart().getByRole("button", { name: "Sürüm notları" }));
    const p = within(screen.getByRole("dialog", { name: "Sürüm notları" }));
    for (const m of son.maddeler) expect(p.getAllByText(m).length).toBeGreaterThan(0);
  });

  it("the notes are newest first, in a lawyer's words", () => {
    const gunler = SURUM_NOTLARI.map((s) => s.tarih);
    expect(gunler).toEqual([...gunler].sort().reverse());
    expect(JSON.stringify(SURUM_NOTLARI)).not.toMatch(/Sheets|bağlantı dosyası|commit|API|JSON/i);
  });

  it("a browser that cannot store anything still shows the card", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("kapali");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("kapali");
    });
    render(<HakkindaKarti />);
    fireEvent.click(screen.getByRole("button", { name: "Gördüm" }));
    expect(screen.queryByRole("group", { name: "Yenilikler" })).toBeNull();
  });
});
