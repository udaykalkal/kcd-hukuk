// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SenaryoMenusu } from "./SenaryoMenusu";

afterEach(() => cleanup());

it("19-F2-02: the scenario comparison is a line of the ⋯ menu, not a button beside the title", () => {
  const baslat = vi.fn();
  render(<SenaryoMenusu onBaslat={baslat} />);
  expect(screen.queryByRole("button", { name: "İki senaryoyu karşılaştır" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Diğer işlemler" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "İki senaryoyu karşılaştır" }));
  expect(baslat).toHaveBeenCalledTimes(1);
});
