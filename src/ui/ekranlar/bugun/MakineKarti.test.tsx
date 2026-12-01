// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uykuYaz, type UykuDurumu } from "../../../servis/ictihatUyku";
import { MakineKarti } from "./MakineKarti";

/** A fake relay that remembers: the state it reports changes only when a press changes it. */
const durumlu = (ilk: UykuDurumu, ac: UykuDurumu, kapat: UykuDurumu) => {
  let d = ilk;
  return vi.fn(async (adres: string) => {
    if (adres.endsWith("/ac")) d = ac;
    if (adres.endsWith("/kapat")) d = kapat;
    return new Response(JSON.stringify({ durum: d }), { status: 200 });
  });
};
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

  it("not configured (the relay answers 503): the card is not there at all", async () => {
    const getir = vi.fn(async () => new Response(JSON.stringify({ kod: "ictihat_yok" }), { status: 503 }));
    const { container } = render(<MakineKarti yonetici={false} getir={getir as never} />);
    await waitFor(() => expect(getir).toHaveBeenCalledWith("/aktarici/ictihat/makine", expect.objectContaining({ method: "GET" })));
    expect(container.textContent).toBe("");
  });

  it("off: grey dot, 'Kapalı', and everyone sees Aç; one press starts it, a member never sees Kapat", async () => {
    uykuYaz("kapali");
    const getir = durumlu("kapali", "baslatiliyor", "kapali");
    render(<MakineKarti yonetici={false} getir={getir as never} />);
    expect(screen.getByText("İçtihat makinesi: Kapalı")).toBeTruthy();
    expect(document.querySelector(".mkk-nokta.t-tas")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Kapat" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Aç" }));
    await waitFor(() => expect(getir).toHaveBeenCalledWith("/aktarici/ictihat/makine/ac", expect.objectContaining({ method: "POST" })));
    await waitFor(() => expect(screen.getByText("İçtihat makinesi: Açılıyor · ücretlendirilir")).toBeTruthy());
  });

  it("19-UB-01: off: Aç is tinted, not filled (Bugün keeps no filled button of its own besides the page's)", async () => {
    uykuYaz("kapali");
    render(<MakineKarti yonetici={false} getir={durumlu("kapali", "kapali", "kapali") as never} />);
    expect(screen.getByRole("button", { name: "Aç" }).className).not.toContain("primary");
  });

  it("open: green dot, 'Açık · ücretlendirilir'; a member has no Kapat and no Aç", async () => {
    uykuYaz("hazir");
    render(<MakineKarti yonetici={false} getir={kur("hazir") as never} />);
    expect(screen.getByText("İçtihat makinesi: Açık · ücretlendirilir")).toBeTruthy();
    expect(document.querySelector(".mkk-nokta.t-yaprak")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("open: only the yönetici sees Kapat; it asks first, Vazgeç stops nothing, the pop-up Kapat stops it", async () => {
    uykuYaz("hazir");
    const getir = durumlu("hazir", "hazir", "kapaniyor");
    render(<MakineKarti yonetici getir={getir as never} />);
    await waitFor(() => expect(getir).toHaveBeenCalled());
    getir.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Kapat" }));
    expect(screen.getByRole("dialog", { name: "İçtihat makinesi kapatılsın mı?" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(getir).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Kapat" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Kapat" }).at(-1)!);
    await waitFor(() => expect(getir).toHaveBeenCalledWith("/aktarici/ictihat/makine/kapat", expect.objectContaining({ method: "POST" })));
  });

  it("open for more than 2 hours (first seen on this device): says how long, roughly; under 2 hours it says nothing", async () => {
    uykuYaz("hazir");
    const simdi = 1_800_000_000_000;
    localStorage.setItem(ANAHTAR, String(simdi - 3 * SAAT - 600_000));
    render(<MakineKarti yonetici={false} getir={kur("hazir") as never} saat={() => simdi} />);
    expect(screen.getByText("Açık kalma süresi: yaklaşık 3 sa")).toBeTruthy();
    cleanup();
    localStorage.setItem(ANAHTAR, String(simdi - SAAT));
    render(<MakineKarti yonetici={false} getir={kur("hazir") as never} saat={() => simdi} />);
    expect(screen.queryByText(/Açık kalma süresi/)).toBeNull();
  });

  it("the first time this device sees it open is remembered; seeing it off forgets it", async () => {
    uykuYaz("hazir");
    const simdi = 1_800_000_000_000;
    render(<MakineKarti yonetici={false} getir={kur("hazir") as never} saat={() => simdi} />);
    await waitFor(() => expect(localStorage.getItem(ANAHTAR)).toBe(String(simdi)));
    act(() => uykuYaz("kapali"));
    await waitFor(() => expect(localStorage.getItem(ANAHTAR)).toBeNull());
  });

  it("reads the state at once and then every 60 s while the page is visible; a hidden page does not read", async () => {
    vi.useFakeTimers();
    uykuYaz("kapali");
    const getir = kur("kapali");
    render(<MakineKarti yonetici={false} getir={getir as never} />);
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
