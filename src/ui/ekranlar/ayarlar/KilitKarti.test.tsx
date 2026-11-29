// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { KilitKarti } from "./KilitKarti";

afterEach(cleanup);

it("keeps the choices on their own line, not squeezed beside the explanation", () => {
  render(<KilitKarti />);
  const secim = screen.getByRole("group", { name: "Ekran kilidi süresi" });
  expect(secim.closest("li")).toBeNull();
});
