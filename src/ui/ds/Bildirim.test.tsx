// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AlanHatasi, alanHataOzellikleri, ToastSaglayici, TOAST_SURESI, useToast, type ToastIstegi } from "./Bildirim";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function Dugme({ a }: { a: ToastIstegi }) {
  const goster = useToast();
  return <button type="button" onClick={() => goster(a)}>göster</button>;
}
const ac = (a: ToastIstegi, sure?: number) => {
  render(<ToastSaglayici {...(sure ? { sure } : {})}><Dugme a={a} /></ToastSaglayici>);
  fireEvent.click(screen.getByText("göster"));
};

describe("Toast (19-DS-06)", () => {
  it("shows the words and leaves by itself after a few seconds", () => {
    ac({ metin: "Not eklendi." });
    expect(screen.getByRole("status").textContent).toContain("Not eklendi.");
    act(() => void vi.advanceTimersByTime(TOAST_SURESI - 1));
    expect(screen.queryByRole("status")).not.toBeNull();
    act(() => void vi.advanceTimersByTime(2));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("a refusal stays until it is closed (as a command's refusal does) and is read out at once", () => {
    ac({ metin: "Neden yazın.", tur: "hata" });
    expect(screen.getByRole("alert").textContent).toContain("Neden yazın.");
    act(() => void vi.advanceTimersByTime(TOAST_SURESI * 5));
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kapat" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("leaves at once on the next page", () => {
    ac({ metin: "Kaydedildi." });
    act(() => void window.dispatchEvent(new HashChangeEvent("hashchange")));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("waits while the pointer is on it, then leaves", () => {
    ac({ metin: "Kaydedildi." });
    const t = screen.getByRole("status");
    fireEvent.mouseEnter(t);
    act(() => void vi.advanceTimersByTime(TOAST_SURESI * 3));
    expect(screen.queryByRole("status")).not.toBeNull();
    fireEvent.mouseLeave(t);
    act(() => void vi.advanceTimersByTime(TOAST_SURESI + 10));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("a newer toast replaces the older one; the close button closes", () => {
    render(<ToastSaglayici><Dugme a={{ metin: "Bir." }} /><Dugme a={{ metin: "İki." }} /></ToastSaglayici>);
    const [b1, b2] = screen.getAllByText("göster");
    fireEvent.click(b1 as HTMLElement);
    fireEvent.click(b2 as HTMLElement);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status").textContent).toContain("İki.");
    fireEvent.click(screen.getByRole("button", { name: "Kapat" }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("an action runs and closes the toast", () => {
    const f = vi.fn();
    ac({ metin: "Silindi.", eylem: { ad: "Geri al", onClick: f } });
    fireEvent.click(screen.getByRole("button", { name: "Geri al" }));
    expect(f).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("outside the shell it does nothing and does not fail", () => {
    render(<Dugme a={{ metin: "x" }} />);
    expect(() => fireEvent.click(screen.getByText("göster"))).not.toThrow();
  });
});

describe("AlanHatasi (a field error is shown at the field)", () => {
  it("is drawn under the field in words and tied to it; nothing is drawn without an error", () => {
    const { rerender } = render(<><input id="neden" aria-label="Neden" {...alanHataOzellikleri("neden", "Neden yazın.")} /><AlanHatasi id="neden" hata="Neden yazın." /></>);
    const a = screen.getByLabelText("Neden");
    expect(a.getAttribute("aria-invalid")).toBe("true");
    expect(a.getAttribute("aria-describedby")).toBe("neden-hata");
    expect(screen.getByRole("alert").id).toBe("neden-hata");
    rerender(<><input id="neden" aria-label="Neden" {...alanHataOzellikleri("neden", null)} /><AlanHatasi id="neden" hata={null} /></>);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByLabelText("Neden").getAttribute("aria-invalid")).toBeNull();
  });
});
