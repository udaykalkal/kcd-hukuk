// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { GorunumKarti } from "../ekranlar/ayarlar/GorunumKarti";
import { VARSAYILAN, type Tercih } from "../ekranlar/ayarlar/tercih";
import { ozelRengiUygula } from "./ozelRenk";

afterEach(cleanup);

const tokens = readFileSync(resolve(process.cwd(), "src/ui/gorunum/tokens.css"), "utf8");
/** The declarations of the rule whose selector line is exactly this. */
function kural(secici: string): string {
  const bas = tokens.indexOf(`\n${secici} {`);
  return bas < 0 ? "" : tokens.slice(bas, tokens.indexOf("\n}", bas));
}

describe("a colour of one's own colours the side menu too", () => {
  it("the page is marked while such a colour is in use, and only then", () => {
    const kok = document.createElement("div");
    ozelRengiUygula(kok, "#C0392B");
    expect(kok.dataset.ozel).toBe("");
    ozelRengiUygula(kok, "");
    expect(kok.dataset.ozel).toBeUndefined();
    ozelRengiUygula(kok, "kırmızı");
    expect(kok.dataset.ozel).toBeUndefined();
  });

  it("every part of the column that the Klasik look paints its own blue follows the chosen colour", () => {
    const klasik = kural(':root[data-palet="klasik"], :root');
    const mavi = klasik.split("\n").filter((s) => /#0B4FC4|#0A47B0/.test(s)).map((s) => s.trim().split(":")[0]);
    expect(mavi.length).toBeGreaterThanOrEqual(4);
    const ozel = kural(":root[data-ozel]");
    for (const alan of mavi) expect(ozel, alan).toMatch(new RegExp(`${alan}: [^;]*var\\(--accent-solid\\)`));
    expect(ozel).not.toMatch(/#0B4FC4|#0A47B0/);
  });
});

function Kart() {
  const [tercih, setTercih] = useState<Tercih>(VARSAYILAN);
  return <GorunumKarti tercih={tercih} onTercih={setTercih} />;
}

describe("“＋” opens the colour picker itself", () => {
  const arti = () => within(screen.getByRole("group", { name: "Görünüm" })).getByRole("button", { name: "Özel renk" });

  it("one press, no second button in between; “Vazgeç” puts it away", () => {
    render(<Kart />);
    fireEvent.click(arti());
    expect(screen.getByRole("group", { name: "Özel renk" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Özel renk seç" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByRole("group", { name: "Özel renk" })).toBeNull();
    expect(arti().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(arti());
  });

  it("an applied colour is shown with its code, and is edited from there", () => {
    render(<Kart />);
    fireEvent.click(arti());
    fireEvent.change(screen.getByLabelText("HEX"), { target: { value: "#C0392B" } });
    fireEvent.click(screen.getByRole("button", { name: "Rengi uygula" }));
    expect(screen.queryByRole("group", { name: "Özel renk" })).toBeNull();
    expect(arti().getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Özel rengi düzenle" }));
    expect((screen.getByLabelText("HEX") as HTMLInputElement).value).toBe("#C0392B");
  });

  it("choosing one of the ready colours puts the picker away", () => {
    render(<Kart />);
    fireEvent.click(arti());
    fireEvent.click(screen.getByRole("button", { name: "Rengi uygula" }));
    fireEvent.click(screen.getByRole("button", { name: "Zümrüt" }));
    expect(screen.queryByRole("group", { name: "Özel renk" })).toBeNull();
  });
});
