// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Cubuklar, DIGER_ID } from "./Cubuklar";

afterEach(() => cleanup());

const veri = Array.from({ length: 14 }, (_, i) => ({ id: `n${i}`, etiket: `Kalem ${i}`, deger: (14 - i) * 100, metin: `${(14 - i) * 100} TL` }));

describe("Cubuklar enFazla", () => {
  it("keeps the biggest bars and sums the rest into one last bar that opens the remaining rows; the table lists everything", () => {
    const sec = vi.fn();
    render(<Cubuklar ad="Masraf" ozet="14 kalem" yon="yatay" veri={veri} enFazla={10} toplamMetni={(d) => `${d} TL`} onSec={sec} />);
    expect(screen.getAllByRole("button", { name: /kayıtları aç/ })).toHaveLength(11);
    const diger = screen.getByRole("button", { name: /^Diğer \(4 kalem\): 1000 TL/ });
    fireEvent.click(diger);
    expect(sec).toHaveBeenCalledWith(DIGER_ID);
    fireEvent.click(screen.getByRole("button", { name: "Tablo olarak göster" }));
    expect(screen.getByText("Kalem 13")).toBeTruthy();
    expect(screen.queryByText(/Diğer \(/)).toBeNull();
  });
  it("19-SB-06 (R-UB7): the view switch is a plain tinted button that changes its words, not a pressed toggle", () => {
    render(<Cubuklar ad="Masraf" ozet="14 kalem" yon="yatay" veri={veri} onSec={() => undefined} />);
    const d = screen.getByRole("button", { name: "Tablo olarak göster" });
    expect(d.getAttribute("aria-pressed")).toBeNull();
    expect(d.className).toMatch(/\bbtn\b/);
    expect(d.className).not.toMatch(/ghost/);
    fireEvent.click(d);
    const geri = screen.getByRole("button", { name: "Grafik olarak göster" });
    expect(geri.getAttribute("aria-pressed")).toBeNull();
  });
  it("without the prop every bar is drawn", () => {
    render(<Cubuklar ad="Masraf" ozet="14 kalem" yon="yatay" veri={veri} onSec={() => undefined} />);
    expect(screen.getAllByRole("button", { name: /kayıtları aç/ })).toHaveLength(14);
  });
});
