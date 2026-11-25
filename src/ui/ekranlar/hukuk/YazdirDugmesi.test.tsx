// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { YazdirDugmesi } from "./YazdirDugmesi";

afterEach(cleanup);

describe("Yazdır of a result card", () => {
  it("draws the A4 sheet (title, date, typed values, figure, numbered working, dayanak) only while printing", () => {
    const yazdir = vi.fn();
    vi.stubGlobal("print", yazdir);
    render(
      <section className="hk-sayfa">
        <div aria-label="Bilgiler">
          <label htmlFor="a">Anapara</label>
          <input id="a" defaultValue="100.000,00" />
          <label htmlFor="b">Kanun</label>
          <select id="b" defaultValue="6183"><option value="6183">6183 s. Kanun</option></select>
          <label htmlFor="c">Boş alan</label>
          <input id="c" defaultValue="" />
        </div>
        <YazdirDugmesi baslik="Faiz hesabı" buyuk="12.000,00 TL" adimlar={["Birinci adım", "İkinci adım"]} dayanak={["3095 s. Kanun m.1"]} simdi={new Date("2026-11-26T09:00:00Z")} />
      </section>,
    );
    expect(document.querySelector(".hk-yazdir-kok")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Yazdır" }));
    const kok = document.querySelector(".hk-yazdir-kok") as HTMLElement;
    expect(kok.parentElement).toBe(document.body);
    expect(kok.querySelector("h1")?.textContent).toBe("Faiz hesabı");
    expect(kok.textContent).toContain("26.11.2026");
    expect([...kok.querySelectorAll(".hk-yazdir-girdi li")].map((l) => l.textContent)).toEqual(["Anapara 100.000,00", "Kanun 6183 s. Kanun"]);
    expect([...kok.querySelectorAll("ol li")].map((l) => l.textContent)).toEqual(["Birinci adım", "İkinci adım"]);
    expect(kok.textContent).toContain("Dayanak: 3095 s. Kanun m.1");
    expect(yazdir).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
