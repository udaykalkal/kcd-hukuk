// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import type { ModelGrubu } from "../../../oturum/oturum";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { AsistanModelleri } from "./AsistanModelleri";

afterEach(cleanup);

const grup = (kapsam: "kendi" | "ofis"): ModelGrubu => ({ anahtar: `${kapsam}:1`, kapsam, ad: "Ofis anahtarı", saglayici: "anthropic", son4: "1234", varsayilan: "claude-haiku-4-5", modeller: ["claude-haiku-4-5", "claude-sonnet-4-5"] });

async function kur(gruplar: ModelGrubu[]) {
  const t = sahteOturum({ kimlik: "ayse@example.test" });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
  render(<OturumSaglayici oturum={t.oturum}><AsistanModelleri gruplar={gruplar} /></OturumSaglayici>);
  await act(async () => {
    await t.oturum.ac();
  });
  await waitFor(() => expect(t.oturum.al().profil?.kisa).toBe("AY"));
  return t;
}

describe("AsistanModelleri", () => {
  it("shows nothing when the office has no key of its own (a person's own key is never named for the office)", async () => {
    await kur([grup("kendi")]);
    expect(screen.queryByRole("button", { name: /^Hızlı/ })).toBeNull();
  });

  it("writes the chosen office model under the office's word into AYARLAR", async () => {
    const t = await kur([grup("ofis")]);
    expect(screen.queryByRole("combobox")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: /^Hızlı/ }));
    const pencere = await screen.findByRole("dialog", { name: "Hızlı için model" });
    await act(async () => {
      fireEvent.click(within(pencere).getAllByRole("button", { name: /Haiku/ })[0] as HTMLElement);
    });
    await waitFor(() => {
      const satir = t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR").find((r) => r[0] === "asistanModelleri");
      expect(JSON.parse(String(satir?.[1]))).toEqual({ hizli: { anahtar: "ofis:1", model: "claude-haiku-4-5" } });
    });
  });
});
