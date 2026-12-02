// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HaftaGundemi } from "./HaftaGorunumu";

afterEach(cleanup);

const HAFTA = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"];

describe("19-UB-11: the week on a phone", () => {
  it("empty days are one line per run, not a dash for each; today keeps its own section", () => {
    render(<HaftaGundemi gunler={HAFTA} ogeler={[]} uyarilar={new Map()} bugunIso="2026-11-25" onAc={() => undefined} />);
    expect(screen.getByText("Pazartesi–Salı: kayıt yok")).toBeTruthy();
    expect(screen.getByText("Perşembe–Pazar: kayıt yok")).toBeTruthy();
    expect(screen.getByRole("region", { name: /Çarşamba/ }).textContent).toContain("Kayıt yok");
    expect(document.body.textContent).not.toContain("—");
    expect(screen.getAllByRole("heading")).toHaveLength(1); // only today is a section
  });
});
