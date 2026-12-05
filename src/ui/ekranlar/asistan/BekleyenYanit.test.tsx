// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { BekleyenYanit } from "./YanitKartlari";

afterEach(cleanup);

const cizim = (p: Partial<Parameters<typeof BekleyenYanit>[0]>) => render(<BekleyenYanit akan="" dusunuyor={false} gecen={3} onDurdur={() => undefined} {...p} />);

describe("the waiting line of the assistant", () => {
  it("names the step it is at, with the seconds and Durdur", () => {
    for (const [p, soz] of [
      [{}, "Yanıt bekleniyor…"],
      [{ bekleme: "2 belge okunuyor…" }, "2 belge okunuyor…"],
      [{ bekleme: "2 belge okunuyor…", dusunuyor: true }, "Model düşünüyor…"],
      [{ dusunuyor: true, akan: "Sayın" }, "Yazıyor…"],
      [{ bekleme: "1/2 Olgular çıkarılıyor…", akan: "x" }, "1/2 Olgular çıkarılıyor…"],
    ] as const) {
      cizim(p);
      expect(screen.getByRole("status").textContent).toBe(soz);
      expect(screen.getByRole("status").classList.contains("as2-adim")).toBe(true);
      expect(screen.getByText(/3 sn/)).toBeTruthy();
      expect(screen.getByRole("button", { name: "Durdur" })).toBeTruthy();
      cleanup();
    }
  });

  it("breathes only where motion is wanted", () => {
    const css = readFileSync("src/ui/gorunum/asistan.css", "utf8");
    const kural = /@media \(prefers-reduced-motion: no-preference\) \{\s*\.as2-adim \{ animation: as2-nefes [^}]+\}\s*\}/;
    expect(css).toMatch(kural);
    expect(css.replace(kural, "")).not.toMatch(/as2-adim[^{]*\{[^}]*animation/);
    expect(css).toMatch(/@keyframes as2-nefes/);
  });
});
