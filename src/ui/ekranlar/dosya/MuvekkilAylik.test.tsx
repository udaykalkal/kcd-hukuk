// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AylikGrafik } from "./MuvekkilAylik";

const AYLAR = Array.from({ length: 12 }, (_, i) => ({ ay: `2026-${String(i + 1).padStart(2, "0")}`, tutar: 100 * (i + 1) }));
const sutunlar = () => screen.getAllByRole("button").filter((b) => b.classList.contains("cb-dugme"));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("19-F1-03: the client page's month chart shows only the months that fit", () => {
  it("with no layout it shows all twelve and no stepping control", () => {
    render(<AylikGrafik aylik={AYLAR} ozet="x" />);
    expect(sutunlar()).toHaveLength(12);
    expect(screen.queryByRole("button", { name: /Önceki aylar/ })).toBeNull();
  });

  it("when the newest months are empty it first shows the months around the newest money", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(200);
    render(<AylikGrafik aylik={AYLAR.map((a, i) => ({ ...a, tutar: i === 4 ? 500 : 0 }))} ozet="x" />);
    expect(sutunlar()[3]?.getAttribute("aria-label")).toContain("May 26");
    expect(screen.getByRole("button", { name: "Sonraki aylar ›" })).toBeTruthy();
  });

  it("in a narrow card it keeps the newest months, steps back and forward with quiet links", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(200);
    render(<AylikGrafik aylik={AYLAR} ozet="x" />);
    expect(sutunlar()).toHaveLength(4);
    expect(sutunlar()[3]?.getAttribute("aria-label")).toContain("Ara 26");
    fireEvent.click(screen.getByRole("button", { name: "‹ Önceki aylar" }));
    expect(sutunlar()[3]?.getAttribute("aria-label")).toContain("Ağu 26");
    fireEvent.click(screen.getByRole("button", { name: "Sonraki aylar ›" }));
    expect(sutunlar()[3]?.getAttribute("aria-label")).toContain("Ara 26");
    expect(screen.queryByRole("button", { name: "Sonraki aylar ›" })).toBeNull();
  });
});
