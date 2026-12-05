// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Pencere, PencereAlt } from "./Pencere";

afterEach(cleanup);

/** An outer window with a button that opens an inner window on top of it (as "Sunuldu olarak işaretle" opens over the preview). */
function Ust({ dis, ic }: { dis: () => void; ic: () => void }) {
  const [acik, setAcik] = useState(false);
  return (
    <Pencere baslik="Dış" onKapat={dis}>
      <button type="button" onClick={() => setAcik(true)}>aç</button>
      {acik ? <Pencere baslik="İç" onKapat={() => { ic(); setAcik(false); }}>içerik</Pencere> : null}
    </Pencere>
  );
}

describe("Pencere stacked windows", () => {
  it("Escape closes only the top window, then the next one on the second press", () => {
    const dis = vi.fn();
    const ic = vi.fn();
    render(<Ust dis={dis} ic={ic} />);
    fireEvent.click(screen.getByText("aç"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(ic).toHaveBeenCalledTimes(1);
    expect(dis).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(dis).toHaveBeenCalledTimes(1);
    expect(ic).toHaveBeenCalledTimes(1);
  });

  it("a click outside the inner window closes only the inner one", () => {
    const dis = vi.fn();
    const ic = vi.fn();
    render(<Ust dis={dis} ic={ic} />);
    fireEvent.click(screen.getByText("aç"));
    const icPencere = screen.getByRole("dialog", { name: "İç" });
    fireEvent.click(icPencere.parentElement as HTMLElement);
    expect(ic).toHaveBeenCalledTimes(1);
    expect(dis).not.toHaveBeenCalled();
  });
});

describe("Pencere sizes, side sheet and footer (19-DS-03)", () => {
  it("S and M are the two centred widths; the side sheet is a third kind with its own class and the size is ignored", () => {
    const { rerender } = render(<Pencere baslik="A" boyut="S" onKapat={() => undefined}>x</Pencere>);
    expect(screen.getByRole("dialog", { name: "A" }).className).toContain("pw-s");
    rerender(<Pencere baslik="A" boyut="M" onKapat={() => undefined}>x</Pencere>);
    expect(screen.getByRole("dialog", { name: "A" }).className).toContain("pw-m");
    rerender(<Pencere baslik="A" boyut="M" kenar onKapat={() => undefined}>x</Pencere>);
    const d = screen.getByRole("dialog", { name: "A" });
    expect(d.className).toContain("pencere-kenar");
    expect(d.className).not.toContain("pw-m");
    expect(d.parentElement?.className).toContain("scrim-kenar");
  });

  it("the style sheet gives S 480, M 640 and the side sheet 480", () => {
    const css = readFileSync("src/ui/gorunum/boyut.css", "utf8") + readFileSync("src/ui/gorunum/components.css", "utf8");
    expect(css).toMatch(/\.cmd\.pw-s \{ width: min\(480px/);
    expect(css).toMatch(/\.cmd\.pw-m \{ width: min\(640px/);
    expect(css).toMatch(/\.cmd\.pencere-kenar \{ width: min\(480px/);
  });

  it("the footer is Vazgeç first, then the one filled action, both on the right", () => {
    const sec = vi.fn();
    const git = vi.fn();
    render(<Pencere baslik="F" onKapat={() => undefined} alt={<PencereAlt onVazgec={git} eylem="Kaydet" onEylem={sec} />}>x</Pencere>);
    const dugmeler = within(document.querySelector("footer.pencere-a") as HTMLElement).getAllByRole("button");
    expect(dugmeler.map((b) => b.textContent)).toEqual(["Vazgeç", "Kaydet"]);
    expect(dugmeler[0]?.className).not.toContain("primary");
    expect(dugmeler[1]?.className).toContain("primary");
    expect(readFileSync("src/ui/gorunum/kabuk.css", "utf8")).toMatch(/\.pencere-a \{[^}]*justify-content: flex-end/);
    fireEvent.click(dugmeler[1] as HTMLElement);
    fireEvent.click(dugmeler[0] as HTMLElement);
    expect(sec).toHaveBeenCalledTimes(1);
    expect(git).toHaveBeenCalledTimes(1);
  });

  it("a removing action is red and says the thing it does; it can send a form of the body; it is off while it works", () => {
    render(<Pencere baslik="F" onKapat={() => undefined} alt={<PencereAlt onVazgec={() => undefined} eylem="Dosyayı kapat" form="kapat-formu" tehlike calisiyor />}><form id="kapat-formu" /></Pencere>);
    // while it works it says so (2.33, the one save button)
    const b = screen.getByRole("button", { name: "Kaydediliyor…" }) as HTMLButtonElement;
    expect(b.className).toContain("danger");
    expect(b.type).toBe("submit");
    expect(b.getAttribute("form")).toBe("kapat-formu");
    expect(b.disabled).toBe(true);
  });

  it("a viewer window passes no action and gets one quiet button", () => {
    render(<Pencere baslik="F" onKapat={() => undefined} alt={<PencereAlt onVazgec={() => undefined} vazgec="Kapat" />}>x</Pencere>);
    expect(within(document.querySelector("footer.pencere-a") as HTMLElement).getAllByRole("button")).toHaveLength(1);
  });
});
