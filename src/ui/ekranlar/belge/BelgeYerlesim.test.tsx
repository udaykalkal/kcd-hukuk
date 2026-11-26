// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { useSyncExternalStore } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { BelgePencere } from "./BelgePencere";
import { odakla } from "./kagitTest";
import { taslakMetinden, taslakSil, taslaklariDinle, taslaklarOku } from "./taslakDurum";

const CSS = readFileSync(resolve(process.cwd(), "src/ui/gorunum/screens.css"), "utf8");
const kural = (secici: string) => {
  const i = CSS.indexOf(`\n${secici} {`, CSS.indexOf("editor layout: the paper is the hero"));
  return i < 0 ? "" : CSS.slice(i, CSS.indexOf("}", i));
};

function Bagli({ id }: { id: string }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const t = liste.find((x) => x.id === id);
  return t ? <BelgePencere taslak={t} mode="page" deneme={false} simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: t.dosyaNo }} /> : null;
}

async function ac() {
  const o = sahteOturum({ model: { sample: async () => ({ text: "x", model: "m" }) } });
  await o.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await o.oturum.baglan();
  await o.oturum.kisiSec("ayse@example.test", "gizli1");
  const t = taslakMetinden("Dilekçe", "Birinci paragraf\n\nİkinci paragraf", "2026-11-22T10:00:00Z", "oturum", "D-0118");
  render(<OturumSaglayici oturum={o.oturum}><Bagli id={t.id} /></OturumSaglayici>);
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
});

describe("editor layout: the paper is the hero", () => {
  it("regions come in the order header, toolbar, paper area, dock", async () => {
    await ac();
    const kab = document.querySelector(".bw-kab") as HTMLElement;
    const sira = [...kab.children].map((c) => c.className.split(" ")[0]);
    expect(sira).toEqual(["bw-arac", "bw-kaydir", "bw-dock"]);
    const pencere = document.querySelector(".docwin") as HTMLElement;
    expect(pencere.firstElementChild?.classList.contains("bw-h")).toBe(true);
  });

  it("the header keeps one row: Drive’a kaydet and ⋯ only; İndir, Yazdır, İçtihat live in ⋯", async () => {
    await ac();
    const dugmeler = [...document.querySelectorAll(".bw-acts > button")].map((b) => b.textContent);
    expect(dugmeler.filter(Boolean)).toEqual(["Drive’a kaydet", "⋯"]);
    expect(kural(".bw .bw-h")).toContain("flex-wrap: nowrap");
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    const adlar = screen.getAllByRole("menuitem").map((m) => m.textContent);
    expect(adlar).toContain("Yazdır");
  });

  it("the toolbar is one non-wrapping, sideways-scrolling row", () => {
    const k = kural(".bw .bw-arac");
    expect(k).toContain("flex-wrap: nowrap");
    expect(k).toContain("overflow-x: auto");
    expect(k).toContain("max-height: 2.75rem");
  });

  it("the paper area scrolls on its own and keeps room for the dock; the dock has its own scroll and a 45 % cap", async () => {
    await ac();
    expect(kural(".bw .bw-kaydir")).toMatch(/overflow-y: auto[\s\S]*padding:.*--bw-dock-h/);
    expect(kural(".bw .bw-dock-ic")).toContain("overflow-y: auto");
    expect(kural(".bw .bw-dock")).toContain("max-height: 45%");
    expect(kural(".bw .dw-paper-wrap.bw-kagit-yer")).toContain("overflow: hidden");
  });

  it("the paper is large and fluid: ≥ 1rem text, rem/clamp sizes, 54rem sheet", () => {
    const k = kural(".bw .paper.bw-kagit");
    expect(k).toContain("font-size: max(1rem, var(--fs-paper))");
    expect(k).toContain("line-height: 1.55");
    expect(k).not.toMatch(/\d+px/);
    expect(kural(".bw .bw-sarma")).toContain("max-width: 54rem");
  });

  it("the paragraph pill is hidden on a phone and sits in the margin on wide editors", () => {
    expect(CSS).toMatch(/@media \(max-width: 599px\) \{\s*\.bw \.bw-yan \{ display: none; \}/);
    expect(CSS).toContain("@container (min-width: 1100px) { .bw .bw-yan { right: auto; left: calc(100% + 8px); } }");
  });

  it("the dock is one slim Agent row when closed, opens with the button, and closes with × and Esc", async () => {
    await ac();
    const dock = document.querySelector(".bw-dock") as HTMLElement;
    expect(dock.getAttribute("data-acik")).toBe("kapali");
    fireEvent.click(screen.getByRole("button", { name: "Agent bölümünü aç" }));
    expect(dock.getAttribute("data-acik")).toBe("acik");
    expect(dock.querySelector(".bw-sen-sec")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kapat" }));
    expect(dock.getAttribute("data-acik")).toBe("kapali");
    fireEvent.click(screen.getByRole("button", { name: "Agent bölümünü aç" }));
    fireEvent.keyDown(dock.querySelector(".bw-sen-sec") as HTMLElement, { key: "Escape" });
    expect(dock.getAttribute("data-acik")).toBe("kapali");
  });

  it("an Agent proposal opens the dock and renders inside it, not under the paper", async () => {
    await ac();
    odakla("Birinci paragraf");
    fireEvent.click(await screen.findByRole("button", { name: "Agent’a düzelt" }));
    const dock = document.querySelector(".bw-dock") as HTMLElement;
    expect(dock.getAttribute("data-acik")).toBe("acik");
    expect(dock.querySelector('[aria-label="Agent"]')).toBeTruthy();
    expect(document.querySelector(".bw-kaydir")?.querySelector('[aria-label="Agent"]')).toBeNull();
  });
});
