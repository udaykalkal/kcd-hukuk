// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../oturum/sahteOturum";
import { OturumSaglayici } from "../kancalar";
import { YeniMenu } from "./YeniMenu";

afterEach(cleanup);

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

describe("18-SON-03: Yeni › Süre opened from an answer's date", () => {
  it("starts with the date and the answer's line filled, the service type on Seçin, and saves nothing", async () => {
    const t = await hazir();
    const once = JSON.stringify(t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "SÜRELER"));
    render(
      <OturumSaglayici oturum={t.oturum}>
        <YeniMenu acik baslangic="Süre" baglam={{ dosya: "D-0001", sure: { tarih: "17.02.2026", baslik: "Cevap dilekçesi süresi 17.02.2026 günü sona erer." } }} simdi={new Date("2026-02-03T08:00:00Z")} onKapat={() => undefined} />
      </OturumSaglayici>,
    );
    const form = await screen.findByRole("form", { name: "Yeni süre" });
    expect(within(form).queryByDisplayValue("17.02.2026")).toBeNull();
    expect(within(form).getByText("Bu tarih tebliğ günü olarak yazılmadı. Tebliğ gününü belgeden girin.")).toBeTruthy();
    expect(within(form).getByText(/Cevap dilekçesi süresi 17\.02\.2026 günü sona erer\./)).toBeTruthy();
    fireEvent.change(within(form).getByLabelText("Tebliğ günü"), { target: { value: "03.02.2026" } });
    fireEvent.change(within(form).getByLabelText("Kural"), { target: { value: "hmk_istinaf" } });
    expect((within(form).getByLabelText("Tebliğ türü") as HTMLSelectElement).value).toBe("");
    expect(within(form).queryByText(/Güvenli son gün/)).toBeNull();
    fireEvent.change(within(form).getByLabelText("Tebliğ türü"), { target: { value: "fiziki" } });
    fireEvent.click(within(form).getByRole("button", { name: "Son günü hesapla" }));
    expect(within(form).getByText(/Güvenli son gün/)).toBeTruthy();
    expect(JSON.stringify(t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "SÜRELER"))).toBe(once);
  });
  it("without an answer's date the form starts empty as before", async () => {
    const t = await hazir();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <YeniMenu acik baslangic="Süre" baglam={{ dosya: "D-0001" }} onKapat={() => undefined} />
      </OturumSaglayici>,
    );
    const form = await screen.findByRole("form", { name: "Yeni süre" });
    expect(within(form).queryByDisplayValue("17.02.2026")).toBeNull();
  });
});
