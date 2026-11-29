// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { Taslak } from "../../../alan/belge/sorgular";
import { BelgeSurumleri } from "./BelgeSurumleri";

afterEach(cleanup);

it("numbers a version once, writes the day as the office does and hides the stand-in name", () => {
  const taslak = { id: "b1", ad: "Dava dilekçesi", paragraflar: [], surumler: [{ no: 1, kim: "oturum", ne: "İlk taslak", zaman: "2026-11-29" }] } as unknown as Taslak;
  render(<BelgeSurumleri taslak={taslak} kim="AO" zaman="2026-11-29" />);
  const satir = screen.getByRole("listitem");
  expect(satir.textContent).toBe("v1 · İlk taslak29.11.2026");
  expect(screen.getByRole("list").tagName).toBe("UL");
});
