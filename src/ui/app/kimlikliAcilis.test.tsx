// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../oturum/isaretci";
import { sahteOturum } from "../../oturum/sahteOturum";
import { OturumSaglayici } from "../kancalar";
import { Kabuk } from "./Kabuk";

const BAGLANTI = "baglantiDosyasiId000001";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("a browser that has never opened the program (found on the hosted copy, 24.11.2026)", () => {
  it("signed in at the host: the old 'Nasıl açalım?' chooser is not shown; the program opens connected as that person", async () => {
    const t = sahteOturum({ kimlik: "ayse@example.test" });
    await isaretciSec(t.depo, BAGLANTI, () => "u0", new Date("2026-11-23T07:00:00Z"));
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
      </OturumSaglayici>,
    );
    await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
    expect(screen.queryByText("Nasıl açalım?")).toBeNull();
    expect(screen.queryByPlaceholderText("Şifre")).toBeNull();
  });

  it("the test copy has no chooser either: it opens straight into the program", async () => {
    const t = sahteOturum();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
      </OturumSaglayici>,
    );
    expect(await screen.findAllByRole("navigation")).not.toHaveLength(0);
    expect(screen.queryByText("Nasıl açalım?")).toBeNull();
  });
});
