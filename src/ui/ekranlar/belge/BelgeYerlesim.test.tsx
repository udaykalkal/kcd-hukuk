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
import { ekranCss } from "../../gorunum/ekranCss";
import { odakla } from "./kagitTest";
import { taslakMetinden, taslakSil, taslaklariDinle, taslaklarOku } from "./taslakDurum";

const CSS = ekranCss();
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
  it("regions come in the order header, toolbar, paper area (no dock any more)", async () => {
    await ac();
    const kab = document.querySelector(".bw-kab") as HTMLElement;
    const sira = [...kab.children].map((c) => c.className.split(" ")[0]);
    expect(sira).toEqual(["bw-arac", "bw-kaydir"]);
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

  it("the paper area scrolls on its own", async () => {
    await ac();
    expect(kural(".bw .bw-kaydir")).toContain("overflow-y: auto");
    expect(kural(".bw .dw-paper-wrap.bw-kagit-yer")).toContain("overflow: hidden");
  });

  it("the paper is large and fluid: ≥ 1rem text, rem/clamp sizes, 54rem sheet", () => {
    const k = kural(".bw .paper.bw-kagit");
    expect(k).toContain("font-size: max(1rem, var(--fs-paper))");
    expect(k).toContain("line-height: 1.55");
    expect(k).not.toMatch(/\d+px/);
    expect(kural(".bw .bw-sarma")).toContain("max-width: 54rem");
  });

  it("the paragraph pill is hidden on a phone and never hangs outside the paper", () => {
    expect(CSS).toMatch(/@media \(max-width: 599px\) \{\s*\.bw \.bw-yan \{ display: none; \}/);
    // 19-F1-05: the old wide-window rule that hung the pill outside the paper (and was cut there) is gone
    expect(CSS).not.toContain("left: calc(100% + 8px)");
  });

  it("the paragraph door opens the bubble inside the paper's column, not the dock", async () => {
    await ac();
    odakla("Birinci paragraf");
    fireEvent.click(await screen.findByRole("button", { name: "Paragrafı düzelt" }));
    expect(screen.getByRole("toolbar", { name: "Seçili metin için Asistan" }).closest(".bw-sarma")).toBeTruthy();
  });

  it("18-B-03: no scenario bar and no dock under the paper, with a model", async () => {
    await ac();
    expect(document.querySelector(".bw-dock")).toBeNull();
    expect(screen.queryByRole("group", { name: "Agent işi" })).toBeNull();
    expect(screen.queryByLabelText("Agent işleri")).toBeNull();
    for (const ad of ["İddiayı güçlendir", "Taslağı gözden geçir"]) expect(screen.queryByRole("button", { name: ad })).toBeNull();
  });
});

describe("editor layout, round 2: phone room, pill, header", () => {
  it("phone: while a draft is open the page title row and the bottom tab bar are hidden, a back link stays in the header", async () => {
    await ac();
    expect(document.body.classList.contains("belge-acik")).toBe(true);
    const geri = document.querySelector(".bw-h .bw-geri") as HTMLAnchorElement;
    expect(geri.getAttribute("href")).toBe("#dosyalar?k=D-0118");
    expect(geri.getAttribute("aria-label")).toBe("Dosyaya dön: D-0118");
    expect(geri.textContent).toBe("‹ D-0118");
    expect(document.title).toContain("Dilekçe");
    expect(CSS).toMatch(/@media \(max-width: 599px\) \{[^}]*body\.belge-acik \.topbar \{ display: none; \}/);
    expect(CSS).toMatch(/body\.belge-acik \.tabbar \{ display: none; \}/);
    expect(CSS).toMatch(/body\.belge-acik \.view[^{]*\{ padding-bottom: 0; \}/);
    cleanup();
    expect(document.body.classList.contains("belge-acik")).toBe(false);
  });

  it("the paragraph pill is placed by its own top, not by the old fixed-corner rule", () => {
    expect(CSS).not.toMatch(/\.bw-yan \{[^}]*top: auto !important/);
    expect(kural(".bw .bw-yan")).toContain("position: absolute");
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
    const a = screen.getByRole("link", { name: "‹ D-0118" });
    expect(a.getAttribute("href")).toBe("#dosyalar?k=D-0118");
  });

  it("the docked view has the way back too, unless it already is on the file's page", async () => {
    const t = taslakMetinden("Dilekçe", "Bir", "2026-11-22T10:00:00Z", "oturum", "D-0118");
    const o = sahteOturum();
    const { rerender } = render(<OturumSaglayici oturum={o.oturum}><BelgePencere taslak={t} mode="dock" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: "D-0118" }} /></OturumSaglayici>);
    expect(screen.getByRole("link", { name: "‹ D-0118" }).getAttribute("href")).toBe("#dosyalar?k=D-0118");
    rerender(<OturumSaglayici oturum={o.oturum}><BelgePencere taslak={t} mode="dock" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: "D-0118" }} dosyadayiz /></OturumSaglayici>);
    expect(screen.queryByRole("link", { name: "‹ D-0118" })).toBeNull();
  });
});

