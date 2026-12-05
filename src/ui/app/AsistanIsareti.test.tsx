// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AsistanIsareti } from "./AsistanIsareti";

afterEach(cleanup);

describe("2.31: the assistant's mark", () => {
  it("is a sparkle on a soft round in the look's own colour, at the size asked, and is decoration only", () => {
    const { container } = render(<AsistanIsareti boyut={30} />);
    const svg = container.querySelector("svg") as SVGElement;
    expect(svg.getAttribute("width")).toBe("30");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.querySelector("circle")?.getAttribute("fill")).toBe("var(--accent-wash)");
    expect([...container.querySelectorAll("[stroke]")].map((e) => e.getAttribute("stroke"))).toEqual(["var(--accent)"]);
    expect(svg.querySelectorAll("path").length).toBeGreaterThan(0); // the sparkle is drawn
  });
});
