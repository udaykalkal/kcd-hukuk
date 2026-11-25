// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uykuOku, uykuYaz } from "../../servis/ictihatUyku";
import { useIctihatNabzi } from "./useIctihatNabzi";

function Deneme({ acik, getir }: { acik: boolean; getir: Parameters<typeof useIctihatNabzi>[1] & object }) {
  useIctihatNabzi(acik, getir);
  return null;
}

function gorunurluk(d: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => d });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("İçtihat heartbeat", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    gorunurluk("visible");
    uykuYaz("bilinmiyor");
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });
  const yanit = (durum: string) => vi.fn(async () => new Response(JSON.stringify({ durum }), { status: 200 }));

  it("beats once at load, then every five minutes, and keeps what the relay said", async () => {
    const getir = yanit("baslatiliyor");
    render(<Deneme acik getir={getir} />);
    expect(getir).toHaveBeenCalledTimes(1);
    expect(getir).toHaveBeenCalledWith("/aktarici/ictihat/uyan", { method: "POST", headers: {} });
    await vi.advanceTimersByTimeAsync(0);
    expect(uykuOku()).toBe("baslatiliyor");
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(getir).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(getir).toHaveBeenCalledTimes(3);
  });

  it("stops while the page is hidden and resumes with a beat when it is visible again", async () => {
    const getir = yanit("hazir");
    render(<Deneme acik getir={getir} />);
    expect(getir).toHaveBeenCalledTimes(1);
    gorunurluk("hidden");
    await vi.advanceTimersByTimeAsync(20 * 60_000);
    expect(getir).toHaveBeenCalledTimes(1);
    gorunurluk("visible");
    expect(getir).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(getir).toHaveBeenCalledTimes(3);
  });

  it("does nothing when nobody is signed in, and nothing after the page is left", async () => {
    const getir = yanit("hazir");
    const { rerender, unmount } = render(<Deneme acik={false} getir={getir} />);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(getir).not.toHaveBeenCalled();
    rerender(<Deneme acik getir={getir} />);
    expect(getir).toHaveBeenCalledTimes(1);
    unmount();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(getir).toHaveBeenCalledTimes(1);
  });

  it("a failed beat is silent", async () => {
    const getir = vi.fn(async () => {
      throw new Error("kapali");
    });
    render(<Deneme acik getir={getir} />);
    await vi.advanceTimersByTimeAsync(0);
    expect(uykuOku()).toBe("bilinmiyor");
  });
});
