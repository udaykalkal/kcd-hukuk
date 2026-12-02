// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SekmeSeridi } from "./SekmeSeridi";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const AD = ["Süre hesabı", "UYAP", "Hesapla", "İçtihat", "Emsal", "Resmî tablolar", "Gündem"] as const;
function Sar({ ilk = "Süre hesabı" }: { ilk?: (typeof AD)[number] }) {
  const [s, setS] = useState<(typeof AD)[number]>(ilk);
  return <SekmeSeridi sekmeler={AD.map((ad) => ({ ad }))} secili={s} onSec={setS} />;
}
/** 100 px per tab in a row `genislik` wide. */
function olc(genislik: number) {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(genislik);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return { width: this.dataset.sekme ? 100 : 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) };
  });
}

describe("19-F2-02 SekmeSeridi", () => {
  it("shows every tab when they fit", () => {
    olc(900);
    render(<Sar />);
    expect(screen.getAllByRole("tab")).toHaveLength(7);
    expect(screen.queryByRole("button", { name: /Diğer sekmeler/ })).toBeNull();
  });
  it("in a narrow row keeps the tabs that fit and puts the rest into Diğer; the chosen tab is always visible", () => {
    olc(390);
    render(<Sar />);
    const gorunen = screen.getAllByRole("tab");
    expect(gorunen.length).toBeLessThan(7);
    expect(gorunen.length).toBeGreaterThan(1);
    fireEvent.click(screen.getByRole("button", { name: /Diğer sekmeler/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Gündem" }));
    expect(screen.getByRole("tab", { name: "Gündem" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getAllByRole("tab")).toHaveLength(gorunen.length);
    // no tab is lost: every name is a tab or a line of the menu
    fireEvent.click(screen.getByRole("button", { name: /Diğer sekmeler/ }));
    const adlar = [...screen.getAllByRole("tab"), ...screen.getAllByRole("menuitem")].map((x) => x.textContent);
    for (const a of AD) expect(adlar).toContain(a);
  });
});
