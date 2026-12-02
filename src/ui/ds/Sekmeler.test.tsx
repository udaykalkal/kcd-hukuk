// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sekmeler } from "./Sekmeler";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const TANIM = ["ozet", "duzeltme", "birakilan", "cift", "denetim", "eslesmemis", "onay", "kisa", "diger", "veritabani"].map((id) => ({ id, ad: id }));

function Sar({ ilk = "ozet" }: { ilk?: string }) {
  const [s, setS] = useState(ilk);
  return <Sekmeler etiket="Aktarım" sekmeler={TANIM} secili={s} onSec={setS} />;
}

describe("Sekmeler", () => {
  it("scrolls the chosen tab into view when the choice changes", () => {
    const cagrilan: string[] = [];
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      cagrilan.push(this.textContent ?? "");
    };
    render(<Sar />);
    fireEvent.click(screen.getByRole("tab", { name: "veritabani" }));
    expect(cagrilan.at(-1)).toBe("veritabani");
  });

  it("fades the cut edge of a long row and draws no arrow; nothing fades when everything fits", () => {
    const sw = vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(1400);
    const cw = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
    const { container } = render(<Sar />);
    const sar = container.querySelector(".sekme-sar") as HTMLElement;
    expect(sar.classList.contains("tasma-sag")).toBe(true);
    expect(sar.classList.contains("tasma-sol")).toBe(false);
    expect(screen.queryByRole("button", { name: /sekmeler$/ })).toBeNull();
    const liste = screen.getByRole("tablist");
    liste.scrollLeft = 300;
    fireEvent.scroll(liste);
    expect(sar.classList.contains("tasma-sol")).toBe(true);
    sw.mockReturnValue(500);
    cw.mockReturnValue(600);
    fireEvent.scroll(liste);
    expect(sar.classList.contains("tasma-sag")).toBe(false);
  });

  it("is light underlined tabs: a count after the name and no boxed strip", () => {
    const { container } = render(<Sekmeler etiket="Dosyalar" secili="a" onSec={() => undefined} sekmeler={[{ id: "a", ad: "Tümü", sayi: 7 }, { id: "b", ad: "Dava", sayi: 5 }]} />);
    expect(container.querySelector(".sekmeler .sekme .count")?.textContent).toBe("7");
    expect(container.querySelector(".segment")).toBeNull();
  });

  it("the arrow keys, Home and End still move between the tabs", () => {
    render(<Sar />);
    const liste = screen.getByRole("tablist");
    fireEvent.keyDown(liste, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "duzeltme" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(liste, { key: "End" });
    expect(screen.getByRole("tab", { name: "veritabani" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(liste, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "veritabani" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(liste, { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "diger" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(liste, { key: "Home" });
    expect(screen.getByRole("tab", { name: "ozet" }).getAttribute("aria-selected")).toBe("true");
  });
});
