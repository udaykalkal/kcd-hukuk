// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { anahtarDeposuKoy, type AnahtarDeposu } from "../../cekirdek/sifreli";
import { ORTAK_ANAHTAR } from "../../oturum/ortakBilgisayar";
import { EkranKilidi } from "./EkranKilidi";
import { kilitDakikasiYaz } from "./kilitSuresi";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-23T07:00:00Z"));
  localStorage.clear();
  kilitDakikasiYaz(5);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  anahtarDeposuKoy(undefined);
  localStorage.clear();
});

const hareket = (x: number, y: number) => window.dispatchEvent(new MouseEvent("pointermove", { clientX: x, clientY: y }));

describe("2.25 the screen lock", () => {
  it("tiny pointer moves (a trembling hand, a vibrating desk) are not use: the lock still comes", async () => {
    const cik = vi.fn();
    render(<EkranKilidi cik={cik} />);
    for (let dk = 0; dk < 6; dk++) {
      await act(async () => {
        vi.advanceTimersByTime(59_000);
        hareket(100 + (dk % 2), 100);
      });
    }
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(cik).toHaveBeenCalledTimes(1);
  });

  it("a real move still counts as use", async () => {
    const cik = vi.fn();
    render(<EkranKilidi cik={cik} />);
    for (let dk = 0; dk < 8; dk++) {
      await act(async () => {
        vi.advanceTimersByTime(59_000);
        hareket(100 + dk * 80, 100 + dk * 40);
      });
    }
    expect(cik).not.toHaveBeenCalled();
  });

  it("on a shared computer the lock also clears the device keys, as signing out does; on an own computer it does not", async () => {
    const hepsiniSil = vi.fn(async () => undefined);
    anahtarDeposuKoy({ al: async () => null, sil: async () => undefined, hepsiniSil } as AnahtarDeposu);
    localStorage.setItem(ORTAK_ANAHTAR, "1");
    localStorage.setItem("kcd2:kilit", "5");
    const cik = vi.fn();
    render(<EkranKilidi cik={cik} />);
    await act(async () => {
      vi.advanceTimersByTime(6 * 60_000);
    });
    expect(hepsiniSil).toHaveBeenCalledTimes(1);
    expect(cik).toHaveBeenCalledTimes(1);
    cleanup();
    hepsiniSil.mockClear();
    localStorage.clear();
    localStorage.setItem("kcd2:kilit", "5");
    const cik2 = vi.fn();
    render(<EkranKilidi cik={cik2} />);
    await act(async () => {
      vi.advanceTimersByTime(6 * 60_000);
    });
    expect(cik2).toHaveBeenCalledTimes(1);
    expect(hepsiniSil).not.toHaveBeenCalled();
  });
});
