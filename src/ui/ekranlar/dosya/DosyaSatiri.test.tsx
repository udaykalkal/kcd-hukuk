// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { KartGorunum, SatirGorunum } from "./DosyaSatiri";

afterEach(cleanup);

const dava = (ek: Record<string, string>) => ({ kayit: "D-0001", muvekkil: "Kurgu Ltd", karsi: "Örnek AŞ", durum: "Derdest", asama: "", ...ek });
const kapsullar = (k: HTMLElement): string[] => Array.from(k.querySelectorAll(".kapsul")).map((e) => e.textContent ?? "");

describe("Dosyalar row: colour jobs (U10)", () => {
  it("shows the stage as a chip (mapped, never the raw sheet text) and draws nothing for Derdest", () => {
    const { container } = render(<SatirGorunum r={dava({ asama: "C22 yapılacak tahkikat" })} sekme="Davalar" bugunIso="2026-11-23" />);
    expect(kapsullar(container)).toEqual(["Tahkikat"]);
    expect(container.textContent).not.toContain("C22");
    expect(container.textContent).not.toContain("Derdest");
    // the stage is on the row once: the second line does not repeat it
    expect(container.querySelector(".ls-a")?.textContent ?? "").not.toContain("Tahkikat");
  });

  it("a durum other than Derdest is still a chip, next to the stage", () => {
    const { container } = render(<SatirGorunum r={dava({ durum: "İstinaf", asama: "istinaf" })} sekme="Davalar" bugunIso="2026-11-23" />);
    expect(kapsullar(container)).toEqual(["Kanun yolu", "İstinaf"]);
  });

  it("the card view shows the stage chip too", () => {
    const { container } = render(<KartGorunum r={dava({ asama: "tahkikat" })} sekme="Davalar" bugunIso="2026-11-23" />);
    expect(kapsullar(container)).toEqual(["Tahkikat"]);
  });

  it("no stage chip when the sheet names no stage", () => {
    const { container } = render(<SatirGorunum r={dava({})} sekme="Davalar" bugunIso="2026-11-23" />);
    expect(kapsullar(container)).toEqual([]);
  });
});

describe("19-F1-05 (point 9): the state is said once, by the capsule; no rail repeats it and no legend explains it", () => {
  it("no row of the list carries a rail", () => {
    const { container } = render(<ul><SatirGorunum r={dava({})} sekme="Davalar" bugunIso="2026-11-23" /><SatirGorunum r={dava({ kayit: "D-2", durum: "İstinaf" })} sekme="Davalar" bugunIso="2026-11-23" /></ul>);
    for (const li of Array.from(container.querySelectorAll("li"))) expect(li.className).toContain("ls-serit-yok");
  });
});
