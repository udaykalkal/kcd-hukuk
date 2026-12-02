// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DosyaSekmeleri, gorunenSekmeler } from "./DosyaSekmeleri";

const HEPSI = ["ozet", "hazirlik", "belgeler", "is", "mali", "gecmis", "bilgiler"].map((id) => ({ id, ad: id.toUpperCase() }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("19-F1-02: the file tabs on a phone", () => {
  it("keeps the first four in the row and the chosen tab always visible", () => {
    expect(gorunenSekmeler(HEPSI, "ozet", 4).gorunen.map((s) => s.id)).toEqual(["ozet", "hazirlik", "belgeler", "is"]);
    const g = gorunenSekmeler(HEPSI, "gecmis", 4);
    expect(g.gorunen.map((s) => s.id)).toEqual(["ozet", "hazirlik", "belgeler", "gecmis"]);
    expect(g.digerleri.map((s) => s.id)).toEqual(["is", "mali", "bilgiler"]);
    expect(gorunenSekmeler(HEPSI, "ozet", 7).digerleri).toEqual([]);
  });

  it("draws 'Diğer ▾' on a phone and lists the rest there; on a desktop all tabs sit in the row", () => {
    const m = (eslesen: boolean) => vi.fn().mockReturnValue({ matches: eslesen, addEventListener: () => {}, removeEventListener: () => {} });
    vi.stubGlobal("matchMedia", m(true));
    const sec = vi.fn();
    const { unmount } = render(<DosyaSekmeleri secenekler={HEPSI} deger="ozet" onDegis={sec} />);
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Diğer ▾" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "BILGILER" }));
    expect(sec).toHaveBeenCalledWith("bilgiler");
    unmount();
    vi.stubGlobal("matchMedia", m(false));
    render(<DosyaSekmeleri secenekler={HEPSI} deger="ozet" onDegis={sec} />);
    expect(screen.getAllByRole("tab")).toHaveLength(7);
    expect(screen.queryByRole("button", { name: "Diğer ▾" })).toBeNull();
  });
});
