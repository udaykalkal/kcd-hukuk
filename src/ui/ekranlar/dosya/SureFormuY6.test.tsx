// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { SureFormu } from "./SureFormlari";

afterEach(cleanup);
const AN = new Date("2026-12-05T09:00:00Z");

async function ciz(sure: { tarih: string; baslik: string }) {
  const t = sahteOturum({ kimlik: "ayse@example.test" });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", AN);
  await t.oturum.ac();
  render(
    <OturumSaglayici oturum={t.oturum}>
      <SureFormu dosya="D-0001" simdi={AN} sure={sure} onBitti={() => undefined} onKapat={() => undefined} />
    </OturumSaglayici>,
  );
}

describe("2.35 Y6: SureFormu only prefills the day field when the line states a day of service", () => {
  it("leaves the day field empty and shows the helper line when the date is a last day", async () => {
    await ciz({ tarih: "28.12.2026", baslik: "28.12.2026 cevap süresinin son günü" });
    expect(screen.getByText("Cevaptan: 28.12.2026 cevap süresinin son günü")).toBeTruthy();
    const gun = screen.getByLabelText("Tebliğ günü") as HTMLInputElement;
    expect(gun.value).toBe("");
    expect(screen.getByText("Bu tarih tebliğ günü olarak yazılmadı. Tebliğ gününü belgeden girin.")).toBeTruthy();
  });

  it("prefills the day field when the line explicitly states a day of service", async () => {
    await ciz({ tarih: "04.12.2026", baslik: "04.12.2026 günü tebliğ edildi" });
    const gun = screen.getByLabelText("Tebliğ günü") as HTMLInputElement;
    expect(gun.value).not.toBe("");
    expect(screen.queryByText("Bu tarih tebliğ günü olarak yazılmadı. Tebliğ gününü belgeden girin.")).toBeNull();
  });

  it("does not fill a day of service that is after today", async () => {
    await ciz({ tarih: "10.12.2026", baslik: "10 Aralık'ta tebliğ edildi süre ekle" });
    expect((screen.getByLabelText("Tebliğ günü") as HTMLInputElement).value).toBe("");
    expect(screen.getByText("Tebliğ günü bugünden sonra olamaz. Tebliğ gününü belgeden girin.")).toBeTruthy();
  });
});
