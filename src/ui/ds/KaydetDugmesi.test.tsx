// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KaydetDugmesi } from "./KaydetDugmesi";
import { PencereAlt } from "./Pencere";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const gec = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const dugme = (ad: string) => screen.getByRole("button", { name: ad }) as HTMLButtonElement;

describe("the save button (2.33)", () => {
  it("while saving says so, cannot be pressed, and keeps room for both words", () => {
    const bas = vi.fn();
    const c = render(<KaydetDugmesi type="button" onClick={bas}>Kaydet</KaydetDugmesi>);
    expect(dugme("Kaydet").disabled).toBe(false);
    expect(dugme("Kaydet").querySelector("[data-es]")!.getAttribute("data-es")).toBe("Kaydediliyor…");
    c.rerender(<KaydetDugmesi type="button" onClick={bas} calisiyor>Kaydet</KaydetDugmesi>);
    const b = dugme("Kaydediliyor…");
    expect(b.disabled).toBe(true);
    expect(b.getAttribute("aria-busy")).toBe("true");
    expect(b.querySelector("[data-es]")!.getAttribute("data-es")).toBe("Kaydet");
    fireEvent.click(b);
    expect(bas).not.toHaveBeenCalled();
  });

  it("where the window stays open it says Kaydedildi for 1.5 s, then offers saving again", () => {
    const c = render(<KaydetDugmesi kaydedildi={0}>Kaydet</KaydetDugmesi>);
    c.rerender(<KaydetDugmesi kaydedildi={0} calisiyor>Kaydet</KaydetDugmesi>);
    c.rerender(<KaydetDugmesi kaydedildi={1}>Kaydet</KaydetDugmesi>);
    expect(dugme("Kaydedildi ✓").disabled).toBe(false);
    gec(1499);
    expect(dugme("Kaydedildi ✓")).toBeTruthy();
    gec(1);
    expect(dugme("Kaydet")).toBeTruthy();
    c.rerender(<KaydetDugmesi kaydedildi={2}>Kaydet</KaydetDugmesi>);
    expect(dugme("Kaydedildi ✓")).toBeTruthy();
  });

  it("a save that failed brings the word back and never says saved", () => {
    const c = render(<KaydetDugmesi kaydedildi={0} calisiyor>Kaydet</KaydetDugmesi>);
    c.rerender(<KaydetDugmesi kaydedildi={0}>Kaydet</KaydetDugmesi>);
    expect(dugme("Kaydet").disabled).toBe(false);
    expect(screen.queryByText("Kaydedildi ✓")).toBeNull();
  });

  it("shows its words, not the turning ring of other busy buttons, which would widen it", () => {
    expect(readFileSync("src/ui/gorunum/ds.css", "utf8")).toContain('.btn[aria-busy="true"]:has(> .kd)::before { content: none; }');
  });

  it("a double press sends once", () => {
    const gonder = vi.fn();
    function Form() {
      const [calisiyor, setCalisiyor] = useState(false);
      return (
        <form onSubmit={(e) => { e.preventDefault(); gonder(); setCalisiyor(true); }}>
          <KaydetDugmesi calisiyor={calisiyor}>Kaydet</KaydetDugmesi>
        </form>
      );
    }
    render(<Form />);
    const b = dugme("Kaydet");
    fireEvent.click(b);
    fireEvent.click(b);
    expect(gonder).toHaveBeenCalledTimes(1);
  });

  it("the foot of a window uses it: busy words, its own where the action is not a save", () => {
    const c = render(<PencereAlt onVazgec={() => undefined} eylem="Kaydet" calisiyor />);
    expect(dugme("Kaydediliyor…").disabled).toBe(true);
    expect(dugme("Vazgeç").disabled).toBe(false);
    c.rerender(<PencereAlt onVazgec={() => undefined} eylem="Bağla" sirasinda="Bağlanıyor…" calisiyor />);
    expect(dugme("Bağlanıyor…")).toBeTruthy();
    c.rerender(<PencereAlt onVazgec={() => undefined} eylem="Kaldır" tehlike devreDisi />);
    expect(dugme("Kaldır").disabled).toBe(true);
    expect(dugme("Kaldır").className).toContain("danger");
  });
});
