// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AramaliSecim, secimSuz, type SecimSecenegi } from "./AramaliSecim";
import { Pencere } from "./Pencere";

afterEach(cleanup);

const MUVEKKILLER: SecimSecenegi[] = [
  { id: "m1", ad: "Akka Aksesuar", kod: "M-0001" },
  { id: "m2", ad: "Karteks Tekstil", kod: "M-0002" },
  { id: "m3", ad: "Kare Mühendislik", kod: "M-0003" },
  { id: "m4", ad: "Selim Çakar", kod: "M-0004" },
  { id: "m5", ad: "Bora Kalkan", kod: "M-0005" },
];

function Sar({ ilk = "", onDegis }: { ilk?: string; onDegis?: (v: string) => void }) {
  const [v, setV] = useState(ilk);
  return <AramaliSecim id="ms" etiket="Müvekkil" secenekler={MUVEKKILLER} deger={v} onDegis={(x) => { setV(x); onDegis?.(x); }} />;
}
const alan = () => screen.getByRole("combobox", { name: "Müvekkil" }) as HTMLInputElement;
const adlar = () => screen.queryAllByRole("option").map((o) => o.querySelector(".as-ad")?.textContent);

describe("AramaliSecim", () => {
  it("typing \"kar\" leaves the names that start with it first, then the others that contain it", () => {
    render(<Sar />);
    fireEvent.change(alan(), { target: { value: "kar" } });
    expect(adlar()).toEqual(["Karteks Tekstil", "Kare Mühendislik", "Selim Çakar"]);
  });

  it("folds Turkish letters and finds a row by its code", () => {
    expect(secimSuz(MUVEKKILLER, "CAKAR").map((s) => s.id)).toEqual(["m4"]);
    expect(secimSuz(MUVEKKILLER, "m-0003").map((s) => s.id)).toEqual(["m3"]);
    expect(secimSuz(MUVEKKILLER, "mühen").map((s) => s.id)).toEqual(["m3"]);
  });

  it("every row shows the name and the code", () => {
    render(<Sar />);
    fireEvent.click(alan());
    const ilk = screen.getAllByRole("option")[0] as HTMLElement;
    expect(within(ilk).getByText("Akka Aksesuar")).toBeTruthy();
    expect(within(ilk).getByText("M-0001")).toBeTruthy();
  });

  it("Enter chooses the highlighted row; the arrow keys move it", () => {
    const seen = vi.fn();
    render(<Sar onDegis={seen} />);
    fireEvent.change(alan(), { target: { value: "kar" } });
    fireEvent.keyDown(alan(), { key: "ArrowDown" });
    fireEvent.keyDown(alan(), { key: "Enter" });
    expect(seen).toHaveBeenLastCalledWith("m3");
    expect(alan().value).toBe("Kare Mühendislik");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("empty stays empty: opening, Tab, Escape and leaving the field choose nothing", () => {
    const seen = vi.fn();
    render(<Sar onDegis={seen} />);
    fireEvent.click(alan());
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.keyDown(alan(), { key: "Tab" });
    fireEvent.keyDown(alan(), { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.change(alan(), { target: { value: "kar" } });
    fireEvent.blur(alan());
    expect(seen).not.toHaveBeenCalled();
    expect(alan().value).toBe("");
  });

  it("Enter with the list closed chooses nothing and is left to the form", () => {
    const seen = vi.fn();
    render(<Sar onDegis={seen} />);
    const ok = fireEvent.keyDown(alan(), { key: "Enter" });
    expect(ok).toBe(true); // not prevented: the form may be sent
    expect(seen).not.toHaveBeenCalled();
  });

  it("typing over a chosen row empties the choice at once", () => {
    const seen = vi.fn();
    render(<Sar ilk="m2" onDegis={seen} />);
    expect(alan().value).toBe("Karteks Tekstil");
    fireEvent.change(alan(), { target: { value: "Karte" } });
    expect(seen).toHaveBeenLastCalledWith("");
  });

  it("the clear button empties the choice", () => {
    const seen = vi.fn();
    render(<Sar ilk="m2" onDegis={seen} />);
    fireEvent.click(screen.getByRole("button", { name: "Müvekkil: seçimi temizle" }));
    expect(seen).toHaveBeenLastCalledWith("");
    expect(alan().value).toBe("");
  });

  it("a click on a row chooses it", () => {
    const seen = vi.fn();
    render(<Sar onDegis={seen} />);
    fireEvent.click(alan());
    fireEvent.click(screen.getByRole("option", { name: /Bora Kalkan/ }));
    expect(seen).toHaveBeenLastCalledWith("m5");
  });

  it("says plainly when nothing matches, and speaks the count for a screen reader", () => {
    render(<Sar />);
    fireEvent.change(alan(), { target: { value: "zzz" } });
    expect(screen.getAllByText("Eşleşen kayıt yok").length).toBeGreaterThan(0);
    fireEvent.change(alan(), { target: { value: "kar" } });
    expect(screen.getByRole("status").textContent).toBe("3 sonuç");
  });

  it("exposes the combobox pattern: expanded state and the active row", () => {
    render(<Sar />);
    expect(alan().getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(alan());
    expect(alan().getAttribute("aria-expanded")).toBe("true");
    const aktif = alan().getAttribute("aria-activedescendant");
    expect(aktif).toBeTruthy();
    expect(document.getElementById(aktif ?? "")?.getAttribute("role")).toBe("option");
  });

  it("draws at most `sinir` rows and asks for more letters for the rest", () => {
    const cok = Array.from({ length: 80 }, (_, i) => ({ id: `x${i}`, ad: `Kişi ${i}` }));
    render(<AramaliSecim id="c" etiket="Kişi" secenekler={cok} deger="" onDegis={() => undefined} sinir={50} />);
    fireEvent.click(screen.getByRole("combobox", { name: "Kişi" }));
    expect(screen.getAllByRole("option")).toHaveLength(50);
    expect(screen.getByText("30 kayıt daha var; yazarak daraltın")).toBeTruthy();
  });

  it("Escape closes only the list while it is open; the window closes on the next Escape", () => {
    const kapat = vi.fn();
    render(<Pencere baslik="Form" onKapat={kapat}><Sar /></Pencere>);
    fireEvent.click(alan());
    fireEvent.keyDown(alan(), { key: "Escape" });
    expect(kapat).not.toHaveBeenCalled();
    fireEvent.keyDown(alan(), { key: "Escape" });
    expect(kapat).toHaveBeenCalledTimes(1);
  });
});
