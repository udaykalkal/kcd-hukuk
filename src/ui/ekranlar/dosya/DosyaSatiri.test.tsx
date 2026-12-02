// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { KartGorunum, SatirGorunum, SeritAciklamasi } from "./DosyaSatiri";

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

describe("19-SA-02: the rail is the state", () => {
  it("a running file and an active client have no rail; decided, appealed and closed files do, named once in the legend", () => {
    const { container } = render(<ul><SatirGorunum r={dava({})} sekme="Davalar" bugunIso="2026-11-23" /><SatirGorunum r={dava({ kayit: "D-2", durum: "İstinaf" })} sekme="Davalar" bugunIso="2026-11-23" /></ul>);
    const li = container.querySelectorAll("li");
    expect(li[0]?.className).toContain("ls-serit-yok");
    expect(li[1]?.className).not.toContain("ls-serit-yok");
    expect(li[1]?.querySelector(".ls-cubuk")?.className).toContain("t-kum");
    const lej = render(<SeritAciklamasi durumlar={["Derdest", "İstinaf", "Kapandı", "Kapandı"]} />);
    expect(Array.from(lej.container.querySelectorAll("li")).map((x) => x.textContent)).toEqual(["Kanun yolunda", "Kapandı"]);
    expect(render(<SeritAciklamasi durumlar={["Derdest"]} />).container.querySelector("ul")).toBeNull();
  });

  it("a client: pasif and aday have a rail and a legend, an active one has neither", () => {
    const l = render(<SeritAciklamasi muvekkil durumlar={["Aktif", "Pasif", "Aday"]} />);
    expect(Array.from(l.container.querySelectorAll("li")).map((x) => x.textContent)).toEqual(["Aday", "Pasif"]);
    expect(render(<SeritAciklamasi muvekkil durumlar={["Aktif"]} />).container.querySelector("ul")).toBeNull();
  });

  it("'Kapandı' is on a closed row once", () => {
    const { container } = render(<SatirGorunum r={dava({ durum: "Kapandı", asama: "kapandı" })} sekme="İcra" bugunIso="2026-11-23" />);
    expect((container.textContent?.match(/Kapandı/g) ?? []).length).toBeLessThanOrEqual(1);
    const k = render(<SatirGorunum r={dava({ durum: "Kapandı" })} sekme="İcra" bugunIso="2026-11-23" />);
    expect((k.container.textContent?.match(/Kapandı/g) ?? []).length).toBe(1);
  });
});
