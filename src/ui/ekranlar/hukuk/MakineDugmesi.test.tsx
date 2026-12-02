// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uykuOku, uykuYaz, type UykuDurumu } from "../../../servis/ictihatUyku";
import { MakineDugmesi } from "./MakineDugmesi";

const kur = (sonra: UykuDurumu) => vi.fn(async () => new Response(JSON.stringify({ durum: sonra }), { status: 200 }));

describe("İçtihat makinesi düğmesi", () => {
  beforeEach(() => uykuYaz("bilinmiyor"));
  afterEach(cleanup);

  it("off: says Kapalı and one press on Aç starts it (POST makine/ac)", async () => {
    uykuYaz("kapali");
    const getir = kur("baslatiliyor");
    render(<MakineDugmesi getir={getir as never} />);
    expect(screen.getByText("Kapalı")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Aç" }));
    await waitFor(() => expect(uykuOku()).toBe("baslatiliyor"));
    expect(getir).toHaveBeenCalledWith("/aktarici/ictihat/makine/ac", expect.objectContaining({ method: "POST" }));
    expect(screen.getByText("Açılıyor…")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bekleyin" }).hasAttribute("disabled")).toBe(true);
  });

  it("19-UB-01: off: Aç is tinted, not filled", () => {
    uykuYaz("kapali");
    render(<MakineDugmesi getir={kur("kapali") as never} />);
    expect(screen.getByRole("button", { name: "Aç" }).className).not.toContain("primary");
  });

  it("ready: Kapat asks first; Vazgeç stops nothing; Kapat in the pop-up stops it", async () => {
    uykuYaz("hazir");
    const getir = kur("kapaniyor");
    render(<MakineDugmesi getir={getir as never} />);
    expect(screen.getByText("Hazır")).toBeTruthy();
    expect(screen.getByText("Açık kaldığı sürece ücretlendirilir.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kapat" }));
    expect(screen.getByRole("dialog", { name: "İçtihat makinesi kapatılsın mı?" })).toBeTruthy();
    expect(screen.getByText("Kapalıyken arama yapılamaz.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(getir).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Kapat" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Kapat" }).at(-1)!);
    await waitFor(() => expect(uykuOku()).toBe("kapaniyor"));
    expect(getir).toHaveBeenCalledWith("/aktarici/ictihat/makine/kapat", expect.objectContaining({ method: "POST" }));
    expect(screen.getByText("Kapanıyor…")).toBeTruthy();
  });
});
