// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Segment } from "./Segment";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const YEDI = ["Hesap", "Süre", "Mevzuat", "İçtihat", "Gündem", "Formlar", "Araçlar"].map((ad) => ({ id: ad.toLowerCase(), ad }));

function Sar({ tur, ilk = "hesap", sayi }: { tur?: "sekme" | "secim"; ilk?: string; sayi?: boolean }) {
  const [d, setD] = useState(ilk);
  return <Segment etiket="Hukuk" secenekler={sayi ? YEDI.map((s, i) => ({ ...s, sayi: i * 1000 })) : YEDI} deger={d} onDegis={setD} {...(tur ? { tur } : {})} />;
}

describe("Segment", () => {
  it("is a tab row by default: one tab selected, the others out of the Tab order", () => {
    render(<Sar />);
    expect(screen.getByRole("tablist", { name: "Hukuk" })).toBeTruthy();
    expect(screen.getAllByRole("tab")).toHaveLength(7);
    expect(screen.getByRole("tab", { name: "Hesap" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tab", { name: "Süre" }).getAttribute("tabindex")).toBe("-1");
  });

  it("as a choice it is a radio group", () => {
    render(<Sar tur="secim" />);
    expect(screen.getByRole("radiogroup", { name: "Hukuk" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Süre" }));
    expect(screen.getByRole("radio", { name: "Süre" }).getAttribute("aria-checked")).toBe("true");
  });

  it("the arrow keys, Home and End move the choice and the focus, and stop at the ends", () => {
    render(<Sar />);
    const liste = screen.getByRole("tablist");
    fireEvent.keyDown(liste, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Süre" }).getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Süre" }));
    fireEvent.keyDown(liste, { key: "End" });
    fireEvent.keyDown(liste, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Araçlar" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(liste, { key: "Home" });
    expect(screen.getByRole("tab", { name: "Hesap" }).getAttribute("aria-selected")).toBe("true");
  });

  it("a row that does not fit fades at the cut edge and has no arrow button; it scrolls the chosen segment into view", () => {
    const bak: string[] = [];
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      bak.push(this.textContent ?? "");
    };
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(360);
    render(<Sar />);
    const liste = screen.getByRole("tablist");
    expect(liste.className).toContain("tasma-sag");
    expect(liste.className).not.toContain("tasma-sol");
    expect(screen.queryByRole("button", { name: /sekmeler/i })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Araçlar" }));
    expect(bak.at(-1)).toBe("Araçlar");
    liste.scrollLeft = 200;
    fireEvent.scroll(liste);
    expect(liste.className).toContain("tasma-sol");
  });

  it("shows counts after the name and links a tab to its panel", () => {
    render(<Segment etiket="x" secenekler={[{ id: "a", ad: "Dosyalar", sayi: 1234 }]} deger="a" onDegis={() => undefined} panel={(id) => `p-${id}`} />);
    expect(screen.getByRole("tab", { name: /Dosyalar/ }).textContent).toBe("Dosyalar1.234");
    expect(screen.getByRole("tab").getAttribute("aria-controls")).toBe("p-a");
  });

  it("the style sheet keeps it compact and 44 high on touch, and fades instead of an arrow", () => {
    const css = readFileSync("src/ui/gorunum/components.css", "utf8");
    expect(css).toMatch(/\.segment \{[^}]*width: fit-content/);
    expect(css).toMatch(/\.segment\.tasma-sag \{[^}]*mask-image/);
    expect(css).toMatch(/@media \(max-width: 899px\) \{ \.segment \{ min-height: var\(--h-touch\)/);
  });
});
