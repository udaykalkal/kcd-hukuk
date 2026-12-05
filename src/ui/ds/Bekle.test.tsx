// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Bekle, BekleSatiri } from "./Bekle";
import { BekleSayfa, YerTutucu } from "./YerTutucu";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const gec = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const satir = () => screen.queryByRole("status")?.textContent ?? "";

describe("the one waiting rule (2.33)", () => {
  it("shows nothing for the first 0.3 s, then says what is happening", () => {
    render(<Bekle mesgul metin="Belgeler okunuyor…" />);
    gec(299);
    expect(screen.queryByRole("status")).toBeNull();
    gec(1);
    expect(satir()).toBe("Belgeler okunuyor…");
  });

  it("a wait shorter than 0.3 s is never seen", () => {
    const c = render(<Bekle mesgul metin="Okunuyor…" />);
    gec(200);
    c.rerender(<Bekle mesgul={false} metin="Okunuyor…" />);
    gec(2000);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("once shown it stays at least 0.4 s with the same words, so it does not flash", () => {
    const c = render(<Bekle mesgul metin="2 belge okunuyor…" />);
    gec(350);
    c.rerender(<Bekle mesgul={false} metin="0 belge okunuyor…" />);
    gec(300);
    expect(satir()).toBe("2 belge okunuyor…");
    gec(100);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("a long wait ends at once", () => {
    const c = render(<Bekle mesgul metin="Okunuyor…" />);
    gec(3000);
    c.rerender(<Bekle mesgul={false} metin="Okunuyor…" />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("offers Vazgeç only after a second of waiting, and only where there is something to give up", () => {
    const vazgec = vi.fn();
    render(<BekleSatiri metin="Belgeler okunuyor…" onVazgec={vazgec} />);
    gec(999);
    expect(screen.queryByRole("button", { name: "Vazgeç" })).toBeNull();
    gec(1);
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(vazgec).toHaveBeenCalledTimes(1);
    cleanup();
    render(<BekleSatiri metin="Drive’a kaydediliyor…" />);
    gec(3000);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("the grey placeholder is one busy status: shapes after 0.3 s, the step in words after 2 s, no figure of the office", () => {
    const { container } = render(<YerTutucu satir={5} adim="Kayıtlar okunuyor…" />);
    const s = screen.getByRole("status", { name: "Yükleniyor" });
    expect(s.getAttribute("aria-busy")).toBe("true");
    expect(container.querySelectorAll(".yt-satir")).toHaveLength(0);
    gec(300);
    expect(container.querySelectorAll(".yt-satir")).toHaveLength(5);
    expect(s.textContent).toBe("");
    gec(1700);
    expect(s.textContent).toBe("Kayıtlar okunuyor…");
  });

  it("a page that waits shows nothing, then the placeholder, then the page; a quick read shows the page at once", () => {
    const sayfa = (bekliyor: boolean) => <BekleSayfa bekliyor={bekliyor}><p>sayfa</p></BekleSayfa>;
    const c = render(sayfa(true));
    expect(screen.queryByText("sayfa")).toBeNull();
    gec(100);
    c.rerender(sayfa(false));
    expect(screen.getByText("sayfa")).toBeTruthy();
    cleanup();
    const d = render(sayfa(true));
    gec(350);
    expect(d.container.querySelector(".yt-satir")).toBeTruthy();
    d.rerender(sayfa(false));
    expect(screen.queryByText("sayfa")).toBeNull();
    gec(400);
    expect(screen.getByText("sayfa")).toBeTruthy();
    expect(d.container.querySelector(".yt-satir")).toBeNull();
  });
});
