// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { AsamaGorevleri } from "./AsamaGorevleri";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function ac(yonetici: boolean) {
  const t = sahteOturum({ hizliBekle: true, anahtarlar: { yonetici } });
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  render(<OturumSaglayici oturum={t.oturum}><AsamaGorevleri tur="dava" asama="Dilekçeler" dosyaNo="D-0118" sorumlu="AY" acik={[]} /></OturumSaglayici>);
  await screen.findByText(/Bu aşamanın görevleri/);
}

describe("R-37: the stage-task list is the administrator's to change", () => {
  it("a lawyer who is not an administrator does not see 'Listeyi düzenle'", async () => {
    await ac(false);
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("button", { name: "Listeyi düzenle" })).toBeNull();
  });

  it("an administrator does", async () => {
    await ac(true);
    await waitFor(() => expect(screen.getByRole("button", { name: "Listeyi düzenle" })).toBeTruthy());
  });
});
