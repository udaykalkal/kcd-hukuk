// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSayfaBelirme } from "./sayfaBelirme";

const canlandir = vi.fn();
let azHareket = false;
beforeEach(() => {
  canlandir.mockClear();
  azHareket = false;
  (HTMLElement.prototype as unknown as { animate: unknown }).animate = canlandir;
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce") && azHareket }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (HTMLElement.prototype as unknown as { animate?: unknown }).animate;
});

function Govde({ adres }: { adres: string }) {
  const ref = useRef<HTMLElement>(null);
  useSayfaBelirme(ref, adres);
  return <main ref={ref}>sayfa</main>;
}

const gez = (...adresler: string[]) => {
  const c = render(<Govde adres={adresler[0]!} />);
  for (const a of adresler.slice(1)) c.rerender(<Govde adres={a} />);
  return canlandir.mock.calls;
};

describe("a page that is reached fades in (2.33)", () => {
  it("once for each new page, at most 0.18 s, opacity only; never on the first drawing", () => {
    expect(gez("#bugun")).toHaveLength(0);
    const cagrilar = gez("#bugun", "#dosyalar", "#dosyalar?k=D-0001", "#dosyalar");
    expect(cagrilar).toHaveLength(3);
    const [kareler, secenek] = cagrilar[0] as [Keyframe[], KeyframeAnimationOptions];
    expect(kareler.every((k) => Object.keys(k).join() === "opacity")).toBe(true);
    expect(secenek.duration).toBeLessThanOrEqual(180);
  });

  it("not for a tab of the same page, and never to or from the paper editor", () => {
    expect(gez("#dosyalar?k=D-0001", "#dosyalar?k=D-0001&s=is")).toHaveLength(0);
    expect(gez("#belgeler", "#belgeler?b=abc", "#belgeler")).toHaveLength(0);
  });

  it("not where less motion is wanted", () => {
    azHareket = true;
    expect(gez("#bugun", "#takvim")).toHaveLength(0);
  });
});
