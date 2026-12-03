// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { SaatAlani, saatCoz } from "./SaatAlani";

afterEach(cleanup);

function Kap({ ilk = "" }: { ilk?: string }) {
  const [v, setV] = useState(ilk);
  return <><label htmlFor="s">Saat</label><SaatAlani id="s" deger={v} onDegis={setV} /><output data-testid="v">{v}</output></>;
}

describe("SaatAlani", () => {
  it("puts the colon in as digits are typed and hands out only a real time", () => {
    render(<Kap />);
    const g = screen.getByLabelText("Saat") as HTMLInputElement;
    fireEvent.change(g, { target: { value: "1445" } });
    expect(g.value).toBe("14:45");
    expect(screen.getByTestId("v").textContent).toBe("14:45");
    fireEvent.change(g, { target: { value: "14:4" } });
    expect(screen.getByTestId("v").textContent).toBe("");
  });
  it("tells a time that cannot exist in words, at the field", () => {
    render(<Kap />);
    fireEvent.change(screen.getByLabelText("Saat"), { target: { value: "2570" } });
    expect(screen.getByRole("alert").textContent).toBe("Saat 00:00 ile 23:59 arasında olmalı.");
    expect(screen.getByTestId("v").textContent).toBe("");
    expect(saatCoz("9:05")).toBe("09:05");
  });
});
