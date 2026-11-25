// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BekleSatiri } from "./Bekle";
import { YerTutucu } from "./YerTutucu";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("waits (5.13)", () => {
  it("says what is happening at once and offers Vazgeç only after a second", () => {
    vi.useFakeTimers();
    const vazgec = vi.fn();
    render(<BekleSatiri metin="Belgeler okunuyor…" onVazgec={vazgec} />);
    expect(screen.getByRole("status").textContent).toContain("Belgeler okunuyor…");
    expect(screen.queryByRole("button", { name: "Vazgeç" })).toBeNull();
    act(() => void vi.advanceTimersByTime(1000));
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(vazgec).toHaveBeenCalledTimes(1);
  });

  it("a wait that cannot be given up shows no button", () => {
    vi.useFakeTimers();
    render(<BekleSatiri metin="Kaydediliyor…" />);
    act(() => void vi.advanceTimersByTime(3000));
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("the skeleton is one busy status for a screen reader and holds no text of the office", () => {
    const { container } = render(<YerTutucu satir={5} />);
    const s = screen.getByRole("status", { name: "Yükleniyor" });
    expect(s.getAttribute("aria-busy")).toBe("true");
    expect(container.querySelectorAll(".yt-satir")).toHaveLength(5);
    expect(s.textContent).toBe("");
  });
});
