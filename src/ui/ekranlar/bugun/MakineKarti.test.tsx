// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uykuYaz, type UykuDurumu } from "../../../servis/ictihatUyku";
import { MakineKarti } from "./MakineKarti";

const kur = (sonra: UykuDurumu) => vi.fn(async () => new Response(JSON.stringify({ durum: sonra }), { status: 200 }));
const SAAT = 3_600_000;
const ANAHTAR = "kcd2:makineAcikGordu";

describe("Bugün: İçtihat makinesi durum kartı", () => {
  beforeEach(() => {
    uykuYaz("bilinmiyor");
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    localStorage.clear();
  });

  it("19-UB-02: no switch on Bugün: off, open for a short while, not configured: nothing is drawn and no button", async () => {
    for (const d of ["kapali", "hazir", "bilinmiyor"] as const) {
      uykuYaz(d);
      const { container } = render(<MakineKarti getir={kur(d) as never} />);
      expect(container.textContent).toBe("");
      expect(screen.queryByRole("button")).toBeNull();
      cleanup();
    }
  });

  it("open for more than 2 hours (first seen on this device): says how long, roughly; under 2 hours it says nothing", async () => {
    uykuYaz("hazir");
    const simdi = 1_800_000_000_000;
    localStorage.setItem(ANAHTAR, String(simdi - 3 * SAAT - 600_000));
    render(<MakineKarti getir={kur("hazir") as never} saat={() => simdi} />);
    expect(screen.getByRole("status").textContent).toContain("yaklaşık 3 saattir açık");
    expect(screen.getByRole("link", { name: "Hukuk › İçtihat" }).getAttribute("href")).toBe("#hukuk?s=ictihat");
    expect(screen.queryByRole("button")).toBeNull();
    cleanup();
    localStorage.setItem(ANAHTAR, String(simdi - SAAT));
    render(<MakineKarti getir={kur("hazir") as never} saat={() => simdi} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("the first time this device sees it open is remembered; seeing it off forgets it", async () => {
    uykuYaz("hazir");
    const simdi = 1_800_000_000_000;
    render(<MakineKarti getir={kur("hazir") as never} saat={() => simdi} />);
    await waitFor(() => expect(localStorage.getItem(ANAHTAR)).toBe(String(simdi)));
    act(() => uykuYaz("kapali"));
    await waitFor(() => expect(localStorage.getItem(ANAHTAR)).toBeNull());
  });

  it("reads the state at once and then every 60 s while the page is visible; a hidden page does not read", async () => {
    vi.useFakeTimers();
    uykuYaz("kapali");
    const getir = kur("kapali");
    render(<MakineKarti getir={getir as never} />);
    const okuma = () => getir.mock.calls.filter((c) => (c as unknown[])[0] === "/aktarici/ictihat/makine").length;
    expect(okuma()).toBe(1);
    await act(async () => void vi.advanceTimersByTime(59_000));
    expect(okuma()).toBe(1);
    await act(async () => void vi.advanceTimersByTime(1_000));
    expect(okuma()).toBe(2);
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    await act(async () => void vi.advanceTimersByTime(120_000));
    expect(okuma()).toBe(2);
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
  });
});
