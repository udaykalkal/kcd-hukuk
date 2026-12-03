// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AsistanIsareti } from "./AsistanIsareti";

afterEach(cleanup);

describe("2.22.2: the assistant's mark", () => {
  it("is four round-capped arcs in the four colours around a sparkle, at the size asked, and is decoration only", () => {
    const { container } = render(<AsistanIsareti boyut={30} />);
    const svg = container.querySelector("svg") as SVGElement;
    expect(svg.getAttribute("width")).toBe("30");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    const yaylar = [...(svg.children[0] as Element).children];
    expect(yaylar.map((y) => y.getAttribute("stroke"))).toEqual(["var(--as-mavi)", "var(--as-mor)", "var(--as-pembe)", "var(--as-turuncu)"]);
    expect(svg.querySelectorAll("path").length).toBeGreaterThan(4); // the sparkle is drawn too
  });
});
