// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Tablo, type TabloSutun } from "./Tablo";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

interface Satir {
  id: string;
  ad: string;
  tutar: string;
  not: string;
  tel: string;
}
const SATIRLAR: Satir[] = [
  { id: "1", ad: "Akka Aksesuar", tutar: "1.200 TL", not: "", tel: "0532 111 22 33" },
  { id: "2", ad: "Karteks Tekstil", tutar: "—", not: "Ödendi", tel: "" },
];
const SUTUNLAR: TabloSutun<Satir>[] = [
  { id: "ad", baslik: "Müvekkil", hucre: (s) => s.ad, satirBasi: true },
  { id: "tutar", baslik: "Tutar", hucre: (s) => s.tutar, sag: true },
  { id: "not", baslik: "Not", hucre: (s) => s.not, alta: true },
  { id: "tel", baslik: "Telefon", hucre: (s) => s.tel, alta: true },
];
const ciz = (p: Partial<Parameters<typeof Tablo<Satir>>[0]> = {}) => render(<Tablo<Satir> ad="t" etiket="Deneme" sutunlar={SUTUNLAR} satirlar={SATIRLAR} anahtar={(s) => s.id} {...p} />);

describe("Tablo: readable and touchable (19-DS-09)", () => {
  it("the whole row is the target: a press on any cell opens it, and so do Enter and Space on the row", () => {
    const ac = vi.fn();
    ciz({ satirAc: ac });
    const satir = screen.getByRole("row", { name: /Akka Aksesuar/ });
    expect(satir.getAttribute("tabindex")).toBe("0");
    fireEvent.click(within(satir).getByText("1.200 TL"));
    expect(ac).toHaveBeenLastCalledWith(SATIRLAR[0]);
    fireEvent.keyDown(satir, { key: "Enter" });
    fireEvent.keyDown(satir, { key: " " });
    expect(ac).toHaveBeenCalledTimes(3);
  });

  it("a button or link inside the row keeps its own press and does not open the row", () => {
    const ac = vi.fn();
    const duzenle = vi.fn();
    ciz({ satirAc: ac, sutunlar: [{ id: "ad", baslik: "Müvekkil", hucre: (s) => <button type="button" onClick={duzenle}>{s.ad} düzenle</button>, satirBasi: true }] });
    fireEvent.click(screen.getByRole("button", { name: "Akka Aksesuar düzenle" }));
    expect(duzenle).toHaveBeenCalledTimes(1);
    expect(ac).not.toHaveBeenCalled();
  });

  it("without `satirAc` a row is not a tab stop", () => {
    ciz();
    expect(screen.getByRole("row", { name: /Akka/ }).getAttribute("tabindex")).toBeNull();
  });

  it("empty cells are blank: no dash, no text", () => {
    ciz({ sutunlar: SUTUNLAR.slice(0, 3) });
    const ikinci = screen.getByRole("row", { name: /Karteks/ });
    const hucreler = within(ikinci).getAllByRole("cell");
    expect(hucreler[0]?.textContent).toBe(""); // Tutar "—" is blank
    expect(within(screen.getByRole("row", { name: /Akka/ })).getAllByRole("cell")[1]?.textContent).toBe("");
  });

  it("a table narrower than 560 px moves the `alta` columns under the name, without the blank ones; a wide one keeps columns", () => {
    let genislik = 900;
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => genislik);
    let cb: () => void = () => undefined;
    vi.stubGlobal("ResizeObserver", class { constructor(f: () => void) { cb = f; } observe() { /* none */ } disconnect() { /* none */ } });
    const { container } = ciz();
    expect(container.querySelector(".tablo-dar")).toBeNull();
    genislik = 420;
    act(() => cb());
    const kap = container.querySelector(".tablo-kap") as HTMLElement;
    expect(kap.className).toContain("tablo-dar");
    const akka = within(screen.getByRole("row", { name: /Akka/ })).getByRole("rowheader");
    expect(akka.querySelector(".tablo-altta")?.textContent).toContain("Telefon");
    expect(akka.querySelector(".tablo-altta")?.textContent).not.toContain("Not");
    expect(container.querySelectorAll("th.tablo-alta")).toHaveLength(2);
  });

  it("the style sheet shows the moved columns only on a narrow table, and keeps rows 44 high on touch", () => {
    const css = readFileSync("src/ui/gorunum/boyut.css", "utf8");
    expect(css).toMatch(/\.tablo-altta \{ display: none; \}/);
    expect(css).toMatch(/\.tablo-dar \.tablo-alta \{ display: none; \}/);
    expect(css).toMatch(/@media \(max-width: 768px\) \{ \.ayar-tablo tbody :is\(td, th\) \{ height: var\(--h-touch\)/);
  });
});
