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
  return t ? <BelgePencere taslak={t} mode="page" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: t.dosyaNo }} /> : null;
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

describe("editor layout, round 2: phone room, closed dock, pill, dock footer, header", () => {
  it("phone: while a draft is open the page title row and the bottom tab bar are hidden, a back link stays in the header", async () => {
    await ac();
    expect(document.body.classList.contains("belge-acik")).toBe(true);
    const geri = document.querySelector(".bw-h .bw-geri") as HTMLAnchorElement;
    expect(geri.getAttribute("href")).toBe("#dosyalar?k=D-0118");
    expect(geri.getAttribute("aria-label")).toBe("Dosyaya dön");
    expect(CSS).toMatch(/@media \(max-width: 599px\) \{[^}]*body\.belge-acik \.topbar \{ display: none; \}/);
    expect(CSS).toMatch(/body\.belge-acik \.tabbar \{ display: none; \}/);
    expect(CSS).toMatch(/body\.belge-acik \.view[^{]*\{ padding-bottom: 0; \}/);
    cleanup();
    expect(document.body.classList.contains("belge-acik")).toBe(false);
  });

  it("the closed dock row is at most 44 px", () => {
    const k = kural(".bw .bw-dock-bas");
    expect(k).toContain("max-height: 44px");
    expect(CSS).toMatch(/\.bw \.bw-dock\[data-acik="kapali"\] \.bw-dock-bas \{[^}]*height: 44px/);
  });

  it("the dock starts closed, does not open itself on resize or caret moves, and is closed again for another draft", async () => {
    await ac();
    const dock = () => document.querySelector(".bw-dock") as HTMLElement;
    fireEvent(window, new Event("resize"));
    fireEvent(window, new Event("orientationchange"));
    document.dispatchEvent(new Event("selectionchange"));
    expect(dock().getAttribute("data-acik")).toBe("kapali");
    fireEvent.click(screen.getByRole("button", { name: "Agent bölümünü aç" }));
    fireEvent(window, new Event("resize"));
    expect(dock().getAttribute("data-acik")).toBe("acik");
  });

  it("another draft in the same window starts with the dock closed", async () => {
    const o = sahteOturum({ model: { sample: async () => ({ text: "x", model: "m" }) } });
    await o.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await o.oturum.baglan();
    await o.oturum.kisiSec("ayse@example.test", "gizli1");
    const a = taslakMetinden("Dilekçe", "Bir\n\nİki", "2026-11-22T10:00:00Z", "oturum", "D-0118");
    const b = taslakMetinden("Cevap", "Üç\n\nDört", "2026-11-22T10:00:00Z", "oturum", "D-0118");
    const goster = (id: string) => <OturumSaglayici oturum={o.oturum}><Bagli id={id} /></OturumSaglayici>;
    const r = render(goster(a.id));
    fireEvent.click(screen.getByRole("button", { name: "Agent bölümünü aç" }));
    expect(document.querySelector(".bw-dock")?.getAttribute("data-acik")).toBe("acik");
    r.rerender(goster(b.id));
    expect(document.querySelector(".bw-dock")?.getAttribute("data-acik")).toBe("kapali");
  });

  it("the paragraph pill is placed by its own top, not by the old fixed-corner rule", () => {
    expect(CSS).not.toMatch(/\.bw-yan \{[^}]*top: auto !important/);
    expect(kural(".bw .bw-yan")).toContain("position: absolute");
  });

  it("the dock content keeps room for the sticky action row and the safe area; the action rows stick to the dock bottom", () => {
    expect(kural(".bw .bw-dock-ic")).toMatch(/padding:[^;]*env\(safe-area-inset-bottom\)/);
    expect(CSS).toMatch(/\.bw \.bw-dock \.bw-sen-g > \.btn-row[^{]*\{[^}]*position: sticky; bottom: 0/);
  });

  it("header: the title shrinks last, the status chip shortens below 900 px and is never cut mid-word", async () => {
    await ac();
    const chip = document.querySelector(".bw-h .kapsul") as HTMLElement;
    expect(chip.querySelector(".durum-kisa")?.textContent).toBe("Taslak");
    expect(chip.textContent).toMatch(/^Taslak · kaydedilmedi/);
    expect(chip.title).toMatch(/kaybolur/);
    expect(CSS).toMatch(/@media \(max-width: 899px\) \{[^}]*\.bw \.durum-uzun \{ display: none; \}/);
    expect(kural(".bw .bw-h .dw-name h2")).toContain("flex: 1 1 auto");
    expect(kural(".bw .bw-h .dw-meta > *")).toContain("flex: none");
  });

  it("Yeni › Belge dialog: no sideways scroll, one column on a phone", () => {
    expect(CSS).toMatch(/\.sheet-b \{[^}]*overflow-x: hidden/);
    expect(readFileSync(resolve(process.cwd(), "src/ui/gorunum/shell.css"), "utf8")).toContain(".choices.two { grid-template-columns: 1fr; }");
  });
});

describe("2.11 the document window: one name for its panel, a way back everywhere", () => {
  it("the side-panel button is named for what it holds", async () => {
    await ac();
    expect(screen.getByRole("button", { name: /^Belge panelini (göster|gizle)$/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Agent'ı/ })).toBeNull();
  });

  it("the protected template has a text link back to the file", async () => {
    const t = { ...taslakMetinden("Şablon", "Alan bir", "2026-11-22T10:00:00Z", "oturum", "D-0118"), asil: { id: "x", tur: "docx" as const, oz: "", alanlar: ["Alan bir"] } };
    const { taslakYaz } = await import("./taslakDurum");
    taslakYaz(t);
    const o = sahteOturum();
    render(<OturumSaglayici oturum={o.oturum}><BelgePencere taslak={t} mode="page" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: "D-0118" }} /></OturumSaglayici>);
    const a = screen.getByRole("link", { name: "← Dosyaya dön" });
    expect(a.getAttribute("href")).toBe("#dosyalar?k=D-0118");
  });

  it("the docked view has the way back too, unless it already is on the file's page", async () => {
    const t = taslakMetinden("Dilekçe", "Bir", "2026-11-22T10:00:00Z", "oturum", "D-0118");
    const o = sahteOturum();
    const { rerender } = render(<OturumSaglayici oturum={o.oturum}><BelgePencere taslak={t} mode="dock" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: "D-0118" }} /></OturumSaglayici>);
    expect(screen.getByRole("link", { name: "← Dosyaya dön" }).getAttribute("href")).toBe("#dosyalar?k=D-0118");
    rerender(<OturumSaglayici oturum={o.oturum}><BelgePencere taslak={t} mode="dock" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: "D-0118" }} dosyadayiz /></OturumSaglayici>);
    expect(screen.queryByRole("link", { name: "← Dosyaya dön" })).toBeNull();
  });
});
