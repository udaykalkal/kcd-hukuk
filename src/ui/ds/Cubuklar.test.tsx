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

describe("19-F2-01 the month chart shows only the months that fit", () => {
  const aylar = Array.from({ length: 12 }, (_, i) => ({ id: `a${i}`, etiket: `Ay ${i + 1}`, deger: 100 + i, metin: `${100 + i} TL` }));
  const kutu = (w: number) => vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(w);
  afterEach(() => vi.restoreAllMocks());
  it("in a narrow box (250) shows the newest five and pages back and forward", () => {
    kutu(250);
    render(<Cubuklar ad="Aylık" ozet="12 ay" yon="dikey" veri={aylar} onSec={() => undefined} />);
    expect(screen.getAllByRole("button", { name: /kayıtları aç/ })).toHaveLength(5);
    expect(screen.getByRole("button", { name: /^Ay 12:/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Ay 7:/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sonraki aylar ›" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "‹ Önceki aylar" }));
    expect(screen.getByRole("button", { name: /^Ay 7:/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sonraki aylar ›" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sonraki aylar ›" }));
    expect(screen.getByRole("button", { name: /^Ay 12:/ })).toBeTruthy();
  });
  it("in a wide box (900) shows all twelve and no paging", () => {
    kutu(900);
    render(<Cubuklar ad="Aylık" ozet="12 ay" yon="dikey" veri={aylar} onSec={() => undefined} />);
    expect(screen.getAllByRole("button", { name: /kayıtları aç/ })).toHaveLength(12);
    expect(screen.queryByRole("button", { name: "‹ Önceki aylar" })).toBeNull();
  });
  it("the table shows every month even in a narrow box", () => {
    kutu(250);
    render(<Cubuklar ad="Aylık" ozet="12 ay" yon="dikey" veri={aylar} onSec={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Tablo olarak göster" }));
    expect(screen.getByText("Ay 1")).toBeTruthy();
  });
});

describe("19-F2 (point 9): the legend only when two series are really drawn", () => {
  const ay = (o: number) => [{ id: "a", etiket: "Oca", deger: 10, metin: "10 TL", onceki: { deger: o, metin: `${o} TL` } }];
  it("no legend while the year before is empty; the legend when it has a bar", () => {
    const r = render(<Cubuklar ad="X" ozet="x" yon="dikey" veri={ay(0)} />);
    expect(screen.queryByText("Bir yıl önce")).toBeNull();
    r.unmount();
    render(<Cubuklar ad="X" ozet="x" yon="dikey" veri={ay(5)} />);
    expect(screen.getByText(/Bir yıl önce/)).toBeTruthy();
  });
});
