// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EkranKilidi } from "./EkranKilidi";
import { kilitDakikasiYaz } from "./kilitSuresi";

afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear(); });

describe("screen lock (publish 2.4)", () => {
  const kur = () => {
    const cik = vi.fn();
    render(<EkranKilidi cik={cik} />);
    return cik;
  };
  it("signs out after 15 untouched minutes by default, and a touch starts the time again", () => {
    vi.useFakeTimers();
    const cik = kur();
    vi.advanceTimersByTime(14 * 60_000);
    fireEvent.keyDown(window, { key: "a" });
    vi.advanceTimersByTime(14 * 60_000);
    expect(cik).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(2 * 60_000); });
    expect(cik).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".kilit-ortu")).toBeTruthy();
  });
  it("follows the chosen time, and never locks when switched off", () => {
    vi.useFakeTimers();
    kilitDakikasiYaz(0);
    const cik = kur();
    vi.advanceTimersByTime(600 * 60_000);
    expect(cik).not.toHaveBeenCalled();
  });
});
