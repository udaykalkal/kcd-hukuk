// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { IKON_ADLARI, Ikon, type IkonAd } from "./Ikon";
import { EYLEM_IKONU, KAYIT_IKONU, YER_IKONU, belgeIkonu, dosyaIkonu, muvekkilIkonu } from "../ikonHaritasi";

afterEach(cleanup);

const SEKILLER = "path, circle, rect, ellipse";

describe("the icon set", () => {
  it("draws every icon on the same 24 × 24 grid with at least one shape and no colour of its own", () => {
    expect(IKON_ADLARI.length).toBeGreaterThanOrEqual(80);
    for (const ad of IKON_ADLARI) {
      const { container, unmount } = render(<Ikon ad={ad} />);
      const svg = container.querySelector("svg");
      expect(svg?.getAttribute("viewBox"), ad).toBe("0 0 24 24");
      expect(svg?.getAttribute("class"), ad).toBe("ic");
      expect(svg?.querySelectorAll(SEKILLER).length, ad).toBeGreaterThan(0);
      // the colour and the stroke come from the stylesheet (currentColor), never from the drawing
      expect(svg?.innerHTML, ad).not.toMatch(/fill=|stroke=|style=|#[0-9a-f]{3,6}/i);
      unmount();
    }
  });

  it("gives no two names the same drawing", () => {
    const gorunen = new Map<string, string>();
    for (const ad of IKON_ADLARI) {
      const { container, unmount } = render(<Ikon ad={ad} />);
      const cizim = container.querySelector("svg")?.innerHTML ?? "";
      expect(gorunen.get(cizim), `${ad} repeats ${gorunen.get(cizim)}`).toBeUndefined();
      gorunen.set(cizim, ad);
      unmount();
    }
  });

  it("is hidden from a screen reader unless it has a title, then it is a labelled image", () => {
    const { container, rerender } = render(<Ikon ad="dilekce" />);
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByRole("img")).toBeNull();
    rerender(<Ikon ad="dilekce" baslik="Dilekçe" />);
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBeNull();
    expect(screen.getByRole("img", { name: "Dilekçe" })).toBeTruthy();
  });

  it("has a small size", () => {
    const { container } = render(<Ikon ad="gorev" sm />);
    expect(container.querySelector("svg")?.getAttribute("class")).toBe("ic ic--sm");
  });
});

describe("the icon map", () => {
  const bilinen = new Set<string>(IKON_ADLARI);
  it("points every kind, action and place at a drawn icon", () => {
    for (const harita of [KAYIT_IKONU, EYLEM_IKONU, YER_IKONU] as Record<string, IkonAd>[]) {
      for (const [ad, ikon] of Object.entries(harita)) expect(bilinen.has(ikon), `${ad} -> ${ikon}`).toBe(true);
    }
  });

  it("has no delete or bin icon: removing a record is archiving it", () => {
    expect(IKON_ADLARI.some((a) => /^(sil|sill|cop|kutu|trash|delete|bin)$/i.test(a))).toBe(false);
    expect(EYLEM_IKONU.arsivle).toBe("arsiv");
  });

  it("tells the kinds of dosya apart", () => {
    expect(dosyaIkonu("Davalar")).toBe(KAYIT_IKONU.dava);
    expect(dosyaIkonu("İcra")).toBe(KAYIT_IKONU.icra);
    expect(dosyaIkonu("icra")).toBe(KAYIT_IKONU.icra);
    expect(dosyaIkonu("Soruşturma")).toBe(KAYIT_IKONU.sorusturma);
    expect(dosyaIkonu("Arabuluculuk")).toBe(KAYIT_IKONU.arabuluculuk);
    expect(dosyaIkonu("Ceza")).toBe(KAYIT_IKONU.ceza);
    expect(dosyaIkonu("")).toBe(KAYIT_IKONU.dava);
  });

  it("draws a company with a building and a person with a person", () => {
    expect(muvekkilIkonu("Kurgu Ltd. Şti.")).toBe(KAYIT_IKONU.muvekkilSirket);
    expect(muvekkilIkonu("Demir Yapı A.Ş.")).toBe(KAYIT_IKONU.muvekkilSirket);
    expect(muvekkilIkonu("Ayşe Yılmaz")).toBe(KAYIT_IKONU.muvekkilKisi);
    expect(muvekkilIkonu("Ayşe Yılmaz", "Şirket")).toBe(KAYIT_IKONU.muvekkilSirket);
  });

  it("picks the icon of a document by its kind word", () => {
    expect(belgeIkonu("dilekçe")).toBe(KAYIT_IKONU.dilekce);
    expect(belgeIkonu("Cevap Dilekçesi")).toBe(KAYIT_IKONU.dilekce);
    expect(belgeIkonu("ihtarname")).toBe(KAYIT_IKONU.tebligat);
    expect(belgeIkonu("Sözleşme")).toBe(KAYIT_IKONU.anlasma);
    expect(belgeIkonu("makbuz")).toBe(KAYIT_IKONU.makbuz);
    expect(belgeIkonu("")).toBe(KAYIT_IKONU.belge);
    expect(belgeIkonu("rapor")).toBe(KAYIT_IKONU.belge);
  });
});