describe("19-UA-03 the document window's panel and menu", () => {
  it("(a) four tabs that always fit: Kontrol holds Alanlar, Belge holds Sürümler and İş akışı", async () => {
    await ac();
    const sekmeler = screen.getAllByRole("tab").map((t) => t.textContent);
    expect(sekmeler).toEqual(["Kontrol", "Sürümler"]);
    // no scroll arrow on the strip (the old strip drew one when six tabs did not fit)
    expect(document.querySelector(".dw-panel-sekmeleri [aria-label*='kaydır'], .dw-panel-sekmeleri .tabs-ok")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Sürümler" }));
    // 19-F1: the tab is the list of versions and nothing else; the workflow parts are sheets of the ⋯ menu
    expect(screen.getByRole("button", { name: "Sürüm al" })).toBeTruthy();
    expect(screen.queryByText("İş akışı")).toBeNull();
    expect(screen.queryByLabelText("Belge türü")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Belge işlemleri" }));
    expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Belge işlemleri", "Belge türü ve durumu…", "İnceleme olarak kaydet…", "Bağlı yeni belge oluştur…", "Ekleri sırala ve paketle…", "İki belgeyi karşılaştır…", "Kaynaklı inceleme notları…"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Belge türü ve durumu…" }));
    expect(screen.getByRole("dialog", { name: "Belge türü ve durumu" })).toBeTruthy();
    expect(screen.getByLabelText("Belge türü")).toBeTruthy();
  });

  it("(b) the ⋯ menu has İndir ▸, Yazdır, a divider, taşı and Sunuldu, a divider, Taslağı sil", async () => {
    await ac();
    fireEvent.click(screen.getByRole("button", { name: "⋯" }));
    const menu = screen.getByRole("menu");
    const sira = Array.from(menu.querySelectorAll(".mi, [role=separator]")).map((x) => (x.getAttribute("role") === "separator" ? "|" : x.textContent));
    expect(sira).toEqual(["İndir", "Yazdır", "|", "Adı değiştir", "Başka dosyaya taşı", "Belge işlemleri", "Sunuldu olarak işaretle", "|", "Taslağı sil"]);
  });
});

describe("19-UA-12 / 19-UA-03c the header of the document window", () => {
  it("the way back is shown at every width; on a phone the header wraps so the title and the Taslak badge keep their room", () => {
    const css = readFileSync(resolve(process.cwd(), "src/ui/gorunum/belge.css"), "utf8");
    expect(css).not.toMatch(/\.bw \.bw-geri \{ display: none/);
    // a text link, not a square icon button: its words never run into the title
    expect(css).toMatch(/\.bw \.bw-geri \{[^}]*width: auto/);
    const telefon = [...css.matchAll(/@media \(max-width: 599px\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join("\n");
    expect(telefon).toMatch(/\.bw \.bw-h \{[^}]*flex-wrap: wrap/);
    expect(telefon).toMatch(/\.bw \.bw-acts \{[^}]*flex: 1 1 100%/);
    expect(telefon).toMatch(/\.bw \.bw-h \.dw-name \{[^}]*min-width: 0/);
  });
});
