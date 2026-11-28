// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SatirMenusu } from "./MaliOrtak";

afterEach(cleanup);

describe("an expense's menu (publish 1.24)", () => {
  it("offers paid-to-lawyer and checked only when they are given", () => {
    const odendi = vi.fn();
    render(<SatirMenusu ad="Harç masrafı" onSil={() => undefined} ekler={[{ ad: "Avukata ödendi (bugün)", calis: odendi }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Harç masrafı işlemleri" }));
    expect(screen.queryByRole("menuitem", { name: "İncelendi" })).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Avukata ödendi (bugün)" }));
    expect(odendi).toHaveBeenCalled();
  });
});
